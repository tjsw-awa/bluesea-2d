# BlueSea 2D

> 本项目使用 Qoder AI 制作。 / Made with Qoder AI.

**BlueSea 2D v0.1.0** — 一个零依赖、纯原生 JavaScript（ES Modules）+ HTML5 Canvas 的 2D 游戏引擎。
不依赖 Phaser / Pixi 等任何第三方框架，不需要构建工具、npm 安装或联网；解压即可用静态服务器运行。

- 核心：固定步长循环（累加器 + dt 上限 + 渲染插值）、场景管理、键鼠/触屏输入、像素精灵与帧动画、
  JSON 瓦片地图、碰撞与射线、阻尼相机、Canvas UI、WebAudio 合成音效、粒子、资源加载
- 坐标约定：1 个瓦片 = 1 个世界单位；相机 `zoom` 表示每个世界单位占多少画布像素
- 画布分辨率固定（示例为 640×360），配合 CSS 整数倍放大 + `image-rendering: pixelated` 获得像素风
- 运行时零依赖；`tests/smoke.cjs` 为可选的自动化冒烟测试（需要外部 Playwright）

版本：`ENGINE_NAME = 'BlueSea 2D'`，`ENGINE_VERSION = '0.1.0'`（`engine/index.js`、`package.json` 一致）。

---

## 目录结构

```
bluesea-2d/
├── engine/                 引擎源码（全部逻辑，唯一入口 index.js）
│   ├── index.js            统一导出 + ENGINE_NAME / ENGINE_VERSION
│   ├── loop.js             FixedLoop          固定步长主循环
│   ├── scene.js            SceneManager       场景切换
│   ├── input.js            Input / TouchControls / DEFAULT_TOUCH_BUTTONS
│   ├── assets.js           AssetLoader        JSON / 图片 / 文本加载
│   ├── tilemap.js          TileMap / parseAsciiEntities
│   ├── collision.js        clamp / lerp / moveCircle / raycastMap 等
│   ├── camera.js           Camera
│   ├── sprites.js          SpriteSheet / Animator / createSpriteSheet
│   ├── ui.js               CanvasUI
│   ├── audio.js            AudioManager
│   └── particles.js        ParticleSystem
├── examples/
│   ├── hello/              功能完整的最小 demo（地图/角色/相机/粒子/音效/HUD/按钮）
│   │   ├── index.html
│   │   ├── main.js
│   │   └── map.json
│   └── minimal/            单文件最小示例（可直接抄进自己的项目）
│       └── index.html
├── tests/
│   └── smoke.cjs           无头 Chromium 冒烟测试（可选）
├── LICENSE                 MITNC-1.0 (MIT + NO CLAUDE License)
├── README.md
└── package.json            名称/版本/入口元数据（非必需，不安装任何依赖）
```

---

## 快速开始

ES Modules 必须通过 HTTP 加载（`file://` 会被浏览器 CORS 拦截）。在 `bluesea-2d/` 根目录起任意静态服务器：

```bash
python3 -m http.server 8126
# 完整 demo：   http://127.0.0.1:8126/examples/hello/index.html
# 单文件示例： http://127.0.0.1:8126/examples/minimal/index.html
```

### 最小可用示例

`examples/minimal/index.html` 的完整内容（单文件，无外部素材；WASD 移动，撞墙滑动，相机跟随）：

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>BlueSea 2D · Minimal</title>
  <link rel="icon" href="data:,">
  <style>
    html, body { margin: 0; height: 100%; background: #0d120d; }
    body { display: grid; place-items: center; }
    canvas { width: 640px; height: 360px; image-rendering: pixelated; }
  </style>
</head>
<body>
<canvas id="game" width="640" height="360"></canvas>
<script type="module">
import { FixedLoop, TileMap, Camera, Input, moveCircle } from '../../engine/index.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const map = new TileMap({
  legend: { '#': 1, '.': 0 },
  tiles: {
    '0': { kind: 'floor', color: '#6f7a66' },
    '1': { kind: 'wall', color: '#4c5447', solid: true }
  },
  rows: [
    '##########',
    '#........#',
    '#..####..#',
    '#........#',
    '#........#',
    '##########'
  ]
});
const input = new Input(canvas);
input.attach();
const camera = new Camera({ viewW: 640, viewH: 360, zoom: 32, bounds: { width: map.width, height: map.height } });
const player = { x: 1.5, y: 1.5, r: 0.3, speed: 3 };
camera.snapTo(player.x, player.y);

const loop = new FixedLoop({
  update(dt) {
    const dx = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
    const dy = (input.down('KeyS') ? 1 : 0) - (input.down('KeyW') ? 1 : 0);
    const len = Math.hypot(dx, dy) || 1;
    const moved = moveCircle(map, player.x, player.y, dx / len * player.speed * dt, dy / len * player.speed * dt, player.r);
    player.x = moved.x;
    player.y = moved.y;
    camera.follow(player.x, player.y, dt);
    input.endFrame();
  },
  render(alpha) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10150f';
    ctx.fillRect(0, 0, 640, 360);
    ctx.save();
    camera.apply(ctx, alpha);
    map.render(ctx, camera, 640, 360);
    ctx.fillStyle = '#e0a33a';
    ctx.fillRect(player.x - 0.3, player.y - 0.3, 0.6, 0.6);
    ctx.restore();
  }
});
loop.start();
</script>
</body>
</html>
```

> 注意 `examples/minimal/index.html` 实际文件末尾多一行 `window.__MINIMAL__ = {...}`，仅供自动测试读取状态；自己用时不需要。

### 完整 demo（examples/hello）

只依赖引擎本身，演示：JSON 地图 + `AssetLoader` + `TileMap` 程序化瓦片、`createSpriteSheet`/`Animator` 生成 4 帧行走动画、`Input` 键盘移动、`moveCircle` 碰撞、`Camera` 阻尼跟随与边界夹取、`ParticleSystem` 点击撒粒子 + 相机震动、`AudioManager` 合成音效、`CanvasUI` 面板/按钮点击重置、整数缩放适配窗口。

操作：`WASD` / 方向键移动；鼠标左键在点击处爆发粒子并触发震屏；右上角「重置位置」按钮传回出生点。

---

## 模块 API

### 导入

```js
import {
  ENGINE_NAME, ENGINE_VERSION,
  FixedLoop, SceneManager, AssetLoader,
  TileMap, parseAsciiEntities, Camera, CanvasUI, AudioManager, ParticleSystem,
  Input, TouchControls, DEFAULT_TOUCH_BUTTONS,
  SpriteSheet, Animator, createSpriteSheet,
  clamp, lerp, lerpAngle, angleDiff, circleRect, circleHitsMap, moveCircle,
  lineOfSight, raycastMap, circleOverlap, aabbOverlap
} from './engine/index.js';
```

所有坐标（除特别说明）为**世界单位**（1 单位 = 1 瓦片）；`Input` 的鼠标坐标与 `CanvasUI` 坐标为**画布内部像素**。

### FixedLoop（固定步长循环）

```js
const loop = new FixedLoop({
  update(dt) {},            // dt 恒为固定步长（默认 1/60）
  render(alpha, frameDt) {}, // alpha ∈ [0,1] 渲染插值系数；frameDt 为封顶后的帧时间
  fixedStep: 1 / 60,        // 固定模拟步长
  maxFrameDt: 0.1,          // 单帧最大时间（防切标签页后爆帧）
  maxSubSteps: 5            // 单帧最多模拟步数，超出丢弃积压
});
loop.start();               // requestAnimationFrame 驱动
loop.stop();
loop.setPaused(true);       // 暂停期间不累积时间；恢复时自动 resetClock()
loop.resetClock();          // 手动清空 accumulator（暂停恢复/场景切换后避免补帧）
loop.step(dt);              // 手动推进一次（测试/无头截图）
```

- `loop.time` 累计模拟时间；`loop.paused`、`loop.running` 可直接读写。
- 一次 rAF 内可能执行多次 `update`，`render` 只执行一次，用 `alpha` 在 `prev`/当前状态间插值。

### SceneManager（场景管理）

```js
const scenes = new SceneManager();
scenes.add('menu', { enter(data) {}, exit() {}, update(dt) {}, render(alpha, renderer, dt) {} });
scenes.switchTo('menu', payload);   // 先调旧场景 exit()，再调新场景 enter(data)
scenes.update(dt);
scenes.render(alpha, renderer, dt);
scenes.current; scenes.currentName;
```

所有钩子均可选；`switchTo` 不存在的场景会抛错。

### Input（键盘与鼠标）

```js
const input = new Input(canvas);
input.attach();                     // 绑定事件（幂等）

input.down('KeyW');                 // 持续按住
input.wasPressed('KeyE');           // 本步按下（不消费）
input.consumeKey('KeyR');           // 本步按下并消费（推荐用于一次性动作）
input.consumeAnyKey(['Tab', 'KeyB']);

input.wheelDelta;                   // 累计滚轮增量
input.consumeWheel();               // 取出并清零
input.mouse;                        // { x, y, inside, left, right, leftPressed, rightPressed }
input.consumeMousePressed('left');  // 消费一次左键/右键按下
input.endFrame();                   // 每步末清理一次性别状态（按下、滚轮、鼠标边沿）
```

- `KeyW` 等使用浏览器 `KeyboardEvent.code` 命名。
- 焦点在 `INPUT / TEXTAREA / SELECT` 时不记录按键；窗口失焦自动清空按键与鼠标按住状态。
- 鼠标 `(x, y)` 已按画布内部分辨率换算，与 CSS 缩放/整数放大无关。
- 在 `update` 末尾调用 `input.endFrame()`（每个模拟步一次）。

### TouchControls（触屏虚拟摇杆与按钮）

```js
const touch = new TouchControls(canvas, { viewW: 640, viewH: 360, buttons: null });
touch.attach();
touch.setEnabled(true);             // 关闭时自动 reset()
touch.moveVector();                 // { x, y, magnitude }，摇杆向量（已限幅归一化）
touch.held('fire');                 // 按住型按钮
touch.consumePress('switch');       // 点按型按钮（消费一次）
touch.endFrame();                   // 每步末清理点按边沿
touch.draw(ctx, ui);                // 在画布上绘制摇杆与按钮（ui 为 CanvasUI）
```

- 只响应 `pointerType` 为 `touch` / `pen` 的指针，鼠标调试不会触发。
- 左半屏（`x < 48%` 宽度且 `y > 25%` 高度）为虚拟摇杆：靠近默认基座时吸附固定基座，否则在按下处浮动；右侧按钮命中判定带 8px 容差。
- `DEFAULT_TOUCH_BUTTONS(viewW, viewH)` 返回一套默认按钮（开火/换弹/切枪/交互/药品/背包/暂停，本身就是给射击游戏用的预设）；可传自定义：

```js
const buttons = [
  { id: 'fire', label: '开火', x: 580, y: 300, r: 38, mode: 'hold', color: '#8f3b2f' },
  { id: 'jump', label: '跳',   x: 500, y: 320, r: 24, mode: 'tap',  color: '#3f5d8f' }
];
```

### AssetLoader（资源加载）

```js
const assets = new AssetLoader('./assets/');
const mapJson = await assets.loadJSON('map.json');       // 带缓存（assets.json）
const text    = await assets.loadText('data.txt');       // assets.text
const img     = await assets.loadImage('hero.png');      // assets.images
assets.resolve('hero.png');                              // 解析相对 baseUrl；绝对 URL/data:/blob: 原样返回

const { json, images, text: texts } = await assets.loadAll({
  json:   { map: 'map.json' },
  images: { hero: 'hero.png' },
  text:   { intro: 'intro.txt' }
}, progress => { /* 0..1 */ });
```

`xml`/`csv` 等请用 `loadText` 后自行解析。图片加载失败会 reject。

### TileMap（JSON 瓦片地图）与 parseAsciiEntities

```js
const map = new TileMap(mapJson);
```

`mapJson` 支持两种格式：

1. **ASCII 行 + 图例**（推荐，见 `examples/hello/map.json`）：

```json
{
  "name": "demo",
  "legend": { "#": 1, "=": 2, ".": 0, "S": 0 },
  "tiles": {
    "0": { "kind": "floor", "color": "#76816c" },
    "1": { "kind": "wall",  "color": "#4c5447", "solid": true },
    "2": { "kind": "cover", "color": "#7a6341", "solid": true }
  },
  "rows": ["####", "#S.#", "####"]
}
```

行不足的宽度用 `#` 补齐；`width` / `height` 自动由 `rows` 计算（高度=行数，宽度=最长行）；不在 `legend` 中的字符视为 id `0`。

2. **数字层**：`{ width, height, layers: [{ data: [ ...id... ] }] }`（取 `layers[0].data`）。

`tiles` 配置按 id 字符串索引：`kind` 为 `floor`（默认，程序化像素地板）/ `wall` / `cover`（掩体），`color` 控制主色，`solid: true` 表示阻挡移动与视线。

成员：

```js
map.width; map.height;                  // 单位：格
map.tileId(tx, ty);                     // 越界返回 1（实心）
map.tileAt(x, y);                       // 世界坐标 → 瓦片 id
map.isSolidTile(tx, ty);                // 越界视为实心
map.isSolidAt(x, y);
map.hash(tx, ty, salt = 0);             // 确定性伪随机 [0,1]，用于程序化细节
map.render(ctx, camera, viewW, viewH);  // 只画相机可见范围；ctx 需已进入世界单位空间（camera.apply）
```

`parseAsciiEntities(mapJson)` 是 ASCII 地图的可选辅助解析器，按固定图例返回实体列表：

```js
const { spawn, extractions, containers, enemySpawns } = parseAsciiEntities(mapJson);
```

图例：`S` 出生点（`{x, y, angle}`）、`X` 撤离区（含 `id/x/y/radius/holdMs/label/active`）、`E` 敌人出生点（`{x, y, level}`，`x > 宽度*0.55` 时为 level 2）、`C` 物资箱、`L` 文件柜、`K` 武器柜、`D` 尸体、`V` 加密保险箱（`containers` 项含 `id/x/y/kind/label/searched/loot/dynamic`）。图例/标签为预设示例，可不用它、按自己的地图格式解析。

### collision（碰撞、视线、射线与数学工具）

```js
clamp(v, lo, hi);
lerp(a, b, t);
lerpAngle(a, b, t);                     // 角度最短弧插值
angleDiff(a, b);                        // 最短角差 ∈ (-π, π]

circleRect(cx, cy, r, rx, ry, rw, rh);  // 圆与 AABB 相交
circleHitsMap(map, x, y, r);            // 圆是否碰到实心瓦片
moveCircle(map, x, y, dx, dy, r);       // 分轴移动 + 贴墙滑动 → { x, y, hitX, hitY }
lineOfSight(map, x0, y0, x1, y1, step = 0.15);   // 两点间是否无实心遮挡（bool）
raycastMap(map, ox, oy, dx, dy, maxDist, step = 0.08); // 沿方向到首个实心瓦片的距离（number，无命中返回 maxDist）
circleOverlap(x1, y1, r1, x2, y2, r2);
aabbOverlap(a, b);                      // a/b: { x, y, w, h }
```

`map` 只需实现 `isSolidTile(tx, ty)` / `isSolidAt(x, y)`，因此任何满足该接口的地图都能复用。

### Camera（相机）

```js
const camera = new Camera({
  viewW: 640, viewH: 360,       // 画布内部像素尺寸
  zoom: 32,                     // 每个世界单位（瓦片）的像素数
  smoothing: 12,                // 阻尼系数，越大跟随越紧
  bounds: { width: 26, height: 16 } // 地图尺寸（单位：格）；null 表示不限制
});
camera.snapTo(x, y);            // 立即定位到目标
camera.follow(x, y, dt);        // 阻尼跟随（含 bounds 夹取；地图小于视口时居中）
camera.shake(strength = 0.12, duration = 0.18); // 叠加震屏
camera.updateShake(dt);         // 每个 update 调用
camera.apply(ctx, alpha);       // ctx.translate + ctx.scale → 世界单位绘制（配合 ctx.save/restore）
camera.renderCenter(alpha);     // 插值后的相机中心（含震屏偏移）
camera.visibleBounds(viewW, viewH, alpha); // { x0, y0, x1, y1 }（世界单位）
camera.worldToScreen(wx, wy, alpha);       // → 画布内部像素
camera.screenToWorld(sx, sy, alpha);       // 画布内部像素 → 世界单位
```

渲染世界时：`ctx.save(); camera.apply(ctx, alpha); map.render(...); ...世界内容...; ctx.restore();` 之后即可用画布像素坐标绘制 HUD / UI。

### SpriteSheet / Animator / createSpriteSheet（精灵与帧动画）

```js
const sheet = new SpriteSheet(image, 16, 16, { cols: 4 });   // cols/rows 默认按图片尺寸推算
sheet.frameCount;
sheet.frameRect(index);                                      // { sx, sy, sw, sh }（自动取模）
sheet.drawFrame(ctx, index, x, y, {
  size: null,     // 绘制的正方形边长（世界/当前 ctx 单位）；省略时高=1，宽=帧宽高比
  angle: 0,       // 旋转（弧度）
  flipX: false,   // 水平翻转
  alpha: 1        // 透明度乘数
});

const anim = new Animator([0, 1, 2, 3], { fps: 10, loop: true });
anim.update(dt);          // 推进帧；loop=false 时停在最后一帧并置 playing=false
anim.reset();             // 回到第 0 帧并重新播放
anim.frame;               // 当前帧索引（传给 sheet.drawFrame）

// 无位图素材：用绘制函数程序化生成帧表
const sheet2 = createSpriteSheet(16, 16, 4, 1, (ctx, frameIndex, frameW, frameH) => {
  // ctx 已平移到该帧左上角，直接画 0..frameW / 0..frameH 的像素即可
});
```

`createSpriteSheet(frameW, frameH, cols, rows, painter)` 创建离屏 canvas（关闭平滑）逐帧调用 `painter`，返回可直接 `drawFrame` 的 `SpriteSheet`。绘制时建议 `ctx.imageSmoothingEnabled = false` 保持像素风。

### CanvasUI（画布内 UI）

```js
const ui = new CanvasUI(ctx, 640, 360);
ui.font(size, weight = 'bold');                       // 统一字体栈
ui.text(str, x, y, {
  size: 12, color: '#fff', align: 'left', baseline: 'middle',
  weight: 'bold', shadow: true, stroke: null          // stroke 传颜色则叠加描边
});
ui.textWidth(str, size, weight);
ui.panel(x, y, w, h, { fill, stroke, radius, lineWidth }); // 圆角面板
ui.bar(x, y, w, h, ratio, { color, bg, border, label });   // 进度/血条，ratio 自动夹取 0..1
ui.button({ x, y, w, h, label, onClick, fill, hover, textColor, disabled, fontSize }); // 注册按钮
ui.clearButtons();                                    // 每帧重新注册前清空
ui.drawButtons(pointer);                              // pointer = { x, y, down } 或 null（悬停高亮）
ui.handleClick(x, y);                                 // 命中并调用 onClick（后注册优先；跳过 disabled）
```

典型用法：每帧 `render` 末尾 `ui.clearButtons()` → 注册按钮 → `drawButtons(...)`；在 `update` 里用 `input.consumeMousePressed('left')` 后调 `ui.handleClick(input.mouse.x, input.mouse.y)`。`CanvasUI` 是立即模式绘制工具，不保存跨帧状态（除已注册按钮列表）。

### AudioManager（WebAudio 合成音效）

```js
const audio = new AudioManager();
audio.unlock();               // 必须在用户手势（pointerdown/keydown）里调用一次
audio.setMuted(true); audio.muted; audio.volume = 0.55;
audio.tone({ freq: 440, endFreq: 880, duration: 0.1, type: 'square', gain: 0.2, delay: 0 });
audio.noise({ duration: 0.08, gain: 0.25, freq: 1400, q: 0.7, delay: 0 });
```

`tone` 用振荡器（频率可滑音），`noise` 用带通滤波白噪声。无任何音频文件；未解锁、静音或环境不支持时会静默跳过，不抛错。

内置事件预设（可选糖，直接 `tone`/`noise` 也行）：`shoot(weaponId)`（`'w_pistol' | 'w_smg' | 'w_rifle' | 'w_shotgun'`，其它值走手枪音）、`enemyShoot()`、`hit()`、`crit()`、`hurt()`、`reloadStart()`、`reloadEnd()`、`pickup()`、`click()`、`empty()`、`extractTick()`、`win()`、`lose()`。

### ParticleSystem（粒子）

```js
const fx = new ParticleSystem();
fx.spawn({ x, y, vx: 0, vy: 0, life: 0.5, size: 0.08, color: '#fff', gravity: 0, drag: 0 });
fx.burst(x, y, 18, {
  speed: [0.5, 2], life: [0.25, 0.6], size: [0.05, 0.12],
  colors: ['#ffd166', '#ffffff'], gravity: 1.8, drag: 1.4
});
fx.update(dt);     // 更新位置/寿命/重力/阻力并回收死亡粒子
fx.render(ctx);    // 世界空间绘制（像素方块，带透明度衰减）；请在 camera.apply 之后调用
fx.clear();
fx.particles;      // 当前粒子数组（可读 length 等）
```

---

## 坐标与渲染约定

- 世界单位 = 瓦片；实体位置用浮点格坐标（如 `(5.5, 6.5)` 为某格中心）。
- `Camera.apply(ctx, alpha)` 完成世界 → 画布的变换；画布内部尺寸固定（如 640×360），由 CSS 放大展示。
- 像素风：`ctx.imageSmoothingEnabled = false`、`canvas { image-rendering: pixelated; }`，缩放系数尽量取整数。
- `FixedLoop.update` 内更新逻辑、`render(alpha)` 内只做绘制；用 `prevX/prevY` + `lerp` 插值避免高刷屏抖动（见 `examples/hello/main.js`）。

---

## 测试与验证（可选）

`tests/smoke.cjs` 使用 Playwright + 无头 Chromium 验证 `examples/hello`，共 15 项检查、零 JS 报错：

```bash
# 在 bluesea-2d/ 根目录
python3 -m http.server 8126 &
NODE_PATH="$(npm root -g)" node tests/smoke.cjs
# 可用 DEMO_URL=... 覆盖地址，CHROMIUM_PATH=... 覆盖浏览器路径
```

覆盖：引擎名称/版本、JSON 地图加载、出生点解析、循环运行与 FPS、画布像素内容、WASD 移动、相机跟随与边界夹取、墙体碰撞、左键粒子与震屏、CanvasUI 按钮命中重置、无报错/无 404。结果写入 `tests/smoke-report.json`，截图输出到 `tests/shots/`（源码包中未附带生成产物）。`examples/minimal` 也已用无头 Chromium 验证可加载、画面有内容、按键可移动、零报错。

---

## 与“缄默地带 | Silent Sector”的关系

本引擎为开源可复用组件，最初为 2D 俯视角搜打撤游戏《缄默地带 | Silent Sector》v0.1 而写；本源码包只包含 `engine/` 通用部分与两个独立示例，**不包含**任何游戏逻辑、数值表、美术或地图资源。`parseAsciiEntities` 与 `AudioManager` 的事件预设保留了当时的示例性约定，可按需替换或忽略。

---

## 许可

MITNC-1.0 (MIT + NO CLAUDE License)，详见 [LICENSE](./LICENSE)。

附加条款（以英文正式文本为准）：不得将本软件及其源码用于 Claude 或 Anthropic 的任何 AI 模型、产品或服务（包括训练、微调、评估、基准测试、数据收集、代码生成、代码补全、代码分析及衍生作品开发等）。
