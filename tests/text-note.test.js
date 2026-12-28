const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Pure geometry logic matching net-studio-pro/src/core/TextNoteGeometry.ts
const TEXT_NOTE_MAX_WIDTH = 680;
function estimateTextNoteBBox(note) {
  const fontSize = note.fontSize || 18;
  const lines = (note.text || ' ').split('\n');
  const maxChars = Math.max(4, ...lines.map((l) => l.length));
  const rawW = maxChars * fontSize * 0.58 + 20;
  const width = Math.min(TEXT_NOTE_MAX_WIDTH, Math.max(48, rawW));
  const wrappedLines = lines.reduce(
    (acc, l) => acc + Math.max(1, Math.ceil((Math.max(1, l.length) * fontSize * 0.58 + 16) / width)),
    0
  );
  const height = Math.max(fontSize * 1.6, wrappedLines * fontSize * 1.45 + 12);
  return { minX: note.x, minY: note.y, maxX: note.x + width, maxY: note.y + height };
}
function boxesIntersect(a, b) {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}
function pointInPolygon(pt, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
function boxHitsCircle(box, cx, cy, radius) {
  const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const closestY = Math.max(box.minY, Math.min(cy, box.maxY));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= radius * radius;
}

test('Mục 1: ước lượng hộp bao ô chữ giới hạn tối đa 680px và kiểm tra chọn khung / lasso / tẩy', () => {
  const note = { id: 'txt_1', x: 100, y: 200, text: 'Giải $x^2-3x+2=0$', color: '#111827', fontSize: 18 };
  const bbox = estimateTextNoteBBox(note);
  assert.ok(bbox.maxX - bbox.minX <= 680);
  assert.ok(bbox.maxX - bbox.minX > 100);

  // Box marquee hits note
  assert.equal(boxesIntersect(bbox, { minX: 90, minY: 190, maxX: 150, maxY: 240 }), true);
  assert.equal(boxesIntersect(bbox, { minX: 500, minY: 500, maxX: 600, maxY: 600 }), false);

  // Lasso polygon hits center
  const poly = [
    { x: 80, y: 180 },
    { x: 350, y: 180 },
    { x: 350, y: 260 },
    { x: 80, y: 260 },
  ];
  assert.equal(pointInPolygon({ x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 }, poly), true);

  // Stroke eraser circle hits note
  assert.equal(boxHitsCircle(bbox, 110, 210, 14), true);
  assert.equal(boxHitsCircle(bbox, 40, 40, 14), false);
});

test('Mục 1: bản đóng gói web/assets có width:max-content cho ô chữ', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  assert.ok(jsFile, 'Không tìm thấy tệp index-*.js trong web/assets');
  const bundle = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');
  assert.ok(bundle.includes('max-content'), 'Thiếu width: max-content trong bản đóng gói');
  assert.ok(bundle.includes('data-text-note-id'), 'Thiếu thuộc tính data-text-note-id để đo hộp bao ô chữ');
});
