# Source Code

Plain JavaScript ES modules. See the top-level `README.md` for how to run the game.

| Folder | Responsibility | May import |
| --- | --- | --- |
| `game/` | Rules and simulation. Pure: no DOM, no Three.js | nothing outside `game/` |
| `game/layout/` | The flat as data (rooms, walls, furniture, food spots) | `game/config.js` |
| `render/` | Three.js scene, models, particles, camera | `game/`, `three` |
| `input/` | Keyboard/mouse and touch → one input snapshot per frame | — |
| `ui/` | HUD, overlay screens, feedback text, storage | `game/` |
| `audio/` | Web Audio sound effects | — |
| `styles/` | CSS | — |

`main.js` is the only place these meet: it runs the loop, feeds input to `updateGame()`, and hands the returned events to the renderer, HUD and sound.

## Conventions

- Files are kebab-case; functions camelCase; constants SCREAMING_SNAKE.
- Coordinates: x east, y up, z south, in metres. The flat spans x −7…7, z −5…5.
- Player `yaw` follows Three.js camera rotation (0 looks towards −z). Mice and the rival use `heading = atan2(dx, dz)`.
- Tunable numbers live in `game/config.js`.
