/**
 * casio-core.js — Lõi tính toán fx-580VN X (không phụ thuộc giao diện).
 *
 * Chuỗi biểu thức của LCD -> token -> cây cú pháp (AST) -> giá trị.
 * Thứ tự ưu tiên theo bảng trang 183-184 của fx-580VNX_VI.pdf.
 * Không dùng eval / new Function.
 *
 * Mỗi giá trị giữ song song số thực (double) và, khi có thể, dạng chính xác
 * (tổng các a/b·√n, nhân thêm π) để hiển thị phân số, căn thức và bội của π.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CasioCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- Lỗi
  class CasioError extends Error {
    constructor(kind, pos) {
      super(kind);
      this.kind = kind; // 'Math ERROR' | 'Syntax ERROR' | 'Argument ERROR' | 'Time Out'
      this.pos = pos;
    }
  }
  const mathErr = (pos) => { throw new CasioError('Math ERROR', pos); };
  const syntaxErr = (pos) => { throw new CasioError('Syntax ERROR', pos); };
  const argErr = (pos) => { throw new CasioError('Argument ERROR', pos); };

  // ---------------------------------------------------------------- Dạng chính xác
  const EX_LIMIT = 10n ** 30n;
  const babs = (a) => (a < 0n ? -a : a);
  const bgcd = (a, b) => { a = babs(a); b = babs(b); while (b) { const t = a % b; a = b; b = t; } return a; };

  // Tách n = k²·m với m không chứa thừa số chính phương.
  function squareFree(n) {
    if (n > 1000000000000n) return null;
    let m = Number(n), k = 1;
    for (let i = 2; i * i <= m; i++) while (m % (i * i) === 0) { m /= i * i; k *= i; }
    return { k: BigInt(k), m };
  }

  // p: số mũ của π (0 hoặc 1). t: Map(căn n -> [tử, mẫu]).
  class Exact {
    constructor(t, p) { this.t = t; this.p = t.size ? p : 0; }

    static rat(n, d = 1n, p = 0) { return Exact.build([[1, n, d]], p); }

    static build(list, p) {
      const t = new Map();
      for (const [r, n, d] of list) {
        const cur = t.get(r) || [0n, 1n];
        let nn = cur[0] * d + n * cur[1], dd = cur[1] * d;
        if (dd < 0n) { nn = -nn; dd = -dd; }
        const g = bgcd(nn, dd) || 1n;
        nn /= g; dd /= g;
        if (babs(nn) > EX_LIMIT || dd > EX_LIMIT) return null;
        if (nn === 0n) t.delete(r); else t.set(r, [nn, dd]);
      }
      return t.size > 4 ? null : new Exact(t, p);
    }

    list() { return [...this.t].map(([r, [n, d]]) => [r, n, d]); }
    isZero() { return this.t.size === 0; }
    rational() {
      if (this.p) return null;
      if (!this.t.size) return [0n, 1n];
      return this.t.size === 1 && this.t.has(1) ? this.t.get(1) : null;
    }
    integer() { const q = this.rational(); return q && q[1] === 1n ? q[0] : null; }
    num() {
      let s = 0;
      for (const [r, [n, d]] of this.t) s += (Number(n) / Number(d)) * (r === 1 ? 1 : Math.sqrt(r));
      return this.p ? s * Math.PI : s;
    }
    neg() { return new Exact(new Map(this.list().map(([r, n, d]) => [r, [-n, d]])), this.p); }
    add(o) {
      if (this.isZero()) return o;
      if (o.isZero()) return this;
      return this.p === o.p ? Exact.build([...this.list(), ...o.list()], this.p) : null;
    }
    mul(o) {
      const p = this.p + o.p;
      if (this.isZero() || o.isZero()) return Exact.rat(0n);
      if (p > 1) return null;
      const out = [];
      for (const [r1, n1, d1] of this.list()) for (const [r2, n2, d2] of o.list()) {
        const sf = squareFree(BigInt(r1) * BigInt(r2));
        if (!sf) return null;
        out.push([sf.m, n1 * n2 * sf.k, d1 * d2]);
      }
      return Exact.build(out, p);
    }
    inv() {
      if (this.isZero()) return null;
      const L = this.list();
      if (L.length === 1) {
        const [r, n, d] = L[0]; // d/(n√r) = d√r/(n·r)
        const e = Exact.build([[r, d, n * BigInt(r)]], 0);
        if (e) e.p = -this.p;
        return e;
      }
      if (L.length === 2 && !this.p) {
        const conj = Exact.build([L[0], [L[1][0], -L[1][1], L[1][2]]], 0);
        const den = conj && this.mul(conj);
        const q = den && den.rational();
        return q ? conj.mul(Exact.rat(q[1], q[0])) : null;
      }
      return null;
    }
    div(o) {
      const i = o.inv();
      if (!i) return null;
      const p = this.p + i.p;
      if (this.isZero()) return this;
      if (p < 0 || p > 1) return null;
      const a = new Exact(this.t, 0), b = new Exact(i.t, 0), m = a.mul(b);
      return m && new Exact(m.t, p);
    }
    sqrt() {
      const q = this.rational();
      if (!q || q[0] < 0n) return null;
      if (q[0] === 0n) return this;
      const sf = squareFree(q[0] * q[1]);
      return sf && Exact.build([[sf.m, sf.k, q[1]]], 0);
    }
    pow(n) { // n: số nguyên JS
      if (Math.abs(n) > 400) return null;
      let base = n < 0 ? this.inv() : this, e = Math.abs(n), r = Exact.rat(1n);
      if (!base || base.p < 0) return null;
      while (e && r) {
        if (e & 1) r = r.mul(base);
        e >>= 1;
        if (e) { base = base.mul(base); if (!base) return null; }
      }
      return r;
    }
  }

  // ---------------------------------------------------------------- Giá trị
  // {re, im, ex, exi, dms, pol}. ex/exi là dạng chính xác của phần thực/ảo (hoặc null).
  const fix = (x, pos) => {
    if (!Number.isFinite(x) || Math.abs(x) >= 1e100) mathErr(pos);
    return Math.abs(x) < 1e-99 ? 0 : x;
  };
  function real(x, pos) { return { re: fix(x, pos), im: 0, ex: null, exi: null }; }
  function exact(ex, pos) { return { re: fix(ex.num(), pos), im: 0, ex, exi: null }; }
  function from(x, ex, pos) { return ex ? exact(ex, pos) : real(x, pos); }
  function cplx(re, im, ex, exi, pos) {
    const v = { re: fix(ex ? ex.num() : re, pos), im: fix(exi ? exi.num() : im, pos), ex: ex || null, exi: exi || null };
    if (v.im === 0) v.exi = null;
    return v;
  }
  const ZERO = Exact.rat(0n), ONE = Exact.rat(1n);
  const imEx = (v) => (v.im === 0 ? ZERO : v.exi);

  // Cộng có khử sai số triệt tiêu (máy thật giữ 15 chữ số).
  const addNum = (a, b) => { const r = a + b; return Math.abs(r) < 1e-14 * Math.max(Math.abs(a), Math.abs(b)) ? 0 : r; };

  function decToExact(s) {
    const [i, f = ''] = s.split('.');
    if (i.length + f.length > 28) return null;
    return Exact.rat(BigInt((i + f) || '0'), 10n ** BigInt(f.length));
  }
  function numToExact(x) {
    if (Number.isInteger(x) && Math.abs(x) < 1e15) return Exact.rat(BigInt(x));
    return null;
  }

  const add = (a, b, pos) => {
    const v = cplx(addNum(a.re, b.re), addNum(a.im, b.im), a.ex && b.ex && a.ex.add(b.ex),
      (a.im || b.im) && imEx(a) && imEx(b) ? imEx(a).add(imEx(b)) : null, pos);
    if (a.dms && b.dms) v.dms = true;
    return v;
  };
  const neg = (a) => ({ ...a, re: -a.re || 0, im: -a.im || 0, ex: a.ex && a.ex.neg(), exi: a.exi && a.exi.neg() });
  const mul = (a, b, pos) => {
    let v;
    if (!a.im && !b.im) v = from(a.re * b.re, a.ex && b.ex && a.ex.mul(b.ex), pos);
    else {
      const A = a.ex, B = imEx(a), C = b.ex, D = imEx(b);
      let ex = null, exi = null;
      if (A && B && C && D) {
        const ac = A.mul(C), bd = B.mul(D), ad = A.mul(D), bc = B.mul(C);
        ex = ac && bd && ac.add(bd.neg());
        exi = ad && bc && ad.add(bc);
      }
      v = cplx(addNum(a.re * b.re, -a.im * b.im), addNum(a.re * b.im, a.im * b.re), ex, exi, pos);
    }
    if (!!a.dms !== !!b.dms) v.dms = true;
    return v;
  };
  const div = (a, b, pos) => {
    if (b.re === 0 && b.im === 0) mathErr(pos);
    let v;
    if (!b.im) {
      if (!a.im) v = from(a.re / b.re, a.ex && b.ex && a.ex.div(b.ex), pos);
      else v = cplx(a.re / b.re, a.im / b.re, a.ex && b.ex && a.ex.div(b.ex), a.exi && b.ex && a.exi.div(b.ex), pos);
    } else {
      const m2 = b.re * b.re + b.im * b.im;
      const exm = b.ex && b.exi && b.ex.mul(b.ex) && b.exi.mul(b.exi) && b.ex.mul(b.ex).add(b.exi.mul(b.exi));
      const n = mul(a, { ...b, im: -b.im, exi: b.exi && b.exi.neg() }, pos);
      v = cplx(n.re / m2, n.im / m2, n.ex && exm && n.ex.div(exm), imEx(n) && exm && imEx(n).div(exm), pos);
    }
    if (a.dms && !b.dms) v.dms = true;
    return v;
  };
  const needReal = (v, pos) => { if (v.im) mathErr(pos); return v; };
  const asInt = (v, pos, err = mathErr) => {
    needReal(v, pos);
    const r = Math.round(v.re);
    if (Math.abs(v.re - r) > 1e-10 * Math.max(1, Math.abs(r))) err(pos);
    return r;
  };

  // Phân số gần đúng p/q của x (dùng cho số mũ và kết quả tích phân...).
  function nearRational(x, maxDen, tol) {
    let a = Math.abs(x), h0 = 0, h1 = 1, k0 = 1, k1 = 0, b = a;
    for (let i = 0; i < 24; i++) {
      const f = Math.floor(b);
      [h0, h1] = [h1, f * h1 + h0];
      [k0, k1] = [k1, f * k1 + k0];
      if (k1 > maxDen || h1 > 1e15) return null;
      if (Math.abs(a - h1 / k1) <= tol * Math.max(a, 1e-300)) return [x < 0 ? -h1 : h1, k1];
      if (b === f) return null;
      b = 1 / (b - f);
    }
    return null;
  }

  function power(a, b, pos) {
    needReal(b, pos);
    const bi = Math.round(b.re), isInt = Math.abs(b.re - bi) < 1e-12 * Math.max(1, Math.abs(bi));
    if (a.im) {
      if (!isInt || Math.abs(bi) >= 1e10) mathErr(pos);
      if (Math.abs(bi) <= 400) {
        let r = exact(ONE), base = bi < 0 ? div(exact(ONE), a, pos) : a, e = Math.abs(bi);
        while (e) { if (e & 1) r = mul(r, base, pos); e >>= 1; if (e) base = mul(base, base, pos); }
        return r;
      }
      const m = Math.pow(Math.hypot(a.re, a.im), bi), t = Math.atan2(a.im, a.re) * bi;
      return cplx(m * Math.cos(t), m * Math.sin(t), null, null, pos);
    }
    if (a.re === 0) { if (b.re <= 0) mathErr(pos); return exact(ZERO); }
    if (isInt) return from(Math.pow(a.re, bi), a.ex && a.ex.pow(bi), pos);
    const q = b.ex && b.ex.rational() ? b.ex.rational().map(Number) : nearRational(b.re, 999, 1e-13);
    return ratPower(a, b.re, q, pos);
  }

  // a^(n/d); cơ số âm chỉ hợp lệ khi mẫu lẻ.
  function ratPower(a, y, q, pos) {
    let sign = 1;
    if (a.re < 0) {
      if (!q || q[1] % 2 === 0) mathErr(pos);
      if (q[0] % 2 !== 0) sign = -1;
    }
    let ex = null;
    const r = a.ex && a.ex.rational();
    if (r && q && q[1] <= 60 && Math.abs(q[0]) <= 60) {
      const root = (n) => { // căn nguyên bậc q[1]
        const g = BigInt(Math.round(Math.pow(Number(n), 1 / q[1])));
        return g ** BigInt(q[1]) === n ? g : null;
      };
      const n = root(babs(r[0])), d = root(r[1]);
      if (n !== null && d !== null) ex = Exact.rat(n, d).pow(q[0]);
      else if (q[1] === 2) { const s = Exact.rat(babs(r[0]), r[1]).sqrt(); ex = s && s.pow(q[0]); }
      if (ex && sign < 0) ex = ex.neg();
    }
    return from(sign * Math.pow(Math.abs(a.re), y), ex, pos);
  }

  function nthRoot(n, a, pos) {
    needReal(n, pos); needReal(a, pos);
    if (n.re === 0) mathErr(pos);
    if (a.re === 0) { if (n.re < 0) mathErr(pos); return exact(ZERO); }
    const nq = n.ex && n.ex.rational() ? n.ex.rational().map(Number) : nearRational(n.re, 999, 1e-13);
    const q = nq ? (nq[0] < 0 ? [-nq[1], -nq[0]] : [nq[1], nq[0]]) : null;
    if (q && q[0] === 1 && q[1] === 3) {
      const e = ratPower(a, 1 / 3, q, pos);
      return e.ex ? e : real(Math.cbrt(a.re), pos);
    }
    return ratPower(a, 1 / n.re, q, pos);
  }

  function sqrt(a, pos) {
    needReal(a, pos);
    if (a.re < 0) mathErr(pos);
    return from(Math.sqrt(a.re), a.ex && a.ex.sqrt(), pos);
  }
  function modulus(a, pos) {
    if (!a.im) return a.re < 0 ? neg(a) : a;
    const A = a.ex && a.ex.mul(a.ex), B = a.exi && a.exi.mul(a.exi), s = A && B && A.add(B);
    return from(Math.hypot(a.re, a.im), s && s.sqrt(), pos);
  }

  // ---------------------------------------------------------------- Lượng giác
  const E = (...l) => Exact.build(l.map(([r, n, d]) => [r, BigInt(n), BigInt(d)]), 0);
  const SIN15 = [ // sin(15°·k), k = 0..6
    ZERO, E([6, 1, 4], [2, -1, 4]), E([1, 1, 2]), E([2, 1, 2]), E([3, 1, 2]), E([6, 1, 4], [2, 1, 4]), ONE
  ];
  const TAN15 = [ZERO, E([1, 2, 1], [3, -1, 1]), E([3, 1, 3]), ONE, E([3, 1, 1]), E([1, 2, 1], [3, 1, 1]), null];
  const sinK = (k) => {
    k = ((k % 24) + 24) % 24;
    if (k >= 12) return sinK(k - 12).neg();
    return SIN15[k > 6 ? 12 - k : k];
  };
  const HALF = { DEG: 180, RAD: Math.PI, GRA: 200 };

  // Trả về k nếu góc đúng bằng k·15°.
  function angleK(v, mode) {
    if (v.ex) {
      let q;
      if (v.ex.isZero()) return 0;
      if (mode === 'RAD') q = v.ex.p === 1 && v.ex.t.size === 1 && v.ex.t.get(1) ? [v.ex.t.get(1)[0] * 12n, v.ex.t.get(1)[1]] : null;
      else { q = v.ex.rational(); if (q) q = mode === 'DEG' ? [q[0], q[1] * 15n] : [q[0] * 3n, q[1] * 50n]; }
      if (q) return q[0] % q[1] === 0n ? Number((q[0] / q[1]) % 24n) : null;
    }
    const k = (v.re / HALF[mode]) * 12, r = Math.round(k);
    return Math.abs(k - r) <= 1e-14 * Math.max(1, Math.abs(r)) ? r % 24 : null;
  }
  function trig(fn, v, ctx, pos) {
    needReal(v, pos);
    const mode = ctx.angle;
    const lim = { DEG: 9e9, RAD: 157079632.7, GRA: 1e10 }[mode];
    if (Math.abs(v.re) >= lim) mathErr(pos);
    const k = angleK(v, mode);
    if (k !== null) {
      if (fn === 'sin') return exact(sinK(k));
      if (fn === 'cos') return exact(sinK(k + 6));
      const m = ((k % 12) + 12) % 12;
      if (m === 6) mathErr(pos);
      return exact(m > 6 ? TAN15[12 - m].neg() : TAN15[m]);
    }
    const full = 2 * HALF[mode];
    const rad = mode === 'RAD' ? v.re : ((v.re % full) / HALF[mode]) * Math.PI;
    return real(Math[fn](rad), pos);
  }
  function invTrig(fn, v, ctx, pos) {
    needReal(v, pos);
    if (fn !== 'atan' && Math.abs(v.re) > 1) mathErr(pos);
    const rad = Math[fn](v.re);
    const k = Math.round((rad / Math.PI) * 12);
    if (Math.abs(rad - (k * Math.PI) / 12) < 3e-15) {
      const K = BigInt(k);
      return exact(ctx.angle === 'DEG' ? Exact.rat(15n * K) : ctx.angle === 'GRA' ? Exact.rat(50n * K, 3n) : Exact.rat(K, 12n, 1), pos);
    }
    return real(fromRad(rad, ctx), pos);
  }
  const fromRad = (r, ctx) => (r / Math.PI) * HALF[ctx.angle];
  const toRad = (x, ctx) => (x / HALF[ctx.angle]) * Math.PI;
  // Góc của điểm (x, y) theo đơn vị hiện tại, khoảng (-180°, 180°].
  function argOf(v, ctx, pos) {
    if (!v.re && !v.im) mathErr(pos);
    const rad = Math.atan2(v.im, v.re), k = Math.round((rad / Math.PI) * 12);
    if (Math.abs(rad - (k * Math.PI) / 12) < 3e-15) {
      const K = BigInt(k);
      return exact(ctx.angle === 'DEG' ? Exact.rat(15n * K) : ctx.angle === 'GRA' ? Exact.rat(50n * K, 3n) : Exact.rat(K, 12n, 1), pos);
    }
    return real(fromRad(rad, ctx), pos);
  }
  function polar(r, th, ctx, pos) {
    const c = trig('cos', th, ctx, pos), s = trig('sin', th, ctx, pos);
    return { x: mul(r, c, pos), y: mul(r, s, pos) };
  }
  // Đổi góc có đơn vị ghi kèm (° ʳ ᵍ) sang đơn vị đang dùng.
  function angleUnit(v, unit, ctx, pos) {
    if (unit === ctx.angle) return v;
    const f = { DEG: Exact.rat(1n, 180n), GRA: Exact.rat(1n, 200n), RAD: null };
    const turn = unit === 'RAD' ? div(v, exact(Exact.rat(1n, 1n, 1)), pos) : mul(v, exact(f[unit]), pos);
    return mul(turn, exact(ctx.angle === 'RAD' ? Exact.rat(1n, 1n, 1) : Exact.rat(ctx.angle === 'DEG' ? 180n : 200n)), pos);
  }

  // ---------------------------------------------------------------- Tổ hợp
  function factorial(v, pos) {
    const n = asInt(v, pos);
    if (n < 0 || n > 69) mathErr(pos);
    let b = 1n;
    for (let i = 2n; i <= BigInt(n); i++) b *= i;
    return from(Number(b), b < EX_LIMIT ? Exact.rat(b) : null, pos);
  }
  function permComb(a, b, comb, pos) {
    const n = asInt(a, pos);
    let r = asInt(b, pos);
    if (n < 0 || r < 0 || r > n || n >= 1e10) mathErr(pos);
    if (comb) r = Math.min(r, n - r);
    let num = 1n;
    for (let i = 0; i < r; i++) {
      num *= BigInt(n - i);
      if (comb) num /= BigInt(i + 1);
      if (num >= 10n ** 100n) mathErr(pos);
    }
    return from(Number(num), num < EX_LIMIT ? Exact.rat(num) : null, pos);
  }

  // ---------------------------------------------------------------- Hằng số & đổi đơn vị (trang 81-90)
  const CONSTANTS = {
    'c_0': 299792458, 'ε_0': 8.854187817e-12, 'μ_0': 1.2566370614e-6, 'Z_0': 376.730313461,
    'G': 6.67408e-11, 'l_P': 1.616229e-35, 'm_P': 2.17647e-8, 't_P': 5.39116e-44,
    'h': 6.62607004e-34, 'ℏ': 1.0545718e-34,
    'μ_B': 9.274009994e-24, 'e_const': 1.6021766208e-19, 'Φ_0': 2.067833831e-15, 'G_0': 7.748091731e-5,
    'K_J-90': 483597.9e9, 'K_J': 483597.8525e9, 'R_K-90': 25812.807, 'R_K': 25812.8074555,
    'm_p': 1.672621898e-27, 'm_n': 1.674927471e-27, 'm_e': 9.10938356e-31, 'm_μ': 1.883531594e-28,
    'a_0': 5.2917721067e-11, 'R_∞': 10973731.568508, 'α': 7.2973525664e-3, 'r_e': 2.8179403227e-15,
    'λ_Cp': 1.32140985396e-15, 'λ_Cn': 1.31959090481e-15, 'λ_C': 2.4263102367e-12, 'γ_p': 2.6752219e8,
    'μ_N': 5.050783699e-27, 'μ_p': 1.4106067873e-26, 'μ_n': -9.662365e-27, 'μ_μ': -4.49044826e-26, 'μ_e': -9.28476462e-24, 'm_τ': 3.16747e-27,
    'u': 1.66053904e-27, 'F_const': 96485.33289, 'N_A': 6.022140857e23, 'k': 1.38064852e-23,
    'V_m': 0.022710947, 'R': 8.3144598, 'c_1': 3.74177179e-16, 'c_2': 0.0143877736, 'σ': 5.670367e-8,
    'g': 9.80665, 'atm': 101325, 't': 273.15
  };
  const q = (n, d = 1) => (v, pos) => mul(v, exact(Exact.rat(BigInt(n), BigInt(d))), pos);
  const f = (k) => (v, pos) => real(v.re * k, pos);
  const CONVERSIONS = {
    'in▶cm': q(254, 100), 'cm▶in': q(50, 127), 'ft▶m': q(3048, 10000), 'm▶ft': q(1250, 381),
    'yd▶m': q(9144, 10000), 'm▶yd': q(1250, 1143), 'mile▶km': q(1609344, 1000000), 'km▶mile': f(0.62137119223733),
    'n mile▶m': q(1852), 'm▶n mile': q(1, 1852), 'pc▶km': f(3.085678e13), 'km▶pc': f(3.24077885e-14),
    'acre▶m²': q(4046856, 1000), 'm²▶acre': f(0.0002471054073), 'ha▶m²': q(10000), 'm²▶ha': q(1, 10000),
    'gal▶L': q(3785412, 1000000), 'L▶gal': f(0.26417203373), 'galUK▶L': q(454609, 100000), 'L▶galUK': f(0.2199692483),
    'pt▶L': f(0.473176473), 'L▶pt': f(1 / 0.473176473),
    'oz▶g': q(2834952, 100000), 'g▶oz': f(0.03527396584), 'lb▶kg': q(4535924, 10000000), 'kg▶lb': f(2.204622476),
    'km/h▶m/s': q(10, 36), 'm/s▶km/h': q(36, 10),
    'atm▶Pa': q(101325), 'Pa▶atm': f(1 / 101325), 'mmHg▶Pa': q(1333224, 10000), 'Pa▶mmHg': f(0.00750061505),
    'kgf/cm²▶Pa': q(980665, 10), 'Pa▶kgf/cm²': f(1.019716213e-5),
    'lbf/in²▶kPa': q(6894757, 1000000), 'kPa▶lbf/in²': f(0.1450377439), 'bar▶Pa': q(100000), 'Pa▶bar': q(1, 100000),
    'kgf·m▶J': q(980665, 100000), 'J▶kgf·m': f(0.1019716213), 'J▶cal': f(0.2389029576), 'cal▶J': q(41858, 10000),
    'hp▶kW': q(7457, 10000), 'kW▶hp': f(1.341021859),
    '°F▶°C': (v, pos) => div(add(v, exact(Exact.rat(-32n)), pos), exact(Exact.rat(9n, 5n)), pos),
    '°C▶°F': (v, pos) => add(mul(v, exact(Exact.rat(9n, 5n)), pos), exact(Exact.rat(32n)), pos),
    '°C▶K': (v, pos) => add(v, exact(Exact.rat(27315n, 100n)), pos),
    'K▶°C': (v, pos) => add(v, exact(Exact.rat(-27315n, 100n)), pos)
  };
  const ENG = { '‹m›': -3, '‹μ›': -6, '‹n›': -9, '‹p›': -12, '‹f›': -15, '‹k›': 3, '‹M›': 6, '‹G›': 9, '‹T›': 12, '‹P›': 15, '‹E›': 18 };

  // ---------------------------------------------------------------- Tách từ
  const FUNCS = {
    'sinh⁻¹(': 'asinh', 'cosh⁻¹(': 'acosh', 'tanh⁻¹(': 'atanh', 'sin⁻¹(': 'asin', 'cos⁻¹(': 'acos', 'tan⁻¹(': 'atan',
    'sinh(': 'sinh', 'cosh(': 'cosh', 'tanh(': 'tanh', 'sin(': 'sin', 'cos(': 'cos', 'tan(': 'tan',
    'ln(': 'ln', 'log(': 'log', '√(': 'sqrt', '∛(': 'cbrt', 'Abs(': 'abs', 'Rnd(': 'rnd', 'Intg(': 'intg', 'Int(': 'int',
    'GCD(': 'gcd', 'LCM(': 'lcm', 'gcd(': 'gcd', 'lcm(': 'lcm', 'Pol(': 'pol', 'Rec(': 'rec', 'RanInt#(': 'ranint', 'RanInt(': 'ranint',
    'Conjg(': 'conj', 'Conj(': 'conj', 'Arg(': 'arg', 'ReP(': 'rep', 'ImP(': 'imp',
    '∫(': 'int3', 'd/dx(': 'diff2', '∑(': 'sum3', 'Σ(': 'sum3', '∏(': 'prod3'
  };
  const ARITY = { gcd: [2, 2], lcm: [2, 2], pol: [2, 2], rec: [2, 2], ranint: [2, 2], log: [1, 2], int3: [3, 4], diff2: [2, 3], sum3: [3, 3], prod3: [3, 3] };
  const TEMPLATES = {
    '\\mixedfrac': 3, '\\frac': 2, '\\int': 3, '\\sum': 3, '\\prod': 3, '\\diff': 2, '\\logbase': 2,
    '\\nthroot': 2, '\\cbrt': 1, '\\sqrt': 1, '\\abs': 1, '\\recurring': 1
  };
  const OPS = {
    '(-)': 'neg', '÷R': 'divr', 'nPr': 'npr', 'nCr': 'ncr', '^(-1)': 'inv', '^2': 'sqr', '^3': 'cube', '^(': 'pow(', '^{': 'pow{', '^': 'pow',
    '+': '+', '−': '-', '–': '-', '—': '-', '-': '-', '×': '*', '*': '*', '⋅': '*', '÷': '/', '/': '/',
    '⌟': 'bar', '∠': 'ang', '!': '!', '%': '%', '°': 'dms', 'ᵒ': 'deg', 'ʳ': 'rad', 'ᵍ': 'gra',
    '▶a+bi': 'torect', '▶r∠θ': 'topol',
    '(': '(', ')': ')', '{': '{', '}': '}', ',': ',', ':': ':', '=': '='
  };
  const NAMES = { 'PreAns': 'PreAns', 'Ans': 'Ans', 'Ran#': 'ran', 'π': 'pi', 'e': 'e', 'i': 'i', '⏨': 'ten' };
  const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'x', 'y', 'z', 'M'];
  const CONST_ALIASES = { 'c₀': 'c_0', 'ε₀': 'ε_0', 'μ₀': 'μ_0', 'Z₀': 'Z_0', 'Φ₀': 'Φ_0', 'G₀': 'G_0', 'a₀': 'a_0', 'c₁': 'c_1', 'c₂': 'c_2' };

  // Ký hiệu của phương thức Matrix, Vector, Statistics và Verify. Lõi chỉ phân tích cú pháp;
  // phần tính nằm ở casio-modes.js. Tên biến thống kê được bọc ⟦ ⟧ để không trùng biến A, x, n...
  const MATRIX_NAMES = ['MatAns', 'MatA', 'MatB', 'MatC', 'MatD', 'VctAns', 'VctA', 'VctB', 'VctC', 'VctD'];
  Object.assign(FUNCS, { 'Det(': 'det', 'Trn(': 'trn', 'Identity(': 'identity', 'Angle(': 'vangle', 'UnitV(': 'unitv', '⟦P⟧(': 'normP', '⟦Q⟧(': 'normQ', '⟦R⟧(': 'normR' });
  Object.assign(ARITY, { vangle: [2, 2] });
  const RELATIONS = { '=': '=', '≠': '≠', '>': '>', '<': '<', '≥': '≥', '≤': '≤' };
  const STAT_NAMES = ['Σx²y', 'Σx²', 'Σx³', 'Σx⁴', 'Σxy', 'Σx', 'Σy²', 'Σy', 'x̄', 'ȳ', 'σ²x', 'σ²y', 's²x', 's²y', 'σx', 'σy', 'sx', 'sy',
    'min(x)', 'max(x)', 'min(y)', 'max(y)', 'Q₁', 'Med', 'Q₃', 'n', 'a', 'b', 'c', 'r'];
  const STAT_POSTFIX = ['x̂₁', 'x̂₂', 'x̂', 'ŷ', '▸t'];

  const LEX = [];
  MATRIX_NAMES.forEach((s) => LEX.push([s, 'mvar', s]));
  STAT_NAMES.forEach((s) => LEX.push([`⟦${s}⟧`, 'stat', s]));
  STAT_POSTFIX.forEach((s) => LEX.push([`⟦${s}⟧`, 'statpost', s]));
  ['≠', '>', '<', '≥', '≤'].forEach((s) => LEX.push([s, s]));
  LEX.push(['•', 'dot'], ['ˣ√(', 'xroot']);
  Object.keys(CONVERSIONS).forEach((s) => LEX.push([s, 'conv', s]));
  Object.keys(FUNCS).forEach((s) => LEX.push([s, 'func', FUNCS[s]]));
  Object.keys(TEMPLATES).forEach((s) => LEX.push([s, 'tpl', s.slice(1)]));
  Object.keys(OPS).forEach((s) => LEX.push([s, OPS[s]]));
  Object.keys(NAMES).forEach((s) => LEX.push([s, 'name', NAMES[s]]));
  Object.keys(CONSTANTS).forEach((s) => LEX.push([s, 'const', s]));
  Object.keys(CONST_ALIASES).forEach((s) => LEX.push([s, 'const', CONST_ALIASES[s]]));
  Object.keys(ENG).forEach((s) => LEX.push([s, 'eng', ENG[s]]));
  VARS.forEach((s) => LEX.push([s, 'var', s]));
  LEX.push(['X', 'var', 'x'], ['Y', 'var', 'y']);
  LEX.sort((a, b) => b[0].length - a[0].length);
  const LEX_BY_CHAR = new Map();
  for (const l of LEX) { const c = l[0][0]; if (!LEX_BY_CHAR.has(c)) LEX_BY_CHAR.set(c, []); LEX_BY_CHAR.get(c).push(l); }

  const NUM_RE = /(?:\d+\.?\d*|\.\d*)/y;
  function tokenize(src) {
    const out = [];
    let i = 0;
    while (i < src.length) {
      if (src[i] === ' ') { i++; continue; }
      NUM_RE.lastIndex = i;
      const m = NUM_RE.exec(src);
      if (m) { out.push({ t: 'num', v: m[0], pos: i }); i += m[0].length; continue; }
      const hit = (LEX_BY_CHAR.get(src[i]) || []).find((l) => src.startsWith(l[0], i));
      if (!hit) syntaxErr(i);
      out.push({ t: hit[1], v: hit[2], pos: i, len: hit[0].length });
      i += hit[0].length;
    }
    out.push({ t: 'end', pos: src.length });
    return out;
  }

  // Độ dài của ký hiệu ngay trước / ngay sau vị trí con trỏ, để di chuyển và xóa trọn ký hiệu.
  const MULTI = [...LEX.map((l) => l[0]).filter((s) => s.length > 1 && !s.includes('{') && s[0] !== '\\'), ' nPr ', ' nCr ', '^2', '^3']
    .sort((a, b) => b.length - a.length);
  const tokenLenBefore = (s, p) => { const t = MULTI.find((x) => s.endsWith(x, p)); return t ? t.length : (p > 0 ? 1 : 0); };
  const tokenLenAfter = (s, p) => { const t = MULTI.find((x) => s.startsWith(x, p)); return t ? t.length : (p < s.length ? 1 : 0); };

  // ---------------------------------------------------------------- Phân tích cú pháp
  const STARTS = new Set(['num', 'func', 'tpl', 'name', 'const', 'var', 'mvar', 'stat', '(']);

  class Parser {
    constructor(src, opts) { this.toks = tokenize(src); this.i = 0; this.opts = opts; this.noCalculus = 0; this.marks = []; }
    get cur() { return this.toks[this.i]; }
    next() { return this.toks[this.i++]; }
    is(t) { return this.cur.t === t; }
    accept(t) { return this.is(t) ? this.next() : null; }
    // Chỉ được bỏ ngoặc đóng ở cuối phép tính hoặc cuối một ô nhập.
    closeParen() { if (!this.accept(')') && !this.is('end') && !this.is('}') && !this.is(':') && !this.is('=')) syntaxErr(this.cur.pos); }

    program() {
      const stmts = [];
      do {
        const start = this.cur.pos;
        let l = this.expr();
        if (this.is('torect') || this.is('topol')) { const o = this.next(); if (!this.opts.complex) syntaxErr(o.pos); l = { k: 'fmt', a: l, v: o.t, pos: o.pos }; }
        let s = { type: 'expr', e: l };
        if (this.opts.verify) s = this.chain(l);
        else if (this.accept('=')) {
          const r = this.expr();
          s = l.k === 'var' ? { type: 'assign', name: l.v, e: r, l, r } : { type: 'rel', l, r };
        }
        s.start = start; s.end = this.cur.pos;
        stmts.push(s);
      } while (this.accept(':'));
      if (!this.is('end')) syntaxErr(this.cur.pos);
      stmts.marks = this.marks;
      return stmts;
    }
    // Phương thức Verify: một hoặc nhiều dấu so sánh cùng chiều (tr. 175-177).
    chain(first) {
      const items = [first], rels = [], starts = [0];
      while (RELATIONS[this.cur.t]) {
        const o = this.next();
        const dir = (t) => ('>≥'.includes(t) ? 1 : '<≤'.includes(t) ? -1 : t === '≠' ? 2 : 0);
        if (rels.length && (rels.some((t) => t === '≠') || o.t === '≠' || rels.some((t) => dir(t) && dir(o.t) && dir(t) !== dir(o.t)))) syntaxErr(o.pos);
        rels.push(o.t);
        starts.push(this.cur.pos);
        items.push(this.expr());
      }
      if (!rels.length) syntaxErr(this.cur.pos);
      return { type: 'verify', items, rels, starts };
    }
    expr() {
      let a = this.term();
      while (this.is('+') || this.is('-')) { const o = this.next(); a = { k: o.t, a, b: this.term(), pos: o.pos }; }
      return a;
    }
    term() {
      let a = this.dot();
      while (this.is('*') || this.is('/') || this.is('divr')) {
        const o = this.next(), from = this.cur.pos, b = this.dot();
        if (o.t === '/' && b.implied) this.marks.push([from, this.toks[this.i - 1].pos + (this.toks[this.i - 1].len || this.toks[this.i - 1].v.length)]);
        a = { k: o.t, a, b, pos: o.pos };
      }
      return a;
    }
    dot() { // tích vô hướng, ưu tiên hơn × ÷ (tr. 183)
      let a = this.perm();
      while (this.is('dot')) { const o = this.next(); a = { k: 'dot', a, b: this.perm(), pos: o.pos }; }
      return a;
    }
    perm() {
      let a = this.implicit();
      while (this.is('npr') || this.is('ncr') || this.is('ang')) {
        const o = this.next();
        if (o.t === 'ang' && !this.opts.complex) syntaxErr(o.pos);
        a = { k: o.t, a, b: this.implicit(), pos: o.pos };
      }
      return a;
    }
    implicit() {
      let a = this.conv();
      while (STARTS.has(this.cur.t)) {
        const pos = this.cur.pos;
        if (this.is('num')) { // "2 3" không hợp lệ, nhưng ")3" hoặc "π3" là nhân ngầm
          const p = this.toks[this.i - 1];
          if (p.t === 'num' || p.t === 'dms') syntaxErr(pos);
        }
        a = { k: '*', a, b: this.conv(), pos, implied: true };
      }
      return a;
    }
    conv() {
      let a = this.unary();
      while (this.is('conv')) { const o = this.next(); a = { k: 'conv', a, v: o.v, pos: o.pos }; }
      return a;
    }
    unary() {
      const o = this.accept('neg') || this.accept('-');
      if (o) return { k: 'neg', a: this.unary(), pos: o.pos };
      const p = this.accept('+');
      return p ? this.unary() : this.fraction();
    }
    fraction() { // a⌟b hoặc a⌟b⌟c (nhập theo dòng)
      const a = this.postfix(), pos = this.cur.pos;
      if (!this.accept('bar')) return a;
      const b = this.postfix();
      if (!this.accept('bar')) return { k: '/', a, b, pos };
      return { k: 'mixed', a, b, c: this.postfix(), pos };
    }
    postfix() {
      let a = this.primary();
      for (;;) {
        const o = this.cur;
        if (o.t === 'pow(') { this.next(); const b = this.expr(); this.closeParen(); a = { k: 'pow', a, b, pos: o.pos }; }
        else if (o.t === 'pow{') { this.next(); const b = this.expr(); if (!this.accept('}')) syntaxErr(this.cur.pos); a = { k: 'pow', a, b, pos: o.pos }; }
        else if (o.t === 'sqr' || o.t === 'cube') { this.next(); a = { k: 'pow', a, b: { k: 'lit', v: exact(Exact.rat(o.t === 'sqr' ? 2n : 3n)) }, pos: o.pos }; }
        else if (o.t === 'pow') { this.next(); const m = this.accept('neg') || this.accept('-'); const b = this.primary(); a = { k: 'pow', a, b: m ? { k: 'neg', a: b, pos: m.pos } : b, pos: o.pos }; }
        else if (o.t === 'xroot') { this.next(); const b = this.expr(); this.closeParen(); a = { k: 'root', a, b, pos: o.pos }; }
        else if (o.t === 'inv') { this.next(); a = { k: 'inv', a, pos: o.pos }; }
        else if (o.t === '!' || o.t === '%' || o.t === 'eng' || o.t === 'deg' || o.t === 'rad' || o.t === 'gra' || o.t === 'statpost') { this.next(); a = { k: o.t, a, v: o.v, pos: o.pos }; }
        else if (o.t === 'dms') {
          const parts = [a];
          this.next();
          while (parts.length < 3 && (this.is('num') || this.is('('))) { parts.push(this.primary()); if (!this.accept('dms')) syntaxErr(this.cur.pos); }
          if (this.is('dms')) syntaxErr(this.cur.pos);
          a = { k: 'dms', parts, pos: o.pos };
        } else return a;
      }
    }
    slot() {
      if (!this.accept('{')) syntaxErr(this.cur.pos);
      if (this.is('}')) syntaxErr(this.cur.pos);
      const e = this.expr();
      if (!this.accept('}')) syntaxErr(this.cur.pos);
      return e;
    }
    calculus(pos, body) {
      if (this.noCalculus) syntaxErr(pos); // máy không cho lồng ∫, d/dx, Σ, ∏
      this.noCalculus++;
      try { return body(); } finally { this.noCalculus--; }
    }
    primary() {
      const o = this.next();
      switch (o.t) {
        case 'num': {
          if (o.v === '.') syntaxErr(o.pos);
          if (this.is('tpl') && this.cur.v === 'recurring') {
            this.next();
            if (!this.accept('{')) syntaxErr(this.cur.pos);
            const r = this.accept('num');
            if (!r || r.v.includes('.') || !this.accept('}')) syntaxErr(this.cur.pos);
            return { k: 'lit', v: recurring(o.v, r.v), pos: o.pos };
          }
          const v = from(parseFloat(o.v), decToExact(o.v), o.pos);
          // "2×10^3" gõ bằng phím ×10ˣ là một số duy nhất.
          if (this.is('name') && this.cur.v === 'ten') { const t = this.primary(); return { k: '*', a: { k: 'lit', v, pos: o.pos }, b: this.tenPower(t), pos: o.pos }; }
          return { k: 'lit', v, pos: o.pos };
        }
        case '(': { const e = this.expr(); this.closeParen(); return { k: 'paren', a: e, pos: o.pos }; }
        case 'var': return { k: 'var', v: o.v, pos: o.pos };
        case 'mvar': case 'stat': return { k: o.t, v: o.v, pos: o.pos };
        case 'const': return { k: 'lit', v: real(CONSTANTS[o.v], o.pos), pos: o.pos };
        case 'name':
          if (o.v === 'pi') return { k: 'lit', v: exact(Exact.rat(1n, 1n, 1)), pos: o.pos };
          if (o.v === 'e') return { k: 'lit', v: real(Math.E), pos: o.pos };
          if (o.v === 'ten') return this.tenPower({ k: 'lit', v: exact(Exact.rat(10n)), pos: o.pos });
          if (o.v === 'i') { if (!this.opts.complex) syntaxErr(o.pos); return { k: 'lit', v: cplx(0, 1, ZERO, ONE), pos: o.pos }; }
          return { k: o.v, pos: o.pos };
        case 'func': return this.func(o);
        case 'tpl': return this.template(o);
        default: return syntaxErr(o.pos);
      }
    }
    tenPower(t) {
      if (t.k !== 'lit') return t;
      const o = this.accept('pow{') || this.accept('pow(');
      if (!o) syntaxErr(this.cur.pos);
      const b = this.expr();
      if (o.t === 'pow{') { if (!this.accept('}')) syntaxErr(this.cur.pos); } else this.closeParen();
      return { k: 'pow', a: t, b, pos: o.pos };
    }
    func(o) {
      const cal = ['int3', 'diff2', 'sum3', 'prod3'].includes(o.v);
      const parse = () => {
        const args = [this.expr()];
        while (this.accept(',')) args.push(this.expr());
        this.closeParen();
        const [lo, hi] = ARITY[o.v] || [1, 1];
        if (args.length < lo || args.length > hi) syntaxErr(o.pos);
        return args;
      };
      const args = cal ? this.calculus(o.pos, parse) : parse();
      const pos = o.pos;
      if (o.v === 'int3') return { k: 'integral', f: args[0], a: args[1], b: args[2], tol: args[3], pos };
      if (o.v === 'diff2') return { k: 'diff', f: args[0], a: args[1], pos };
      if (o.v === 'sum3' || o.v === 'prod3') return { k: o.v === 'sum3' ? 'sum' : 'prod', f: args[0], a: args[1], b: args[2], pos };
      if (o.v === 'log' && args.length === 2) return { k: 'logb', a: args[0], b: args[1], pos };
      return { k: 'fn', v: o.v, args, pos };
    }
    template(o) {
      const pos = o.pos, s = () => this.slot();
      switch (o.v) {
        case 'frac': return { k: 'paren', a: { k: '/', a: s(), b: s(), pos }, pos };
        case 'mixedfrac': return { k: 'mixed', a: s(), b: s(), c: s(), pos };
        case 'sqrt': return { k: 'fn', v: 'sqrt', args: [s()], pos };
        case 'cbrt': return { k: 'fn', v: 'cbrt', args: [s()], pos };
        case 'abs': return { k: 'fn', v: 'abs', args: [s()], pos };
        case 'nthroot': return { k: 'root', a: s(), b: s(), pos };
        case 'logbase': return { k: 'logb', a: s(), b: s(), pos };
        case 'diff': return this.calculus(pos, () => ({ k: 'diff', f: s(), a: s(), pos }));
        case 'int': return this.calculus(pos, () => { const a = s(), b = s(); return { k: 'integral', f: s(), a, b, pos }; });
        case 'sum': case 'prod': return this.calculus(pos, () => { const a = s(), b = s(); return { k: o.v, f: s(), a, b, pos }; });
        default: return syntaxErr(pos);
      }
    }
  }

  function recurring(head, rep) {
    const [i, nr = ''] = head.split('.');
    const m = 10n ** BigInt(nr.length), n = 10n ** BigInt(rep.length) - 1n;
    const ex = Exact.build([[1, BigInt((i || '0') + nr), m], [1, BigInt(rep), m * n]], 0);
    return ex ? exact(ex) : real(parseFloat(`${i || 0}.${nr}${rep.repeat(Math.ceil(20 / rep.length))}`));
  }

  function childrenOf(n) {
    if (n.k === 'integral') return [n.a, n.b, n.f, n.tol];
    if (n.k === 'sum' || n.k === 'prod') return [n.a, n.b, n.f];
    if (n.k === 'diff') return [n.f, n.a];
    return [n.a, n.b, n.c, ...(n.args || []), ...(n.parts || [])];
  }
  function walk(n, fn, bound) {
    if (!n) return;
    fn(n, bound);
    for (const c of childrenOf(n)) if (c) walk(c, fn, bound || (c === n.f));
  }
  // Các biến cần hỏi khi CALC/SOLVE, theo thứ tự xuất hiện. x bên trong ∫, Σ... là biến chạy nên bỏ qua.
  function variablesOf(nodes) {
    const seen = [];
    for (const n of nodes) walk(n, (m, bound) => { if (m.k === 'var' && !(bound && m.v === 'x') && !seen.includes(m.v)) seen.push(m.v); }, false);
    return seen;
  }

  const cache = new Map();
  function parse(src, opts = {}) {
    const key = (opts.complex ? 'c' : 'r') + (opts.verify ? 'v|' : '|') + src;
    let p = cache.get(key);
    if (!p) {
      if (!src.trim()) syntaxErr(0);
      p = new Parser(src, opts).program();
      if (cache.size > 200) cache.clear();
      cache.set(key, p);
    }
    return p;
  }

  // Sau phím =, máy tự thêm ngoặc quanh phép nhân ngầm đứng sau dấu ÷: 6÷2(1+2) thành 6÷(2(1+2)) (tr. 17).
  function impliedParens(src, opts = {}) {
    const add = [];
    for (const [a, b] of parse(src, opts).marks) add.push([a, '('], [b, ')']);
    return add.sort((p, q) => q[0] - p[0] || (p[1] === '(' ? 1 : -1)).reduce((s, [p, c]) => s.slice(0, p) + c + s.slice(p), src);
  }

  // Dạng thập phân tuần hoàn "0.‹142857›" của số hữu tỉ, hoặc null (điều kiện ở tr. 29).
  function formatRecurring(ex) {
    const q = ex && ex.rational();
    if (!q) return null;
    const n = babs(q[0]), d = q[1], whole = n / d;
    if (!formatExact(ex, { mixed: true })) return null;
    let den = d, k = 0;
    while (den % 10n === 0n) { den /= 10n; k++; }
    while (den % 5n === 0n) { den /= 5n; k++; }
    while (den % 2n === 0n) { den /= 2n; k++; }
    if (den === 1n) return null;
    let rem = n % d, s = '';
    for (let i = 0; i < k; i++) { rem *= 10n; s += rem / d; rem %= d; }
    // k là cận trên của phần không tuần hoàn; bớt lại cho đúng
    const start = rem;
    let rep = '';
    do { rem *= 10n; rep += rem / d; rem %= d; if (rep.length > 14) return null; } while (rem !== start);
    while (s && s[s.length - 1] === rep[rep.length - 1]) { rep = s[s.length - 1] + rep.slice(0, -1); s = s.slice(0, -1); }
    return whole.toString().length + s.length + rep.length > 14 ? null : `${q[0] < 0n ? '-' : ''}${whole}.${s}‹${rep}›`;
  }

  // ---------------------------------------------------------------- Tính cây
  function ev(n, c) {
    const pos = n.pos;
    switch (n.k) {
      case 'lit': return n.v;
      case 'paren': return ev(n.a, c);
      case 'var': return c.bound && n.v === 'x' ? c.bound : getVar(c, n.v);
      case 'Ans': case 'PreAns': return getVar(c, n.k);
      case 'stat': if (!c.stat) syntaxErr(pos); return c.stat(n.v, null, pos);
      case 'statpost': if (!c.stat) syntaxErr(pos); return c.stat(n.v, needReal(ev(n.a, c), pos), pos);
      case 'ran': { const r = Math.floor(Math.random() * 1000); return exact(Exact.rat(BigInt(r), 1000n)); }
      case 'neg': return neg(ev(n.a, c));
      case '+': return add(ev(n.a, c), ev(n.b, c), pos);
      case '-': return add(ev(n.a, c), neg(ev(n.b, c)), pos);
      case '*': return mul(ev(n.a, c), ev(n.b, c), pos);
      case '/': return div(ev(n.a, c), ev(n.b, c), pos);
      case 'divr': return remainder(ev(n.a, c), ev(n.b, c), pos).q;
      case 'mixed': {
        const w = ev(n.a, c), r = div(ev(n.b, c), ev(n.c, c), pos);
        return w.re < 0 ? add(w, neg(r), pos) : add(w, r, pos);
      }
      case 'pow': return power(ev(n.a, c), ev(n.b, c), pos);
      case 'inv': return div(exact(ONE), ev(n.a, c), pos);
      case 'root': return nthRoot(ev(n.a, c), ev(n.b, c), pos);
      case 'logb': {
        const b = needReal(ev(n.a, c), pos), x = needReal(ev(n.b, c), pos);
        if (b.re <= 0 || b.re === 1 || x.re <= 0) mathErr(pos);
        return logOf(x, b.re, pos);
      }
      case '!': return factorial(ev(n.a, c), pos);
      case '%': return div(ev(n.a, c), exact(Exact.rat(100n)), pos);
      case 'eng': return mul(ev(n.a, c), power(exact(Exact.rat(10n)), exact(Exact.rat(BigInt(n.v)))), pos);
      case 'deg': return angleUnit(needReal(ev(n.a, c), pos), 'DEG', c, pos);
      case 'rad': return angleUnit(needReal(ev(n.a, c), pos), 'RAD', c, pos);
      case 'gra': return angleUnit(needReal(ev(n.a, c), pos), 'GRA', c, pos);
      case 'dms': {
        let v = exact(ZERO), d = 1n;
        for (const p of n.parts) { const x = needReal(ev(p, c), pos); if (x.re < 0 && d > 1n) mathErr(pos); v = add(v, div(x, exact(Exact.rat(d)), pos), pos); d *= 60n; }
        return { ...v, dms: true };
      }
      case 'npr': return permComb(ev(n.a, c), ev(n.b, c), false, pos);
      case 'ncr': return permComb(ev(n.a, c), ev(n.b, c), true, pos);
      case 'ang': { const r = needReal(ev(n.a, c), pos), p = polar(r, needReal(ev(n.b, c), pos), c, pos); return cplx(p.x.re, p.y.re, p.x.ex, p.y.ex, pos); }
      case 'fmt': return { ...ev(n.a, c), pol: n.v === 'topol' ? 'r∠θ' : 'a+bi' };
      case 'conv': return CONVERSIONS[n.v](needReal(ev(n.a, c), pos), pos);
      case 'fn': return callFn(n.v, n.args.map((a) => ev(a, c)), c, pos);
      case 'integral': return integral(n, c);
      case 'diff': return derivative(n, c);
      case 'sum': case 'prod': return series(n, c);
      default: return syntaxErr(pos);
    }
  }
  function getVar(c, name) {
    const v = c.vars[name];
    if (v && typeof v === 'object') return v;
    const x = Number(v) || 0;
    const e = c.exactVars && c.exactVars[name];
    if (e && e.re === x) return e;
    return from(x, numToExact(x));
  }
  function logOf(x, b, pos) {
    const r = b === 10 ? Math.log10(x.re) : b === 2 ? Math.log2(x.re) : Math.log(x.re) / Math.log(b);
    const n = nearRational(r, 60, 1e-14);
    return n && Math.abs(Math.pow(b, n[0] / n[1]) - x.re) <= 1e-13 * x.re ? exact(Exact.rat(BigInt(n[0]), BigInt(n[1]))) : real(r, pos);
  }
  function remainder(a, b, pos) {
    needReal(a, pos); needReal(b, pos);
    if (b.re === 0) mathErr(pos);
    const A = a.re, B = b.re;
    // Ngoài miền số dư, máy chuyển thành phép chia thường.
    if (A < 0 || B < 0 || A >= 1e10 || B >= 1e10 || !Number.isInteger(A) || !Number.isInteger(B)) return { q: div(a, b, pos), r: null };
    return { q: exact(Exact.rat(BigInt(Math.floor(A / B)))), r: exact(Exact.rat(BigInt(A % B))) };
  }

  function callFn(name, a, c, pos) {
    const x = a[0];
    if (!['abs', 'conj', 'arg', 'rep', 'imp'].includes(name)) a.forEach((v) => needReal(v, pos));
    switch (name) {
      case 'sin': case 'cos': case 'tan': return trig(name, x, c, pos);
      case 'asin': case 'acos': case 'atan': return invTrig(name, x, c, pos);
      case 'sinh': case 'cosh': if (Math.abs(x.re) > 230.2585092) mathErr(pos); return real(Math[name](x.re), pos);
      case 'tanh': case 'asinh': return real(Math[name](x.re), pos);
      case 'acosh': if (x.re < 1) mathErr(pos); return real(Math.acosh(x.re), pos);
      case 'atanh': if (Math.abs(x.re) >= 1) mathErr(pos); return real(Math.atanh(x.re), pos);
      case 'ln': {
        if (x.re <= 0) mathErr(pos);
        const r = Math.log(x.re), k = Math.round(r);
        return Math.abs(r - k) < 1e-14 * Math.max(1, Math.abs(k)) ? exact(Exact.rat(BigInt(k))) : real(r, pos);
      }
      case 'log': if (x.re <= 0) mathErr(pos); return logOf(x, 10, pos);
      case 'sqrt': return sqrt(x, pos);
      case 'cbrt': return nthRoot(exact(Exact.rat(3n)), x, pos);
      case 'abs': return modulus(x, pos);
      case 'int': return truncTo(x, Math.trunc);
      case 'intg': return truncTo(x, Math.floor);
      case 'rnd': { const s = c.round ? c.round(x.re) : Number(x.re.toPrecision(10)); return from(s, Number.isFinite(s) && !/e/.test(String(Math.abs(s))) ? signed(s) : null, pos); }
      case 'gcd': case 'lcm': {
        const [m, n] = a.map((v) => BigInt(asInt(v, pos)));
        if (babs(m) >= 10n ** 10n || babs(n) >= 10n ** 10n) mathErr(pos);
        if (name === 'gcd') return exact(Exact.rat(bgcd(m, n)));
        if (m < 0n || n < 0n) mathErr(pos);
        return exact(Exact.rat(m && n ? (m * n) / bgcd(m, n) : 0n));
      }
      case 'ranint': {
        const [m, n] = a.map((v) => asInt(v, pos, argErr));
        if (m >= n || Math.abs(m) >= 1e10 || Math.abs(n) >= 1e10 || n - m >= 1e10) argErr(pos);
        return exact(Exact.rat(BigInt(m + Math.floor(Math.random() * (n - m + 1)))));
      }
      case 'pol': return toPolar(x, a[1], c, pos).r;
      case 'rec': return polar(x, a[1], c, pos).x;
      case 'conj': return neg({ ...x, re: -x.re, ex: x.ex && x.ex.neg() });
      case 'normP': case 'normQ': case 'normR': if (!c.stat) syntaxErr(pos); return c.stat(name, x, pos);
      case 'arg': return argOf(x, c, pos);
      case 'rep': return { re: x.re, im: 0, ex: x.ex, exi: null };
      case 'imp': return { re: x.im, im: 0, ex: imEx(x), exi: null };
      default: return syntaxErr(pos);
    }
  }
  function signed(s) { const e = decToExact(String(Math.abs(s))); return e && s < 0 ? e.neg() : e; }
  function truncTo(x, fn) {
    const near = Math.round(x.re);
    const r = Math.abs(x.re - near) < 1e-12 * Math.max(1, Math.abs(near)) && !(x.ex && x.ex.rational()) ? near : fn(x.re);
    return from(r, numToExact(r));
  }
  function toPolar(x, y, c, pos) {
    const z = { re: x.re, im: y.re, ex: x.ex, exi: y.ex };
    return { r: modulus(z, pos), th: argOf(z, c, pos) };
  }

  // ---------------------------------------------------------------- Tích phân (Gauss–Kronrod G7K15 thích nghi)
  const XGK = [0.991455371120812639206854697526329, 0.949107912342758524526189684047851, 0.864864423359769072789712788640926, 0.741531185599394439863864773280788, 0.586087235467691130294144691693013, 0.405845151377397166906606412076961, 0.207784955007898467600689403773245, 0];
  const WGK = [0.022935322010529224963732008058970, 0.063092092629978553290700663189204, 0.104790010322250183839876322541518, 0.140653259715525918745189590510238, 0.169004726639267902826583426598550, 0.190350578064785409913256402421014, 0.204432940075298892414161999234649, 0.209482141084727828012999174891714];
  const WG = [0.129484966168869693270611432679082, 0.279705391489276667901467771423780, 0.381830050505118944950369775488975, 0.417959183673469387755102040816327];

  const bind = (c, x) => ({ ...c, bound: { re: x, im: 0, ex: null, exi: null } });
  const floatFn = (n, c) => (x) => needReal(ev(n, bind(c, x)), n.pos).re;

  function integral(n, c) {
    const a = needReal(ev(n.a, c), n.pos).re, b = needReal(ev(n.b, c), n.pos).re;
    if (n.tol && needReal(ev(n.tol, c), n.pos).re < 1e-14) argErr(n.pos);
    const fn = floatFn(n.f, c);
    c.flags.loose = true;
    if (a === b) return exact(ZERO);
    const rule = (lo, hi) => {
      const m = (lo + hi) / 2, h = (hi - lo) / 2, f0 = fn(m);
      let k = WGK[7] * f0, g = WG[3] * f0, abs = Math.abs(k);
      for (let i = 0; i < 7; i++) {
        const f1 = fn(m - h * XGK[i]), f2 = fn(m + h * XGK[i]);
        k += WGK[i] * (f1 + f2); abs += WGK[i] * (Math.abs(f1) + Math.abs(f2));
        if (i % 2) g += WG[(i - 1) / 2] * (f1 + f2);
      }
      return { lo, hi, v: k * h, e: Math.abs((k - g) * h), abs: Math.abs(abs * h) };
    };
    // Bắt đầu với nhiều đoạn để không bỏ sót hàm dao động hoặc điểm gãy.
    const parts = [];
    for (let i = 0; i < 10; i++) parts.push(rule(a + ((b - a) * i) / 10, i === 9 ? b : a + ((b - a) * (i + 1)) / 10));
    let total, err, scale;
    const sum = () => { total = 0; err = 0; scale = 0; for (const p of parts) { total += p.v; err += p.e; scale += p.abs; } };
    sum();
    for (let it = 0; it < 600 && err > 1e-13 * scale; it++) {
      let w = 0;
      for (let i = 1; i < parts.length; i++) if (parts[i].e > parts[w].e) w = i;
      const p = parts[w], m = (p.lo + p.hi) / 2;
      if (Math.abs(p.hi - p.lo) < 1e-40 * Math.abs(b - a) || m === p.lo || m === p.hi || p.e <= 1e-15 * scale) break;
      parts.splice(w, 1, rule(p.lo, m), rule(m, p.hi));
      sum();
    }
    if (err > 1e-5 * Math.max(scale, 1e-300)) throw new CasioError('Time Out', n.pos);
    if (Math.abs(total) < 1e-13 * scale) total = 0;
    return real(total, n.pos);
  }

  // ---------------------------------------------------------------- Đạo hàm (sai phân trung tâm + ngoại suy Ridders)
  function derivAt(fn, x) {
    const CON = 1.4, T = [];
    let h = 0.02 * Math.max(1, Math.abs(x)), ans = NaN, err = Infinity, big = 0;
    // Thu bước nếu f không xác định quanh x.
    for (let tries = 0; ; tries++) {
      try { fn(x + h); fn(x - h); break; } catch (e) { if (tries > 24 || e.kind !== 'Math ERROR') throw e; h /= 2; }
    }
    for (let i = 0; i < 12; i++) {
      const f1 = fn(x + h), f2 = fn(x - h);
      big = Math.max(big, Math.abs(f1), Math.abs(f2));
      T[i] = [(f1 - f2) / (2 * h)];
      let fac = CON * CON;
      for (let j = 1; j <= i; j++) {
        T[i][j] = (T[i][j - 1] * fac - T[i - 1][j - 1]) / (fac - 1);
        fac *= CON * CON;
        const e = Math.max(Math.abs(T[i][j] - T[i][j - 1]), Math.abs(T[i][j] - T[i - 1][j - 1]));
        if (e <= err) { err = e; ans = T[i][j]; }
      }
      if (i && Math.abs(T[i][i] - T[i - 1][i - 1]) >= 4 * err) break;
      h /= CON;
    }
    return { v: ans, err, big };
  }
  function derivative(n, c) {
    const x = needReal(ev(n.a, c), n.pos).re, fn = floatFn(n.f, c);
    c.flags.loose = true;
    fn(x);
    const d = derivAt(fn, x);
    // Đạo hàm trái và phải khác nhau (điểm gãy, ví dụ |x| tại 0) thì không có đạo hàm.
    const s = 1e-4 * Math.max(1, Math.abs(x)), f0 = fn(x);
    const right = (fn(x + s) - f0) / s, left = (f0 - fn(x - s)) / s;
    if (Math.abs(right - left) > 0.05 * Math.max(1, Math.abs(right), Math.abs(left)) ) {
      const s2 = s / 100, r2 = (fn(x + s2) - f0) / s2, l2 = (f0 - fn(x - s2)) / s2;
      if (Math.abs(r2 - l2) > 0.5 * Math.abs(right - left)) mathErr(n.pos);
    }
    let v = d.v;
    const r = Math.round(v), tol = Math.max(1e-10 * Math.max(1, Math.abs(v)), Math.min(4 * d.err, 1e-8));
    if (Math.abs(v - r) < tol) v = r;
    return real(v, n.pos);
  }

  // ---------------------------------------------------------------- Σ và ∏
  function series(n, c) {
    const a = asInt(ev(n.a, c), n.pos, argErr), b = asInt(ev(n.b, c), n.pos, argErr);
    if (a > b || Math.abs(a) >= 1e10 || Math.abs(b) >= 1e10) argErr(n.pos);
    if (b - a > 200000) throw new CasioError('Time Out', n.pos);
    const prod = n.k === 'prod';
    let acc = exact(prod ? ONE : ZERO);
    for (let i = a; i <= b; i++) {
      const v = ev(n.f, { ...c, bound: from(i, i - a < 2000 ? Exact.rat(BigInt(i)) : null) });
      acc = prod ? mul(acc, v, n.pos) : add(acc, v, n.pos);
    }
    return acc;
  }

  // ---------------------------------------------------------------- Giao diện tính toán
  function context(opts) {
    return { vars: opts.vars || {}, exactVars: opts.exactVars, angle: opts.angle || 'DEG', complex: !!opts.complex, round: opts.round, stat: opts.stat, flags: { loose: false } };
  }
  // Tính một câu lệnh. Trả về {value, kind, ...} — kind: 'value' | 'assign' | 'remainder' | 'pol' | 'rec'.
  function evalStatement(s, opts = {}) {
    const c = context(opts);
    if (s.type === 'rel') syntaxErr(s.r.pos);
    if (s.type === 'verify') syntaxErr(s.start);
    const e = s.e, bare = e.k === 'paren' ? e.a : e;
    let out = null;
    if (bare.k === 'divr') {
      const r = remainder(ev(bare.a, c), ev(bare.b, c), bare.pos);
      if (r.r) out = { kind: 'remainder', value: r.q, second: r.r };
      else out = { kind: 'value', value: r.q };
    } else if (bare.k === 'fn' && bare.v === 'pol') {
      const [x, y] = bare.args.map((a) => needReal(ev(a, c), bare.pos)), p = toPolar(x, y, c, bare.pos);
      out = { kind: 'pol', value: p.r, second: p.th };
    } else if (bare.k === 'fn' && bare.v === 'rec') {
      const [r, t] = bare.args.map((a) => needReal(ev(a, c), bare.pos)), p = polar(r, t, c, bare.pos);
      out = { kind: 'rec', value: p.x, second: p.y };
    } else {
      out = { kind: 'value', value: ev(e, c) };
    }
    if (c.flags.loose) { out.value = snap(out.value, 1e-11); }
    else out.value = snap(out.value, 3e-15);
    if (out.second) out.second = snap(out.second, 3e-15);
    if (s.type === 'assign') { out.assign = s.name; }
    return out;
  }
  // Khi kết quả thực trùng (trong sai số) với phân số đơn giản hoặc bội đơn giản của π thì nhận dạng chính xác.
  function snap(v, tol) {
    if (v.im || v.ex || v.re === 0) return v;
    const den = tol > 1e-13 ? 999 : 9999;
    let r = nearRational(v.re, den, tol);
    if (r && String(Math.abs(r[0])).length + String(r[1]).length <= 9) return { ...v, ex: Exact.rat(BigInt(r[0]), BigInt(r[1])) };
    r = nearRational(v.re / Math.PI, 60, tol);
    if (r && Math.abs(r[0]) < 1000) return { ...v, ex: Exact.rat(BigInt(r[0]), BigInt(r[1]), 1) };
    return v;
  }

  // Tính nhanh biểu thức một biến (bảng giá trị, đồ thị, SOLVE). Trả NaN nếu ngoài miền.
  function compileX(src, opts = {}) {
    const [s] = parse(src, opts), c = context(opts);
    const name = opts.variable || 'x';
    const node = s.type === 'expr' ? s.e : { k: '-', a: s.l, b: s.r, pos: s.start };
    if (s.type === 'expr' && walkHas(node, ['divr'])) syntaxErr(node.pos);
    return (x) => {
      try { return needReal(ev(node, { ...c, exactVars: null, vars: { ...c.vars, [name]: { re: x, im: 0, ex: null, exi: null } } }), 0).re; }
      catch (e) { if (e instanceof CasioError && e.kind !== 'Syntax ERROR') return NaN; throw e; }
    };
  }
  function walkHas(n, kinds) { let hit = false; walk(n, (m) => { if (kinds.includes(m.k) || (m.k === 'fn' && kinds.includes(m.v))) hit = true; }); return hit; }

  // SOLVE bằng phương pháp Newton. Trả về {x, lMinusR} hoặc null nếu không hội tụ.
  function solve(src, guess, opts = {}) {
    const stmts = parse(src, opts);
    if (stmts.length !== 1) syntaxErr(stmts[1].start);
    const s = stmts[0];
    const node = s.type === 'expr' ? s.e : { k: '-', a: s.l, b: s.r, pos: s.start };
    if (walkHas(node, ['sum', 'prod', 'divr', 'pol', 'rec'])) syntaxErr(node.pos);
    const fn = compileX(src, opts);
    // Newton có thể lặp vòng từ một số điểm đầu; khi đó thử lại từ vài điểm lân cận.
    for (const shift of [0, 1, -1, 2.5, -2.5, 7, -7]) {
      const r = newton(s, fn, guess + shift * Math.max(1, Math.abs(guess) / 4), opts);
      if (r) return r;
    }
    return null;
  }
  function newton(s, fn, guess, opts) {
    let x = guess, fx = fn(x), last = Infinity;
    for (let k = 1; !Number.isFinite(fx) && k <= 40; k++) { // điểm đầu nằm ngoài miền
      x = guess + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.25; fx = fn(x);
    }
    if (!Number.isFinite(fx)) return null;
    for (let i = 0; i < 200 && fx !== 0; i++) {
      const h = 1e-6 * Math.max(1, Math.abs(x));
      let d = (fn(x + h) - fn(x - h)) / (2 * h);
      if (!Number.isFinite(d)) { const r = fn(x + h); d = Number.isFinite(r) ? (r - fx) / h : (fx - fn(x - h)) / h; }
      if (!Number.isFinite(d)) return null;
      if (Math.abs(d) < 1e-13 * Math.max(1, Math.abs(fx))) { x += 0.1 * Math.max(1, Math.abs(x)); fx = fn(x); if (!Number.isFinite(fx)) return null; continue; }
      let step = fx / d, nx = x - step, nf = fn(nx);
      for (let k = 0; k < 40 && (!Number.isFinite(nf) || Math.abs(nf) > 1e3 * Math.abs(fx) + 1); k++) { step /= 2; nx = x - step; nf = fn(nx); }
      if (!Number.isFinite(nf)) return null;
      const done = Math.abs(nx - x) <= 1e-14 * Math.max(1, Math.abs(nx));
      last = Math.abs(nx - x) / Math.max(1, Math.abs(nx));
      x = nx; fx = nf;
      if (done) break;
    }
    // Làm sạch sai số máy: ưu tiên số gọn hơn nếu nó thỏa phương trình ít nhất cũng tốt như vậy.
    for (const p of [5, 7, 9, 11, 13]) {
      const cand = Number(x.toPrecision(p)), fc = fn(cand);
      if (Math.abs(cand - x) <= 1e-4 * Math.max(1e-3, Math.abs(x)) && Number.isFinite(fc) && Math.abs(fc) <= Math.abs(fx)) { x = cand; fx = fc; break; }
    }
    if (Math.abs(x) < 1e-9 * Math.max(1, Math.abs(guess)) || (Math.abs(x) < 1e-3 && fn(0) === 0)) { const f0 = fn(0); if (Math.abs(f0) <= Math.abs(fx)) { x = 0; fx = f0; } }
    // Chỉ nhận nghiệm khi f thực sự gần 0 so với độ lớn hai vế.
    const mag = residualScale(s, x, opts);
    if (fx !== 0 && !(Math.abs(fx) <= 1e-9 * mag) && !(last < 1e-7 && Math.abs(fx) <= 1e-9)) return null;
    if (Math.abs(fx) <= 1e-13 * Math.max(1, mag)) fx = 0;
    return { x, lMinusR: fx };
  }
  function residualScale(s, x, opts) {
    const c = context(opts), vars = { ...c.vars, [opts.variable || 'x']: { re: x, im: 0, ex: null, exi: null } };
    let m = 0;
    const terms = (n) => { if (n.k === '+' || n.k === '-') { terms(n.a); terms(n.b); } else if (n.k === 'paren' || n.k === 'neg') terms(n.a); else { try { m = Math.max(m, Math.abs(ev(n, { ...c, vars, exactVars: null }).re)); } catch (e) { /* bỏ qua */ } } };
    if (s.type === 'expr') terms(s.e); else { terms(s.l); terms(s.r); }
    return m;
  }

  // ---------------------------------------------------------------- Định dạng hiển thị
  // fmt: {type:'Norm'|'Fix'|'Sci', digits}
  function formatNumber(x, fmt = {}) {
    if (!Number.isFinite(x)) return 'Math ERROR';
    const type = fmt.type || 'Norm', a = Math.abs(x);
    if (type === 'Sci') {
      const d = fmt.digits === 0 ? 10 : fmt.digits || 10;
      const [m, e] = x.toExponential(d - 1).split('e');
      return `${m}e${e}`;
    }
    if (type === 'Fix' && a < 1e10) {
      const s = (x + Math.sign(x) * a * 1e-15).toFixed(fmt.digits || 0);
      return /^-0(\.0*)?$/.test(s) ? s.slice(1) : s;
    }
    if (x === 0) return '0';
    const r = Number(x.toPrecision(10)), low = fmt.digits === 2 ? 1e-9 : 1e-2;
    if (Math.abs(r) >= 1e10 || Math.abs(r) < low) {
      const [m, e] = x.toExponential(9).split('e');
      return `${Number(m)}e${e}`;
    }
    const s = String(r);
    return s.includes('e') ? r.toFixed(20).replace(/0+$/, '') : s;
  }
  const roundTo = (x, fmt = {}) => {
    if (fmt.type === 'Fix') return Number(formatNumber(x, fmt));
    if (fmt.type === 'Sci') return Number(x.toPrecision(fmt.digits || 10));
    return Number(x.toPrecision(10));
  };

  // Dạng chính xác để hiển thị (phân số, √, π) hoặc null nếu máy không hiển thị được dạng đó.
  function formatExact(ex, opts = {}) {
    if (!ex) return null;
    const L = ex.list();
    if (!L.length) return '0';
    const len = (b) => babs(b).toString().length;
    if (L.length === 1 && L[0][0] === 1) {
      const [, n, d] = L[0], sg = n < 0n ? '-' : '', m = babs(n);
      if (ex.p) {
        if (len(m) + len(d) > 8) return null;
        if (d === 1n) return `${sg}${m === 1n ? '' : m}π`;
        return `${sg}\\frac{${m}}{${d}}π`;
      }
      if (d === 1n) return len(n) <= 10 ? n.toString() : null;
      const whole = m / d;
      const mixedLen = whole ? len(whole) + len(m % d) + len(d) + 2 : len(m) + len(d) + 1;
      if (opts.mixed && whole) return mixedLen <= 10 ? `${sg}${whole} ${m % d}/${d}` : null;
      return len(m) + len(d) + 1 <= 10 ? `${sg}${m}/${d}` : null;
    }
    if (ex.p || L.length > 2) return null;
    // (±a√b ± c√d)/e
    let den = 1n;
    for (const [, , d] of L) den = (den * d) / bgcd(den, d);
    if (den >= 100n) return null;
    const parts = L.map(([r, n, d]) => [r, (n * den) / d]);
    for (const [r, k] of parts) if ((r !== 1 && (babs(k) >= 100n || r >= 1000)) || babs(k) >= 1000n) return null;
    parts.sort((p, q2) => (q2[0] === 1 ? 1 : 0) - (p[0] === 1 ? 1 : 0) || (p[1] < 0n ? 1 : 0) - (q2[1] < 0n ? 1 : 0) || q2[0] - p[0]);
    let s = '';
    parts.forEach(([r, k], i) => {
      const m = babs(k);
      s += (k < 0n ? '-' : i ? '+' : '') + (r === 1 ? m : `${m === 1n ? '' : m}\\sqrt{${r}}`);
    });
    if (den === 1n) return s;
    return parts.length === 1 && s[0] === '-' ? `-\\frac{${s.slice(1)}}{${den}}` : `\\frac{${s}}{${den}}`;
  }

  function formatDMS(x) {
    if (Math.abs(x) >= 1e7) return null;
    const sg = x < 0 ? '-' : '';
    let cs = Math.round(Math.abs(x) * 360000); // phần trăm giây
    const d = Math.floor(cs / 360000); cs -= d * 360000;
    const m = Math.floor(cs / 6000); cs -= m * 6000;
    return `${sg}${d}°${m}'${Number((cs / 100).toFixed(2))}"`;
  }

  // Trả về {exact, decimal} cho một giá trị. exact = null nếu chỉ có dạng thập phân.
  function format(v, opts = {}) {
    const fmt = opts.format || {};
    const one = (re, ex) => ({ exact: formatExact(ex, opts), decimal: formatNumber(re, fmt) });
    if (v.im) {
      const kind = v.pol || opts.complexFormat || 'a+bi';
      if (kind === 'r∠θ') {
        const c = context(opts), r = one(...unpack(modulus(v))), t = one(...unpack(argOf(v, c)));
        return { exact: r.exact && t.exact ? `${r.exact}∠${t.exact}` : null, decimal: `${r.decimal}∠${t.decimal}` };
      }
      const re = one(v.re, v.ex), im = one(v.im, v.exi);
      const join = (a, b) => {
        const wrapped = /[^\d]/.test(b.replace(/^-/, '')) && /[+-]/.test(b.slice(1)) && !b.includes('\\frac') && !/e/.test(b) ? `(${b})` : b;
        const bi = wrapped === '1' ? 'i' : wrapped === '-1' ? '-i' : `${wrapped}i`;
        return v.re === 0 ? bi : `${a}${bi[0] === '-' ? '' : '+'}${bi}`;
      };
      const tall = (t) => t && t.replace(/(\d+)\/(\d+)/, '\\frac{$1}{$2}');
      return { exact: re.exact && im.exact ? join(tall(re.exact), tall(im.exact)) : null, decimal: join(re.decimal, im.decimal) };
    }
    return one(v.re, v.ex);
  }
  const unpack = (v) => [v.re, v.ex];

  // Phân tích thừa số nguyên tố theo giới hạn trang 42-43 (thừa số < 1018081).
  function factorize(n) {
    if (!Number.isInteger(n) || n < 1 || n >= 1e10) return null;
    if (n === 1) return '1';
    const out = [];
    let r = n;
    for (let d = 2; d < 1009 && d * d <= r; d++) { let k = 0; while (r % d === 0) { r /= d; k++; } if (k) out.push([d, k]); }
    let s = out.map(([p, k]) => (k > 1 ? `${p}^{${k}}` : `${p}`)).join('×');
    if (r > 1) {
      s += (s ? '×' : '') + (r < 1018081 ? r : `(${r})`); // phần máy không phân tích được nằm trong ngoặc
    }
    return s;
  }

  return {
    evalNode: (n, opts = {}) => { const c = context(opts); return snap(ev(n, c), c.flags.loose ? 1e-11 : 3e-15); },
    ops: { real, exact, from, cplx, add, neg, mul, div, sqrt, power, modulus, snap }, nearRational,
    impliedParens, formatRecurring,
    CasioError, Exact, CONSTANTS, CONVERSIONS, VARS, parse, variablesOf, evalStatement, compileX, solve,
    format, formatNumber, formatExact, formatDMS, roundTo, factorize, tokenLenBefore, tokenLenAfter,
    makeReal: (x) => from(x, numToExact(x))
  };
});
