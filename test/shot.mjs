// Plays the real build in a browser: every minigame, then a whole party, checking for errors.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises';
const part = process.argv[2] || 'all', port = part === 'party' ? 8125 : 8123 + (process.argv[3] ? 100 + process.argv[3].length : 0);
const { chromium } = createRequire('/')('playwright'); const out = process.env.SHOTS || '/tmp';
const srv = createServer(async (q, s) => { s.setHeader('content-type', 'text/html'); s.end(await readFile('dist/index.html')); }).listen(port);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1100, height: 680 } }); const errs = [];
p.on('pageerror', e => { errs.push(e.message); console.log('PAGEERROR', e.stack); }); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && (errs.push(m.text()), console.log('CONSOLE', m.text())));
await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(2500); const snap = n => p.screenshot({ path: `${out}/${n}.png` }); await snap('menu');
await p.click('#play'); await p.waitForTimeout(800);
await p.evaluate(() => { const G = window.gorillaParty; G.manual = true; window.fast = async (sec, stop) => { const n = sec * 60; for (let i = 0; i < n; i++) { G.step(1 / 60); for (let k = 0; k < 8; k++) await null; if (stop && stop(G)) return i / 60; } return sec; }; window.draw = () => G.renderer.render(G.scene, G.camera); window.hit = id => G.touch(G.stage.targets.find(t => t.id === id), 0); });
const go = async (s, n) => { await p.evaluate(async s => { await fast(s); draw(); }, s); if (n) await snap(n); };
await go(1, 'lobby'); if (part === 'party') { await p.click('#cfg'); await p.waitForTimeout(300); await snap('form'); await p.fill('#f-name', 'Kiki!'); await p.click('#f-save'); await p.click('#f-caps button:nth-child(6)'); await p.click('#f-close'); const n = await p.evaluate(() => gorillaParty.player.name); console.log(n === 'Kiki' ? 'ok   the form saves a name' : 'FAIL form ' + n); await p.setViewportSize({ width: 740, height: 360 }); await go(.1, 'small'); await p.setViewportSize({ width: 1100, height: 680 }); }
if (part !== 'party') for (const [i, k] of (process.argv[3]?.split(',') || ['frenzy', 'lava', 'coconut', 'drums', 'crumble', 'sumo', 'peel']).entries()) {
  await p.evaluate(k => hit('mg:' + k), k); await go(1.5, k + '-intro'); await go(8 + (k === 'lava' ? 12 : 9), k);
  const r = await p.evaluate(async () => { const t = await fast(170, G => /wins?!$/.test(G.ui.last)); return [t, (document.getElementById('big-t').getAttribute('aria-label')||''), document.getElementById('big-s').textContent, G_live()]; function G_live() { return window.gorillaParty.live; } });
  console.log(k, JSON.stringify(r)); await go(9);
}
if (part !== 'games') { await p.evaluate(() => hit('r3'));
await p.evaluate(() => hit('go')); await go(3); await p.evaluate(() => { const G = gorillaParty; G.view ||= 0; G.camera.position.set(0, 9, 6); G.camera.rotation.set(-.42, 0, 0); draw(); }); await snap('island'); await go(2, 'board'); await go(14, 'board2'); const log = await p.evaluate(async () => { const G = window.gorillaParty, L = []; let l = ''; const t = await fast(2400, () => { const x = (document.getElementById('big-t').getAttribute('aria-label')||'') + ' / ' + document.getElementById('big-s').textContent; if (x !== l) { l = x; L.push(x); } return /the party!/.test(x); }); return [t, L.length, L.filter(x => /golden banana|Round|party|win|champ/i.test(x)).slice(-24), G.actors.map(a => [a.name, a.golds, a.bananas, a.wins]), G.renderer.info.memory]; });
console.log(JSON.stringify(log, null, 1)); await go(2, 'finale'); await go(14, 'back'); }
 console.log(errs.length ? 'FAILED ' + errs.length : 'NO ERRORS'); await b.close(); srv.close(); process.exit(errs.length ? 1 : 0);
