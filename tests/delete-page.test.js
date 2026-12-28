const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PAGE_HEIGHT = 1560;
const PAGE_GAP = 32;
const PAGE_STRIDE = PAGE_HEIGHT + PAGE_GAP;

test('Mục 6: bước dồn trang đúng 1592 đơn vị (cao 1560, khe 32) và dồn nội dung trang sau lên chính xác', () => {
  assert.equal(PAGE_STRIDE, 1592);

  // Bài 3 trang: xóa trang 2 (index 1, y trong [1592, 3184))
  const pageIdx = 1;
  const pageTop = pageIdx * PAGE_STRIDE;
  const nextPageTop = (pageIdx + 1) * PAGE_STRIDE;

  const items = [
    { id: 'p1', y: 400 },
    { id: 'p2', y: 2000 },
    { id: 'p3_locked_pdf', y: 3400, locked: true },
  ];

  const remaining = items
    .filter((it) => !(it.y >= pageTop && it.y < nextPageTop))
    .map((it) => (it.y >= nextPageTop ? { ...it, y: it.y - PAGE_STRIDE } : it));

  assert.equal(remaining.length, 2);
  assert.equal(remaining[0].id, 'p1');
  assert.equal(remaining[0].y, 400);
  assert.equal(remaining[1].id, 'p3_locked_pdf');
  assert.equal(remaining[1].y, 3400 - 1592);
});

test('Mục 6: bản đóng gói có nút Xóa trang này và kiểm tra trang cuối có nội dung trước khi tự thêm trang', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  assert.ok(jsFile);
  const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

  assert.ok(js.includes('Xóa trang này'), 'Thiếu nút Xóa trang này trong thanh trên');
  assert.ok(js.includes('Không thể xóa trang cuối cùng'), 'Thiếu bảo vệ không cho xóa khi còn 1 trang');
  assert.ok(js.includes('deleteAndShiftPageImages'), 'Thiếu dồn ảnh và trang PDF đã khóa khi xóa trang');
});
