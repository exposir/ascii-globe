# ascii-globe

AsciiUI's **Network globe** in two places — a web hero and a terminal. One sphere, a 15° graticule, nine arcs carrying pulses between eight cities, a ten-step character ramp.

**Live:** <https://exposir.github.io/ascii-globe/> · MIT · Node 18+ · no dependencies

![the web hero: One globe, eight cities](docs/preview-web.png)

## In the box

| part | file | what it is |
| --- | --- | --- |
| **Web** | `index.html` | the script-tag hero: no build step, no framework |
| **Terminal** | `terminal/globe.mjs` | the same field maths in Node, drawn with 24-bit ANSI colour |
| **CLI** | `ascii-globe` | `frame`, `web`, `skill` subcommands; runs straight from GitHub with `npx` |
| **Skill** | `skills/ascii-globe/SKILL.md` | a coding-agent skill: routes, snippets, props, checks |

## Web

![the hero, turning](docs/demo-web.gif)

`index.html` is one file plus `favicon.svg`. It loads the AsciiUI runtime from a script tag and drops the piece into a hero:

```html
<ascii-piece name="globe" props='{"lines":"#A8A399","arcColor":"#F6C21C","focus":0.5,"labels":false,"spin":12}'></ascii-piece>
<script type="module" src="https://asciiui.site/v1/asciiui.js"></script>
```

- Load **JetBrains Mono** yourself (the hero does it with `@font-face` from asciiui.site) and set `:root { --ascii-font: "JetBrains Mono", ui-monospace, monospace; }`. Without it the art falls back to the system monospace and the character grid changes proportions.
- `<ascii-piece>` is the custom element the runtime defines; the canvas sits in its shadow root.
- The stage is 16:9 at the width of its parent. `fill` makes it fill a sized box, `transparent` drops the black background, `paused` holds a still.
- The runtime also brings drag to spin, the Pause button, pause when off screen or in a hidden tab, and a still poster with a Play button under `prefers-reduced-motion`.

`props` (camelCase, JSON):

| prop | default | notes |
| --- | --- | --- |
| `places` | San Francisco, New York, London, Lagos, Mumbai, Tokyo, Sydney, São Paulo | `[{ lat, lon, label? }]`, north and east positive |
| `arcs` | `[[0,1],[1,2],[2,3],[2,4],[4,5],[5,6],[0,5],[1,7],[7,3]]` | pairs of indexes into `places` |
| `labels` | `true` | names the first three facing places that have one |
| `spin` | `9` | degrees a second while nobody drags |
| `tilt` | `20` | degrees the north pole leans toward you |
| `focus` | `0.66` | where the globe sits on a wide stage: 0 left, 0.5 centre, 1 right |
| `lines` | `#5F7DB0` | graticule colour |
| `arcColor` | `#FFD3A1` | arc colour |
| `placeColor` | `#FFFFFF` | place colour |

Presets: `signal` (the defaults above) · `mono` · `oldMonitor` · `amber` · `digitalRain` · `printedPage` · `halftone` · `trueColour` · `brickMosaic` · `specimen`.

<p><img src="docs/preview-mobile.png" width="260" alt="the same hero at phone width"></p>

## Terminal

![the terminal renderer, turning](docs/demo-terminal.gif)

```sh
npx -y github:exposir/ascii-globe             # interactive
npm i -g github:exposir/ascii-globe           # or install it, then: ascii-globe
ascii-globe frame --cols 120                  # one ANSI frame to stdout
```

Node 18+, no packages.

- drag with the mouse to spin (with inertia); hovering leans the pole
- `space` pause / play, `q` quit
- alternate screen, hidden cursor and mouse reporting restored on exit; redraws on resize; only changed cells are sent each frame

Everything the web hero takes in `props` has a flag here, with the hero's values as defaults:

| flag | default | what it does |
| --- | --- | --- |
| `--spin <deg/s>` | 12 | degrees a second |
| `--tilt <deg>` | 20 | how far the north pole leans towards you |
| `--focus <0..1>` | 0.5 | where the globe sits on a wide stage |
| `--lines <#hex>` | `#A8A399` | graticule colour |
| `--arc-color <#hex>` | `#F6C21C` | arc colour |
| `--place-color <#hex>` | `#FFFFFF` | place colour |
| `--outlines <0..1>` | 0.45 | edge strokes on strong edges (Sobel); 0 turns them off |
| `--vignette <0..1>` | 0.3 | darkening towards the corners |
| `--fps <n>` | 30 | frame cap |
| `--cols <n>` | terminal width | stage width in cells |
| `--aspect <n>` | 0.5 | cell width ÷ cell height |
| `--still` | | poster frame, like `prefers-reduced-motion`; `space` starts it |
| `--frame`, `--t <sec>`, `--rows <n>` | `--t 2.4` | one plain ANSI frame, e.g. for pipes or screenshots |

What is the same as the web piece: the sphere projection and pose (spin, tilt, drag with inertia), per-cell 15° graticule sampling with a back-face pass, arcs lifted off the surface with a travelling pulse hidden behind the globe, place markers with opening rings, the ` .:-=+*#%@` ramp, Sobel edge strokes, the vignette, and stars around the rim.

What is not: the canvas glow pass (a pixel blur composited with `lighter`). A terminal cell has no sub-cell blur, so the terminal version is the crisper of the two.

## CLI

| command | what it does |
| --- | --- |
| `ascii-globe [options]` | interactive globe in the terminal |
| `ascii-globe frame [options]` | print one ANSI frame and exit (same as `--frame`) |
| `ascii-globe web [dir]` | copy the web hero — `index.html` + `favicon.svg` — into `dir` (default `.`, skips files that exist) |
| `ascii-globe skill` | print the path of the bundled agent skill |
| `ascii-globe skill install [dir]` | copy the skill into `dir` (default `~/.claude/skills`) |
| `ascii-globe --help`, `--version` | |

## Agent skill

`skills/ascii-globe/SKILL.md` is a ready-made agent skill (Claude Code, Codex, and anything that reads `name` + `description` front-matter): when to take the web route, the exact script-tag snippet and props table, the CLI flags, and how to check the result.

```sh
ascii-globe skill install                     # → ~/.claude/skills/ascii-globe
ascii-globe skill install ~/.codex/skills     # or wherever your agent looks for skills
```

## Layout

```
index.html            the web hero
favicon.svg
terminal/globe.mjs    terminal renderer + ascii-globe CLI
skills/ascii-globe/   agent skill (SKILL.md)
docs/                 screenshots and demo gifs used above
package.json          bin: ascii-globe
```

## Credits

The piece, its maths and the web runtime are [AsciiUI · Network globe](https://asciiui.site/animations/globe) (MIT). This repository is MIT too — see [LICENSE](LICENSE).