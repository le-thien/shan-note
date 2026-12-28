/*
 * Màn hình và thao tác của các phương thức fx-580VN X (menu, SETUP, OPTN, Equation, Inequality,
 * Ratio, Table, Statistics, Distribution, Matrix, Vector, Verify, Base-N, CONST, CONV, RESET).
 * Bố cục theo ảnh màn hình trong sách hướng dẫn; tọa độ tính theo chấm LCD 192×63.
 * Phần tính nằm ở casio-modes.js. Mỗi màn hình là một đối tượng {render(), key(phím), ...}.
 */
(function () {
  'use strict';
  const C = window.CasioCore, M = window.CasioModes;
  const LETTER_KEYS = { neg: 'A', deg: 'B', recip: 'C', sin: 'D', cos: 'E', tan: 'F' };
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const ZERO = C.makeReal(0), ONE = C.makeReal(1);

  // ================================================================ Vẽ LCD
  // Ký tự font của máy không có, vẽ bằng chấm.
  const GLYPHS = {
    σ: ['..#######', '.##..##..', '##....##.', '##....##.', '##....##.', '##....##.', '.##..##..', '..####...'], μ: ['.##...##.', '.##...##.', '.##...##.', '.##...##.', '.##...##.', '.##..###.', '.######.#', '.##......', '##.......', '##.......'],
    θ: ['..###..', '.#...#.', '.#...#.', '.#####.', '.#...#.', '.#...#.', '..###..'], λ: ['.##....', '...#...', '...#...', '..##...', '.#..#..', '#....#.', '#....##'],
    Σ: ['########', '##....##', '.##.....', '..##....', '...##...', '..##....', '.##.....', '##....##', '########'], '•': ['.......', '.......', '..###..', '..###..', '..###..', '.......', '.......']
  };
  const glyph = (ch) => {
    const rows = GLYPHS[ch], cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push(`M${x + 1} ${y}h1v1h-1z`); }));
    return `<svg class="lcd-glyph" viewBox="0 0 ${rows[0].length + 2} ${rows.length}" style="height:${(rows.length / 14).toFixed(3)}em;vertical-align:${'μ'.includes(ch) ? '-0.2em' : '0'}"><path d="${cells.join('')}" fill="currentColor"/></svg>`;
  };
  const RE_GLYPH = /[σμθλΣ•]/g;
  const withGlyphs = (html) => html.replace(/\u0177/g, 'y\u0302').replace(/\u0233/g, 'y\u0304').replace(/([xy])̄/g, '<span class="lcd-bar">$1</span>').replace(/([xy])̂/g, '<span class="lcd-hat">$1</span>').replace(RE_GLYPH, glyph);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const u = (n) => `calc(${n}*var(--u))`, v = (n) => `calc(${n}*var(--v))`;
  const at = (x, y, html, cls = '', style = '') => `<div class="lcd-t ${cls}" style="left:${u(x)};top:${v(y)};${style}">${html}</div>`;
  const right = (x, y, html, cls = '') => `<div class="lcd-t ${cls}" style="right:${u(192 - x)};top:${v(y)}">${html}</div>`;
  const box = (x, y, w, h, cls = 'lcd-fill') => `<div class="${cls}" style="left:${u(x)};top:${v(y)};width:${u(w)};height:${v(h)}"></div>`;
  const line = (row, html) => at(0, row * 15.75, html);
  const text = (s) => withGlyphs(esc(s));

  Object.assign(CasioDisplay.prototype, {
    // Vẽ một màn hình phủ cả LCD. status: có hiện thanh trạng thái hay không.
    renderScreen(html, { status = true, up = false, down = false } = {}) {
      this.showView('CUSTOM');
      this.viewCustom.classList.add('lcd-screen');
      this.viewCustom.innerHTML = `<div class="lcd-dots">${html}</div>`;
      this.statusBar.style.display = status ? 'flex' : 'none';
      this.setScrollArrows(up, down);
    },
    // Danh sách menu: tối đa 4 dòng, thanh cuộn bên phải khi có nhiều trang.
    renderMenuList({ head = [], items, cols = 1, small = false, back, page = 0, pages = 1, foot }) {
      const rows = head.map((h) => text(h)), label = (it, i) => `${i < 9 ? i + 1 : LETTERS[i - 9]}:${it.html || text(it.label)}`;
      let html = '';
      if (small) items.forEach((it, i) => { html += at((i % cols) * (192 / cols), 2 + Math.floor(i / cols) * 9.5, label(it, i), 'lcd-s'); });
      else {
        for (let i = 0; i < items.length;) { const n = items[i].wide ? 1 : cols; rows.push(items.slice(i, i + n).map((it, k) => label(it, i + k))); i += n; }
        if (foot) { while (rows.length < 3) rows.push(''); rows.push(text(foot)); }
        rows.forEach((r, i) => { html += Array.isArray(r) ? r.map((c, k) => at((k * 192) / Math.max(2, cols), i * 15.75, c)).join('') : line(i, r); });
      }
      if (back) html += at(141, -2, '◀', 'lcd-s lcd-back');
      if (pages > 1) { const h = Math.max(14, 60 / pages); html += box(188, 1 + (page * (60 - h)) / (pages - 1), 3, h, 'lcd-fill lcd-scroll'); }
      this.renderScreen(html, { status: false });
    },
    // Biểu thức nhập theo dòng (không có phân số đứng, căn đứng).
    lineHtml(s, cursor = -1, over = false) {
      const marked = cursor < 0 ? s : `${s.slice(0, cursor)}\u0001${s.slice(cursor)}`;
      return withGlyphs(esc(marked)
        .replace(/⟦|⟧/g, '').replace(/\(-\)/g, '-').replace(/−/g, '−').replace(/⏨/g, '×<span class="lcd-ten">10</span>')
        .replace(/‹(.)›/g, '$1').replace(/ᵒ/g, '°').replace(/([ʳᵍ])/g, (c) => `<sup>${c === 'ʳ' ? 'r' : 'g'}</sup>`)
        .replace(/[ᴬᴮᶜᴰᴱᶠ]/g, (c) => `<b class="lcd-hex">${LETTERS['ᴬᴮᶜᴰᴱᶠ'.indexOf(c)]}</b>`)
        .replace(/\^\(-1\)/g, '⁻¹').replace(/\^2/g, '²').replace(/\^3/g, '³')
        .replace(/ (nPr|nCr) /g, (_, f) => f[1]).replace(/\b(and|or|xor|xnor)\b/g, '$1')
        .replace(/\b([a-zA-Zαγεℏ])_([a-zA-Z0-9\-+∞μα-ωΑ-Ω]+)/g, '$1<sub>$2</sub>'))
        .replace('\u0001', `<span class="${over ? 'cursor cursor-over' : 'cursor'}"></span>`);
    },
    // Menu chính: lưới 4×2, trang 2 cuộn xuống một hàng như máy thật.
    renderMenu(selected, page) {
      const vi = this.language === 'VI';
      const names = [
        ['Calculate', 'Ptính thường'], ['Complex', 'Số phức'], ['Base-N', 'Hệ đếm cơ số N'], ['Matrix', 'Ma trận'], ['Vector', 'Vectơ'], ['Statistics', 'Thống kê'],
        ['Distribution', 'Phân phối'], ['Table', 'Bảng giá trị'], ['Equation/Func', 'Ptrình/HệPtrình'], ['Inequality', 'Bất Ptrình'], ['Verify', 'Đúng/Sai'], ['Ratio', 'Tỉ lệ thức']
      ];
      const first = page === 2 ? 5 : 1, keyOf = (i) => (i < 10 ? i : LETTERS[i - 10]);
      let html = '';
      for (let k = 0; k < 8; k++) {
        const id = first + k, x = 12 + (k % 4) * 42.5, y = 9 + Math.floor(k / 4) * 18, on = id === selected;
        html += `<div class="lcd-app${on ? ' on' : ''}" style="left:${u(x)};top:${v(y)};width:${u(40.5)};height:${v(17)}" onclick="window.casioApp.selectMode(${id})">
          <span class="lcd-app-icon">${window.CasioScreens.icon(id)}</span><span class="lcd-app-key">${keyOf(id)}</span></div>`;
      }
      html += at(page === 2 ? 143 : 138, 0, page === 2 ? '▲' : '▼', 'lcd-s') + line(3, text(`${keyOf(selected)}:${names[selected - 1][vi ? 1 : 0]}`));
      this.renderScreen(html, { status: false });
    }
  });

  // Biểu tượng tự vẽ theo chấm 30×14.
  const ICONS = {
    1: '<path d="M6 1l5 5M11 1l-5 5M17 3.500h6M20 .5v1.200M20 5.300v1.200M5.500 11h6M8.500 8v6M17 11h6"/>',
    2: '<path d="M1 1h28v12H1zM15 1v12M7.500 4.500v.1M7.500 6.500v4M26 4l-7 6h8"/>',
    3: '<text x="4" y="6.500">2</text><text x="19" y="6.500">8</text><text x="1" y="14">10</text><text x="16" y="14">16</text>',
    4: '<path d="M4 0H1v14h3M26 0h3v14h-3M7 1.500h5v4H7zM18 1.500h5v4h-5zM7 8.500h5v4H7zM18 8.500h5v4h-5z"/>',
    5: '<path d="M8 12V1M5 4l3-3 3 3M8 12h14M19 9l3 3-3 3M8 12L20 2M15.500 2H20v4"/>',
    6: '<path d="M3 0v13h24M7 13V7h4v6M11 13V3h4v10M15 13V6h4v7M19 13V9h4v4"/>',
    7: '<path d="M1 13h28M15 0v13M3 12c7 0 7-10 12-10s5 10 12 10"/>',
    8: '<path d="M3 1h24v12H3zM3 4.500h24M15 1v12M6 7.500h6M18 7.500h6M6 10.500h6M18 10.500h6"/>',
    9: '<text x="4" y="6.500">x</text><text x="18" y="6.500">y</text><text x="4" y="14">=</text><text x="18" y="14">0</text>',
    10: '<text x="4" y="6.500">x</text><text x="18" y="6.500">y</text><text x="4" y="14">&gt;</text><text x="18" y="14">0</text>',
    11: '<path d="M15 0v13M9 13.500h12M5 4L25 1.500M5 4L2 9h6zM25 1.500L22 7h6z"/>',
    12: '<path d="M3 3.500h7v7H3zM20 3.500h7v7h-7zM15 4.500v1.500M15 8.500v1.500"/>'
  };
  window.CasioScreens = { icon: (id) => `<svg viewBox="0 0 30 14.500" fill="none" stroke="currentColor" stroke-width="1.700">${ICONS[id]}</svg>` };

  // ================================================================ Định dạng
  const trimNum = (x, digits) => {
    if (x === 0) return '0';
    const a = Math.abs(x);
    if (a >= 10 ** digits || a < 1e-3) { const [m, e] = x.toExponential(Math.max(0, digits - 4)).split('e'); return `${Number(m)}ᴇ${Number(e)}`; }
    return String(Number(x.toPrecision(digits))).slice(0, digits + 2);
  };
  // Số trong ô của bộ soạn thảo: tối đa 6 chữ số (tr. 164).
  const cellNum = (x, digits = 6) => trimNum(x, digits).replace('-', '−').replace('ᴇ', '<small>ᴇ</small>');

  // ================================================================ Màn hình và menu
  const app = {
    t(vi, en) { return this.display.language === 'VI' ? vi : en; },

    initScreens() {
      this.scr = null;
      this.entry = null;
      this.mats = {};
      this.menus = null;
      this.stats = { type: 0, rows: [] };
      this.eq = null;
      this.tableFx = '';
      this.tableGx = '';
      this.tableRange = [C.makeReal(1), C.makeReal(5), C.makeReal(1)];
      this.distValues = {};
      const self = this;
      const live = {
        line: () => self.isLine(), plain: () => self.state.currentMode === 3 && self.osState !== 'MENU',
        cplx: () => (self.usesComplex() ? (self.cmplxFormat === 'r∠θ' ? '∠' : 'i') : ''),
        eng: () => self.engineerOn, fmt: () => ({ Fix: 'FIX', Sci: 'SCI' }[self.numFormat] || '')
      };
      Object.entries(live).forEach(([k, get]) => Object.defineProperty(this.state, k, { get, enumerable: true }));
    },
    // Các phương thức nhập theo dòng: Base-N, Matrix, Vector, Statistics, Distribution, hoặc khi chọn LineI.
    isLine() { return [3, 4, 5, 6, 7].includes(this.state.currentMode) || /^LineI/.test(this.inOutFormat || ''); },
    usesComplex() {
      const m = this.state.currentMode;
      return m === 2 || (m === 9 && this.eqnComplex !== false && !!this.eq && !this.eq.simul);
    },
    showScreen(scr) {
      this.osState = 'SCREEN';
      this.scr = scr;
      this.state.shift = false;
      this.state.alpha = false;
      this.display.updateIndicators(this.state);
      scr.render();
    },
    // Phím chung cho mọi màn hình riêng rồi mới tới phím của màn hình đó.
    screenKey(key) {
      const s = this.scr;
      if (this.state.shift && ['MENU', 'AC', 'SHIFT'].includes(key)) {
        this.state.shift = false;
        this.display.updateIndicators(this.state);
        if (key === 'MENU') this.openSetup();
        if (key === 'AC') this.powerOff();
        return;
      }
      if (key === 'SHIFT' || key === 'ALPHA') { this.editLine({ buffer: '' }, key); return; }
      if (key === 'MENU') { this.openMenu(); return; }
      if (key === 'optn') { if (s.optn) s.optn(); return; }
      if (key === 'STO' && s.store) { this.state.sto = true; this.display.updateIndicators(this.state); return; }
      s.key(key === 'ON' ? 'AC' : key);
      if (!s.edits || !['SHIFT', 'ALPHA'].includes(key)) {
        this.state.shift = false;
        this.state.alpha = false;
        if (this.osState === 'SCREEN') this.display.updateIndicators(this.state);
      }
    },
    // Trạng thái hiện tại để quay lại sau khi mở menu.
    here() {
      const os = this.osState, scr = this.scr;
      return () => { if (os === 'SCREEN') this.showScreen(scr); else this.exitToNormal(); };
    },

    // def: {pages:[{items:[{label, html, do, sub}], cols, small, head, foot}], base}
    openList(def, back = this.here(), exit = back) {
      let page = 0;
      const items = () => def.pages[page].items;
      this.showScreen({
        list: true,
        render: () => this.display.renderMenuList({ ...def.pages[page], back: def.child, page, pages: def.pages.length }),
        optn: () => exit(),
        key: (key) => {
          if (key === 'AC') { exit(); return; }
          if (key === 'LEFT') { back(); return; }
          if (key === 'DOWN' || key === 'UP') {
            const n = def.pages.length;
            if (def.wrap) page = (page + (key === 'DOWN' ? 1 : n - 1)) % n;
            else page = Math.max(0, Math.min(n - 1, page + (key === 'DOWN' ? 1 : -1)));
            this.scr.render();
            return;
          }
          const i = /^[1-9]$/.test(key) ? Number(key) - 1 : LETTER_KEYS[key] ? 9 + LETTERS.indexOf(LETTER_KEYS[key]) : -1;
          const it = items()[i];
          if (!it) return;
          const self = this.scr;
          if (it.sub) this.openList({ ...it.sub(), child: true }, () => this.showScreen(self), exit);
          else if (it.stay) it.do(self);
          else { exit(); it.do(); }
        }
      });
    },
    ins(label, token = label, html) { return { label, html, do: () => this.insert(token) }; },

    openMenu() {
      this.menuBack = this.here();
      this.osState = 'MENU';
      this.menuSelected = this.state.currentMode || 1;
      if (this.menuSelected > 12) this.menuSelected = 1;
      this.menuPage = this.menuSelected > 8 ? 2 : 1;
      this.display.renderMenu(this.menuSelected, this.menuPage);
    },
    closeMenu() { this.menuBack(); },
    handleMenuKey(key) {
      if (['AC', 'ON', 'MENU'].includes(key)) { this.closeMenu(); return; }
      if (/^[1-9]$/.test(key)) { this.selectMode(Number(key)); return; }
      if (LETTER_KEYS[key]) { this.selectMode(10 + LETTERS.indexOf(LETTER_KEYS[key])); return; }
      if (key === 'EQUALS') { this.selectMode(this.menuSelected); return; }
      const step = { RIGHT: 1, LEFT: -1, DOWN: 4, UP: -4 }[key];
      if (!step) return;
      const next = this.menuSelected + step;
      if (Math.abs(step) === 1) this.menuSelected = next < 1 ? 12 : next > 12 ? 1 : next;
      else if (next >= 1 && next <= 12) this.menuSelected = next;
      if (this.menuSelected > 8) this.menuPage = 2;
      else if (this.menuSelected < 5) this.menuPage = 1;
      this.display.renderMenu(this.menuSelected, this.menuPage);
    },
    selectMode(id) {
      if (id < 1 || id > 13 || Number.isNaN(id)) return; // 13: Bảng tính cũ của Nét, máy thật không có nên không hiện trong menu
      this.calcState = null;
      this.entry = null;
      this.scr = null;
      if (id !== 2) for (const x of Object.values(this.engine.exactVars)) { x.im = 0; x.exi = null; }
      if (id !== this.state.currentMode) { this.history = []; this.historyIndex = -1; }
      this.state.currentMode = id;
      this.state.modeName = ['', 'COMP', 'CMPLX', 'BASE-N', 'MAT', 'VCT', 'STAT', 'DIST', 'TABLE', 'EQN', 'INEQ', 'VERIFY', 'RATIO', 'SHEET'][id];
      this.osState = 'NORMAL';
      this.state.insertMode = false;
      this.clearAll();
      const start = { 3: 'startBaseN', 4: 'startMatrix', 5: 'startVector', 6: 'startStat', 7: 'startDist', 8: 'startTable', 9: 'startEquation', 10: 'startInequality', 12: 'startRatio', 13: 'startSheet' }[id];
      if (start) this[start]();
    },
    // Chữ tên phương thức ở góc phải dưới của màn hình tính trống (Matrix, Vector, Statistics, Verify).
    readyLabel() {
      const two = this.stats && this.stats.type > 1;
      return {
        4: [this.t('Ma trận', 'Matrix')], 5: [this.t('Vectơ', 'Vector')], 11: [this.t('Đúng/Sai', 'Verify')],
        6: [this.t('Thống kê', 'Statistics'), two ? this.t('2-biến', '2-Variable') : this.t('1-biến', '1-Variable')]
      }[this.state.currentMode] || null;
    },

    showReadyLabel() {
      const label = !this.entry && this.readyLabel();
      this.display.resultContainer.innerHTML = label ? `<span class="ready-label">${label.map((l) => `<span>${text(l)}</span>`).join('')}</span>` : '';
      this.display.setMode(label ? 'ready' : 'input');
    },
    // Phím = ở ô nhập f(x)=, g(x)=.
    submitEntry() {
      const { done, prefix } = this.entry, src = this.expression;
      if (!src.trim()) { if (prefix[0] === 'g') done(''); return; }
      try {
        const st = C.parse(src, this.coreOptions({ complex: false }));
        if (st.length !== 1 || st[0].type !== 'expr') throw new C.CasioError('Syntax ERROR', src.length);
      } catch (e) {
        if (!(e instanceof C.CasioError)) throw e;
        const entry = this.entry;
        this.showErrorScreen(e.kind, () => this.askExpression(entry.prefix, src, entry.done), () => {
          this.askExpression(entry.prefix, src, entry.done);
          this.cursorPos = Math.min(e.pos === undefined ? src.length : e.pos, src.length);
          this.exitToNormal();
        });
        return;
      }
      done(src);
    },
    // Kết quả kèm ký hiệu kỹ thuật (Engineer Symbol: On, tr. 13).
    engineerText(x) {
      if (!x) return null;
      const units = { '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'μ', '-3': 'm', 0: '', 3: 'k', 6: 'M', 9: 'G', 12: 'T', 15: 'P', 18: 'E' };
      const e = Math.floor(Math.floor(Math.log10(Math.abs(x)) + 1e-12) / 3) * 3;
      if (units[e] === undefined) return null;
      const m = this.formatCasioNumber(x / 10 ** e);
      return units[e] ? `${m}‹${units[e]}›` : m;
    },

    // ================================================================ SETUP (tr. 11-16)
    openSetup() {
      const t = (vi, en) => this.t(vi, en), back = this.here();
      const opt = (label, apply) => ({ label, do: () => { apply(); this.afterSetup(); } });
      const onOff = (head, set) => () => ({ pages: [{ head: [head], items: [opt(t('Mở', 'On'), () => set(true)), opt(t('Tắt', 'Off'), () => set(false))] }] });
      const one = (...items) => () => ({ pages: [{ items }] });
      const angle = (m) => () => { this.state.angleMode = m; this.engine.setAngleMode(m); };
      const digits = (kind, prompt, max) => ({
        label: kind, stay: true,
        do: (list) => {
          const shown = numFmt().pages[0];
          this.showScreen({
            list: true, render: () => this.display.renderMenuList({ ...shown, foot: prompt, back: true }), optn: back,
            key: (k) => {
              if (k === 'AC') { back(); return; }
              if (k === 'LEFT') { this.showScreen(list); return; }
              if (!/^\d$/.test(k) || (max === 2 && !/[12]/.test(k))) return;
              back();
              this.numFormat = kind; this.numDigits = Number(k);
              this.afterSetup();
            }
          });
        }
      });
      const numFmt = () => ({ pages: [{ items: [
        { ...digits('Fix', t('Chọn stp:chọn 0~9', 'Fix:Select 0~9'), 9), label: t('Chọn số tp(Fix)', 'Fix') },
        { ...digits('Sci', t('Dạng Sci:chọn 0~9', 'Sci:Select 0~9'), 9), label: t('Dạng a×10ⁿ(Sci)', 'Sci') },
        { ...digits('Norm', t('Norm:chọn 1~2', 'Norm:Select 1~2'), 2), label: t('Viết sbt (Norm)', 'Norm') }] }] });
      const io = (m) => () => {
        if (/^Line/.test(this.inOutFormat || '') !== /^Line/.test(m) && this.osState === 'NORMAL') this.clearAll();
        this.inOutFormat = m;
      };
      this.openList({ wrap: true, pages: [
        { items: [
          { label: t('Nhập/Xuất', 'Input/Output'), sub: one(opt(t('Stn vào/ra', 'MathI/MathO'), io('MathI/MathO')), opt(t('Stn vào/Stp ra', 'MathI/DecimalO'), io('MathI/DecimalO')),
            opt(t('Dòng vào/ra', 'LineI/LineO'), io('LineI/LineO')), opt(t('Dòng vào/Stp ra', 'LineI/DecimalO'), io('LineI/DecimalO'))) },
          { label: t('Đơn vị góc', 'Angle Unit'), sub: one(opt(t('Độ', 'Degree'), angle('DEG')), opt('Radian', angle('RAD')), opt(t('Grad', 'Gradian'), angle('GRA'))) },
          { label: t('Định dạng số', 'Number Format'), sub: numFmt },
          { label: t('Ký hiệu kthuật', 'Engineer Symbol'), sub: onOff(t('BẬT ký hiệu kth?', 'Engineer Symbol?'), (on) => { this.engineerOn = on; }) }] },
        { items: [
          { label: t('Kết quả phân số', 'Fraction Result'), sub: one(opt('ab/c', () => { this.fractionFormat = 'ab/c'; }), opt('d/c', () => { this.fractionFormat = 'd/c'; })) },
          { label: t('Số phức', 'Complex'), sub: one(opt('a+bi', () => { this.cmplxFormat = 'a+bi'; }), opt('r∠θ', () => { this.cmplxFormat = 'r∠θ'; })) },
          { label: t('Thống kê', 'Statistics'), sub: onOff(t('BẬT tần số?', 'Frequency?'), (on) => { if (!!this.statFreq !== on) this.stats.rows = []; this.statFreq = on; if (this.state.currentMode === 6 && this.scr && this.scr.reset) this.scr.reset(); }) },
          { label: t('Ptrình/HệPtrình', 'Equation/Func'), sub: onOff(t('BẬT kquả số phức?', 'Complex Roots?'), (on) => { this.eqnComplex = on; }) }] },
        { items: [
          { label: t('Bảng giá trị', 'Table'), sub: one(opt('f(x)', () => this.setTableMode(1)), opt('f(x),g(x)', () => this.setTableMode(2))) },
          { label: t('Số tphân thoàn', 'Recurring Dec'), sub: onOff(t('BẬT số tp thoàn?', 'Recurring Dec?'), (on) => { this.recurringOff = !on; }) },
          { label: t('Dấu thập phân', 'Decimal Mark'), sub: one(opt(t('Chấm', 'Dot'), () => { this.display.decimalMark = '.'; }), opt(t('Phẩy', 'Comma'), () => { this.display.decimalMark = ','; })) },
          { label: t('Dấu cách 3 chsố', 'Digit Separator'), sub: onOff(t('BẬT dcách 3 chsố?', 'Digit Separator?'), (on) => { this.display.digitSeparator = on; }) }] },
        { items: [
          { label: t('Ngôn ngữ', 'Language'), sub: one(opt('English', () => { this.display.language = 'EN'; }), opt('Tiếng Việt', () => { this.display.language = 'VI'; })) },
          { label: t('Sáng/tối Mhình', 'Contrast'), stay: true, do: (list) => this.showScreen(this.contrastScreen(list, back)) }] }
      ] }, back);
    },
    contrastScreen(list, exit) {
      return {
        render: () => this.display.renderScreen(line(0, text(this.t('Sáng/tối Mhình', 'Contrast'))) + line(2, this.t('Sáng', 'Light')) + right(192, 31.5, this.t('Tối', 'Dark')) + at(11, 47.25, '[◀]') + right(181, 47.25, '[▶]'), { status: false }),
        key: (key) => {
          if (key === 'AC') { exit(); return; }
          if (key === 'UP' || key === 'DOWN') { this.showScreen(list); return; }
          const d = { LEFT: -1, RIGHT: 1 }[key];
          if (d) { this.contrastLevel = Math.max(1, Math.min(9, (this.contrastLevel || 5) + d)); this.applyContrast(); }
        }
      };
    },
    // Cài đặt mới áp dụng ngay cho kết quả đang hiển thị.
    afterSetup() {
      this.refreshResult();
      this.display.updateIndicators(this.state);
      if (this.osState === 'SCREEN') this.scr.render();
      else if (this.osState === 'NORMAL') this.exitToNormal();
    },
    setTableMode(n) {
      if ((this.tableMode || 2) !== n) { this.tableGx = ''; if (this.state.currentMode === 8) { this.tableMode = n; this.startTable(); } }
      this.tableMode = n;
    },

    // ================================================================ OPTN (tr. 10)
    commonOptn() {
      const t = (vi, en) => this.t(vi, en), ins = (...a) => this.ins(...a);
      return [
        { label: t('Hàm Hyperbolic', 'Hyperbolic Func'), sub: () => ({ pages: [{ cols: 2, items: ['sinh', 'cosh', 'tanh', 'sinh⁻¹', 'cosh⁻¹', 'tanh⁻¹'].map((f) => ins(f, `${f}(`)) }] }) },
        { label: t('Đơn vị góc', 'Angle Unit'), sub: () => ({ pages: [{ items: [ins('°', 'ᵒ'), ins('r', 'ʳ', '<sup>r</sup>'), ins('g', 'ᵍ', '<sup>g</sup>')] }] }) },
        { label: t('Ký hiệu kthuật', 'Engineer Symbol'), sub: () => ({ pages: [{ cols: 3, items: ['m', 'μ', 'n', 'p', 'f', 'k', 'M', 'G', 'T', 'P', 'E'].map((s) => ins(s, `‹${s}›`)) }] }) }
      ];
    },
    openOptionMenu() {
      const t = (vi, en) => this.t(vi, en), ins = (...a) => this.ins(...a), mode = this.state.currentMode;
      const common = { items: this.commonOptn() };
      const pages = {
        2: () => [
          { items: [ins(t('Acgumen', 'Argument'), 'Arg('), ins(t('Sốphức liên hợp', 'Conjugate'), 'Conjg('), ins(t('Phần thực', 'Real Part'), 'ReP('), ins(t('Phần ảo', 'Imaginary Part'), 'ImP(')] },
          { items: [ins('▶r∠θ'), ins('▶a+bi')] }, common],
        4: () => [
          { cols: 2, items: this.arrayOptnItems() },
          { items: [ins('MatAns'), ins(t('Định thức', 'Determinant'), 'Det('), ins(t('Mtrận chuyển vị', 'Transposition'), 'Trn('), ins(t('Ma trận đơn vị', 'Identity'), 'Identity(')] }, common],
        5: () => [
          { cols: 2, items: this.arrayOptnItems() },
          { items: [ins('VctAns'), ins(t('Tích vô hướng', 'Dot Product'), '•'), ins(t('Góc giữa 2vectơ', 'Angle'), 'Angle('), ins(t('Vectơ đơn vị', 'Unit Vector'), 'UnitV(')] }, common],
        6: () => this.statOptnPages(common),
        11: () => [{ cols: 2, items: ['=', '≠', '>', '<', '≥', '≤'].map((r) => ins(r)) }, common]
      }[mode];
      this.openList({ pages: pages ? pages() : [common] });
    },

    // ================================================================ Lỗi, thông báo
    errorText(kind) {
      return this.t({
        'Syntax ERROR': 'Lỗi cú pháp', 'Variable ERROR': 'Lỗi biến', 'Math ERROR': 'Lỗi phép tính', 'Argument ERROR': 'Lỗi đối số', 'Time Out': 'Hết thời gian',
        'Dimension ERROR': 'Lỗi kích thước', 'Range ERROR': 'Lỗi phạm vi', 'Insufficient MEM': 'Không đủ bộ nhớ', 'Cannot Solve': 'Không giải được'
      }[kind] || kind, kind);
    },
    errorHtml(kind, goTo = false) {
      return at(0, 8, text(this.errorText(kind))) + at(0, 33, `[AC]&nbsp; :${this.t('Hủy', 'Cancel')}`) + (goTo ? at(0, 47, `[◀][▶]:${this.t('Đi đến', 'Goto')}`) : '');
    },
    // goTo: xử lý ◀ ▶; bỏ trống khi máy chỉ có [AC].
    showErrorScreen(kind, cancel, goTo) {
      this.showScreen({
        error: kind,
        render: () => this.display.renderScreen(this.errorHtml(kind, !!goTo)),
        key: (key) => { if (key === 'AC') cancel(); else if (goTo && (key === 'LEFT' || key === 'RIGHT')) goTo(); }
      });
    },
    confirm(lines, yes, no) {
      this.showScreen({
        render: () => this.display.renderScreen(lines.map((l, i) => line(i, text(l))).join('') + line(2, `[=]&nbsp;&nbsp; :${this.t('Có', 'Yes')}`) + line(3, `[AC]&nbsp; :${this.t('Hủy', 'Cancel')}`), { status: false }),
        key: (key) => { if (key === 'EQUALS') yes(); else if (key === 'AC') no(); }
      });
    },
    // Màn hình hỏi một chữ số: "Đa thức bậc? Chọn 2~4".
    askDigit(lines, lo, hi, done, cancel) {
      this.showScreen({
        render: () => this.display.renderScreen(lines.map((l, i) => line(i, text(l))).join('') + line(3, `${this.t('Chọn', 'Select')} ${lo}~${hi}`) + at(141, -2, '◀', 'lcd-s lcd-back'), { status: false }),
        key: (key) => { if (/^\d$/.test(key) && key >= lo && key <= hi) done(Number(key)); else if (key === 'AC' || key === 'LEFT') cancel(); }
      });
    },

    // ================================================================ Ô nhập một dòng
    // h: {buffer, pos}. Trả về true nếu phím đã dùng.
    lineEdit(h, key) {
      if (key === 'SHIFT' || key === 'ALPHA') return this.editLine(h, key);
      const s = h.buffer;
      if (key === 'LEFT') { if (!s) return false; h.pos -= C.tokenLenBefore(s, h.pos); return true; }
      if (key === 'RIGHT') { if (!s) return false; h.pos += C.tokenLenAfter(s, h.pos); return true; }
      if (key === 'DEL') {
        if (!s) return false;
        const n = C.tokenLenBefore(s, h.pos) || 0;
        if (n) { h.buffer = s.slice(0, h.pos - n) + s.slice(h.pos); h.pos -= n; }
        return true;
      }
      const token = this.linearToken(key);
      if (!token) return false;
      h.buffer = s.slice(0, h.pos) + token + s.slice(h.pos);
      h.pos += token.length;
      return true;
    },
    evalLine(src) {
      const opts = this.coreOptions({ complex: false }), st = C.parse(src, opts);
      if (st.length !== 1 || st[0].type !== 'expr') throw new C.CasioError('Syntax ERROR', 0);
      const out = C.evalStatement(st[0], opts);
      if (out.value.im) throw new C.CasioError('Math ERROR', 0);
      return { ...out.value, dms: false };
    },
    // Chạy fn; nếu máy báo lỗi thì hiện màn hình lỗi rồi quay lại màn hình cũ.
    guard(fn, onCancel) {
      const back = this.scr;
      try { fn(); return true; } catch (e) {
        if (!(e instanceof C.CasioError)) throw e;
        const again = () => this.showScreen(back);
        this.showErrorScreen(e.kind, () => { if (onCancel) onCancel(); again(); }, again);
        return false;
      }
    },
    big(x) { return this.display.formatResultHtml(this.formatCasioNumber(x)); },
    // Dòng dưới cùng: chữ đang gõ (bên trái) hoặc giá trị của ô (bên phải).
    bottom(h, valueHtml) {
      return h.buffer ? at(0, 47.5, this.display.lineHtml(h.buffer, h.pos)) : right(190, 47.5, valueHtml || '');
    },

    // Bộ soạn thảo dạng ô dùng chung cho hệ số, ma trận, thống kê, phân phối.
    // spec: rows(), cols(), get(r,c), set(r,c,value), draw(r,c), done(), ac(), clearCell(r,c), next(r,c), optn()
    editor(spec) {
      const h = { buffer: '', pos: 0 }, scr = { edits: true, r: 0, c: 0, h };
      const move = (r, c) => { scr.r = Math.max(0, Math.min(spec.rows() - 1, r)); scr.c = Math.max(0, Math.min(spec.cols(scr.r) - 1, c)); };
      scr.render = () => {
        move(scr.r, scr.c);
        const val = spec.get(scr.r, scr.c);
        this.display.renderScreen(spec.draw(scr.r, scr.c) + this.bottom(h, val ? this.big(val.re) : ''), spec.arrows ? spec.arrows(scr.r, scr.c) : {});
      };
      scr.optn = spec.optn;
      scr.move = move;
      scr.key = (key) => {
        if (key === 'EQUALS') {
          if (!h.buffer) { const n = spec.enter && spec.enter(scr); if (!n) this.guard(() => spec.done()); return; }
          this.guard(() => {
            const value = this.evalLine(h.buffer);
            const at0 = [scr.r, scr.c];
            spec.set(scr.r, scr.c, value);
            h.buffer = ''; h.pos = 0;
            const [r, c] = spec.next ? spec.next(...at0) : this.nextCell(spec, ...at0);
            move(r, c);
            scr.render();
          });
          return;
        }
        if (key === 'AC') {
          if (h.buffer) { h.buffer = ''; h.pos = 0; scr.render(); } else spec.ac(scr);
          return;
        }
        if (spec.keys && !h.buffer && spec.keys(key, scr)) return;
        if (this.lineEdit(h, key)) { scr.render(); return; }
        if (key === 'DEL') { if (spec.clearCell) { spec.clearCell(scr.r, scr.c); scr.render(); } return; }
        const [dr, dc] = { UP: [-1, 0], DOWN: [1, 0], LEFT: [0, -1], RIGHT: [0, 1] }[key] || [0, 0];
        if (h.buffer || (!dr && !dc)) return;
        if (spec.flow) { // hệ số đa thức: các ô nối tiếp nhau
          const n = scr.r * spec.flow + scr.c + dr * spec.flow + dc, last = spec.count - 1;
          if (n >= 0 && n <= last) move(Math.floor(n / spec.flow), n % spec.flow);
        } else move(scr.r + dr, scr.c + dc);
        scr.render();
      };
      return scr;
    },
    nextCell(spec, r, c) {
      if (c < spec.cols(r) - 1) return [r, c + 1];
      return r < spec.rows() - 1 ? [r + 1, 0] : [r, c];
    },

    // ================================================================ Equation/Func (tr. 164-171)
    startEquation() {
      const t = (vi, en) => this.t(vi, en), begin = () => this.startEquation();
      this.eq = null;
      this.openList({ pages: [{ items: [
        { label: t('Hệ phương trình', 'Simul Equation'), stay: true, do: () => this.askDigit([t('Hệ phương trình', 'Simul Equation'), t('Số lượng ẩn số?', 'Number of Unknowns?')], 2, 4, (n) => this.newEquation(true, n), begin) },
        { label: t('Phương trình', 'Polynomial'), stay: true, do: () => this.askDigit([t('Phương trình', 'Polynomial'), t('đa thức bậc?', 'Degree?')], 2, 4, (n) => this.newEquation(false, n), begin) }] }] },
      begin, begin);
    },
    newEquation(simul, n) {
      this.eq = { simul, n };
      this.eq.cells = Array.from({ length: simul ? n : 1 }, () => new Array(n + 1).fill(ZERO));
      this.showScreen(simul ? this.simulEditor() : this.polyEditor(this.eq, { done: () => this.solveEquation(), optn: () => this.equationOptn() }));
    },
    equationOptn() {
      const t = (vi, en) => this.t(vi, en), back = this.here();
      const ask = (simul, lines) => () => this.askDigit(lines, 2, 4, (n) => this.newEquation(simul, n), back);
      this.openList({ pages: [{ items: [
        { label: t('Hệ phương trình', 'Simul Equation'), stay: true, do: ask(true, [t('Hệ phương trình', 'Simul Equation'), t('Số lượng ẩn số?', 'Number of Unknowns?')]) },
        { label: t('Phương trình', 'Polynomial'), stay: true, do: ask(false, [t('Phương trình', 'Polynomial'), t('đa thức bậc?', 'Degree?')]) }] }] }, back);
    },
    // Ô hệ số: dấu tách riêng khỏi trị số ("1x²−  2x"), ô chọn đảo màu.
    coefCell(x, y, w, value, tail, selected, first) {
      const neg = value.re < 0, sign = neg ? '−' : first ? '' : '+';
      return `<div class="lcd-cell${selected ? ' on' : ''}" style="left:${u(x)};top:${v(y)};width:${u(w)};height:${v(6.6)}"><span>${sign}</span><span>${cellNum(Math.abs(value.re))}</span></div>` + at(x + w + 0.5, y, tail, 'lcd-s');
    },
    polyEditor(eq, spec) {
      const vars = ['', 'x', 'x²', 'x³', 'x⁴'];
      return this.editor({
        flow: 3, count: eq.n + 1,
        rows: () => Math.ceil((eq.n + 1) / 3), cols: (r) => Math.min(3, eq.n + 1 - r * 3),
        get: (r, c) => eq.cells[0][r * 3 + c],
        set: (r, c, value) => { eq.cells[0][r * 3 + c] = value; },
        draw: (r, c) => {
          let html = at(0, 8.5, this.polyText(eq.n) + (eq.rel ? `${eq.rel}0` : ''), 'lcd-s');
          for (let i = 0; i <= eq.n; i++) {
            const last = i === eq.n;
            html += this.coefCell(8 + (i % 3) * 57, 17 + Math.floor(i / 3) * 8, 42, eq.cells[0][i], vars[eq.n - i] + (last && eq.rel ? ` ${eq.rel} 0` : ''), i === r * 3 + c, i === 0);
          }
          return html;
        },
        done: spec.done, optn: spec.optn,
        ac: (scr) => { eq.cells[0].fill(ZERO); scr.r = scr.c = 0; scr.render(); }
      });
    },
    polyText(n) { return ['', '', 'ax²+bx+c', 'ax³+bx²+cx+d', 'ax⁴+bx³+cx²+dx+e'][n]; },
    simulEditor() {
      const eq = this.eq, n = eq.n, names = ['x', 'y', 'z', 't'];
      return this.editor({
        rows: () => n, cols: () => n + 1,
        get: (r, c) => eq.cells[r][c], set: (r, c, value) => { eq.cells[r][c] = { ...value, ex: value.ex && value.ex.rational() ? value.ex : null }; },
        draw: (r, c) => {
          const from = Math.max(0, c - 2); // cuộn ngang khi có hơn 3 cột
          const size = n === 2 ? 40 : 40;
          let html = from ? '' : `<div class="lcd-brace" style="left:${u(1)};top:${v(9)};width:${u(6)};height:${v(n * 9)}"></div>`;
          for (let i = 0; i < n; i++) for (let k = from; k < Math.min(from + 3, n + 1); k++) {
            const tail = k === n ? '' : k === n - 1 ? `${names[k]}=` : names[k];
            const x = 10 + (k - from) * 58, y = 9 + i * 9;
            if (k === n) html += `<div class="lcd-cell${i === r && k === c ? ' on' : ''}" style="left:${u(x)};top:${v(y)};width:${u(size)};height:${v(6.6)}"><span>${eq.cells[i][k].re < 0 ? '−' : ''}</span><span>${cellNum(Math.abs(eq.cells[i][k].re))}</span></div>`;
            else html += this.coefCell(x, y, size, eq.cells[i][k], tail, i === r && k === c, k === 0);
          }
          return html;
        },
        done: () => this.solveEquation(), optn: () => this.equationOptn(),
        ac: (scr) => { eq.cells.forEach((row) => row.fill(ZERO)); scr.r = scr.c = 0; scr.render(); }
      });
    },
    solveEquation() {
      const eq = this.eq, editor = this.scr, t = (vi, en) => this.t(vi, en);
      if (eq.simul) {
        const res = M.solveLinear(eq.cells);
        if (res.kind !== 'unique') { this.resultPages([{ message: res.kind === 'none' ? t('Vô nghiệm', 'No Solution') : t('Vô số nghiệm', 'Infinite Solution') }], editor); return; }
        this.resultPages(res.x.map((value, i) => ({ head: ['xyzt'[i]], value })), editor);
        return;
      }
      const c = eq.cells[0], poly = this.polyText(eq.n), short = eq.n === 4 ? 'ax⁴+bx³+···+e' : poly;
      let roots = M.distinctRoots(c).map((r) => r.v);
      if (this.eqnComplex === false) roots = roots.filter((r) => !r.im);
      const pages = roots.length ? roots.map((value, i) => ({ head: [`${short}=0`, roots.length > 1 ? `x${'₁₂₃₄'[i]}` : 'x'], value })) : [{ message: t('Không ngh thực', 'No Real Roots') }];
      const ext = M.extrema(c);
      for (const e of ext) {
        const name = eq.n === 2 ? [e.type === 'min' ? t(`GTNN y=${poly}`, `Min of y=${poly}`) : t(`GTLN y=${poly}`, `Max of y=${poly}`)]
          : [e.type === 'min' ? t('Cực tiểu của', 'Local Min of') : t('Cực đại của', 'Local Max of'), `y=${poly}`];
        pages.push({ head: [...name, 'x'], value: e.x }, { head: [...name, 'y'], value: e.y });
      }
      if (eq.n === 3 && !ext.length) pages.push({ message: t('Không có CĐ/CT', 'No Local Max/Min') });
      this.resultPages(pages, editor);
    },
    // Các trang kết quả: = hoặc ▼ sang trang sau, ▲ quay lại, AC về bộ soạn thảo.
    resultPages(pages, editor) {
      let i = 0, form = 0;
      const forms = () => this.valueForms(pages[i].value);
      const scr = {
        render: () => {
          const p = pages[i];
          let html = '';
          if (p.message) html = right(190, 47.5, text(p.message));
          else {
            p.head.forEach((h, k) => { html += at(0, 8.5 + k * 11.5, text(h) + (k === p.head.length - 1 ? '=' : '')); });
            const f = forms();
            html += `<div class="lcd-value">${this.display.formatResultHtml(f[form % f.length])}</div>`;
          }
          this.display.renderScreen(html, { up: i > 0, down: i < pages.length - 1 });
        },
        key: (key) => {
          if (key === 'AC' || (key === 'EQUALS' && i === pages.length - 1)) { this.showScreen(editor); return; }
          if (key === 'EQUALS' || key === 'DOWN') { if (i < pages.length - 1) { i++; form = 0; } } else if (key === 'UP') { if (i) { i--; form = 0; } } else if (key === 'SD') form++;
          else return;
          scr.render();
        },
        optn: editor.optn,
        store: (name) => { const p = pages[i]; if (p.value) { this.engine.setVariable(name, { ...p.value }); this.syncMemoryIndicator(); } }
      };
      this.showScreen(scr);
    },
    valueForms(value) {
      const opts = this.coreOptions({ complex: true }), f = C.format(value, opts);
      const list = f.exact ? [f.exact, f.decimal] : [f.decimal];
      return /DecimalO$/.test(this.inOutFormat || '') ? list.reverse() : list.filter((s, i) => list.indexOf(s) === i);
    },

    // ================================================================ Inequality (tr. 171-175)
    startInequality() {
      const t = (vi, en) => this.t(vi, en), begin = () => this.startInequality();
      this.askDigit([t('Bất Ptrình', 'Polynomial'), t('đa thức bậc?', 'Degree?')], 2, 4, (n) => this.inequalityType(n, begin), () => {});
    },
    inequalityType(n, back) {
      this.openList({ child: true, pages: [{ items: ['>', '<', '≥', '≤'].map((rel) => ({ label: `${this.polyText(n)}${rel}0`, stay: true, do: () => {
        const q = { n, rel, cells: [new Array(n + 1).fill(ZERO)] };
        this.showScreen(this.polyEditor(q, { done: () => this.solveInequality(q), optn: () => this.typeOptn(this.t('Phương trình', 'Polynomial'), () => this.startInequality()) }));
      } })) }] }, back, back);
    },
    typeOptn(label, go) { this.openList({ pages: [{ items: [{ label, stay: true, do: go }] }] }); },
    solveInequality(q) {
      const editor = this.scr, res = M.inequality(q.cells[0], q.rel);
      if (res.kind !== 'set') {
        this.resultPages([{ message: res.kind === 'none' ? this.t('Vô nghiệm', 'No Solution') : this.t('Tất cả số thực', 'All Real Numbers') }], editor);
        return;
      }
      let form = 0, shift = 0;
      // Máy ghi "x≠a" khi chỉ loại một điểm.
      const hole = res.strict && res.parts.length === 2 && !res.parts[0].lo && !res.parts[1].hi && res.parts[0].hi === res.parts[1].lo;
      const write = (name) => (hole ? `x≠${name(res.parts[0].hi, 0)}` : M.inequalityText(res, name));
      const scr = {
        render: () => {
          const html = write((x, i) => { const f = this.valueForms(x); return `\u0002${this.display.formatResultHtml(f[form % f.length])}\u0003`; })
            .split(/\u0002|\u0003/).map((s, i) => (i % 2 ? s : esc(s))).join('');
          this.display.renderScreen(at(0, 8.5, esc(write((x, i) => 'abcd'[i]))) + `<div class="lcd-value lcd-wide"><div class="lcd-roll">${html}</div></div>`);
          const roll = this.display.viewCustom.querySelector('.lcd-roll'), over = roll.scrollWidth - roll.clientWidth;
          shift = Math.max(0, Math.min(shift, over));
          roll.scrollLeft = shift;
          roll.parentNode.classList.toggle('more-right', over > 1 && shift < over - 1);
          roll.parentNode.classList.toggle('more-left', shift > 1);
        },
        key: (key) => {
          if (key === 'AC' || key === 'EQUALS') { this.showScreen(editor); return; }
          if (key === 'SD') { form++; shift = 0; } else if (key === 'RIGHT') shift += this.display.viewCustom.clientWidth / 6;
          else if (key === 'LEFT') shift -= this.display.viewCustom.clientWidth / 6;
          else return;
          scr.render();
        },
        optn: editor.optn
      };
      this.showScreen(scr);
    },

    // ================================================================ Ratio (tr. 178-179)
    startRatio() {
      const begin = () => this.startRatio();
      this.openList({ pages: [{ items: ['A:B=X:D', 'A:B=C:X'].map((label, i) => ({ label, stay: true, do: () => this.showScreen(this.ratioEditor(i + 1)) })) }] }, begin, begin);
    },
    ratioEditor(type) {
      const cells = [ZERO, ZERO, ZERO], editor = this.editor({
        rows: () => 1, cols: () => 3, get: (r, c) => cells[c], set: (r, c, x) => { cells[c] = x; },
        draw: (r, c) => {
          const cell = (i, x) => `<div class="lcd-cell lcd-under${i === c ? ' on' : ''}" style="left:${u(x)};top:${v(18)};width:${u(33)};height:${v(7)}"><span></span><span>${cellNum(cells[i].re)}</span></div>`;
          const sep = (x, s) => at(x, 18, s, 'lcd-s');
          return cell(0, 6) + sep(41, ':') + cell(1, 46) + sep(83, '=') + (type === 1 ? sep(107, 'X:') + cell(2, 122) : cell(2, 96) + sep(131, ':X'));
        },
        done: () => {
          const x = M.ratio(type, cells);
          this.engine.setVariable('Ans', x);
          this.resultPages([{ head: ['X'], value: x }], editor);
        },
        optn: () => this.typeOptn(this.t('Chọn kiểu tính', 'Select Type'), () => this.startRatio()),
        ac: (scr) => { cells.fill(ONE); scr.r = scr.c = 0; scr.render(); } // tr. 179: AC đưa mọi hệ số về 1
      });
      return editor;
    },

    // ================================================================ Table (tr. 161-163)
    // Ô nhập f(x)=, g(x)= dùng chính bộ nhập biểu thức của màn hình tính thường.
    askExpression(prefix, value, done) {
      this.osState = 'NORMAL';
      this.scr = null;
      this.clearAll();
      this.entry = { prefix, done };
      this.expression = value;
      this.cursorPos = value.length;
      this.exitToNormal();
      this.display.setMode('input');
    },
    startTable() {
      this.askExpression('f(x)=', this.tableFx, (fx) => {
        this.tableFx = fx;
        if (this.tableMode === 1) this.tableParams();
        else this.askExpression('g(x)=', this.tableGx, (gx) => { this.tableGx = gx; this.tableParams(); });
      });
    },
    // Danh sách tham số "Start: 1" với dòng chọn đảo màu; dùng cho Table và Distribution.
    paramList({ title, names, values, done, ac, optn }) {
      const wide = Math.max(...names.map((n) => [...n].length));
      const spec = {
        rows: () => names.length, cols: () => 1, get: (r) => values[r], set: (r, c, x) => { values[r] = x; }, done, ac, optn,
        next: (r) => [Math.min(r + 1, names.length - 1), 0]
      };
      const scr = this.editor({ ...spec, draw: () => '' });
      scr.render = () => {
        const from = Math.max(0, scr.r - 2);
        let html = at(0, 8, text(title));
        for (let k = 0; k < Math.min(3, names.length); k++) {
          const i = from + k, y = 21.5 + k * 13.8, typing = i === scr.r && scr.h.buffer;
          const val = typing ? this.display.lineHtml(scr.h.buffer, scr.h.pos) : this.big(values[i].re);
          html += `<div class="lcd-row${i === scr.r && !typing ? ' on' : ''}" style="top:${v(y)};height:${v(13.6)}"><span style="left:${u(11)}">${text(names[i])}</span><span style="left:${u(11 * (wide + 1))}">:${val}</span></div>`;
        }
        this.display.renderScreen(html, { up: from > 0, down: from + 3 < names.length });
      };
      return scr;
    },
    tableParams() {
      this.entry = null;
      const t = (vi, en) => this.t(vi, en);
      this.showScreen(this.paramList({
        title: t('Phạm vi bảng', 'Table Range'), names: [t('Bđầu', 'Start'), t('Kthúc', 'End'), t('Bước', 'Step')], values: this.tableRange,
        done: () => this.showTable(), ac: () => this.startTable()
      }));
    },
    showTable() {
      const fns = [this.tableFx, ...(this.tableMode === 1 || !this.tableGx ? [] : [this.tableGx])], two = this.tableMode !== 1;
      const opts = this.coreOptions({ complex: false });
      const calc = (x) => ({ x, y: fns.map((f) => M.valueAt(f, x, opts)) });
      const rows = M.tableXs(...this.tableRange, two ? 30 : 45).map(calc);
      const names = ['x', 'f(x)', ...(fns.length > 1 ? ['g(x)'] : [])], h = { buffer: '', pos: 0 };
      const scr = { r: 0, c: 0, edits: true };
      const put = (x) => { rows[scr.r] = calc(x); };
      scr.render = () => {
        const row = rows[scr.r], val = scr.c ? row.y[scr.c - 1] : row.x;
        this.display.renderScreen(this.grid(names, rows.length, scr.r, scr.c, (r, c) => { const x = c ? rows[r].y[c - 1] : rows[r].x; return x ? cellNum(x.re, 4) : 'ERROR'; })
          + this.bottom(h, val ? this.big(val.re) : 'ERROR'));
      };
      scr.key = (key) => {
        if (key === 'AC') { if (h.buffer) { h.buffer = ''; h.pos = 0; scr.render(); } else this.startTable(); return; }
        if (key === 'EQUALS') {
          if (h.buffer && !this.guard(() => { put(this.evalLine(h.buffer)); h.buffer = ''; h.pos = 0; })) return;
          if (scr.r < rows.length - 1) scr.r++;
          scr.render();
          return;
        }
        // Ở cột x, + và − điền giá trị dòng dưới bằng dòng này cộng/trừ bước (tr. 163).
        if (!h.buffer && !scr.c && !this.state.shift && !this.state.alpha && (key === 'add' || key === 'sub')) {
          if (scr.r < rows.length - 1) {
            const d = this.tableRange[2], x = C.ops.add(rows[scr.r].x, key === 'add' ? d : C.ops.neg(d));
            scr.r++; put(x); scr.render();
          }
          return;
        }
        if (!scr.c && this.lineEdit(h, key)) { scr.render(); return; }
        if (h.buffer) return;
        if (key === 'UP') scr.r = Math.max(0, scr.r - 1);
        else if (key === 'DOWN') scr.r = Math.min(rows.length - 1, scr.r + 1);
        else if (key === 'LEFT') scr.c = Math.max(0, scr.c - 1);
        else if (key === 'RIGHT') scr.c = Math.min(names.length - 1, scr.c + 1);
        else return;
        scr.render();
      };
      this.showScreen(scr);
    },
    // Lưới có số dòng bên trái, 4 dòng hiển thị, ô chọn đảo màu.
    grid(names, count, r, c, cell, width = 37) {
      const from = Math.max(0, Math.min(r - 3 < 0 ? 0 : r - 3, count - 1)), x0 = 12;
      let html = '';
      names.forEach((n, k) => {
        html += `<div class="lcd-t lcd-s" style="left:${u(x0 + k * width)};top:${v(8)};width:${u(width)};text-align:center">${withGlyphs(n)}</div>`;
        html += box(x0 + (k + 1) * width, 9, 0.9, 38);
      });
      html += box(x0, 9, 0.9, 38);
      for (let i = 0; i < 4; i++) {
        const y = 16.5 + i * 7.6;
        html += right(x0 - 1, y, String(from + i + 1), 'lcd-s');
        names.forEach((_, k) => {
          const on = from + i === r && k === c, s = from + i < count ? cell(from + i, k) : '';
          if (s || on) html += `<div class="lcd-cell${on ? ' on' : ''}" style="left:${u(x0 + k * width + 1.6)};top:${v(y)};width:${u(width - 2.4)};height:${v(6.9)}"><span></span><span>${s}</span></div>`;
        });
      }
      return html;
    },

    // ================================================================ Statistics (tr. 117-154)
    startStat() { this.stats.rows = []; this.stats.type = 0; this.statType(true); },
    statType(first) {
      const back = first ? () => this.statType(true) : this.here();
      const pick = (label, type) => ({ label, stay: true, do: () => {
        const go = () => { this.stats.type = type; this.showScreen(this.statEditor()); };
        const wasTwo = this.stats.type > 1, clears = this.stats.rows.length && wasTwo !== type > 1;
        if (!clears) { go(); return; }
        const list = this.scr;
        this.confirm([this.t('Xóa bộ nhớ?', 'Clear Memory?')], () => { this.stats.rows = []; go(); }, () => this.showScreen(list));
      } });
      this.openList({ child: !first, pages: [
        { items: [pick(this.t('Tính tkê 1-biến', '1-Variable'), 1), pick('y=a+bx', 2), pick('y=a+bx+cx²', 3), pick('y=a+b·ln(x)', 4)] },
        { items: [pick('y=a·e^(bx)', 5), pick('y=a·b^x', 6), pick('y=a·x^b', 7), pick('y=a+b/x', 8)] }] }, back, back);
    },
    statEditor() {
      const st = this.stats, two = st.type > 1, fields = ['x', ...(two ? ['y'] : []), ...(this.statFreq ? ['f'] : [])];
      const max = [160, 80, 53][fields.length - 1], blank = () => ({ x: ZERO, y: ZERO, f: ONE });
      const ed = this.editor({
        rows: () => Math.min(max, st.rows.length + 1), cols: () => fields.length,
        get: (r, c) => st.rows[r] && st.rows[r][fields[c]],
        set: (r, c, x) => { if (!st.rows[r]) st.rows[r] = blank(); st.rows[r][fields[c]] = { ...x, ex: null }; },
        next: (r, c) => [Math.min(max - 1, r + 1), c],
        clearCell: (r) => { if (st.rows[r]) st.rows.splice(r, 1); },
        draw: (r, c) => this.grid(fields.map((f) => (f === 'f' ? this.t('n', 'Freq') : f)), st.rows.length, r, c, (i, k) => cellNum(st.rows[i][fields[k]].re)),
        done: () => { ed.move(ed.r + 1, ed.c); ed.render(); },
        ac: () => { this.osState = 'NORMAL'; this.scr = null; this.clearAll(); },
        optn: () => this.statEditorOptn(ed)
      });
      ed.reset = () => this.showScreen(this.statEditor());
      return ed;
    },
    statRows() { return this.stats.rows.map((r) => ({ x: r.x.re, y: r.y.re, f: this.statFreq ? r.f.re : 1 })); },
    statEditorOptn(ed) {
      const t = (vi, en) => this.t(vi, en), two = this.stats.type > 1, back = this.here();
      const toCalc = { label: t('Tính toán tkê', 'Statistics Calc'), stay: true, do: () => { this.osState = 'NORMAL'; this.scr = null; this.clearAll(); } };
      const items = [
        { label: t('Chọn kiểu tính', 'Select Type'), stay: true, do: () => { back(); this.statType(); } },
        { label: t('Chỉnh sửa', 'Editor'), sub: () => ({ pages: [{ items: [
          { label: t('Chèn dòng', 'Insert Row'), do: () => { if (ed.r < this.stats.rows.length) this.stats.rows.splice(ed.r, 0, { x: ZERO, y: ZERO, f: ONE }); ed.render(); } },
          { label: t('Xóa tất cả', 'Delete All'), do: () => { this.stats.rows = []; ed.r = ed.c = 0; ed.render(); } }] }] }) },
        { label: two ? t('Tính 2-biến', '2-Variable Calc') : t('Tính 1-biến', '1-Variable Calc'), stay: true, do: () => { back(); this.showStatResults(); } }
      ];
      this.openList({ pages: two
        ? [{ items: [...items, { label: t('Tính hồi quy', 'Regression Calc'), stay: true, do: () => { back(); this.showRegression(); } }] }, { items: [toCalc] }, { items: this.commonOptn() }]
        : [{ items: [...items, toCalc] }, { items: this.commonOptn() }] }, back);
    },
    statOptnPages(common) {
      const t = (vi, en) => this.t(vi, en), two = this.stats.type > 1, ins = (name) => this.ins(name, `⟦${name}⟧`);
      const back = this.here(), group = (label, names, cols = 2) => ({ label, sub: () => ({ pages: this.chunk(names, 8).map((g) => ({ cols, items: g.map(ins) })) }) });
      const first = [
        { label: t('Chọn kiểu tính', 'Select Type'), stay: true, do: () => { back(); this.statType(); } },
        { label: two ? t('Tính 2-biến', '2-Variable Calc') : t('Tính 1-biến', '1-Variable Calc'), stay: true, do: () => { back(); this.showStatResults(); } },
        ...(two ? [{ label: t('Tính hồi quy', 'Regression Calc'), stay: true, do: () => { back(); this.showRegression(); } }] : []),
        { label: t('Dữ liệu', 'Data'), stay: true, do: () => this.showScreen(this.statEditor()) }
      ];
      const second = [
        group(t('Phép tính tổng', 'Summation'), two ? ['Σx', 'Σx²', 'Σy', 'Σy²', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴'] : ['Σx', 'Σx²']),
        group(t('Biến thống kê', 'Variable'), two ? ['x̄', 'σ²x', 'σx', 's²x', 'sx', 'n', 'ȳ', 'σ²y', 'σy', 's²y', 'sy'] : ['x̄', 'σ²x', 'σx', 's²x', 'sx', 'n']),
        group(t('Nhỏnhất/Lớnnhất', 'Min/Max'), two ? ['min(x)', 'max(x)', 'min(y)', 'max(y)'] : ['min(x)', 'Q₁', 'Med', 'Q₃', 'max(x)']),
        two ? group(t('Hồi quy', 'Regression'), this.stats.type === 3 ? ['a', 'b', 'c', 'x̂₁', 'x̂₂', 'ŷ'] : ['a', 'b', 'r', 'x̂', 'ŷ'])
          : { label: t('Phân phối chuẩn', 'Norm Dist'), sub: () => ({ pages: [{ cols: 2, items: [this.ins('P(', '⟦P⟧('), this.ins('Q(', '⟦Q⟧('), this.ins('R(', '⟦R⟧('), this.ins('▸t', '⟦▸t⟧')] }] }) }
      ];
      return [{ items: first }, { items: second }, common];
    },
    chunk(list, n) { return list.length ? [list.slice(0, n), ...(list.length > n ? this.chunk(list.slice(n), n) : [])] : []; },
    // Danh sách kết quả chữ nhỏ, 6 dòng mỗi trang.
    showStatResults() {
      const two = this.stats.type > 1, back = this.here();
      this.guard(() => {
        const s = M.statistics(this.statRows(), this.stats.type);
        const names = two ? ['x̄', 'Σx', 'Σx²', 'σ²x', 'σx', 's²x', 'sx', 'n', 'ȳ', 'Σy', 'Σy²', 'σ²y', 'σy', 's²y', 'sy', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴', 'min(x)', 'max(x)', 'min(y)', 'max(y)']
          : ['x̄', 'Σx', 'Σx²', 'σ²x', 'σx', 's²x', 'sx', 'n', 'min(x)', 'Q₁', 'Med', 'Q₃', 'max(x)'];
        const pages = this.chunk(names, 6);
        let page = 0;
        const scr = {
          render: () => {
            const h = Math.max(12, 60 / pages.length);
            const html = pages[page].map((n, i) => at(32, 1.5 + i * 10, text(n), 'lcd-s') + at(72, 1.5 + i * 10, `=${s[n] === undefined ? 'ERROR' : this.big(s[n])}`, 'lcd-s')).join('');
            this.display.renderScreen(html + box(160, 1 + (page * (60 - h)) / (pages.length - 1), 3, h, 'lcd-fill lcd-scroll') + at(120, -2, '◀', 'lcd-s'), { status: false });
          },
          key: (key) => {
            if (['AC', 'EQUALS', 'LEFT'].includes(key)) { back(); return; }
            if (key === 'DOWN') page = Math.min(pages.length - 1, page + 1);
            else if (key === 'UP') page = Math.max(0, page - 1);
            scr.render();
          }
        };
        this.showScreen(scr);
      }, back);
    },
    showRegression() {
      const back = this.here();
      this.guard(() => {
        const g = M.regression(this.statRows(), this.stats.type);
        this.showScreen({
          render: () => this.display.renderScreen(at(32, 2, text(M.REGRESSIONS[this.stats.type].f), 'lcd-s')
            + ['a', 'b', 'c', 'r'].filter((k) => g[k] !== undefined).map((k, i) => at(59, 12 + i * 10, `${k}=${this.big(g[k])}`, 'lcd-s')).join('') + at(120, -2, '◀', 'lcd-s'), { status: false }),
          key: (key) => { if (['AC', 'EQUALS', 'LEFT'].includes(key)) back(); }
        });
      }, back);
    },

    // ================================================================ Distribution (tr. 155-161)
    startDist() { this.distMenu(() => this.startDist()); },
    distMenu(back) {
      const t = (vi, en) => this.t(vi, en);
      const names = [t('Mđộ xsuất chuẩn', 'Normal PD'), t('Pp tlũy chuẩn', 'Normal CD'), t('Ngược pptlchuẩn', 'Inverse Normal'), t('Xsuất nhị thức', 'Binomial PD'),
        t('Pp tlũy nhịthức', 'Binomial CD'), t('Xsuất Poisson', 'Poisson PD'), t('Pp tlũy Poisson', 'Poisson CD')];
      const items = names.map((label, i) => ({ label, stay: true, do: () => {
        const type = i + 1, list = this.scr;
        if (!M.DISTRIBUTIONS[type].list) { this.showScreen(this.distParams(type, label)); return; }
        this.openList({ child: true, pages: [{ items: [
          { label: t('Danh sách', 'List'), stay: true, do: () => this.showScreen(this.distList(type, label)) },
          { label: t('Biến', 'Variable'), stay: true, do: () => this.showScreen(this.distParams(type, label)) }] }] }, () => this.showScreen(list), back);
      } }));
      this.openList({ pages: [{ items: items.slice(0, 4) }, { items: items.slice(4) }] }, back, back);
    },
    distOptn() { this.typeOptn(this.t('Chọn kiểu tính', 'Select Type'), () => this.distMenu(() => this.startDist())); },
    distValue(name) {
      if (!this.distValues[name]) this.distValues[name] = name === 'σ' ? ONE : ZERO;
      return this.distValues[name];
    },
    // Giá trị tham số được giữ khi đổi kiểu tính.
    distParams(type, title) {
      const d = M.DISTRIBUTIONS[type], vi = { Lower: 'Ldưới', Upper: 'Ltrên', Area: 'Dtích' }, values = d.params.map((p) => this.distValue(p));
      const scr = this.paramList({
        title, names: d.params.map((p) => this.t(vi[p] || p, p)), values,
        done: () => {
          d.params.forEach((p, i) => { this.distValues[p] = values[i]; });
          const x = C.makeReal(d.calc(values.map((z) => z.re)));
          this.engine.setVariable('Ans', x);
          this.resultPages([{ head: [d.out], value: { ...x, ex: null } }], scr);
        },
        ac: () => {}, optn: () => this.distOptn()
      });
      return scr;
    },
    distList(type, title) {
      const d = M.DISTRIBUTIONS[type], xs = [];
      let ps = [];
      const side = this.t({ 4: 'Nhị thức|MĐXS', 5: 'Nhị thức|PPTL', 6: 'Poisson|MĐXS', 7: 'Poisson|PPTL' }[type], d.name.replace(' ', '|')).split('|');
      const editor = this.editor({
        rows: () => Math.min(45, xs.length + 1), cols: () => 2,
        get: (r, c) => (c ? ps[r] : xs[r]),
        set: (r, c, x) => { if (c) return; xs[r] = x; ps = []; },
        next: (r, c) => [r + 1, c],
        clearCell: (r) => { xs.splice(r, 1); ps = []; },
        draw: (r, c) => this.grid(['x', 'P'], xs.length, r, c, (i, k) => (k ? (ps[i] === null ? 'ERROR' : ps[i] ? cellNum(ps[i].re, 4) : '') : cellNum(xs[i].re))) + at(90, 8, side[0]) + at(90, 21, side[1]),
        done: () => {
          const names = d.params.slice(1), values = names.map((p) => this.distValue(p));
          if (!xs.length) return;
          const scr = this.paramList({
            title, names, values,
            done: () => {
              names.forEach((p, i) => { this.distValues[p] = values[i]; });
              ps = xs.map((x) => { try { return { ...C.makeReal(d.calc([x.re, ...values.map((z) => z.re)])), ex: null }; } catch (e) { if (!(e instanceof C.CasioError)) throw e; return null; } });
              editor.r = editor.c = 0;
              this.showScreen(editor);
            },
            ac: () => this.showScreen(editor), optn: () => this.distOptn()
          });
          this.showScreen(scr);
        },
        ac: () => {},
        optn: () => this.openList({ pages: [{ items: [
          { label: this.t('Chọn kiểu tính', 'Select Type'), stay: true, do: () => this.distMenu(() => this.startDist()) },
          { label: this.t('Chỉnh sửa', 'Editor'), sub: () => ({ pages: [{ items: [
            { label: this.t('Chèn dòng', 'Insert Row'), do: () => { if (editor.r < xs.length) { xs.splice(editor.r, 0, ZERO); ps = []; } editor.render(); } },
            { label: this.t('Xóa tất cả', 'Delete All'), do: () => { xs.length = 0; ps = []; editor.r = 0; editor.render(); } }] }] }) }] }] })
      });
      return editor;
    },

    // ================================================================ Matrix, Vector (tr. 99-117)
    startMatrix() { this.chooseArray('define', () => this.toReady()); },
    startVector() { this.chooseArray('define', () => this.toReady()); },
    toReady() { this.osState = 'NORMAL'; this.scr = null; this.clearAll(); },
    arrayPrefix() { return this.state.currentMode === 4 ? 'Mat' : 'Vct'; },
    chooseArray(what, back) {
      const p = this.arrayPrefix(), t = (vi, en) => this.t(vi, en);
      const title = p === 'Mat' ? (what === 'define' ? t('Tạo ma trận', 'Define Matrix') : t('Sửa ma trận', 'Edit Matrix')) : (what === 'define' ? t('Tạo vectơ', 'Define Vector') : t('Sửa vectơ', 'Edit Vector'));
      this.openList({ pages: [{ head: [title], cols: 2, items: ['A', 'B', 'C', 'D'].map((l) => ({ label: p + l, stay: true, do: () => {
        const name = p + l;
        if (what === 'define') this.defineArray(name, back);
        else if (this.mats[name]) this.showScreen(this.arrayEditor(name, this.mats[name]));
        else { const list = this.scr; this.showErrorScreen('Dimension ERROR', () => this.showScreen(list)); }
      } })) }] }, back, back);
    },
    defineArray(name, back) {
      const t = (vi, en) => this.t(vi, en);
      const open = (make) => { this.mats[name] = make; this.showScreen(this.arrayEditor(name, make)); };
      if (name[0] === 'V') { this.askDigit([name, t('Kích thước?', 'Dimension?')], 2, 3, (n) => open(new Array(n).fill(ZERO)), back); return; }
      this.askDigit([name, t('Số dòng?', 'Number of Rows?')], 1, 4, (r) => this.askDigit([name, t('Số cột?', 'Number of Columns?')], 1, 4,
        (c) => open(Array.from({ length: r }, () => new Array(c).fill(ZERO))), back), back);
    },
    arrayOptnItems() {
      const t = (vi, en) => this.t(vi, en), mat = this.state.currentMode === 4, back = this.here();
      return [
        { label: mat ? t('Tạo ma trận', 'Define Matrix') : t('Tạo vectơ', 'Define Vector'), wide: true, stay: true, do: () => this.chooseArray('define', back) },
        { label: mat ? t('Sửa ma trận', 'Edit Matrix') : t('Sửa vectơ', 'Edit Vector'), wide: true, stay: true, do: () => this.chooseArray('edit', back) },
        ...['A', 'B', 'C', 'D'].map((l) => this.ins(this.arrayPrefix() + l))];
    },
    drawArray(name, m, r, c) {
      const vct = name[0] === 'V', cell = (i, j) => (vct ? m[i] : m[i][j]), nr = m.length, nc = vct ? 1 : m[0].length;
      const w = 34, x0 = 20, h = nr * 9;
      let html = at(0, 7, `${name}=`, 'lcd-s') + `<div class="lcd-bracket l" style="left:${u(x0 - 4)};top:${v(13.5)};width:${u(3)};height:${v(h)}"></div><div class="lcd-bracket r" style="left:${u(x0 + nc * w + 2)};top:${v(13.5)};width:${u(3)};height:${v(h)}"></div>`;
      for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) {
        html += `<div class="lcd-cell${i === r && j === c ? ' on' : ''}" style="left:${u(x0 + j * w)};top:${v(14 + i * 9)};width:${u(w - 1)};height:${v(7.4)}"><span></span><span>${cellNum(cell(i, j).re, 5)}</span></div>`;
      }
      return html;
    },
    arrayEditor(name, m) {
      const vct = name[0] === 'V', t = (vi, en) => this.t(vi, en);
      const ed = this.editor({
        rows: () => m.length, cols: () => (vct ? 1 : m[0].length), get: (r, c) => (vct ? m[r] : m[r][c]),
        set: (r, c, x) => { if (vct) m[r] = x; else m[r][c] = x; },
        draw: (r, c) => this.drawArray(name, m, r, c),
        done: () => { const [r, c] = this.nextCell({ rows: () => m.length, cols: () => (vct ? 1 : m[0].length) }, ed.r, ed.c); ed.move(r, c); ed.render(); },
        ac: () => this.toReady(),
        optn: () => {
          const back = this.here();
          this.openList({ pages: [{ items: [
            { label: vct ? t('Tạo vectơ', 'Define Vector') : t('Tạo ma trận', 'Define Matrix'), stay: true, do: () => this.chooseArray('define', back) },
            { label: vct ? t('Sửa vectơ', 'Edit Vector') : t('Sửa ma trận', 'Edit Matrix'), stay: true, do: () => this.chooseArray('edit', back) },
            { label: vct ? t('Tính toán vectơ', 'Vector Calc') : t('Tính toán mtrận', 'Matrix Calc'), stay: true, do: () => this.toReady() }] }, { items: this.commonOptn() }] }, back);
        }
      });
      ed.store = (letter) => { if ('ABCD'.includes(letter)) this.copyArray(m, name.slice(0, 3) + letter); };
      return ed;
    },
    copyArray(m, name) {
      this.mats[name] = m.map((r) => (Array.isArray(r) ? r.slice() : r));
      this.showScreen(this.arrayEditor(name, this.mats[name]));
    },
    // Kết quả là ma trận/véc-tơ: lưu MatAns, VctAns và cho xem từng phần tử.
    showArrayResult(m) {
      const name = this.state.currentMode === 4 ? 'MatAns' : 'VctAns', vct = name[0] === 'V';
      this.mats[name] = m;
      this.displayResult = name;
      const scr = { r: 0, c: 0 };
      let form = 0;
      scr.render = () => {
        const x = vct ? m[scr.r] : m[scr.r][scr.c], f = C.format(x, this.coreOptions());
        const frac = f.exact && /^-?\d+\/\d+$/.test(f.exact) ? f.exact : null;
        this.display.renderScreen(this.drawArray(name, m, scr.r, scr.c) + right(190, 47.5, this.display.formatResultHtml(form % 2 && frac ? frac.replace('/', '⌟') : f.decimal)));
      };
      scr.key = (key) => {
        if (key === 'AC') { this.toReady(); return; }
        if (key === 'SD') form++;
        else if (['add', 'sub', 'mul', 'div', 'sqr', 'recip'].includes(key)) { this.toReady(); this.insert(name); this.handleKey(this.state.shift && key === 'sqr' ? 'sqr' : key); return; }
        else {
          const [dr, dc] = { UP: [-1, 0], DOWN: [1, 0], LEFT: [0, -1], RIGHT: [0, 1] }[key] || [0, 0];
          scr.r = Math.max(0, Math.min(m.length - 1, scr.r + dr));
          scr.c = vct ? 0 : Math.max(0, Math.min(m[0].length - 1, scr.c + dc));
        }
        scr.render();
      };
      scr.optn = () => { this.toReady(); this.openOptionMenu(); };
      scr.store = (letter) => { if ('ABCD'.includes(letter)) this.copyArray(m, name.slice(0, 3) + letter); };
      this.showScreen(scr);
    },
    // Tính câu lệnh theo phương thức đang dùng. {array: m} nếu kết quả là ma trận/véc-tơ.
    evalInMode(stmt, opts) {
      const mode = this.state.currentMode;
      if (mode !== 4 && mode !== 5) return C.evalStatement(stmt, opts);
      if (stmt.type !== 'expr') return C.evalStatement(stmt, opts);
      const r = M.evalArray(stmt.e, this.mats, opts);
      if (r.mat || r.vct) return { array: r.mat || r.vct };
      return { kind: 'value', value: C.ops.snap(r, 3e-15) };
    },

    // ================================================================ Verify (tr. 175-177)
    calculateVerify() {
      // Sau True, bấm = lần nữa: vế phải chuyển sang trái để kiểm tra tiếp (tr. 176).
      if (this.justCalculated && this.verifyNext) {
        const next = this.verifyNext;
        this.verifyNext = null;
        this.clearAll();
        this.insert(next);
        return;
      }
      this.verifyNext = null;
      const opts = this.coreOptions({ verify: true });
      let ok, stmt;
      try {
        [stmt] = C.parse(this.expression, opts);
        ok = M.verify(stmt, opts);
      } catch (e) {
        if (!(e instanceof C.CasioError)) throw e;
        this.showError(e);
        return;
      }
      const x = ok ? ONE : ZERO, last = stmt.rels.length - 1;
      this.engine.setVariable('Ans', x);
      this.lastOut = { kind: 'verify', value: x };
      this.errorPos = null;
      this.rawResult = x.re;
      this.exactResult = this.recurResult = null;
      this.displayResult = this.decimalResult = ok ? this.t('Đúng', 'True') : this.t('Sai', 'False');
      if (ok) this.verifyNext = this.expression.slice(stmt.starts[last + 1]).trim() + stmt.rels[last];
      this.presentResult();
    },

    // ================================================================ Base-N (tr. 94-99)
    startBaseN() {
      const h = { buffer: '', pos: 0 }, scr = { edits: true };
      const HEXKEY = { neg: 'ᴬ', deg: 'ᴮ', recip: 'ᶜ', sin: 'ᴰ', cos: 'ᴱ', tan: 'ᶠ' }, MULTI = ['Neg(', 'Not(', 'and', 'xnor', 'xor', 'or', 'Ans', '(-)'];
      const back = (s, p) => (MULTI.find((x) => s.endsWith(x, p)) || (p ? ' ' : '')).length, fwd = (s, p) => (MULTI.find((x) => s.startsWith(x, p)) || (p < s.length ? ' ' : '')).length;
      let base = 'DEC', result = null;
      const past = [];
      let look = 0;
      const put = (s) => {
        if (result !== null) { h.buffer = /^([+−×÷]|and|x?n?or)/.test(s) ? 'Ans' : ''; h.pos = h.buffer.length; result = null; }
        h.buffer = h.buffer.slice(0, h.pos) + s + h.buffer.slice(h.pos);
        h.pos += s.length;
      };
      scr.render = () => {
        const name = { DEC: 'Dec', HEX: 'Hex', BIN: 'Bin', OCT: 'Oct' }[base];
        let html = at(0, 8.5, `[${name}]`) + `<div class="lcd-t lcd-line" style="left:0;top:${v(20.5)};width:100%">${this.display.lineHtml(h.buffer, result === null ? h.pos : -1)}</div>`;
        if (result !== null) {
          const s = M.baseFormat(result, base).replace(/[A-F]/g, '<b class="lcd-hex">$&</b>').replace('-', '−');
          if (base === 'BIN') { const g = s.match(/.{4}/g); html += right(190, 33, g.slice(0, 4).join('<i></i>'), 'lcd-bin') + right(190, 46, g.slice(4).join('<i></i>'), 'lcd-bin'); } else html += right(190, 33, s);
        }
        this.display.renderScreen(html, { up: past.length > 0 && look > 0, down: result !== null && look < past.length - 1 });
        const box1 = this.display.viewCustom.querySelector('.lcd-line'), cur = box1.querySelector('.cursor');
        if (cur) box1.scrollLeft = Math.max(0, cur.offsetLeft - box1.clientWidth * 0.85);
        this.displayResult = result === null ? '' : M.baseFormat(result, base);
      };
      const compute = () => this.guard(() => {
        result = M.baseEval(h.buffer, base, this.engine.variables.Ans, this.engine.variables);
        this.engine.setVariable('Ans', C.makeReal(result));
        past.push([h.buffer, base]); look = past.length - 1;
        scr.render();
      }, () => { h.buffer = ''; h.pos = 0; });
      scr.store = (name) => {
        if (result === null && !compute()) return;
        if (result !== null) { this.engine.setVariable(name, C.makeReal(result)); this.syncMemoryIndicator(); }
      };
      scr.key = (key) => {
        const { shift, alpha } = this.state, base2 = { sqr: 'DEC', pow: 'HEX', log: 'BIN', ln: 'OCT' }[key];
        if (key === 'AC') { h.buffer = ''; h.pos = 0; result = null; scr.render(); return; }
        if (alpha) { const n = { ...LETTER_KEYS, open_paren: 'x', close_paren: 'y', M_plus: 'M' }[key]; if (n) put(n); scr.render(); return; }
        if (shift) return;
        if (base2) { base = base2; scr.render(); return; }
        if (key === 'EQUALS') { if (h.buffer) compute(); return; }
        if (key === 'DEL') { if (result !== null) return; const n = back(h.buffer, h.pos); h.buffer = h.buffer.slice(0, h.pos - n) + h.buffer.slice(h.pos); h.pos -= n; scr.render(); return; }
        if (key === 'LEFT' || key === 'RIGHT') {
          if (result !== null) { result = null; h.pos = key === 'LEFT' ? h.buffer.length : 0; } else h.pos += key === 'LEFT' ? -back(h.buffer, h.pos) : fwd(h.buffer, h.pos);
          scr.render(); return;
        }
        if ((key === 'UP' || key === 'DOWN') && past.length) {
          look = result === null ? past.length - 1 : Math.max(0, Math.min(past.length - 1, look + (key === 'UP' ? -1 : 1)));
          [h.buffer, base] = past[look]; h.pos = h.buffer.length;
          try { result = M.baseEval(h.buffer, base, this.engine.variables.Ans, this.engine.variables); } catch (e) { result = null; }
          scr.render(); return;
        }
        const s = /^\d$/.test(key) ? key : base === 'HEX' && HEXKEY[key] ? HEXKEY[key] : { add: '+', sub: '−', mul: '×', div: '÷', open_paren: '(', close_paren: ')', Ans: 'Ans', neg: '(-)' }[key];
        if (s) { put(s); scr.render(); }
      };
      scr.optn = () => {
        const item = (label, s = label) => ({ label, do: () => { put(s); scr.render(); } });
        this.openList({ pages: [{ cols: 2, items: [item('Neg', 'Neg('), item('Not', 'Not('), item('and'), item('or'), item('xor'), item('xnor')] }, { cols: 2, items: ['d', 'h', 'b', 'o'].map((x) => item(x)) }] });
      };
      this.showScreen(scr);
    },

    // ================================================================ CONST, CONV, RESET, RECALL
    openConstants() {
      const t = (vi, en) => this.t(vi, en);
      const show = (s) => { const [a, b] = s.replace('_const', '').split('_'); return b ? `${text(a)}<sub>${text(b)}</sub>` : text(a); };
      // Mỗi trang tối đa 15 mục vì phím chọn là 1-9, A-F.
      const group = (label, syms) => ({ label, sub: () => ({ pages: this.chunk(syms.split(' '), 15).map((g) => ({ small: true, cols: 3, items: g.map((s) => ({ label: s, html: show(s), do: () => this.insert(s) })) })) }) });
      this.openList({ pages: [
        { items: [
          group(t('Hằng số chung', 'Universal'), 'h ℏ c_0 ε_0 μ_0 Z_0 G l_P t_P'),
          group(t('Hằng số điện từ', 'Electromagnetic'), 'μ_N μ_B e_const Φ_0 G_0 K_J R_K'),
          group(t('Hsố ntử & hnhân', 'Atomic&Nuclear'), 'm_p m_n m_e m_μ a_0 α r_e λ_C γ_p λ_Cp λ_Cn R_∞ μ_p μ_e μ_n μ_μ m_τ'),
          group(t('Hsố vlý-hhọc', 'Physico-Chem'), 'u F_const N_A k V_m R c_1 c_2 σ')] },
        { items: [group(t('Gtrị thông qua', 'Adopted Values'), 'g atm R_K-90 K_J-90'), group(t('Khác', 'Other'), 't')] }] });
    },
    openConversions() {
      const t = (vi, en) => this.t(vi, en), data = this.getConvData();
      const names = [['Độ dài', 'Length'], ['Diện tích', 'Area'], ['Thể tích', 'Volume'], ['Khối lượng', 'Mass'], ['Vận tốc', 'Velocity'], ['Áp suất', 'Pressure'], ['Năng lượng', 'Energy'], ['Công suất', 'Power'], ['Nhiệt độ', 'Temperature']];
      const items = names.map(([vi, en], i) => ({ label: t(vi, en), sub: () => ({ pages: [{ small: true, cols: 2, items: data[i + 1].items.map((it) => ({ label: it.label.replace('▶', '▸'), do: () => this.insert(it.cmd) })) }] }) }));
      this.openList({ pages: this.chunk(items, 4).map((g) => ({ items: g })) });
    },
    openReset() {
      const t = (vi, en) => this.t(vi, en), back = this.here();
      const kinds = [[t('Thiết lập dliệu', 'Setup Data'), 'SETUP'], [t('Bộ nhớ', 'Memory'), 'MEMORY'], [t('Khởi tạo tất cả', 'Initialize All'), 'ALL']];
      this.openList({ pages: [{ head: [t('Cài đặt lại?', 'Reset?')], items: kinds.map(([label, kind]) => ({ label, stay: true, do: () => this.confirm([t(' Đgý cài đặt lại?', 'Reset OK?'), label], () => {
        this.resetMachine(kind);
        this.showScreen({
          render: () => this.display.renderScreen(line(0, text(this.t(' Đã cài đặt lại!', 'Reset!'))) + line(1, text(label)) + at(11, 47.25, this.t('Nhấn phím [AC]', 'Press [AC] key')), { status: false }),
          key: (key) => { if (key !== 'AC') return; if (kind === 'SETUP') back(); else this.selectMode(kind === 'ALL' ? 1 : this.state.currentMode); }
        });
      }, back) })) }] }, back);
    },
    resetMachine(kind) {
      if (kind !== 'MEMORY') {
        this.state.angleMode = 'DEG';
        this.engine.setAngleMode('DEG');
        Object.assign(this, { inOutFormat: 'MathI/MathO', numFormat: 'Norm', numDigits: 1, cmplxFormat: 'a+bi', fractionFormat: 'd/c', engineerOn: false, statFreq: false, eqnComplex: true, tableMode: 2, recurringOff: false });
        this.display.decimalMark = '.';
        this.display.digitSeparator = false;
      }
      if (kind !== 'SETUP') {
        this.engine.variables = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, x: 0, y: 0, z: 0, M: 0, Ans: 0, PreAns: 0 };
        this.engine.exactVars = {};
        this.mats = {};
        this.stats = { type: this.stats.type, rows: [] };
        this.distValues = {};
        this.tableFx = this.tableGx = '';
        this.tableRange = [C.makeReal(1), C.makeReal(5), C.makeReal(1)];
        this.history = [];
        this.historyIndex = -1;
      }
      if (kind === 'ALL') { this.contrastLevel = 5; this.applyContrast(); }
      this.syncMemoryIndicator();
      this.refreshResult();
    },
    // Danh sách giá trị các biến (SHIFT STO); bấm phím của biến để gọi ra.
    recallMemory() {
      const back = this.here(), names = ['A', 'B', 'C', 'D', 'E', 'F', 'M', 'x', 'y', 'z'];
      const KEYS = { ...LETTER_KEYS, open_paren: 'x', close_paren: 'y', SD: 'z', M_plus: 'M', x_var: 'x' };
      this.showScreen({
        render: () => this.display.renderScreen(names.map((n, i) => at((i % 2) * 96, 2 + Math.floor(i / 2) * 12, `${n}=${this.display.formatResultHtml(this.variableText(n))}`, 'lcd-s')).join(''), { status: false }),
        key: (key) => {
          if (key === 'AC' || key === 'LEFT') { back(); return; }
          const n = KEYS[key];
          if (!n) return;
          back();
          if (this.osState !== 'NORMAL') return;
          this.clearAll();
          this.insert(n);
          if (!this.entry) this.calculate();
        }
      });
    }
  };

  // INS ở MathI: khuôn vừa chèn bao lấy phần tử đứng ngay sau con trỏ, ví dụ 1+▶(2+3) bấm √ thành 1+√(2+3).
  const nextElement = (s) => {
    const m = /^(\d+\.?\d*|\.\d+|Ans|[A-FMxyzπe]|(?:[a-zA-Z⁻¹√∛]+)?\(|\\[a-z]+)/.exec(s);
    if (!m) return 0;
    let n = m[0].length;
    if (m[0].endsWith('(')) { let d = 1; while (n < s.length && d) { if (s[n] === '(') d++; if (s[n] === ')') d--; n++; } }
    if (m[0][0] === '\\') while (s[n] === '{') { let d = 0; do { if (s[n] === '{') d++; if (s[n] === '}') d--; n++; } while (n < s.length && d); }
    return n;
  };
  ['insertFrac', 'insertSqrt', 'insertCbrt', 'insertNthRoot', 'insertIntegral', 'insertDiff', 'insertSum', 'insertProd', 'insertLogBase', 'insertAbs', 'insertPowerOf'].forEach((name) => {
    const plain = CasioApp.prototype[name];
    CasioApp.prototype[name] = function (...args) {
      const after = this.expression.slice(this.cursorPos), take = this.state.insertMode && !this.justCalculated ? nextElement(after) : 0;
      plain.apply(this, args);
      if (!this.state.insertMode) return;
      this.state.insertMode = false;
      if (take) {
        const head = this.expression.slice(0, this.expression.length - after.length);
        this.expression = head.slice(0, this.cursorPos) + after.slice(0, take) + head.slice(this.cursorPos) + after.slice(take);
      }
      this.display.renderExpression(this.expression, this.cursorPos);
    };
  });

  Object.assign(CasioApp.prototype, app);
})();
