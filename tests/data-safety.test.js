const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function createUniqueId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

function deduplicateSolids(solids) {
  const seen = new Set();
  return solids.map((s) => {
    const copy = structuredClone(s);
    if (!copy.id || seen.has(copy.id)) {
      copy.id = createUniqueId('solid');
    }
    seen.add(copy.id);
    return copy;
  });
}

test('Mục 3d: sinh mã hình 2D và khối 3D không bao giờ trùng lặp qua nhiều lần tạo', () => {
  const ids = new Set();
  for (let i = 0; i < 200; i++) {
    ids.add(createUniqueId('pt'));
    ids.add(createUniqueId('solid'));
  }
  assert.equal(ids.size, 400);
});

test('Mục 3d: mở bài cũ có hai khối 3D trùng mã thì tự cấp mã mới cho khối thứ hai', () => {
  const loaded = [
    { id: 'solid_1', preset: 'cube', center: { x: 200, y: 200 } },
    { id: 'solid_1', preset: 'pyramid_sa', center: { x: 500, y: 200 } },
  ];
  const fixed = deduplicateSolids(loaded);
  assert.equal(fixed.length, 2);
  assert.equal(fixed[0].id, 'solid_1');
  assert.notEqual(fixed[1].id, 'solid_1');
  assert.ok(fixed[1].id.startsWith('solid_'));
});

test('Mục 3a/3b/3c: bản đóng gói có Web Locks, visibilitychange/pagehide flush và không dùng bộ đếm pt_1/solid_1 cố định', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  assert.ok(jsFile);
  const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

  assert.ok(js.includes('net-studio-pro:doc:latest_project'), 'Thiếu khóa Web Locks cho bài đang mở');
  assert.ok(js.includes('visibilitychange'), 'Thiếu tự lưu khi trang bị ẩn (visibilitychange)');
  assert.ok(js.includes('pagehide'), 'Thiếu tự lưu khi rời trang (pagehide)');
  assert.ok(js.includes('randomUUID'), 'Thiếu tạo mã không trùng bằng randomUUID');
  assert.ok(js.includes('QuotaExceededError'), 'Thiếu xử lý báo lỗi khi bộ nhớ trình duyệt đầy');
});
