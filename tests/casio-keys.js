// Kiểm thử bằng cách bấm phím trên máy trong trình duyệt (cần Playwright).
// Chạy: node tests/casio-keys.js      S = SHIFT, A = ALPHA
const path = require('node:path');
const { execSync } = require('node:child_process');
let pw;
try { pw = require('playwright'); } catch (e) { pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }

// [phím bấm, kết quả mong đợi]. Mỗi dòng bắt đầu từ màn hình đã AC.
const COMP = [
  ['neg 2 sqr =', '-4'], ['2 sin 3 0 close_paren =', '1'], ['S x10x =', 'π'], ['2 S x10x = SD', '6.283185307'],
  ['4 S x10x div 2 S x10x =', '2'], ['6 div 2 open_paren 1 add 2 close_paren =', '1'], ['tan 9 0 close_paren =', 'Math ERROR'],
  ['open_paren 2 add 1 close_paren S recip =', '6'], ['1 div 0 =', 'Math ERROR'], ['1 add =', 'Syntax ERROR'],
  ['S ln 1 RIGHT mul 2 =', '5.436563657'], ['S log 3 RIGHT add 1 =', '1001'], ['ln 5 close_paren =', '1.609437912'], ['ln 5 =', '1.609437912'],
  ['2 x10x 3 RIGHT add 1 =', '2001'], ['log 2 RIGHT 8 =', '3'], ['S neg 1 0 0 =', '2'], ['1 0 S mul 3 =', '720'], ['1 0 S div 3 =', '120'],
  ['2 deg 3 0 deg =', '2°30\'0"'], ['2 . 2 5 5 = deg', '2°15\'18"'], ['1 frac 2 RIGHT add 1 frac 3 =', '5/6'], ['S x10x frac 6 =', '\\frac{1}{6}π'],
  ['int_diff 2 x_var DOWN 0 UP 1 =', '1'], ['S int_diff x_var sqr RIGHT 3 =', '6'], ['S x_var x_var DOWN 1 UP 1 0 =', '55'], ['A x_var x_var DOWN 1 UP 5 =', '120'],
  ['S open_paren neg 5 =', '5'], ['sqrt 3 frac 4 UP 1 DOWN DOWN =', '\\frac{\\sqrt{31}}{2}'], ['1 add 2 UP 5 DOWN 0 =', '71'], ['1 7 A frac 5 =', '3, R=2'], ['S sub 2 S close_paren 6 0 close_paren =', 'x=1, y=\\sqrt{3}'],
  ['A sqrt 3 RIGHT add 1 =', '4/3'], ['3 mul A sqrt 3 =', '1'], ['1 add 2 = mul 3 =', '9'], ['1 add 2 = sqr =', '9'], ['1 add 2 = 5 =', '5'], ['3 = frac 4 =', '3/4'],
  ['1 = add 1 = = =', '4'], ['sqrt 8 =', '2\\sqrt{2}'], ['sqrt 1 frac 4 =', '1/2'], ['1 div 3 S EQUALS', '0.3333333333'], ['7 frac 3 = S SD', '2 1/3'],
  ['1 2 3 4 = ENG', '1.234×10^{3}'], ['1 2 3 4 = ENG ENG', '1234×10^{0}'], ['1 2 3 = S ENG S ENG', '0.000123×10^{6}'], ['1 0 1 4 = S deg', '2×3×13^{2}'], ['1 0 1 4 = S deg S deg', '1014'],
  ['5 0 0 optn 3 6 =', '500000'], ['optn 1 1 1 =', '1.175201194'], ['optn 1 5 1 =', '0'],
  // sửa lỗi: ◀ đưa con trỏ về đúng chỗ sai (tr. 179)
  ['1 4 div 0 mul 2 = LEFT', ''], ['sin 3 0 DEL DEL DEL 5 =', '5'], ['sqrt 1 frac 2 RIGHT RIGHT add 1 = SD', '1.707106781'],
  // nhớ và gọi biến
  ['2 mul 3 STO neg AC A neg add 1 =', '7'], ['sqrt 2 = STO open_paren A open_paren sqr =', '2'], ['5 STO close_paren AC 2 A close_paren =', '10'],
  ['0 STO M_plus 2 3 add 9 M_plus 5 3 sub 6 M_plus 4 5 mul 2 S M_plus 9 9 div 3 M_plus AC A M_plus =', '22'], ['S STO neg', '6'],
  // CALC (tr. 75-78)
  ['3 A neg add A deg CALC 5 = 1 0 =', '25'], ['3 A neg add A deg CALC 5 = 1 0 = = 1 0 = 2 0 =', '50'],
  ['A close_paren A CALC A close_paren add 2 A neg CALC 1 = 1 =', '3'], ['A close_paren A CALC A close_paren add 2 A neg CALC 1 = 1 = = = 2 = = = 3 = = = 4 =', '21'],
  ['x_var sqr CALC S x10x div 2 =', null], ['x_var sqr CALC sqrt 3 =', '3'],
  // đa câu lệnh
  ['3 add 3 A int_diff 3 mul 3 =', '6'], ['3 add 3 A int_diff 3 mul 3 = =', '9'],
  ['0 STO neg AC A neg A CALC A neg add 1 A int_diff A neg sqr = = = =', '4'],
  // SOLVE rồi dùng nghiệm
  ['x_var sqr A CALC 4 S CALC 1 = AC AC A open_paren =', '2'],
  ['A close_paren A CALC A neg x_var sqr add A deg S CALC 0 = 1 = 1 = neg 2 = = AC AC A open_paren = SD', '1.414213562']
];
const COMPLEX = [
  ['open_paren 2 add 3 ENG close_paren open_paren 1 sub ENG close_paren =', '5+i'], ['ENG sqr =', '-1'], ['S open_paren 3 add 4 ENG =', '5'],
  ['2 S ENG 6 0 =', '1+\\sqrt{3}i'], ['1 add ENG optn DOWN 1 =', '\\sqrt{2}∠45'], ['optn 2 2 add 3 ENG =', '2-3i'], ['A neg add A deg ENG CALC sqrt 3 close_paren = 1 =', '\\sqrt{3}+i']
];
// Các phương thức khác: bấm MENU từ đầu rồi so chữ hiện trên LCD (đã bỏ khoảng trắng). Phần lớn lấy từ ví dụ trong sách hướng dẫn.
const SCREENS = [
  ['MENU 1 MENU', '1:Ptínhthường'], ['MENU 1 MENU DOWN RIGHT DOWN', 'A:BấtPtrình'], ['MENU 1 S MENU', '1:Nhập/Xuất'], ['MENU 1 1 div 0 =', 'Lỗiphéptính[AC]:Hủy[◀][▶]:Điđến'],
  // Phương trình (tr. 166-170)
  ['MENU 9 1 2 1 = 2 = 3 = 4 = 5 = 6 = =', 'x=−1'], ['MENU 9 1 2 1 = 1 = 1 = 1 = 1 = 2 = =', 'Vônghiệm'], ['MENU 9 1 2 1 = 1 = 1 = 2 = 2 = 2 = =', 'Vôsốnghiệm'],
  ['MENU 9 1 3 1 = neg 1 = 1 = 2 = 1 = 1 = neg 1 = 0 = neg 1 = 1 = 1 = 4 = = DOWN DOWN', 'z=3'],
  ['MENU 9 1 4 1 = neg 1 = 1 = 1 = 3 = neg 1 = 1 = neg 1 = 1 = 5 = 4 = 2 = 1 = 1 = neg 3 = neg 4 = 2 = neg 1 = 1 = neg 5 = = = = =', 't=4'],
  ['MENU 9 1 2 1 frac 2 = 1 = 1 = 1 = neg 1 = 1 = =', 'x=43'],
  ['MENU 9 2 2 1 = 2 = 3 = =', 'ax²+bx+c=0x₁=−1+2i'], ['MENU 9 2 2 1 = 2 = 3 = = = = =', 'GTNNy=ax²+bx+cy=2'], ['MENU 9 2 3 1 = 3 = 0 = neg 2 = = DOWN', 'x₂=−1+3'],
  // Bất phương trình (tr. 171-174)
  ['MENU neg 2 3 1 = 2 = neg 3 = =', 'x≤a,b≤xx≤−3,1≤x'], ['MENU neg 3 3 2 = neg 3 = 0 = 0 = =', 'x=0,32≤x'], ['MENU neg 2 3 1 = 0 = 1 = =', 'Tấtcảsốthực'],
  // Tỉ lệ thức, đúng/sai
  ['MENU recip 1 3 = 8 = 1 2 = =', 'X=92'], ['MENU deg 1 optn 3 2 =', '1>2Sai'], ['MENU deg 1 optn 4 2 optn 4 3 =', '1<2<3Đúng'],
  // Hệ đếm (tr. 97)
  ['MENU 3 pow 1 tan add 1 =', '[Hex]1F+100000020'], ['MENU 3 sqr 3 0 = log', '[Bin]3000000000000000000000000000011110'], ['MENU 3 sqr 3 0 = ln', '[Oct]3000000000036'],
  // Ma trận, vectơ (tr. 104-113)
  ['MENU 4 1 2 2 2 = 1 = 1 = 1 = AC optn 1 2 2 2 2 = neg 1 = neg 1 = 2 = AC optn 3 add optn 4 =', 'MatAns=40034'], ['MENU 4 1 2 2 2 = 1 = 1 = 1 = AC optn DOWN 2 optn 3 close_paren =', 'Det(MatA)1'],
  ['MENU 5 1 2 1 = 2 = AC optn 1 2 2 3 = 4 = AC optn 3 optn DOWN 2 optn 4 =', 'VctAVctB11'],
  // Thống kê, phân phối (tr. 131, 158-160)
  ['MENU 6 1 1 = 2 = 3 = AC optn DOWN 2 1 =', '2'], ['MENU 7 1 3 6 = 2 = 3 5 = =', 'p=0.1760326634'], ['MENU 7 4 1 1 = 2 = 3 = = 5 = 0 . 4 = =', '0.2592'],
  // Bảng (tr. 162-164)
  ['MENU 8 x_var sqr add 1 frac 2 = x_var sqr sub 1 frac 2 = neg 1 = 1 = 0 . 5 = =', '1.5'], ['MENU 8 x_var = x_var = 1 = 1 0 0 = 1 = =', 'Lỗiphạmvi']
];

(async () => {
  const browser = await pw.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 815 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../web/casio-580/index.html'));
  await page.waitForFunction(() => window.casioApp);
  const press = (seq) => page.evaluate((keys) => {
    const app = window.casioApp;
    for (const k of keys.split(' ')) app.handleKey({ S: 'SHIFT', A: 'ALPHA', '=': 'EQUALS' }[k] || k);
    return app.displayResult;
  }, seq);
  let bad = 0;
  const run = async (rows) => {
    for (const [seq, want] of rows) {
      await press('AC AC AC');
      const got = await press(seq);
      if (want !== null && got !== want) { bad++; console.log(`SAI  ${seq}\n     được: ${got}\n     cần:  ${want}`); }
    }
  };
  await run(COMP);
  await press('MENU 2');
  await run(COMPLEX);
  for (const [seq, want] of SCREENS) {
    await press('AC AC AC');
    await press(seq);
    const got = await page.evaluate(() => {
      const app = window.casioApp, custom = app.display.viewCustom;
      const box = app.osState === 'NORMAL' ? app.display.exprContainer.parentElement : custom;
      const copy = box.cloneNode(true);
      copy.querySelectorAll('.expr-scroll-arrow').forEach((e) => e.remove());
      return copy.textContent.replace(/[\s\u00a0]+/g, '');
    });
    if (!got.includes(want)) { bad++; console.log(`SAI  ${seq}\n     được: ${got}\n     cần:  ${want}`); }
  }
  if (errors.length) { bad++; console.log('Lỗi JavaScript:', errors); }
  console.log(bad ? `${bad} ca sai` : `Đạt cả ${COMP.length + COMPLEX.length + SCREENS.length} ca bấm phím`);
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
