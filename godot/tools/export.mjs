// Carries the look, shapes and sounds of the web game over to godot/raw. Run from the repo root: node godot/tools/export.mjs
import { build } from 'esbuild'; import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { mkdir, readFile, writeFile } from 'node:fs/promises'; import { spawnSync } from 'node:child_process';
const { chromium } = createRequire('/')('playwright'), R = 'godot/raw/';
const js = (await build({ entryPoints: ['godot/tools/export-entry.js'], bundle: true, format: 'esm', target: 'es2022', loader: { '.png': 'dataurl' }, write: false })).outputFiles[0].text, font = await readFile('src/art/pixel.woff2', 'base64');
const page = `<!doctype html><style>@font-face{font-family:"Gorilla Pixel";src:url(data:font/woff2;base64,${font})}</style><script type="module" src="/a.js"></script>`;
const srv = createServer((q, s) => { const a = q.url === '/a.js'; s.setHeader('content-type', a ? 'text/javascript' : 'text/html'); s.end(a ? js : page); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('page error:', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.run); const o = await p.evaluate(() => window.run()); await b.close(); srv.close();
await mkdir(R, { recursive: true }); await writeFile(R + 'meshes.bin', Buffer.from(o.bin, 'base64')); delete o.bin;
for (const [k, v] of Object.entries(o.images)) await writeFile(`${R}${k}.png`, Buffer.from(v.split(',')[1], 'base64')); delete o.images;
for (const [k, v] of Object.entries(o.sounds)) { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '32000', '-ac', '1', '-i', '-', ...(k === 'lobby' ? ['-c:a', 'libvorbis', '-q:a', '4', `${R}${k}.ogg`] : [`${R}${k}.wav`])], { input: Buffer.from(v, 'base64') }); if (r.status) throw Error(k + ': ' + r.stderr); } delete o.sounds;
await writeFile(R + 'world.json', JSON.stringify(o)); const kinds = {}; for (const m of o.meshes) (kinds[m.kind] ||= [0, 0]), kinds[m.kind][0]++, kinds[m.kind][1] += m.idx[1] / 3; console.log(kinds, 'colliders', o.colliders.length, 'targets', o.targets);
