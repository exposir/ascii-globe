# ascii-globe

AsciiUI's **Network globe** in two forms — the same sphere, 15° graticule, great-circle arcs and eight cities, drawn with a ten-step character ramp:

- **Web** (`index.html`) — the script-tag version: one HTML file, no build step, no framework, no dependencies.
- **Terminal** (`terminal/globe.mjs`) — the same field maths ported to Node, drawn into your terminal with 24-bit ANSI colour. Zero dependencies.

![web preview](docs/preview-web.png)

![terminal preview](docs/preview-terminal.png)

## Web

`index.html` is self-contained apart from `favicon.svg` and the AsciiUI loader:

- `<script type="module" src="https://asciiui.site/v1/asciiui.js"></script>` defines the `<ascii-piece>` custom element
- the hero places `<ascii-piece name="globe" props='{"lines":"#A8A399","arcColor":"#F6C21C","focus":0.5,"labels":false,"spin":12}'>`
- JetBrains Mono is loaded with `@font-face` from asciiui.site and pointed at with `:root { --ascii-font: "JetBrains Mono", ui-monospace, monospace; }`

Open `index.html` in a browser, or serve the folder (`python3 -m http.server 8000`) and visit `/`.

Everything else — the canvas renderer, drag to spin, the Pause button, the `prefers-reduced-motion` poster, pausing off-screen — comes from [AsciiUI](https://asciiui.site/animations/globe). See the [piece docs](https://asciiui.site/animations/globe.md) and the [script-tag install guide](https://asciiui.site/install/).

## Terminal

```sh
node terminal/globe.mjs            # interactive
node terminal/globe.mjs --help
node terminal/globe.mjs --frame    # print one ANSI frame and exit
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

## Layout

```
index.html            web hero
favicon.svg
terminal/globe.mjs    terminal renderer
docs/                 screenshots used above
```

## Credits

The piece, its maths and the web runtime are [AsciiUI · Network globe](https://asciiui.site/animations/globe) (MIT). This repository is MIT too — see [LICENSE](LICENSE).