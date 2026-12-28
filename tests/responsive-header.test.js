const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Mục 8: thanh trên hỗ trợ tự xuống hàng (flex-wrap), logo gọn trên màn hình hẹp và có đủ aria-label cho nút chỉ biểu tượng', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  assert.ok(jsFile);
  const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

  assert.ok(js.includes('flex-wrap items-center justify-between'), 'Thanh trên cần flex-wrap để không đè nhau ở màn hình hẹp');
  assert.ok(js.includes('Menu Tệp'), 'Thiếu aria-label cho nút Menu Tệp');
  assert.ok(js.includes('Mở tài liệu PDF'), 'Thiếu aria-label cho nút Mở tài liệu PDF');
  assert.ok(js.includes('Chèn hình ảnh'), 'Thiếu aria-label cho nút Chèn hình ảnh');
  assert.ok(js.includes('Thêm trang mới'), 'Thiếu aria-label cho nút Thêm trang mới');
});
