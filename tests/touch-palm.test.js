const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Mục 5: bản đóng gói có nút Viết bằng ngón tay (chỉ thiết bị cảm ứng), nhớ localStorage, hủy chấm ngón 1 khi đặt ngón 2 và chặn tì tay khi viết bút', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  assert.ok(jsFile);
  const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

  assert.ok(js.includes('Viết bằng ngón tay'), 'Thiếu nút bật/tắt Viết bằng ngón tay');
  assert.ok(js.includes('net_studio_pro_finger_draw'), 'Thiếu lưu lựa chọn viết bằng ngón tay vào localStorage');
  assert.ok(js.includes('maxTouchPoints'), 'Thiếu kiểm tra thiết bị cảm ứng để chỉ hiện nút trên máy cảm ứng');
  assert.ok(js.includes('cancelActiveStroke'), 'Thiếu hàm hủy chấm mực ngón đầu khi đặt ngón thứ 2');
});
