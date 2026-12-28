# ascii-globe

AsciiUI in the terminal: a tiny headless **stage** that turns a `field(ctx, props)` function into 24-bit ANSI glyphs, nine pieces ported from [AsciiUI](https://asciiui.site) — globe, starfield, matrix rain, pulse wave, torus knot, terrain, aurora, solar eclipse, orbit loader — five **diagrams** that draw a real engineering picture instead of a mood (a request flowchart, a tiered architecture, a service sequence, a trace waterfall, and a service node card with its dependencies), and the script-tag web hero that started it.

**Live:** [the hero](https://exposir.github.io/ascii-globe/) · [the playground](https://exposir.github.io/ascii-globe/demo.html) · [diagrams](https://exposir.github.io/ascii-globe/demo.html#diagrams) · MIT · Node 18+ · no dependencies

![the web hero: One globe, eight cities](docs/preview-web.png)

## In the box

| part | file | what it is |
| --- | --- | --- |
| **Web** | `index.html` | the script-tag hero: no build step, no framework |
| **Stage** | `terminal/stage.mjs` | field → glyphs: ramps, braille, sparse rain, Sobel edges, vignette, palettes, presets |
| **Pieces** | `terminal/pieces/` | nine AsciiUI animations, one field function each, maths ported 1:1 |
| **Diagrams** | `terminal/diagrams/` | five work diagrams on a character canvas — boxes, arrows and labels placed cell by cell, up to a full service card as one node |
| **CLI** | `ascii-globe` | `play`, `frame`, `list`, `diagram`, `diagrams`, `web`, `skill`; runs straight from GitHub with `npx` |
| **Skill** | `skills/ascii-globe/SKILL.md` | a coding-agent skill: routes, snippets, props, checks |
| **Playground** | `demo.html` | single-file page that runs the stage, the nine pieces and the five diagrams live in the browser, screenshots included; built by `npm run demo` |

## Playground

![the playground: the terminal stage running the torus knot, with piece, look and prop controls beside it](docs/preview-demo.png)

<https://exposir.github.io/ascii-globe/demo.html> runs `terminal/stage.mjs` and the nine pieces in the browser — one `<script type="module">` with both inlined, no runtime dependency on AsciiUI. It is not a recording: every frame is the stage's own output, painted into a grid of spans instead of ANSI.

- switch piece, preset, style, palette, outlines, vignette, flat colour, or any custom ramp and colour stops — the picture and the look summary change with them
- every piece exposes the props its field reads (sliders, switches, colours, the loader's `progress`), plus `n` / `p` / `space` and drag / hover on the screen itself
- the CLI command that reproduces the current frame is printed under the terminal and updates as you go; *copy ANSI frame* puts the exact `frame` output on your clipboard
- the clock, frame counter and params are the stage's, so `frame` at the same `--t` prints the same bytes
- a second terminal below it runs the five diagrams — pick one, pause, restart, or copy its ANSI frame; the bytes match `ascii-globe diagram <name> --cols 100 --rows 28 --t <posterT>`, and on narrow screens the frame scrolls sideways instead of shrinking below its minimum width
- the page speaks English and Chinese: the `中文` / `EN` button in the top bar swaps the labels, the copy, the piece and diagram descriptions — the terminal output itself stays the CLI's own. The choice is remembered; a `zh-CN` browser opens in Chinese

<p><img src="docs/preview-zh.png" width="760" alt="the playground in Chinese: 九段动画，五张工作图，一个终端 stage"></p>

`node scripts/build-demo.mjs` (or `npm run demo`) rebuilds `demo.html` from `terminal/stage.mjs`, `terminal/pieces/*.mjs`, `terminal/diagrams/*.mjs` and `scripts/demo/template.html`, and inlines the screenshots it shows (`docs/*.png`) as data URIs — so the one file still renders every picture when it is copied somewhere without a `docs/` folder beside it. Edit those, not the built file.

## Diagrams

![the diagrams section of the playground: the service cards diagram in a terminal, the five diagrams listed beside it](docs/preview-diagrams.png)

The stage turns a field into glyphs; the other renderer is a **character canvas** that places boxes, lines, labels and arrows cell by cell from a diagram's own data — enough for a node to be a whole card (header, gauges, a nested handler chain, a pod table). Every frame is the complete drawing — the whole chart is on screen from the first moment, and the motion is one accent on top of it: the run, hop or message in flight lights up, or the trace playhead sweeps. Nothing has to be watched from the start to be understood, so a paused frame, a `--frame` at any `--t` or a copied ANSI frame reads on its own. These are the pictures a runbook, a design doc or an incident review actually reaches for. No preset or palette flags here: a diagram picks its own colours and its own layout. The same `draw(c, t)` runs in `ascii-globe diagram`, in a `--frame` at any `--t`, and in the playground at <https://exposir.github.io/ascii-globe/demo.html#diagrams>.

![five diagrams: request flowchart, request architecture, order sequence, request trace, service cards](docs/diagrams.png)

| diagram | min | loop | what it shows |
| --- | --- | --- | --- |
| `flowchart` | 62×28 | 21.8 s | `POST /v1/orders` walking a decision flow — api key, quota, cache, stock — four runs, four outcomes. The whole chart is drawn every frame, success exits green and error exits red at rest; the run in progress lights its route, the token hops along it, and the outcome it reaches turns bright green or red. |
| `architecture` | 94×27 | 9.4 s | A checkout request through four tiers — clients, edge, services, data. Every tier, component and arrow is drawn at once; the hop in flight lights up as the token walks it. The tier titles carry the totals — clients 1, edge 8, services 92, data 27 ms — and the footer the slowest step: payments, 46 ms. |
| `sequence` | 88×24 | 10.9 s | An order across six participants — client, gateway, orders, inventory, payments, kafka. All nine messages are on the diagram at once: calls solid, replies and the async event dashed. The message in flight is amber, with a pointer in the left margin and its two participants. |
| `trace` | 82×20 | 7.7 s | A 128 ms request as a distributed trace waterfall: ten spans indented by call depth, every bar drawn to the 128 ms scale. A playhead sweeps the trace and the spans it passes brighten; the critical path — gateway → orders → payments, 46 ms — is amber. |
| `cards` | 96×28 | 9.6 s | `orders-api` as one full node card — title bar with health, CPU and memory gauges, a four-step handler chain drawn inside the card, a pod table and an owner line — beside four dependency cards (redis, postgres, payments, kafka) and a recent-events log. The step in flight lights its handler box, its arrow, the connector and the card it calls; the request finishes in 142 ms. |

```sh
npx -y github:exposir/ascii-globe diagrams                    # list the five
npx -y github:exposir/ascii-globe diagram flowchart           # interactive; n / p switch, space pauses, q quits
npx -y github:exposir/ascii-globe diagram trace --cols 100 --rows 28 --t 3.9   # one ANSI frame on stdout
```

- each diagram declares a minimum canvas (the `min` column); a terminal smaller than that gets a `needs 62 × 28 cells` notice instead of a squashed drawing
- `--cols`, `--rows`, `--t`, `--still`, `--frame` work as they do for pieces; `--preset`, `--style`, `--palette`, `--colour`, `--outlines`, `--vignette` are for the pieces and do not apply
- the status line names the current step (`run 2/4 · rate limited · quota left? —no→ 429 rate limited`, `hop 7/10 · services/inventory · reserve sku_104 · 18 ms · total 55 ms`, `message 7/9 · orders → kafka · emit created · async`, `t 47 ms · payments charge · 46 ms · critical`, `step 3/4 · charge 42.00 · payments · 96 ms` → `request done · 142 ms · 4 steps · 4 dependencies`)

### Drawing one

A diagram is data plus a pure `draw(c, t)` — no imports, no state, so `--t`, pause and the browser canvas all land on the same frame.

```js
// terminal/diagrams/<slug>.mjs
export default {
  slug: "flowchart",
  name: "Request flowchart",
  description: "…one sentence for `ascii-globe diagrams`…",
  minCols: 62, minRows: 28,
  duration: 21.8, posterT: 4.9,
  draw(c, t) { /* c is a cols × rows character canvas; paint it for time t */ },
  status(t) { return "one line for the status bar"; },
};
```

`createCanvas(cols, rows)` returns `c` with `cols`, `rows`, `clear()`, `put(x, y, ch, colour)`, `text(x, y, "label", colour)` (returns the end column), `hline(x, y, len, colour, ch?)`, `vline(x, y, len, colour, ch?)`, `fill(x, y, w, h, ch, colour)` and `box(x, y, w, h, { col, title, titleCol, titleRight, titleRightCol, style: "round" | "single" | "double" | "heavy" })` (`titleRight` puts a right-aligned label in the top border, e.g. a health dot). Colours are `#rrggbb`. `c.st` is the same cell state `stage.mjs` produces (`ch`, `lit`, `r/g/b`), so the diff writer, `plainFrame()` and `--frame` are shared with the pieces. Add one import to `terminal/diagrams/index.mjs` and `ascii-globe diagram <slug>` picks it up.

## Web

![the hero, turning](docs/demo-web.gif)

`index.html` is one file plus `favicon.svg`. It loads the AsciiUI runtime from a script tag and drops the piece into a hero:

```html
<ascii-piece name="globe" props='{"lines":"#A8A399","arcColor":"#F6C21C","focus":0.5,"labels":false,"spin":12}'></ascii-piece>
<script type="module" src="https://asciiui.site/v1/asciiui.js"></script>
```

- Load **JetBrains Mono** yourself (the hero does it with `@font-face` from asciiui.site) and set `:root { --ascii-font: "JetBrains Mono", ui-monospace, monospace; }`. Without it the art falls back to the system monospace and the character grid changes proportions.
- `<ascii-piece>` is the custom element the runtime defines; the canvas sits in its shadow root. Any of the hundred-odd AsciiUI animations takes the same tag — just change `name`.
- The stage is 16:9 at the width of its parent. `fill` makes it fill a sized box, `transparent` drops the black background, `paused` holds a still.
- The runtime also brings drag to spin, the Pause button, pause when off screen or in a hidden tab, and a still poster with a Play button under `prefers-reduced-motion`.

`props` for `globe` (camelCase, JSON):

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

![the globe in a terminal, turning](docs/demo-terminal.gif)

```sh
npx -y github:exposir/ascii-globe                    # globe, interactive
npx -y github:exposir/ascii-globe list               # the catalogue: nine pieces, defaults, mouse hints
npx -y github:exposir/ascii-globe torus-knot          # any piece by name
npx -y github:exposir/ascii-globe frame pulse-wave --cols 100   # one ANSI frame on stdout
```

`npm i -g github:exposir/ascii-globe` puts `ascii-globe` on your PATH if you would rather not type `npx`.

- mouse drag / hover does what the piece does on the web: spins the globe and the knot, steers the stars, leans the wave, raises terrain, sends a breeze through the aurora, shifts the eclipse flare
- `n` / `p` next / previous piece; `space` pause / play; `q` quit
- alternate screen, hidden cursor and mouse reporting come back on exit; a resize redraws; every frame sends only the cells that changed

The torus knot below is raymarched per braille sub-dot — 2 × 4 samples per terminal cell — at roughly 35 ms a frame in plain Node:

![the torus knot, turning](docs/demo-terminal-torus-knot.gif)

### The nine pieces

| | | |
| --- | --- | --- |
| <img src="docs/terminal-globe.png" width="280" alt="globe"><br>`globe` · signal · classic · drag to spin | <img src="docs/terminal-starfield.png" width="280" alt="starfield"><br>`starfield` · signal · classic · move to steer | <img src="docs/terminal-matrix-rain.png" width="280" alt="matrix rain"><br>`matrix-rain` · digitalRain · sparse |
| <img src="docs/terminal-pulse-wave.png" width="280" alt="pulse wave"><br>`pulse-wave` · signal · braille · move to lean, click for a pulse | <img src="docs/terminal-torus-knot.png" width="280" alt="torus knot"><br>`torus-knot` · trueColour · braille · drag to spin | <img src="docs/terminal-terrain-wave.png" width="280" alt="terrain wave"><br>`terrain-wave` · trueColour · braille · move to raise a swell |
| <img src="docs/terminal-aurora-ribbon.png" width="280" alt="aurora ribbon"><br>`aurora-ribbon` · trueColour · braille · move for a breeze | <img src="docs/terminal-solar-eclipse.png" width="280" alt="solar eclipse"><br>`solar-eclipse` · trueColour · braille · move to shift the flare | <img src="docs/terminal-orbit-loader.png" width="280" alt="orbit loader"><br>`orbit-loader` · signal · classic · `--props '{"progress":0.4}'` |

`ascii-globe list` prints the same thing with a sentence on each piece.

### Looks

A preset picks style, palette, outlines and vignette. `--style`, `--palette`, `--colour`, `--outlines` and `--vignette` override any of them, per piece or per frame.

![six looks of the same globe](docs/terminal-looks.png)

Top row: `--preset signal`, `--preset amber`, `--preset oldMonitor` (phosphor). Bottom row: `--preset trueColour` (the 70-glyph detailed ramp), `--preset mono --style blocks`, `--preset trueColour --style braille`.

- **styles** `classic` (` .:-=+*#%@`) · `detailed` (70 glyphs, low ink to high) · `blocks` (` ░▒▓█`) · `braille` (2 × 4 dot cells) · `sparse` (the digital-rain cut) · `phosphor` (classic ramp, meant for the phosphor palette) · `dots` / `dither` / `tiles` / `bricks` (nearest ramp) — or any ramp you like: `--style " .oO@"`.
- **palettes** `source` (the piece's own colours) · `mono` · `amber` · `phosphor` · `ice` · `bloom` — or your own stops, low to high: `--palette "#3B6CFF,#9EE7FF"`.
- **presets** `signal` · `mono` · `oldMonitor` · `amber` · `digitalRain` · `halftone` · `trueColour` · `brickMosaic` · `specimen` · all of AsciiUI's except `printedPage` (ink on paper has no dark-terminal reading).
- **`--colour '#ffcc00'`** paints every lit cell one colour, ignoring the palette.

### Piece props

`--props '<json>'` takes the same camelCase keys the web piece takes; anything not listed keeps its default. `globe`'s props also work as top-level flags (`--spin 30 --focus 0.4 --arc-color '#F6C21C'`), as they did in the first release.

| piece | `--props` keys (defaults) | mouse |
| --- | --- | --- |
| `globe` | `spin` 12 · `tilt` 20 · `focus` 0.5 · `lines` `#A8A399` · `arcColor` `#F6C21C` · `placeColor` `#FFFFFF` · `places` · `arcs` | drag to spin |
| `starfield` | `density` 1 · `streaks` true · `steer` 0.35 · `ink` `#E8F0FF` | move to steer |
| `matrix-rain` | `density` 0.85 · `length` 1 · `mesh` true · `ink` `#7CFFB2` | |
| `pulse-wave` | `mode` `harmonic` \| `spectrum` \| `ribbon` · `bands` 12 · `amplitude` 0.85 · `baseColor` `#4870FF` · `peakColor` `#F4F1EA` | move to lean, click for a pulse |
| `torus-knot` | `twists` 3 · `thickness` 0.24 · `spin` 22 · `shine` 0.9 · `ink` `#6384FF` · `rimColor` `#F4F1EA` | drag to spin |
| `terrain-wave` | `elevation` 1.15 · `contours` 9 · `horizon` 0.38 · `ridgeColor` `#4E6E8E` · `contourColor` `#E8E5DE` | move to raise a swell |
| `aurora-ribbon` | `curtains` 4 · `folds` 1.1 · `colorA` `#3A5BFF` · `colorB` `#E85D9A` · `colorC` `#FFE2A8` | move for a breeze |
| `solar-eclipse` | `corona` 1.05 · `flares` 1.1 · `coreColor` `#FFF2D6` · `coronaColor` `#FF6A3D` | move to shift the flare |
| `orbit-loader` | `duration` 3.2 · `loop` true · `progress` (0–1, holds a value) · `tilt` 62 · `ink` `#F2EEE6` · `track` `#4A4A52` | |

### What matches the web, and what can't

Each piece is the AsciiUI piece's field function, line for line: same projection and pose, same noise, same thresholds, same defaults, same presets and palette stops. The stage does what `core.ts` does per cell — ramp lookup, the sparse cut with its dust, braille dot thresholds, Sobel edge strokes, vignette — plus palettes and depth colouring.

What a terminal cell cannot hold:

- **finishing passes** — glow, chroma, scanlines, curve, grain are canvas blurs composited per pixel. The terminal render is the crisper of the two; the trade is no halo.
- **overlay UI** — the globe's place labels and the orbit loader's percentage block are DOM on top of the canvas. The loader's value goes into the status line instead (`orbit-loader · signal/classic · 64% Loading · …`).
- **pixel-shape styles** — `dots`, `dither`, `tiles` and `bricks` draw shapes in pixels; here they fall back to the nearest glyph ramp, so `halftone` and `brickMosaic` are approximations.
- **layered styles** — one style per stage. AsciiUI can stack several.

### Writing a piece

A piece is an object with a `create()` that returns a `field(ctx, props)`. The field fills one value per cell — `lum` (0–1), `r` / `g` / `b` (0–255), and optionally `alpha`, `layer`, `depth` — and the stage turns that into glyphs and colours.

```js
// terminal/pieces/rings.mjs
export default {
  slug: "rings",
  name: "Rings",
  preset: "signal",
  props: { speed: 1 },
  create() {
    return (c, o) => {
      for (let y = 0, i = 0; y < c.rows; y++) for (let x = 0; x < c.cols; x++, i++) {
        const dx = (x + 0.5 - c.cols / 2) * c.aspect, dy = y + 0.5 - c.rows / 2;
        const r = Math.hypot(dx, dy) - c.t * o.speed;
        c.lum[i] = Math.max(0, 1 - Math.abs((((r % 3) + 3) % 3) - 1.5) / 1.2);
      }
    };
  },
};
```

Add one import to `terminal/pieces/index.mjs`, and `ascii-globe play rings` picks it up — with `--style braille`, `--preset amber`, `--colour` and the rest for free.

What `ctx` carries: `cols`, `rows` (for braille these are 2× and 4× the cell counts), `aspect`, `t`, `dt`, `frame`, `pointer { x, y, down, inside }`, the arrays above, and the helpers the AsciiUI fields use — `hash`, `rand`, `clamp`, `mix`, `smoothstep`, `ease`, `fbm`, `noise2`, `noise3`, `hsl`, `v3`, `sdSphere`, `sdBox`, `sdTorus`, `sdCapsule`, `opSmoothUnion`, `raymarch`, `normal`. `terminal/pieces/torus-knot.mjs` is the shortest tour of the 3D ones.

### CLI

| command | what it does |
| --- | --- |
| `ascii-globe [play] [piece] [options]` | interactive; piece defaults to `globe` |
| `ascii-globe frame [piece] [options]` | print one ANSI frame and exit (same as `--frame`) |
| `ascii-globe list` | the catalogue: default preset, style, mouse hint, description |
| `ascii-globe diagram [name] [options]` | interactive work diagram — `flowchart` `architecture` `sequence` `trace` `cards`; defaults to `flowchart` |
| `ascii-globe diagrams` | the five diagrams with their minimum canvas, loop length and a sentence |
| `ascii-globe web [dir]` | copy the web hero — `index.html` + `favicon.svg` — into `dir` (default `.`, skips files that exist) |
| `ascii-globe skill` | print the path of the bundled agent skill |
| `ascii-globe skill install [dir]` | copy the skill into `dir` (default `~/.claude/skills`) |
| `ascii-globe --help`, `--version` | |

| option | default | what it does |
| --- | --- | --- |
| `--preset <name>` | the piece's own | `signal` `mono` `oldMonitor` `amber` `digitalRain` `halftone` `trueColour` `brickMosaic` `specimen` |
| `--style <name\|ramp>` | preset, or the piece's own | `classic` `detailed` `blocks` `braille` `sparse` `phosphor` `dots` `dither` `tiles` `bricks`, or a custom ramp |
| `--palette <name\|hexes>` | preset | `source` `mono` `amber` `phosphor` `ice` `bloom`, or `"#3B6CFF,#9EE7FF"` |
| `--colour <#hex>` | | one colour for every lit cell (alias `--color`) |
| `--outlines <0..1>` | preset | Sobel edge strokes on strong edges (ramp and sparse styles) |
| `--vignette <0..1>` | preset | darkening towards the corners |
| `--props '<json>'` | | piece props, e.g. `--props '{"mode":"spectrum"}'` |
| `--spin --tilt --focus --lines --arc-color --place-color` | hero values | globe props as flags |
| `--t <sec>` | the piece's poster time | frame time |
| `--warmup <sec>` | 0 | rehearse stateful pieces before the frame (single-frame renders have no history otherwise) |
| `--cols <n>` `--rows <n>` | `$COLUMNS` or 120; 16:9 | frame size in cells (diagrams also take `--cols --rows --t --still --frame`) |
| `--aspect <n>` | 0.5 | cell width ÷ cell height |
| `--still` | | poster frame at rest; `space` starts the animation |
| `--fps <n>` | 30 | frame cap |

Braille pieces need a font with the Braille Patterns block (U+2800–28FF). Most monospace fonts ship it or the OS falls back to a font that does; if yours shows empty boxes, try `--style classic` or a different terminal font.

## Agent skill

`skills/ascii-globe/SKILL.md` is a ready-made agent skill (Claude Code, Codex, and anything that reads `name` + `description` front-matter): which route to take — the web snippet, the terminal CLI, or a work diagram — the exact snippets, the nine pieces and their props, the five diagrams and their minimum sizes, the look flags, and how to check the result.

```sh
ascii-globe skill install                     # → ~/.claude/skills/ascii-globe
ascii-globe skill install ~/.codex/skills     # or wherever your agent looks for skills
```

## Layout

```
index.html                  the web hero
demo.html                   the playground page (built: stage + pieces + diagrams inlined)
scripts/build-demo.mjs      builds demo.html from the template and terminal/
scripts/demo/template.html  the playground page: markup, styles, controls
favicon.svg
terminal/stage.mjs          the stage: field → glyphs (ramps, braille, sparse, Sobel, vignette, palettes, presets)
terminal/pieces/*.mjs       nine pieces, one field function each
terminal/pieces/index.mjs   the catalogue
terminal/diagrams/canvas.mjs  the character canvas: boxes, lines, labels, arrows -> stage.st
terminal/diagrams/*.mjs     five work diagrams + index.mjs (the diagram catalogue)
terminal/globe.mjs          ascii-globe CLI and interactive runner
skills/ascii-globe/         agent skill (SKILL.md)
docs/                       screenshots and demo gifs used above
package.json                bin: ascii-globe
```

## Credits

The pieces, their maths and the web runtime are AsciiUI (MIT): [globe](https://asciiui.site/animations/globe) · [starfield](https://asciiui.site/animations/starfield) · [matrix-rain](https://asciiui.site/animations/matrix-rain) · [pulse-wave](https://asciiui.site/animations/pulse-wave) · [torus-knot](https://asciiui.site/animations/torus-knot) · [terrain-wave](https://asciiui.site/animations/terrain-wave) · [aurora-ribbon](https://asciiui.site/animations/aurora-ribbon) · [solar-eclipse](https://asciiui.site/animations/solar-eclipse) · [orbit-loader](https://asciiui.site/animations/orbit-loader). The terminal stage is a reduction of AsciiUI's `core.ts` to what a cell can show. This repository is MIT too — see [LICENSE](LICENSE).