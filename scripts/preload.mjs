import { readFile, writeFile } from 'node:fs/promises';

// Everything the page's entry module imports, in the order a browser discovers it.
export async function moduleGraph(entry, read) {
  const found = [entry];
  for (const name of found) {
    const source = await read(name);
    for (const [, next] of source.matchAll(
      /(?:^|[;\n}])\s*(?:import|export)\b[^'"();]*["']\.\/([\w-]+\.js)["']/g,
    ))
      if (!found.includes(next)) found.push(next);
  }
  return found;
}
// Without this a browser learns of each module only after reading the one before it, one
// round trip per level of the graph.
export const preloadLinks = (html, modules) =>
  html.replace(
    /^(\s*)<link rel="stylesheet"/m,
    (line, indent) =>
      modules.map((name) => `${indent}<link rel="modulepreload" href="./${name}">`).join('') + line,
  );
export async function preloadModules(root) {
  const read = (name) => readFile(`${root}/${name}`, 'utf8'),
    html = await read('index.html'),
    linked = preloadLinks(html, await moduleGraph('app.js', read));
  if (linked === html) throw new Error('index.html has no stylesheet link to preload before');
  await writeFile(`${root}/index.html`, linked);
}
