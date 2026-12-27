// Bundles everything into one file, dist/index.html, that can be hosted anywhere.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, copyFile, readdir } from 'node:fs/promises';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', loader: { '.png': 'dataurl' }, write: false });
const font = await readFile('src/art/pixel.woff2', 'base64');
const html = (await readFile('src/index.html', 'utf8')).replace('__FONT__', () => `data:font/woff2;base64,${font}`).replace('__CODE__', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script'));
await mkdir('dist', { recursive: true }); await writeFile('dist/index.html', html); console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
for (const f of await readdir('src/app')) await copyFile(`src/app/${f}`, `dist/${f}`); // what makes it installable
