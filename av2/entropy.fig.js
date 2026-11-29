/* AV2 엔트로피 복호 그림 엔진 — 서술자(4.11 · 5.18.9), 심볼 복호기(8.2), CDF 적응(8.2.6)과 평균·섞기·프레임 끝(8.2.4 · 6.17.2 · 7.5),
   이웃 기반 CDF 선택(5.20.4 add_neighbor · 8.3.2), 계수 구문(5.20.7.27 · 5.20.7.28 · 8.3.2), 타일 크기와 CDF 저장(5.18.7 · 5.20.1 · 8.2.4).
   표·상수는 entropy.tables.js(규격서와 all_tables.h에서 스크립트로 옮긴 값)를 쓴다. 계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다.
   그리기는 assets/interfig.js가 맡는다. */
(function () {
  'use strict';

  var T = window.AV2_ENTROPY_TABLES;
  function K(n) { return T.CONST[n][0]; }
  var EC_PROB_SHIFT = K('EC_PROB_SHIFT'), NUM_BASE_LEVELS = K('NUM_BASE_LEVELS'), LF_NUM_BASE_LEVELS = K('LF_NUM_BASE_LEVELS'), COEFF_BASE_RANGE = K('COEFF_BASE_RANGE');
  var MAX_BASE_BR_RANGE = K('MAX_BASE_BR_RANGE'), PHTHRESH = K('PHTHRESH'), SIG_COEF_CONTEXTS_EOB = K('SIG_COEF_CONTEXTS_EOB'), SIG_REF_DIFF_OFFSET_NUM = K('SIG_REF_DIFF_OFFSET_NUM');
  var LF_SIG_COEF_CONTEXTS_2D = K('LF_SIG_COEF_CONTEXTS_2D'), LF_SIG_COEF_CONTEXTS_2D_UV = K('LF_SIG_COEF_CONTEXTS_2D_UV'), TXB_SKIP_CONTEXTS = K('TXB_SKIP_CONTEXTS');
  var SKIP_CONTEXTS = K('SKIP_CONTEXTS'), DELTA_Q_SMALL = K('DELTA_Q_SMALL');
  var TX_CLASS_2D = K('TX_CLASS_2D'), TX_CLASS_HORIZ = K('TX_CLASS_HORIZ'), TX_CLASS_VERT = K('TX_CLASS_VERT');

  /* ---------- 산술 (4.2 · 4.8) ---------- */

  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function floorLog2(x) { var s = 0; while (x !== 0) { x = Math.floor(x / 2); s++; } return s - 1; }   // 4.8 FloorLog2 (x ≥ 1)
  function getMsb(x) { return x === 0 ? 0 : floorLog2(x); }                                            // 4.8 GetMsb
  function ceilLog2(x) { if (x < 2) { return 0; } var i = 1, p = 2; while (p < x) { i++; p *= 2; } return i; }   // 4.8 CeilLog2
  function int(v, lo, hi) { v = Math.round(Number(v)); if (!isFinite(v)) { v = lo; } return clip3(lo, hi, v); }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  function p2(n) { return Math.pow(2, n); }
  function bits(v, n) { var s = ''; for (var i = n - 1; i >= 0; i--) { s += Math.floor(v / p2(i)) % 2 ? '1' : '0'; } return s; }
  function tileLog2(blk, target) { var k = 0; while (blk * p2(k) < target) { k++; } return k; }        // 5.18.7.7 tile_log2

  // all_tables.h 표 하나에서 마지막 차원 한 줄(또는 값 하나)을 꺼낸다 — idx는 앞 차원들의 첨자.
  function row(tb, idx) {
    var d = tb.d, off = 0, stride = 1, i;
    for (i = d.length - 1; i >= idx.length; i--) { stride *= d[i]; }
    var s = stride;
    for (i = idx.length - 1; i >= 0; i--) { off += idx[i] * s; s *= d[i]; }
    return tb.v.slice(off, off + stride);
  }
  function cdfRow(name, idx) { return row(T.CDF[name], idx || []); }
  function tx(name, t) { return T.TX[name].v[t]; }
  var TXNAME = T.TXSIZE.map(function (r) { return r[1]; });
  var PARA = function (k, ti) { return T.PARA.v[k * 3 + ti]; };
  var PROB = function (n2, s) { return T.PROB_INC.v[n2 * 8 + s]; };

  /* ---------- 1. 서술자 (4.11 · 5.18.9) — 산술 부호 밖에서 비트를 읽는 방법 ---------- */

  // 비트 읽개 — 비트열이 끝나면 0을 돌려주고 넘친 수를 센다(그림의 가정이며 규격 밖이다).
  function reader(b) {
    var pos = 0, over = 0;
    return {
      f: function (n) { var v = 0; for (var i = 0; i < n; i++) { var x = 0; if (pos < b.length) { x = b.charAt(pos) === '1' ? 1 : 0; } else { over++; } pos++; v = v * 2 + x; } return v; },
      bit: function (k) { return k < b.length ? (b.charAt(k) === '1' ? 1 : 0) : 0; },
      pos: function () { return pos; }, over: function () { return over; }, skip: function (n) { pos += n; }
    };
  }
  function parseBits(text, fmt) {
    var s = String(text).trim(), errs = [];
    if (fmt === 'hex') {
      s = s.replace(/0x/gi, '').replace(/[\s,_]/g, '');
      if (/[^0-9a-f]/i.test(s)) { errs.push('16진 숫자가 아닌 글자를 뺐다'); s = s.replace(/[^0-9a-f]/gi, ''); }
      var b = ''; for (var i = 0; i < s.length; i++) { b += bits(parseInt(s.charAt(i), 16), 4); }
      return { bits: b, errs: errs };
    }
    if (/[^01\s,_]/.test(s)) { errs.push('0·1이 아닌 글자를 뺐다'); }
    return { bits: s.replace(/[^01]/g, ''), errs: errs };
  }
  function hexOf(b) { var o = []; for (var i = 0; i + 8 <= b.length; i += 8) { o.push(parseInt(b.substr(i, 8), 2).toString(16).toUpperCase().replace(/^(.)$/, '0$1')); } return o.join(' '); }

  // 서술자 하나를 읽는다. 걸음 steps: [{name, n, bits, v, note}] — name은 그 서술자 안의 구문 요소 이름.
  function descRead(kind, o, b) {
    var rd = reader(b), steps = [], bad = [], v;
    function F(name, n, note) { var p0 = rd.pos(), x = rd.f(n); steps.push({ name: name, n: n, bits: b.substr(p0, n), v: x, note: note || '' }); return x; }
    if (kind === 'f') { v = F('f(' + o.n + ')', o.n); }
    else if (kind === 'uvlc' || kind === 'svlc') {
      var lz = 0;
      while (true) { var done = F('done', 1); if (done) { break; } lz++; if (lz > 40) { bad.push('1이 나오지 않아 40에서 멈춤'); break; } }
      if (lz >= 32) { v = p2(32) - 1; bad.push('leadingZeros ≥ 32 — 규격은 ( 1 << 32 ) − 1을 돌려주지만 비트스트림은 leadingZeros < 32여야 한다(4.11.3)'); }
      else { var val = F('value', lz, 'f(leadingZeros)'); v = val + p2(lz) - 1; }
      var u = v;
      if (kind === 'svlc') { var half = Math.floor((u + 1) / 2); v = u % 2 ? half : -half; }
      return { v: v, u: u, lz: lz, steps: steps, used: rd.pos(), over: rd.over(), bad: bad };
    } else if (kind === 'le') {
      v = 0; for (var i = 0; i < o.n; i++) { var by = F('byte', 8, 'i = ' + i + ' → × 2^' + (8 * i)); v += by * p2(8 * i); }
    } else if (kind === 'leb128') {
      v = 0; var nb = 0;
      for (var j = 0; j < 8; j++) {
        var lb = F('leb128_byte', 8, 'i = ' + j);
        v += (lb % 128) * p2(7 * j); nb++;
        steps[steps.length - 1].note = 'i = ' + j + ': 아래 7비트 ' + (lb % 128) + ' × 2^' + (7 * j) + (lb >= 128 ? ', 위 비트 1 → 더 읽음' : ', 위 비트 0 → 끝');
        if (lb < 128) { break; }
        if (j === 7) { bad.push('i = 7인 바이트의 위 비트가 1 — 비트스트림 제약 위반(4.11.6)'); }
      }
      if (v > p2(32) - 1) { bad.push('값이 ( 1 << 32 ) − 1보다 큼 — 비트스트림 제약 위반(4.11.6)'); }
      return { v: v, leb: nb, steps: steps, used: rd.pos(), over: rd.over(), bad: bad, aligned: true };
    } else if (kind === 'su') {
      var x = F('value', o.n), sm = p2(o.n - 1);
      v = x >= sm ? x - 2 * sm : x; steps[0].note = 'signMask = ' + sm + (x >= sm ? ' → 값 − 2 × signMask' : ' → 그대로');
    } else if (kind === 'ns') {
      var r = nsRead(o.n, F); v = r.v; steps.forEach(function (s) { if (!s.note) { s.note = r.note; } });
      return { v: v, steps: steps, used: rd.pos(), over: rd.over(), bad: bad, ns: r };
    } else if (kind === 'tu') {
      v = o.n; for (var q = 0; q < o.n; q++) { var tb = F('tu_bit', 1); if (tb === 0) { v = q; break; } }
    } else if (kind === 'rg') {
      v = -1;
      for (var q2 = 0; q2 < 32; q2++) { var g = F('rg_bit', 1); if (g === 0) { var rem = F('remainder', o.n, 'f(' + o.n + ')'); v = q2 * p2(o.n) + rem; break; } }
      if (v < 0) { bad.push('rg_bit 32개가 모두 1 — −1을 돌려주며 비트스트림은 0 미만을 내면 안 된다(4.11.10)'); }
    } else if (kind === 'subexp') {
      var s2 = subexpRead(o.low, o.high, o.r, o.k, F); return { v: s2.v, steps: steps, used: rd.pos(), over: rd.over(), bad: bad, sub: s2 };
    }
    return { v: v, steps: steps, used: rd.pos(), over: rd.over(), bad: bad };
  }
  function nsRead(n, F) {                                                                  // 4.11.8 ns( n )
    var w = floorLog2(n) + 1, m = p2(w) - n, v = F('v', w - 1, 'f( w − 1 )');
    if (v < m) { return { v: v, w: w, m: m, short: true, note: 'w = ' + w + ', m = ' + m + ' — v < m이라 그대로' }; }
    var e = F('extra_bit', 1);
    return { v: v * 2 - m + e, w: w, m: m, short: false, note: 'w = ' + w + ', m = ' + m + ' — v ≥ m이라 ( v << 1 ) − m + extra_bit' };
  }
  function inverseRecenter(r, v) {                                                          // 5.18.9.6
    if (v > 2 * r) { return v; } else if (v % 2) { return r - ((v + 1) >> 1); } return r + (v >> 1);
  }
  function subexpRead(low, high, r, k, F) {                                                 // 5.18.9.3 ~ 5.18.9.5
    var mx = high - low, rr = r - low, i = 0, mk = 0, v, path = [];
    while (true) {
      var b2 = i ? k + i - 1 : k, a = p2(b2);
      if (mx <= mk + 3 * a) { var n = mx - mk; var ns = nsRead(n, function (nm, nn, note) { return F('subexp_final_bits · ' + nm, nn, note); }); v = ns.v + mk; path.push('numSyms ' + mx + ' ≤ mk ' + mk + ' + 3 × ' + a + ' → ns( ' + n + ' ) = ' + ns.v); break; }
      var more = F('subexp_more_bits', 1);
      if (more) { i++; mk += a; path.push('subexp_more_bits 1 → i = ' + i + ', mk = ' + mk); }
      else { var sb = F('subexp_bits', b2, 'f( ' + b2 + ' )'); v = sb + mk; path.push('subexp_more_bits 0 → subexp_bits f(' + b2 + ') = ' + sb); break; }
    }
    var sub = v, un = (rr * 2 <= mx) ? inverseRecenter(rr, v) : mx - 1 - inverseRecenter(mx - 1 - rr, v);
    return { v: un + low, sub: sub, un: un, mx: mx, rr: rr, path: path, flip: rr * 2 > mx };
  }
  // 값 → 비트열 — 파서의 거꾸로를 만들고, 아래 descEncode가 늘 descRead로 되읽어 확인한다.
  function descBits(kind, o, v) {
    if (kind === 'f') { return v >= 0 && v < p2(o.n) ? bits(v, o.n) : null; }
    if (kind === 'uvlc' || kind === 'svlc') {
      var u = kind === 'svlc' ? (v > 0 ? 2 * v - 1 : -2 * v) : v;
      if (u < 0 || u > p2(32) - 2) { return null; }
      var lz = floorLog2(u + 1); return bits(0, lz) + '1' + bits(u + 1 - p2(lz), lz);
    }
    if (kind === 'le') { if (v < 0 || v >= p2(8 * o.n)) { return null; } var s = ''; for (var i = 0; i < o.n; i++) { s += bits(Math.floor(v / p2(8 * i)) % 256, 8); } return s; }
    if (kind === 'leb128') { if (v < 0 || v > p2(32) - 1) { return null; } var t = '', x = v; do { var lo = x % 128; x = Math.floor(x / 128); t += bits(lo + (x > 0 ? 128 : 0), 8); } while (x > 0); return t; }
    if (kind === 'su') { var sm = p2(o.n - 1); if (v < -sm || v >= sm) { return null; } return bits(v < 0 ? v + 2 * sm : v, o.n); }
    if (kind === 'ns') { if (v < 0 || v >= o.n) { return null; } var w = floorLog2(o.n) + 1, m = p2(w) - o.n; if (v < m) { return bits(v, w - 1); } var y = v + m; return bits(y >> 1, w - 1) + (y % 2); }
    if (kind === 'tu') { if (v < 0 || v > o.n) { return null; } var q = ''; for (var j = 0; j < v; j++) { q += '1'; } return v < o.n ? q + '0' : q; }
    if (kind === 'rg') { if (v < 0) { return null; } var qq = Math.floor(v / p2(o.n)); if (qq >= 32) { return null; } var r = ''; for (var k = 0; k < qq; k++) { r += '1'; } return r + '0' + bits(v % p2(o.n), o.n); }
    if (kind === 'subexp') {
      if (v < o.low || v >= o.high) { return null; }
      // 이 값을 내는 subexp 값을 찾는다(0..mx − 1을 차례로 — mx는 그림에서 4096 이하).
      for (var c = 0; c < o.high - o.low; c++) {
        var b = subBits(o.high - o.low, o.k, c); if (b === null) { continue; }
        var rr = descRead('subexp', o, b); if (rr.v === v && rr.used === b.length) { return b; }
      }
      return null;
    }
    return null;
  }
  function subBits(mx, k, val) {                                                            // decode_subexp의 거꾸로
    var i = 0, mk = 0, s = '';
    while (true) {
      var b2 = i ? k + i - 1 : k, a = p2(b2);
      if (mx <= mk + 3 * a) { var nb = descBits('ns', { n: mx - mk }, val - mk); return nb === null ? null : s + nb; }
      if (val >= mk + a) { s += '1'; i++; mk += a; } else { return s + '0' + bits(val - mk, b2); }
    }
  }
  function descEncode(kind, o, v) {
    var b = descBits(kind, o, v);
    if (b === null) { return { ok: false }; }
    var back = descRead(kind, o, b);
    return { ok: back.v === v && back.used === b.length, bits: b, back: back };
  }

  /* ---------- 2. 심볼 복호기 (8.2) ---------- */

  // CDF 한 줄 cdf(길이 N + 1)의 적응 — 8.2.6 끝. 새 배열과 계산 값을 돌려준다.
  function adapt(cdf, symbol) {
    var N = cdf.length - 1, c = cdf.slice(), cnt = c[N];
    var ti = cnt > 31 ? 2 : (cnt > 15 ? 1 : 0), adj = PARA(c[N - 1], ti);
    var rate = 3 + ti + Math.min(floorLog2(N), 2) + adj;
    for (var i = 0; i < N - 1; i++) {
      if (i < symbol) { c[i] -= c[i] >> rate; } else { c[i] += (32768 - c[i]) >> rate; }
    }
    c[N] += c[N] < 32 ? 1 : 0;
    return { cdf: c, ti: ti, adj: adj, rate: rate, base: 3 + ti + Math.min(floorLog2(N), 2) };
  }
  // 심볼 값마다의 확률 근사 — cdf[ i ]는 "심볼 ≤ i"의 누적 × 32768(마지막 값 N − 1의 몫은 32768 − cdf[ N − 2 ]).
  function probs(cdf) {
    var N = cdf.length - 1, o = [], prev = 0;
    for (var i = 0; i < N - 1; i++) { o.push((cdf[i] - prev) / 32768); prev = cdf[i]; }
    o.push((32768 - prev) / 32768);
    return o;
  }
  // 8.2.6의 cur 값들 — SymbolRange가 R일 때 심볼 s의 구간은 [ cur[ s ], cur[ s − 1 ] ) (cur[ −1 ] = R).
  function curs(cdf, R) {
    var N = cdf.length - 1, o = [];
    for (var s = 0; s < N; s++) {
      var f = s === N - 1 ? 0 : 32768 - cdf[s];
      var pp = ((f >> EC_PROB_SHIFT) << 4) + PROB(N - 2, s);
      o.push({ s: s, f: f, pp: pp, cur: (((R >> 8) * pp) >> 7) << 3 });
    }
    return o;
  }
  // 심볼 복호기 — bits는 타일 데이터(init_symbol 자리에서 시작), sz는 바이트 수.
  function SymbolDecoder(b, sz) {
    var rd = reader(b), st = {}, log = [];
    var numBits = Math.min(sz * 8, 15), buf = rd.f(numBits), padded = buf << (15 - numBits);
    st.V = 32767 ^ padded; st.R = 32768; st.M = 8 * sz - 15; st.count = 0;
    var init = { numBits: numBits, buf: buf, padded: padded, V: st.V, R: st.R, M: st.M };
    function renorm(newRange, newValue, bitsN) {                                             // 8.2.6 순서 단계 1 ~ 8
      var nb = clip3(0, bitsN, st.M), nd = rd.f(nb), pd = nd * p2(bitsN - nb), mask = p2(bitsN) - 1;
      st.R = newRange * p2(bitsN); st.V = newValue * p2(bitsN) + (pd ^ mask); st.M -= bitsN;
      return { bits: bitsN, numBits: nb, newData: nd, padded: pd };
    }
    return {
      init: init,
      symbol: function (cdf, noUpdate) {
        var N = cdf.length - 1, R = st.R, V = st.V, M0 = st.M, cs = curs(cdf, R), sym = -1, cur = R, prev;
        st.count++;
        do { sym++; prev = cur; cur = cs[sym].cur; } while (V < cur);
        var newRange = prev - cur, newValue = V - cur, bitsN = 15 - floorLog2(newRange), p0 = rd.pos();
        var rn = renorm(newRange, newValue, bitsN);
        var a = noUpdate ? null : adapt(cdf, sym);
        return { kind: 's', N: N, R0: R, V0: V, M0: M0, curs: cs, symbol: sym, lo: cur, hi: prev, newRange: newRange, newValue: newValue, rn: rn,
          read0: p0, R1: st.R, V1: st.V, M1: st.M, cdf0: cdf.slice(), cdf1: a ? a.cdf : cdf.slice(), ad: a };
      },
      bool: function () {
        var R = st.R, V = st.V, M0 = st.M, cur = R >> 1, sym = V < cur ? 1 : 0;
        st.count++;
        if (!sym) { st.V = V - cur; }
        var nb = clip3(0, 1, st.M), nd = rd.f(nb);
        st.V = st.V * 2 + (nd ^ 1); st.M -= 1;
        return { kind: 'b', R0: R, V0: V, M0: M0, cur: cur, symbol: sym, numBits: nb, newData: nd, R1: st.R, V1: st.V, M1: st.M };
      },
      exit: function () {                                                                       // 8.2.4 (CDF 저장 부분은 tilePlan이 다룸)
        var pos = rd.pos(), M = st.M, tb = pos - Math.min(15, M + 15);
        var adv = Math.max(0, M), end = pos + adv, okBit = rd.bit(tb) === 1, zeros = true, firstOne = -1;
        for (var x = tb + 1; x < end; x++) { if (rd.bit(x)) { zeros = false; if (firstOne < 0) { firstOne = x; } } }
        return { pos: pos, M: M, mOk: M >= -14, trailing: tb, adv: adv, end: end, okBit: okBit, zeros: zeros, firstOne: firstOne, aligned: end % 8 === 0, count: st.count };
      },
      state: function () { return { V: st.V, R: st.R, M: st.M, pos: rd.pos(), over: rd.over() }; }
    };
  }
  // "s s b l3 s4 b2" — s = read_symbol, b = read_bool, lN = read_literal( N ). 끝에 exit_symbol.
  function parseSteps(text) {
    var out = [], errs = [];
    String(text).toLowerCase().split(/[\s,]+/).filter(Boolean).forEach(function (w) {
      var m = /^(s|b)(?:[×x*]?(\d+))?$/.exec(w), l = /^l(\d+)$/.exec(w);
      if (l) { var n = Math.min(32, Number(l[1])); if (n > 0) { out.push({ k: 'l', n: n }); } return; }
      if (!m) { errs.push('"' + w + '" — s·b(뒤에 되풀이 수)와 lN만 받음'); return; }
      var r = m[2] ? Math.min(64, Number(m[2])) : 1;
      for (var i = 0; i < r; i++) { out.push({ k: m[1] }); }
    });
    return { steps: out.slice(0, 80), errs: errs.concat(out.length > 80 ? ['요청은 80개까지만 계산'] : []) };
  }
  // o: { bits, sz, steps, cdf, noUpdate } — 같은 CDF 한 줄을 s마다 쓰며 적응시킨다.
  function runSymbols(o) {
    var dec = SymbolDecoder(o.bits, o.sz), cdf = o.cdf.slice(), rows = [];
    o.steps.forEach(function (s, i) {
      if (s.k === 's') { var r = dec.symbol(cdf, o.noUpdate); cdf = r.cdf1; r.i = i; rows.push(r); }
      else if (s.k === 'b') { var b = dec.bool(); b.i = i; b.lit = null; rows.push(b); }
      else {
        var x = 0, parts = [];
        for (var j = 0; j < s.n; j++) { var bb = dec.bool(); parts.push(bb); x = 2 * x + bb.symbol; }
        rows.push({ kind: 'l', i: i, n: s.n, symbol: x, parts: parts, R0: parts[0].R0, V0: parts[0].V0, M0: parts[0].M0, R1: parts[s.n - 1].R1, V1: parts[s.n - 1].V1, M1: parts[s.n - 1].M1 });
      }
    });
    var ex = dec.exit(), stt = dec.state();
    return { init: dec.init, rows: rows, exit: ex, cdf: cdf, over: stt.over, count: rows.reduce(function (a, r) { return a + (r.kind === 'l' ? r.n : 1); }, 0) };
  }

  /* ---------- 3. CDF 섞기 · 평균 · 프레임 끝 (6.17.2 · 8.2.4 · 7.5) ---------- */

  function blendCdf(cdf, saved) {                                                            // 6.17.2 blend_cdf
    var sz = cdf.length, c = cdf.slice();
    for (var i = 0; i < sz - 2; i++) { c[i] = 32768 - ((32768 - saved[i] + 7 * (32768 - cdf[i]) + 4) >> 3); }
    var i2 = sz - 1; c[i2] = (saved[i2] + 7 * cdf[i2] + 4) >> 3;
    return c;
  }
  function avgCdfStep(dst, tile, tileNum, numLog2) {                                         // 8.2.4 avg_cdf
    var sz = tile.length, c = dst ? dst.slice() : [];
    if (tileNum === 0) { for (var i = 0; i < sz - 2; i++) { c[i] = 32768; } c[sz - 2] = tile[sz - 2]; c[sz - 1] = 0; }
    for (var j = 0; j < sz - 2; j++) { c[j] -= (32768 - tile[j]) >> numLog2; }
    c[sz - 1] += tile[sz - 1] >> numLog2;
    return c;
  }
  function frameEnd(saved) { var c = saved.slice(), n = c.length - 1; c[n] = (3 * saved[n]) >> 2; return c; }   // 7.5

  // 타일 배치와 CDF 저장 — o: { cols, rows, avg, type, cuti, tsb, sizes:[바이트], cdf, seqs:[[심볼]] }
  function tilePlan(o) {
    var n = o.cols * o.rows, multi = n > 1, logC = tileLog2(1, o.cols), logR = tileLog2(1, o.rows);
    var readsCuti = multi && (!o.avg || !o.type), cuti = multi && readsCuti ? o.cuti : 0;
    var numLog2 = Math.min(3, floorLog2(n)), out = { n: n, multi: multi, logC: logC, logR: logR, cutiBits: readsCuti ? logR + logC : 0, readsCuti: readsCuti, cuti: cuti, numLog2: numLog2, tiles: [], bad: [] };
    if (readsCuti && cuti >= n) { out.bad.push('context_update_tile_id ' + cuti + ' ≥ TileCols × TileRows = ' + n + ' — 비트스트림 제약 위반(6.17.7.2)'); }
    var tsb = multi ? o.tsb : 0, saved = null, off = 0;
    for (var t = 0; t < n; t++) {
      var last = t === n - 1, size = o.sizes[t] !== undefined ? o.sizes[t] : 1, hdr = (!last && multi) ? tsb : 0;
      var cdf = o.cdf.slice(), seq = o.seqs[t] || [];
      seq.forEach(function (s) { cdf = adapt(cdf, Math.min(s, cdf.length - 2)).cdf; });
      var copy = 0, avg = 0;
      if (o.avg && o.type) { avg = t < (1 << numLog2) ? 1 : 0; } else { copy = t === cuti ? 1 : 0; }
      if (copy) { saved = cdf.slice(); }
      if (avg) { saved = avgCdfStep(saved, cdf, t, numLog2); }
      var tooBig = hdr && size - 1 >= p2(8 * tsb);
      if (tooBig) { out.bad.push('타일 ' + t + ': tile_size_minus_1 = ' + (size - 1) + '이 le(' + tsb + ')로 적을 수 있는 ' + (p2(8 * tsb) - 1) + '보다 큼'); }
      out.tiles.push({ t: t, row: Math.floor(t / o.cols), col: t % o.cols, last: last, size: size, hdr: hdr, off: off, dataOff: off + hdr, cdf: cdf, seq: seq, copy: copy, avg: avg, savedAfter: saved ? saved.slice() : null });
      off += hdr + size;
    }
    out.total = off;
    out.saved = saved;
    out.frameEnd = saved ? frameEnd(saved) : null;
    return out;
  }

  /* ---------- 4. 이웃 — add_neighbor (5.20.4) ---------- */

  // o: { r, c, bw4, bh4, sbLog2, rs, cs, re, ce } — rs·cs·re·ce는 타일의 MiRowStart · MiColStart · MiRowEnd · MiColEnd.
  function neighbors(o) {
    function inside(rr, cc) { return cc >= o.cs && cc < o.ce && rr >= o.rs && rr < o.re; }
    var cand = [[o.r + o.bh4 - 1, o.c - 1, '왼쪽 아래'], [o.r - 1, o.c + o.bw4 - 1, '위 오른쪽'], [o.r, o.c - 1, '왼쪽 위'], [o.r - 1, o.c, '위 왼쪽']];
    var NPos = [], NPosBuf = [], rows = [];
    cand.forEach(function (p, k) {
      var ab = (o.r >> o.sbLog2) !== (p[0] >> o.sbLog2), ins = inside(p[0], p[1]);
      var toPos = NPos.length < 2 && ins && !ab, toBuf = NPosBuf.length < 2 && ins;
      if (toPos) { NPos.push([p[0], p[1], k]); }
      if (toBuf) { NPosBuf.push([p[0], p[1], k]); }
      rows.push({ k: k, r: p[0], c: p[1], name: p[2], inside: ins, aboveSb: ab, pos: toPos, buf: toBuf });
    });
    return { cand: rows, NPos: NPos, NPosBuf: NPosBuf };
  }
  // 이웃 상태 — 그 자리의 블록 배열 값(5.20.4가 블록마다 적는 값).
  var NSTATE = [
    { id: 'intra', label: '인트라', isInter: 0, rf0: 'INTRA_FRAME', skip: 0, skipMode: 0, mrl: 0, dip: 0 },
    { id: 'mrl1', label: '인트라 · MRL(`mrl_sec_index` 0)', isInter: 0, rf0: 'INTRA_FRAME', skip: 0, skipMode: 0, mrl: 1, dip: 0 },
    { id: 'mrl2', label: '인트라 · MRL(`mrl_sec_index` 1)', isInter: 0, rf0: 'INTRA_FRAME', skip: 0, skipMode: 0, mrl: 2, dip: 0 },
    { id: 'dip', label: '인트라 · DIP', isInter: 0, rf0: 'INTRA_FRAME', skip: 0, skipMode: 0, mrl: 0, dip: 1 },
    { id: 'ibc', label: 'IntraBC', isInter: 1, rf0: 'INTRA_FRAME', skip: 0, skipMode: 0, mrl: 0, dip: 0 },
    { id: 'inter', label: '인터', isInter: 1, rf0: 'REF', skip: 0, skipMode: 0, mrl: 0, dip: 0 },
    { id: 'interskip', label: '인터 · `skip_flag` 1', isInter: 1, rf0: 'REF', skip: 1, skipMode: 0, mrl: 0, dip: 0 },
    { id: 'skipmode', label: '인터 · `skip_mode` 1 · `skip_flag` 1', isInter: 1, rf0: 'REF', skip: 1, skipMode: 1, mrl: 0, dip: 0 },
    { id: 'tip', label: '인터 · RefFrame[ 0 ] = TIP_FRAME', isInter: 1, rf0: 'TIP_FRAME', skip: 0, skipMode: 0, mrl: 0, dip: 0 }
  ];
  function nstate(id) { for (var i = 0; i < NSTATE.length; i++) { if (NSTATE[i].id === id) { return NSTATE[i]; } } return NSTATE[0]; }
  // 8.3.2의 이웃 기반 ctx — st(k)는 후보 k 자리의 상태, curSkipMode는 지금 블록의 skip_mode.
  function nbrCtx(nb, st, curSkipMode) {
    var P = nb.NPos.map(function (p) { return st(p[2]); }), B = nb.NPosBuf.map(function (p) { return st(p[2]); });
    function sum(list, f) { return list.reduce(function (a, s) { return a + f(s); }, 0); }
    var nIntra = B.map(function (s) { return s.isInter ? 0 : 1; }), isInter;
    if (B.length === 2) { isInter = (nIntra[0] && nIntra[1]) ? 3 : ((nIntra[0] || nIntra[1]) ? 1 : 0); } else if (B.length === 1) { isInter = 2 * nIntra[0]; } else { isInter = 0; }
    var skip = sum(B, function (s) { return s.skip; }) + (curSkipMode ? (SKIP_CONTEXTS >> 1) : 0);
    return [
      { se: 'use_intrabc', list: 'NPos', ctx: sum(P, function (s) { return s.rf0 === 'INTRA_FRAME' && s.isInter ? 1 : 0; }), cdf: 'Default_Intrabc_Cdf', rule: 'RefFrames[ ][ ][ 0 ] = INTRA_FRAME이고 IsInters인 이웃 수' },
      { se: 'mrl_index', list: 'NPos', ctx: sum(P, function (s) { return s.mrl > 0 ? 1 : 0; }), cdf: 'Default_Mrl_Index_Cdf', rule: 'UsesMrls > 0인 이웃 수' },
      { se: 'mrl_sec_index', list: 'NPos', ctx: sum(P, function (s) { return s.mrl === 2 ? 1 : 0; }), cdf: 'Default_Mrl_Sec_Index_Cdf', rule: 'UsesMrls = 2인 이웃 수' },
      { se: 'use_dip', list: 'NPos', ctx: sum(P, function (s) { return s.dip; }), cdf: 'Default_Use_Dip_Cdf', rule: 'UseDip 합' },
      { se: 'is_inter', list: 'NPosBuf', ctx: isInter, cdf: 'Default_Is_Inter_Cdf', rule: 'NNumBuf = 2면 ( 둘 다 인트라 ? 3 : 하나라도 인트라 ), 1이면 2 × NIntra[ 0 ], 0이면 0' },
      { se: 'skip_mode', list: 'NPosBuf', ctx: sum(B, function (s) { return s.skipMode; }), cdf: 'Default_Skip_Mode_Cdf', rule: 'SkipModes 합' },
      { se: 'skip_flag', list: 'NPosBuf', ctx: skip, cdf: 'Default_Skip_Cdf', rule: 'Skips 합 + ( `skip_mode` ? SKIP_CONTEXTS >> 1 : 0 )' },
      { se: 'tip_mode', list: 'NPosBuf', ctx: sum(B, function (s) { return s.rf0 === 'TIP_FRAME' ? 1 : 0; }), cdf: 'Default_Tip_Mode_Cdf', rule: 'NRefFrame[ n ][ 0 ] = TIP_FRAME인 이웃 수' }
    ];
  }

  /* ---------- 5. 계수 구문 — coeffs( ) (5.20.7.27 · 5.20.7.28)의 CDF 선택 ---------- */

  function getScan(t, txClass) {                                                             // 5.20.7.30 get_scan
    var w = Math.min(tx('Tx_Width', t), 32), h = Math.min(tx('Tx_Height', t), 32), out = [], x, y, c;
    if (txClass === TX_CLASS_VERT) { for (y = 0; y < h; y++) { for (x = 0; x < w; x++) { out.push(y * w + x); } } }
    else if (txClass === TX_CLASS_HORIZ) { for (x = 0; x < w; x++) { for (y = 0; y < h; y++) { out.push(y * w + x); } } }
    else {
      x = 0; y = 0;
      for (c = 0; c < w * h; c++) {
        out.push(y * w + x); x += 1; y -= 1;
        if (y < 0 || x >= w) { x += 1; var s = Math.min(x, h - 1 - y); x -= s; y += s; }
      }
    }
    return out;
  }
  function lfLimits(r, c, txClass, plane) {                                                  // get_lf_limits
    if (txClass === TX_CLASS_2D) { return plane === 0 ? (r + c) < 4 : (r + c) < 1; }
    if (txClass === TX_CLASS_HORIZ) { return plane === 0 ? c < 2 : c < 1; }
    return plane === 0 ? r < 2 : r < 1;
  }
  function eobPtOf(eob) { return eob <= 2 ? eob : floorLog2(eob - 1) + 2; }
  function qctx(q) { return q <= 90 ? 0 : (q <= 140 ? 1 : (q <= 190 ? 2 : 3)); }               // 6.17.2 init_coeff_cdfs의 idx
  function sigRef(cls, k) { var b = (cls * SIG_REF_DIFF_OFFSET_NUM + k) * 2; return [T.SIG_REF.v[b], T.SIG_REF.v[b + 1]]; }
  function magRef(cls, k) { var b = (cls * 3 + k) * 2; return [T.MAG_REF.v[b], T.MAG_REF.v[b + 1]]; }
  function tcqNext(s, p) { return T.TCQ_NEXT.v[s * 2 + p]; }

  // o: { t(TxSize), plane, txClass, isInter, tcq, ph, qidx, q(평면 값 배열, 줄 단위 w×h, 부호 포함), aLv, lLv, aDc, lDc, sameSize, bigger(plane 2), eobU(plane 2), fsc }
  function coeffs(o) {
    var t = o.t, plane = o.plane, cls = o.txClass, W = Math.min(32, tx('Tx_Width', t)), H = Math.min(32, tx('Tx_Height', t));
    var adj = tx('Adjusted_Tx_Size', t), bwl = tx('Tx_Width_Log2', adj), height = tx('Tx_Height', adj), width = tx('Tx_Width', adj);
    var txSzCtx = (tx('Tx_Size_Sqr', t) + tx('Tx_Size_Sqr_Up', t) + 1) >> 1, ptype = plane > 0 ? 1 : 0, qi = qctx(o.qidx);
    var segEob = Math.min(32, tx('Tx_Width', t)) * Math.min(32, tx('Tx_Height', t)), scan = getScan(t, cls);
    var useTcq = o.tcq && plane === 0 && cls === TX_CLASS_2D, parity = o.ph && !useTcq && plane === 0;
    var w4 = tx('Tx_Width', t) >> 2, h4 = tx('Tx_Height', t) >> 2, res = { W: W, H: H, adj: adj, bwl: bwl, txSzCtx: txSzCtx, qi: qi, segEob: segEob, scan: scan, useTcq: useTcq, parity: parity, w4: w4, h4: h4, warn: [] };
    function rc(pos) { var r = pos >> bwl; return [r, pos - (r << bwl)]; }
    var target = []; for (var p = 0; p < segEob; p++) { target.push(o.q[p] || 0); }
    var eob = 0; scan.forEach(function (pos, c) { if (target[pos] !== 0) { eob = c + 1; } });
    res.eob = eob;
    // all_zero의 ctx (8.3.2)
    var az;
    if (plane === 0) {
      var top = Math.min(o.aLv, 4), left = Math.min(o.lLv, 4);
      if (o.fsc) { az = { ctx: TXB_SKIP_CONTEXTS - 1, why: '`fsc_mode` && `enable_fsc` → TXB_SKIP_CONTEXTS − 1' }; }
      else if (o.sameSize) { az = { ctx: 0, why: '블록 크기 = 변환 크기 → 0' }; }
      else { az = { ctx: (top + left + 3) >> 1, why: '( top ' + top + ' + left ' + left + ' + 3 ) >> 1' }; }
      az.cdfName = 'Default_Txb_Skip_Cdf'; az.idx = [qi, o.isInter || o.fsc ? 1 : 0, txSzCtx, az.ctx]; az.arr = 'TileTxbSkipCdf[ ' + (o.isInter || o.fsc ? 1 : 0) + ' ][ txSzCtx ' + txSzCtx + ' ][ ' + az.ctx + ' ]';
    } else {
      var above = (o.aLv | o.aDc) !== 0 ? 1 : 0, lft = (o.lLv | o.lDc) !== 0 ? 1 : 0, cx = above + lft;
      if (plane === 2) { if (o.bigger) { cx += 3; } if (o.eobU) { cx += 6; } } else { cx += 6; }
      az = { ctx: cx, why: '( above ≠ 0 ) + ( left ≠ 0 )' + (plane === 2 ? (o.bigger ? ' + 3' : '') + (o.eobU ? ' + 6 (EobU ≠ 0)' : '') : ' + 6') };
      if (plane === 2) { az.cdfName = 'Default_V_Txb_Skip_Cdf'; az.idx = [qi, cx]; az.arr = 'TileVTxbSkipCdf[ ' + cx + ' ]'; }
      else { var ii = o.isInter || o.fsc ? 1 : 0; az.cdfName = 'Default_Txb_Skip_Cdf'; az.idx = [qi, ii, txSzCtx, cx]; az.arr = 'TileTxbSkipCdf[ ' + ii + ' ][ txSzCtx ' + txSzCtx + ' ][ ' + cx + ' ]'; }
    }
    res.allZero = az;
    res.az = eob === 0 ? 1 : 0;
    if (!eob) { res.culLevel = 0; res.dcCategory = 0; res.levels = []; res.signs = []; return res; }
    // eob (5.20.7.27)
    var ems = Math.min(tx('Tx_Width_Log2', t), 5) + Math.min(tx('Tx_Height_Log2', t), 5) - 4, eobCtx = plane > 0 ? 2 : (o.isInter ? 1 : 0);
    var ept = eobPtOf(eob), names = ['eob_pt_16', 'eob_pt_32', 'eob_pt_64', 'eob_pt_128', 'eob_pt_256', 'eob_pt_512', 'eob_pt_1024'], ex = { 4: 1, 5: 2, 6: 2 }[ems] || 0;
    var sym = ept - 1, extra = null;
    if (ems >= 4 && ept >= 8) { sym = 7; extra = { name: names[ems] + '_extra', n: ex, v: ept - 8 }; }
    var base = ept < 2 ? ept : p2(ept - 2) + 1, rest = eob - base, ebits = [];
    if (ept >= 3) { ebits.push({ name: 'eob_extra', d: 'S()', v: (rest >> (ept - 3)) & 1 }); for (var i = ept - 4; i >= 0; i--) { ebits.push({ name: 'eob_extra_bit', d: 'L(1)', v: (rest >> i) & 1 }); } }
    res.eobInfo = { ems: ems, name: names[ems], ctx: eobCtx, sym: sym, extra: extra, ept: ept, base: base, rest: rest, ebits: ebits, cdfName: 'Default_' + names[ems].replace(/^eob_pt_(\d+)$/, 'Eob_Pt_$1') + '_Cdf' };
    // 첫 고리 — 레벨과 그 CDF (c = eob − 1 .. 0)
    var Level = []; for (var r0 = 0; r0 < H; r0++) { Level.push(new Array(W).fill(0)); }
    var lev = {}, tcqState = 0, sumAbs1 = 0, numNz = 0, isHidden = 0, list = [];
    function maxLevelOf(isLf, c) {
      var m = isLf ? (plane === 0 ? LF_NUM_BASE_LEVELS + COEFF_BASE_RANGE + 1 : LF_NUM_BASE_LEVELS + 1) : NUM_BASE_LEVELS + COEFF_BASE_RANGE + 1;
      if (isHidden && c === 0) { m = NUM_BASE_LEVELS + 1; }
      return m;
    }
    function split(q, maxL, tcq) {                                                            // quant = level + ( x << tcq )
      if (q < maxL - tcq) { return { level: q, x: null }; }
      if (!tcq) { return { level: maxL, x: q - maxL }; }
      var l = ((q - (maxL - 1)) % 2 === 0) ? maxL - 1 : maxL; return { level: l, x: (q - l) >> 1 };
    }
    for (var c = eob - 1; c >= 0; c--) {
      var pos = scan[c], RC = rc(pos), row = RC[0], col = RC[1], isLf = lfLimits(row, col, cls, plane), e = { c: c, pos: pos, row: row, col: col, isLf: isLf };
      var aq = Math.abs(target[pos]);
      if (c === 0 && parity) { e.hiddenLater = true; }
      var baseLevels = isLf ? LF_NUM_BASE_LEVELS : NUM_BASE_LEVELS;
      // 이 계수의 레벨을 나눈다 — c = 0이고 숨김이면 아래에서 다시 나눈다.
      var hq = (c === 0 && isHidden) ? (aq >> 1) : aq;
      var sp = split(hq, maxLevelOf(isLf, c), useTcq ? 1 : 0), level = sp.level;
      if (c === eob - 1 && level === 0) { level = 1; e.forced = true; }
      e.level = level; e.x = sp.x; e.maxLevel = maxLevelOf(isLf, c);
      // base 구문과 CDF
      if (c === eob - 1) {
        var ec;
        if (c === 0) { ec = SIG_COEF_CONTEXTS_EOB - 4; } else if (c <= (height << bwl) / 8) { ec = SIG_COEF_CONTEXTS_EOB - 3; } else if (c <= (height << bwl) / 4) { ec = SIG_COEF_CONTEXTS_EOB - 2; } else { ec = SIG_COEF_CONTEXTS_EOB - 1; }
        e.base = { name: 'coeff_base_eob', v: Math.min(level, baseLevels + 1) - 1, ctx: ec };
        if (plane !== 0 && isLf) { e.base.arr = 'TileCoeffBaseLfEobUvCdf[ ' + ec + ' ]'; e.base.cdfName = 'Default_Coeff_Base_Lf_Eob_Uv_Cdf'; e.base.idx = [qi, ec]; }
        else if (plane !== 0) { e.base.arr = 'TileCoeffBaseEobUvCdf[ ' + ec + ' ]'; e.base.cdfName = 'Default_Coeff_Base_Eob_Uv_Cdf'; e.base.idx = [qi, ec]; }
        else if (isLf) { e.base.arr = 'TileCoeffBaseLfEobCdf[ ' + txSzCtx + ' ][ ' + ec + ' ]'; e.base.cdfName = 'Default_Coeff_Base_Lf_Eob_Cdf'; e.base.idx = [qi, txSzCtx, ec]; }
        else { e.base.arr = 'TileCoeffBaseEobCdf[ ' + txSzCtx + ' ][ ' + ec + ' ]'; e.base.cdfName = 'Default_Coeff_Base_Eob_Cdf'; e.base.idx = [qi, txSzCtx, ec]; }
      } else {
        var mag = 0, num = SIG_REF_DIFF_OFFSET_NUM, used = [];
        if (plane > 0) { num = cls === TX_CLASS_2D ? 3 : 2; }
        for (var k = 0; k < num; k++) {
          var off = sigRef(cls, k), rr = row + off[0], cc = col + off[1];
          var lim = (isLf && (cls === TX_CLASS_2D || k < 2) && !(isHidden && c === 0)) ? 5 : 3;
          if (rr < height && cc < width) { var lv = (rr < H && cc < W) ? Level[rr][cc] : 0; mag += Math.min(lv, lim); used.push([rr, cc, lv, lim]); }
        }
        var ctx = (mag + 1) >> 1, bc = { name: 'coeff_base', v: Math.min(level, baseLevels + 1), mag: mag, ctx0: ctx, used: used };
        if (plane > 0) {
          var c2 = Math.min(ctx, 3);
          bc.ctx = cls !== TX_CLASS_2D ? c2 + LF_SIG_COEF_CONTEXTS_2D_UV : (plane === 1 ? c2 : c2 + 4);
        } else if (isLf) {
          if (cls === TX_CLASS_2D) { bc.ctx = c === 0 ? Math.min(ctx, 8) : (row + col < 2 ? Math.min(ctx, 6) + 9 : Math.min(ctx, 4) + 16); }
          else { var ix = cls === TX_CLASS_HORIZ ? col : row; bc.ctx = ix === 0 ? LF_SIG_COEF_CONTEXTS_2D + Math.min(ctx, 6) : LF_SIG_COEF_CONTEXTS_2D + 7 + Math.min(ctx, 4); }
        } else {
          var c3 = Math.min(ctx, 4);
          bc.ctx = cls === TX_CLASS_2D ? (row + col < 6 ? c3 : (row + col < 8 ? c3 + 5 : c3 + 10)) : c3 + 15;
        }
        var tq = (tcqState >> 1) & 1;
        if (isHidden && c === 0) { bc.arr = 'TileCoeffBasePhCdf[ ' + Math.min(ctx, 4) + ' ]'; bc.cdfName = 'Default_Coeff_Base_Ph_Cdf'; bc.idx = [qi, Math.min(ctx, 4)]; bc.ph = true; }
        else if (plane !== 0 && isLf) { bc.arr = 'TileCoeffBaseLfUvCdf[ ' + bc.ctx + ' ]'; bc.cdfName = 'Default_Coeff_Base_Lf_Uv_Cdf'; bc.idx = [qi, bc.ctx]; }
        else if (plane !== 0) { bc.arr = 'TileCoeffBaseUvCdf[ ' + bc.ctx + ' ]'; bc.cdfName = 'Default_Coeff_Base_Uv_Cdf'; bc.idx = [qi, bc.ctx]; }
        else if (isLf) { bc.arr = 'TileCoeffBaseLfCdf[ ' + txSzCtx + ' ][ ' + bc.ctx + ' ][ ' + tq + ' ]'; bc.cdfName = 'Default_Coeff_Base_Lf_Cdf'; bc.idx = [qi, txSzCtx, bc.ctx, tq]; }
        else { bc.arr = 'TileCoeffBaseCdf[ ' + txSzCtx + ' ][ ' + bc.ctx + ' ][ ' + tq + ' ]'; bc.cdfName = 'Default_Coeff_Base_Cdf'; bc.idx = [qi, txSzCtx, bc.ctx, tq]; }
        e.base = bc;
        e.tcqBefore = tcqState;
      }
      // coeff_br
      var lvl = e.base.name === 'coeff_base_eob' ? e.base.v + 1 : e.base.v;
      if (lvl > baseLevels && !(isLf && plane > 0)) {
        var bm = 0, nn = (cls !== TX_CLASS_2D && plane > 0) ? 2 : 3, bu = [];
        for (var k2 = 0; k2 < nn; k2++) {
          var mo = magRef(cls, k2), r2 = row + mo[0], c4 = col + mo[1];
          if (r2 < height && c4 < width) { var lv2 = (r2 < H && c4 < W) ? Level[r2][c4] : 0; bm += Math.min(lv2, MAX_BASE_BR_RANGE - 1); bu.push([r2, c4, lv2]); }
        }
        var bmag = Math.min((bm + 1) >> 1, 6), bctx;
        if (plane > 0) { bctx = Math.min(bmag, 3); } else if (pos === 0) { bctx = cls !== 0 ? bmag + 7 : bmag; } else { bctx = isLf ? bmag + 7 : bmag; }
        var br = { name: 'coeff_br', v: level - lvl, mag: bm, ctx: bctx, used: bu };
        if (plane !== 0) { br.arr = 'TileCoeffBrUvCdf[ ' + bctx + ' ]'; br.cdfName = 'Default_Coeff_Br_Uv_Cdf'; br.idx = [qi, bctx]; }
        else if (isLf) { br.arr = 'TileCoeffBrLfCdf[ ' + bctx + ' ]'; br.cdfName = 'Default_Coeff_Br_Lf_Cdf'; br.idx = [qi, bctx]; }
        else { br.arr = 'TileCoeffBrCdf[ ' + bctx + ' ]'; br.cdfName = 'Default_Coeff_Br_Cdf'; br.idx = [qi, bctx]; }
        e.br = br;
      }
      if (useTcq) { tcqState = tcqNext(tcqState, level & 1); e.tcqAfter = tcqState; }
      if (parity && c > 0) {
        sumAbs1 ^= Math.min(level, NUM_BASE_LEVELS + COEFF_BASE_RANGE + 1) & 1;
        if (level !== 0) { numNz += 1; isHidden = numNz >= PHTHRESH ? 1 : 0; }
      }
      e.isHiddenNow = isHidden;
      if (row < H && col < W) { Level[row][col] = level; }
      lev[pos] = e; list.push(e);
    }
    res.sumAbs1 = sumAbs1; res.numNz = numNz; res.isHidden = isHidden;
    // 숨김이면 c = 0의 값은 2 × quant + sumAbs1이라 패리티가 sumAbs1과 맞아야 한다.
    if (isHidden) {
      var dcq = Math.abs(target[scan[0]]);
      if ((dcq & 1) !== sumAbs1) { res.warn.push('isHidden = 1이라 c = 0 계수는 2 × quant + sumAbs1(= ' + sumAbs1 + ')로 되살아난다 — 입력 ' + dcq + '은 패리티가 달라 그대로 보낼 수 없다(그림은 ' + (2 * (dcq >> 1) + sumAbs1) + '로 바꿔 계산)'); }
    }
    // 둘째 고리 — 부호와 read_quant (c = eob − 1 .. 0)
    tcqState = 0;
    var hrLevelAvg = 0, culLevel = 0, dcCategory = 0, signs = [];
    for (var c5 = eob - 1; c5 >= 0; c5--) {
      var e2 = lev[scan[c5]], level2 = e2.level, signIn = target[e2.pos] < 0 ? 1 : 0, sg = { c: c5, pos: e2.pos };
      var qwant = Math.abs(target[e2.pos]);
      if (c5 === 0 && isHidden) { qwant = 2 * (qwant >> 1) + sumAbs1; }
      if (level2 !== 0 || (isHidden && c5 === 0 && sumAbs1 > 0)) {
        if (e2.row === 0 && e2.col === 0 && plane === 0) {
          var ds = 0;
          for (var a1 = 0; a1 < w4; a1++) { ds += o.aDc === 1 ? -1 : (o.aDc === 2 ? 1 : 0); }
          for (var a2 = 0; a2 < h4; a2++) { ds += o.lDc === 1 ? -1 : (o.lDc === 2 ? 1 : 0); }
          var dctx = ds < 0 ? 1 : (ds > 0 ? 2 : 0);
          sg.name = 'dc_sign'; sg.ctx = dctx; sg.dcSign = ds; sg.arr = 'TileDcSignCdf[ ' + ptype + ' ][ ' + isHidden + ' ][ ' + dctx + ' ]'; sg.cdfName = 'Default_Dc_Sign_Cdf'; sg.idx = [qi, ptype, isHidden, dctx];
        } else if ((cls === TX_CLASS_HORIZ && e2.col === 0 && plane === 0) || (cls === TX_CLASS_VERT && e2.row === 0 && plane === 0)) {
          sg.name = 'dc_sign_horz_vert'; sg.ctx = 0; sg.arr = 'TileDcSignCdf[ ' + ptype + ' ][ ' + isHidden + ' ][ 0 ]'; sg.cdfName = 'Default_Dc_Sign_Cdf'; sg.idx = [qi, ptype, isHidden, 0];
        } else { sg.name = 'sign_bit'; sg.lit = true; }
        sg.v = signIn;
      } else { sg.name = null; signIn = 0; }
      var maxL2 = e2.maxLevel, allow = useTcq ? 1 : 0, rq = { read: false };
      if (level2 >= maxL2 - allow) {
        var lvlShift = (e2.pos === 0 && isHidden) ? 1 : 0, pred = hrLevelAvg >> lvlShift, m = clip3(1, 6, getMsb(pred)), kk = m + 1, cMax = Math.min(m + 4, 6);
        var x = (c5 === 0 && isHidden) ? ((qwant >> 1) - level2) : (e2.x === null ? 0 : e2.x);
        var q = x >> m, len, xBase, qbits = '', gbits = '';
        if (q < cMax) { for (var z = 0; z < q; z++) { qbits += '0'; } qbits += '1'; len = m; xBase = q << m; }
        else {
          for (var z2 = 0; z2 < cMax; z2++) { qbits += '0'; }
          var y = x - (cMax << m) + p2(kk);                                                   // ( 1 << length ) ≤ y < ( 1 << ( length + 1 ) )
          len = floorLog2(y); for (var z3 = kk; z3 < len; z3++) { gbits += '0'; } gbits += '1';
          xBase = (cMax << m) + p2(len) - p2(kk); q = cMax;
        }
        rq = { read: true, pred: pred, lvlShift: lvlShift, m: m, k: kk, cMax: cMax, q: q, len: len, xBase: xBase, rem: x - xBase, x: x, qbits: qbits, gbits: gbits, rbits: bits(x - xBase, len), avg0: hrLevelAvg };
        hrLevelAvg = ((x << lvlShift) + hrLevelAvg) >> 1; rq.avg1 = hrLevelAvg;
      }
      var quant = level2 + ((rq.read ? rq.x : 0) << (useTcq ? 1 : 0));
      if (c5 === 0 && isHidden) { quant = 2 * quant + sumAbs1; }
      if (e2.pos === 0 && quant > 0) { dcCategory = signIn ? 1 : 2; }
      culLevel = Math.min(4, culLevel + quant);
      var Q = quant;
      if (useTcq) { var q0 = (tcqState >> 1) & 1; sg.q0 = q0; tcqState = tcqNext(tcqState, quant & 1); if (quant > 0) { Q = quant * 2 - q0; } }
      sg.quant = quant; sg.Quant = signIn ? -Q : Q; sg.rq = rq; sg.culLevel = culLevel;
      signs.push(sg);
    }
    res.levels = list; res.signs = signs; res.culLevel = culLevel; res.dcCategory = dcCategory; res.byPos = lev;
    return res;
  }
  // "9 -3 2; 4 2 -1" — 줄은 ;, 값은 빈칸·쉼표로 가른다.
  function parseLevels(text, W, H) {
    var out = new Array(W * H).fill(0), errs = [];
    String(text).split(/[;\n]/).map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (line, r) {
      if (r >= H) { if (r === H) { errs.push(H + '줄을 넘는 줄은 뺐다'); } return; }
      line.split(/[\s,]+/).forEach(function (tk, c) {
        if (c >= W) { return; }
        var v = Number(tk); if (!isFinite(v)) { errs.push('"' + tk + '" — 수가 아니라 0으로 봄'); v = 0; }
        out[r * W + c] = clip3(-4095, 4095, Math.round(v));
      });
    });
    return { q: out, errs: errs };
  }

  var calc = {
    floorLog2: floorLog2, ceilLog2: ceilLog2, getMsb: getMsb, bits: bits, parseBits: parseBits, hexOf: hexOf, descRead: descRead, descBits: descBits, descEncode: descEncode,
    inverseRecenter: inverseRecenter, adapt: adapt, probs: probs, curs: curs, SymbolDecoder: SymbolDecoder, parseSteps: parseSteps, runSymbols: runSymbols,
    blendCdf: blendCdf, avgCdfStep: avgCdfStep, frameEnd: frameEnd, tilePlan: tilePlan, tileLog2: tileLog2, neighbors: neighbors, NSTATE: NSTATE, nstate: nstate, nbrCtx: nbrCtx,
    getScan: getScan, lfLimits: lfLimits, eobPtOf: eobPtOf, qctx: qctx, coeffs: coeffs, parseLevels: parseLevels, cdfRow: cdfRow, row: row, T: T
  };

  /* ---------- 근거 칩 ---------- */

  var DG = 'General', FUN = 'Functions', MATH = 'Mathematical functions', OBU = 'General OBU syntax', OBH = 'OBU header syntax', TRB = 'Trailing bits syntax', BAL = 'Byte alignment syntax';
  var TGO = 'Tile group OBU syntax', TGP = 'General tile group payload syntax', TGPS = 'General tile group payload semantics', TI = 'Tile info syntax', TIS = 'Tile info semantics', TPS = 'Tile params syntax';
  var TLOG = 'Tile size calculation function', SDS = 'Decode signed subexp with ref syntax', SDU = 'Decode unsigned subexp with ref syntax', SDE = 'Decode subexp syntax', INVR = 'Inverse recenter function';
  var P81 = 'Parsing process for f(n)', INIT = 'Initialization process for symbol decoder', BOOL = 'Boolean decoding process', EXIT = 'Exit process for symbol decoder', LIT = 'Parsing process for read_literal';
  var SYMD = 'Symbol decoding process', CDFS = 'Cdf selection process', FHS = 'Frame header info semantics', EFU = 'Frame end update CDF process', RFU = 'Reference frame update process';
  var DB = 'Decode block syntax', CO = 'Coefficients syntax', RQ = 'Read quantized coefficient syntax', GS = 'Get scan function', COS = 'Coefficients semantics', RQS = 'Read quantized coefficient semantics';
  var STE = 'Sequence transform quant entropy config semantics', LDB = 'Length delimited bitstream syntax';
  var R = {
    desc: [['4.11.1', DG, 1109, 'Lower case descriptors'], ['4.11.2', 'f(n)', 1113, '§ 8.1'], ['8.1', P81, 26480, 'most significant bit'], ['4.10', FUN, 1095, 'bitstream position indicator']],
    uvlc: [['4.11.3', 'uvlc()', 1123, 'done'], ['4.11.3', 'uvlc()', 1128, 'leadingZeros >= 32'], ['4.11.3', 'uvlc()', 1132, 'value + ( 1 << leadingZeros ) - 1'], ['4.11.3', 'uvlc()', 1136, 'less than `32`'], ['4.11.4', 'svlc()', 1147, 'half']],
    le: [['4.11.5', 'le(n)', 1165, 'byte << ( i * 8 )']],
    leb: [['4.11.6', 'leb128()', 1175, 'byte aligned'], ['4.11.6', 'leb128()', 1189, '0x7f'], ['4.11.6', 'leb128()', 1199, '(1 << 32) - 1'], ['4.11.6', 'leb128()', 1203, 'equal to `7`'], ['4.11.6', 'leb128()', 1205, 'multiple ways']],
    su: [['4.11.7', 'su(n)', 1216, 'signMask']],
    ns: [['4.11.8', 'ns(n)', 1227, 'CeilLog2(n)'], ['4.11.8', 'ns(n)', 1229, 'Table 4.1'], ['4.11.8', 'ns(n)', 1243, 'FloorLog2(n) + 1'], ['4.11.8', 'ns(n)', 1249, 'extra_bit']],
    tu: [['4.11.9', 'tu(mx)', 1257, 'truncated unary'], ['4.11.9', 'tu(mx)', 1264, 'tu_bit']],
    rg: [['4.11.10', 'rg(n)', 1275, 'Rice-Golomb'], ['4.11.10', 'rg(n)', 1288, 'return -1'], ['4.11.10', 'rg(n)', 1292, 'less than 0']],
    sub: [['5.18.9.3', SDS, 5359, 'decode_unsigned_subexp_with_ref'], ['5.18.9.4', SDU, 5368, 'decode_subexp'], ['5.18.9.5', SDE, 5388, 'subexp_final_bits'], ['5.18.9.5', SDE, 5391, 'subexp_more_bits'],
      ['5.18.9.6', INVR, 5408, 'v > 2 * r']],
    init: [['8.2.2', INIT, 26496, 'byte aligned'], ['8.2.2', INIT, 26498, 'numBits'], ['8.2.2', INIT, 26504, 'SymbolValue'], ['8.2.2', INIT, 26506, 'SymbolRange'], ['8.2.2', INIT, 26508, 'SymbolMaxBits'], ['8.2.2', INIT, 26510, 'padding zero bits']],
    sym: [['8.2.6', SYMD, 26810, 'cdf[ N-1 ]'], ['8.2.6', SYMD, 26824, 'f = ( 1 << 15 ) - cdf[ symbol ]'], ['8.2.6', SYMD, 26826, 'Prob_Inc'], ['8.2.6', SYMD, 26827, 'SymbolRange >> 8'], ['8.2.6', SYMD, 26828, 'SymbolValue < cur'],
      ['8.2.6', SYMD, 26839, 'FloorLog2( newRange )'], ['8.2.6', SYMD, 26841, 'Clip3(0, bits, SymbolMaxBits)'], ['8.2.6', SYMD, 26845, 'paddedData ^ mask']],
    bool: [['8.2.3', BOOL, 26697, 'equal probability'], ['8.2.3', BOOL, 26705, 'symbol = SymbolValue < cur'], ['8.2.3', BOOL, 26714, 'newData ^ 1'], ['8.2.5', LIT, 26796, 'read_bool']],
    exit: [['8.2.4', EXIT, 26723, '-14'], ['8.2.4', EXIT, 26725, 'trailingBitPosition'], ['8.2.4', EXIT, 26727, 'Max(0,SymbolMaxBits)'], ['8.2.4', EXIT, 26733, 'equal to 1'], ['8.2.4', EXIT, 26735, 'strictly between'], ['8.2.4', EXIT, 26737, 'trailing bits']],
    adapt: [['8.2.6', SYMD, 26850, 'disable_cdf_update'], ['8.2.6', SYMD, 26853, 'timeInterval'], ['8.2.6', SYMD, 26854, 'FloorLog2( N )'], ['8.2.6', SYMD, 26855, 'Para_Adjustment_List'], ['8.2.6', SYMD, 26858, '>> rate'],
      ['8.2.6', SYMD, 26863, 'cdf[ N ] < 32'], ['8.2.6', SYMD, 26868, 'penultimate'], ['9.2', 'para_adjustment_list.h', T.PARA.line, 'Para_Adjustment_List', 'av2tables'], ['9.2', 'prob_inc.h', T.PROB_INC.line, 'Prob_Inc', 'av2tables']],
    blend: [['6.17.2', FHS, 13595, 'blend_cdfs( ctx )'], ['6.17.2', FHS, 13604, '(1 << 15) -'], ['6.17.2', FHS, 13609, 'savedCdf[ i2 ]'], ['7.5', EFU, 15962, '(3 * count) >> 2']],
    tile: [['5.18.7.2', TI, 4561, 'TileRowsLog2 + TileColsLog2'], ['5.18.7.2', TI, 4562, 'context_update_tile_id'], ['5.18.7.2', TI, 4565, 'TileSizeBytes'], ['5.18.7.3', TPS, 4671, 'tile_log2(1, tileRows)'],
      ['5.20.1', TGP, 5612, 'tileSize = sz'], ['5.20.1', TGP, 5614, 'tile_size_minus_1'], ['5.20.1', TGP, 5634, 'init_symbol( tileSize )'], ['5.20.1', TGP, 5643, 'frame_end_update_cdf'],
      ['6.19.1', TGPS, 14228, 'padding bytes'], ['8.2.4', EXIT, 26739, 'numLog2'], ['8.2.4', EXIT, 26747, 'avgCdf'], ['8.2.4', EXIT, 26749, 'copyCdf'], ['8.2.4', EXIT, 26779, '>> numLog2'], ['8.2.4', EXIT, 26784, 'activation count'],
      ['6.17.7.2', TIS, 13842, 'context_update_tile_id'], ['7.5', EFU, 15962, '(3 * count) >> 2']],
    nbr: [['5.20.4.1', DB, 6449, 'add_neighbor( r + bh4 - 1, c - 1 )'], ['5.20.4.1', DB, 6452, 'add_neighbor( r - 1, c )'], ['5.20.4.1', DB, 6769, 'aboveSbBoundary'], ['5.20.4.1', DB, 6771, 'NNum < 2'],
      ['5.20.4.1', DB, 6776, 'NNumBuf < 2'], ['5.20.4.1', DB, 6784, 'same superblock row'], ['8.3.2', CDFS, 27261, 'NNumBuf == 1'], ['8.3.2', CDFS, 27338, 'SKIP_CONTEXTS >> 1']],
    coef: [['5.20.7.27', CO, 9533, 'txSzCtx'], ['5.20.7.27', CO, 9535, 'segEob'], ['5.20.7.27', CO, 9564, 'eobMultisize'], ['5.20.7.27', CO, 9604, 'eobPt'], ['5.20.7.27', CO, 9688, 'eob - 1'],
      ['5.20.7.27', CO, 9700, 'baseLevels'], ['5.20.7.27', CO, 9720, 'c >= 0'], ['5.20.7.27', CO, 9805, '(row + col) < 4'], ['8.3.2', CDFS, 27584, '( mag + 1 ) >> 1'], ['8.3.2', CDFS, 27631, 'TileCoeffBaseLfCdf'],
      ['8.3.2', CDFS, 27642, 'SIG_COEF_CONTEXTS_EOB - 4'], ['8.3.2', CDFS, 27774, 'mag = Min( ( mag + 1 ) >> 1, 6 )'], ['5.20.7.28', RQ, 9849, 'GetMsb( predLevel )'], ['5.20.7.28', RQ, 9872, 'hrLevelAvg']],
    flow: [['B.2', LDB, 29018, 'num_bytes_in_obu'], ['5.2.1', OBU, 1376, 'usedArith'], ['5.19', TGO, 5593, 'byte_alignment'], ['5.20.1', TGP, 5614, 'tile_size_minus_1'], ['5.20.1', TGP, 5634, 'init_symbol'],
      ['8.2.2', INIT, 26512, 'Tile'], ['8.3.1', DG, 26880, '§ 8.3.2'], ['8.2.4', EXIT, 26753, 'Saved'], ['7.5', EFU, 15960, 'Saved'], ['7.23', RFU, 26431, 'save_cdfs( i )'], ['6.17.2', FHS, 13593, 'load_cdfs']]
  };

  /* ---------- 그리기 도우미 ---------- */

  function F() { return window.InterFig; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function opts(list) { return list.map(function (v) { return { value: v, label: String(v) }; }); }
  function pick1(v, list) { v = Number(v); return list.indexOf(v) >= 0 ? v : list[0]; }
  function pickS(v, list) { return list.indexOf(v) >= 0 ? v : list[0]; }
  function yn(v) { return Number(v) ? 1 : 0; }
  var YN = [{ value: 0, label: '0' }, { value: 1, label: '1' }];
  function chips(kit, a) { return '<div class="if-chips">' + kit.chipsHTML(a) + '</div>'; }
  function note(kit, s) { return '<p class="if-note">' + kit.fmt(s) + '</p>'; }
  function copyP(p) { var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); return q; }
  function withDefaults(eng) { eng.presets.forEach(function (ps) { var d = eng.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; }); }
  function legend(items) {
    return '<p class="bt-legend">' + items.map(function (it) { return '<span class="bt-lg">' + (it[0] ? '<span class="bt-key ' + it[0] + '"></span>' : '') + it[1] + '</span>'; }).join('') + '</p>';
  }
  function list(kit, title, items, cls) {
    if (!items.length) { return ''; }
    return '<div class="rf-msgs' + (cls ? ' ' + cls : '') + '"><p class="rf-mh">' + kit.fmt(title) + '</p><ul>' + items.map(function (s) { return '<li>' + kit.fmt(s) + '</li>'; }).join('') + '</ul></div>';
  }
  function wrap(h) { return h.replace('<table class="xf-grid', '<table class="xf-grid rf-wrap'); }
  function binHTML(b) { return '<span class="en-bins">' + esc(b) + '</span>'; }
  function binT(b) { return b ? '`' + b + '`' : '(0비트)'; }
  function grp(s, n) { var o = []; for (var i = 0; i < s.length; i += n) { o.push(s.slice(i, i + n)); } return o.join(' '); }
  function pct(x) { return (x * 100).toFixed(1) + '%'; }
  function cdfTxt(c) { return c.slice(0, c.length - 2).join(' · ') + ' | ' + c[c.length - 2] + ' | ' + c[c.length - 1]; }

  // 그림들이 고를 수 있는 CDF 한 줄 — 9.3 기본 표에서.
  var CDFLIST = [
    { id: 'deltaq', name: 'Default_Delta_Q_Cdf', idx: [], se: 'delta_q_abs' },
    { id: 'dip', name: 'Default_Dip_Mode_Cdf', idx: [], se: 'dip_mode' },
    { id: 'cfls', name: 'Default_Cfl_Sign_Cdf', idx: [], se: 'cfl_alpha_signs' },
    { id: 'ymset', name: 'Default_Y_Mode_Set_Cdf', idx: [], se: 'y_mode_set' },
    { id: 'mrl0', name: 'Default_Mrl_Index_Cdf', idx: [0], se: 'mrl_index' },
    { id: 'idrow0', name: 'Default_Identity_Row_Y_Cdf', idx: [0], se: 'identity_row_y' },
    { id: 'skip0', name: 'Default_Skip_Cdf', idx: [0], se: 'skip_flag' },
    { id: 'skip5', name: 'Default_Skip_Cdf', idx: [5], se: 'skip_flag' },
    { id: 'isinter3', name: 'Default_Is_Inter_Cdf', idx: [3], se: 'is_inter' },
    { id: 'eob16', name: 'Default_Eob_Pt_16_Cdf', idx: [0, 0], se: 'eob_pt_16' },
    { id: 'br0', name: 'Default_Coeff_Br_Cdf', idx: [0, 0], se: 'coeff_br' },
    { id: 'cbe', name: 'Default_Coeff_Base_Eob_Cdf', idx: [0, 0, 0], se: 'coeff_base_eob' },
    { id: 'own', name: null, idx: [], se: null }
  ];
  function cdfLabel(c) { return c.name ? c.name + c.idx.map(function (i) { return '[ ' + i + ' ]'; }).join('') + ' — ' + c.se : '직접 넣기'; }
  var CDF_OPTS = CDFLIST.map(function (c) { return { value: c.id, label: cdfLabel(c) }; });
  function cdfEntry(id) { for (var i = 0; i < CDFLIST.length; i++) { if (CDFLIST[i].id === id) { return CDFLIST[i]; } } return CDFLIST[0]; }
  // 직접 넣기: "8000 20000 28000 / 0" — 누적 값(오름차순, 32768 미만) 뒤에 / 기본 속도 번호(Para_Adjustment_List 행).
  function ownCdf(text) {
    var errs = [], parts = String(text).split('/'), vals = (parts[0] || '').split(/[\s,]+/).filter(Boolean).map(Number).filter(function (v) { return isFinite(v); });
    var rate = parts.length > 1 ? Math.round(Number(parts[1])) : 0;
    if (!isFinite(rate) || rate < 0 || rate > 124) { errs.push('속도 번호는 0..124(Para_Adjustment_List 행) — 0으로 봄'); rate = 0; }
    vals = vals.map(function (v) { return clip3(0, 32767, Math.round(v)); }).slice(0, 7);
    for (var i = 1; i < vals.length; i++) { if (vals[i] < vals[i - 1]) { errs.push('누적 값은 오름차순이어야 함 — 정렬함'); vals.sort(function (a, b) { return a - b; }); break; } }
    if (!vals.length) { vals = [16384]; errs.push('값이 없어 16384(N = 2)로 봄'); }
    return { cdf: vals.concat([rate, 0]), errs: errs };
  }
  function pickCdf(p) {
    if (p.cdf === 'own') { return ownCdf(p.own); }
    var e = cdfEntry(p.cdf); return { cdf: cdfRow(e.name, e.idx), errs: [], entry: e };
  }

  /* ---------- 그림 1. 서술자 파서 ---------- */

  var KINDS = [
    { value: 'f', label: 'f(n) — 고정 길이 (4.11.2)' }, { value: 'uvlc', label: 'uvlc() (4.11.3)' }, { value: 'svlc', label: 'svlc() (4.11.4)' },
    { value: 'le', label: 'le(n) — 리틀 엔디언 n바이트 (4.11.5)' }, { value: 'leb128', label: 'leb128() (4.11.6)' }, { value: 'su', label: 'su(n) — 부호 있는 n비트 (4.11.7)' },
    { value: 'ns', label: 'ns(n) — 비대칭 (4.11.8)' }, { value: 'tu', label: 'tu(mx) — 잘린 단항 (4.11.9)' }, { value: 'rg', label: 'rg(n) — Rice-Golomb (4.11.10)' },
    { value: 'subexp', label: 'decode_signed_subexp_with_ref (5.18.9.3)' }
  ];
  function kindRefs(k) { return { f: R.desc, uvlc: R.uvlc, svlc: R.uvlc, le: R.le, leb128: R.leb, su: R.su, ns: R.ns, tu: R.tu, rg: R.rg, subexp: R.sub.concat(R.ns) }[k]; }
  function kindName(p) { return { f: 'f(' + p.n + ')', uvlc: 'uvlc()', svlc: 'svlc()', le: 'le(' + p.n + ')', leb128: 'leb128()', su: 'su(' + p.n + ')', ns: 'ns(' + p.n + ')', tu: 'tu(' + p.n + ')', rg: 'rg(' + p.n + ')', subexp: 'decode_signed_subexp_with_ref( ' + p.low + ', ' + p.high + ', ' + p.r + ', ' + p.k + ' )' }[p.kind]; }
  var descEngine = {
    side: true,
    defaults: function () { return { kind: 'uvlc', fmt: 'bin', bits: '0001010 11', n: 5, low: -64, high: 65, r: 0, k: 3, v: 6 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.kind = pickS(p.kind, KINDS.map(function (k) { return k.value; })); q.fmt = pickS(p.fmt, ['bin', 'hex']); q.bits = String(p.bits || '');
      var nmax = { f: 32, le: 6, su: 32, ns: 4096, tu: 64, rg: 16 }[q.kind] || 32, nmin = { ns: 1, su: 1, f: 0, le: 1, tu: 1, rg: 0 }[q.kind];
      q.n = int(p.n, nmin === undefined ? 0 : nmin, nmax);
      if (q.kind === 'ns' && q.n < 2) { q.n = 2; }
      q.k = int(p.k, 0, 8); q.low = int(p.low, -2048, 2047); q.high = int(p.high, q.low + 2, q.low + 4096); q.r = int(p.r, q.low, q.high - 1);
      q.v = int(p.v, -4096, 4294967295);
      return q;
    },
    controls: function (p) {
      var c = [{ key: 'kind', label: '서술자', value: p.kind, options: KINDS },
        { key: 'fmt', label: '비트열 형식', value: p.fmt, options: [{ value: 'bin', label: '2진' }, { value: 'hex', label: '16진 바이트' }] },
        { key: 'bits', label: '비트열 (앞에서부터 읽음)', type: 'text', value: p.bits }];
      if (p.kind !== 'uvlc' && p.kind !== 'svlc' && p.kind !== 'leb128' && p.kind !== 'subexp') {
        c.push({ key: 'n', label: { f: 'n (비트 수)', le: 'n (바이트 수)', su: 'n (비트 수)', ns: 'n (값의 수 — 0..n − 1)', tu: 'mx (최댓값)', rg: 'n (뒤 비트 수)' }[p.kind], type: 'number', value: p.n, min: 0 });
      }
      if (p.kind === 'subexp') {
        c.push({ key: 'low', label: 'low', type: 'number', value: p.low }); c.push({ key: 'high', label: 'high (값은 low..high − 1)', type: 'number', value: p.high });
        c.push({ key: 'r', label: 'r (기준값)', type: 'number', value: p.r }); c.push({ key: 'k', label: 'k', value: p.k, options: opts(range(0, 8)) });
      }
      c.push({ key: 'v', label: '값 → 비트열', type: 'number', value: p.v });
      return c;
    },
    render: function (p, kit) {
      var B = parseBits(p.bits, p.fmt), o = { n: p.n, low: p.low, high: p.high, r: p.r, k: p.k }, r = descRead(p.kind, o, B.bits), h = '';
      if (!B.bits.length) { h += note(kit, '비트열이 비었다 — 모자란 비트는 0으로 읽는다(그림의 가정).'); }
      h += '<p class="en-big">`' + esc(kindName(p)) + '` → <b>' + r.v + '</b> <span class="en-dim">(' + r.used + '비트' + (r.leb ? ', Leb128Bytes = ' + r.leb : '') + ')</span></p>';
      var rows = r.steps.map(function (s) { return { cells: ['`' + s.name + '`', String(s.n), s.bits ? '`' + s.bits + '`' : '—', String(s.v), s.note || ''] }; });
      h += wrap(F().gridTable(['구문 요소', '비트 수', '읽은 비트', '값', '계산'], rows, kit, '읽은 차례대로 — 비트는 MSB부터 읽는다(8.1).'));
      var kv = [];
      if (p.kind === 'uvlc' || p.kind === 'svlc') { kv.push(['leadingZeros', r.lz + ' — 1(`done`)이 나오기 전의 0'], ['uvlc 값', 'value + ( 1 << ' + r.lz + ' ) − 1 = ' + r.u]); if (p.kind === 'svlc') { kv.push(['svlc', 'half = ( ' + r.u + ' + 1 ) >> 1 = ' + Math.floor((r.u + 1) / 2) + (r.u % 2 ? ', 홀수 → +half' : ', 짝수 → −half')]); } }
      if (p.kind === 'subexp') {
        kv.push(['decode_subexp( mx = ' + r.sub.mx + ', k = ' + p.k + ' )', r.sub.path.join(' → ') + ' → ' + r.sub.sub]);
        kv.push(['inverse_recenter', (r.sub.flip ? '( r − low ) × 2 > mx → mx − 1 − inverse_recenter( mx − 1 − ' + r.sub.rr + ', v )' : 'inverse_recenter( r − low = ' + r.sub.rr + ', v )') + ' = ' + r.sub.un + ', + low → ' + r.v]);
      }
      kv.push(['남은 비트', B.bits.length > r.used ? grp(B.bits.slice(r.used), 8) : '없음']);
      if (r.over) { kv.push(['비트열 끝', r.over + '비트를 0으로 읽음(그림의 가정)']); }
      h += F().kvTable(kv, kit);
      if (r.aligned) { h += note(kit, '`leb128()`은 비트 위치가 바이트 경계일 때만 나온다(4.11.6 NOTE). 같은 값을 더 긴 바이트로 적어도 된다 — 나중에 채울 자리를 미리 잡아 둘 때 쓴다.'); }
      h += list(kit, '규격 제약에 걸린 것', r.bad, 'bad') + list(kit, '입력', B.errs, 'warn');
      // 값 → 비트열
      var en = descEncode(p.kind, o, p.v);
      h += '<h4>값 → 비트열</h4>' + F().kvTable([[String(p.v), en.ok ? binT(en.bits) + ' (' + en.bits.length + '비트) — 파서로 되읽어 ' + en.back.v + ' 확인' : '이 서술자로 낼 수 없는 값']], kit);
      // 작은 값 표
      var lo = p.kind === 'svlc' ? -7 : (p.kind === 'su' ? -Math.min(8, p2(p.n - 1)) : (p.kind === 'subexp' ? Math.max(p.low, p.r - 6) : 0));
      var hi = p.kind === 'ns' ? Math.min(p.n - 1, 15) : (p.kind === 'tu' ? Math.min(p.n, 15) : (p.kind === 'subexp' ? Math.min(p.high - 1, lo + 14) : lo + 15));
      if (p.kind === 'f') { hi = Math.min(hi, p2(p.n) - 1); } if (p.kind === 'su') { hi = Math.min(lo + 15, p2(p.n - 1) - 1); }
      var rows2 = [];
      for (var v = lo; v <= hi; v++) { var e = descEncode(p.kind, o, v); rows2.push({ cells: [String(v), e.ok ? grp(e.bits, 8) : '—', e.ok ? String(e.bits.length) : '—'], on: v === r.v }); }
      h += F().gridTable(['값', '비트열', '길이'], rows2, kit, (p.kind === 'ns' && p.n === 5 ? 'ns(5)는 Table 4.1과 같다 — 0..2는 2비트, 3·4는 3비트. ' : '') + '값마다 비트열을 만들어 파서로 되읽어 확인한 것.');
      return h + chips(kit, kindRefs(p.kind));
    },
    presets: [
      { label: 'uvlc() 0001010', params: {} },
      { label: 'svlc() −3', params: { kind: 'svlc', bits: '00111', v: -3 } },
      { label: 'ns(5) — Table 4.1', params: { kind: 'ns', n: 5, bits: '111', v: 3 } },
      { label: 'leb128() 300 = AC 02', params: { kind: 'leb128', fmt: 'hex', bits: 'AC 02', v: 300 } },
      { label: 'leb128() 군더더기 바이트', params: { kind: 'leb128', fmt: 'hex', bits: '85 80 80 00', v: 5 } },
      { label: 'su(7) — delta_q', params: { kind: 'su', n: 7, bits: '1111101', v: -3 } },
      { label: 'rg(2)', params: { kind: 'rg', n: 2, bits: '110 10', v: 9 } },
      { label: 'subexp — 전역 움직임 꼴', params: { kind: 'subexp', low: -64, high: 65, r: 3, k: 3, bits: '0 101', v: 0 } }
    ]
  };
  withDefaults(descEngine);

  /* ---------- 그림 2. 심볼 복호기 스텝 실행기 ---------- */

  function intervalBars(rows, ctx) {
    var it = [], n = Math.min(rows.length, 24), K = 10, RS = 1.1;
    for (var k = 0; k < n; k++) {
      var x = rows[k], y = k * RS, R0 = x.R0, segs = [];
      if (x.kind === 's') { var prev = R0; x.curs.forEach(function (c) { segs.push([c.cur, prev, c.s]); prev = c.cur; }); }
      else { segs.push([x.cur, R0, 0]); segs.push([0, x.cur, 1]); }
      segs.forEach(function (sg) {
        if (sg[1] <= sg[0]) { return; }
        var hit = sg[2] === x.symbol;
        it.push({ t: 'rect', x: sg[0] / R0 * K, y: y, w: (sg[1] - sg[0]) / R0 * K, h: 0.8, cls: 'en-seg ' + (sg[2] % 2 ? 'en-b1' : 'en-b0') + (hit ? ' en-hit' : '') });
      });
      var mk = Math.min(x.V0 / R0, 0.999) * K;
      it.push({ t: 'line', x1: mk, y1: y - 0.08, x2: mk, y2: y + 0.88, cls: 'en-off' });
      it.push({ t: 'text', x: -0.2, y: y + 0.4, text: '#' + x.i + ' ' + (x.kind === 's' ? 'symbol' : (x.lit ? 'L' : 'bool')), anchor: 'end', cls: 'xf-lab xf-lab-dim', s: 0.88 });
      it.push({ t: 'text', x: K + 0.25, y: y + 0.4, text: String(x.symbol), anchor: 'start', cls: 'xf-lab' });
    }
    var px = Math.min(F().fitWidth(ctx, 560), 560);
    return '<div class="xf-fig">' + F().svg({ xMin: -4.6, yMin: -0.2, xMax: K + 1, yMax: n * RS, px: px, font: 14, label: '걸음마다 SymbolRange를 심볼 구간으로 가른 막대와 SymbolValue 자리', items: it, mk: 'aee' }) +
      legend([['en-k-b0', '짝수 번 심볼 구간'], ['en-k-b1', '홀수 번 심볼 구간'], ['en-k-hit', '복호한 심볼'], ['en-k-off', 'SymbolValue 자리']]) + '</div>' +
      '<p class="xf-cap">' + (rows.length > n ? '앞 ' + n + '걸음만 그림. ' : '') + '막대 길이가 SymbolRange다. 왼쪽 끝이 0이고, 심볼 0의 구간이 맨 오른쪽 [ cur[ 0 ], SymbolRange )다 — SymbolValue는 비트를 뒤집어 넣으므로 큰 쪽이 작은 심볼이다. bool은 반으로 갈라 아래 반이 1이다.</p>';
  }
  function flatRows(rr) {                                                                    // read_literal은 bool 걸음으로 펼친다
    var o = [];
    rr.forEach(function (r) { if (r.kind === 'l') { r.parts.forEach(function (b, j) { var q = copyP(b); q.i = r.i + '.' + j; q.lit = true; o.push(q); }); } else { o.push(r); } });
    return o;
  }
  var symEngine = {
    side: true,
    defaults: function () { return { fmt: 'hex', bits: '4E CB', sz: 0, steps: 's s s s s s b l3', cdf: 'deltaq', own: '8000 20000 28000 / 0', nu: 0 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.fmt = pickS(p.fmt, ['hex', 'bin']); q.bits = String(p.bits || ''); q.steps = String(p.steps || ''); q.sz = int(p.sz, 0, 64);
      q.cdf = pickS(p.cdf, CDFLIST.map(function (c) { return c.id; })); q.own = String(p.own || ''); q.nu = yn(p.nu);
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'fmt', label: '비트열 형식', value: p.fmt, options: [{ value: 'hex', label: '16진 바이트' }, { value: 'bin', label: '2진' }] },
        { key: 'bits', label: '타일 데이터 (init_symbol 자리부터)', type: 'text', value: p.bits },
        { key: 'sz', label: 'sz — 타일 바이트 수 (0이면 비트열 길이)', type: 'number', value: p.sz, min: 0, max: 64 },
        { key: 'steps', label: '요청 차례 — s read_symbol · b read_bool · lN read_literal( N )', type: 'text', value: p.steps, note: '"s4 b2 l3"처럼 되풀이 수를 붙여도 된다. 끝나면 exit_symbol을 부른다' },
        { key: 'cdf', label: 's가 쓰는 CDF', value: p.cdf, options: CDF_OPTS }
      ];
      if (p.cdf === 'own') { c.push({ key: 'own', label: '누적 값들 / 속도 번호', type: 'text', value: p.own, note: '예: 8000 20000 28000 / 0 → N = 4' }); }
      c.push({ key: 'nu', label: '`disable_cdf_update`', value: p.nu, options: YN });
      return c;
    },
    render: function (p, kit, ctx) {
      var B = parseBits(p.bits, p.fmt), S = parseSteps(p.steps), C = pickCdf(p), h = '';
      var sz = p.sz || Math.max(1, Math.ceil(B.bits.length / 8));
      if (!S.steps.length) { return note(kit, '요청을 하나 이상 넣으세요.') + list(kit, '입력', S.errs, 'warn'); }
      var r = runSymbols({ bits: B.bits, sz: sz, steps: S.steps, cdf: C.cdf, noUpdate: p.nu });
      var out = r.rows.map(function (x) { return x.kind === 'l' ? 'L(' + x.n + ')=' + x.symbol : (x.kind === 'b' ? 'b=' + x.symbol : String(x.symbol)); }).join(' · ');
      h += '<p class="en-big">' + esc(out) + '</p>';
      h += F().kvTable([
        ['init_symbol( ' + sz + ' ) (8.2.2)', 'numBits = Min( ' + (sz * 8) + ', 15 ) = ' + r.init.numBits + ', buf = ' + bits(r.init.buf, r.init.numBits) + (r.init.numBits < 15 ? ' → paddedBuf = buf << ' + (15 - r.init.numBits) : '') +
          ' → SymbolValue = 32767 ^ ' + r.init.padded + ' = ' + r.init.V + ', SymbolRange = 32768, SymbolMaxBits = ' + r.init.M],
        ['쓴 CDF', (C.entry ? C.entry.name + C.entry.idx.map(function (i) { return '[ ' + i + ' ]'; }).join('') : '직접 넣은 값') + ' = ' + cdfTxt(C.cdf) + ' (N = ' + (C.cdf.length - 1) + ')'],
        ['심볼 수 (FrameSymbolCount에 더해지는 수)', r.count + ' — read_symbol은 1, read_literal( n )은 n'],
        ['exit_symbol (8.2.4)', 'SymbolMaxBits ' + r.exit.M + (r.exit.mOk ? ' ≥ −14' : ' < −14 — 위반') + ', trailingBitPosition = 위치 ' + r.exit.pos + ' − Min( 15, ' + (r.exit.M + 15) + ' ) = ' + r.exit.trailing +
          ', 건너뛰는 비트 ' + r.exit.adv + ' → paddingEndPosition ' + r.exit.end + (r.exit.aligned ? '(8의 배수)' : '')],
        ['끝 비트 검사', (r.exit.okBit ? '비트 ' + r.exit.trailing + ' = 1' : '비트 ' + r.exit.trailing + '이 1이 아님 — 위반') + ' · ' + (r.exit.zeros ? '그 뒤 ' + (r.exit.end - r.exit.trailing - 1) + '비트가 모두 0' : '사이에 1이 있음(비트 ' + r.exit.firstOne + ') — 위반')]
      ], kit);
      var fr = flatRows(r.rows);
      h += intervalBars(fr, ctx);
      var rows = fr.map(function (x) {
        if (x.kind === 's') {
          return { cells: ['#' + x.i + ' read_symbol', x.R0 + ' · ' + x.V0 + ' · ' + x.M0, 'cur ' + x.curs.map(function (c) { return c.cur; }).join(' · '), String(x.symbol),
            'newRange ' + x.newRange + ', bits ' + x.rn.bits + ' (읽음 ' + x.rn.numBits + ')', x.R1 + ' · ' + x.V1 + ' · ' + x.M1, x.ad ? x.cdf1.slice(0, x.N - 1).join(' · ') + ' (count ' + x.cdf1[x.N] + ', rate ' + x.ad.rate + ')' : '갱신 안 함'] };
        }
        return { cells: ['#' + x.i + (x.lit ? ' read_bool (L)' : ' read_bool'), x.R0 + ' · ' + x.V0 + ' · ' + x.M0, 'cur ' + x.cur + (x.symbol ? ' > Value' : ' ≤ Value, Value − cur'), String(x.symbol),
          '1비트 (읽음 ' + x.numBits + ')', x.R1 + ' · ' + x.V1 + ' · ' + x.M1, '—'] };
      });
      h += wrap(F().gridTable(['걸음', '전 Range · Value · MaxBits', '계산', '값', '재정규화', '뒤 Range · Value · MaxBits', 'CDF 뒤'], rows, kit,
        '계산 칸은 심볼 0, 1, …의 cur다. read_symbol은 SymbolValue가 cur 이상이 되는 첫 심볼을 고르고, 구간 [ cur, prev )를 15비트 이상으로 늘린다(8.2.6). read_bool은 SymbolRange를 바꾸지 않고 반으로 가른 뒤 한 비트 늘린다(8.2.3).'));
      if (r.over) { h += note(kit, '비트열이 sz보다 짧아 ' + r.over + '비트를 0으로 읽었다(그림의 가정 — 규격의 타일은 sz바이트를 다 가진다).'); }
      var bad = [];
      if (!r.exit.mOk) { bad.push('exit_symbol에서 SymbolMaxBits ' + r.exit.M + ' < −14 — 타일 바이트가 모자람(8.2.4)'); }
      if (!r.exit.okBit) { bad.push('trailingBitPosition의 비트가 1이 아님(8.2.4)'); }
      if (!r.exit.zeros) { bad.push('trailingBitPosition과 paddingEndPosition 사이에 1이 있음(8.2.4)'); }
      h += list(kit, '규격 제약에 걸린 것', bad, 'bad') + list(kit, '입력', B.errs.concat(S.errs, C.errs), 'warn');
      return h + chips(kit, R.init.concat(R.sym, R.bool, R.exit));
    },
    presets: [
      { label: 'delta_q_abs 심볼과 bool 섞기', params: {} },
      { label: 'VVC 카드와 같은 비트열', params: { bits: '4A 9F 31 07 E2 5C 80', steps: 's s s s s s b b b s s', cdf: 'skip0' } },
      { label: '바로 L(8) = 처음 8비트', params: { bits: 'A5 80', steps: 'l8', cdf: 'skip0' } },
      { label: '같은 CDF가 적응함', params: { bits: '57 1D', steps: 's24', cdf: 'skip0' } },
      { label: '`disable_cdf_update` = 1', params: { bits: '34 8A', steps: 's24', cdf: 'skip0', nu: 1 } },
      { label: '채움 비트에 1이 섞인 타일', params: { bits: '4E CB 01' } }
    ]
  };
  withDefaults(symEngine);

  /* ---------- 그림 3. CDF 적응 계산기 ---------- */

  function cdfBars(steps, ctx) {
    // steps: [{cdf, sym}] — 걸음마다 세로 막대 하나를 누적 경계로 가른다(아래가 심볼 0).
    var it = [], n = steps.length, Wd = Math.max(n, 1), H = 1;
    for (var k = 0; k < n; k++) {
      var c = steps[k].cdf, N = c.length - 1, prev = 0;
      for (var s = 0; s < N; s++) {
        var top = s === N - 1 ? 32768 : c[s], y0 = 1 - prev / 32768, y1 = 1 - top / 32768;
        it.push({ t: 'rect', x: k + 0.08, y: y1, w: 0.84, h: Math.max(0, y0 - y1), cls: 'en-seg ' + (s % 2 ? 'en-b1' : 'en-b0') + (steps[k].sym === s ? ' en-hit' : '') });
        prev = top;
      }
    }
    [0.25, 0.5, 0.75].forEach(function (g) { it.push({ t: 'line', x1: 0, y1: 1 - g, x2: Wd, y2: 1 - g, cls: g === 0.5 ? 'en-mid' : 'en-grid' }); });
    it.push({ t: 'text', x: -0.15, y: 0, text: '1', anchor: 'end', cls: 'xf-lab xf-lab-dim', s: 0.88 });
    it.push({ t: 'text', x: -0.15, y: 1, text: '0', anchor: 'end', cls: 'xf-lab xf-lab-dim', s: 0.88 });
    var px = Math.min(F().fitWidth(ctx, 620), 620);
    return '<div class="xf-fig">' + F().svg({ xMin: -0.9, yMin: -0.06, xMax: Wd + 0.1, yMax: H + 0.06, px: px, font: 14, label: '걸음마다 CDF가 가르는 심볼 몫', items: it, mk: 'aec' }) +
      legend([['en-k-b0', '짝수 번 심볼의 몫'], ['en-k-b1', '홀수 번 심볼의 몫'], ['en-k-hit', '그 걸음에 복호한 심볼']]) + '</div>' +
      '<p class="xf-cap">왼쪽 첫 막대가 처음 CDF, 그다음은 심볼 하나를 복호해 갱신한 뒤의 CDF다. 아래에서부터 심볼 0, 1, …의 몫(cdf[ i ] / 32768의 차)이다.</p>';
  }
  function parseSyms(text, N) {
    var errs = [], out = [];
    String(text).split(/[\s,]+/).filter(Boolean).forEach(function (t) { var v = Number(t); if (!isFinite(v) || v < 0 || v >= N || v !== Math.round(v)) { errs.push('"' + t + '" — 0..' + (N - 1) + '이 아니라 뺐다'); return; } out.push(v); });
    return { syms: out.slice(0, 80), errs: errs.concat(out.length > 80 ? ['80개까지만 계산'] : []) };
  }
  var adaptEngine = {
    side: true,
    defaults: function () { return { cdf: 'deltaq', own: '8000 20000 28000 / 0', seq: '0 0 0 1 0 0 2 0 0 0 0 1 0 0 0 0 0 0 3 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0', R: 32768 }; },
    normalize: function (p) {
      var q = copyP(p); q.cdf = pickS(p.cdf, CDFLIST.map(function (c) { return c.id; })); q.own = String(p.own || ''); q.seq = String(p.seq || '');
      q.R = int(p.R, 32768, 65535); q.R = q.R - (q.R % 8); return q;
    },
    controls: function (p) {
      var c = [{ key: 'cdf', label: 'CDF', value: p.cdf, options: CDF_OPTS }];
      if (p.cdf === 'own') { c.push({ key: 'own', label: '누적 값들 / 속도 번호', type: 'text', value: p.own, note: '예: 8000 20000 28000 / 0 → N = 4' }); }
      c.push({ key: 'seq', label: '복호된 심볼 차례', type: 'text', value: p.seq, note: '이 CDF로 복호된 심볼을 차례로 넣는다' });
      c.push({ key: 'R', label: '구간 폭을 볼 SymbolRange', type: 'number', value: p.R, min: 32768, max: 65528, step: 8, note: '재정규화 뒤 SymbolRange는 32768 이상 65536 미만의 8의 배수다' });
      return c;
    },
    render: function (p, kit, ctx) {
      var C = pickCdf(p), c0 = C.cdf, N = c0.length - 1, S = parseSyms(p.seq, N), h = '', cdf = c0.slice(), steps = [{ cdf: c0.slice(), sym: -1 }], rows = [];
      var ri = c0[N - 1];
      S.syms.forEach(function (s, k) {
        var a = adapt(cdf, s);
        rows.push({ cells: [String(k + 1), String(s), String(cdf[N]), a.ti + ' → ' + a.base + ' + ' + a.adj + ' = ' + a.rate, a.cdf.slice(0, N - 1).join(' · '), probs(a.cdf).map(pct).join(' · ')] });
        cdf = a.cdf; steps.push({ cdf: cdf.slice(), sym: s });
      });
      h += F().kvTable([
        ['CDF', (C.entry ? C.entry.name + C.entry.idx.map(function (i) { return '[ ' + i + ' ]'; }).join('') : '직접 넣은 값') + ' — 값 ' + (N - 1) + '개 · 속도 번호 ' + ri + ' · count ' + c0[N] + ' (N = ' + N + ')'],
        ['처음 몫', probs(c0).map(function (x, i) { return i + ': ' + pct(x); }).join(' · ')],
        ['속도 (8.2.6)', 'rate = 3 + timeInterval + Min( FloorLog2( ' + N + ' ), 2 ) + Para_Adjustment_List[ ' + ri + ' ][ timeInterval ] — 행 ' + ri + ' = { ' + [0, 1, 2].map(function (t) { return PARA(ri, t); }).join(', ') + ' } → count 0..15: ' + (3 + Math.min(floorLog2(N), 2) + PARA(ri, 0)) + ', 16..31: ' + (4 + Math.min(floorLog2(N), 2) + PARA(ri, 1)) + ', 32: ' + (5 + Math.min(floorLog2(N), 2) + PARA(ri, 2))],
        ['끝 몫', probs(cdf).map(function (x, i) { return i + ': ' + pct(x); }).join(' · ') + ' (count ' + cdf[N] + ')']
      ], kit);
      h += cdfBars(steps, ctx);
      if (rows.length) { h += wrap(F().gridTable(['걸음', '심볼', 'count 전', 'timeInterval → rate', 'cdf[ 0..N − 2 ] 뒤', '몫 (심볼 0, 1, …)'], rows.slice(0, 40), kit, '심볼보다 앞 칸(i < symbol)은 cdf[ i ]를 rate만큼 0 쪽으로, 나머지는 32768 쪽으로 옮긴다. ' + (rows.length > 40 ? '40걸음까지 표로 보임(그림은 전부).' : ''))); }
      // 구간 폭 — Prob_Inc
      var cw = curs(cdf, p.R), prev = p.R;
      var rows2 = cw.map(function (x) { var w = prev - x.cur; prev = x.cur; return { cells: [String(x.s), String(x.f), String(x.pp), String(x.cur), String(w), pct(w / p.R), pct(probs(cdf)[x.s])] }; });
      h += wrap(F().gridTable(['심볼', 'f = 32768 − cdf[ s ]', 'pp = ( f >> 7 << 4 ) + Prob_Inc', 'cur', '구간 폭', '폭 / SymbolRange', 'CDF 몫'], rows2, kit,
        'SymbolRange = ' + p.R + '에서 끝 CDF로 나눈 구간이다. Prob_Inc[ ' + (N - 2) + ' ] = { ' + range(0, 7).map(function (s) { return PROB(N - 2, s); }).join(', ') + ' }가 몫이 0에 가까운 심볼에도 폭을 남긴다.'));
      // 프레임 끝·섞기
      var fe = frameEnd(cdf), bl = blendCdf(cdf, c0);
      h += F().kvTable([
        ['프레임 끝 (7.5)', '저장된 CDF를 그대로 옮기고 count만 ( 3 × ' + cdf[N] + ' ) >> 2 = ' + fe[N] + ' — 다음 프레임은 그 count에서 속도를 고른다'],
        ['섞기 blend_cdf (6.17.2)', '이 끝 CDF를 지금 CDF로, 처음 CDF를 저장된 다른 참조의 CDF로 보면: ' + cdfTxt(bl) + ' — 값과 count는 7 : 1로 섞고 속도 번호는 그대로']
      ], kit);
      h += list(kit, '입력', C.errs.concat(S.errs), 'warn');
      return h + chips(kit, R.adapt.concat(R.blend));
    },
    presets: [
      { label: 'delta_q_abs — 0이 잦음', params: {} },
      { label: 'skip_flag ctx 0 — 1만 32번', params: { cdf: 'skip0', seq: '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1' } },
      { label: '속도 번호가 다른 두 CDF', params: { cdf: 'own', own: '16384 / 50', seq: '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1' } },
      { label: '몫 0에 가까운 심볼 — Prob_Inc', params: { cdf: 'own', own: '32700 32740 32760 / 0', seq: '' } },
      { label: 'coeff_br — 3이 잦음', params: { cdf: 'br0', seq: '3 3 3 0 3 3 1 3 3 3 3 2 3 3 3 3 3 3 3 3' } }
    ]
  };
  withDefaults(adaptEngine);

  /* ---------- 그림 4. 타일과 CDF 저장 ---------- */

  function parseNums(text, lo, hi) { return String(text).split(/[\s,]+/).filter(Boolean).map(Number).filter(function (v) { return isFinite(v); }).map(function (v) { return clip3(lo, hi, Math.round(v)); }); }
  var tileEngine = {
    side: true,
    defaults: function () { return { cols: 2, rows: 2, avg: 0, type: 0, cuti: 1, tsb: 2, sizes: '420 300 512 180', cdf: 'skip0', seqs: '0 0 0 1 0; 1 1 1 1 1 1 1 1; 0 1 0 1; 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0' }; },
    normalize: function (p) {
      var q = copyP(p); q.cols = int(p.cols, 1, 8); q.rows = int(p.rows, 1, 8); q.avg = yn(p.avg); q.type = yn(p.type); q.tsb = int(p.tsb, 1, 4);
      q.cuti = int(p.cuti, 0, 63); q.sizes = String(p.sizes || ''); q.cdf = pickS(p.cdf, CDFLIST.map(function (c) { return c.id; }).filter(function (x) { return x !== 'own'; })); q.seqs = String(p.seqs || ''); return q;
    },
    controls: function (p) {
      return [
        { key: 'cols', label: 'TileCols', value: p.cols, options: opts(range(1, 8)), group: '타일 배치 (`tile_info( )`)' }, { key: 'rows', label: 'TileRows', value: p.rows, options: opts(range(1, 8)) },
        { key: 'tsb', label: 'TileSizeBytes', value: p.tsb, options: opts([1, 2, 3, 4]), note: '`tile_size_bytes_minus_1` + 1' },
        { key: 'sizes', label: '타일마다 tileSize (바이트)', type: 'text', value: p.sizes },
        { key: 'avg', label: '`enable_avg_cdf`', value: p.avg, options: YN, group: 'CDF 저장' }, { key: 'type', label: '`avg_cdf_type`', value: p.type, options: YN, note: '`enable_avg_cdf` = 1일 때만 읽는다' },
        { key: 'cuti', label: '`context_update_tile_id`', type: 'number', value: p.cuti, min: 0 },
        { key: 'cdf', label: '따라갈 CDF 한 줄', value: p.cdf, options: CDF_OPTS.filter(function (o) { return o.value !== 'own'; }) },
        { key: 'seqs', label: '타일마다 복호된 심볼 (타일은 ;로)', type: 'text', value: p.seqs }
      ];
    },
    render: function (p, kit, ctx) {
      var e = cdfEntry(p.cdf), c0 = cdfRow(e.name, e.idx), N = c0.length - 1, n = p.cols * p.rows, sizes = parseNums(p.sizes, 1, 1 << 24);
      var seqs = p.seqs.split(';').map(function (s) { return parseNums(s, 0, N - 1); });
      var o = tilePlan({ cols: p.cols, rows: p.rows, avg: p.avg, type: p.type, cuti: p.cuti, tsb: p.tsb, sizes: sizes, cdf: c0, seqs: seqs }), h = '';
      var mode = !o.multi ? '타일 하나 — `context_update_tile_id` = 0' : (p.avg && p.type ? '평균 — 앞 2^' + o.numLog2 + ' = ' + (1 << o.numLog2) + '개 타일' : '복사 — 타일 ' + o.cuti);
      h += F().kvTable([
        ['`tile_info( )`가 읽는 것', !o.multi ? '없음(타일이 하나면 `context_update_tile_id` = 0, 타일 크기 바이트도 없음)' : (o.readsCuti ? '`context_update_tile_id` f(' + o.cutiBits + ') — n = TileRowsLog2 ' + o.logR + ' + TileColsLog2 ' + o.logC + ', ' : '`context_update_tile_id`는 읽지 않음(평균), ') + '`tile_size_bytes_minus_1` f(2) = ' + (p.tsb - 1)],
        ['Saved CDF를 만드는 방식 (8.2.4)', mode + (o.multi ? ', numLog2 = Min( 3, FloorLog2( ' + n + ' ) ) = ' + o.numLog2 : '')],
        ['타일 그룹 페이로드', o.total + '바이트 — 마지막이 아닌 타일 앞마다 `tile_size_minus_1` le(' + (o.multi ? p.tsb : 0) + '), 마지막 타일은 남은 바이트 전부']
      ], kit);
      // 타일 격자
      var it = [];
      o.tiles.forEach(function (t) {
        it.push({ t: 'rect', x: t.col, y: t.row, w: 1, h: 1, cls: 'en-ctu ' + (t.copy || t.avg ? 'en-ctu-sync' : 'en-s0') });
        it.push({ t: 'text', x: t.col + 0.5, y: t.row + 0.35, text: 'TileNum ' + t.t });
        it.push({ t: 'text', x: t.col + 0.5, y: t.row + 0.68, text: t.copy ? '복사' : (t.avg ? '평균에 듦' : '버림'), cls: 'xf-lab xf-lab-dim', s: 0.93 });
      });
      var px = Math.min(F().fitWidth(ctx, 120 * p.cols), 520);
      h += '<div class="xf-fig">' + F().svg({ xMin: -0.05, yMin: -0.05, xMax: p.cols + 0.05, yMax: p.rows + 0.05, px: px, font: 13, label: '타일 격자와 Saved CDF에 드는 타일', items: it, mk: 'aet' }) +
        legend([['en-k-sync', 'Saved CDF에 드는 타일'], ['', '나머지 타일의 끝 CDF는 버린다']]) + '</div>';
      var rows = o.tiles.map(function (t) {
        var hdrBytes = t.hdr ? bits(t.size - 1, 8 * t.hdr) : '';
        var le = [];
        for (var i = 0; i < t.hdr; i++) { le.push(parseInt(hdrBytes.substr(8 * (t.hdr - 1 - i), 8), 2).toString(16).toUpperCase().replace(/^(.)$/, '0$1')); }
        return { cells: [String(t.t), t.off + '..' + (t.dataOff + t.size - 1), t.hdr ? (t.size - 1) + ' → ' + le.join(' ') : (t.last ? '없음 — 남은 sz' : '없음'), String(t.size), t.seq.length + '개', t.cdf.slice(0, N - 1).join(' · ') + ' | ' + t.cdf[N], t.copy ? '복사' : (t.avg ? '평균' : '—')] };
      });
      h += wrap(F().gridTable(['TileNum', '바이트 자리', '`tile_size_minus_1` → le 바이트', 'tileSize = init_symbol( sz )', '복호한 심볼', '타일 끝 CDF | count', 'Saved에'], rows, kit,
        '타일마다 init_symbol이 프레임 CDF를 Tile CDF로 복사해 새로 시작한다 — 타일끼리는 CDF를 나누지 않는다. tileSize에는 exit_symbol이 건너뛰는 채움 비트까지 들고, 마지막 타일은 OBU의 끝 비트까지 든다(6.19.1).'));
      if (o.saved) {
        h += F().kvTable([
          ['Saved CDF', cdfTxt(o.saved)],
          ['frame_end_update_cdf (7.5)', cdfTxt(o.frameEnd) + ' — count만 ( 3 × ' + o.saved[N] + ' ) >> 2'],
          ['그다음', '7.23이 refresh하는 슬롯마다 save_cdfs로 저장 → 뒤 프레임이 load_cdfs·blend_cdfs로 이어받는다']
        ], kit);
      } else { h += note(kit, 'Saved CDF를 만든 타일이 없다 — `context_update_tile_id`가 타일 수보다 크거나 같다.'); }
      h += list(kit, '규격 제약에 걸린 것', o.bad, 'bad');
      return h + chips(kit, R.tile);
    },
    presets: [
      { label: '2 × 2, 타일 1을 복사', params: {} },
      { label: '2 × 2, 평균', params: { avg: 1, type: 1 } },
      { label: '4 × 3, 평균은 앞 8개', params: { cols: 4, rows: 3, avg: 1, type: 1, sizes: '90 90 90 90 90 90 90 90 90 90 90 90', seqs: '1;1;1;1;1;1;1;1;0;0;0;0' } },
      { label: '타일 하나', params: { cols: 1, rows: 1, sizes: '800', seqs: '0 0 1 0 0 0 1' } },
      { label: 'TileSizeBytes 1에 큰 타일', params: { tsb: 1, sizes: '300 200 100 50' } }
    ]
  };
  withDefaults(tileEngine);

  /* ---------- 그림 5. 이웃 기반 CDF 선택 ---------- */

  var BS_LIST = ['BLOCK_4X4', 'BLOCK_8X8', 'BLOCK_16X8', 'BLOCK_8X16', 'BLOCK_16X16', 'BLOCK_32X16', 'BLOCK_32X32', 'BLOCK_64X64', 'BLOCK_4X16', 'BLOCK_16X4'];
  function bsDims(name) { var m = /BLOCK_(\d+)X(\d+)/.exec(name); return [Number(m[1]) >> 2, Number(m[2]) >> 2]; }
  function sbLog2(sb) { var b = T.BLOCK.filter(function (x) { return x[1] === sb; })[0]; return T.MIW.v[b[0]]; }
  function uniqPos(nb) { var keys = [], u = []; nb.cand.forEach(function (c) { var k = c.r + ',' + c.c; if (keys.indexOf(k) < 0) { keys.push(k); u.push(c); } }); return u; }
  var nbrEngine = {
    side: true,
    defaults: function () { return { bs: 'BLOCK_16X8', r: 20, c: 8, sb: 'BLOCK_64X64', rs: 0, cs: 0, s0: 'interskip', s1: 'inter', s2: 'intra', s3: 'interskip', sm: 0 }; },
    normalize: function (p) {
      var q = copyP(p); q.bs = pickS(p.bs, BS_LIST); q.sb = pickS(p.sb, ['BLOCK_64X64', 'BLOCK_128X128', 'BLOCK_256X256']);
      q.r = int(p.r, 0, 255); q.c = int(p.c, 0, 255); q.rs = int(p.rs, 0, q.r); q.cs = int(p.cs, 0, q.c); q.sm = yn(p.sm);
      ['s0', 's1', 's2', 's3'].forEach(function (k) { q[k] = nstate(p[k]).id; });
      return q;
    },
    geo: function (p) {
      var d = bsDims(p.bs);
      return neighbors({ r: p.r, c: p.c, bw4: d[0], bh4: d[1], sbLog2: sbLog2(p.sb), rs: p.rs, cs: p.cs, re: 1 << 12, ce: 1 << 12 });
    },
    controls: function (p) {
      var nb = this.geo(p), u = uniqPos(nb), so = NSTATE.map(function (s) { return { value: s.id, label: s.label.replace(/`/g, '') }; });
      var c = [
        { key: 'bs', label: '블록 크기', value: p.bs, options: opts(BS_LIST), group: '블록과 타일 (4×4 단위)' },
        { key: 'r', label: 'MiRow', type: 'number', value: p.r, min: 0 }, { key: 'c', label: 'MiCol', type: 'number', value: p.c, min: 0 },
        { key: 'sb', label: 'SbSize', value: p.sb, options: opts(['BLOCK_64X64', 'BLOCK_128X128', 'BLOCK_256X256']) },
        { key: 'rs', label: 'MiRowStart (타일 위)', type: 'number', value: p.rs, min: 0 }, { key: 'cs', label: 'MiColStart (타일 왼쪽)', type: 'number', value: p.cs, min: 0 }
      ];
      u.forEach(function (x, i) { c.push({ key: 's' + i, label: '자리 ( ' + x.r + ', ' + x.c + ' )' + (x.inside ? '' : ' — 타일 밖'), value: p['s' + i], options: so, group: i === 0 ? '이웃 자리의 블록 (위치가 겹치면 한 자리)' : undefined }); });
      c.push({ key: 'sm', label: '지금 블록의 `skip_mode`', value: p.sm, options: YN });
      return c;
    },
    render: function (p, kit, ctx) {
      var nb = this.geo(p), u = uniqPos(nb), d = bsDims(p.bs), h = '', sl = sbLog2(p.sb), sb4 = 1 << sl;
      function stOf(r, c) { for (var i = 0; i < u.length; i++) { if (u[i].r === r && u[i].c === c) { return nstate(p['s' + i]); } } return NSTATE[0]; }
      var cst = function (k) { var x = nb.cand[k]; return stOf(x.r, x.c); };
      var ctxs = nbrCtx(nb, cst, p.sm);
      // 격자
      var x0 = p.c - 3, y0 = p.r - 3, x1 = p.c + d[0] + 2, y1 = p.r + d[1] + 2, it = [];
      for (var yy = y0; yy < y1; yy++) { for (var xx = x0; xx < x1; xx++) { var out = xx < p.cs || yy < p.rs || xx < 0 || yy < 0; it.push({ t: 'rect', x: xx, y: yy, w: 1, h: 1, cls: 'en-cell ' + (out ? 'en-c-none' : 'en-s0') }); } }
      it.push({ t: 'rect', x: p.c, y: p.r, w: d[0], h: d[1], cls: 'en-sel' });
      var sbTop = (p.r >> sl) << sl;
      if (sbTop > y0 && sbTop < y1) { it.push({ t: 'line', x1: x0, y1: sbTop, x2: x1, y2: sbTop, cls: 'en-sbline' }); }
      if (p.rs > y0) { it.push({ t: 'line', x1: x0, y1: p.rs, x2: x1, y2: p.rs, cls: 'en-tileb' }); }
      if (p.cs > x0) { it.push({ t: 'line', x1: p.cs, y1: y0, x2: p.cs, y2: y1, cls: 'en-tileb' }); }
      nb.cand.forEach(function (cd, k) {
        var tag = (cd.pos ? 'P' : '') + (cd.buf ? 'B' : '');
        it.push({ t: 'text', x: cd.c + 0.5, y: cd.r + 0.32 + (k >= 2 && (nb.cand[k - 2].r === cd.r && nb.cand[k - 2].c === cd.c) ? 0.36 : 0), text: (k + 1) + (tag ? ' ' + tag : ' ✕'), s: 0.93 });
      });
      var px = Math.min(F().fitWidth(ctx, 520), 520);
      h += '<div class="xf-fig">' + F().svg({ xMin: x0 - 0.1, yMin: y0 - 0.1, xMax: x1 + 0.1, yMax: y1 + 0.1, px: px, font: 13, label: '지금 블록과 이웃 후보 넷', items: it, mk: 'aen' }) +
        legend([['en-k-tmpl', '지금 블록'], ['en-k-none', '타일 밖'], ['en-k-endS', '슈퍼블록 행 경계'], ['en-k-endT', '타일 경계']]) + '</div>' +
        '<p class="xf-cap">칸 하나가 4×4. 번호는 add_neighbor를 부르는 차례이고, P는 NPos에, B는 NPosBuf에 들었다는 뜻이다(✕는 어느 쪽에도 못 듦).</p>';
      var rows = nb.cand.map(function (cd) {
        return { cells: [String(cd.k + 1) + ' ' + cd.name, '( ' + cd.r + ', ' + cd.c + ' )', cd.inside ? '안' : '밖', cd.aboveSb ? '다름' : '같음', cd.pos ? 'NPos[ ' + nb.NPos.filter(function (x) { return x[2] < cd.k; }).length + ' ]' : '—', cd.buf ? 'NPosBuf[ ' + nb.NPosBuf.filter(function (x) { return x[2] < cd.k; }).length + ' ]' : '—'] };
      });
      h += wrap(F().gridTable(['후보', '( 행, 열 )', 'is_inside (타일)', '슈퍼블록 행', 'NPos', 'NPosBuf'], rows, kit,
        'add_neighbor는 넷을 차례로 보며 NPos와 NPosBuf에 둘씩까지 담는다. NPos는 위 슈퍼블록 행에 있는 자리를 빼고, NPosBuf는 뺀지 않는다. 같은 자리가 두 번 담길 수도 있다.'));
      var rows2 = ctxs.map(function (x) {
        var tb = T.CDF[x.cdf], ok = tb && x.ctx < tb.d[0], cdf = ok ? cdfRow(x.cdf, [x.ctx]) : null;
        return { cells: ['`' + x.se + '`', x.list, x.rule, String(x.ctx), cdf ? x.cdf + '[ ' + x.ctx + ' ] — 심볼 0의 몫 ' + pct(probs(cdf)[0]) : '—'] };
      });
      h += wrap(F().gridTable(['구문 요소', '이웃 목록', 'ctx 규칙 (8.3.2)', 'ctx', '기본 CDF (9.3)'], rows2, kit, '이웃 자리의 블록 값은 그 블록을 복호할 때 5.20.4.1이 4×4 칸마다 적어 둔 배열 값이다.'));
      return h + chips(kit, R.nbr);
    },
    presets: [
      { label: '16×8 블록 — 이웃 둘', params: {} },
      { label: '슈퍼블록 행 맨 위', params: { r: 16, c: 8, rs: 0, s0: 'intra', s1: 'interskip', s2: 'intra', s3: 'interskip' } },
      { label: '타일 왼쪽 끝 4×4 — 위가 두 번', params: { bs: 'BLOCK_4X4', r: 5, c: 8, cs: 8, s0: 'interskip', s1: 'interskip' } },
      { label: '타일 왼쪽 위 모서리', params: { bs: 'BLOCK_8X8', r: 0, c: 0, rs: 0, cs: 0 } },
      { label: 'MRL 이웃 — 인트라', params: { s0: 'mrl2', s1: 'mrl1', s2: 'dip', s3: 'intra' } }
    ]
  };
  withDefaults(nbrEngine);

  /* ---------- 그림 6. 계수 구문 계산기 ---------- */

  var TX_OPTS = T.TXSIZE.map(function (r) { return { value: r[0], label: r[1] }; });
  var coefEngine = {
    side: true,
    defaults: function () { return { t: 1, plane: 0, cls: 0, inter: 0, tcq: 0, ph: 0, qidx: 120, aLv: 2, lLv: 1, aDc: 2, lDc: 0, same: 0, bigger: 0, eobU: 1, lv: '9 -3 2 0 1 0 0 0; 4 2 -1 1 0 0 0 0; -2 1 1 0 0 0 0 0; 1 0 0 -1 0 0 0 0; 0 1 0 0 0 0 0 0', sel: 0 }; },
    normalize: function (p) {
      var q = copyP(p); q.t = pick1(p.t, range(0, 24)); q.plane = pick1(p.plane, [0, 1, 2]); q.cls = pick1(p.cls, [0, 1, 2]); q.inter = yn(p.inter); q.tcq = yn(p.tcq); q.ph = yn(p.ph);
      if (q.tcq) { q.ph = 0; }
      q.qidx = int(p.qidx, 0, 255); q.aLv = int(p.aLv, 0, 4); q.lLv = int(p.lLv, 0, 4); q.aDc = pick1(p.aDc, [0, 1, 2]); q.lDc = pick1(p.lDc, [0, 1, 2]);
      q.same = yn(p.same); q.bigger = yn(p.bigger); q.eobU = yn(p.eobU); q.lv = String(p.lv || '');
      var W = Math.min(32, tx('Tx_Width', q.t)), H = Math.min(32, tx('Tx_Height', q.t)); q.sel = int(p.sel, 0, W * H - 1);
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 't', label: 'TxSize', value: p.t, options: TX_OPTS, group: '변환 블록' },
        { key: 'plane', label: 'plane', value: p.plane, options: [{ value: 0, label: '0 (Y)' }, { value: 1, label: '1 (U)' }, { value: 2, label: '2 (V)' }] },
        { key: 'cls', label: 'txClass', value: p.cls, options: [{ value: 0, label: 'TX_CLASS_2D' }, { value: 1, label: 'TX_CLASS_HORIZ (H_*)' }, { value: 2, label: 'TX_CLASS_VERT (V_*)' }] },
        { key: 'inter', label: '`is_inter`', value: p.inter, options: YN },
        { key: 'tcq', label: '`allow_tcq`', value: p.tcq, options: YN, note: '루마 · TX_CLASS_2D일 때 useTcq' },
        { key: 'ph', label: '`allow_parity_hiding`', value: p.ph, options: YN, note: '`allow_tcq` = 1이면 0' },
        { key: 'qidx', label: '`base_q_idx` (기본 CDF 네 벌 고르기)', type: 'number', value: p.qidx, min: 0, max: 255 },
        { key: 'lv', label: '계수 값 (줄은 ;, 부호 포함 — `read_quant` 뒤 quant)', type: 'text', value: p.lv, group: '계수' },
        { key: 'aLv', label: '위 AboveLevelContext', value: p.aLv, options: opts([0, 1, 2, 3, 4]), group: '이웃 변환 블록이 남긴 값 (칸마다 같다고 봄)' },
        { key: 'lLv', label: '왼쪽 LeftLevelContext', value: p.lLv, options: opts([0, 1, 2, 3, 4]) },
        { key: 'aDc', label: '위 AboveDcContext', value: p.aDc, options: [{ value: 0, label: '0 (DC 0)' }, { value: 1, label: '1 (DC 음수)' }, { value: 2, label: '2 (DC 양수)' }] },
        { key: 'lDc', label: '왼쪽 LeftDcContext', value: p.lDc, options: [{ value: 0, label: '0 (DC 0)' }, { value: 1, label: '1 (DC 음수)' }, { value: 2, label: '2 (DC 양수)' }] }
      ];
      if (p.plane === 0) { c.push({ key: 'same', label: '블록 크기 = 변환 크기', value: p.same, options: YN }); }
      if (p.plane === 2) { c.push({ key: 'bigger', label: '블록 넓이 > 변환 넓이', value: p.bigger, options: YN }); c.push({ key: 'eobU', label: 'EobU ≠ 0 (U 블록에 계수)', value: p.eobU, options: YN }); }
      var W = Math.min(32, tx('Tx_Width', p.t)), H = Math.min(32, tx('Tx_Height', p.t));
      c.push({ key: 'sel', label: '자세히 볼 계수 (pos)', type: 'number', value: p.sel, min: 0, max: W * H - 1, note: '그림의 칸을 눌러도 된다' });
      return c;
    },
    pickAt: function (p, x, y) {
      var W = Math.min(32, tx('Tx_Width', p.t)), H = Math.min(32, tx('Tx_Height', p.t)), cx = Math.floor(x), cy = Math.floor(y);
      if (cx < 0 || cy < 0 || cx >= W || cy >= H) { return null; }
      var q = copyP(p); q.sel = cy * W + cx; return q;
    },
    render: function (p, kit, ctx) {
      var W = Math.min(32, tx('Tx_Width', p.t)), H = Math.min(32, tx('Tx_Height', p.t)), L = parseLevels(p.lv, W, H);
      var r = coeffs({ t: p.t, plane: p.plane, txClass: p.cls, isInter: p.inter, tcq: p.tcq, ph: p.ph, qidx: p.qidx, q: L.q, aLv: p.aLv, lLv: p.lLv, aDc: p.aDc, lDc: p.lDc, sameSize: p.same, bigger: p.bigger, eobU: p.eobU, fsc: 0 }), h = '';
      var az = r.allZero, azc = cdfRow(az.cdfName, az.idx);
      var kv = [
        ['TxSize', TXNAME[p.t] + ' — 읽는 영역 ' + W + '×' + H + (W < tx('Tx_Width', p.t) || H < tx('Tx_Height', p.t) ? '(32 넘는 변은 32까지만, Adjusted_Tx_Size ' + TXNAME[r.adj] + ')' : '') + ', txSzCtx = ( Tx_Size_Sqr + Tx_Size_Sqr_Up + 1 ) >> 1 = ' + r.txSzCtx + ', segEob = ' + r.segEob],
        ['기본 CDF 벌 (init_coeff_cdfs)', '`base_q_idx` ' + p.qidx + ' → idx ' + r.qi + ' (≤ 90 · ≤ 140 · ≤ 190 · 그 위)'],
        ['`all_zero` = ' + r.az, 'ctx = ' + az.ctx + ' (' + az.why + ') → ' + az.arr + ' — 1의 몫 ' + pct(probs(azc)[1])]
      ];
      if (r.eob) {
        var ei = r.eobInfo;
        kv.push(['eob = ' + r.eob, 'eobMultisize = ' + ei.ems + ' → `' + ei.name + '` = ' + ei.sym + ' (ctx ' + ei.ctx + (ei.ctx === 2 ? ', 크로마' : (ei.ctx ? ', 인터' : ', 인트라')) + ')' + (ei.extra ? ', `' + ei.extra.name + '` L(' + ei.extra.n + ') = ' + ei.extra.v : '') +
          ' → eobPt ' + ei.ept + ', 바탕 ' + ei.base + (ei.ebits.length ? ' + 나머지 ' + ei.rest + ' = ' + ei.ebits.map(function (b) { return '`' + b.name + '` ' + b.d + ' ' + b.v; }).join(', ') : '')]);
        kv.push(['useTcq · parityHiding', (r.useTcq ? 'useTcq 1' : 'useTcq 0') + ' · ' + (r.parity ? 'parityHiding 1 → numNz ' + r.numNz + (r.isHidden ? ' ≥ PHTHRESH ' + PHTHRESH + ' → isHidden 1, sumAbs1 ' + r.sumAbs1 : ' < ' + PHTHRESH + ' → isHidden 0') : 'parityHiding 0')]);
        kv.push(['이 블록이 남기는 값', 'culLevel ' + r.culLevel + ' · dcCategory ' + r.dcCategory + ' → 오른쪽·아래 변환 블록의 `all_zero`·`dc_sign` ctx']);
      } else { kv.push(['이 블록이 남기는 값', 'culLevel 0 · dcCategory 0']); }
      h += F().kvTable(kv, kit);
      // 격자 — 칸에 값, 아래 작은 글자로 스캔 번호
      var it = [], inv = {};
      r.scan.forEach(function (pos, c) { inv[pos] = c; });
      for (var pos = 0; pos < W * H; pos++) {
        var rr = Math.floor(pos / W), cc = pos % W, lf = lfLimits(rr, cc, p.cls, p.plane), c0 = inv[pos], dec = r.eob && c0 < r.eob;
        it.push({ t: 'rect', x: cc, y: rr, w: 1, h: 1, cls: 'en-cell ' + (!dec ? 'en-c-none' : (lf ? 'en-c-rem' : 'en-c-p1')) + (r.eob && c0 === r.eob - 1 ? ' en-c-last' : '') });
        if (W <= 16) {
          it.push({ t: 'text', x: cc + 0.5, y: rr + 0.4, text: String(L.q[pos]), s: W > 8 ? 0.93 : 1.1 });
          if (W <= 8) { it.push({ t: 'text', x: cc + 0.5, y: rr + 0.78, text: 'c' + c0, cls: 'xf-lab xf-lab-dim', s: 0.93 }); }
        }
      }
      var sr = Math.floor(p.sel / W), sc = p.sel % W;
      it.push({ t: 'rect', x: sc, y: sr, w: 1, h: 1, cls: 'en-sel' });
      var px = Math.min(F().fitWidth(ctx, 40 * W), 520);
      h += '<div class="xf-fig">' + F().svg({ xMin: -0.05, yMin: -0.05, xMax: W + 0.05, yMax: H + 0.05, px: px, font: 13, label: '변환 블록 계수와 스캔 차례', items: it, mk: 'aek', click: true }) +
        legend([['en-k-rem', '저주파(get_lf_limits) — 읽는 계수'], ['en-k-p1c', '고주파 — 읽는 계수'], ['en-k-none', '읽지 않음 (스캔 eob 뒤)'], ['en-k-last', 'eob − 1 자리'], ['en-k-tmpl', '고른 계수']]) + '</div>' +
        '<p class="xf-cap">' + (W <= 8 ? '칸의 큰 글자가 계수 값, 작은 글자가 스캔 번호 c다. ' : '') + '첫 고리는 c = eob − 1에서 0까지 레벨을, 둘째 고리는 같은 차례로 부호와 Golomb 나머지를 읽는다.</p>';
      if (r.eob) {
        var lim = 48;
        var rows = r.levels.slice(0, lim).map(function (e) {
          var b = e.base, br = e.br;
          return { cells: ['c' + e.c + ' (' + e.row + ', ' + e.col + ')', e.isLf ? 'LF' : 'HF', '`' + b.name + '` = ' + b.v, (b.mag !== undefined ? 'mag ' + b.mag + ' → ' : '') + b.arr, br ? '`coeff_br` = ' + br.v + ' · mag ' + br.mag + ' → ' + br.arr : '—', String(e.level), r.useTcq && e.tcqAfter !== undefined ? (e.tcqBefore !== undefined ? e.tcqBefore : 0) + ' → ' + e.tcqAfter : '—'], on: e.pos === p.sel };
        });
        h += (F().gridTable(['c (행, 열)', '영역', 'base 구문', 'CDF (8.3.2)', 'coeff_br', 'level', 'tcqState'], rows, kit,
          '첫 고리 — 레벨이 이웃(오른쪽·아래 쪽, 이미 읽은 계수)의 Level로 ctx를 정한다. ' + (r.levels.length > lim ? lim + '줄까지만 보임. ' : '') + 'coeff_base_eob는 0이 아님을 알므로 값 + 1이 level이다.'));
        var rows2 = r.signs.slice(0, lim).map(function (s) {
          var q = s.rq;
          return { cells: ['c' + s.c, s.name ? '`' + s.name + '` = ' + s.v + (s.arr ? ' → ' + s.arr : ' — L(1)') : '—', q.read ? 'pred ' + q.pred + ' → m ' + q.m + ', cMax ' + q.cMax : '—',
            q.read ? '`' + q.qbits + '`' + (q.gbits ? ' `' + q.gbits + '`' : '') + ' · `coeff_rem` L(' + q.len + ') ' + (q.len ? q.rbits : '') + ' → x ' + q.x : '—', q.read ? q.avg0 + ' → ' + q.avg1 : '—', String(s.quant), String(s.Quant)], on: s.pos === p.sel };
        });
        h += (F().gridTable(['c', '부호', '`read_quant` 길이 고르기', 'q_length_bit · golomb · coeff_rem', 'hrLevelAvg', 'quant', 'Quant'], rows2, kit,
          '둘째 고리 — quant ≥ maxLevel' + (r.useTcq ? ' − 1(TCQ)' : '') + '이면 앞 계수들의 hrLevelAvg로 길이를 정해 나머지를 L(1)로 읽는다. q_length_bit는 1이 나올 때까지(최대 cMax개), 모두 0이면 golomb_length_bit로 길이를 늘린다.'));
        var e = r.byPos[p.sel];
        if (e) {
          var det = [['고른 계수', 'pos ' + p.sel + ' = ( ' + e.row + ', ' + e.col + ' ), c = ' + e.c + ', ' + (e.isLf ? '저주파' : '고주파') + ', maxLevel ' + e.maxLevel]];
          [e.base, e.br].forEach(function (x) {
            if (!x) { return; }
            var cd = cdfRow(x.cdfName, x.idx);
            det.push(['`' + x.name + '` ' + x.arr, x.cdfName + '[ ' + x.idx.join(' ][ ') + ' ] = ' + cdfTxt(cd) + ' → 몫 ' + probs(cd).map(pct).join(' · ') + (x.used ? ' · 본 이웃 ' + x.used.map(function (u) { return '( ' + u[0] + ', ' + u[1] + ' ) ' + u[2]; }).join(', ') : '')]);
          });
          h += F().kvTable(det, kit);
        } else { h += note(kit, '고른 계수는 eob 뒤라 읽지 않는다.'); }
      }
      h += list(kit, '알림', r.warn, 'warn') + list(kit, '입력', L.errs, 'warn');
      h += note(kit, '그림은 `fsc_mode`(IDTX 정방향 계수 구문)와 무손실 블록을 다루지 않는다. 이웃 변환 블록의 값은 칸마다 같다고 보고, 계수 값은 TCQ 매핑 전의 quant(둘째 고리의 `read_quant`가 돌려준 값)로 넣는다.');
      return h + chips(kit, R.coef);
    },
    presets: [
      { label: 'VVC 계수 계산기와 같은 계수', params: {} },
      { label: 'TCQ 켜기', params: { tcq: 1 } },
      { label: 'parity hiding — DC 숨김', params: { ph: 1, lv: '4 -3 2 0 1 0 0 0; 4 2 -1 1 0 0 0 0; -2 1 1 0 0 0 0 0; 1 0 0 -1 0 0 0 0; 0 1 0 0 0 0 0 0' } },
      { label: '큰 값 — Golomb 길이', params: { lv: '40 -25 9 0; 18 7 0 0; 6 0 0 0; 0 0 0 0', t: 0 } },
      { label: 'U 평면 4×4', params: { plane: 1, t: 0, lv: '3 1 0 0; -1 1 0 0; 0 0 0 0; 1 0 0 0' } },
      { label: 'H_* 계열 (열 스캔)', params: { cls: 1, lv: '5 0 0 0 0 0 0 0; 3 0 0 0 0 0 0 0; -2 0 0 0 0 0 0 0; 1 0 0 0 0 0 0 0; 1 0 0 0 0 0 0 0' } },
      { label: '모두 0 — all_zero', params: { lv: '0' } }
    ]
  };
  withDefaults(coefEngine);

  /* ---------- 한눈에 — 파싱 차례 ---------- */

  function flowHTML(kit) {
    var f = kit.fmt;
    function step(no, name, cond, io) {
      return '<li class="lf-step"><div class="lf-sh"><span class="ov-no" aria-hidden="true">' + no + '</span><span class="lf-sn">' + f(name) + '</span>' +
        (cond ? '<span class="lf-cond">' + f(cond) + '</span>' : '') + '</div><div class="lf-io">' + f(io) + '</div></li>';
    }
    return '<div class="lf-chain" id="fig-flow"><h3 class="subhead">타일 그룹 하나를 읽을 때 — 비트에서 구문 요소까지 (5.2 · 5.20 · 8)</h3>' +
      '<p class="sub-lead">' + f('OBU 헤더·시퀀스 헤더·프레임 헤더는 서술자(f(n)·uvlc()·su(n)·ns(n) 등)로 비트를 바로 읽고, 산술 부호는 타일 데이터에만 쓴다. 타일마다 심볼 복호기를 새로 시작하는 차례를 규격이 부르는 순서대로 늘어놓았다.') + '</p>' +
      '<ol class="lf-steps-flow">' +
      step('1', 'OBU 길이 (부록 B)', '길이 구분 비트스트림', '`num_bytes_in_obu` leb128() → `open_bitstream_unit( sz )` — OBU 헤더에는 크기 필드가 없다') +
      step('2', 'OBU 헤더 · 프레임 헤더 (5.2 · 5.18)', 'f(n) · uvlc() · su(n) · ns(n) …', '산술 부호를 쓰지 않는 OBU는 페이로드 끝에서 `trailing_bits( )`로 마무리한다. 타일 그룹 OBU(usedArith)는 그것을 exit_symbol이 대신한다') +
      step('3', '타일 그룹 헤더 → `byte_alignment( )` (5.19)', '바이트 경계', '`tile_group_payload( sz )` — 남은 바이트가 타일들의 몫') +
      step('4', '타일 크기 (5.20.1)', '마지막 타일이 아니면', '`tile_size_minus_1` le(TileSizeBytes) → tileSize. 마지막 타일은 남은 sz 전부') +
      step('5', 'init_symbol( tileSize ) (8.2.2)', '타일마다', '15비트 창 SymbolValue · SymbolRange 32768 · SymbolMaxBits, 그리고 프레임 CDF를 Tile CDF로 복사') +
      step('6', 'decode_tile — S() · L(n) · NS(n) (8.3 · 8.2)', '구문 요소마다', 'S()는 8.3.2가 고른 CDF로 read_symbol(그 CDF를 적응), L(n)은 read_bool n번, NS(n)은 L로 짠 ns(n)') +
      step('7', 'exit_symbol (8.2.4)', '타일 끝', '끝 비트 1 자리 검사, 채움 0 건너뛰기, `context_update_tile_id` 타일 복사 또는 앞 타일들 평균으로 Saved CDF') +
      step('8', 'frame_end_update_cdf (7.5)', '마지막 타일 뒤', 'Saved CDF → 프레임 CDF, count는 3/4로. 7.23이 refresh 슬롯에 save_cdfs → 뒤 프레임이 load_cdfs · blend_cdfs') +
      '</ol>' + chips(kit, R.flow) + '</div>';
  }

  /* ---------- 마운트 ---------- */

  function section(id, title, lead) {
    return '<section class="if-sec xf-sec" id="' + id + '" aria-labelledby="' + id + '-h"><h3 id="' + id + '-h">' + title + '</h3>' +
      (lead ? '<p class="sub-lead">' + lead + '</p>' : '') + '<div class="xf-mount"></div></section>';
  }

  window.CARD_FIG = {
    calc: calc,
    refs: R,
    engines: { desc: descEngine, sym: symEngine, adapt: adaptEngine, tile: tileEngine, nbr: nbrEngine, coef: coefEngine },
    mount: function (host, kit) {
      var f = kit.fmt;
      var ov = document.getElementById('overview-body');
      if (ov) {
        var box = document.createElement('div');
        box.innerHTML = flowHTML(kit);
        var lead = ov.querySelector('.part-lead');
        ov.insertBefore(box.firstChild, lead ? lead.nextSibling : ov.firstChild);
      }
      host.innerHTML =
        section('fig-desc', '서술자 파서', f('f(n)·uvlc()·leb128()·ns(n) 같은 서술자로 비트열을 읽고, 값을 비트열로 바꿔 되읽어 봅니다. VVC 이진화 계산기의 ue(v)·se(v)와 견주어 보세요.')) +
        section('fig-symbol', '심볼 복호기 스텝 실행기', f('타일 데이터와 요청 차례(read_symbol·read_bool·read_literal)를 넣으면 init_symbol부터 걸음마다 SymbolValue·SymbolRange·SymbolMaxBits, 심볼마다의 cur, CDF 적응을 보이고 끝에서 exit_symbol의 끝 비트를 검사합니다. VVC 산술 복호 엔진 스텝 실행기와 같은 비트열로 견주어 보세요.')) +
        section('fig-adapt', 'CDF 적응 계산기', f('기본 CDF 한 줄과 복호된 심볼 차례를 넣으면 8.2.6의 timeInterval·rate·갱신을 걸음마다 따라가고, 그 CDF가 SymbolRange를 가르는 폭(Prob_Inc)과 프레임 끝·섞기 결과를 보입니다.')) +
        section('fig-tile', '타일과 CDF 저장', f('타일 배치·타일 크기·`enable_avg_cdf`·`context_update_tile_id`로 타일 그룹 페이로드의 바이트 자리와, 어느 타일의 끝 CDF가 다음 프레임으로 넘어가는지(복사·평균), 프레임 끝 count를 계산합니다. VVC의 초기화 자리·엔트리 포인트 그림과 견주어 보세요.')) +
        section('fig-nbr', '이웃 기반 CDF 선택', f('블록 자리와 타일·슈퍼블록 경계로 add_neighbor의 NPos·NPosBuf를 구하고, 이웃 블록의 값으로 `skip_flag`·`is_inter` 등의 ctx와 그 기본 CDF를 봅니다.')) +
        section('fig-coef', '계수 구문 계산기 — CDF 선택과 Golomb 나머지', f('변환 블록의 계수 값을 넣으면 `coeffs( )`의 차례대로 `all_zero`, eob, 첫 고리의 `coeff_base`·`coeff_br`와 그 CDF, 둘째 고리의 부호와 `read_quant` 비트를 구합니다. VVC 계수 구문 계산기와 같은 계수로 견주어 보세요.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return { desc: P(m[0], descEngine, kit), sym: P(m[1], symEngine, kit), adapt: P(m[2], adaptEngine, kit), tile: P(m[3], tileEngine, kit), nbr: P(m[4], nbrEngine, kit), coef: P(m[5], coefEngine, kit) };
    }
  };
})();
