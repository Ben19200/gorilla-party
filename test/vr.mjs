// Runs the real build against Meta's emulated Quest 3 and moves only by swinging the controllers.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/')('playwright'); const out = process.env.SHOTS || '/tmp';
const srv = createServer(async (q, s) => { s.setHeader('content-type', 'text/html'); s.end(await readFile('dist/index.html')); }).listen(8124);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1200, height: 640 } }); let bad = 0;
p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.stack); }); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && console.log('CONSOLE', m.text()));
await p.addInitScript({ path: 'node_modules/iwer/build/iwer.min.js' }); await p.addInitScript(() => { window.dev = new IWER.XRDevice(IWER.metaQuest3); dev.installRuntime({ forceInstall: true }); dev.stereoEnabled = true; dev.position.set(0, 1.6, 0); });
await p.goto('http://localhost:8124/'); await p.waitForSelector('#vr:not([hidden])', { timeout: 8000 }); await p.waitForTimeout(1500);
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
await p.evaluate(() => { window.arms = (x, y, z, x2 = -x, y2 = y, z2 = z) => { dev.controllers.left.position.set(x, 1.6 + y, z); dev.controllers.right.position.set(x2, 1.6 + y2, z2); }; arms(-.3, -.3, -.4); });
await p.click('#vr'); await p.waitForFunction(() => gorillaParty.vr); await p.waitForTimeout(3000);
const st = () => p.evaluate(() => ({ h: gorillaParty.loco.head.toArray(), y: gorillaParty.loco.yaw, big: gorillaParty.ui.last }));
let s = await st(); ok('eyes at gorilla height', Math.abs(s.h[1] - 0.58) < 0.08, s.h[1].toFixed(2)); await p.screenshot({ path: `${out}/vr.png` });
// swing over animation frames, whatever the frame rate is
await p.evaluate(() => { window.swing = (sec, f) => new Promise(r => { const t0 = gorillaParty.time; const k = () => { const t = (gorillaParty.time - t0) / sec; f(Math.min(1, t)); t < 1 ? setTimeout(k, 4) : r(); }; k(); }); });
await p.evaluate(async () => { await swing(.6, t => arms(-.3, -.3 - .45 * t, -.4 - .1 * t)); for (let i = 0; i < 3; i++) { await swing(.3, t => arms(-.3, -.75, -.5 + t)); await swing(.3, t => arms(-.3, -.2, .5 - t)); } });
const s2 = await st(); ok('swinging the arms runs forward', s2.h[2] < s.h[2] - 1, `${s.h[2].toFixed(2)} -> ${s2.h[2].toFixed(2)}`);
await p.evaluate(async () => { gorillaParty.teleport(gorillaParty.stage.spawns[0].clone().setZ(-1.9), 0); await swing(.4, () => arms(-.3, -.1, -.4)); });
await p.evaluate(() => { dev.controllers.right.updateAxes?.('thumbstick', 1, 0); }); await p.waitForTimeout(700); const s3 = await st(); await p.evaluate(() => { dev.controllers.right.updateAxes?.('thumbstick', 0, 0); }); await p.waitForTimeout(500); ok('stick snap-turns 30 degrees once', Math.abs(s3.y + Math.PI / 6) < 0.01, s3.y.toFixed(2));
await p.evaluate(async () => { gorillaParty.teleport(gorillaParty.stage.spawns[0].clone().set(0, 0, -2.4), 0); await swing(.5, () => arms(-.2, .3, -.5)); await swing(.5, t => arms(-.2, .3 - .5 * t, -.8 - .2 * t)); });
await p.waitForTimeout(2500); const left = await p.evaluate(() => gorillaParty.stage.targets.length); ok('slapping the drum starts the party', left < 5, `${left} targets`); await p.screenshot({ path: `${out}/vr2.png` });
await p.evaluate(() => swing(5, () => arms(-.3, -.3, -.4))); await p.evaluate(() => swing(5, () => arms(-.3, -.15, -.55, .35, -.3, -.4))); await p.screenshot({ path: `${out}/vr3.png` });
console.log(await p.evaluate(() => { const G = gorillaParty, r = G.renderer.info.render, tick = []; for (let i = 0; i < 200; i++) { const t = performance.now(); G.step(1 / 72); tick.push(performance.now() - t); } tick.sort((a, b) => a - b); return JSON.stringify({ calls: r.calls, triangles: r.triangles, logicMsMedian: +tick[100].toFixed(2) }); })); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
