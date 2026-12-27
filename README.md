# Gorilla Party

A VR party game for one player and three computer gorillas. You move with your arms.

- `npm install`, then `npm run build` makes `dist/index.html`: one file, no server code.
- `npm run serve` serves it locally.
- To play in a headset, host that file on any **https** address and open it in the headset's browser. Headsets refuse VR on plain http.

## Controls
| | Headset | Screen |
|---|---|---|
| Move | Push and pull the world with your hands | W A S D, or left thumb |
| Jump | Shove down hard | Space |
| Climb | Hold grip on wood and leaves, or keep slapping | Hold jump beside it |
| Slap | Hit things | Click or F |
| Turn | Right stick | Mouse, or right thumb |
| Scores | Raise your left hand | Always shown |

## Where things are
- `src/locomotion.js` arm movement; feel is tuned in `TUNE` at the top
- `src/board.js` lobby, island, pads, turns, awards
- `src/minigames.js` the five minigames; add another to `MINIGAMES`
- `src/gorilla.js` characters (`CAST`) and expressions (`MOODS`)
- `src/decor.js` sky, sea, scenery; `src/ui.js` signs and the face cam

## Tests
`npm test` (movement), `npm run test:games`, `npm run test:party`, `npm run test:vr` (emulated Quest 3). The last three need Playwright.
