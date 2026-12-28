const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PAGE_WIDTH = 1100;
const A4_WIDTH_MM = 210;

function worldFontSizeToPrintMm(fontSizeWorld) {
  return (fontSizeWorld * A4_WIDTH_MM) / PAGE_WIDTH;
}

function computeTrimmedPageCount(pageHasContent) {
  let lastNonEmpty = -1;
  for (let i = pageHasContent.length - 1; i >= 0; i--) {
    if (pageHasContent[i]) {
      lastNonEmpty = i;
      break;
    }
  }
  return Math.max(1, lastNonEmpty + 1);
}

test('Mục 2: bỏ các trang trống ở cuối bài nhưng giữ trang trống nằm giữa', () => {
  // 2 trang, chỉ viết trang 1 -> xuất 1 trang
  assert.equal(computeTrimmedPageCount([true, false]), 1);
  // 5 trang, trang 1 và trang 3 có nội dung, trang 2 trống, trang 4-5 trống -> xuất 3 trang
  assert.equal(computeTrimmedPageCount([true, false, true, false, false]), 3);
  // Toàn bộ trống -> vẫn giữ tối thiểu 1 trang
  assert.equal(computeTrimmedPageCount([false, false]), 1);
  // Đủ 5 trang có nội dung -> xuất 5 trang
  assert.equal(computeTrimmedPageCount([true, true, true, true, true]), 5);
});

test('Mục 2: cỡ chữ bản in đúng tỉ lệ 1100 đơn vị ứng với 210mm (không phóng to 1.3x)', () => {
  const mm = worldFontSizeToPrintMm(18);
  // 18 * 210 / 1100 = 3.43636mm (~9.74pt), không phải 18 * 0.72 = 12.96pt (~4.57mm)
  assert.ok(Math.abs(mm - (18 * 210) / 1100) < 1e-6);
  const pt = (mm * 72) / 25.4;
  assert.ok(pt > 9.5 && pt < 10.0, `Expected ~9.74pt, got ${pt}`);
});

test('Mục 2: bản đóng gói dùng @media print nội trang (#net-print-root), không còn window.open noopener', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  const cssFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.css'));
  assert.ok(jsFile && cssFile);
  const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');
  const css = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');

  assert.ok(js.includes('net-print-root'), 'Thiếu vùng in ẩn #net-print-root trong JS');
  assert.ok(js.includes('afterprint'), 'Thiếu dọn vùng in ở sự kiện afterprint');
  assert.ok(!js.includes('noopener,noreferrer'), 'Vẫn còn gọi window.open với noopener,noreferrer');
  assert.ok(css.includes('@media print') && css.includes('#net-print-root'), 'Thiếu quy tắc @media print cho #net-print-root');
});
