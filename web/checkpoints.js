import { isSandbox } from './contracts.js';
// Restart caches are local accelerators, never the portable source of truth.
// Match the actual WASM asset hash, checksum the payload, and fall back to replay.
const MAX_BYTES = 48_000_000,
  MAX_ENTRIES = 12,
  INTERVAL = 2048;
const bytes = (value) => new TextEncoder().encode(value);
async function digest(value) {
  const data = typeof value === 'string' ? bytes(value) : value;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
export function matchesCheckpoint(meta, replay, provenance) {
  const saved = meta.replay;
  return (
    meta.provenance === provenance &&
    saved?.config &&
    isSandbox(saved.config) &&
    Array.isArray(saved.commands) &&
    Number.isInteger(saved.end_tick) &&
    saved.end_tick >= 0 &&
    (replay.physics === undefined || saved.physics === replay.physics) &&
    JSON.stringify(saved.config) === JSON.stringify(replay.config) &&
    saved.end_tick <= replay.end_tick &&
    saved.commands.length <= replay.commands.length &&
    saved.commands.every((c, i) => JSON.stringify(c) === JSON.stringify(replay.commands[i])) &&
    (replay.commands[saved.commands.length]?.tick ?? Infinity) >= saved.end_tick
  );
}
function retained(entries) {
  let total = 0,
    count = 0;
  return entries
    .sort((a, b) => b.saved - a.saved)
    .filter((e) => {
      if (count >= MAX_ENTRIES || e.bytes > MAX_BYTES - total) return false;
      total += e.bytes;
      count++;
      return true;
    });
}
export class MemoryCheckpointStore {
  constructor() {
    this.records = new Map();
  }
  async list() {
    return [...this.records.values()].map(({ text: _text, ...meta }) => meta);
  }
  async get(key) {
    return this.records.get(key)?.text;
  }
  async put(meta, text) {
    this.records.set(meta.key, { ...meta, text });
    const keep = new Set(retained([...this.records.values()]).map((e) => e.key));
    for (const key of this.records.keys()) if (!keep.has(key)) this.records.delete(key);
  }
  async remove(key) {
    this.records.delete(key);
  }
}
export class IndexedCheckpointStore {
  constructor(indexedDB = globalThis.indexedDB, name = 'celestial-sculptor.checkpoints') {
    this.name = name;
    this.indexedDB = indexedDB;
    this.opening = null;
  }
  open() {
    return (this.opening ??= new Promise((resolve, reject) => {
      const request = this.indexedDB.open(this.name, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('states');
        request.result.createObjectStore('index', { keyPath: 'key' });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          this.opening = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        this.opening = null;
        reject(request.error);
      };
      request.onblocked = () => {
        this.opening = null;
        reject(new Error('Checkpoint storage is busy'));
      };
    }));
  }
  async read(store, key) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const method = key === undefined ? 'getAll' : 'get';
      const request = db.transaction(store).objectStore(store)[method](key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  list() {
    return this.read('index');
  }
  get(key) {
    return this.read('states', key);
  }
  async put(meta, text) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['states', 'index'], 'readwrite'),
        index = tx.objectStore('index'),
        states = tx.objectStore('states'),
        request = index.getAll();
      request.onsuccess = () => {
        const all = [...request.result.filter((e) => e.key !== meta.key), meta],
          keep = new Set(retained(all).map((e) => e.key));
        for (const old of all)
          if (!keep.has(old.key)) {
            index.delete(old.key);
            states.delete(old.key);
          }
        if (keep.has(meta.key)) {
          index.put(meta);
          states.put(text, meta.key);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
  async remove(key) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['states', 'index'], 'readwrite');
      tx.objectStore('index').delete(key);
      tx.objectStore('states').delete(key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
}
export class CheckpointCache {
  constructor({ provenance, store = new MemoryCheckpointStore() } = {}) {
    this.provenance = provenance;
    this.store = store;
    this.pending = null;
    this.last = null;
    this.lastTick = -Infinity;
    this.lastCommands = -1;
    this.status = 'ready';
  }
  capture(sim, { force = false } = {}) {
    if (!this.provenance || this.pending || !sim.checkpoint)
      return this.pending ?? Promise.resolve(false);
    // Every worker turn asks; answer from two integers before serialising the
    // whole replay. Command count changes on every branch, ticks on every step.
    if (!force && sim.tick && sim.command_count) {
      const tick = sim.tick(),
        commands = sim.command_count();
      if (
        commands === this.lastCommands &&
        tick >= this.lastTick &&
        tick - this.lastTick < INTERVAL
      )
        return Promise.resolve(false);
    }
    const replay = JSON.parse(sim.export_replay());
    if (!isSandbox(replay.config)) return Promise.resolve(false);
    const branch = JSON.stringify([replay.config, replay.commands]);
    if (
      !force &&
      branch === this.last &&
      replay.end_tick >= this.lastTick &&
      replay.end_tick - this.lastTick < INTERVAL
    )
      return Promise.resolve(false);
    let text;
    try {
      text = sim.checkpoint();
    } catch {
      return Promise.resolve(false);
    }
    this.last = branch;
    this.lastTick = replay.end_tick;
    this.lastCommands = replay.commands.length;
    this.pending = (async () => {
      try {
        // A large swarm's checkpoint is megabytes; encode it once.
        const encoded = bytes(text),
          hash = await digest(encoded),
          key = await digest(this.provenance + JSON.stringify(replay));
        await this.store.put(
          {
            key,
            provenance: this.provenance,
            replay,
            digest: hash,
            bytes: encoded.length,
            saved: Date.now(),
          },
          text,
        );
        this.status = 'saved';
        return true;
      } catch {
        this.status = 'unavailable';
        return false;
      } finally {
        this.pending = null;
      }
    })();
    return this.pending;
  }
  async nearest(replay) {
    try {
      await this.pending;
      const candidates = (await this.store.list())
        .filter((e) => matchesCheckpoint(e, replay, this.provenance))
        .sort(
          (a, b) =>
            b.replay.end_tick - a.replay.end_tick ||
            b.replay.commands.length - a.replay.commands.length,
        );
      for (const meta of candidates) {
        const text = await this.store.get(meta.key);
        if (
          typeof text === 'string' &&
          bytes(text).length === meta.bytes &&
          (await digest(text)) === meta.digest
        )
          return { text, tick: meta.replay.end_tick };
        await this.store.remove(meta.key);
      }
    } catch {
      this.status = 'unavailable';
    }
    return null;
  }
}

// Autosaves have a separate storage budget so a timeline seek or notebook
// comparison cannot evict the session the page is about to reload.
export class SessionSnapshots {
  constructor(store) {
    this.store = store;
    this.savedReplay = null;
  }
  async save(sim, replay) {
    if (this.savedReplay === replay) return true;
    try {
      // Capture before yielding: the worker can advance while IndexedDB writes.
      const text = sim.session_checkpoint();
      const encoded = bytes(text);
      const [key, hash] = await Promise.all([digest(replay), digest(encoded)]);
      await this.store.put({ key, bytes: encoded.length, saved: Date.now() }, { text, hash });
      this.savedReplay = replay;
      return true;
    } catch {
      return false;
    }
  }
  async load(replay) {
    try {
      const saved = await this.store.get(await digest(replay));
      if (saved && (await digest(saved.text)) === saved.hash) return saved.text;
    } catch {
      // A missing or unreadable snapshot falls back to the portable replay.
    }
    return null;
  }
}
