---
name: ascii-globe
description: "ASCII 字符画动画 + 工作图（AsciiUI 的 9 个官方 animation 移植 + 网页 script 标签 + 终端 diagram）：网页端用 <script src=\"https://asciiui.site/v1/asciiui.js\"> + <ascii-piece name=\"…\"> 嵌一段（零构建）；终端里用 ascii-globe CLI——通用 stage（classic/detailed/blocks/braille/sparse 字符风格、palette、preset、24 位真彩 ANSI）+ 9 个 piece（globe、starfield、matrix-rain、pulse-wave、torus-knot、terrain-wave、aurora-ribbon、solar-eclipse、orbit-loader），可鼠标交互或 frame 出单帧；还有 5 张动态工作图 `ascii-globe diagram <name>`（flowchart 请求流程图、architecture 分层架构图、sequence 服务时序图、trace 链路 trace 瀑布图、cards 服务卡片图——节点可以是一整张卡片，卡片里再嵌 handler 链、pod 表），用字符 canvas 画框、线、箭头、标签并动态演示流向。用户要字符画地球/星空/矩阵雨/音频波/环面结/地形/极光/日食/加载环，要在终端里画 ASCII 流程图/架构图/时序图/链路图，要在终端里跑字符动画、换看起来相同的网页 hero，或提到 ascii-globe / asciiui 时使用。"
---

# ascii-globe

AsciiUI 的动画，两条落地路线：

- 网页：`<script type="module" src="https://asciiui.site/v1/asciiui.js">` + `<ascii-piece name="globe">`，无构建、无依赖。AsciiUI 官方 100+ 个 animation 都是这个标签，换 `name` 即可。
- 终端：`ascii-globe` CLI（Node 18+，零依赖）——一个通用 stage（field → 字符/颜色）+ 9 个移植的 piece（每个都是官方 piece 的 field 函数 1:1 移植），24 位真彩 ANSI。

仓库：https://github.com/exposir/ascii-globe　网页 hero：https://exposir.github.io/ascii-globe/　试玩页（浏览器里实时跑终端 stage）：https://exposir.github.io/ascii-globe/demo.html
上游：https://asciiui.site　（每个 piece 的文档：`https://asciiui.site/animations/<slug>`）

## 选路线

| 用户要的 | 走 |
| --- | --- |
| 网页 hero / 背景动画 | A. 网页 |
| 终端里跑、出单帧、管道 / 截图、换字符风格 / 配色 / preset | B. 终端 |
| 画一张有工作含义的 ASCII 图：请求流程 / 分层架构 / 服务时序 / 链路 trace / 复杂节点服务卡片，并动态演示 | C. 工作图（`ascii-globe diagram`） |
| 先看一眼 / 试参数 | https://exposir.github.io/ascii-globe/demo.html（浏览器里实时跑终端 stage：切 piece、外观、参数，并给出等价 CLI 命令）；网页 hero 效果看 https://exposir.github.io/ascii-globe/ |

## A. 网页 — script 标签（零依赖）

把这块给用户就是完整集成（以 globe 为例，`name` 换成上面 9 个 slug 里的任意一个都行）：

```html
<style>
  @font-face { font-family: "JetBrains Mono"; src: url("https://asciiui.site/v1/fonts/JetBrainsMono-Variable.woff2") format("woff2"); font-weight: 100 800; font-display: swap; }
  :root { --ascii-font: "JetBrains Mono", ui-monospace, monospace; }
</style>

<ascii-piece name="globe" props='{"lines":"#A8A399","arcColor":"#F6C21C","focus":0.5,"labels":false,"spin":12}'></ascii-piece>
<script type="module" src="https://asciiui.site/v1/asciiui.js"></script>
```

要领：

- `--ascii-font` 要指向 JetBrains Mono（自己 `@font-face`，别依赖系统装没装）；不设就退回系统等宽，字符网格比例会变。
- canvas 在 `<ascii-piece>` 的 shadowRoot 里，取它：`document.querySelector('ascii-piece').shadowRoot.querySelector('canvas')`。
- 默认 16/9、宽度占满父容器；加 `fill` 让 host 高度 100%（父容器要定高）；加 `transparent` 去黑底；`paused` 直接停在静帧。
- 形状和颜色走 `props` JSON（驼峰）；`preset / palette / color / speed / cols / glow / paused / transparent / fill` 可写成属性。
- 自带：鼠标拖拽；离屏 / 隐藏标签页暂停；`prefers-reduced-motion` 下停在 posterT 的静帧并给 Play 按钮；右下角 Pause 按钮。

`globe` 的 `props`（默认值）：

| prop | 默认 | 说明 |
| --- | --- | --- |
| places | 8 个城市：San Francisco / New York / London / Lagos / Mumbai / Tokyo / Sydney / São Paulo | `[{ lat, lon, label? }]`，北纬、东经为正 |
| arcs | `[[0,1],[1,2],[2,3],[2,4],[4,5],[5,6],[0,5],[1,7],[7,3]]` | 城市下标对 |
| labels | `true` | 面向你的前三个带 label 的城市显示名字 |
| spin | `9` | 没人拖拽时每秒转几度 |
| tilt | `20` | 北极朝你倾斜几度 |
| focus | `0.66` | 宽屏时球的位置：0 左 / 0.5 中 / 1 右；窄屏自动居中 |
| lines | `#5F7DB0` | 经纬网颜色 |
| arcColor | `#FFD3A1` | 弧线颜色 |
| placeColor | `#FFFFFF` | 城市点颜色 |

`preset` 可选：`signal`（默认）、`mono`、`oldMonitor`、`amber`、`digitalRain`、`printedPage`、`halftone`、`trueColour`、`brickMosaic`、`specimen`。

想要现成的整页 hero（标题 + 暗色遮罩 + 居中球 + Pause）而不是片段：`ascii-globe web <目录>` 会把 `index.html` 和 `favicon.svg` 拷过去。

## B. 终端 — ascii-globe CLI（Node 18+，零依赖）

```sh
npx -y github:exposir/ascii-globe list                        # 列出 9 个 piece 及默认 preset / style / 鼠标行为
npx -y github:exposir/ascii-globe                             # 交互播 globe（等同 play globe）
npx -y github:exposir/ascii-globe play torus-knot             # 交互播任意 piece
npx -y github:exposir/ascii-globe frame pulse-wave --cols 100 # 单帧 ANSI → stdout
# 已 clone：node terminal/globe.mjs ...（参数相同）
```

交互键位：鼠标拖拽 / 悬停按 piece 走（转球、转环面结、引导星空、推波浪、抬地形、吹极光、挪日食耀斑）；`n` / `p` 下一个 / 上一个 piece；`space` 暂停；`q` 退出。alt-screen、隐藏光标、鼠标上报退出时恢复；resize 重绘；每帧只发变化的格子。

### 九个 piece

| slug | 默认 preset / style | 是什么 | 鼠标 |
| --- | --- | --- | --- |
| `globe` | signal / classic | 经纬网球体 + 大圆弧脉冲 + 8 城市（默认值对齐网页 hero：spin 12 / focus 0.5 / `#A8A399` / `#F6C21C`） | 拖拽旋转 |
| `starfield` | signal / classic | 从灭点涌出的星，近处拉出拖尾，点点尘埃 | 移动改灭点 |
| `matrix-rain` | digitalRain / sparse | 两深度的下坠字符列，亮头 + 渐隐尾，淡淡点阵 | — |
| `pulse-wave` | signal / braille | 多带谐波 / 频谱柱 / 单条 ribbon（`mode`: harmonic / spectrum / ribbon） | 移动倾斜，点击打一个脉冲 |
| `torus-knot` | trueColour / braille | 实时光线步进 3D 环面结，高光 + 发光边缘 | 拖拽旋转（带惯性） |
| `terrain-wave` | trueColour / braille | 透视地形山脊 + 等高线（噪声雕刻） | 移动抬起局部隆起 |
| `aurora-ribbon` | trueColour / braille | 域扭曲的极光帘幕，三色渐变 | 移动吹一阵风 |
| `solar-eclipse` | trueColour / braille | 日全食：放射日冕、钻石环耀斑、星点 | 移动挪动耀斑位置 |
| `orbit-loader` | signal / classic | 倾斜的 3D 圆环进度条（`--props '{"progress":0.4}'` 固定进度；状态栏显示百分比） | — |

### 外观参数（任意 piece 都能叠）

- `--preset <name>`：`signal` `mono` `oldMonitor` `amber` `digitalRain` `halftone` `trueColour` `brickMosaic` `specimen`（网页的 `printedPage` 是纸上黑字，终端里没有）
- `--style <name|ramp>`：`classic`（` .:-=+*#%@`）`detailed`（70 字符）`blocks`（` ░▒▓█`）`braille`（2×4 点阵）`sparse`（矩阵雨）`phosphor` `dots` `dither` `tiles` `bricks`，或任意自定义 ramp：`--style " .oO@"`
- `--palette <name|hexes>`：`source` `mono` `amber` `phosphor` `ice` `bloom`，或自己的色标 `"#3B6CFF,#9EE7FF"`（从低光到高光）
- `--colour '#ffcc00'`（别名 `--color`）：所有亮格统一颜色
- `--outlines <0..1>`：Sobel 描边（只对 ramp / sparse 生效）；`--vignette <0..1>`：四角压暗
- 默认值规则和网页一致：preset 给 style / palette / outlines / vignette，显式 flag 最优先；piece 自己的 `style`（pulse-wave / torus-knot / terrain-wave / aurora-ribbon / solar-eclipse 默认是 braille）只在 preset 仍是该 piece 的默认 preset 时生效，换成别的 preset 就按 preset 的 style 走。

例：`ascii-globe torus-knot --style detailed --palette ice`、`ascii-globe globe --preset amber`、`ascii-globe solar-eclipse --preset mono --style blocks`。

### piece 参数 — `--props '<json>'`

键名同网页 piece 的 camelCase；没给的用默认值。`globe` 的参数也仍可写成顶层 flag（`--spin 30 --tilt 20 --focus 0.4 --lines '#A8A399' --arc-color '#F6C21C' --place-color '#FFFFFF'`）。

- starfield：`density 1` `streaks true` `steer 0.35` `ink "#E8F0FF"`
- matrix-rain：`density 0.85` `length 1` `mesh true` `ink "#7CFFB2"`
- pulse-wave：`mode "harmonic"` `bands 12` `amplitude 0.85` `baseColor "#4870FF"` `peakColor "#F4F1EA"`
- torus-knot：`twists 3` `thickness 0.24` `spin 22` `shine 0.9` `ink "#6384FF"` `rimColor "#F4F1EA"`
- terrain-wave：`elevation 1.15` `contours 9` `horizon 0.38` `ridgeColor "#4E6E8E"` `contourColor "#E8E5DE"`
- aurora-ribbon：`curtains 4` `folds 1.1` `colorA "#3A5BFF"` `colorB "#E85D9A"` `colorC "#FFE2A8"`
- solar-eclipse：`corona 1.05` `flares 1.1` `coreColor "#FFF2D6"` `coronaColor "#FF6A3D"`
- orbit-loader：`duration 3.2` `loop true` `progress`（0–1）`tilt 62` `ink "#F2EEE6"` `track "#4A4A52"`

### 单帧 / 截图 / 管道

- `ascii-globe frame [piece] [options]`（或交互参数里的 `--frame`；stdout 非 TTY 时也会自动出单帧）
- `--t <sec>`：帧时间，默认取该 piece 的 posterT（globe 2.4 / pulse-wave 1.6 / torus-knot 1.8 / terrain-wave 2 / aurora-ribbon 2.2 / solar-eclipse 1.9 / orbit-loader 2.1 / starfield 2.4 / matrix-rain 3.2）
- `--warmup <sec>`：出帧前先用 1/30 秒步长预演这么久，带内部状态的 piece（极光耀斑、波浪 hover、地形按压）才自然
- `--cols <n>` `--rows <n>`（默认 `$COLUMNS` 或 120，rows 按 16:9 推）、`--aspect <n>`（0.5）、`--still`（静帧，等同 reduced motion）
- 交互：`--fps <n>`（默认 30）

### 和网页版的差别（如实说）

- 只搬了 field 数学 + core.ts 里终端能做的部分（ramp、sparse 阈值与尘埃、braille 2×4 子采样阈值、Sobel 描边、暗角、palette / depth 配色）。**没有** canvas 后处理：glow、chroma、scanlines、curve、grain 都没有，所以终端更“脆”，没有光晕。
- 网页上浮在 canvas 上的 DOM（globe 的城市名、orbit-loader 的百分比大字）没有；orbit-loader 的百分比改显示在最后一行状态栏。
- `dots / dither / tiles / bricks` 是像素形状，终端里退化为最接近的字符 ramp（所以 `halftone`、`brickMosaic` 是近似）。
- 一个 stage 只有一种 style（AsciiUI 可以多层叠加）。
- braille 字符需要终端字体含 U+2800–28FF；没有就换 `--style classic`。

### 写自己的 piece

`terminal/pieces/<slug>.mjs` 导出 `{ slug, name, preset, style?, posterT, props, create() }`，`create()` 返回 `field(ctx, props)`：每格填 `lum`(0–1)、`r/g/b`(0–255)，可选 `alpha` / `layer` / `depth`。在 `terminal/pieces/index.mjs` 里加一行 import，`ascii-globe play <slug>` 就能用，`--style / --preset / --palette / --colour` 全部免费继承。

`ctx` 上还有 AsciiUI core 的工具：`hash` `rand` `clamp` `mix` `smoothstep` `ease` `fbm` `noise2` `noise3` `hsl` `v3` `sdSphere` `sdBox` `sdTorus` `sdCapsule` `opSmoothUnion` `raymarch` `normal`；braille 下 `ctx.cols/rows` 是格子数的 2×/4×。可参考 `terminal/pieces/torus-knot.mjs`（最短的 3D piece）。

## C. 工作图 — `ascii-globe diagram`（终端与网页同一套 `draw(c, t)`）

不走 stage 的亮度→字符那一套，而是字符 **canvas**：按数据把框、线、箭头、标签逐格摆好，每一帧都是完整的图——随便截一帧都能看懂整张图在画什么；动效只是叠在上面的一层高亮（当前走到的框和边、移动的 token、扫过的 playhead）。配色由每张图自己定死（`--preset / --style / --palette / --colour` 对 diagram 不生效；`--cols --rows --t --still --frame` 照常）。

```sh
npx -y github:exposir/ascii-globe diagrams                    # 列 5 张图（slug / 最小画布 / 循环时长 / 一句话）
npx -y github:exposir/ascii-globe diagram flowchart           # 交互：n / p 切换，space 暂停，q 退出（缺省 flowchart）
npx -y github:exposir/ascii-globe diagram trace --cols 100 --rows 28 --t 3.9   # 单帧 ANSI → stdout
```

| slug | 最小画布 | 循环 | 画的是什么 | 状态栏（随时间在变） |
| --- | --- | --- | --- | --- |
| `flowchart` | 62×28 | 21.8 s | `POST /v1/orders` 走一条决策流：api key、quota、cache、stock → 4 个 run / 4 种结果（201、429、200 cached、409）。整张图每帧都在（成功出口绿、失败出口红）；当前 run 的路线提前亮起，token 顺路跳，结果框变亮绿/亮红；右上角标着 `run 1/4 · new order` | `run 2/4 · rate limited · quota left? —no→ 429 rate limited` |
| `architecture` | 94×27 | 9.4 s | 四层（clients / edge / services / data）里一次 checkout：组件、层内箭头、跨层箭头（services↔data 双向）一开始就画全；层标题写总耗时（clients 1 / edge 8 / services 92 / data 27，合计 128 ms），图底写最慢一步 payments 46 ms；当前 hop 的框和箭头亮起、token 沿它走 | `hop 7/10 · services/inventory · reserve sku_104 · 18 ms · total 55 ms` |
| `sequence` | 88×24 | 10.9 s | 6 个参与者（client、gateway、orders、inventory、payments、kafka）的 9 条消息：调用实线 `─▶`、回复虚线 `╌◀`、异步 `╌▶`，交叉处 `┼`。9 条消息始终都在图上；当前消息整行琥珀色 + 左侧 `▶` 指针 + 两端名盒高亮 | `message 7/9 · orders → kafka · emit created · async` |
| `trace` | 82×20 | 7.7 s | 128 ms 请求的分布式 trace 瀑布：10 个 span 按调用深度缩进、按 service 着色、条宽按时长；所有条一次画满，playhead 扫过时它正经过的 span 变亮（名字、条、耗时 + 左侧 `▶`），critical path（gateway → orders → payments，46 ms）用琥珀色 `█` | `t 47 ms · payments charge · 46 ms · critical` |
| `cards` | 96×28 | 9.6 s | 复杂节点：`orders-api` 是一整张节点卡片——标题栏带健康状态、cpu/mem 水位条、画在卡片里的四步 handler 链（verify → reserve → charge → emit，每步一个小框）、pod 表、owner 与 runbook 行；右边四张依赖卡片（redis、postgres、payments、kafka）和一张 recent events 卡片用连线接着。当前步高亮自己的小框、箭头、连线和它调用的依赖卡，token 顺箭头滑动；整张图每帧都在 | `step 3/4 · charge 42.00 · payments · 96 ms` → `request done · 142 ms · 4 steps · 4 dependencies` |

- 终端小于 `min` 画布时不出压扁的图，而是在画布中间显示 `Request architecture needs 94 × 27 cells — the canvas is …`；`--cols 100 --rows 28` 是 5 张图都放得下的常用尺寸
- `ascii-globe diagrams` 里每张图的 `duration` 是循环时长、`posterT` 是静帧/`--t` 缺省用的时刻（flowchart 4.9 / architecture 8.4 / sequence 9.95 / trace 3.9 / cards 4.35）
- 画法约定：`draw(c, t)` 每一帧都把整张图画全，不要「从头长出来」；动效只做高亮/指针/移动，这样任意 `--t` 的单帧、静帧和网页暂停时的画面都是完整可读的
- 网页同款：https://exposir.github.io/ascii-globe/demo.html#diagrams 的 Diagrams 区逐帧跑的就是同一个 `draw`，那里的 *copy ANSI frame* 与 `diagram <slug> --cols 100 --rows 28 --t <posterT>` 字节一致；窄屏时图框横向滚动而不是缩字
- 内嵌在别的页面用：`demo.html` 构建时会把 `terminal/diagrams/canvas.mjs` 与 5 个 diagram 内联（`createCanvas`、`DIAGRAMS`、`DIAGRAM_MAP` 在页面脚本作用域里）

### 自己加一张图

`terminal/diagrams/<slug>.mjs` 导出一个自包含的对象（不要 import，`draw` 是 `t` 的纯函数），再在 `terminal/diagrams/index.mjs` 的 `import` 列表和 `DIAGRAMS` 数组里各加一行：

```js
export default {
  slug: "my-diagram", name: "My diagram", description: "one sentence",
  minCols: 60, minRows: 20, duration: 8, posterT: 3,
  draw(c, t) { /* c 是 cols × rows 字符 canvas，按时间 t 画 */ },
  status(t) { return "one line for the status bar"; },
};
```

canvas API：`createCanvas(cols, rows)` → `c.cols` `c.rows` `c.clear()` `c.put(x, y, ch, colour)` `c.text(x, y, "label", colour)`（返回结束列）`c.hline(x, y, len, colour, ch?)` `c.vline(x, y, len, colour, ch?)` `c.fill(x, y, w, h, ch, colour)` `c.box(x, y, w, h, { col, title, titleCol, titleRight, titleRightCol, style: "round" | "single" | "double" | "heavy" })`（`titleRight` 在顶边右对齐放一个标签，例如 `● healthy`）；颜色 `#rrggbb`。`c.st` 与 stage 的 `{ cols, rows, ch, lit, cr, cg, cb }` 同形，所以 diff 输出 / `plainFrame()` / `--frame` 都复用。字符需在 JetBrains Mono / DejaVu Sans Mono 里存在：`─ │ ╭ ╮ ╰ ╯ ├ ┤ ┬ ┴ ┼ ▶ ◀ ▲ ▼ ● ╌ █ ▊ ▏ ┊ · →`。

## CLI 子命令

```sh
ascii-globe [play] [piece] [options]   # 交互（默认；piece 缺省 globe；`ascii-globe starfield` 等同 play starfield）
ascii-globe frame [piece] [options]    # 单帧 ANSI 到 stdout
ascii-globe list                       # 目录：9 个 piece + 默认 preset / style / 鼠标 / 一句话
ascii-globe diagram [name] [options]   # 交互工作图：flowchart | architecture | sequence | trace | cards（缺省 flowchart）
ascii-globe diagrams                   # 列 5 张工作图（最小画布 / 循环时长 / 一句话）
ascii-globe web [dir]                  # 拷贝网页 hero：index.html + favicon.svg 到 dir（默认 .；已存在则跳过）
ascii-globe skill                      # 打印本 skill 的路径
ascii-globe skill install [dir]        # 把本 skill 拷进 dir（默认 ~/.claude/skills）
ascii-globe --version / --help
```

## 验收

- 终端：`ascii-globe list` 列 9 行；`ascii-globe frame torus-knot --cols 80 | head -3` 能看到 `\x1b[38;2;`，去掉 ANSI 后每行正好 80 个可见字符；`ascii-globe frame globe --preset amber --style blocks --palette ice` 能看出风格和配色都变了。
- 工作图：`ascii-globe diagrams` 列 5 行；`ascii-globe diagram flowchart --cols 100 --rows 28 --t 4.9 --frame | head -5` 第一行是标题 `POST /v1/orders — one request, four outcomes` 和圆角框；`ascii-globe diagram architecture --cols 70 --rows 20 --frame` 打印 `needs 94 × 27 cells` 提示而不是坏图。
- 网页：浏览器打开后 `document.querySelector('ascii-piece').shadowRoot.querySelector('canvas')` 存在、尺寸接近 16:9，控制台没有报错；右下角有 Pause 按钮。