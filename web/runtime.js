import { PLAYBACK_SPEEDS, BASE_TICKS_PER_SECOND } from './playback.js';
import { trailFrame } from './trail-samples.js';
import { isSandbox } from './contracts.js';
import { historyView } from './history-view.js';
// Let pending input run between replay slices without a nested timer's minimum delay.
function yieldReplay() {
  if (globalThis.scheduler?.postTask)
    return globalThis.scheduler.postTask(() => {}, { priority: 'background' });
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      port2.close();
      resolve();
    };
    port2.postMessage(null);
  });
}
// Worker-owned controller. Its protocol is tested with real WASM without graphics.
export class Runtime {
  constructor(
    Simulation,
    send,
    {
      now = () => performance.now(),
      workBudgetMs = 6,
      checkpoints = null,
      sessions = null,
      provenance = null,
      forcePool = null,
      parallelThreshold = 1024,
    } = {},
  ) {
    // Gravity helpers take over above the threshold; below it a round trip
    // costs more than the evaluation. While a tick is in flight every
    // message waits, so nothing edits a world between its substeps.
    this.forcePool = forcePool;
    this.parallelThreshold = parallelThreshold;
    this.stepping = false;
    this.queue = [];
    this.now = now;
    this.workBudgetMs = workBudgetMs;
    this.checkpoints = checkpoints;
    this.sessions = sessions;
    this.provenance = provenance;
    this.Simulation = Simulation;
    this.send = send;
    this.sim = null;
    this.playing = false;
    // A tick at which playback stops by itself, or null to run on.
    this.until = null;
    this.speed = 1;
    this.debt = 0;
    this.generation = 0;
    this.timelineSource = null;
    this.timelineHistory = null;
    this.timelineEnd = 0;
    this.eventPolicy = 'off';
    this.selectedBody = 0;
    this.trailSamples = [];
    this.sampleGeneration = -1;
    this.sampleTick = 0;
  }
  state(id) {
    if (!this.sim) return;
    const packed = (this.sim.body_count?.() || 0) > 256,
      frame = packed ? this.sim.body_frame() : null;
    const snapshot = JSON.parse(
      packed ? this.sim.compact_snapshot(this.selectedBody) : this.sim.snapshot(),
    );
    const samples = this.trailSamples
      .splice(0)
      .filter((sample) => this.sampleGeneration === this.generation && sample.tick < snapshot.tick);
    this.sampleGeneration = this.generation;
    this.sampleTick = snapshot.tick;
    this.send(
      {
        trail_samples: samples,
        ...(packed ? { frame, frame_version: 1 } : {}),
        type: 'state',
        id,
        ...snapshot,
        provenance: this.provenance,
        checkpoint_status: this.checkpoints?.status || 'replay',
        busy: this.operation?.type || null,
        timeline_end: this.timelineSource ? this.timelineEnd : snapshot.tick,
        reviewing: Boolean(this.timelineSource),
        playing: this.playing,
        speed: this.speed,
        event_policy: this.eventPolicy,
        generation: this.generation,
      },
      [...(frame ? [frame.buffer] : []), ...samples.map((sample) => sample.frame.buffer)],
    );
  }
  // Production message entrypoint. Replays yield between small WASM slices so
  // Pause, reset and status requests never sit behind years of reconstruction.
  receive(message) {
    if (this.stepping) {
      this.queue.push(message);
      return;
    }
    return this.dispatch(message);
  }
  drain() {
    while (!this.stepping && this.queue.length) this.dispatch(this.queue.shift());
  }
  dispatch(message) {
    if (typeof message?.type !== 'string') {
      this.send({ type: 'error', id: message?.id, message: 'Unknown simulation command' });
      return;
    }
    if (message.type === 'autosave' && this.sim) {
      const replay = this.sim.export_replay();
      return Promise.resolve(this.sessions?.save(this.sim, replay)).then((saved) =>
        this.send({ type: 'export', id: message.id, replay, snapshot_saved: Boolean(saved) }),
      );
    }
    if (message.type === 'cache_checkpoint') {
      return (async () => {
        await this.checkpoints?.pending;
        const saved = this.sim ? await this.checkpoints?.capture(this.sim, { force: true }) : false;
        this.send({ type: 'checkpoint_saved', id: message.id, saved: Boolean(saved) });
      })();
    }
    if (message.type === 'inspect') {
      if (Number.isInteger(message.body) && message.body >= 0) this.selectedBody = message.body;
      this.state(message.id);
      return;
    }
    const type = message?.type;
    if (type === 'compare' && this.operation?.type === 'compare') this.operation = null;
    if (['reset', 'import', 'seek', 'undo', 'rewind'].includes(type) || type === 'play')
      this.operation = null;
    if (['import', 'seek', 'undo', 'rewind', 'compare', 'sweep', 'original'].includes(type)) {
      if (this.operation) {
        this.send({
          type: 'error',
          id: message.id,
          message: 'An experiment is already being reconstructed.',
        });
        return;
      }
      return this.rebuild(message);
    }
    if (this.operation && ['command', 'step'].includes(type)) {
      this.send({
        type: 'error',
        id: message.id,
        message: 'Wait for reconstruction or pause to cancel it before editing.',
      });
      return;
    }
    return this.handle(message);
  }
  async reconstruct(replay, operation) {
    const input = typeof replay === 'string' ? replay : JSON.stringify(replay);
    if (input.length > 512000) throw new Error('Experiment file is too large');
    const data = JSON.parse(input),
      temp = new this.Simulation(JSON.stringify(data.config));
    try {
      if (operation.restoreSession) {
        const text = await this.sessions?.load(input);
        if (text) {
          try {
            temp.restore_session(text, input);
            return temp;
          } catch {
            // The engine validates schema, physics and the exact command endpoint.
          }
        }
      }
      temp.begin_import(input);
      const cached = await this.checkpoints?.nearest(data);
      if (cached) {
        try {
          temp.begin_checkpoint_import(cached.text, input);
          this.send({
            type: 'progress',
            id: operation.id,
            operation: operation.type,
            tick: cached.tick,
            end_tick: data.end_tick,
            from_checkpoint: true,
          });
        } catch {
          /* A stale or invalid cache always falls back to command reconstruction. */
        }
      }
      let slice = performance.now(),
        reported = -Infinity;
      for (;;) {
        if (this.operation !== operation)
          throw new Error('Reconstruction cancelled. Your current experiment is unchanged.');
        if (temp.advance_import(1)) return temp;
        const now = performance.now();
        if (now - reported >= 250) {
          this.send({
            type: 'progress',
            id: operation.id,
            operation: operation.type,
            tick: temp.import_tick(),
            end_tick: data.end_tick,
          });
          reported = now;
        }
        if (now - slice >= 6) {
          await yieldReplay();
          slice = performance.now();
        }
      }
    } catch (error) {
      temp.free();
      throw error;
    }
  }
  async rebuild(message) {
    const { type, id } = message;
    if (!this.sim) {
      this.send({ type: 'error', id, message: 'The simulation is still loading.' });
      return;
    }
    if (type === 'original' && !this.timelineSource) {
      this.send({
        type: 'original',
        id,
        replay: this.sim.export_replay(),
        snapshot: JSON.parse(this.sim.snapshot()),
      });
      return;
    }
    // What is on screen during a review is a copy of something already kept.
    if (type !== 'seek' || !this.timelineSource)
      this.checkpoints?.capture(this.sim, { force: true });
    const operation = {
      type,
      id,
      restoreSession: type === 'import' && message.restore_session === true,
    };
    this.operation = operation;
    this.playing = false;
    this.debt = 0;
    this.state();
    let next;
    try {
      if (type === 'sweep') {
        if (
          !Array.isArray(message.replays) ||
          message.replays.length < 1 ||
          message.replays.length > 3 ||
          message.replays.some(
            (r) => typeof r !== 'string' || r.length > 512000 || !isSandbox(JSON.parse(r).config),
          )
        )
          throw new Error('Choose up to three sandbox variations');
        const results = [];
        for (const replay of message.replays) {
          next = await this.reconstruct(replay, operation);
          results.push({ replay: next.export_replay(), snapshot: JSON.parse(next.snapshot()) });
          this.checkpoints?.capture(next, { force: true });
          next.free();
          next = null;
        }
        this.send({ type: 'sweep', id, results });
        return;
      }
      if (type === 'compare') {
        if (
          !Array.isArray(message.replays) ||
          message.replays.length !== 2 ||
          message.replays.some((r) => typeof r !== 'string' || r.length > 512000)
        )
          throw new Error('Choose two valid experiments');
        const replays = message.replays.map((r) => JSON.parse(r)),
          end = Math.min(...replays.map((r) => r.end_tick)),
          tick = message.tick ?? end;
        if (!Number.isInteger(tick) || tick < 0 || tick > end)
          throw new Error('Choose an age inside both recorded experiments');
        const states = [],
          histories = [];
        for (const replay of replays) {
          next = await this.reconstruct(
            { ...replay, end_tick: tick, commands: replay.commands.filter((c) => c.tick <= tick) },
            operation,
          );
          states.push(JSON.parse(next.snapshot()));
          if (message.include_history) {
            const filter = message.history_filters?.[states.length - 1];
            histories.push(
              JSON.parse(
                filter
                  ? next.observation_view(filter.body, filter.inner, filter.outer)
                  : next.observations(),
              ),
            );
          }
          this.checkpoints?.capture(next, { force: true });
          next.free();
          next = null;
        }
        this.send({
          type: 'comparison',
          id,
          tick,
          states,
          ...(message.include_history ? { histories } : {}),
        });
        return;
      }
      let source, history, end;
      let replay = type === 'import' ? message.replay : this.sim.export_replay();
      if (type === 'original') replay = this.timelineSource;
      if (type === 'seek') {
        source = this.timelineSource || replay;
        history = this.timelineSource ? this.timelineHistory : JSON.parse(this.sim.observations());
        replay = JSON.parse(source);
        end = replay.end_tick;
        if (!Number.isInteger(message.tick) || message.tick < 0 || message.tick > end)
          throw new Error('Choose a time inside the recorded experiment');
        replay.commands = replay.commands.filter((c) => c.tick <= message.tick);
        replay.end_tick = message.tick;
      } else if (type === 'undo' || type === 'rewind') {
        replay = JSON.parse(replay);
        if (type === 'undo') {
          if (!replay.commands.pop()) throw new Error('No sculpting actions to undo');
        } else {
          replay.commands = replay.commands.filter((c) => c.tick === 0);
          replay.end_tick = 0;
        }
      }
      next = await this.reconstruct(replay, operation);
      if (this.operation !== operation)
        throw new Error('Reconstruction cancelled. Your current experiment is unchanged.');
      if (type === 'original') {
        this.send({ type: 'original', id, replay, snapshot: JSON.parse(next.snapshot()) });
        return;
      }
      this.sim.free();
      this.sim = next;
      next = null;
      this.generation++;
      this.timelineSource = type === 'seek' ? source : null;
      this.timelineHistory = type === 'seek' ? history : null;
      if (type === 'seek') this.timelineEnd = end;
      this.operation = null;
      this.state(id);
    } catch (error) {
      this.send({ type: 'error', id, message: String(error?.message || error) });
    } finally {
      next?.free();
      if (this.operation === operation) {
        this.operation = null;
        this.state();
      }
    }
  }
  // Synchronous requests only. Anything that rebuilds a world (import, undo,
  // rewind, seek, original, compare, sweep) goes through rebuild() in slices.
  handle(message) {
    const { type, id } = message ?? {};
    try {
      if (type === 'reset') {
        const next = new this.Simulation(JSON.stringify(message.config));
        this.sim?.free();
        this.sim = next;
        this.playing = false;
        this.debt = 0;
        this.timelineSource = null;
        this.timelineHistory = null;
      } else {
        if (!this.sim) throw new Error('The simulation is still loading.');
        switch (type) {
          case 'command':
            this.sim.command(JSON.stringify(message.command));
            this.timelineSource = null;
            this.timelineHistory = null;
            break;
          case 'play':
            if (typeof message.value !== 'boolean')
              throw new Error('Playback requires true or false');
            this.until = null;
            this.playing = message.value;
            this.debt = 0;
            if (message.value) {
              this.timelineSource = null;
              this.timelineHistory = null;
            }
            break;
          case 'speed':
            if (!PLAYBACK_SPEEDS.includes(message.value)) throw new Error('Invalid playback speed');
            this.speed = message.value;
            break;
          case 'until':
            if (!Number.isInteger(message.tick)) throw new Error('Playback stops at a whole tick');
            this.until = message.tick;
            break;
          case 'step':
            this.timelineSource = null;
            this.timelineHistory = null;
            this.playing = false;
            this.sim.advance(16);
            break;
          case 'export':
            this.send({ type: 'export', id, replay: this.sim.export_replay() });
            return;
          case 'balances':
            this.send({ type: 'balances', id, balances: JSON.parse(this.sim.balances()) });
            return;
          case 'forecast':
            this.send({
              type: 'forecast',
              id,
              forecast: JSON.parse(
                message.body === undefined
                  ? this.sim.forecast(JSON.stringify(message.command))
                  : this.sim.outlook(message.body),
              ),
            });
            return;
          case 'snapshot':
            break;
          case 'event_policy':
            if (!['off', 'pause', 'slow'].includes(message.value))
              throw new Error('Choose how to watch major events');
            this.eventPolicy = message.value;
            break;
          case 'observations': {
            const filter = message.filter;
            const history = filter
              ? this.timelineSource
                ? historyView(this.timelineHistory, filter)
                : JSON.parse(
                    this.sim.observation_view(
                      filter.body || 0,
                      filter.inner || 0,
                      filter.outer || 0,
                    ),
                  )
              : this.timelineSource
                ? this.timelineHistory
                : JSON.parse(this.sim.observations());
            this.send({ type: 'observations', id, history });
            return;
          }
          default:
            throw new Error('Unknown simulation command');
        }
      }
      if (type === 'reset') this.generation++;
      this.checkpoints?.capture(this.sim);
      this.state(id);
    } catch (error) {
      this.send({ type: 'error', id, message: String(error?.message || error) });
    }
  }
  usesHelpers() {
    const pool = this.forcePool;
    if (!pool || (this.sim?.body_count?.() || 0) < this.parallelThreshold) return false;
    // The first large system starts the helpers; the engine works alone
    // until every helper has loaded.
    pool.start();
    return pool.size > 0;
  }
  /** One tick with gravity evaluated by the helper pool; falls back to the engine on failure. */
  async parallelTick() {
    let phase = this.sim.tick_start();
    // Once an evaluation falls back to the engine the rest of the tick stays
    // there; helpers resynchronise at the next tick's rebuild, so the result
    // never depends on when a helper failed.
    let local = false;
    while (phase === 1) {
      if (!local) {
        const pool = this.forcePool;
        const helpers = pool.evaluate(this.sim.force_request(), this.sim.force_rebuild());
        try {
          // The owner's share overlaps the helpers' round trip.
          this.sim.force_compute_owned(pool.owner);
          phase = this.sim.tick_forces(await helpers);
          continue;
        } catch {
          helpers.catch(() => {});
          local = true;
        }
      }
      phase = this.sim.tick_local();
    }
  }
  captureTrailSample() {
    const tick = this.sim.tick();
    if (tick - this.sampleTick < 2) return;
    this.sampleTick = tick;
    this.trailSamples.push({ tick, frame: trailFrame(this.sim.body_frame(), this.selectedBody) });
    if (this.trailSamples.length > 96) this.trailSamples.shift();
  }
  async advanceParallel(ticks) {
    this.stepping = true;
    try {
      const previous = this.sim.flags(),
        start = this.now();
      let remaining = ticks;
      while (remaining > 0) {
        const serial = this.eventPolicy === 'off' ? null : this.sim.event_serial();
        await this.parallelTick();
        if (this.speed >= 4) this.captureTrailSample();
        remaining -= 1;
        if (serial !== null && this.sim.event_serial() !== serial) {
          this.debt = 0;
          remaining = 0;
          if (this.eventPolicy === 'pause') this.playing = false;
          else this.speed = 0.25;
          break;
        }
        if (this.now() - start >= this.workBudgetMs) break;
      }
      this.debt = Math.min(128, this.debt + remaining);
      this.checkpoints?.capture(this.sim);
      const current = this.sim.flags();
      if (current & 2 || (!(previous & 1) && current & 1)) this.playing = false;
    } finally {
      this.stepping = false;
      this.drain();
    }
  }
  advanceElapsed(seconds) {
    if (!this.playing || !this.sim || !Number.isFinite(seconds) || seconds <= 0) return;
    // Backpressure is explicit. A slow worker slows simulated time; dt never grows.
    this.debt = Math.min(
      128,
      this.debt + Math.max(0, Math.min(0.1, seconds)) * BASE_TICKS_PER_SECOND * this.speed,
    );
    let ticks = Math.floor(this.debt);
    this.debt -= ticks;
    if (this.until !== null) {
      const left = this.until - this.sim.tick();
      if (left <= 0) {
        this.playing = false;
        this.until = null;
        return;
      }
      ticks = Math.min(ticks, left);
    }
    if (ticks && this.usesHelpers()) return this.advanceParallel(ticks);
    if (ticks) {
      const previous = this.sim.flags();
      const large = (this.sim.body_count?.() || 0) > 64,
        start = this.now();
      let remaining = ticks;
      while (remaining > 0) {
        const count = large ? 1 : this.eventPolicy === 'off' ? remaining : Math.min(8, remaining);
        const serial = this.eventPolicy === 'off' ? null : this.sim.event_serial();
        if (this.speed >= 4) {
          for (let advanced = 0; advanced < count; advanced += 2) {
            this.sim.advance(Math.min(2, count - advanced));
            this.captureTrailSample();
          }
        } else this.sim.advance(count);
        remaining -= count;
        if (serial !== null && this.sim.event_serial() !== serial) {
          this.debt = 0;
          remaining = 0;
          if (this.eventPolicy === 'pause') this.playing = false;
          else this.speed = 0.25;
          break;
        }
        if (large && this.now() - start >= this.workBudgetMs) break;
      }
      this.debt = Math.min(128, this.debt + remaining);
      this.checkpoints?.capture(this.sim);
      const current = this.sim.flags();
      if (current & 2 || (!(previous & 1) && current & 1)) this.playing = false;
    }
  }
}
