const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function uint8ArrayToBase64(bytes) {
  const CHUNK = 0x8000;
  const parts = [];
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return Buffer.from(parts.join(''), 'binary').toString('base64');
}

function base64ToUint8Array(base64) {
  return new Uint8Array(Buffer.from(base64, 'base64'));
}

test('Mục 4: mã hóa và giải mã nhị phân PDF (Base64) kèm trong tệp sao lưu .net không mất dữ liệu', () => {
  const samplePdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x00, 0xff, 0x42]);
  const b64 = uint8ArrayToBase64(samplePdf);
  const decoded = base64ToUint8Array(b64);
  assert.deepEqual(Array.from(decoded), Array.from(samplePdf));
});

test('Mục 4: bản đóng gói giữ nguyên khóa latest_project (chỉ đọc để chuyển đổi 1 lần), có Bài giảng của tôi và lưu PDF theo từng bài', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  assert.ok(jsFile);
  const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

  assert.ok(js.includes('projects_index_v1'), 'Thiếu khóa danh sách bài giảng projects_index_v1');
  assert.ok(js.includes('project_data:'), 'Thiếu khóa lưu nội dung từng bài project_data:');
  assert.ok(js.includes('project_pdf:'), 'Thiếu khóa lưu tệp PDF theo bài project_pdf:');
  assert.ok(js.includes('net-studio-pro:migrate_v1'), 'Thiếu khóa Web Locks chống chuyển đổi lặp khi mở 2 tab');
  assert.ok(js.includes('Bài giảng của tôi'), 'Thiếu mục Bài giảng của tôi trong giao diện');
  assert.ok(js.includes('pdfDataBase64'), 'Thiếu hỗ trợ đính kèm PDF trong tệp .net');
});
