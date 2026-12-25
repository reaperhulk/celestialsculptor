import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../playwright.config.js';
test('Chromium launch settings cannot leak through global defaults into other engines', () => {
  assert.equal(config.use.channel, undefined);
  assert.equal(config.use.launchOptions, undefined);
  const engines = new Set();
  for (const project of config.projects) {
    engines.add(project.use.browserName);
    if (project.use.browserName === 'chromium') assert.equal(project.use.channel, 'chromium');
    else {
      assert.equal(project.use.channel, undefined);
      assert.equal(project.use.launchOptions, undefined);
    }
  }
  assert.deepEqual([...engines].sort(), ['chromium', 'firefox', 'webkit']);
});
test('a wall-clock test runs once, after every project that would share the machine', () => {
  const alone = config.projects.find(({ name }) => name === 'phone-alone'),
    // Apple hardware has its own job and its own runner.
    others = config.projects.map(({ name }) => name).filter((name) => !/alone|metal/.test(name));
  assert.deepEqual([...alone.dependencies].sort(), others.sort());
  const title = 'Observe opens on the largest swarm without stalling the page @alone',
    runs = config.projects.filter(
      ({ grep = /./, grepInvert = /^$/, testMatch }) =>
        !testMatch && grep.test(title) && !grepInvert.test(title),
    );
  assert.deepEqual(
    runs.map(({ name }) => name),
    ['phone-alone'],
  );
});
