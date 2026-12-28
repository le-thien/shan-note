// Kiểm thử các phương thức của máy fx-580VN X. Chạy: node --test tests/*.test.js
// "tr." là số trang in trong fx-580VNX_VI.pdf.
const test = require('node:test');
const assert = require('node:assert');
const C = require('../web/casio-580/casio-core.js');
const M = require('../web/casio-580/casio-modes.js');

const val = (s) => C.evalStatement(C.parse(String(s).replace(/^-/, '(-)'))[0]).value;
const vals = (s) => s.split(',').map(val);
const show = (v) => { const f = C.format(v); return (f.exact || f.decimal); };
const kind = (fn) => { try { return fn(); } catch (e) { if (e instanceof C.CasioError) return e.kind; throw e; } };
const num = (x) => C.formatNumber(x);

test('hệ phương trình tuyến tính (tr. 166-167)', () => {
  const run = (rows) => { const r = M.solveLinear(rows.map(vals)); return r.kind === 'unique' ? r.x.map(show).join(' ') : r.kind; };
  assert.equal(run(['1,2,3', '2,3,4']), '-1 2');
  assert.equal(run(['1,-1,1,2', '1,1,-1,0', '-1,1,1,4']), '1 2 3');
  assert.equal(run(['1,-1,1,1,3', '-1,1,-1,1,5', '4,2,1,1,-3', '-4,2,-1,1,-5']), '2 -4 -7 4');
  assert.equal(run(['1,1,1,1', '1,1,2,2', '1,1,3,5']), 'none');
  assert.equal(run(['1,1,1,1', '2,2,2,2', '1,-1,0,0']), 'infinite');
  assert.equal(run(['1⏨^{-13},0,1⏨^{-13}', '0,1,1']), '1 1');
  assert.equal(run(['0,1,2', '1,0,3']), '3 2');
  assert.equal(run(['0,0,0', '0,0,1']), 'none');
});

test('phương trình đa thức (tr. 168-171)', () => {
  const run = (c) => M.distinctRoots(vals(c)).map((r) => show(r.v)).join(' | ');
  assert.equal(run('1⌟2,1,0'), '0 | -2');
  assert.equal(run('1,-\\sqrt{2},0'), '\\sqrt{2} | 0');
  assert.equal(run('1,0,-0.000001'), '1/1000 | -1/1000');
  assert.equal(run('1,2,3'), '-1+\\sqrt{2}i | -1-\\sqrt{2}i');
  assert.equal(run('1,3,0,-2'), '-1-\\sqrt{3} | -1+\\sqrt{3} | -1');
  assert.equal(run('1,0,0,-2'), '1.25992105 | -0.6299605249+1.091123636i | -0.6299605249-1.091123636i');
  assert.equal(run('1,-4,6,-4,1'), '1');
  assert.equal(run('1,1,-2,-1,1').replace(/\\frac\{[^|]*/g, 'surd ').trim(), '1 | surd | -1 | surd');
  assert.equal(run('1,0,-5,0,6'), '\\sqrt{3} | \\sqrt{2} | -\\sqrt{2} | -\\sqrt{3}');
  assert.equal(run('1,0,-5,0,4'), '2 | 1 | -1 | -2');
  assert.equal(run('1,0,0,0'), '0');
  assert.equal(kind(() => run('0,1,2')), 'Math ERROR');
  const ex = (c) => M.extrema(vals(c)).map((e) => `${e.type} ${show(e.x)} ${show(e.y)}`).join(' | ');
  assert.equal(ex('1,2,3'), 'min -1 2');
  assert.equal(ex('1,3,0,-2'), 'max -2 2 | min 0 -2');
  assert.equal(ex('-1,0,3,0'), 'max 1 2 | min -1 -2');
  assert.equal(ex('1,0,1,0'), '');
});
test('nghiệm khớp phương trình với hệ số ngẫu nhiên', () => {
  let s = 7; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return (s % 1999) / 100 - 10; };
  for (let i = 0; i < 300; i++) {
    const deg = 2 + (i % 3), c = Array.from({ length: deg + 1 }, rnd);
    if (Math.abs(c[0]) < 0.05) continue;
    const roots = M.polyRoots(c.map((x) => C.makeReal(x)));
    assert.equal(roots.length, deg);
    for (const r of roots) {
      let a = 0, b = 0, m = 0;
      for (const k of c) { [a, b] = [a * r.re - b * r.im + k, a * r.im + b * r.re]; m = m * Math.hypot(r.re, r.im) + Math.abs(k); }
      assert.ok(Math.hypot(a, b) < 1e-9 * m, `${c} tại ${r.re}, ${r.im}`);
    }
  }
});

test('bất phương trình (tr. 171-175)', () => {
  const run = (c, rel) => { const r = M.inequality(vals(c), rel); return r.kind === 'set' ? `${M.inequalityText(r, (v, i) => 'abcd'[i])} ; ${M.inequalityText(r, show)}` : r.kind; };
  assert.equal(run('1,2,-3', '≥'), 'x≤a,b≤x ; x≤-3,1≤x');
  assert.equal(run('1,2,-3', '<'), 'a<x<b ; -3<x<1');
  assert.equal(run('-1,2,3', '≥'), 'a≤x≤b ; -1≤x≤3');
  assert.equal(run('1,0,-2', '>'), 'x<a,b<x ; x<-\\sqrt{2},\\sqrt{2}<x');
  assert.equal(run('2,-3,0,0', '≥'), 'x=a,b≤x ; x=0,3/2≤x');
  assert.equal(run('3,3,-1,0', '>').split(' ; ')[0], 'a<x<b,c<x');
  assert.equal(run('1,0,-5,0,4', '<'), 'a<x<b,c<x<d ; -2<x<-1,1<x<2');
  assert.equal(run('1,0,0,0,0', '≤'), 'x=a ; x=0');
  assert.equal(run('1,0,0', '≥'), 'all');
  assert.equal(run('1,0,0', '<'), 'none');
  assert.equal(run('1,0,2', '>'), 'all');
  assert.equal(run('1,0,0', '>'), 'x<a,b<x ; x<0,0<x');
});

test('tỉ số (tr. 178-179)', () => {
  assert.equal(show(M.ratio(1, vals('3,8,12'))), '9/2');
  assert.equal(show(M.ratio(1, vals('1,2,10'))), '5');
  assert.equal(show(M.ratio(2, vals('1,2,10'))), '20');
  assert.equal(kind(() => M.ratio(1, vals('1,0,10'))), 'Math ERROR');
});

test('bảng giá trị (tr. 161-163)', () => {
  const run = (f, r, max = 45) => kind(() => M.tableXs(...vals(r), max).map((x) => { const v = M.valueAt(f, x, {}); return v ? num(v.re) : 'ERROR'; }).join(' '));
  assert.equal(run('x^2+\\frac{1}{2}', '-1,1,0.5', 30), '1.5 0.75 0.5 0.75 1.5');
  assert.equal(run('x^2', '0.001,0.003,0.001'), '1e-6 4e-6 9e-6');
  assert.equal(run('x', '0,1,1⌟2'), '0 0.5 1');
  assert.equal(run('1÷x', '-1,1,1'), '-1 ERROR 1');
  assert.equal(run('x', '1,45,1').split(' ').length, 45);
  assert.equal(run('x', '1,46,1'), 'Range ERROR');
  assert.equal(run('x', '1,31,1', 30), 'Range ERROR');
  assert.equal(run('x', '1,5,0'), 'Range ERROR');
  assert.equal(run('x', '0,1,0.1').split(' ').length, 11);
});

test('thống kê một biến (tr. 128-131)', () => {
  const f = [1, 2, 1, 2, 2, 2, 3, 4, 2, 1], rows = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10].map((x, i) => ({ x, y: 0, f: f[i] }));
  const s = M.statistics(rows, 1);
  assert.deepEqual(['n', 'Σx', 'Σx²', 'x̄', 'σ²x', 'σx', 's²x', 'sx', 'Q₁', 'Med', 'Q₃', 'min(x)', 'max(x)'].map((k) => num(s[k])),
    ['20', '102', '672', '5.1', '7.59', '2.754995463', '7.989473684', '2.826565705', '3', '5.5', '7', '0', '10']);
  const calc = (src) => num(C.evalStatement(C.parse(src)[0], { stat: M.statLookup(rows, 1) }).value.re);
  assert.equal(calc('⟦P⟧(3⟦▸t⟧)'), '0.22296');
  assert.equal(calc('⟦R⟧(7⟦▸t⟧)'), '0.24521');
  assert.equal(calc('⟦Σx²⟧÷⟦n⟧−⟦x̄⟧^2'), '7.59');
  assert.equal(num(M.statistics([{ x: -3, f: 1 }, { x: 3, f: 1 }], 1)['σx']), '3');
  assert.equal(kind(() => M.statistics([], 1)), 'Math ERROR');
});
test('hồi quy (tr. 132-154)', () => {
  const X = [1, 1.2, 1.5, 1.6, 1.9, 2.1, 2.4, 2.5, 2.7, 3], Y = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2];
  const rows = X.map((x, i) => ({ x, y: Y[i], f: 1 })), g = M.regression(rows, 2);
  assert.deepEqual([g.a, g.b, g.r].map(num), ['0.5043587805', '0.4802217183', '0.9952824846']);
  assert.equal(num(M.statistics(rows, 2)['Σxy']), '30.96');
  const ln = M.regression([[170, 66], [173, 68], [179, 75]].map(([x, y]) => ({ x, y, f: 1 })), 4);
  assert.deepEqual([ln.a, ln.b, ln.r].map(num), ['-852.1627746', '178.6897969', '0.9919863213']);
  const on = (fn, type) => M.regression([1, 2, 3, 4].map((x) => ({ x, y: fn(x), f: 1 })), type);
  const two = (o) => [o.a, o.b].map(num).join(' ');
  assert.equal(two(on((x) => 2 * Math.exp(0.5 * x), 5)), '2 0.5');
  assert.equal(two(on((x) => 2 * 3 ** x, 6)), '2 3');
  assert.equal(two(on((x) => 2 * x ** 3, 7)), '2 3');
  assert.equal(two(on((x) => 2 + 3 / x, 8)), '2 3');
  const q = on((x) => 1 - 2 * x + 3 * x * x, 3);
  assert.deepEqual([q.a, q.b, q.c].map(num), ['1', '-2', '3']);
  const line = { stat: M.statLookup(rows, 2) };
  assert.equal(num(C.evalStatement(C.parse('2⟦ŷ⟧')[0], line).value.re), num(g.a + 2 * g.b));
  const quad = { stat: M.statLookup([1, 2, 3, 4].map((x) => ({ x, y: 1 - 2 * x + 3 * x * x, f: 1 })), 3) };
  assert.equal(num(C.evalStatement(C.parse('2⟦x̂₁⟧')[0], quad).value.re), '1');
  assert.equal(kind(() => M.regression([{ x: 1, y: 1, f: 1 }, { x: 1, y: 2, f: 1 }], 2)), 'Math ERROR');
});

test('phân phối (tr. 155-161)', () => {
  const run = (t, ...a) => kind(() => num(M.DISTRIBUTIONS[t].calc(a)));
  assert.equal(run(1, 36, 2, 35), '0.1760326634');
  assert.equal(run(2, -1, 1, 1, 0), '0.6826894921');
  assert.match(run(2, 5, 6, 1, 0), /^2\.856649\d*e-7$/);
  assert.equal(run(2, 0, 1, -1, 0), 'Math ERROR');
  assert.equal(run(2, 0, 0, 1, 0), '0');
  assert.equal(run(3, 0.975, 1, 0), '1.959963985');
  assert.equal(run(3, 0.025, 1, 0), '-1.959963985');
  assert.equal(run(4, 10, 15, 0.6), '0.1859378448');
  assert.equal(run(4, 14, 15, 0.6), '4.701849846e-3');
  assert.equal(run(5, 10, 15, 0.6), '0.7827222943');
  assert.equal(run(4, 1, 3, 1 / 3), '0.4444444444');
  assert.equal(run(4, 1.5, 3, 0.5), 'Math ERROR');
  assert.equal(run(6, 3, 2), '0.1804470443');
  assert.equal(run(7, 3, 2), '0.8571234605');
});

test('ma trận (tr. 104-107)', () => {
  const S = { MatA: [vals('2,1'), vals('1,1')], MatB: [vals('2,-1'), vals('-1,2')], MatC: [vals('1,0,-1'), vals('0,-1,1')], MatD: [vals('1,2'), vals('2,4')] };
  const run = (src) => kind(() => { const r = M.evalArray(C.parse(src)[0].e, S, {}); return r.mat ? r.mat.map((x) => x.map(show).join(' ')).join(' ; ') : show(r); });
  assert.equal(run('MatA×MatB'), '3 0 ; 1 1');
  assert.equal(run('MatA+MatB'), '4 0 ; 0 3');
  assert.equal(run('MatB×MatA−MatA×MatB'), '0 1 ; -1 0');
  assert.equal(run('3×MatA'), '6 3 ; 3 3');
  assert.equal(run('Det(MatA)'), '1');
  assert.equal(run('Identity(2)+MatA'), '3 1 ; 1 2');
  assert.equal(run('Trn(MatC)'), '1 0 ; 0 -1 ; -1 1');
  assert.equal(run('MatA^(-1)'), '1 -1 ; -1 2');
  assert.equal(run('MatA^2'), '5 3 ; 3 2');
  assert.equal(run('MatA^3'), '13 8 ; 8 5');
  assert.equal(run('Abs(MatB)'), '2 1 ; 1 2');
  assert.equal(run('Det(MatC)'), 'Dimension ERROR');
  assert.equal(run('MatA+MatC'), 'Dimension ERROR');
  assert.equal(run('MatD^(-1)'), 'Math ERROR');
  assert.equal(run('2Det(MatB)+\\sqrt{Det(MatB)+1}'), '8');
  assert.equal(run('MatAns'), 'Dimension ERROR');
  S.MatA = ['2,0,0,1', '0,3,0,0', '0,0,1,0', '1,0,0,1'].map(vals);
  assert.equal(run('Det(MatA)'), '3');
  assert.equal(run('MatA×MatA^(-1)'), '1 0 0 0 ; 0 1 0 0 ; 0 0 1 0 ; 0 0 0 1');
});
test('véc-tơ (tr. 114-117)', () => {
  const S = { VctA: vals('1,2'), VctB: vals('3,4'), VctC: vals('2,-1,2') };
  const run = (src, o = {}) => kind(() => { const r = M.evalArray(C.parse(src)[0].e, S, o); return r.vct ? r.vct.map(show).join(' ') : C.format(r, o)[o.dec ? 'decimal' : 'exact'] || C.format(r, o).decimal; });
  assert.equal(run('VctA+VctB'), '4 6');
  assert.equal(run('VctB−3×VctA'), '0 -2');
  assert.equal(run('VctA•VctB'), '11');
  assert.equal(run('VctA×VctB'), '0 0 -2');
  assert.equal(run('Abs(VctC)'), '3');
  assert.equal(run('Angle(VctA,VctB)', { format: { type: 'Fix', digits: 3 } }), '10.305');
  assert.equal(run('UnitV(VctB)'), '3/5 4/5');
  assert.equal(run('VctA•VctC'), 'Dimension ERROR');
  S.VctA = vals('1,1'); S.VctB = vals('0,1');
  assert.equal(run('Angle(VctA,VctB)', { angle: 'RAD', dec: true }), '0.7853981634');
});

test('Verify (tr. 175-177)', () => {
  const run = (src) => kind(() => M.verify(C.parse(src, { verify: true })[0], {}));
  assert.equal(run('4\\sqrt{9}=12'), true);
  assert.equal(run('log(2)<log(3)<log(4)'), true);
  assert.equal(run('0<(\\frac{8}{9})^2−\\frac{8}{9}'), false);
  assert.equal(run('5^2=25=\\sqrt{625}'), true);
  assert.equal(run('5≤6≥4'), 'Syntax ERROR');
  assert.equal(run('4<6≠8'), 'Syntax ERROR');
  assert.equal(run('5+3'), 'Syntax ERROR');
  assert.equal(run('0.1+0.2=0.3'), true);
});

test('Base-N (tr. 94-99)', () => {
  const run = (src, b, out = b) => kind(() => M.baseFormat(M.baseEval(src, b), out).replace(/^0{20,}(?=\d)/, '…'));
  assert.equal(run('d10+h10+b10+o10', 'DEC'), '36');
  assert.equal(run('15×37', 'DEC', 'HEX'), '0000022B');
  assert.equal(run('1ᶠ+1', 'HEX'), '00000020');
  assert.equal(run('7+1', 'OCT'), '00000000010');
  assert.equal(M.baseEval('1010and1100', 'BIN'), 8);
  assert.equal(M.baseEval('1011or11010', 'BIN'), 27);
  assert.equal(M.baseEval('1010xor1100', 'BIN'), 6);
  assert.equal(run('1111xnor101', 'BIN'), '1'.repeat(28) + '0101');
  assert.equal(run('Not(1010)', 'BIN'), '1'.repeat(28) + '0101');
  assert.equal(run('Neg(101101)', 'BIN'), '1'.repeat(26) + '010011');
  assert.equal(run('7÷2', 'DEC'), '3');
  assert.equal(run('(-)7÷2', 'DEC'), '-3');
  assert.equal(run('2147483647+1', 'DEC'), 'Math ERROR');
  assert.equal(run('ᶠᶠᶠᶠᶠᶠᶠᶠ', 'HEX', 'DEC'), '-1');
  assert.equal(run('2', 'BIN'), 'Syntax ERROR');
  assert.equal(run('1+', 'DEC'), 'Syntax ERROR');
  assert.equal(run('5÷0', 'DEC'), 'Math ERROR');
});
