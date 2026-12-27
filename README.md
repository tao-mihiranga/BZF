# BZF — Lanka Warriors

A mobile-first, browser-playable 3D fighting game built with **Three.js**.
Pick **Nadeeka** or **Bhanuka**, throw punches, kicks and martial-arts specials,
and face off while **Ashan** referees the match — complete with intro, ten-count
KO calls and raising the winner's hand. Fighters have procedural facial
expressions (focus, hurt, dizzy, victory, sweat, bruises) that react to damage.

## Run it

ES modules need an HTTP server (opening `index.html` via `file://` will not work):

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

On a phone, serve the folder from your computer and open the displayed
`http://<your-ip>:8080` address in the mobile browser. Portrait and landscape
layouts are supported, including phone safe-area insets; a rotate hint appears
in portrait.

## Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | Drag the floating joystick (left side) | Arrow keys / WASD |
| Jump | Drag joystick up | `W` / `↑` |
| Punch | PUNCH button | `J` |
| Kick | KICK button | `K` |
| Special (50 meter) | SPECIAL button | `L` |
| Block (hold) | BLOCK button / drag joystick down | `I` / `S` / `↓` |
| Pause | ⏸ button | `P` / `Esc` |

Best of 3 rounds, 60 seconds per round. Blocking reduces damage to chip.
Specials cost 50 meter; meter builds as you land and take hits.

## Project layout

- `index.html` — DOM, HUD, screens, touch controls, import map
- `css/style.css` — mobile-first styling
- `js/main.js` — game orchestrator: renderer, camera, match flow
- `js/fighter.js` — combat state machine and fighter animation
- `js/humanoid.js` — detailed procedural character models, outfits, hair, and gear
- `js/pose.js` — shared pose interpolation and clip sampling
- `js/config.js` — characters, moves, clips, tuning constants
- `js/arena.js` — dusk temple stage, crowd, torches, banners
- `js/referee.js` — Ashan: intro, KO count, winner ceremony
- `js/ai.js` — opponent AI
- `js/face.js` — procedural facial expressions
- `js/input.js`, `js/ui.js`, `js/audio.js`, `js/effects.js`, `js/utils.js`
- `vendor/three/` — local Three.js build + postprocessing (bloom)

## Tests

Headless tests run in Node (no browser needed). Install the pinned Three.js
package, then run the full suite:

```bash
npm install
npm test             # characters, combat, arena, game-flow, and mobile regression tests
npm run test:range   # move range tuning probe
```
