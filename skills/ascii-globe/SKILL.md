---
name: ascii-globe
description: "ASCII 字符画地球（AsciiUI 的 Network globe）：网页端用 script 标签 + <ascii-piece name=\"globe\"> 嵌一段 hero（零构建），终端里用 ascii-globe CLI 交互旋转或 --frame 出单帧 24 位真彩 ANSI。用户要字符画地球、终端里的字符动画地球，或提到 ascii-globe / asciiui globe 时使用。"
---

# ascii-globe

AsciiUI 的 Network globe（经纬网球体 + 大圆弧 + 城市脉冲），两条落地路线：

- 网页：`<script type="module" src="https://asciiui.site/v1/asciiui.js">` + `<ascii-piece name="globe">`，无构建、无依赖。
- 终端：`ascii-globe` CLI（Node 18+，零依赖），同一套球面数学，24 位真彩 ANSI。

仓库：https://github.com/exposir/ascii-globe　在线版：https://exposir.github.io/ascii-globe/　上游 piece：https://asciiui.site/animations/globe

## 选路线

| 用户要的 | 走 |
| --- | --- |
| 网页 hero / 背景动画 | A. 网页 |
| 终端里跑、出单帧、管道 / 截图 | B. 终端 |
| 先看一眼 | https://exposir.github.io/ascii-globe/ |

## A. 网页 — script 标签（零依赖）

把这块给用户就是完整集成：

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
- 自带：鼠标拖拽旋转；离屏 / 隐藏标签页暂停；`prefers-reduced-motion` 下停在 t=2.4 的静帧并给 Play 按钮；右下角 Pause 按钮。

`props` 里的字段（默认值）：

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

`preset` 可选：`signal`（默认，classic 字符 + source 配色 + outlines 0.45 / glow 0.35 / vignette 0.3）、`mono`、`oldMonitor`、`amber`、`digitalRain`、`printedPage`、`halftone`、`trueColour`、`brickMosaic`、`specimen`。

想要现成的整页 hero（标题 + 暗色遮罩 + 居中球 + Pause）而不是片段：`ascii-globe web <目录>` 会把 `index.html` 和 `favicon.svg` 拷过去。

## B. 终端 — ascii-globe CLI（Node 18+，零依赖）

```sh
npx -y github:exposir/ascii-globe                  # 交互：拖拽旋转（带惯性）、悬停倾斜、space 暂停、q 退出
npx -y github:exposir/ascii-globe frame --cols 120 # 单帧 ANSI → stdout
# 已 clone：node terminal/globe.mjs ...（参数相同）
```

- 真彩 ANSI（`\x1b[38;2;r;g;b m`）；差量刷新只重绘变化的格子；alt-screen、隐藏光标、开鼠标上报，退出恢复。
- `frame` 默认 `--t 2.4`（等于网页 posterT）、`--cols` 默认 120、`--rows` 默认按 16:9 推。
- 参数默认值对齐网页版：`--spin 12 --tilt 20 --focus 0.5 --lines '#A8A399' --arc-color '#F6C21C' --place-color '#FFFFFF' --outlines 0.45 --vignette 0.3 --fps 30 --cols <终端宽> --aspect 0.5 --still`
- 终端版搬的是同一套数学：投影/姿态、逐格 15° 经纬网、抬离球面的弧线 + 脉冲、城市点与扩散环、` .:-=+*#%@` 坡度、Sobel 描边、暗角、边缘星点。只少了 canvas 的 glow 光晕。
- `--still` = 网页的 reduced-motion 静帧（`space` 开始转）。

## CLI 子命令

```sh
ascii-globe                       # 交互（默认）
ascii-globe frame [options]       # 单帧 ANSI 到 stdout（等同 --frame）
ascii-globe web [dir]             # 拷贝网页 hero：index.html + favicon.svg 到 dir（默认 .；已存在则跳过）
ascii-globe skill                 # 打印本 skill 的路径
ascii-globe skill install [dir]   # 把本 skill 拷进 dir（默认 ~/.claude/skills）
ascii-globe --version
ascii-globe --help
```

## 验收

- 终端：`ascii-globe frame --cols 80 | head -3` 能看到 `\x1b[38;2;`，去掉转义后每行正好 80 个可见字符。
- 网页：浏览器打开后 `document.querySelector('ascii-piece').shadowRoot.querySelector('canvas')` 存在、尺寸接近 16:9，控制台没有报错；右下角有 Pause 按钮。