// Kiểm thử lõi máy tính fx-580VN X. Chạy: node --test tests/*.test.js
// Các ca ghi "tr." lấy từ ví dụ trong fx-580VNX_VI.pdf (số trang in).
const test = require('node:test');
const assert = require('node:assert');
const C = require('../web/casio-580/casio-core.js');

function calc(src, o = {}) {
  try {
    const st = C.parse(src, o);
    const vars = { ...(o.vars || {}) };
    let out;
    for (const s of st) { out = C.evalStatement(s, { ...o, vars }); if (out.assign) vars[out.assign] = out.value; }
    const f = C.format(out.value, o);
    const main = out.value.dms ? C.formatDMS(out.value.re) : (!o.dec && f.exact) || f.decimal;
    return out.second ? `${main}|${C.format(out.second, o).exact || C.format(out.second, o).decimal}` : main;
  } catch (e) { if (e instanceof C.CasioError) return e.kind; throw e; }
}
const table = (name, rows, o) => test(name, () => {
  const got = rows.map(([src, , extra]) => [src, calc(src, { ...o, ...extra })]);
  assert.deepStrictEqual(got, rows.map(([src, want]) => [src, want]));
});
const RAD = { angle: 'RAD' }, DEC = { dec: true }, CX = { complex: true };

table('thứ tự ưu tiên', [
  ['(-)2^2', '-4'], ['−2^2', '-4'], ['((-)2)^2', '4'], ['6÷2(1+2)', '1'], ['4π÷2π', '2'], // tr. 17, 184
  ['2(5+4)−2×(-)3', '24'], ['7×8−4×5', '36'], ['(2+3)×(4−1', '15'], ['2^3^2', '64'], ['2^(-1)', '1/2'],
  ['1÷2A', '1/6', { vars: { A: 3 } }], ['2A', '6', { vars: { A: 3 } }], ['3A^2', '27', { vars: { A: 3 } }], ['AB', '6', { vars: { A: 2, B: 3 } }],
  ['2sin(30)', '1'], ['sin(30)+15', '31/2'], ['sin(30)^2', '1/4'], ['5×-2', '-10'], ['5!÷3!', '20'], ['(2+1)!', '6'], ['2×3!', '12'],
  ['\\frac{1}{2}^2', '1/4'], ['6÷2⏨^{3}', '3/1000'], ['2⏨^{3}+1', '2001'], ['1.2⏨^{3}', '1200'], ['10 nCr 4', '210'], ['10 nPr 4', '5040'], ['2×5 nCr 2', '20']
]);
table('dạng căn, phân số, π', [
  ['\\sqrt{2}+\\sqrt{8}', '3\\sqrt{2}'], ['sin(60)', '\\frac{\\sqrt{3}}{2}'], ['sin⁻¹(0.5)', '\\frac{1}{6}π', RAD], // tr. 24-25
  ['(\\sqrt{2}+2)×\\sqrt{3}', '\\sqrt{6}+2\\sqrt{3}'], ['π÷6', '\\frac{1}{6}π'], ['π÷6', '0.5235987756', DEC], ['1÷6', '0.1666666667', DEC],
  ['0.1+0.2', '3/10'], ['1.2', '6/5'], ['1−\\frac{4}{5}', '1/5'], ['\\frac{2}{3}+\\frac{1}{2}', '7/6'],
  ['\\mixedfrac{3}{1}{4}+\\mixedfrac{1}{2}{3}', '59/12'], ['\\mixedfrac{3}{1}{4}+\\mixedfrac{1}{2}{3}', '4 11/12', { mixed: true }], ['4−\\mixedfrac{3}{1}{2}', '1/2'], // tr. 34-35
  ['\\frac{1}{1+\\sqrt{2}}', '-1+\\sqrt{2}'], ['(\\sqrt{2}+1)(\\sqrt{2}−1)', '1'], ['sin(15)', '\\frac{\\sqrt{6}-\\sqrt{2}}{4}'],
  ['tan(60)', '\\sqrt{3}'], ['ln(5)', '1.609437912'], ['ln(2)', '0.6931471806'], ['\\sqrt{5}\\sqrt{5}', '5'], ['123456789×1000', '1.23456789e+11'], ['1÷3×3', '1'], ['1⌟2+2⌟1⌟3', '17/6'], ['(-)1⌟2π', '-\\frac{1}{2}π'], ['12345÷67891', '0.1818355894']
]);
table('số thập phân tuần hoàn (tr. 25-30)', [
  ['0.\\recurring{3}', '1/3'], ['0.\\recurring{3}+0.\\recurring{45}', '26/33'], ['1.\\recurring{6}+2.\\recurring{8}', '41/9'],
  ['0.\\recurring{123}', '41/333'], ['1.2\\recurring{3}', '37/30'], ['1.\\recurring{021}+2.\\recurring{312}', '10/3']
]);
table('phần trăm, độ phút giây, ký hiệu kỹ thuật (tr. 36-41)', [
  ['2%', '0.02', DEC], ['150×20%', '30'], ['660÷880%', '75'], ['2500+2500×15%', '2875'], ['3500−3500×25%', '2625'], ['(500+300)÷500%', '160'],
  ['2°0°30°', '2°0\'30"'], ['2°20°30°+0°39°30°', '3°0\'0"'], ['2°30°0°×2', '5°0\'0"'], ['2°30°', '2°30\'0"'],
  ['500‹k›', '500000'], ['999‹k›+25‹k›', '1024000']
]);
table('lũy thừa, căn, lôgarit (tr. 56-61)', [
  ['e^{5}×2', '296.8263182'], ['\\logbase{2}{16}', '4'], ['log(2,16)', '4'], ['log(16)', '1.204119983'], ['ln(90)', '4.49980967'], ['ln(e)', '1'], ['ln(e^2)', '2'],
  ['(1+1)^{2+2}', '16'], ['(5^2)^3', '15625'], ['\\nthroot{5}{32}', '2'], ['((-)2)^{\\frac{2}{3}}', '1.587401052'], ['\\cbrt{5}+\\cbrt{(-)27}', '-1.290024053'],
  ['\\sqrt{12^2}', '12'], ['log(1000)', '3'], ['10^{3}', '1000'], ['e^(1', '2.718281828'], ['8^{\\frac{1}{3}}', '2'], ['2^{0.5}', '\\sqrt{2}'], ['2^{100}', '1.2676506e+30'], ['\\nthroot{3}{(-)8}', '-2']
]);
table('tích phân, đạo hàm, Σ, ∏ (tr. 61-67)', [
  ['\\int{0}{π}{sin(x)}', '2', RAD], ['\\int{0}{π}{(sin(x)+cos(x))^2}', 'π', RAD], ['∫(ln(x),1,e)', '1'], ['∫(\\frac{1}{x^2},1,5,1⏨^{(-)7})', '4/5'],
  ['\\diff{sin(x)}{\\frac{π}{2}}', '0', RAD], ['d/dx(3x^2−5x+2,2,1⏨^{(-)12})', '7'], ['∑(x+1,1,5)', '20'], ['\\sum{1}{5}{x+1}', '20'], ['∏(x+1,1,5)', '720'],
  ['\\int{0}{1}{\\sqrt{x}}', '2/3'], ['\\int{0}{1}{\\frac{1}{\\sqrt{x}}}', '2'], ['\\int{(-)1}{1}{\\abs{x}}', '1'], ['\\int{1}{0}{2x}', '-1'], ['\\int{0}{1}{2x}+1', '2'],
  ['\\int{0}{1}{\\frac{1}{x}}', 'Time Out'], ['\\int{0}{1}{\\int{0}{1}{x}}', 'Syntax ERROR'], ['\\int{(-)1}{2}{ln(x)}', 'Math ERROR'],
  ['\\diff{\\abs{x}}{0}', 'Math ERROR'], ['\\diff{e^{x}}{0}', '1'], ['\\diff{x^3}{100}', '30000'], ['\\diff{ln(x)}{0.001}', '1000'], ['\\sum{1}{3}{\\frac{1}{x}}', '11/6'], ['\\sum{5}{1}{x}', 'Argument ERROR'],
  ['\\int{0}{1}{Ax}', '3', { vars: { A: 6, x: 9 } }]
]);
table('tọa độ, số dư, hàm số nguyên (tr. 43, 67-74)', [
  ['Pol(\\sqrt{2},\\sqrt{2})', '2|45'], ['Pol(\\sqrt{2},\\sqrt{2})+5', '7'], ['Pol(\\sqrt{3},1)', '2|\\frac{1}{6}π', RAD], ['Rec(\\sqrt{2},45)', '1|1'], ['Rec(2,π÷6)', '\\sqrt{3}|1', RAD],
  ['5÷R2', '2|1'], ['(-)5÷R2', '-5/2'], ['10+17÷R6', '12'], ['(5+3)!', '40320'], ['Abs(2−7)', '5'], ['GCD(28,35)', '7'], ['LCM(9,15)', '45'], ['Int((-)3.5)', '-3'], ['Intg((-)3.5)', '-4'],
  ['Rnd(10÷3)×3', '9.999', { round: (x) => C.roundTo(x, { type: 'Fix', digits: 3 }), dec: true }]
]);
table('lượng giác', [
  ['sin(30)', '1/2'], ['cos(90)', '0'], ['sin(180)', '0'], ['tan(90)', 'Math ERROR'], ['tan(π÷2)', 'Math ERROR', RAD], ['tan(π)', '0', RAD], ['sin(100)', '1', { angle: 'GRA' }],
  ['sin(π÷6)', '1/2', RAD], ['cos⁻¹(0)', '90'], ['tan⁻¹(1)', '45'], ['sin⁻¹(2)', 'Math ERROR'], ['sin((-)30)', '-1/2'], ['sin(750)', '1/2'], ['cos(20)', '0.9396926208'], ['sin(30ᵒ)', '1/2', RAD], ['sin((π÷6)ʳ)', '1/2'],
  ['sinh(1)', '1.175201194'], ['cosh⁻¹(1)', '0'], ['sin(1)^2+cos(1)^2', '1']
]);
table('lỗi', [
  ['1÷0', 'Math ERROR'], ['1+', 'Syntax ERROR'], ['', 'Syntax ERROR'], ['70!', 'Math ERROR'], ['69!', '1.711224524e+98'], ['\\sqrt{(-)1}', 'Math ERROR'], ['ln(0)', 'Math ERROR'], ['0^{0}', 'Math ERROR'],
  ['2××3', 'Syntax ERROR'], ['1.2.3', 'Syntax ERROR'], ['\\frac{1}{}', 'Syntax ERROR'], ['i', 'Syntax ERROR'], [')', 'Syntax ERROR'], ['alert(1)', 'Syntax ERROR'], ['10^{100}', 'Math ERROR'], ['2.5!', 'Math ERROR'], ['x=2+', 'Syntax ERROR']
]);
table('số phức (tr. 90-94)', [
  ['2×(\\sqrt{3}+i)', '2\\sqrt{3}+2i'], ['2×(\\sqrt{3}+i)', '3.464101615+2i', DEC], ['(1+i)^{4}+(1−i)^2', '-4-2i'], ['\\sqrt{2}∠45', '1+i'], ['2∠45', '\\sqrt{2}+\\sqrt{2}i'],
  ['2×(\\sqrt{3}+i)', '4∠30', { complexFormat: 'r∠θ' }], ['1+i', '\\sqrt{2}∠45', { complexFormat: 'r∠θ' }], ['\\sqrt{2}+\\sqrt{2}i▶r∠θ', '2∠45'], ['2∠45▶a+bi', '\\sqrt{2}+\\sqrt{2}i', { complexFormat: 'r∠θ' }],
  ['Conjg(2+3i)', '2-3i'], ['Abs(1+i)', '\\sqrt{2}'], ['Arg(1+i)', '45'], ['ReP(2+3i)', '2'], ['ImP(2+3i)', '3'], ['(2+3i)(1−i)', '5+i'], ['i^2', '-1'], ['(1+2i)÷(3−4i)', '-\\frac{1}{5}+\\frac{2}{5}i'], ['(1+i)^(-1)', '\\frac{1}{2}-\\frac{1}{2}i'], ['sin(i)', 'Math ERROR'], ['A+Bi', '1+2i', { vars: { A: 1, B: 2 } }]
], CX);
table('đổi đơn vị và hằng số (tr. 81-90)', [
  ['5cm▶in', '250/127'], ['(-)31°C▶°F', '-23.8', DEC], ['100g▶oz', '3.527396584'], ['1°F▶°C', '-17.22222222', DEC], ['1Pa▶atm', '9.869232667e-6'], ['1hp▶kW', '0.7457', DEC],
  ['c_0', '299792458'], ['\\frac{1}{\\sqrt{ε_0μ_0}}', '299792458'], ['2g', '19.6133', DEC], ['1‹k›', '1000']
]);
table('đa câu lệnh và phép gán', [['3+3:3×3', '9'], ['A=2+3:A^2', '25'], ['A=A+1', '6', { vars: { A: 5 } }]]);

test('SOLVE', () => {
  const s = (src, g, o) => { const r = C.solve(src, g, o); return r && Number(r.x.toPrecision(10)); };
  assert.strictEqual(s('y=Ax^2+B', 1, { vars: { y: 0, A: 1, B: -2 } }), 1.414213562); // tr. 79
  for (const [y, x] of [[3, 2], [7, 3], [13, 4]]) assert.strictEqual(s('y=x^2−x+1', 1, { vars: { y } }), x); // tr. 80
  assert.strictEqual(s('x^2=4', 0), 2); assert.strictEqual(s('x^2=4', -5), -2);
  assert.strictEqual(s('(x−1)^2', 3), 1); assert.strictEqual(s('x^3', 1), 0);
  assert.strictEqual(s('ln(x)=2', 0), 7.389056099); assert.strictEqual(s('\\frac{1}{x}=4', 1), 0.25);
  assert.strictEqual(s('x^2+1', 1), null); assert.strictEqual(s('e^{x}', 0), null);
  assert.strictEqual(s('(x^2−2)^2', 1), 1.414213562); assert.strictEqual(s('x^5−x−1', 0), 1.167303978);
  assert.strictEqual(s('Ax=6', 1, { variable: 'A', vars: { x: 2 } }), 3);
  assert.strictEqual(s('sin(x)=\\frac{1}{2}', 20), 30);
  assert.strictEqual(s('x⏨^{(-)12}=5⏨^{(-)12}', 0), 5);
});
test('biến cần hỏi khi CALC', () => {
  const v = (s) => C.variablesOf(C.parse(s).map((t) => (t.type === 'expr' ? t.e : t.r)));
  assert.deepStrictEqual(v('3A+B'), ['A', 'B']); assert.deepStrictEqual(v('y=y+2A'), ['y', 'A']); assert.deepStrictEqual(v('\\int{0}{B}{Ax}'), ['B', 'A']);
});
test('phân tích thừa số nguyên tố (tr. 42)', () => {
  assert.strictEqual(C.factorize(1014), '2×3×13^{2}'); assert.strictEqual(C.factorize(4104676), '2^{2}×(1026169)'); assert.strictEqual(C.factorize(2036162), '2×(1018081)');
});
test('định dạng số', () => {
  assert.strictEqual(C.formatNumber(1 / 6, { type: 'Fix', digits: 3 }), '0.167'); assert.strictEqual(C.formatNumber(1 / 6, { type: 'Sci', digits: 3 }), '1.67e-1');
  assert.strictEqual(C.formatNumber(0.001), '1e-3'); assert.strictEqual(C.formatNumber(0.001, { type: 'Norm', digits: 2 }), '0.001'); assert.strictEqual(C.formatNumber(9999999999.6), '1e+10');
});
test('xóa và di chuyển trọn ký hiệu', () => {
  assert.strictEqual(C.tokenLenBefore('2+sin⁻¹(', 8), 6); assert.strictEqual(C.tokenLenBefore('10 nPr ', 7), 5); assert.strictEqual(C.tokenLenAfter('sin(3', 0), 4); assert.strictEqual(C.tokenLenBefore('12', 2), 1);
});
test('chạy đủ nhanh', () => { const t = Date.now(); calc('\\int{0}{10}{sin(x^2)}', RAD); calc('\\sum{1}{100000}{x}'); assert.ok(Date.now() - t < 1500, `${Date.now() - t} ms`); });
