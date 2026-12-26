// BlueSea 2D hello demo — a tiny standalone showcase built only on the engine (no game code).
import {
  ENGINE_NAME, ENGINE_VERSION, FixedLoop, AssetLoader, TileMap, Camera, Input, CanvasUI,
  ParticleSystem, AudioManager, Animator, createSpriteSheet, lerp, moveCircle
} from '../../engine/index.js';

const VIEW_W = 640;
const VIEW_H = 360;
const ZOOM = 32;

const stage = document.getElementById('stage');
const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Integer-scale the 640x360 internal canvas to fit the window (falls back to contain).
function fitCanvas() {
  const pad = 56;
  const fit = Math.min((window.innerWidth - 24) / VIEW_W, (window.innerHeight - pad) / VIEW_H);
  let scale = fit >= 1 ? Math.floor(fit) : fit;
  if (scale <= 0) scale = fit;
  const cw = Math.max(1, Math.round(VIEW_W * scale));
  const ch = Math.max(1, Math.round(VIEW_H * scale));
  stage.style.width = cw + 'px';
  stage.style.height = ch + 'px';
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const input = new Input(canvas);
input.attach();
const ui = new CanvasUI(ctx, VIEW_W, VIEW_H);
const audio = new AudioManager();
const particles = new ParticleSystem();

// Audio needs a user gesture before it can start.
const unlockAudio = () => audio.unlock();
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

const MOVE_KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown']
};
const isDown = codes => codes.some(code => input.down(code));

// 4-frame walk cycle generated procedurally into a sprite sheet (no image assets).
function paintWalker(c, frame, fw, fh) {
  const bob = frame % 2 === 1 ? 1 : 0;
  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(4, 14, 8, 2);
  c.fillStyle = '#3b2f22';
  if (frame === 1) {
    c.fillRect(4, 12, 2, 3);
    c.fillRect(10, 12, 2, 3);
  } else if (frame === 3) {
    c.fillRect(5, 12, 2, 3);
    c.fillRect(9, 12, 2, 3);
  } else {
    c.fillRect(5, 12, 2, 2);
    c.fillRect(9, 12, 2, 2);
  }
  c.fillStyle = '#e0a33a';
  c.fillRect(4, 5 + bob, 8, 7);
  c.fillStyle = '#b97e22';
  c.fillRect(4, 9 + bob, 8, 2);
  c.fillStyle = '#f2c66d';
  c.fillRect(5, 2 + bob, 6, 4);
  c.fillStyle = '#2b2218';
  c.fillRect(6, 3 + bob, 1, 1);
  c.fillRect(9, 3 + bob, 1, 1);
  c.fillStyle = '#4a6b3a';
  c.fillRect(11, 6 + bob, 2, 4);
}
const walkerSheet = createSpriteSheet(16, 16, 4, 1, paintWalker);

let map = null;
let camera = null;
let animator = null;
let spawn = { x: 5.5, y: 6.5 };
const player = { x: spawn.x, y: spawn.y, prevX: spawn.x, prevY: spawn.y, r: 0.28, speed: 3.4 };
let fps = 60;
let fpsFrames = 0;
let fpsTime = 0;

function resetPlayer() {
  player.x = spawn.x;
  player.y = spawn.y;
  player.prevX = spawn.x;
  player.prevY = spawn.y;
  camera.snapTo(player.x, player.y);
  particles.burst(player.x, player.y, 14, {
    colors: ['#9be37d', '#e0a33a', '#ffffff'], speed: [0.4, 1.8], life: [0.2, 0.5], drag: 2
  });
  audio.pickup();
}

function findSpawn(rows) {
  for (let y = 0; y < rows.length; y++) {
    const x = rows[y].indexOf('S');
    if (x !== -1) return { x: x + 0.5, y: y + 0.5 };
  }
  return spawn;
}

function update(dt) {
  let dx = 0;
  let dy = 0;
  if (isDown(MOVE_KEYS.left)) dx -= 1;
  if (isDown(MOVE_KEYS.right)) dx += 1;
  if (isDown(MOVE_KEYS.up)) dy -= 1;
  if (isDown(MOVE_KEYS.down)) dy += 1;
  const len = Math.hypot(dx, dy);
  if (len > 0) {
    dx /= len;
    dy /= len;
  }

  player.prevX = player.x;
  player.prevY = player.y;
  if (len > 0) {
    const moved = moveCircle(map, player.x, player.y, dx * player.speed * dt, dy * player.speed * dt, player.r);
    player.x = moved.x;
    player.y = moved.y;
  }
  const movedDist = Math.hypot(player.x - player.prevX, player.y - player.prevY);
  if (movedDist > 1e-5) animator.update(dt);
  else animator.reset();

  camera.follow(player.x, player.y, dt);
  camera.updateShake(dt);
  particles.update(dt);

  if (input.consumeMousePressed('left')) {
    audio.unlock();
    const btn = ui.handleClick(input.mouse.x, input.mouse.y);
    if (!btn) {
      const w = camera.screenToWorld(input.mouse.x, input.mouse.y);
      particles.burst(w.x, w.y, 18, {
        colors: ['#ffd166', '#f28f3b', '#ffffff'], speed: [0.6, 2.8], life: [0.25, 0.7],
        size: [0.05, 0.14], drag: 1.4, gravity: 1.8
      });
      camera.shake(0.09, 0.16);
      audio.hit();
    }
  }

  input.endFrame();
}

function drawPad() {
  const t = performance.now() / 1000;
  const r = 0.52 + Math.sin(t * 3) * 0.04;
  ctx.save();
  ctx.beginPath();
  ctx.arc(spawn.x, spawn.y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(155, 227, 125, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(155, 227, 125, 0.85)';
  ctx.lineWidth = 0.06;
  ctx.stroke();
  ctx.restore();
}

function render(alpha, frameDt) {
  fpsFrames += 1;
  fpsTime += frameDt;
  if (fpsTime >= 0.5) {
    fps = Math.round(fpsFrames / fpsTime);
    fpsFrames = 0;
    fpsTime = 0;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10150f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  camera.apply(ctx, alpha);
  map.render(ctx, camera, VIEW_W, VIEW_H);
  drawPad();
  const px = lerp(player.prevX, player.x, alpha);
  const py = lerp(player.prevY, player.y, alpha);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(px, py + 0.35, 0.34, 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  walkerSheet.drawFrame(ctx, animator.frame, px, py + 0.05, { size: 1.3 });
  particles.render(ctx);
  ctx.restore();

  ui.clearButtons();
  ui.panel(10, 10, 286, 58, { fill: 'rgba(18,24,18,0.84)', stroke: 'rgba(150,180,130,0.45)', radius: 5 });
  ui.text(`${ENGINE_NAME} ${ENGINE_VERSION} · Hello Demo`, 20, 25, { size: 12, color: '#cfe8a8' });
  ui.text(`坐标 ${player.x.toFixed(2)}, ${player.y.toFixed(2)} · FPS ${fps} · 粒子 ${particles.particles.length}`, 20, 42, {
    size: 10, color: '#e8f0dd'
  });
  ui.text('WASD/方向键移动 · 左键撒粒子 · 点右上按钮重置', 20, 56, { size: 9, color: 'rgba(230,240,220,0.72)' });
  ui.button({
    x: VIEW_W - 92, y: 12, w: 80, h: 24, label: '重置位置', onClick: resetPlayer,
    fill: '#3f5d3a', hover: '#557a4a', fontSize: 11
  });
  const pointer = input.mouse.inside ? { x: input.mouse.x, y: input.mouse.y, down: input.mouse.left } : null;
  ui.drawButtons(pointer);
  ui.text('BlueSea 2D · zero dependencies · ES modules', VIEW_W - 12, VIEW_H - 10, {
    size: 9, align: 'right', color: 'rgba(230,240,220,0.45)', shadow: false
  });
}

const loop = new FixedLoop({ update, render });

async function boot() {
  const assets = new AssetLoader('./');
  const mapJson = await assets.loadJSON('map.json');
  map = new TileMap(mapJson);
  spawn = findSpawn(map.rows);
  player.x = spawn.x;
  player.y = spawn.y;
  player.prevX = spawn.x;
  player.prevY = spawn.y;
  camera = new Camera({ viewW: VIEW_W, viewH: VIEW_H, zoom: ZOOM, smoothing: 12, bounds: { width: map.width, height: map.height } });
  camera.snapTo(player.x, player.y);
  animator = new Animator([0, 1, 2, 3], { fps: 10, loop: true });

  window.__BLUESEA_DEMO__ = {
    engine: { name: ENGINE_NAME, version: ENGINE_VERSION },
    loop, input, ui, audio, particles, camera, map, player, animator, resetPlayer,
    get fps() { return fps; }
  };
  loop.start();
}

boot().catch(err => {
  console.error(err);
  ctx.fillStyle = '#1a0d0d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ui.text('BlueSea 2D demo failed to boot: ' + err.message, VIEW_W / 2, VIEW_H / 2, {
    size: 12, align: 'center', color: '#ffb4a8'
  });
});
