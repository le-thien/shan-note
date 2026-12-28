const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Pure connected-component & ID-remapping logic matching ClipboardCloner.ts
function collectConnectedGeoNodes(allNodes, allOrder, seedIds) {
  const byId = new Map();
  const adj = new Map();
  const addEdge = (a, b) => {
    if (!adj.has(a)) adj.set(a, new Set());
    adj.get(a).add(b);
  };
  for (const n of allNodes) {
    byId.set(n.id, n);
    for (const p of n.parents) {
      addEdge(n.id, p);
      addEdge(p, n.id);
    }
  }
  const visited = new Set();
  const queue = [];
  for (const id of seedIds) {
    if (byId.has(id) && !visited.has(id)) {
      visited.add(id);
      queue.push(id);
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const nb of adj.get(cur) || []) {
      if (byId.has(nb) && !visited.has(nb)) {
        visited.add(nb);
        queue.push(nb);
      }
    }
  }
  const order = allOrder.filter((id) => visited.has(id));
  return { nodes: order.map((id) => structuredClone(byId.get(id))), order };
}

function cloneGeoSubgraph(nodes, order, dx, dy) {
  let seq = 0;
  const idMap = new Map();
  for (const n of nodes) idMap.set(n.id, `copy_${++seq}`);
  const cloned = nodes.map((n) => {
    const c = structuredClone(n);
    c.id = idMap.get(n.id);
    c.parents = n.parents.map((p) => idMap.get(p) ?? p);
    if (typeof c.x === 'number') c.x += dx;
    if (typeof c.y === 'number') c.y += dy;
    return c;
  });
  return { nodes: cloned, order: order.map((id) => idMap.get(id)), idMap };
}

test('Mục 7: chọn 1 cạnh tam giác rồi nhân đôi sẽ kéo theo cả tam giác và đổi toàn bộ mã + parents độc lập với hình gốc', () => {
  const triNodes = [
    { id: 'A', kind: 'POINT_FREE', parents: [], x: 100, y: 100, valid: true },
    { id: 'B', kind: 'POINT_FREE', parents: [], x: 200, y: 100, valid: true },
    { id: 'C', kind: 'POINT_FREE', parents: [], x: 150, y: 200, valid: true },
    { id: 'AB', kind: 'SEGMENT', parents: ['A', 'B'], valid: true },
    { id: 'BC', kind: 'SEGMENT', parents: ['B', 'C'], valid: true },
    { id: 'CA', kind: 'SEGMENT', parents: ['C', 'A'], valid: true },
    { id: 'POLY', kind: 'POLYGON_INTERIOR', parents: ['A', 'B', 'C'], valid: true },
    // Một điểm độc lập khác không thuộc tam giác
    { id: 'D', kind: 'POINT_FREE', parents: [], x: 500, y: 500, valid: true },
  ];
  const allOrder = triNodes.map((n) => n.id);

  // Chỉ chọn đúng 1 cạnh 'AB'
  const sub = collectConnectedGeoNodes(triNodes, allOrder, new Set(['AB']));
  assert.equal(sub.nodes.length, 7, 'Phải lấy đủ cả 7 thành phần của tam giác, không lấy điểm D');
  assert.ok(!sub.order.includes('D'));

  const cloned = cloneGeoSubgraph(sub.nodes, sub.order, 28, 28);
  const origIds = new Set(triNodes.map((n) => n.id));
  for (const n of cloned.nodes) {
    assert.ok(!origIds.has(n.id), 'Bản sao phải có mã mới');
    for (const p of n.parents) {
      assert.ok(!origIds.has(p), 'parents của bản sao phải trỏ sang bản sao, không trỏ về hình gốc');
    }
  }
  const clonedA = cloned.nodes.find((n) => n.id === cloned.idMap.get('A'));
  assert.equal(clonedA.x, 128);
  assert.equal(clonedA.y, 128);
});

test('Mục 7: bản đóng gói có phím tắt/nút Chép, Nhân đôi, Dán và bộ đệm dùng chung giữa các bài', () => {
  const assetsDir = path.join(__dirname, '..', 'web', 'assets');
  const jsFile = fs.readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
  assert.ok(jsFile);
  const js = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

  assert.ok(js.includes('net_studio_pro_clipboard_v1'), 'Thiếu bộ đệm chép dùng chung giữa các bài');
  assert.ok(js.includes('Nhân đôi'), 'Thiếu nút Nhân đôi trên thanh tác vụ');
  assert.ok(js.includes('Dán đối tượng đã chép'), 'Thiếu nút Dán ở công cụ Chọn cho máy tính bảng');
});
