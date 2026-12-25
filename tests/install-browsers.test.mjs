import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const run = (INSTALL_COMMAND, ...args) =>
  spawnSync(process.execPath, ['scripts/install-browsers.mjs', ...args], {
    env: { ...process.env, INSTALL_COMMAND, INSTALL_LIMIT_MS: '300', CI: '' },
    encoding: 'utf8',
    timeout: 20_000,
  });
test('a stuck browser download is stopped and tried again, three times at most', () => {
  const stuck = run('sleep', '30');
  assert.equal(stuck.status, 1);
  assert.equal(stuck.stderr.match(/No end after/g).length, 3);
  assert.equal(run('false').status, 1);
  assert.equal(run('true').status, 0);
  assert.equal(run('no-such-program').status, 1);
});
