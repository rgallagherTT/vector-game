const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
// three is loaded from the CDN in production; tests map it to a local copy (THREE_DIR or node_modules/three)
function threeDir() {
  if (process.env.THREE_DIR) return process.env.THREE_DIR;
  const d = path.join(ROOT, 'node_modules', 'three'); return fs.existsSync(d) ? d : null;
}
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
async function boot(page) {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const T = threeDir();
  await page.route('https://cdn.jsdelivr.net/npm/**', route => {
    const u = new URL(route.request().url()); const rel = u.pathname.replace(/^\/npm\/three@[^/]+\//, '');
    const f = T && path.join(T, rel); if (f && fs.existsSync(f)) route.fulfill({ path: f, contentType: 'application/javascript' }); else route.continue();
  });
  await page.route('http://game.local/**', route => {
    const u = new URL(route.request().url()); let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith(path.sep)) f = path.join(f, 'index.html');
    if (fs.existsSync(f) && fs.statSync(f).isFile()) route.fulfill({ path: f, contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); else route.fulfill({ status: 404, body: 'not found' });
  });
  await page.goto('http://game.local/?q=' + (process.env.BL_QUALITY || 'low'));
  await page.waitForFunction(() => window.BL && window.BL.G.mode === 'title', null, { timeout: 60000 });
  return errors;
}
const wait = (page, ms) => new Promise(r => setTimeout(r, ms));
// wait for N rendered frames (tests run on a software GPU, so wall-clock waits are unreliable)
const frames = (page, n) => page.evaluate(n => new Promise(r => { const f0 = BL.G.stats.frames; const t = () => BL.G.stats.frames - f0 >= n ? r() : setTimeout(t, 20); t(); }), n);
module.exports = { boot, wait, frames };
