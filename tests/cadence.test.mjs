import test from 'node:test';
import assert from 'node:assert/strict';
import { FrameClock, FrameQueue, ResolutionGovernor, resolutionFloor } from '../web/cadence.js';
function frames(options) {
  const clock = new FrameClock();
  let count = 0;
  for (let i = 0; i < 120; i++) if (clock.due((i * 1000) / 120, options)) count++;
  return count;
}
test('drawing work scales with playback and display settings without advancing physics', () => {
  assert.equal(frames({ playing: true }), 60);
  assert.equal(frames({ playing: true, batterySaver: true }), 30);
  assert.equal(frames({}), 30);
  assert.equal(frames({ reduceMotion: true }), 15);
  assert.equal(frames({ hidden: true }), 0);
  const clock = new FrameClock();
  assert.ok(clock.due(0));
  assert.equal(clock.due(1, { hidden: true }), false);
  assert.ok(clock.due(2));
});
test('small browser frame jitter does not halve high-quality playback cadence', () => {
  const clock = new FrameClock();
  let count = 0;
  for (let i = 0; i < 600; i++)
    if (clock.due((i * 1000) / 60 + (i % 2 ? 0.2 : -0.2), { playing: true })) count++;
  assert.equal(count, 600);
  const highRefresh = new FrameClock();
  let rendered = 0;
  for (let i = 0; i < 1200; i++)
    if (highRefresh.due((i * 1000) / 120 + (i % 2 ? 0.1 : -0.1), { playing: true })) rendered++;
  assert.equal(rendered, 600);
});
test('a still scene rests between expensive frames, but motion never waits', () => {
  assert.equal(frames({ cost: 3 }), 30);
  assert.equal(frames({ cost: 40 }), 7);
  assert.equal(frames({ cost: 4000 }), 1);
  assert.equal(frames({ cost: 40, playing: true }), 60);
});
test('drawing gets coarser until frames stop holding the page, and does not flicker', () => {
  const governor = new ResolutionGovernor(),
    // A graphics processor whose time follows the area it fills.
    run = (full, frames) => {
      for (let i = 0; i < frames; i++) governor.record(full * governor.scale ** 2);
      return governor.scale;
    };
  assert.equal(run(120, 300), 1, 'an ordinary slow frame changes nothing');
  governor.record(900);
  assert.equal(governor.record(30), 1, 'one long pause is not a trend');
  const settled = run(600, 16);
  assert.ok(600 * settled ** 2 < 180, `settled at ${settled}`);
  assert.equal(run(600, 400), settled);
  assert.equal(run(4000, 20), 0.5, 'and never coarser than half');
  assert.deepEqual([1, 2].map(resolutionFloor), [0.7, 0.5]);
  assert.equal(run(5, 5000), 1, 'full detail returns once there is room');
});
test('no frame is started while a slow graphics processor is still busy with the last', () => {
  const done = new Set(),
    gl = {
      SYNC_STATUS: 1,
      UNSIGNALED: 0,
      made: 0,
      fenceSync() {
        return ++this.made;
      },
      flush() {},
      getSyncParameter: (sync) => Number(done.has(sync)),
      deleteSync: (sync) => done.delete(sync),
    },
    queue = new FrameQueue(gl);
  queue.sent(0);
  assert.equal(queue.full, false, 'a quick device may work on two');
  queue.sent(16);
  assert.equal(queue.full, true);
  done.add(1);
  assert.deepEqual(queue.finished(20), [20]);
  assert.equal(queue.full, false);
  done.add(2);
  assert.deepEqual(queue.finished(400), [384]);
  queue.sent(410);
  assert.equal(queue.full, true, 'a slow one gets them singly');
  queue.forget();
  done.add(3);
  assert.deepEqual(queue.finished(9000), [], 'time out of sight is not counted');
  assert.equal(queue.full, false);
  assert.equal(done.size, 0);
});
