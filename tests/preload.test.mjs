import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { moduleGraph, preloadLinks } from '../scripts/preload.mjs';

const site = (files) => async (name) => files[name];
test('the module graph follows static imports and exports once each, and skips lazy ones', async () => {
  const graph = await moduleGraph(
    'app.js',
    site({
      'app.js': `import { a } from './a.js';\nimport './b.js';\nconst c = import('./lazy.js');`,
      'a.js': `import{x}from"./b.js";export*from"./c.js";const s="import './no.js'";`,
      'b.js': `export const x = 1;`,
      'c.js': `import {\n  y,\n} from './a.js';`,
    }),
  );
  assert.deepEqual(graph, ['app.js', 'a.js', 'b.js', 'c.js']);
});
test('every module the page needs is announced ahead of the stylesheet', async () => {
  const web = (name) => readFile(new URL(`../web/${name}`, import.meta.url), 'utf8'),
    modules = await moduleGraph('app.js', web),
    html = preloadLinks(await web('index.html'), modules);
  assert.ok(modules.length > 40 && modules.includes('renderer.js') && modules.includes('names.js'));
  assert.ok(!modules.includes('gpu-gravity.js'), 'prototypes load on request');
  const links = [...html.matchAll(/modulepreload" href="\.\/([\w-]+\.js)"/g)].map((m) => m[1]);
  assert.deepEqual(links, modules);
  assert.ok(html.lastIndexOf('modulepreload') < html.indexOf('rel="stylesheet"'));
});
