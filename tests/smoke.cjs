// BlueSea 2D hello demo smoke test (Playwright + headless Chromium).
// Usage:
//   python3 -m http.server 8126            # from the repo root
//   NODE_PATH="$(npm root -g)" node tests/smoke.cjs
// Optional: DEMO_URL=http://127.0.0.1:8126/examples/hello/index.html
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const URL = process.env.DEMO_URL || 'http://127.0.0.1:8126/examples/hello/index.html';
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok: !!ok, extra: String(extra).slice(0, 300) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + String(extra).slice(0, 200) : ''}`);
}
const sleep = (page, ms) => page.waitForTimeout(ms);

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', err => errors.push('PAGEERROR: ' + err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text());
  });
  page.on('response', res => {
    if (res.status() >= 400) errors.push(`HTTP ${res.status()}: ${res.url()}`);
  });

  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__BLUESEA_DEMO__ && window.__BLUESEA_DEMO__.map, null, { timeout: 15000 });
  await sleep(page, 700);

  const boot = await page.evaluate(() => {
    const D = window.__BLUESEA_DEMO__;
    return {
      engine: D.engine, map: { w: D.map.width, h: D.map.height }, spawn: { ...D.player },
      loopTime: D.loop.time, fps: D.fps,
      canvas: { w: document.getElementById('game').width, h: document.getElementById('game').height }
    };
  });
  check('demo booted with engine name/version', boot.engine.name === 'BlueSea 2D' && boot.engine.version === '0.1.0', JSON.stringify(boot.engine));
  check('map loaded from JSON (26x16)', boot.map.w === 26 && boot.map.h === 16, JSON.stringify(boot.map));
  check('spawn parsed from map S', Math.abs(boot.spawn.x - 5.5) < 1e-6 && Math.abs(boot.spawn.y - 6.5) < 1e-6, `${boot.spawn.x},${boot.spawn.y}`);
  check('loop is running', boot.loopTime > 0.3, `t=${boot.loopTime.toFixed(2)} fps=${boot.fps}`);
  check('fps is healthy', boot.fps >= 20, `fps=${boot.fps}`);
  check('canvas 640x360', boot.canvas.w === 640 && boot.canvas.h === 360, JSON.stringify(boot.canvas));

  // Canvas has real rendered content (not blank / uniform).
  const pixels = await page.evaluate(() => {
    const c = document.getElementById('game');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    let nonBg = 0;
    for (let i = 0; i < d.length; i += 4) {
      const key = (d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | (d[i + 2] >> 3);
      seen.add(key);
      if (!(d[i] < 24 && d[i + 1] < 30 && d[i + 2] < 24)) nonBg++;
    }
    return { colors: seen.size, nonBgRatio: nonBg / (d.length / 4) };
  });
  check('canvas has drawn content (many colors, fills frame)', pixels.colors > 12 && pixels.nonBgRatio > 0.6, JSON.stringify(pixels));
  await page.screenshot({ path: path.join(SHOTS, 'hello-01-start.png') });

  // WASD movement + camera follow + animation.
  const before = await page.evaluate(() => {
    const D = window.__BLUESEA_DEMO__;
    return { x: D.player.x, y: D.player.y, camX: D.camera.x, camY: D.camera.y };
  });
  await page.keyboard.down('KeyD');
  await sleep(page, 450);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyS');
  await sleep(page, 350);
  await page.keyboard.up('KeyS');
  await sleep(page, 150);
  const after = await page.evaluate(() => {
    const D = window.__BLUESEA_DEMO__;
    return { x: D.player.x, y: D.player.y, camX: D.camera.x, camY: D.camera.y, frame: D.animator.frame };
  });
  check('D moves right', after.x > before.x + 0.5, `${before.x.toFixed(2)} -> ${after.x.toFixed(2)}`);
  check('S moves down', after.y > before.y + 0.4, `${before.y.toFixed(2)} -> ${after.y.toFixed(2)}`);
  check('camera follows player (clamped by map bounds)', after.camY > before.camY + 0.2 && after.camX >= 10 && after.camX <= 16, `cam ${before.camX.toFixed(2)},${before.camY.toFixed(2)} -> ${after.camX.toFixed(2)},${after.camY.toFixed(2)}`);

  // Wall collision: hold right/up for a long time, should stop on walls and stay in bounds.
  await page.keyboard.down('KeyA');
  await sleep(page, 1200);
  await page.keyboard.up('KeyA');
  await page.keyboard.down('KeyW');
  await sleep(page, 1200);
  await page.keyboard.up('KeyW');
  await sleep(page, 100);
  const blocked = await page.evaluate(() => {
    const D = window.__BLUESEA_DEMO__;
    const tx = Math.floor(D.player.x), ty = Math.floor(D.player.y);
    return { x: D.player.x, y: D.player.y, solid: D.map.isSolidTile(tx, ty), inBounds: tx >= 0 && ty >= 0 && tx < D.map.width && ty < D.map.height };
  });
  check('player stays out of solid tiles / bounds', blocked.inBounds && !blocked.solid && blocked.x > 1 && blocked.y > 1, JSON.stringify(blocked));

  // Click on world spawns particles + camera shake (engine audio/particle/camera).
  const box = await page.locator('#game').boundingBox();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.55);
  await sleep(page, 60);
  const burst = await page.evaluate(() => {
    const D = window.__BLUESEA_DEMO__;
    return { particles: D.particles.particles.length, audioUnlocked: !!D.audio.ctx, shake: D.camera.shakeTime > 0 };
  });
  check('left click bursts particles', burst.particles > 8, `count=${burst.particles}`);
  check('left click triggers camera shake', burst.shake, `shakeTime>0=${burst.shake}`);
  await sleep(page, 120);
  await page.screenshot({ path: path.join(SHOTS, 'hello-02-particles.png') });

  // Reset button (CanvasUI button hit-testing via Input mouse coords).
  const btnX = box.x + ((640 - 92 + 40) / 640) * box.width;
  const btnY = box.y + (24 / 360) * box.height;
  await page.mouse.click(btnX, btnY);
  await sleep(page, 120);
  const reset = await page.evaluate(() => {
    const D = window.__BLUESEA_DEMO__;
    return { x: D.player.x, y: D.player.y };
  });
  check('HUD reset button teleports player to spawn', Math.abs(reset.x - 5.5) < 1e-6 && Math.abs(reset.y - 6.5) < 1e-6, `${reset.x.toFixed(2)},${reset.y.toFixed(2)}`);
  await page.screenshot({ path: path.join(SHOTS, 'hello-03-reset.png') });

  // No runtime errors.
  check('no JS errors / failed requests', errors.length === 0, errors.join(' | '));

  await browser.close();

  const passed = results.filter(r => r.ok).length;
  const summary = { url: URL, passed, total: results.length, results, errors };
  fs.writeFileSync(path.join(__dirname, 'smoke-report.json'), JSON.stringify(summary, null, 2));
  console.log(`\n==== ${passed}/${results.length} checks passed ====`);
  if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
  process.exit(passed === results.length ? 0 : 1);
})().catch(err => {
  console.error('SMOKE TEST CRASHED:', err);
  process.exit(2);
});
