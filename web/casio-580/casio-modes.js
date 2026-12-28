/*
 * Phần tính của các phương thức fx-580VN X: phương trình, bất phương trình, bảng,
 * thống kê, phân phối, ma trận, véc-tơ, Verify, tỉ số, Base-N.
 * Chỉ tính toán, không đụng tới giao diện. Số trang ghi "tr." là số in trong sách hướng dẫn.
 */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./casio-core.js') : root.CasioCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CasioModes = api;
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';

  const { CasioError, Exact } = Core;
  const { real, exact, cplx, add, neg, mul, div, sqrt, power } = Core.ops;
  const fail = (kind, pos) => { throw new CasioError(kind, pos); };
  const mathErr = (pos) => fail('Math ERROR', pos);
  const int = (n) => exact(Exact.rat(BigInt(n)));
  const ZERO = int(0), ONE = int(1);
  const sub = (a, b) => add(a, neg(b));
  const isZero = (v, scale = 0) => (v.ex ? v.ex.isZero() : Math.abs(v.re) <= 1e-13 * scale);
  const isRational = (v) => !!(v.ex && v.ex.rational());

  // ---------------------------------------------------------------- Hệ phương trình tuyến tính (tr. 164-167)
  // rows: mỗi dòng gồm các hệ số rồi tới vế phải. Trả về {kind: 'unique'|'none'|'infinite', x}.
  function solveLinear(rows) {
    const n = rows.length, m = rows.map((r) => r.slice());
    let rank = 0;
    for (let c = 0; c < n; c++) {
      const scale = Math.max(...rows.map((r) => Math.abs(r[c].re)));
      let p = -1;
      for (let r = rank; r < n; r++) if (!isZero(m[r][c], scale) && (p < 0 || Math.abs(m[r][c].re) > Math.abs(m[p][c].re))) p = r;
      if (p < 0) continue;
      [m[rank], m[p]] = [m[p], m[rank]];
      const pivot = m[rank][c];
      m[rank] = m[rank].map((v) => div(v, pivot));
      for (let r = 0; r < n; r++) {
        if (r === rank || isZero(m[r][c])) continue;
        const f = m[r][c];
        m[r] = m[r].map((v, j) => (j < c ? v : sub(v, mul(f, m[rank][j]))));
      }
      rank++;
    }
    if (rank === n) return { kind: 'unique', x: m.map((r) => r[n]) };
    const scale = Math.max(...rows.map((r) => Math.abs(r[n].re)));
    return { kind: m.slice(rank).some((r) => !isZero(r[n], scale)) ? 'none' : 'infinite' };
  }

  // ---------------------------------------------------------------- Đa thức bậc 2-4 (tr. 164-170)
  const horner = (c, x) => c.reduce((s, a) => add(mul(s, x), a), ZERO);
  const deflate = (c, x) => { const q = [c[0]]; for (let i = 1; i < c.length - 1; i++) q.push(add(mul(q[i - 1], x), c[i])); return q; };

  function quadratic([a, b, c]) {
    const d = sub(mul(b, b), mul(int(4), mul(a, c))), two = mul(int(2), a);
    const mag = Math.max(b.re * b.re, Math.abs(4 * a.re * c.re));
    if (isZero(d, mag * 0.1)) { const x = div(neg(b), two); return [x, x]; }
    if (d.re > 0) {
      const s = sqrt(d);
      let x1 = div(add(neg(b), s), two), x2 = div(sub(neg(b), s), two);
      if (!x1.ex || !x2.ex) { // tránh mất chữ số khi b² ≫ 4ac
        const q = -(b.re + Math.sign(b.re || 1) * s.re) / 2, u = q / a.re, v = c.re / q;
        [x1, x2] = [real(Math.max(u, v)), real(Math.min(u, v))];
      }
      return x1.re >= x2.re ? [x1, x2] : [x2, x1];
    }
    const re = div(neg(b), two), im = div(sqrt(neg(d)), two), p = im.re < 0 ? neg(im) : im;
    return [cplx(re.re, p.re, re.ex, p.ex), cplx(re.re, -p.re, re.ex, p.ex && p.ex.neg())];
  }

  // Nghiệm số bằng Durand–Kerner rồi tinh chỉnh Newton. Hệ số đầu là 1.
  function numericRoots(c) {
    const n = c.length - 1, R = 1 + Math.max(...c.slice(1).map(Math.abs));
    let z = Array.from({ length: n }, (_, k) => { const t = (2 * Math.PI * k) / n + 0.4; return [R * 0.5 * Math.cos(t), R * 0.5 * Math.sin(t)]; });
    const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const cdiv = (a, b) => { const m = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / m, (a[1] * b[0] - a[0] * b[1]) / m]; };
    const val = (x) => c.reduce((s, a) => { const t = cmul(s, x); return [t[0] + a, t[1]]; }, [0, 0]);
    for (let it = 0; it < 500; it++) {
      let move = 0;
      for (let i = 0; i < n; i++) {
        let d = [1, 0];
        for (let j = 0; j < n; j++) if (j !== i) d = cmul(d, [z[i][0] - z[j][0], z[i][1] - z[j][1]]);
        if (d[0] === 0 && d[1] === 0) { d = [1e-30, 0]; }
        const w = cdiv(val(z[i]), d);
        z[i] = [z[i][0] - w[0], z[i][1] - w[1]];
        move = Math.max(move, Math.hypot(...w));
      }
      if (move < 1e-16 * R) break;
    }
    return z;
  }

  // Tất cả nghiệm (kể cả lặp), thứ tự như ví dụ tr. 168-171. Hệ số bậc cao nhất phải khác 0.
  function polyRoots(coeffs) {
    if (coeffs[0].re === 0) mathErr();
    if (coeffs.length === 3) return quadratic(coeffs);
    let c = coeffs.map((v) => div(v, coeffs[0]));
    const roots = [];
    // Tách các nghiệm hữu tỉ, thử lại bằng số chính xác nên không có sai số.
    while (c.length > 3 && c.every(isRational)) {
      let hit = null;
      if (isZero(c[c.length - 1])) hit = ZERO;
      else {
        for (const [re, im] of numericRoots(c.map((v) => v.re))) {
          if (Math.abs(im) > 1e-3 * (1 + Math.abs(re))) continue;
          for (const tol of [1e-12, 1e-8, 1e-5, 1e-3]) {
            const q = Core.nearRational(re, 9999, tol);
            const v = q && exact(Exact.rat(BigInt(q[0]), BigInt(q[1])));
            const f = v && horner(c, v);
            if (f && f.ex && f.ex.isZero()) { hit = v; break; }
          }
          if (hit) break;
        }
      }
      if (!hit) break;
      roots.push(hit);
      c = deflate(c, hit);
    }
    if (c.length === 5 && isZero(c[1]) && isZero(c[3])) { // trùng phương
      for (const y of quadratic([ONE, c[2], c[4]])) {
        if (y.im) {
          const r = Math.sqrt(Math.hypot(y.re, y.im)), t = Math.atan2(y.im, y.re) / 2;
          const a = r * Math.cos(t), b = r * Math.sin(t);
          roots.push(cplx(a, b, null, null), cplx(-a, -b, null, null));
        } else if (y.re < 0) { const s = sqrt(neg(y)); roots.push(cplx(0, s.re, ZERO.ex, s.ex), cplx(0, -s.re, ZERO.ex, s.ex && s.ex.neg())); }
        else { const s = sqrt(y); roots.push(s, neg(s)); }
      }
    } else if (c.length > 3) {
      const f = c.map((v) => v.re), size = 1 + Math.max(...f.map(Math.abs));
      const z = numericRoots(f);
      for (const [re, im] of z) {
        // Nghiệm lặp bị tách thành cụm: coi là thực nếu phần ảo chỉ là sai số.
        if (Math.abs(im) <= 1e-7 * Math.max(1, Math.abs(re)) || (Math.abs(im) < 1e-3 * size && Math.abs(horner(c, real(re)).re) < 1e-14 * size)) roots.push(real(re));
        else roots.push(cplx(Math.abs(re) < 1e-14 ? 0 : re, im, null, null));
      }
    } else roots.push(...quadratic(c));
    return orderRoots(roots, coeffs.length - 1);
  }
  function orderRoots(roots, deg) {
    const reals = roots.filter((v) => !v.im).sort((a, b) => b.re - a.re);
    const cx = roots.filter((v) => v.im).sort((a, b) => b.re - a.re || Math.abs(b.im) - Math.abs(a.im) || b.im - a.im);
    // Bậc 3 có ba nghiệm thực: nhỏ nhất, lớn nhất, rồi nghiệm giữa (ví dụ tr. 169).
    if (deg === 3 && reals.length === 3) return [reals[2], reals[0], reals[1]];
    return [...reals, ...cx];
  }
  const same = (a, b) => (a.ex && b.ex && !a.im && !b.im ? sub(a, b).re === 0 : Math.abs(a.re - b.re) + Math.abs(a.im - b.im) <= 1e-9 * Math.max(1, Math.abs(a.re)));
  // Nghiệm phân biệt kèm số lần lặp.
  function distinctRoots(coeffs) {
    const out = [];
    for (const r of polyRoots(coeffs)) { const hit = out.find((o) => same(o.v, r)); if (hit) hit.m++; else out.push({ v: r, m: 1 }); }
    return out;
  }
  // Cực trị của hàm bậc 2, 3: [{type:'min'|'max', x, y}] (tr. 168-170).
  function extrema(coeffs) {
    const [a, b, c] = coeffs;
    if (coeffs.length === 3) {
      const x = div(neg(b), mul(int(2), a));
      return [{ type: a.re > 0 ? 'min' : 'max', x, y: horner(coeffs, x) }];
    }
    if (coeffs.length !== 4) return [];
    const r = quadratic([mul(int(3), a), mul(int(2), b), c]);
    if (r[0].im || same(r[0], r[1])) return [];
    const [hi, lo] = r, max = a.re > 0 ? lo : hi, min = a.re > 0 ? hi : lo;
    return [{ type: 'max', x: max, y: horner(coeffs, max) }, { type: 'min', x: min, y: horner(coeffs, min) }];
  }

  // ---------------------------------------------------------------- Bất phương trình (tr. 171-175)
  // rel: '>' '<' '≥' '≤'. Trả về {kind:'all'|'none'|'set', parts:[{lo, hi, point}], strict}.
  function inequality(coeffs, rel) {
    if (coeffs[0].re === 0) mathErr();
    const roots = distinctRoots(coeffs).filter((r) => !r.v.im).sort((a, b) => a.v.re - b.v.re);
    const strict = rel === '>' || rel === '<', want = rel === '>' || rel === '≥' ? 1 : -1;
    // Dấu trên từng khoảng, tính từ phải sang trái theo số lần lặp của nghiệm.
    const signs = new Array(roots.length + 1);
    signs[roots.length] = Math.sign(coeffs[0].re);
    for (let i = roots.length - 1; i >= 0; i--) signs[i] = roots[i].m % 2 ? -signs[i + 1] : signs[i + 1];
    const parts = [];
    for (let i = 0; i <= roots.length; i++) {
      const lo = i ? roots[i - 1].v : null, hi = i < roots.length ? roots[i].v : null;
      if (signs[i] === want) {
        const last = parts[parts.length - 1];
        if (!strict && last && !last.point && last.hi === lo && lo) last.hi = hi; // nghiệm kép nằm trong miền
        else if (!strict && last && last.point && last.point === lo) parts[parts.length - 1] = { lo, hi };
        else parts.push({ lo, hi });
      } else if (!strict && hi && signs[i + 1] !== want) parts.push({ point: hi });
    }
    if (!parts.length) return { kind: 'none', parts, strict };
    if (parts.length === 1 && !parts[0].lo && !parts[0].hi && !parts[0].point) return { kind: 'all', parts, strict };
    return { kind: 'set', parts, strict };
  }
  // Ghép kết quả thành chuỗi "x<a,b<x"; name(value, thứ tự) trả về chữ của mỗi mốc.
  function inequalityText(res, name) {
    const s = res.strict ? '<' : '≤';
    let k = 0;
    return res.parts.map((p) => {
      if (p.point) return `x=${name(p.point, k++)}`;
      const lo = p.lo && name(p.lo, k++), hi = p.hi && name(p.hi, k++);
      return lo && hi ? `${lo}${s}x${s}${hi}` : lo ? `${lo}${s}x` : `x${s}${hi}`;
    }).join(',');
  }

  // ---------------------------------------------------------------- Tỉ số (tr. 178-179)
  function ratio(type, [a, b, c]) {
    if ([a, b, c].some((v) => v.re === 0)) mathErr();
    return type === 1 ? div(mul(a, c), b) : div(mul(b, c), a); // A:B=X:D | A:B=C:X
  }

  // ---------------------------------------------------------------- Bảng giá trị (tr. 161-163)
  function tableXs(start, end, step, max) {
    if (step.re === 0 || (end.re - start.re) * step.re < 0) fail('Range ERROR');
    const n = Math.floor((end.re - start.re) / step.re * (1 + 1e-13) + 1e-9) + 1;
    if (!(n <= max)) fail('Range ERROR');
    return Array.from({ length: n }, (_, i) => add(start, mul(int(i), step)));
  }
  // Giá trị của hàm tại x, hoặc null nếu ngoài miền (ô hiện ERROR).
  function valueAt(src, x, opts) {
    const st = Core.parse(src, opts);
    if (st.length !== 1 || st[0].type !== 'expr') fail('Syntax ERROR', st[0].start);
    try {
      const v = Core.evalNode(st[0].e, { ...opts, vars: { ...opts.vars, x } });
      return v.im ? null : v;
    } catch (e) { if (e instanceof CasioError && e.kind === 'Math ERROR') return null; throw e; }
  }

  // ---------------------------------------------------------------- Thống kê (tr. 117-154)
  const REGRESSIONS = {
    2: { f: 'y=a+bx' }, 3: { f: 'y=a+bx+cx²' }, 4: { f: 'y=a+b·ln(x)', x: Math.log }, 5: { f: 'y=a·e^(bx)', y: Math.log, a: Math.exp },
    6: { f: 'y=a·b^x', y: Math.log, a: Math.exp, b: Math.exp }, 7: { f: 'y=a·x^b', x: Math.log, y: Math.log, a: Math.exp }, 8: { f: 'y=a+b/x', x: (v) => 1 / v }
  };
  const snapSum = (s) => Number(s.toPrecision(14));

  // rows: [{x, y, f}] là số thường. type 1: một biến; 2-8: hồi quy như REGRESSIONS.
  function statistics(rows, type) {
    const two = type !== 1;
    const data = rows.filter((r) => r.f > 0);
    if (rows.some((r) => r.f < 0)) mathErr();
    const sum = (g) => snapSum(data.reduce((s, r) => s + g(r) * r.f, 0));
    const n = sum(() => 1);
    if (!n) mathErr();
    const out = { n };
    const spread = (k, g) => {
      const total = sum(g), mean = data.reduce((s, r) => s + g(r) * r.f, 0) / n;
      const ss = data.reduce((s, r) => s + (g(r) - mean) ** 2 * r.f, 0);
      out[k === 'x' ? 'x̄' : 'ȳ'] = mean;
      out[`Σ${k}`] = total; out[`Σ${k}²`] = sum((r) => g(r) ** 2);
      out[`σ²${k}`] = ss / n; out[`σ${k}`] = Math.sqrt(ss / n);
      if (n > 1) { out[`s²${k}`] = ss / (n - 1); out[`s${k}`] = Math.sqrt(ss / (n - 1)); }
      const vals = data.map(g);
      out[`min(${k})`] = Math.min(...vals); out[`max(${k})`] = Math.max(...vals);
    };
    spread('x', (r) => r.x);
    if (!two) { Object.assign(out, quartiles(data, n)); return out; }
    spread('y', (r) => r.y);
    out['Σxy'] = sum((r) => r.x * r.y); out['Σx³'] = sum((r) => r.x ** 3);
    out['Σx²y'] = sum((r) => r.x * r.x * r.y); out['Σx⁴'] = sum((r) => r.x ** 4);
    return out;
  }
  // Tứ phân vị: trung vị của nửa dưới và nửa trên, bỏ phần tử giữa khi n lẻ.
  function quartiles(data, n) {
    if (data.some((r) => !Number.isInteger(r.f))) return {};
    const s = data.slice().sort((a, b) => a.x - b.x);
    const at = (k) => { let c = 0; for (const r of s) { c += r.f; if (k <= c) return r.x; } return s[s.length - 1].x; };
    const median = (from, len) => (len % 2 ? at(from + (len + 1) / 2) : (at(from + len / 2) + at(from + len / 2 + 1)) / 2);
    const half = Math.floor(n / 2);
    return n === 1 ? { 'Q₁': s[0].x, Med: s[0].x, 'Q₃': s[0].x } : { 'Q₁': median(0, half), Med: median(0, n), 'Q₃': median(n - half, half) };
  }
  function regression(rows, type) {
    const R = REGRESSIONS[type], data = rows.filter((r) => r.f > 0);
    const n = data.reduce((s, r) => s + r.f, 0);
    if (type === 3) {
      if (n < 3) mathErr();
      // Tính quanh giá trị trung bình cho đỡ mất chữ số.
      const mx = data.reduce((s, r) => s + r.x * r.f, 0) / n, S = (i, j) => data.reduce((s, r) => s + (r.x - mx) ** i * r.y ** j * r.f, 0);
      const M = [[S(0, 0), S(1, 0), S(2, 0), S(0, 1)], [S(1, 0), S(2, 0), S(3, 0), S(1, 1)], [S(2, 0), S(3, 0), S(4, 0), S(2, 1)]].map((r) => r.map((v) => real(v)));
      const sol = solveLinear(M);
      if (sol.kind !== 'unique') mathErr();
      const [p, q, c] = sol.x.map((v) => v.re);
      return clean({ a: p - q * mx + c * mx * mx, b: q - 2 * c * mx, c });
    }
    const pts = data.map((r) => ({ x: R.x ? R.x(r.x) : r.x, y: R.y ? R.y(r.y) : r.y, f: r.f }));
    if (n < 2 || pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) mathErr();
    const mx = pts.reduce((s, p) => s + p.x * p.f, 0) / n, my = pts.reduce((s, p) => s + p.y * p.f, 0) / n;
    let xx = 0, yy = 0, xy = 0;
    for (const p of pts) { xx += (p.x - mx) ** 2 * p.f; yy += (p.y - my) ** 2 * p.f; xy += (p.x - mx) * (p.y - my) * p.f; }
    if (!xx) mathErr();
    const b = xy / xx, a = my - b * mx;
    const out = { a: R.a ? R.a(a) : a, b: R.b ? R.b(b) : b };
    if (yy) out.r = Math.max(-1, Math.min(1, xy / Math.sqrt(xx * yy)));
    return clean(out);
  }
  const clean = (o) => { for (const k of Object.keys(o)) { const s = Number(o[k].toPrecision(12)); if (Math.abs(s - o[k]) <= 1e-13 * Math.abs(s)) o[k] = s; if (Math.abs(o[k]) < 1e-14) o[k] = 0; } return o; };
  // Giá trị ước lượng: x̂, ŷ. Bậc hai có hai giá trị x̂₁, x̂₂.
  function estimate(name, v, type, g) {
    const { a, b, c } = g;
    if (name === 'ŷ') return [, , a + b * v, a + b * v + c * v * v, a + b * Math.log(v), a * Math.exp(b * v), a * b ** v, a * v ** b, a + b / v][type];
    if (type === 3) {
      const d = Math.sqrt(b * b - 4 * c * (a - v));
      return (-b + (name === 'x̂₂' ? -d : d)) / (2 * c);
    }
    return [, , (v - a) / b, , Math.exp((v - a) / b), Math.log(v / a) / b, Math.log(v / a) / Math.log(b), (v / a) ** (1 / b), b / (v - a)][type];
  }
  // Hàm tra biến thống kê dùng cho CasioCore (opts.stat).
  function statLookup(rows, type) {
    const s = statistics(rows, type);
    let reg = null;
    const getReg = () => (reg = reg || regression(rows, type));
    return (name, arg, pos) => {
      let v;
      if (name === 'normP') v = round5(phi5(arg.re));
      else if (name === 'normQ') v = round5(Math.abs(phi5(arg.re) - 0.5));
      else if (name === 'normR') v = round5(phi5(-arg.re));
      else if (name === '▸t') { if (type !== 1 || !s['σx']) mathErr(pos); v = (arg.re - s['x̄']) / s['σx']; }
      else if (arg) { if (type === 1) mathErr(pos); v = estimate(name, arg.re, type, getReg()); }
      else if (['a', 'b', 'c', 'r'].includes(name)) v = type === 1 ? undefined : getReg()[name];
      else v = s[name];
      if (v === undefined || !Number.isFinite(v)) mathErr(pos);
      const t = Number(v.toPrecision(14));
      return Core.makeReal(Math.abs(t - v) <= 2e-15 * Math.abs(v) ? t : v);
    };
  }
  const round5 = (x) => Number(x.toFixed(5));
  // P(, Q(, R( của máy chỉ đúng khoảng 5 chữ số: công thức xấp xỉ này cho đúng các ví dụ tr. 131 (0.22296; 0.24521).
  function phi5(t) {
    const z = Math.abs(t), k = 1 / (1 + 0.33267 * z);
    const tail = (Math.exp(-z * z / 2) / SQ2PI) * k * (0.4361836 + k * (-0.1201676 + k * 0.937298));
    return t < 0 ? tail : 1 - tail;
  }

  // ---------------------------------------------------------------- Phân phối (tr. 155-161)
  const SQ2PI = Math.sqrt(2 * Math.PI);
  // Xác suất đuôi trên Q(z) của phân phối chuẩn tắc, giữ độ chính xác tương đối ở phần đuôi.
  function upperTail(z) {
    if (z < 0) return 1 - upperTail(-z);
    const d = Math.exp(-z * z / 2) / SQ2PI;
    if (z < 3) { let t = z, s = z; for (let k = 1; k < 200 && Math.abs(t) > 1e-18; k++) { t *= z * z / (2 * k + 1); s += t; } return 0.5 - d * s; }
    let f = 0;
    for (let k = 200; k > 0; k--) f = k / (z + f); // liên phân số
    return d / (z + f);
  }
  const phi = (z) => upperTail(-z);
  const normalPD = (x, s, m) => { if (!(s > 0)) mathErr(); return Math.exp(-(((x - m) / s) ** 2) / 2) / (s * SQ2PI); };
  function normalCD(lo, hi, s, m) {
    if (!(s > 0)) mathErr();
    const a = (lo - m) / s, b = (hi - m) / s;
    if (a > 0 && b > 0) return upperTail(a) - upperTail(b);
    if (a < 0 && b < 0) return upperTail(-b) - upperTail(-a);
    return a === b ? 0 : (a < b ? 1 : -1) * (1 - upperTail(Math.max(a, b)) - upperTail(-Math.min(a, b)));
  }
  function inverseNormal(area, s, m) {
    if (!(s > 0) || !(area > 0 && area < 1)) mathErr();
    if (area === 0.5) return m;
    const p = Math.min(area, 1 - area);
    let lo = 0, hi = 40;
    for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (upperTail(mid) > p) lo = mid; else hi = mid; }
    return m + s * (area > 0.5 ? 1 : -1) * ((lo + hi) / 2);
  }
  const isCount = (x) => Number.isInteger(x) && x >= 0;
  function binomialPD(x, n, p) {
    if (!isCount(x) || !isCount(n) || x > n || !(p >= 0 && p <= 1)) mathErr();
    if (p === 0) return x === 0 ? 1 : 0;
    if (p === 1) return x === n ? 1 : 0;
    const k = Math.min(x, n - x);
    if (n <= 1000) { let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i; const v = c * p ** x * (1 - p) ** (n - x); if (Number.isFinite(v) && v > 0) return v; }
    let l = x * Math.log(p) + (n - x) * Math.log1p(-p);
    for (let i = 1; i <= k; i++) l += Math.log((n - k + i) / i);
    return Math.exp(l);
  }
  function poissonPD(x, l) {
    if (!isCount(x) || !(l > 0)) mathErr();
    if (x < 150 && l < 500) { let v = Math.exp(-l); for (let i = 1; i <= x; i++) v *= l / i; return v; }
    let g = -l + x * Math.log(l);
    for (let i = 2; i <= x; i++) g -= Math.log(i);
    return Math.exp(g);
  }
  const cumulative = (pd, x) => { if (!isCount(x)) mathErr(); let s = 0; for (let i = 0; i <= x; i++) s += pd(i); return Math.min(1, s); };
  const DISTRIBUTIONS = {
    1: { name: 'Normal PD', params: ['x', 'σ', 'μ'], init: [0, 1, 0], calc: ([x, s, m]) => normalPD(x, s, m), out: 'p' },
    2: { name: 'Normal CD', params: ['Lower', 'Upper', 'σ', 'μ'], init: [0, 0, 1, 0], calc: ([a, b, s, m]) => normalCD(a, b, s, m), out: 'P' },
    3: { name: 'Inverse Normal', params: ['Area', 'σ', 'μ'], init: [0, 1, 0], calc: ([a, s, m]) => inverseNormal(a, s, m), out: 'xInv' },
    4: { name: 'Binomial PD', list: true, params: ['x', 'N', 'p'], init: [0, 0, 0], calc: ([x, n, p]) => binomialPD(x, n, p), out: 'p' },
    5: { name: 'Binomial CD', list: true, params: ['x', 'N', 'p'], init: [0, 0, 0], calc: ([x, n, p]) => { if (x > n) mathErr(); return cumulative((k) => binomialPD(k, n, p), x); }, out: 'P' },
    6: { name: 'Poisson PD', list: true, params: ['x', 'λ'], init: [0, 0], calc: ([x, l]) => poissonPD(x, l), out: 'p' },
    7: { name: 'Poisson CD', list: true, params: ['x', 'λ'], init: [0, 0], calc: ([x, l]) => cumulative((k) => poissonPD(k, l), x), out: 'P' }
  };

  // ---------------------------------------------------------------- Ma trận và véc-tơ (tr. 99-117)
  // Giá trị là số thường của lõi, {mat: [[v]]} hoặc {vct: [v]}.
  const dimErr = (pos) => fail('Dimension ERROR', pos);
  const mapM = (m, f) => m.map((r) => r.map(f));
  function matMul(a, b, pos) {
    if (a[0].length !== b.length) dimErr(pos);
    return a.map((r) => b[0].map((_, j) => r.reduce((s, v, k) => add(s, mul(v, b[k][j], pos), pos), ZERO)));
  }
  const identity = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => (i === j ? ONE : ZERO)));
  function det(m, pos) {
    if (m.length !== m[0].length) dimErr(pos);
    const n = m.length;
    if (n === 1) return m[0][0];
    if (n === 2) return sub(mul(m[0][0], m[1][1]), mul(m[0][1], m[1][0]));
    return m[0].reduce((s, v, j) => {
      const t = mul(v, det(m.slice(1).map((r) => r.filter((_, k) => k !== j))));
      return add(s, j % 2 ? neg(t) : t);
    }, ZERO);
  }
  function inverse(m, pos) {
    const d = det(m, pos), n = m.length;
    const size = Math.max(...m.flat().map((v) => Math.abs(v.re)));
    if (isZero(d, size ** n)) mathErr(pos);
    if (n === 1) return [[div(ONE, d)]];
    return m.map((_, i) => m.map((__, j) => {
      const minor = det(m.filter((___, r) => r !== j).map((r) => r.filter((___, c) => c !== i)));
      return div((i + j) % 2 ? neg(minor) : minor, d);
    }));
  }
  const dot = (a, b, pos) => { if (a.length !== b.length) dimErr(pos); return a.reduce((s, v, i) => add(s, mul(v, b[i])), ZERO); };
  const length = (v) => sqrt(dot(v, v));
  function cross(a, b, pos) {
    if (a.length !== b.length) dimErr(pos);
    const [p, q] = [a, b].map((v) => (v.length === 2 ? [...v, ZERO] : v));
    const m = (i, j) => sub(mul(p[i], q[j]), mul(p[j], q[i]));
    return [m(1, 2), m(2, 0), m(0, 1)];
  }
  const kids = (n) => [n.a, n.b, n.c, ...(n.args || []), ...(n.parts || [])].filter(Boolean);
  const hasArray = (n) => n.k === 'mvar' || (n.k === 'fn' && n.v === 'identity') || kids(n).some(hasArray);

  // Tính cây biểu thức có ma trận/véc-tơ. store: {MatA: [[v]], VctA: [v], ...}
  function evalArray(n, store, opts) {
    const go = (m) => evalArray(m, store, opts), pos = n.pos;
    if (!hasArray(n)) return Core.evalNode(n, opts);
    const both = (f) => {
      const a = go(n.a), b = go(n.b);
      if (a.mat && b.mat) { if (a.mat.length !== b.mat.length || a.mat[0].length !== b.mat[0].length) dimErr(pos); return { mat: a.mat.map((r, i) => r.map((v, j) => f(v, b.mat[i][j]))) }; }
      if (a.vct && b.vct) { if (a.vct.length !== b.vct.length) dimErr(pos); return { vct: a.vct.map((v, i) => f(v, b.vct[i])) }; }
      if (a.mat || a.vct || b.mat || b.vct) mathErr(pos);
      return f(a, b);
    };
    const each = (a, f) => (a.mat ? { mat: mapM(a.mat, f) } : a.vct ? { vct: a.vct.map(f) } : f(a));
    const scalar = (v, p) => { if (v.mat || v.vct) mathErr(p); return v; };
    switch (n.k) {
      case 'mvar': {
        const v = store[n.v];
        if (!v) dimErr(pos); // chưa khai báo kích thước (tr. 188)
        return n.v[0] === 'M' ? { mat: v } : { vct: v };
      }
      case 'paren': return go(n.a);
      case 'neg': return each(go(n.a), neg);
      case '+': return both((a, b) => add(a, b, pos));
      case '-': return both((a, b) => sub(a, b));
      case '*': {
        const a = go(n.a), b = go(n.b);
        if (a.mat && b.mat) return { mat: matMul(a.mat, b.mat, pos) };
        if (a.vct && b.vct) return { vct: cross(a.vct, b.vct, pos) };
        if ((a.mat || a.vct) && (b.mat || b.vct)) mathErr(pos);
        return a.mat || a.vct ? each(a, (v) => mul(v, b, pos)) : each(b, (v) => mul(a, v, pos));
      }
      case '/': { const a = go(n.a), b = scalar(go(n.b), pos); return each(a, (v) => div(v, b, pos)); }
      case 'dot': { const a = go(n.a), b = go(n.b); if (!a.vct || !b.vct) mathErr(pos); return dot(a.vct, b.vct, pos); }
      case 'inv': { const a = go(n.a); if (a.vct) mathErr(pos); return a.mat ? { mat: inverse(a.mat, pos) } : div(ONE, a, pos); }
      case 'pow': {
        const a = go(n.a), e = scalar(go(n.b), pos);
        if (a.vct) mathErr(pos);
        if (!a.mat) return power(a, e, pos);
        if (e.re !== 2 && e.re !== 3 && e.re !== -1) mathErr(pos); // máy chỉ có x², x³, x⁻¹ cho ma trận
        if (a.mat.length !== a.mat[0].length) dimErr(pos);
        if (e.re === -1) return { mat: inverse(a.mat, pos) };
        const sq = matMul(a.mat, a.mat, pos);
        return { mat: e.re === 2 ? sq : matMul(sq, a.mat, pos) };
      }
      case 'fn': {
        const args = n.args.map(go), a = args[0];
        if (n.v === 'det') { if (!a.mat) mathErr(pos); return det(a.mat, pos); }
        if (n.v === 'trn') { if (!a.mat) mathErr(pos); return { mat: a.mat[0].map((_, j) => a.mat.map((r) => r[j])) }; }
        if (n.v === 'identity') { if (![1, 2, 3, 4].includes(a.re)) fail('Argument ERROR', pos); return { mat: identity(a.re) }; }
        if (n.v === 'abs' && a.vct) return length(a.vct);
        if (n.v === 'abs' && a.mat) return each(a, (v) => (v.re < 0 ? neg(v) : v));
        if (n.v === 'unitv') { if (!a.vct) mathErr(pos); const l = length(a.vct); return { vct: a.vct.map((v) => div(v, l, pos)) }; }
        if (n.v === 'vangle') {
          const [u, v] = args;
          if (!u.vct || !v.vct) mathErr(pos);
          const c = div(dot(u.vct, v.vct, pos), mul(length(u.vct), length(v.vct)), pos);
          const lim = c.re > 1 ? ONE : c.re < -1 ? int(-1) : c;
          return Core.evalNode({ k: 'fn', v: 'acos', args: [{ k: 'lit', v: lim }], pos }, opts);
        }
        break;
      }
      default:
    }
    // Hàm số thường có tham số chứa Det(…), |VctA|…: thay các phần đó bằng giá trị.
    const lit = (m) => m && { k: 'lit', v: scalar(go(m), pos), pos: m.pos };
    const copy = { ...n };
    ['a', 'b', 'c'].forEach((k) => { if (copy[k]) copy[k] = lit(copy[k]); });
    if (n.args) copy.args = n.args.map(lit);
    if (n.parts) copy.parts = n.parts.map(lit);
    return Core.evalNode(copy, opts);
  }

  // ---------------------------------------------------------------- Verify (tr. 175-177)
  function verify(stmt, opts) {
    const v = stmt.items.map((n) => Core.evalNode(n, opts));
    return stmt.rels.every((rel, i) => {
      const a = v[i], b = v[i + 1];
      if (rel !== '=' && rel !== '≠' && (a.im || b.im)) mathErr();
      const close = (p, q) => p === q || Math.abs(p - q) <= 1e-13 * Math.max(Math.abs(p), Math.abs(q));
      const eq = close(a.re, b.re) && close(a.im, b.im);
      return { '=': eq, '≠': !eq, '>': !eq && a.re > b.re, '<': !eq && a.re < b.re, '≥': eq || a.re > b.re, '≤': eq || a.re < b.re }[rel];
    });
  }

  // ---------------------------------------------------------------- Base-N (tr. 94-99), số nguyên 32 bit có dấu
  const RADIX = { DEC: 10, HEX: 16, BIN: 2, OCT: 8 };
  const PREFIX = { d: 'DEC', h: 'HEX', b: 'BIN', o: 'OCT' };
  function baseEval(src, base, ans = 0, vars = {}) {
    // Chữ A-F của hệ 16 được ghi ᴬ-ᶠ khi nhập để không trùng biến và tiền tố.
    const re = /\s*(?:(Neg\(|Not\(|and|or|xnor|xor|Ans|[dhbo](?=[0-9ᴬᴮᶜᴰᴱᶠ])|[ABCDEFxyzM])|([0-9ᴬᴮᶜᴰᴱᶠ]+)|([+−×÷()]|\(-\)))/y;
    const toks = [];
    let i = 0;
    while (i < src.length) {
      if (!src.slice(i).trim()) break;
      if (src.startsWith('(-)', i)) { toks.push({ t: 'neg', pos: i }); i += 3; continue; }
      re.lastIndex = i;
      const m = re.exec(src);
      if (!m) fail('Syntax ERROR', i);
      const v = m[1] || m[2] || m[3];
      toks.push({ t: m[2] ? 'num' : PREFIX[v] ? 'prefix' : m[1] && (v === 'Ans' || /^[A-FxyzM]$/.test(v)) ? 'var' : v, v, pos: i });
      i = re.lastIndex;
    }
    toks.push({ t: 'end', pos: src.length });
    let p = 0;
    const cur = () => toks[p], accept = (t) => (toks[p].t === t ? toks[p++] : null);
    const range = (x, pos) => { if (x > 2147483647 || x < -2147483648) mathErr(pos); return x; };
    const number = (tok, b) => {
      const s = tok.v.replace(/[ᴬᴮᶜᴰᴱᶠ]/g, (c) => 'ABCDEF'['ᴬᴮᶜᴰᴱᶠ'.indexOf(c)]), r = RADIX[b];
      if ([...s].some((c) => parseInt(c, 16) >= r)) fail('Syntax ERROR', tok.pos);
      const n = parseInt(s, r);
      if (b === 'DEC') return range(n, tok.pos);
      if (n > 0xffffffff) mathErr(tok.pos);
      return n | 0; // hệ 2, 8, 16: bù hai
    };
    const primary = () => {
      const o = toks[p++];
      if (o.t === 'num') return number(o, base);
      if (o.t === 'prefix') { const n = accept('num'); if (!n) fail('Syntax ERROR', o.pos); return number(n, PREFIX[o.v]); }
      if (o.t === 'var') { const x = Math.trunc(o.v === 'Ans' ? ans : vars[o.v] || 0); return range(x, o.pos); }
      if (o.t === 'neg' || o.t === '−') return range(-primary(), o.pos);
      if (o.t === '(' || o.t === 'Neg(' || o.t === 'Not(') {
        const x = or();
        if (!accept(')') && cur().t !== 'end') fail('Syntax ERROR', cur().pos);
        return o.t === '(' ? x : o.t === 'Neg(' ? range(-x, o.pos) : ~x;
      }
      return fail('Syntax ERROR', o.pos);
    };
    const implicit = () => { let a = primary(); while (['(', 'var', 'prefix', 'Neg(', 'Not('].includes(cur().t)) a = range(a * primary(), cur().pos); return a; };
    const term = () => {
      let a = implicit();
      for (;;) {
        const o = cur();
        if (accept('×')) a = range(a * implicit(), o.pos);
        else if (accept('÷')) { const b = implicit(); if (!b) mathErr(o.pos); a = range(Math.trunc(a / b), o.pos); }
        else return a;
      }
    };
    const sum = () => { let a = term(); for (;;) { const o = cur(); if (accept('+')) a = range(a + term(), o.pos); else if (accept('−')) a = range(a - term(), o.pos); else return a; } };
    const and = () => { let a = sum(); while (accept('and')) a &= sum(); return a; };
    const or = () => {
      let a = and();
      for (;;) { if (accept('or')) a |= and(); else if (accept('xor')) a ^= and(); else if (accept('xnor')) a = ~(a ^ and()); else return a; }
    };
    const r = or();
    if (cur().t !== 'end') fail('Syntax ERROR', cur().pos);
    return r || 0;
  }
  function baseFormat(x, base) {
    if (base === 'DEC') return String(x);
    const s = (x >>> 0).toString(RADIX[base]).toUpperCase();
    return s.padStart({ HEX: 8, BIN: 32, OCT: 11 }[base], '0');
  }

  return {
    solveLinear, polyRoots, distinctRoots, extrema, inequality, inequalityText, ratio, tableXs, valueAt,
    REGRESSIONS, statistics, regression, statLookup, DISTRIBUTIONS, normalCD, inverseNormal,
    evalArray, det, verify, baseEval, baseFormat
  };
});
