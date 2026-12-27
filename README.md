# ascii-globe

AsciiUI's **Network globe** in two forms — the same sphere, 15° graticule, great-circle arcs and eight cities, drawn with a ten-step character ramp:

- **Web** (`index.html`) — the script-tag version: one HTML file, no build step, no framework, no dependencies.
- **Terminal** (`terminal/globe.mjs`) — the same field maths ported to Node, drawn into your terminal with 24-bit ANSI colour. Zero dependencies. Also installs as the `ascii-globe` CLI.

![web preview](docs/preview-web.png)

![terminal preview](docs/preview-terminal.png)

Or open the live web version: <https://exposir.github.io/ascii-globe/>

## CLI

```sh
npx -y github:exposir/ascii-globe            # interactive globe
npm i -g github:exposir/ascii-globe          # then just: ascii-globe
```

| command | what it does |
| --- | --- |
| `ascii-globe [options]` | interactive globe in the terminal |
| `ascii-globe frame [options]` | print one ANSI frame and exit (same as `--frame`) |
| `ascii-globe web [dir]` | copy the web hero — `index.html` + `favicon.svg` — into `dir` (default `.`, skips files that exist) |
| `ascii-globe skill` | print the path of the bundled agent skill |
| `ascii-globe skill install [dir]` | copy the skill into `dir` (default `~/.claude/skills`) |
| `ascii-globe --help`, `--version` | |

## Web

`index.html` is self-contained apart from `favicon.svg` and the AsciiUI loader:

- `<script type="module" src="https://asciiui.site/v1/asciiui.js"></script>` defines the `<ascii-piece>` custom element
- the hero places `<ascii-piece name="globe" props='{"lines":"#A8A399","arcColor":"#F6C21C","focus":0.5,"labels":false,"spin":12}'>`
- JetBrains Mono is loaded with `@font-face` from asciiui.site and pointed at with `:root { --ascii-font: "JetBrains Mono", ui-monospace, monospace; }`

Open `index.html` in a browser, or serve the folder (`python3 -m http.server 8000`) and visit `/`.

Everything else — the canvas renderer, drag to spin, the Pause button, the `prefers-reduced-motion` poster, pausing off-screen — comes from [AsciiUI](https://asciiui.site/animations/globe). See the [piece docs](https://asciiui.site/animations/globe.md) and the [script-tag install guide](https://asciiui.site/install/).

## Terminal

```sh
ascii-globe                        # interactive (or: node terminal/globe.mjs)
ascii-globe --help
ascii-globe frame --cols 120       # print one ANSI frame and exit (or: node terminal/globe.mjs --frame)
```

Node 18+, no packages.

- drag with the mouse to spin (with inertia); hovering leans the pole
- `space` pause / play, `q` quit
- runs on the alternate screen, restores the cursor and mouse on exit, redraws on resize, sends only changed cells per frame

Options (defaults match the web hero):

| flag | default | what it does |
| --- | --- | --- |
| `--spin <deg/s>` | 12 | degrees a second |
| `--tilt <deg>` | 20 | how far the north pole leans towards you |
| `--focus <0..1>` | 0.5 | where the globe sits on a wide stage |
| `--lines <#hex>` | `#A8A399` | graticule colour |
| `--arc-color <#hex>` | `#F6C21C` | arc colour |
| `--place-color <#hex>` | `#FFFFFF` | place colour |
| `--outlines <0..1>` | 0.45 | edge strokes on strong edges (Sobel), 0 turns them off |
| `--vignette <0..1>` | 0.3 | darkening towards the corners |
| `--fps <n>` | 30 | frame cap |
| `--cols <n>` | terminal width | stage width in cells |
| `--aspect <n>` | 0.5 | cell width ÷ cell height |
| `--still` | | poster frame, like `prefers-reduced-motion`; `space` starts it |
| `--frame`, `--t <sec>`, `--rows <n>` | `--t 2.4` | one plain ANSI frame, e.g. for pipes or screenshots |

What is the same as the web piece: the sphere projection and pose (spin, tilt, drag with inertia), per-cell 15° graticule sampling with a back-face pass, arcs lifted off the surface with a travelling pulse hidden behind the globe, place markers with opening rings, the ` .:-=+*#%@` ramp, Sobel edge strokes, the vignette, and stars around the rim.

What is not: the canvas glow pass (a pixel blur composited with `lighter`). A terminal cell has no sub-cell blur, so the terminal version is the crisper of the two.

## Agent skill

`skills/ascii-globe/SKILL.md` is a ready-made agent skill (Claude Code, Codex, and anything that reads `name` + `description` front-matter): when to take the web route, the exact script-tag snippet and props table, the CLI flags, and how to check the result.

```sh
ascii-globe skill install                     # → ~/.claude/skills/ascii-globe
ascii-globe skill install ~/.codex/skills     # or wherever your agent looks for skills
```

## Layout

```
index.html            web hero
favicon.svg
terminal/globe.mjs    terminal renderer + ascii-globe CLI
skills/ascii-globe/   agent skill (SKILL.md)
docs/                 screenshots used above
package.json          bin: ascii-globe
```

## Credits

The piece, its maths and the web runtime are [AsciiUI · Network globe](https://asciiui.site/animations/globe) (MIT). This repository is MIT too — see [LICENSE](LICENSE).