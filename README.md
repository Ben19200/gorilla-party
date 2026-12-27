# Gorilla Party

A cel-shaded VR party game for up to four gorillas, online or against the computer. You move with your arms.

- `npm install`, then `npm run build` makes `dist/index.html`: one file, no server code.
- `npm run serve` serves it locally.
- To play in a headset, host that file on any **https** address and open it in the headset's browser. Headsets refuse VR on plain http.

## Controls
| | Headset | Screen |
|---|---|---|
| Move | Push and pull the world with your hands | W A S D, or left thumb |
| Jump | Shove down hard | Space |
| Climb | Hold grip on wood and leaves, or keep slapping | Hold jump beside it |
| Fingers | Trigger bends the index finger, grip the other, resting your thumb folds the thumb. Bare-hand tracking works too | |
| Slap | Hit things | Click or F |
| Turn | Right stick | Mouse, or right thumb |
| Throw a peel | Hold trigger, swing, let go | Q or Throw |
| Make a face | A B X Y | 1 to 4 |
| Settings | Poke Menu on your left wrist, or use the computer | E, or Online and settings |
| Back to island / leave | Hold the left stick in for 1.5 seconds | Back to island |
| Scores | Raise your left hand | Always shown |

## Playing online
- **Play public** puts you in the first public server with a free seat. **Private code** joins that server, or opens it if nobody is there. `https://your-site/#CODE` is an invite link.
- Everyone you see is a real player. Someone can join or leave mid-party; in knockout games they watch until the next one.
- Stump Sumo, Hot Coconut, Peel Panic and Vine Tug need two players. On your own, the other games set you a target to beat.
- The first player in is the host: their machine runs the rules. If they leave, that server closes. They should keep the game open and in view.
- Players connect directly to each other (WebRTC), so the others in a server can technically see your internet address. The free public [PeerJS](https://peerjs.com) service introduces them; it has no uptime promise. To use your own, run `npx peerjs` somewhere and set its address in `options()` in `src/net.js`.
- Voice is off until you turn your mic on. Anyone can mute anyone for themselves, and the host can kick.

## Where things are
- `src/locomotion.js` arm movement; feel is tuned in `TUNE` at the top
- `src/board.js` lobby, island, pads, turns, awards
- `src/minigames.js` the ten minigames; add another to `MINIGAMES`
- `src/net.js` rooms, host and guests; `src/voice.js` voice chat; `src/computer.js` the island computer; `src/form.js` the same on a screen; `src/settings.js` what is remembered
- `src/gorilla.js` characters (`CAST`) and expressions (`MOODS`)
- `tools/font.py` draws the pixel font, `src/art/pixel.woff2`
- `src/hat.js` the cap
- `src/music.js` one original tune per place, written as numbers
- `src/menu.js` the wrist menu in a headset
- `src/ape.js` the rigged ape: fur, face picture, arms and fingers. `src/model.js` is made from the FBX by `tools/model.mjs`; the two pictures are in `src/art`
- `src/village.js` the lobby's river, bridge, hill and houses
- `src/decor.js` sky, sea, scenery; `src/ui.js` signs and the face cam

## Tests
`node test/offline.mjs` checks the installed copy opens without internet. `npm test` (movement and music), `npm run test:games`, `npm run test:party`, `npm run test:vr` (emulated Quest 3), `npm run test:online` (several browsers playing each other through a local PeerJS server). All but the first need Playwright.

## Headset app

`src/app/GorillaParty.apk` is the installable Meta Quest version, offered on `install.html`. It opens the live site, so it only needs rebuilding when its name, icon or permissions change.
`node tools/headset.mjs <folder>` writes the Android project (needs `npm i --no-save @meta-quest/bubblewrap-core@1.24.1`, JDK 17 or later and the Android SDK). Then run `./gradlew assembleRelease` there and sign the result with the original key, which is not in this repository. An app signed with a different key cannot update an installed one.
