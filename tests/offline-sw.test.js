const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Mục 9: web/sw.js được tạo lúc đóng gói, chứa đủ trang chính, assets, pdf.worker, Casio 580, KaTeX và logo', () => {
  const webDir = path.join(__dirname, '..', 'web');
  const swPath = path.join(webDir, 'sw.js');
  assert.ok(fs.existsSync(swPath), 'Thiếu web/sw.js');
  const sw = fs.readFileSync(swPath, 'utf8');

  assert.ok(sw.includes('net-offline-'), 'Thiếu tên cache có mã phiên bản');
  assert.ok(sw.includes('./index.html'), 'Thiếu ./index.html trong danh sách precache');
  assert.ok(sw.includes('./logo-net.png'), 'Thiếu ./logo-net.png trong danh sách precache');
  assert.ok(sw.includes('./casio-580/index.html'), 'Thiếu Casio 580 trong danh sách precache');
  assert.ok(sw.includes('./casio-580/casio-core.js'), 'Thiếu casio-core.js trong danh sách precache');
  assert.ok(sw.includes('pdf.worker.min-'), 'Thiếu pdf.worker trong danh sách precache');
  assert.ok(sw.includes('KaTeX_Main-Regular'), 'Thiếu font KaTeX trong danh sách precache');
  assert.ok(sw.includes("cache: 'no-store'"), 'Trang chính phải ưu tiên mạng mới nhất trước (Network-First)');
  assert.ok(sw.includes('caches.delete'), 'Thiếu dọn cache phiên bản cũ ở activate');

  // Verify every precached asset file actually exists in web/
  const match = sw.match(/const PRECACHE_URLS = (\[[\s\S]*?\]);/);
  assert.ok(match, 'Không đọc được PRECACHE_URLS trong web/sw.js');
  const urls = JSON.parse(match[1]);
  for (const u of urls) {
    if (u === './') continue;
    const rel = u.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(webDir, rel)), `Tệp precache không tồn tại: ${u}`);
  }
});

test('Mục 9: bản đóng gói đăng ký ./sw.js trong trình duyệt', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  assert.ok(jsFile);
  const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');
  assert.ok(js.includes('serviceWorker') && js.includes('./sw.js'), 'Thiếu đăng ký Service Worker ./sw.js');
});
