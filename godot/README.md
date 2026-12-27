# Gorilla Party VR (Godot)

The headset version of Gorilla Party: a real app, with no website or browser. This is **stage one**: the valley, your gorilla, and moving with your arms. The board, minigames, online play and voice chat are still only in the web version.

**Controls:** push off the ground with your hands to run, shove down hard to jump, squeeze grip to hang from wood and leaves. The right stick turns. A, B, X and Y make faces. Slap the buttons to change your cap, fur, turning and music. The gorilla on the podium copies you.

## Install on a Quest
You need Developer Mode on the headset, a USB cable and a computer with SideQuest or `adb`: `adb install -r GorillaPartyVR.apk`. It appears under **Unknown Sources** as *Gorilla Party VR*, next to the older browser-based app if you have that.

## Work on it
Godot 4.7.2, standard build. Run `tools/setup.sh` once, open this folder in Godot, and export with the **Quest** preset (needs the Android SDK, Java and your own signing key).

| Where | What |
|---|---|
| `scripts/` | movement, solid shapes, the ape, the valley, the game loop |
| `shaders/` | cel shading, ink lines, fur, cap cloth, buttons, water, sky |
| `world/` | models, pictures and sounds, made from the web game by the two tools below |
| `tests/` | `move_test.gd` checks the movement rules, `shots.gd` plays it and saves pictures |

To refresh `world/` after changing the web game: `node godot/tools/export.mjs` from the repo root, then `godot --headless --path godot -s tools/pack.gd`.
