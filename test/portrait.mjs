// Close-up renders of the cast, for judging the models.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire('/')('playwright'), out = process.env.SHOTS || '/tmp';
const srv = createServer(async (q, s) => { s.setHeader('content-type', 'text/html'); s.end(await readFile('dist/index.html')); }).listen(8126);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1400, height: 760 } }); p.on('pageerror', e => console.log('ERR', e.stack));
await p.goto('http://localhost:8126/'); await p.waitForFunction(() => window.gorillaParty?.stage);
for (const [n, cam, moods] of [['front', [0, .75, -1.7, 0, .55, 0], ['shock', 'happy', 'angry', 0]], ['side', [-1.5, .9, -1.1, 0, .5, 0], ['sad', 'smug', 'shock', 0]], ['rear', [1.2, 1, 1.5, 0, .5, 0], ['calm', 'calm', 'calm', 0]], ['pc', [-2.9, .75, -.95, -3.9, .75, -1.5], ['calm', 'calm', 'calm', 0]], ['wide', [1.5, 1.9, 5.5, -.8, 1, -3], ['happy', 'smug', 'shock', 0]]]) {
  await p.evaluate(([cam, mood]) => { const G = gorillaParty; G.manual = true; G.actors.slice(1).forEach((a, i) => { a.stopThinking(); a.face.set(mood[i], 99, mood[3]); for (let k = 0; k < 60; k++) a.face.update(1/60, k/60); a.cheer = 0; a.pos.set((i - 1) * -1.05, 0, 0); a.yaw = a.root.rotation.y = 0; }); G.step(.01); document.getElementById('menu').style.display = 'none'; const r = G.camera.parent; r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); G.camera.position.set(...cam.slice(0, 3)); G.camera.fov = 48; G.camera.updateProjectionMatrix(); r.updateMatrixWorld(); G.camera.lookAt(...cam.slice(3)); G.renderer.render(G.scene, G.camera); }, [cam, moods]); await p.screenshot({ path: `${out}/p-${n}.png` });
}
console.log(await p.evaluate(() => gorillaParty.renderer.info.render.triangles)); await b.close(); srv.close();
