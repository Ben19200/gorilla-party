// Writes the Android project for the headset app. See README, Headset app.
import core from '@meta-quest/bubblewrap-core'; import { writeFile } from 'node:fs/promises';
const { TwaManifest, TwaGenerator, ConsoleLog } = core, site = 'https://ben19200.github.io/gorilla-party/', out = process.argv[2];
const m = new TwaManifest({ packageId: 'io.github.ben19200.gorillaparty', applicationId: '', host: 'ben19200.github.io', name: 'Gorilla Party', launcherName: 'Gorilla Party', display: 'standalone', orientation: 'landscape', themeColor: '#2a1036', themeColorDark: '#2a1036', navigationColor: '#2a1036', backgroundColor: '#1597b8', enableNotifications: false, enableMicrophone: true, startUrl: '/gorilla-party/', iconUrl: site + 'icon-512.png', splashScreenFadeOutDuration: 300, signingKey: { path: 'not-in-the-repo', alias: 'gorilla-party' }, appVersionCode: 1, appVersion: '1.0.0', shortcuts: [], webManifestUrl: site + 'manifest.webmanifest', fallbackType: 'customtabs', isMetaQuest: true, horizonOSAppMode: '2D', minSdkVersion: 29, fullScopeUrl: site, generatorApp: 'bubblewrap-cli' });
const e = m.validate(); if (e) throw Error(e); await new TwaGenerator().createTwaProject(out, m, new ConsoleLog('gen')); await m.saveToFile(out + '/twa-manifest.json');
// The template still names a closed repository and an old Android level
import { readFile } from 'node:fs/promises';
const edit = async (f, ...prs) => { let s = await readFile(f, 'utf8'); for (const [a, b] of prs) s = s.replaceAll(a, b); await writeFile(f, s); };
await edit(out + '/build.gradle', ['jcenter()', 'mavenCentral()']); await edit(out + '/app/build.gradle', ['compileSdkVersion 32', 'compileSdkVersion 34'], ['targetSdkVersion 32', '//noinspection ExpiredTargetSdkVersion\n            targetSdkVersion 34']);
