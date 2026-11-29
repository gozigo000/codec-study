/* VVC 엔트로피 복호 그림 엔진 — 서술자 파싱(9.2), 이진화(9.3.3), 문맥 변수 초기화(9.3.2.2)와 상태 전이(9.3.4.3.2.2),
   산술 복호 엔진(9.3.2.5·9.3.4.3), 계수 구문(7.3.11.11)의 문맥 선택(9.3.4.2.4~9.3.4.2.9)·Rice 파라미터(9.3.3.2),
   초기화·저장·동기화 자리와 엔트리 포인트(9.3.1·9.3.2.1·7.3.11.1·7.4.8).
   표 값은 entropy.tables.js(규격 표에서 스크립트로 옮긴 값)를 쓴다. 계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다.
   그리기는 assets/interfig.js가 맡는다. */
(function () {
  'use strict';

  var T = window.VVC_ENTROPY_TABLES;

  /* ---------- 공통 ---------- */

  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function int(v, lo, hi) { v = Math.round(Number(v)); if (!isFinite(v)) { v = lo; } return clip3(lo, hi, v); }
  function yn(v) { return Number(v) ? 1 : 0; }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  function rep(ch, n) { var s = ''; for (var i = 0; i < n; i++) { s += ch; } return s; }
  function floorLog2(x) { var k = -1; while (x >= 1) { x = Math.floor(x / 2); k++; } return k; }        // Floor( Log2( x ) ), x ≥ 1
  function ceilLog2(x) { var k = 0; while (Math.pow(2, k) < x) { k++; } return k; }                    // Ceil( Log2( x ) ), x ≥ 1
  function bits(v, n) { var s = ''; for (var i = n - 1; i >= 0; i--) { s += Math.floor(v / Math.pow(2, i)) % 2 ? '1' : '0'; } return s; }

  /* ---------- 1. 이진화 (9.3.3.3 ~ 9.3.3.14)와 Exp-Golomb 파싱 (9.2) ---------- */

  // 9.3.3.7 — fixedLength = Ceil( Log2( cMax + 1 ) ), binIdx 0이 MSB.
  function fl(v, cMax) { return bits(v, ceilLog2(cMax + 1)); }

  // 9.3.3.3 — 앞(prefix)은 prefixVal = symbolVal >> cRiceParam의 잘린 단항, 뒤(suffix)는 cMax > symbolVal이고 cRiceParam > 0일 때 FL.
  function tr(v, cMax, c) {
    var pv = v >> c, top = cMax >> c, pre, suf = '';
    pre = pv < top ? rep('1', pv) + '0' : rep('1', top);
    if (cMax > v && c > 0) { suf = fl(v - (pv << c), (1 << c) - 1); }
    return { prefix: pre, suffix: suf, bins: pre + suf, prefixVal: pv };
  }

  // 9.3.3.4 — n = cMax + 1, k = Floor( Log2( n ) ), u = ( 1 << ( k + 1 ) ) − n (식 1540).
  function tb(v, cMax) {
    var n = cMax + 1, k = floorLog2(n), u = (1 << (k + 1)) - n;
    return v < u ? { bins: fl(v, (1 << k) - 1), k: k, u: u, short: true } : { bins: fl(v + u, (1 << (k + 1)) - 1), k: k, u: u, short: false };
  }

  // 9.3.3.5 — 식 1541 그대로.
  function egk(v, k) {
    var absV = Math.abs(v), out = '', stop = 0, pre = '';
    do {
      if (absV >= (1 << k)) { out += '1'; absV -= (1 << k); k++; }
      else {
        out += '0'; pre = out;
        while (k--) { out += ((absV >> k) & 1) ? '1' : '0'; }
        stop = 1;
      }
    } while (!stop);
    return { bins: out, prefix: pre, suffix: out.slice(pre.length) };
  }

  // 9.3.3.6 — 식 1542 그대로.
  function legk(v, k, maxPreExtLen, truncSuffixLen) {
    var codeValue = v >> k, preExtLen = 0, out = '', esc, pre;
    while ((preExtLen < maxPreExtLen) && (codeValue > ((2 << preExtLen) - 2))) { preExtLen++; out += '1'; }
    if (preExtLen === maxPreExtLen) { esc = truncSuffixLen; }
    else { esc = preExtLen + k; out += '0'; }
    pre = out;
    v = v - (((1 << preExtLen) - 1) << k);
    while ((esc--) > 0) { out += ((v >> esc) & 1) ? '1' : '0'; }
    return { bins: out, prefix: pre, suffix: out.slice(pre.length), preExtLen: preExtLen };
  }

  // 9.3.3.11·9.3.3.12 — cMax = 6 << cRiceParam, 앞 = TR( Min( cMax, 값 ) ), 앞이 1 여섯 개면 뒤 = 제한 EGk( 값 − cMax, k = cRiceParam + 1, 26 − Log2TransformRange, Log2TransformRange ).
  function remBin(v, c, log2TR) {
    var cMax = 6 << c, pv = Math.min(cMax, v), t = tr(pv, cMax, c), r = { cMax: cMax, prefix: t.bins, suffix: '', esc: false };
    if (t.bins === '111111') { var e = legk(v - cMax, c + 1, 26 - log2TR, log2TR); r.suffix = e.bins; r.esc = true; r.e = e; }
    r.bins = r.prefix + r.suffix;
    return r;
  }

  // 9.3.3.10 — 앞 = TR( Min( 값, 5 ), cMax 5 ), 앞 값이 4보다 크면 뒤 = EG0( 값 − 5 ).
  function cuQpDeltaAbsBin(v) {
    var pv = Math.min(v, 5), t = tr(pv, 5, 0), suf = pv > 4 ? egk(v - 5, 0).bins : '';
    return { prefix: t.bins, suffix: suf, bins: t.bins + suf };
  }

  // 9.3.3.14 — 제한 EGk( k = 1, maxPreExtLen = 15, truncSuffixLen = 17 ).
  function absMvdMinus2Bin(v) { return legk(v, 1, 15, 17); }

  // 9.2.1 — 0을 센 뒤 codeNum = ( 2^leadingZeroBits − 1 ) × 2^k + read_bits( leadingZeroBits + k ) (식 1520·1521).
  function egParse(str, k) {
    var b = String(str).replace(/[^01]/g, ''), pos = 0, lzb = -1, bit = 0;
    k = k || 0;
    for (bit = 0; !bit; lzb++) {
      if (pos >= b.length) { return { ok: false, why: '1이 나오기 전에 비트가 끝남', used: pos }; }
      bit = b.charAt(pos++) === '1' ? 1 : 0;
    }
    var n = lzb + k;
    if (pos + n > b.length) { return { ok: false, why: '뒤 ' + n + '비트가 모자람', used: pos, lzb: lzb }; }
    var suf = b.substr(pos, n), sv = n ? parseInt(suf, 2) : 0;
    return { ok: true, lzb: lzb, prefix: b.substr(0, lzb + 1), suffix: suf, codeNum: (Math.pow(2, lzb) - 1) * Math.pow(2, k) + sv, used: pos + n, rest: b.slice(pos + n) };
  }
  // 9.2.2 Table 50 — 값 = (−1)^( k + 1 ) × Ceil( k ÷ 2 ).
  function seOf(codeNum) { var m = Math.ceil(codeNum / 2); return codeNum % 2 ? m : -m; }
  // ue(v) 비트열 만들기 — 9.2.1 식 1521을 거꾸로 푼 것(부호화 쪽, 파싱으로 되짚어 검사).
  function ueBits(v) { var lzb = floorLog2(v + 1); return rep('0', lzb) + '1' + bits(v + 1 - Math.pow(2, lzb), lzb); }
  function seCode(v) { return v > 0 ? 2 * v - 1 : -2 * v; }

  /* ---------- 2. 문맥 변수 초기화 (9.3.2.2)와 상태 전이 (9.3.4.3.2.2) ---------- */

  function initType(sliceType, cabacInitFlag) {                                           // 식 1528
    if (sliceType === 'I') { return 0; }
    if (sliceType === 'P') { return cabacInitFlag ? 2 : 1; }
    return cabacInitFlag ? 1 : 2;
  }
  function ctxInit(iv, qp) {                                                              // 식 1524 ~ 1527
    var slopeIdx = iv >> 3, offsetIdx = iv & 7, m = slopeIdx - 4, n = (offsetIdx * 18) + 1;
    var pre = clip3(1, 127, ((m * (clip3(0, 63, qp) - 16)) >> 1) + n);
    return { iv: iv, slopeIdx: slopeIdx, offsetIdx: offsetIdx, m: m, n: n, pre: pre, p0: pre << 3, p1: pre << 7 };
  }
  function shifts(shiftIdx) { var s0 = (shiftIdx >> 2) + 2; return { s0: s0, s1: (shiftIdx & 3) + 3 + s0 }; }   // 식 1594
  function update(p0, p1, bin, shiftIdx) {                                                // 식 1595
    var s = shifts(shiftIdx);
    return { p0: p0 - (p0 >> s.s0) + ((1023 * bin) >> s.s0), p1: p1 - (p1 >> s.s1) + ((16383 * bin) >> s.s1) };
  }
  function pstate(p0, p1) { var ps = p1 + 16 * p0; return { pState: ps, valMps: ps >> 14 }; }          // 식 1593의 앞 두 줄

  function rangeOf(s) { if (!s) { return null; } var m = /^(\d+)(?:\.\.(\d+))?$/.exec(s); return m ? [Number(m[1]), Number(m[2] || m[1])] : null; }
  function baseName(s) { return String(s).replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ''); }
  // Table 51 행 · 그 표 · initType마다의 ctxIdx 범위
  function seInfo(tableNo) {
    var t = null, r = null, i;
    for (i = 0; i < T.INIT.length; i++) { if (T.INIT[i].t === tableNo) { t = T.INIT[i]; } }
    for (i = 0; i < T.T51.length; i++) { if (T.T51[i][2] === tableNo) { r = T.T51[i]; } }
    var names = r ? r[1].split(/,\s*/).map(baseName) : [];
    var bins = T.T132.filter(function (x) { return names.indexOf(baseName(x[0])) >= 0; });
    var bina = T.T127.filter(function (x) { return names.indexOf(baseName(x[1])) >= 0; });
    return { t: t, row: r, ranges: r ? r[3].map(rangeOf) : [null, null, null], names: names, t132: bins, t127: bina };
  }
  // 한 구문 요소·initType·SliceQpY의 문맥 변수 전부 — ctxIdx = ctxInc + ctxIdxOffset(9.3.4.2.1).
  function ctxSet(tableNo, it, qp) {
    var s = seInfo(tableNo), rg = s.ranges[it];
    if (!rg) { return { info: s, none: true, list: [] }; }
    var list = [];
    for (var idx = rg[0]; idx <= rg[1]; idx++) {
      var c = ctxInit(s.t.iv[idx], qp), sh = shifts(s.t.sh[idx]), ps = pstate(c.p0, c.p1);
      c.ctxIdx = idx; c.ctxInc = idx - rg[0]; c.shiftIdx = s.t.sh[idx]; c.s0 = sh.s0; c.s1 = sh.s1; c.pState = ps.pState; c.valMps = ps.valMps;
      list.push(c);
    }
    return { info: s, offset: rg[0], list: list };
  }

  /* ---------- 3. 산술 복호 엔진 (9.3.2.5, 9.3.4.3) ---------- */

  // 비트 읽개 — 비트열이 끝나면 0을 돌려주고 넘친 수를 센다(규격 밖 — 그림에서 알림).
  function reader(b) {
    var pos = 0, over = 0;
    return {
      read: function (n) { var v = 0; for (var i = 0; i < n; i++) { var x = 0; if (pos < b.length) { x = b.charAt(pos) === '1' ? 1 : 0; } else { over++; } pos++; v = v * 2 + x; } return v; },
      pos: function () { return pos; }, over: function () { return over; }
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
  // "c c b t", "c×4 b×2", "c4 b2 t" — c = 문맥 복호, b = bypass, t = terminate
  function parseSteps(text) {
    var out = [], errs = [];
    String(text).toLowerCase().split(/[\s,]+/).filter(Boolean).forEach(function (w) {
      var m = /^([cbt])(?:[×x*]?(\d+))?$/.exec(w);
      if (!m) { errs.push('"' + w + '" — c·b·t(뒤에 되풀이 수)만 받음'); return; }
      var n = m[2] ? Math.min(64, Number(m[2])) : 1;
      for (var i = 0; i < n; i++) { out.push(m[1]); }
    });
    return { steps: out.slice(0, 96), errs: errs.concat(out.length > 96 ? ['bin은 96개까지만 계산'] : []) };
  }
  // o: { bits, steps, p0, p1, shiftIdx }
  function engine(o) {
    var rd = reader(o.bits), range = 510, offset = rd.read(9), p0 = o.p0, p1 = o.p1, rows = [], bad = [], ended = false;
    if (offset === 510 || offset === 511) { bad.push('초기 ivlOffset = ' + offset + ' — 규격은 510·511이 되는 데이터를 금한다(9.3.2.5)'); }
    var init = { range: range, offset: offset, used: rd.pos() };
    o.steps.some(function (k, i) {
      if (ended) { return true; }
      var r = { i: i, kind: k, range0: range, offset0: offset, p0b: p0, p1b: p1, read0: rd.pos() };
      if (k === 'c') {
        var q = range >> 5, ps = pstate(p0, p1), lps = ((q * ((ps.valMps ? 32767 - ps.pState : ps.pState) >> 9)) >> 1) + 4;   // 식 1592·1593
        r.q = q; r.pState = ps.pState; r.valMps = ps.valMps; r.lps = lps;
        range = range - lps;
        r.split = range; r.lo = '0..' + (range - 1) + ' → MPS'; r.hi = range + '..' + (range + lps - 1) + ' → LPS';
        if (offset >= range) { r.bin = 1 - ps.valMps; offset -= range; range = lps; r.lpsHit = true; }
        else { r.bin = ps.valMps; r.lpsHit = false; }
        var u = update(p0, p1, r.bin, o.shiftIdx); p0 = u.p0; p1 = u.p1;                                         // 9.3.4.3.2.2
        r.renorm = 0;
        while (range < 256) { range <<= 1; offset = (offset << 1) | rd.read(1); r.renorm++; }                     // 9.3.4.3.3
      } else if (k === 'b') {
        offset = (offset << 1) | rd.read(1); r.offsetShift = offset;                                              // 9.3.4.3.4
        if (offset >= range) { r.bin = 1; offset -= range; } else { r.bin = 0; }
        r.renorm = 0;
      } else {
        range -= 2; r.split = range;                                                                               // 9.3.4.3.5
        if (offset >= range) { r.bin = 1; ended = true; r.renorm = 0; r.term = true; }
        else { r.bin = 0; r.renorm = 0; while (range < 256) { range <<= 1; offset = (offset << 1) | rd.read(1); r.renorm++; } }
      }
      r.range1 = range; r.offset1 = offset; r.p0a = p0; r.p1a = p1; r.read1 = rd.pos();
      if (!r.term && offset >= range) { bad.push('#' + i + ': 뒤에 ivlOffset ≥ ivlCurrRange — 규격이 금하는 데이터(9.3.4.3.3·9.3.4.3.4)'); }
      rows.push(r);
      return false;
    });
    return { init: init, rows: rows, bad: bad, over: rd.over(), used: rd.pos(), ended: ended, skipped: o.steps.length - rows.length };
  }

  /* ---------- 4. 계수 구문 — residual_coding( ) (7.3.11.11)의 문맥 선택과 Rice 파라미터 ---------- */

  // 6.5.2 — 위오른쪽 대각 스캔(식 24).
  function diagScan(w, h) {
    var o = [], x = 0, y = 0, stop = false;
    while (!stop) {
      while (y >= 0) { if (x < w && y < h) { o.push([x, y]); } y--; x++; }
      y = x; x = 0;
      if (o.length >= w * h) { stop = true; }
    }
    return o;
  }
  // QStateTransTable[ QState ][ AbsLevel & 1 ] — 식 198의 { { 0, 2, 1, 3 }, { 2, 0, 3, 1 } }를 5.10의 배열 표기(안쪽 괄호가 한 행, s[ x ][ y ]의 x가 열)로 읽은 값.
  var QSTATE = [[0, 2], [2, 0], [1, 3], [3, 1]];

  // LastSignificantCoeffX → prefix·suffix (식 199·200을 거꾸로 푼 것 — 부호화 쪽, 식으로 되짚어 검사).
  function lastSplit(pos) {
    if (pos < 4) { return { prefix: pos, suffix: null }; }
    for (var p = 4; p < 40; p++) {
      var base = (1 << ((p >> 1) - 1)) * (2 + (p & 1)), len = 1 << ((p >> 1) - 1);
      if (pos >= base && pos < base + len) { return { prefix: p, suffix: pos - base }; }
    }
    return null;
  }
  function lastJoin(prefix, suffix) {                                                        // 식 199·200
    return suffix === null ? prefix : (1 << ((prefix >> 1) - 1)) * (2 + (prefix & 1)) + suffix;
  }
  // 9.3.4.2.4 — last_sig_coeff_*_prefix의 bin마다 ctxInc
  function lastCtx(binIdx, log2TbSize, cIdx) {
    var off, sh;
    if (cIdx === 0) { off = [0, 0, 3, 6, 10, 15][log2TbSize - 1]; sh = (log2TbSize + 1) >> 2; }
    else { off = 20; sh = clip3(0, 2, (1 << log2TbSize) >> 3); }
    return (binIdx >> sh) + off;
  }

  // levels[ yC ][ xC ] = 부호 붙은 계수 레벨(파싱되는 값 — AbsLevel과 부호). o: { log2W, log2H, cIdx, dq, rrc, bitDepth, sliceI, persist, stat }
  function residual(o) {
    var Lw = Math.min(o.log2W, 5), Lh = Math.min(o.log2H, 5), W = 1 << o.log2W, H = 1 << o.log2H, lv = o.levels;
    var res = { W: W, H: H, Lw: Lw, Lh: Lh, events: [], sbs: [], cells: {}, bad: [], reg: 0, byp: 0 };
    function A(x, y) { return (lv[y] && lv[y][x]) ? Math.abs(lv[y][x]) : 0; }
    // 서브블록 크기 — 7.3.11.11의 log2SbW·log2SbH
    var sw = (Math.min(Lw, Lh) < 2 ? 1 : 2), sh = sw;
    if (Lw + Lh > 3) { if (Lw < 2) { sw = Lw; sh = 4 - sw; } else if (Lh < 2) { sh = Lh; sw = 4 - sh; } }
    var numSb = 1 << (sw + sh), nSbX = 1 << (Lw - sw), nSbY = 1 << (Lh - sh);
    var sbScan = diagScan(nSbX, nSbY), inScan = diagScan(1 << sw, 1 << sh);
    res.sw = sw; res.sh = sh; res.numSbCoeff = numSb; res.nSbX = nSbX; res.nSbY = nSbY;
    function pos(i, n) { return [(sbScan[i][0] << sw) + inScan[n][0], (sbScan[i][1] << sh) + inScan[n][1]]; }
    // 영점화 밖의 계수는 이 구문이 나르지 못한다.
    for (var y0 = 0; y0 < H; y0++) { for (var x0 = 0; x0 < W; x0++) { if (A(x0, y0) && (x0 >= (1 << Lw) || y0 >= (1 << Lh))) { res.bad.push('( ' + x0 + ', ' + y0 + ' )는 영점화 영역(32 밖) — 이 구문이 나르지 못해 뺐다'); } } }
    // 마지막 유효 계수 — 정방향 스캔에서 0이 아닌 마지막 계수
    var last = null;
    for (var i = 0; i < sbScan.length; i++) { for (var n = 0; n < numSb; n++) { var p = pos(i, n); if (A(p[0], p[1])) { last = { i: i, n: n, x: p[0], y: p[1] }; } } }
    if (!last) { res.empty = true; return res; }
    res.last = last;
    var lx = lastSplit(last.x), ly = lastSplit(last.y);
    res.lastX = lx; res.lastY = ly;
    res.lastCheck = lastJoin(lx.prefix, lx.suffix) === last.x && lastJoin(ly.prefix, ly.suffix) === last.y;
    function prefBins(pv, L, which) {
      var cMax = (L << 1) - 1, t = tr(pv, cMax, 0), out = [];
      for (var b = 0; b < t.bins.length; b++) { out.push({ bin: t.bins.charAt(b), ctxInc: lastCtx(b, which === 'x' ? o.log2W : o.log2H, o.cIdx) }); }
      return out;
    }
    if (o.log2W > 0) { res.lastXBins = prefBins(lx.prefix, Lw, 'x'); res.reg += res.lastXBins.length; }
    if (o.log2H > 0) { res.lastYBins = prefBins(ly.prefix, Lh, 'y'); res.reg += res.lastYBins.length; }
    if (lx.suffix !== null) { res.byp += (lx.prefix >> 1) - 1; }
    if (ly.suffix !== null) { res.byp += (ly.prefix >> 1) - 1; }

    var sig = {}, p1 = {}, al = {}, sbf = {}, key = function (x, y) { return x + ',' + y; };
    var remBins = ((1 << (Lw + Lh)) * 7) >> 2, QState = 0;
    var stat = o.stat, hist = o.persist ? (1 << stat) : 0, updHist = o.persist ? 1 : 0;
    res.remBins0 = remBins; res.stat0 = stat; res.hist = hist;
    var baseLevelRem = !o.rrc ? 4 : (o.bitDepth > 12 ? (o.sliceI ? 1 : 2) : (o.sliceI ? 2 : 3));      // 9.3.3.11 식 1545
    res.baseLevelRem = baseLevelRem;
    var full = { w: 1 << o.log2W, h: 1 << o.log2H };
    function S(x, y) { return sig[key(x, y)] || 0; }
    function P1(x, y) { return p1[key(x, y)] || 0; }
    function AL(x, y) { return al[key(x, y)] || 0; }
    // 9.3.4.2.7 (변환 생략이 아닌 갈래)
    function loc(x, y) {
      var ns = 0, sa = 0, used = [];
      function add(a, b) { ns += S(a, b); sa += P1(a, b); used.push([a, b]); }
      if (x < (1 << Lw) - 1) { add(x + 1, y); if (x < (1 << Lw) - 2) { add(x + 2, y); } if (y < (1 << Lh) - 1) { add(x + 1, y + 1); } }
      if (y < (1 << Lh) - 1) { add(x, y + 1); if (y < (1 << Lh) - 2) { add(x, y + 2); } }
      return { locNumSig: ns, locSumAbsPass1: sa, used: used };
    }
    // 9.3.3.2
    function rice(x, y, baseLevel) {
      var s = 0, used = [], hv = 0;
      if (x < full.w - 1) { s += AL(x + 1, y); used.push([x + 1, y]); if (x < full.w - 2) { s += AL(x + 2, y); used.push([x + 2, y]); } else { s += hist; hv++; } if (y < full.h - 1) { s += AL(x + 1, y + 1); used.push([x + 1, y + 1]); } else { s += hist; hv++; } }
      else { s += 2 * hist; hv += 2; }
      if (y < full.h - 1) { s += AL(x, y + 1); used.push([x, y + 1]); if (y < full.h - 2) { s += AL(x, y + 2); used.push([x, y + 2]); } else { s += hist; hv++; } }
      else { s += hist; hv++; }
      var raw = s, shiftVal = 0;
      if (o.rrc) { shiftVal = s < 32 ? 0 : (s < 128 ? 2 : (s < 512 ? 4 : (s < 2048 ? 6 : 8))); }         // 식 1532 ~ 1534
      var ls = clip3(0, 31, (s >> shiftVal) - baseLevel * 5);                                          // 식 1535
      return { raw: raw, hv: hv, shiftVal: shiftVal, locSumAbs: ls, cRice: T.T128[ls] + shiftVal, used: used };   // Table 128 · 식 1536
    }
    function ev(e) { res.events.push(e); return e; }
    var lastSub = last.i, lastScanPos = last.n;
    for (i = lastSub; i >= 0; i--) {
      var startQ = QState, xS = sbScan[i][0], yS = sbScan[i][1], inferDc = 0, coded;
      var sb = { i: i, xS: xS, yS: yS };
      var any = false; for (n = 0; n < numSb; n++) { var q0 = pos(i, n); if (A(q0[0], q0[1])) { any = true; } }
      if (i < lastSub && i > 0) {
        var cs = 0; if (xS < nSbX - 1) { cs += sbf[key(xS + 1, yS)] || 0; } if (yS < nSbY - 1) { cs += sbf[key(xS, yS + 1)] || 0; }   // 9.3.4.2.6
        coded = any ? 1 : 0; sb.explicit = true; sb.csbfCtx = cs; sb.ctxInc = o.cIdx === 0 ? Math.min(cs, 1) : 2 + Math.min(cs, 1); inferDc = 1; res.reg++;
        ev({ t: 'sb', i: i, xS: xS, yS: yS, val: coded, ctxInc: sb.ctxInc, csbfCtx: cs });
      } else { coded = 1; sb.explicit = false; }
      sbf[key(xS, yS)] = coded; sb.coded = coded; res.sbs.push(sb);
      var fpm0 = i === lastSub ? lastScanPos : numSb - 1, fpm1 = fpm0, cells = {};
      for (n = fpm0; n >= 0 && remBins >= 4; n--) {                                                   // 첫 패스
        var pp = pos(i, n), x = pp[0], y = pp[1], a = A(x, y), c = { x: x, y: y, i: i, n: n, a: a, pass: 1, q: QState, bins: [] };
        var isLast = (x === last.x && y === last.y), sv;
        if (coded && (n > 0 || !inferDc) && !isLast) {
          sv = a > 0 ? 1 : 0;
          var L0 = loc(x, y), d = x + y;
          c.sigLoc = L0; c.d = d;
          c.sigCtx = o.cIdx === 0 ? 12 * Math.max(0, QState - 1) + Math.min((L0.locSumAbsPass1 + 1) >> 1, 3) + (d < 2 ? 8 : (d < 5 ? 4 : 0))
            : 36 + 8 * Math.max(0, QState - 1) + Math.min((L0.locSumAbsPass1 + 1) >> 1, 3) + (d < 2 ? 4 : 0);   // 식 1574·1575
          c.bins.push(['sig_coeff_flag', sv, c.sigCtx]); remBins--; res.reg++;
          if (sv) { inferDc = 0; }
        } else {
          sv = isLast ? 1 : ((n === 0 && inferDc && coded) ? 1 : 0); c.sigInferred = true;
          if (sv !== (a > 0 ? 1 : 0)) { res.bad.push('( ' + x + ', ' + y + ' ): sig_coeff_flag가 ' + sv + '로 추론되는데 레벨은 ' + a + ' — 입력이 이 구문으로 나를 수 없다'); }
        }
        sig[key(x, y)] = sv;
        var g1 = 0, par = 0, g3 = 0;
        if (sv) {
          var L1 = loc(x, y), d1 = x + y, off = Math.min(L1.locSumAbsPass1 - L1.locNumSig, 4), base;
          if (isLast) { base = o.cIdx === 0 ? 0 : 21; }                                                         // 식 1583
          else if (o.cIdx === 0) { base = 1 + off + (d1 === 0 ? 15 : (d1 < 3 ? 10 : (d1 < 10 ? 5 : 0))); }     // 식 1584
          else { base = 22 + off + (d1 === 0 ? 5 : 0); }                                                       // 식 1585
          c.gtLoc = L1; c.ctxOffset = off; c.gtCtx = base;
          g1 = a > 1 ? 1 : 0; c.bins.push(['abs_level_gtx_flag[ n ][ 0 ]', g1, base]); remBins--; res.reg++;
          if (g1) {
            par = a & 1; c.bins.push(['par_level_flag', par, base]); remBins--; res.reg++;
            g3 = a > 3 ? 1 : 0; c.bins.push(['abs_level_gtx_flag[ n ][ 1 ]', g3, base + 32]); remBins--; res.reg++;   // 식 1586
          }
        }
        c.g1 = g1; c.par = par; c.g3 = g3;
        p1[key(x, y)] = sv + par + g1 + 2 * g3;
        c.p1 = p1[key(x, y)];
        if (o.dq) { QState = QSTATE[QState][p1[key(x, y)] & 1]; }
        c.qAfter = QState; c.remAfter = remBins;
        fpm1 = n - 1; cells[n] = c; res.cells[key(x, y)] = c; ev({ t: 'p1', c: c });
      }
      for (n = fpm0; n > fpm1; n--) {                                                                    // abs_remainder 패스
        var c2 = cells[n];
        var rem = 0;
        if (c2.g3) {
          rem = (c2.a - c2.p1) >> 1;
          var rr = rice(c2.x, c2.y, baseLevelRem);
          c2.rice = rr; c2.rem = rem;
          var rb = remBin(rem, rr.cRice, 15); c2.remBins = rb; res.byp += rb.bins.length;
          if (updHist && rem > 0) { stat = (stat + floorLog2(rem) + 2) >> 1; updHist = 0; c2.statNew = stat; }
          ev({ t: 'rem', c: c2 });
        }
        al[key(c2.x, c2.y)] = c2.p1 + 2 * rem;
      }
      for (n = fpm1; n >= 0; n--) {                                                                      // dec_abs_level 패스
        var pq = pos(i, n), x3 = pq[0], y3 = pq[1], a3 = A(x3, y3), c3 = { x: x3, y: y3, i: i, n: n, a: a3, pass: 3, q: QState, bins: [] };
        if (coded) {
          var r3 = rice(x3, y3, 0), zp = (QState < 2 ? 1 : 2) << r3.cRice, dv;                             // 식 1537
          dv = a3 === 0 ? zp : (a3 <= zp ? a3 - 1 : a3);
          var back = dv === zp ? 0 : (dv < zp ? dv + 1 : dv);                                               // 7.4.12.11
          if (back !== a3) { res.bad.push('( ' + x3 + ', ' + y3 + ' ): dec_abs_level 되짚기 불일치'); }
          c3.rice = r3; c3.zeroPos = zp; c3.dec = dv; c3.decBins = remBin(dv, r3.cRice, 15); res.byp += c3.decBins.bins.length;
          if (updHist && dv > 0) { stat = (stat + floorLog2(dv)) >> 1; updHist = 0; c3.statNew = stat; }
          al[key(x3, y3)] = back;
        } else { al[key(x3, y3)] = 0; c3.notCoded = true; }
        if (o.dq) { QState = QSTATE[QState][al[key(x3, y3)] & 1]; }
        c3.qAfter = QState;
        res.cells[key(x3, y3)] = c3; ev({ t: 'p3', c: c3 });
      }
      // sig_coeff_flag를 읽지 않은 위치는 7.4.12.11의 추론 규칙대로 채운다(inferSbDcSigCoeffFlag는 이 서브블록 첫 패스가 끝난 때의 값).
      for (n = 0; n < numSb; n++) {
        var pz = pos(i, n), kz = key(pz[0], pz[1]);
        if (sig[kz] === undefined) {
          var isL = pz[0] === last.x && pz[1] === last.y, dc = (pz[0] & ((1 << sw) - 1)) === 0 && (pz[1] & ((1 << sh) - 1)) === 0;
          sig[kz] = (isL || (dc && inferDc && coded)) ? 1 : 0;
        }
      }
      for (n = numSb - 1; n >= 0; n--) { var ps2 = pos(i, n); if (AL(ps2[0], ps2[1]) > 0) { res.byp++; } }      // coeff_sign_flag (부호 숨김 없음)
      if (o.dq) {                                                                                         // 재구성 — 식은 7.3.11.11
        var qs = startQ;
        for (n = numSb - 1; n >= 0; n--) {
          var pr = pos(i, n), av = AL(pr[0], pr[1]), cl = res.cells[key(pr[0], pr[1])], sg = (lv[pr[1]] && lv[pr[1]][pr[0]] < 0) ? 1 : 0;
          if (av > 0) { if (cl) { cl.tcl = (2 * av - (qs > 1 ? 1 : 0)) * (1 - 2 * sg); cl.qRec = qs; } }
          qs = QSTATE[qs][av & 1];
        }
      }
      sb.qEnd = QState;
    }
    // 되짚기 — 얻은 AbsLevel이 입력과 같은가
    res.ok = true;
    for (var yy = 0; yy < (1 << Lh); yy++) { for (var xx = 0; xx < (1 << Lw); xx++) { if (AL(xx, yy) !== A(xx, yy)) { res.ok = false; } } }
    res.statEnd = stat;
    return res;
  }
  function parseLevels(text, W, H) {
    var rows = String(text).split(/[;\n]+/).map(function (r) { return r.trim(); }).filter(Boolean), out = [], errs = [];
    for (var y = 0; y < H; y++) {
      var cells = rows[y] ? rows[y].split(/[\s,]+/).filter(Boolean) : [], row = [];
      for (var x = 0; x < W; x++) {
        var v = cells[x] !== undefined ? Math.round(Number(cells[x])) : 0;
        if (!isFinite(v)) { errs.push('"' + cells[x] + '"는 수가 아님 — 0'); v = 0; }
        row.push(clip3(-32768, 32767, v));
      }
      out.push(row);
      if (cells.length > W) { errs.push((y + 1) + '번째 줄의 ' + W + '칸 뒤는 버림'); }
    }
    if (rows.length > H) { errs.push(H + '줄 뒤는 버림'); }
    return { levels: out, errs: errs };
  }

  /* ---------- 5. 초기화·저장·동기화 자리와 엔트리 포인트 (9.3.1, 9.3.2.1, 7.3.11.1, 7.4.8) ---------- */

  function bdList(sizes, total) {                                                             // 식 17·18 꼴의 경계 목록
    var b = [0]; sizes.forEach(function (s) { b.push(b[b.length - 1] + s); });
    return b;
  }
  function parseSizes(text, total) {
    var a = String(text).split(/[\s,]+/).filter(Boolean).map(function (v) { return Math.max(1, Math.round(Number(v)) || 1); }), s = 0, out = [], errs = [];
    a.forEach(function (v) { if (s < total) { out.push(Math.min(v, total - s)); s += Math.min(v, total - s); } });
    if (s < total) { out.push(total - s); if (a.length) { errs.push('합이 모자라 마지막에 ' + (total - (s)) + '를 더함'); } }
    if (a.reduce(function (x, y) { return x + y; }, 0) > total) { errs.push('합이 그림 크기를 넘어 잘랐다'); }
    return { sizes: out, errs: errs };
  }
  // o: { wC, hC, cols, rows(CTB 단위 크기 목록), wpp, ep, tps(슬라이스마다 타일 수) }
  function ctuPlan(o) {
    var colBd = bdList(o.cols), rowBd = bdList(o.rows), nCol = o.cols.length, nRow = o.rows.length, nTiles = nCol * nRow;
    var c2col = [], c2row = [], x, y, t;
    for (x = 0, t = 0; x <= o.wC; x++) { if (x === colBd[t + 1]) { t++; } c2col[x] = colBd[Math.min(t, nCol)]; }    // 식 18 (CtbToTileColBd)
    for (y = 0, t = 0; y <= o.hC; y++) { if (y === rowBd[t + 1]) { t++; } c2row[y] = rowBd[Math.min(t, nRow)]; }
    var slices = [], tile = 0, errs = [];
    o.tps.forEach(function (k) { if (tile < nTiles) { var kk = Math.min(k, nTiles - tile); slices.push({ first: tile, n: kk }); tile += kk; } });
    if (tile < nTiles) { slices.push({ first: tile, n: nTiles - tile }); }
    var ctu = {}, order = [];
    slices.forEach(function (s, si) {
      var list = [];
      for (var ti = s.first; ti < s.first + s.n; ti++) {                                        // 식 112 다음(래스터 슬라이스 모드)
        var tx = ti % nCol, ty = Math.floor(ti / nCol);
        for (var cy = rowBd[ty]; cy < rowBd[ty + 1]; cy++) { for (var cx = colBd[tx]; cx < colBd[tx + 1]; cx++) { list.push({ x: cx, y: cy, tile: ti }); } }
      }
      // NumEntryPoints (식 141)
      var nep = 0, sub = 0;
      list.forEach(function (c, i) {
        if (i > 0 && o.ep) {
          var pv = list[i - 1];
          if (c2row[c.y] !== c2row[pv.y] || c2col[c.x] !== c2col[pv.x] || (c.y !== pv.y && o.wpp)) { nep++; }
        }
      });
      // 부분 집합 번호 — 7.4.8: 타일마다(WPP 꺼짐) 또는 타일 안 CTU 행마다(WPP 켜짐)
      list.forEach(function (c, i) {
        var pv = list[i - 1];
        if (i > 0 && (c.tile !== pv.tile || (o.wpp && c.y !== pv.y))) { sub++; }
        c.subset = sub;
      });
      s.nep = nep; s.nSub = sub + 1; s.list = list;
      list.forEach(function (c, i) {
        var r = { x: c.x, y: c.y, slice: si, tile: c.tile, idx: i, subset: c.subset, order: order.length };
        var firstInSlice = i === 0, firstInTile = c.x === colBd[c.tile % nCol] && c.y === rowBd[Math.floor(c.tile / nCol)];
        var firstInRow = c.x === c2col[c.x];                                                      // CtbAddrX = = CtbToTileColBd[ CtbAddrX ]
        // 9.3.1의 초기화 조건, 9.3.2.1의 갈래
        if (firstInSlice || firstInTile) { r.init = 'init'; r.why = firstInSlice ? '슬라이스 첫 CTU' : '타일 첫 CTU'; }
        else if (o.wpp && firstInRow) {
          var tAvail = c.y - 1 >= c2row[c.y];                                                     // T = ( x0, y0 − CtbSizeY ) — 같은 타일·같은 슬라이스 안이면 쓸 수 있음
          r.init = tAvail ? 'sync' : 'init'; r.why = tAvail ? '위 CTU(T)의 저장 값으로 동기화' : 'T를 쓸 수 없어 9.3.2.2로 초기화';
        } else { r.init = ''; }
        r.store = !!(o.wpp && firstInRow);
        r.hmvp = firstInRow;
        // 7.3.11.1 — CTU 뒤의 끝 bit
        if (i === list.length - 1) { r.end = 'end_of_slice_one_bit'; }
        else if (c.x === c2col[c.x + 1] - 1) {
          if (c.y === c2row[c.y + 1] - 1) { r.end = 'end_of_tile_one_bit'; r.align = true; }
          else if (o.wpp) { r.end = 'end_of_subset_one_bit'; r.align = true; }
        }
        ctu[c.x + ',' + c.y] = r; order.push(r);
      });
      if (o.ep) {
        if (!o.wpp && nep + 1 !== s.n && s.n > 0) { errs.push('슬라이스 ' + si + ': NumEntryPoints + 1 = ' + (nep + 1) + '이 타일 수 ' + s.n + '와 다름'); }
        if (o.wpp && nep + 1 !== s.nSub) { errs.push('슬라이스 ' + si + ': NumEntryPoints + 1 = ' + (nep + 1) + '이 타일 안 CTU 행 수 ' + s.nSub + '와 다름'); }
      }
    });
    return { colBd: colBd, rowBd: rowBd, c2col: c2col, c2row: c2row, slices: slices, ctu: ctu, order: order, errs: errs, nTiles: nTiles };
  }

  var calc = {
    clip3: clip3, floorLog2: floorLog2, ceilLog2: ceilLog2, bits: bits, fl: fl, tr: tr, tb: tb, egk: egk, legk: legk, remBin: remBin,
    cuQpDeltaAbsBin: cuQpDeltaAbsBin, absMvdMinus2Bin: absMvdMinus2Bin, egParse: egParse, seOf: seOf, ueBits: ueBits, seCode: seCode,
    initType: initType, ctxInit: ctxInit, shifts: shifts, update: update, pstate: pstate, seInfo: seInfo, ctxSet: ctxSet,
    parseBits: parseBits, parseSteps: parseSteps, engine: engine, diagScan: diagScan, lastSplit: lastSplit, lastJoin: lastJoin, lastCtx: lastCtx,
    residual: residual, parseLevels: parseLevels, parseSizes: parseSizes, ctuPlan: ctuPlan, T: T
  };

  /* ---------- 근거 칩 ---------- */

  var EG = 'General', EGS = 'Mapping process for signed Exp-Golomb codes', CG = 'General', IG = 'General', ICV = 'Initialization process for context variables';
  var STO = 'Storage process for context variables', SYN = 'Synchronization process for context variables', IAE = 'Initialization process for the arithmetic decoding engine';
  var BG = 'General', RICE = 'Rice parameter derivation process for abs_remainder[ ] and dec_abs_level[ ]', TRB = 'Truncated Rice binarization process';
  var TBB = 'Truncated binary (TB) binarization process', EGK = 'k-th order Exp-Golomb binarization process', LEGK = 'Limited k-th order Exp-Golomb binarization process';
  var FLB = 'Fixed-length binarization process', CQP = 'Binarization process for cu_qp_delta_abs', ARB = 'Binarization process for abs_remainder[ ]', DAB = 'Binarization process for dec_abs_level[ ]';
  var MVD = 'Binarization process for abs_mvd_minus2', ICP = 'Binarization process for intra_chroma_pred_mode', IPI = 'Binarization process for inter_pred_idc';
  var DFG = 'General', CTXG = 'General', LAST = 'Derivation process of ctxInc for the syntax elements last_sig_coeff_x_prefix and last_sig_coeff_y_prefix';
  var SBC = 'Derivation process of ctxInc for the syntax element sb_coded_flag', LOC = 'Derivation process for the variables locNumSig and locSumAbsPass1';
  var SIG = 'Derivation process of ctxInc for the syntax element sig_coeff_flag', GTX = 'Derivation process of ctxInc for the syntax elements par_level_flag and abs_level_gtx_flag';
  var ADG = 'General', ADD = 'General', STT = 'State transition process', REN = 'Renormalization process in the arithmetic decoding engine';
  var BYP = 'Bypass decoding process for binary decisions', TRM = 'Decoding process for binary decisions before termination';
  var RC = 'Residual coding syntax', RCS = 'Residual coding semantics', SD = 'General slice data syntax', SHS = 'Slice header semantics', SCAN = 'Up-right diagonal scan order array initialization process';
  var TILE = 'CTB raster scanning, tile scanning, and subpicture scanning processes', AVL = 'Derivation process for neighbouring block availability', SPSS = 'Sequence parameter set RBSP semantics';
  var R = {
    eg: [['9.2.1', EG, 30882, 'leadingZeroBits'], ['9.2.1', EG, 30883, '(1520)'], ['9.2.1', EG, 30888, '(1521)'], ['9.2.1', EG, 30927, 'ue(v)'], ['9.2.2', EGS, 30950, 'Ceil( k ÷ 2 )']],
    bin: [['9.3.3.7', FLB, 38679, 'fixedLength'], ['9.3.3.3', TRB, 38500, '(1538)'], ['9.3.3.3', TRB, 38504, 'prefixVal'], ['9.3.3.3', TRB, 38606, '(1539)'], ['9.3.3.4', TBB, 38617, '(1540)'],
      ['9.3.3.5', EGK, 38640, '(1541)'], ['9.3.3.5', EGK, 38647, 'reverse meaning'], ['9.3.3.6', LEGK, 38663, '(1542)']],
    binX: [['9.3.3.10', CQP, 38761, '(1543)'], ['9.3.3.11', ARB, 38801, '(1546)'], ['9.3.3.11', ARB, 38819, 'Log2TransformRange'], ['9.3.3.12', DAB, 38831, '(1549)'],
      ['9.3.3.14', MVD, 38871, 'maxPreExtLen'], ['9.3.3.8', ICP, 38689, 'Table 130'], ['9.3.3.9', IPI, 38707, 'Table 131']],
    init: [['9.3.2.2', ICV, 31043, '(1524)'], ['9.3.2.2', ICV, 31048, '(1525)'], ['9.3.2.2', ICV, 31052, '(1526)'], ['9.3.2.2', ICV, 31057, '(1527)'], ['9.3.2.2', ICV, 31066, '(1528)'],
      ['9.3.4.2.1', CTXG, 38913, 'ctxIdxOffset'], ['9.3.4.3.2.2', STT, 40521, '(1594)'], ['9.3.4.3.2.2', STT, 40526, '(1595)'], ['9.3.4.3.2.1', ADD, 40501, 'valMps']],
    eng: [['9.3.2.5', IAE, 37799, 'read_bits( 9 )'], ['9.3.2.5', IAE, 37801, '510 or 511'], ['9.3.4.3.2.1', ADD, 40496, '(1592)'], ['9.3.4.3.2.1', ADD, 40502, '(1593)'],
      ['9.3.4.3.2.1', ADD, 40506, '1 − valMps'], ['9.3.4.3.3', REN, 40542, 'read_bits( 1 )'], ['9.3.4.3.4', BYP, 40558, 'read_bits( 1 )'], ['9.3.4.3.5', TRM, 40578, 'decremented by 2'], ['9.3.4.3.5', TRM, 40580, 'rbsp_stop_one_bit']],
    coef: [['7.3.11.11', RC, 9282, 'remBinsPass1'], ['7.3.11.11', RC, 9488, 'remBinsPass1'], ['7.3.11.11', RC, 9598, 'firstPosMode1'], ['7.3.11.11', RC, 9652, 'firstPosMode1'],
      ['9.3.4.2.6', SBC, 40269, '(1570)'], ['9.3.4.2.7', LOC, 40303, '(1572)'], ['9.3.4.2.8', SIG, 40337, '(1574)'], ['9.3.4.2.9', GTX, 40400, '(1584)'], ['9.3.4.2.9', GTX, 40408, '(1586)'],
      ['9.3.3.2', RICE, 38470, '(1535)'], ['9.3.3.2', RICE, 38478, '(1537)'], ['7.4.12.11', RCS, 15069, 'ZeroPos'], ['9.3.4.2.4', LAST, 40183, '(1557)'], ['7.4.12.11', RCS, 14973, '(200)']],
    wpp: [['9.3.1', CG, 30962, 'first CTU in a slice'], ['9.3.1', CG, 30966, 'CTU row of a tile'], ['9.3.1', CG, 30976, 'TableStateIdx0Wpp'], ['9.3.2.1', IG, 31010, '(1523)'],
      ['9.3.2.1', IG, 31018, '9.3.2.4'], ['9.3.2.1', IG, 31022, '9.3.2.2'], ['7.3.11.1', SD, 6596, 'CtbToTileColBd'], ['7.4.8', SHS, 13633, 'sps_entropy_coding_sync_enabled_flag'],
      ['7.4.8', SHS, 13651, 'NumEntryPoints'], ['6.4.4', AVL, 1975, 'sps_entropy_coding_sync_enabled_flag']],
    flow: [['9.3.1', CG, 30960, '9.3.2'], ['9.3.1', CG, 30970, '9.3.3'], ['9.3.1', CG, 30972, '9.3.4'], ['9.3.4.1', DFG, 38893, '9.3.4.2'], ['9.3.4.1', DFG, 38895, '9.3.4.3'],
      ['9.3.4.3.1', ADG, 40464, 'DecodeBypass'], ['9.3.4.3.1', ADG, 40466, 'DecodeTerminate'], ['9.3.4.3.1', ADG, 40468, 'DecodeDecision'], ['9.3.4.1', DFG, 38885, 'bin strings']]
  };

  /* ---------- 그리기 도우미 ---------- */

  function F() { return window.InterFig; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function opts(list) { return list.map(function (v) { return { value: v, label: String(v) }; }); }
  function pick1(v, list) { v = Number(v); return list.indexOf(v) >= 0 ? v : list[0]; }
  function pickS(v, list) { return list.indexOf(v) >= 0 ? v : list[0]; }
  var YN = [{ value: 1, label: '1' }, { value: 0, label: '0' }];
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
  function binT(b) { return b ? '`' + b + '`' : '(빈 문자열)'; }                                // fmt를 거치는 칸용
  function grp(s, n) { var o = []; for (var i = 0; i < s.length; i += n) { o.push(s.slice(i, i + n)); } return o.join(' '); }
  function seLabel(t) { return 'Table ' + t.t + ' — ' + t.se; }
  function pct(ps) { return (ps / 327.68).toFixed(1) + '%'; }

  /* ---------- 그림 1. 이진화 계산기 ---------- */

  var METHODS = [
    { value: 'ue', label: 'ue(v) — 비트열 읽기 (9.2)' }, { value: 'se', label: 'se(v) — 비트열 읽기 (9.2.2)' },
    { value: 'FL', label: 'FL — 고정 길이 (9.3.3.7)' }, { value: 'TR', label: 'TR — truncated Rice (9.3.3.3)' }, { value: 'TB', label: 'TB — truncated binary (9.3.3.4)' },
    { value: 'EGk', label: 'EGk — k차 Exp-Golomb (9.3.3.5)' }, { value: 'LEGk', label: '제한 EGk (9.3.3.6)' },
    { value: 'rem', label: '`abs_remainder`·`dec_abs_level` (9.3.3.11·12)' }, { value: 'cuqp', label: '`cu_qp_delta_abs` (9.3.3.10)' },
    { value: 'mvd', label: '`abs_mvd_minus2` (9.3.3.14)' }, { value: 'icpm', label: '`intra_chroma_pred_mode` (Table 130)' }, { value: 'ipi', label: '`inter_pred_idc` (Table 131)' }
  ];
  function binOf(p) {
    switch (p.method) {
      case 'FL': return { bins: fl(p.v, p.cMax), parts: [['FL', fl(p.v, p.cMax)]] };
      case 'TR': var t = tr(p.v, p.cMax, p.c); return { bins: t.bins, parts: [['앞 (단항)', t.prefix], ['뒤 (FL)', t.suffix]], t: t };
      case 'TB': var b = tb(p.v, p.cMax); return { bins: b.bins, parts: [[b.short ? 'FL k비트' : 'FL k + 1비트', b.bins]], tb: b };
      case 'EGk': var e = egk(p.v, p.k); return { bins: e.bins, parts: [['앞 (1…0)', e.prefix], ['뒤', e.suffix]] };
      case 'LEGk': var l = legk(p.v, p.k, p.maxPre, p.trunc); return { bins: l.bins, parts: [['앞', l.prefix], ['뒤', l.suffix]], l: l };
      case 'rem': var r = remBin(p.v, p.c, p.log2TR); return { bins: r.bins, parts: [['앞 TR( cMax ' + r.cMax + ' )', r.prefix], ['뒤 제한 EG' + (p.c + 1), r.suffix]], r: r };
      case 'cuqp': var q = cuQpDeltaAbsBin(p.v); return { bins: q.bins, parts: [['앞 TR( cMax 5 )', q.prefix], ['뒤 EG0', q.suffix]] };
      case 'mvd': var m = absMvdMinus2Bin(p.v); return { bins: m.bins, parts: [['앞', m.prefix], ['뒤', m.suffix]] };
      case 'icpm': var row = T.T130.filter(function (x) { return x[0] === p.v; })[0]; return { bins: row[1], parts: [['Table 130', row[1]]] };
      case 'ipi': var r2 = T.T131.filter(function (x) { return x[0] === p.v; })[0], s = p.sum > 12 ? r2[2] : r2[3]; return { bins: s === '-' ? null : s, parts: [['Table 131', s]], na: s === '-' };
    }
    return { bins: '', parts: [] };
  }
  var binEngine = {
    side: true,
    defaults: function () { return { method: 'TR', v: 9, cMax: 24, c: 2, k: 1, maxPre: 11, trunc: 15, log2TR: 15, bits: '00111 010 1', sum: 16 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.method = pickS(p.method, METHODS.map(function (m) { return m.value; }));
      q.cMax = int(p.cMax, 0, 4095); q.c = int(p.c, 0, 8); q.k = int(p.k, 0, 8); q.maxPre = int(p.maxPre, 1, 32); q.trunc = int(p.trunc, 1, 32);
      q.log2TR = int(p.log2TR, 15, 20); q.sum = int(p.sum, 12, 256);
      var vmax = { FL: q.cMax, TR: q.cMax, TB: q.cMax, icpm: 4, ipi: 2 }[q.method];
      q.v = int(p.v, 0, vmax !== undefined ? vmax : 65535);
      if (q.method === 'ipi' && q.sum === 12 && q.v === 2) { q.v = 0; }
      q.bits = String(p.bits || '');
      return q;
    },
    controls: function (p) {
      var c = [{ key: 'method', label: '이진화', value: p.method, options: METHODS.map(function (m) { return { value: m.value, label: m.label.replace(/`/g, '') }; }) }];
      if (p.method === 'ue' || p.method === 'se') {
        c.push({ key: 'bits', label: '비트열 (0·1, 빈칸은 무시)', type: 'text', value: p.bits, note: '앞에서부터 구문 요소 하나를 읽는다' });
        c.push({ key: 'v', label: p.method === 'ue' ? '값 → 비트열 (codeNum)' : 'codeNum → 비트열', type: 'number', value: p.v, min: 0 });
        return c;
      }
      c.push({ key: 'v', label: p.method === 'rem' ? '`abs_remainder` · `dec_abs_level` 값' : (p.method === 'cuqp' ? '`cu_qp_delta_abs`' : (p.method === 'mvd' ? '`abs_mvd_minus2`' : 'symbolVal')), type: 'number', value: p.v, min: 0 });
      if (p.method === 'FL' || p.method === 'TR' || p.method === 'TB') { c.push({ key: 'cMax', label: 'cMax', type: 'number', value: p.cMax, min: 0 }); }
      if (p.method === 'TR' || p.method === 'rem') { c.push({ key: 'c', label: 'cRiceParam', value: p.c, options: opts(range(0, 8)) }); }
      if (p.method === 'EGk' || p.method === 'LEGk') { c.push({ key: 'k', label: 'k', value: p.k, options: opts(range(0, 8)) }); }
      if (p.method === 'LEGk') { c.push({ key: 'maxPre', label: 'maxPreExtLen', type: 'number', value: p.maxPre, min: 1 }); c.push({ key: 'trunc', label: 'truncSuffixLen', type: 'number', value: p.trunc, min: 1 }); }
      if (p.method === 'rem') { c.push({ key: 'log2TR', label: 'Log2TransformRange', value: p.log2TR, options: opts(range(15, 20)), note: '`sps_extended_precision_flag` 0이면 15(식 106)' }); }
      if (p.method === 'ipi') { c.push({ key: 'sum', label: 'cbWidth + cbHeight', type: 'number', value: p.sum, min: 12 }); }
      return c;
    },
    render: function (p, kit) {
      var h = '';
      if (p.method === 'ue' || p.method === 'se') {
        var r = egParse(p.bits, 0), enc = p.method === 'ue' ? ueBits(p.v) : ueBits(p.v);
        if (r.ok) {
          var val = p.method === 'ue' ? r.codeNum : seOf(r.codeNum);
          h += '<p class="en-big">' + binHTML(r.prefix) + ' ' + binHTML(r.suffix || '') + ' → ' + (p.method === 'ue' ? 'codeNum = 값 = ' : 'codeNum = ' + r.codeNum + ', 값 = ') + '<b>' + val + '</b></p>';
          h += F().kvTable([
            ['leadingZeroBits (식 1520)', r.lzb + ' — 1이 나올 때까지 센 0의 수'],
            ['read_bits( leadingZeroBits )', r.lzb ? r.suffix + ' = ' + parseInt(r.suffix, 2) : '0비트 → 0'],
            ['codeNum (식 1521, k = 0)', '( 2^' + r.lzb + ' − 1 ) + ' + (r.lzb ? parseInt(r.suffix, 2) : 0) + ' = ' + r.codeNum],
            [p.method === 'ue' ? '값' : '값 (Table 50: (−1)^( k + 1 ) × Ceil( k ÷ 2 ))', String(val)],
            ['남은 비트', r.rest ? grp(r.rest, 8) : '없음']
          ], kit);
        } else { h += list(kit, '읽지 못함', [r.why], 'bad'); }
        h += '<h4>값 → 비트열</h4>' + F().kvTable([
          [p.method === 'ue' ? 'ue(v) ' + p.v : 'codeNum ' + p.v + (p.method === 'se' ? ' (se 값 ' + seOf(p.v) + ')' : ''), binT(enc)],
          ['같은 값의 EG0 bin 문자열 (9.3.3.5)', binT(egk(p.v, 0).bins) + ' — 단항 부분의 0과 1이 뒤바뀜(9.3.3.5 NOTE)']
        ], kit);
        var rows = range(0, 14).map(function (v) { return { cells: [String(v), p.method === 'se' ? String(seOf(v)) : String(v), ueBits(v), egk(v, 0).bins], on: v === (r.ok ? r.codeNum : -1) }; });
        h += F().gridTable(['codeNum', p.method === 'se' ? 'se(v) 값' : 'ue(v) 값', 'ue(v)·se(v) 비트열 (9.2)', 'EG0 bin (9.3.3.5)'], rows, kit, 'Table 49·50의 앞부분을 식으로 다시 만든 것');
        return h + chips(kit, R.eg.concat([['9.3.3.5', EGK, 38647, 'reverse meaning']]));
      }
      var b = binOf(p);
      if (b.na) { return note(kit, 'cbWidth + cbHeight = 12이면 `inter_pred_idc` 2(PRED_BI)의 bin 문자열이 Table 131에 없다("-") — 8×4·4×8 CU는 양방향을 쓰지 않는다.') + chips(kit, R.binX); }
      h += '<p class="en-big">' + b.parts.filter(function (x) { return x[1]; }).map(function (x) { return binHTML(x[1]); }).join(' ') + ' <span class="en-dim">(' + b.bins.length + ' bin)</span></p>';
      var kv = b.parts.map(function (x) { return [x[0], x[1] ? binT(x[1]) + ' (' + x[1].length + ')' : '없음']; });
      if (b.t) { kv.unshift(['prefixVal = symbolVal >> cRiceParam (식 1538)', b.t.prefixVal + (b.t.prefixVal < (p.cMax >> p.c) ? ' < cMax >> cRiceParam = ' + (p.cMax >> p.c) + ' → 1 ' + b.t.prefixVal + '개 + 0' : ' ≥ ' + (p.cMax >> p.c) + ' → 1 ' + (p.cMax >> p.c) + '개(끝 0 없음)')]); }
      if (b.tb) { kv.unshift(['n · k · u (식 1540)', (p.cMax + 1) + ' · ' + b.tb.k + ' · ' + b.tb.u + ' — 값 ' + (b.tb.short ? '< u → k비트 FL' : '≥ u → ( 값 + u )를 k + 1비트 FL')]); }
      if (b.r) { kv.unshift(['cMax = 6 << cRiceParam (식 1546)', b.r.cMax + (b.r.esc ? ' — 앞이 1 여섯 개라 뒤를 읽음: 제한 EGk( 값 − cMax = ' + (p.v - b.r.cMax) + ', k = ' + (p.c + 1) + ', maxPreExtLen = ' + (26 - p.log2TR) + ', truncSuffixLen = ' + p.log2TR + ' )' : ' — 값 < cMax라 앞(TR)만')]); }
      if (b.l) { kv.unshift(['preExtLen (식 1542)', b.l.preExtLen + (b.l.preExtLen === p.maxPre ? ' = maxPreExtLen → 뒤 길이 truncSuffixLen' : ' → 0을 넣고 뒤 길이 preExtLen + k')]); }
      h += F().kvTable(kv, kit);
      // 값 표 — 작은 범위만
      var lim = { FL: p.cMax, TR: p.cMax, TB: p.cMax }[p.method];
      var top = lim !== undefined ? Math.min(lim, 31) : (p.method === 'icpm' ? 4 : (p.method === 'ipi' ? 2 : Math.max(15, Math.min(p.v + 4, 40))));
      var rows2 = [];
      for (var v = (lim === undefined && p.v > 36 ? p.v - 4 : 0); v <= top; v++) {
        var q = copyP(p); q.v = v; var bb = binOf(q);
        rows2.push({ cells: [String(v), bb.na ? '—' : grp(bb.bins, 4), String(bb.na ? 0 : bb.bins.length)], on: v === p.v });
      }
      h += F().gridTable(['값', 'bin 문자열', '길이'], rows2, kit, (lim !== undefined && lim > 31 ? '0..31만 보임. ' : '') + 'binIdx 0이 맨 왼쪽(먼저 복호하는 bin)이다. 문맥 bin과 bypass bin의 갈래는 Table 132가 정한다.');
      return h + chips(kit, R.bin.concat(R.binX));
    },
    presets: [
      { label: 'TR: cMax 24, Rice 2', params: { method: 'TR', v: 9, cMax: 24, c: 2 } },
      { label: 'TR = 잘린 단항 (Rice 0)', params: { method: 'TR', v: 3, cMax: 4, c: 0 } },
      { label: 'TB: cMax 60 (MPM 나머지)', params: { method: 'TB', v: 2, cMax: 60 } },
      { label: 'ue(v) 비트열 읽기', params: { method: 'ue', bits: '0001001 1' } },
      { label: 'se(v) −3', params: { method: 'se', bits: '00111' } },
      { label: 'abs_remainder 큰 값', params: { method: 'rem', v: 40, c: 1 } },
      { label: 'cu_qp_delta_abs 7', params: { method: 'cuqp', v: 7 } },
      { label: 'abs_mvd_minus2 = EG1', params: { method: 'mvd', v: 13 } }
    ]
  };
  withDefaults(binEngine);

  /* ---------- 그림 2. 문맥 변수 초기화와 확률 갱신 ---------- */

  var SE_OPTS = T.INIT.map(function (t) { return { value: t.t, label: seLabel(t) }; });
  function parseBinSeq(text) {
    var b = String(text).replace(/[^01]/g, '');
    return b.slice(0, 200).split('').map(Number);
  }
  function chartP(series, ctx, labels) {
    // series: [{vals: [0..1], cls}] — 확률 추정의 걸음별 변화
    var n = Math.max.apply(null, series.map(function (s) { return s.vals.length; })), it = [], W = Math.max(n - 1, 1);
    it.push({ t: 'rect', x: 0, y: 0, w: W, h: 1, cls: 'en-plot' });
    [0.25, 0.5, 0.75].forEach(function (g) { it.push({ t: 'line', x1: 0, y1: 1 - g, x2: W, y2: 1 - g, cls: g === 0.5 ? 'en-mid' : 'en-grid' }); });
    it.push({ t: 'text', x: -0.012 * W, y: 0.5, text: '½', anchor: 'end', cls: 'xf-lab xf-lab-dim', s: 0.88 });
    it.push({ t: 'text', x: -0.012 * W, y: 0, text: '1', anchor: 'end', cls: 'xf-lab xf-lab-dim', s: 0.88 });
    it.push({ t: 'text', x: -0.012 * W, y: 1, text: '0', anchor: 'end', cls: 'xf-lab xf-lab-dim', s: 0.88 });
    series.forEach(function (s) { for (var k = 0; k + 1 < s.vals.length; k++) { it.push({ t: 'line', x1: k, y1: 1 - s.vals[k], x2: k + 1, y2: 1 - s.vals[k + 1], cls: s.cls }); } });
    if (labels) { labels.forEach(function (l) { it.push({ t: 'text', x: l[0], y: 1.09, text: l[1], cls: 'xf-lab xf-lab-dim', s: 0.88 }); }); }
    var px = Math.min(F().fitWidth(ctx, 620), 620);
    return F().svg({ xMin: -0.06 * W, yMin: -0.06, xMax: W * 1.02, yMax: 1.16, px: px, font: 14, label: '걸음마다 1이 나올 확률 추정', items: it, mk: 'enp' });
  }
  var initEngine = {
    side: true,
    defaults: function () { return { se: 123, st: 'B', cif: 0, qp: 32, inc: 10, seq: '1 1 1 1 1 1 1 1 0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0' }; },
    normalize: function (p) {
      var q = copyP(p);
      q.se = pick1(p.se, T.INIT.map(function (t) { return t.t; }));
      q.st = pickS(p.st, ['I', 'P', 'B']); q.cif = yn(p.cif); q.qp = int(p.qp, -12, 63);
      var s = ctxSet(q.se, initType(q.st, q.cif), q.qp);
      q.inc = s.none ? 0 : int(p.inc, 0, s.list.length - 1);
      q.seq = String(p.seq || '');
      return q;
    },
    controls: function (p) {
      var s = ctxSet(p.se, initType(p.st, p.cif), p.qp);
      return [
        { key: 'se', label: '구문 요소 (initValue 표)', value: p.se, options: SE_OPTS },
        { key: 'st', label: '`sh_slice_type`', value: p.st, options: opts(['I', 'P', 'B']) },
        { key: 'cif', label: '`sh_cabac_init_flag`', value: p.cif, options: YN, note: p.st === 'I' ? 'I 슬라이스에서는 읽지 않음(0으로 추론)' : 'P·B에서 initType 1과 2를 맞바꿈' },
        { key: 'qp', label: 'SliceQpY', type: 'number', value: p.qp, min: -12, max: 63, note: '식 1526은 Clip3( 0, 63, SliceQpY )를 쓴다' },
        { key: 'inc', label: 'ctxInc (갱신을 볼 문맥)', value: p.inc, options: s.none ? [{ value: 0, label: '없음' }] : s.list.map(function (c) { return { value: c.ctxInc, label: c.ctxInc + ' (ctxIdx ' + c.ctxIdx + ')' }; }) },
        { key: 'seq', label: '복호된 bin 차례 (0·1)', type: 'text', value: p.seq, note: '이 문맥으로 복호된 bin을 차례로 넣으면 식 1595로 상태가 바뀐다' }
      ];
    },
    render: function (p, kit, ctx) {
      var it = initType(p.st, p.cif), s = ctxSet(p.se, it, p.qp), info = s.info, h = '';
      var rg = info.ranges;
      h += F().kvTable([
        ['initType (식 1528)', it + ' — ' + p.st + ' 슬라이스' + (p.st === 'I' ? '' : ', `sh_cabac_init_flag` ' + p.cif)],
        ['Table 51', '`' + info.row[1] + '` (`' + info.row[0] + '`) — initType 0·1·2의 ctxIdx: ' + rg.map(function (r) { return r ? (r[0] === r[1] ? r[0] : r[0] + '..' + r[1]) : '없음'; }).join(' · ')],
        ['bin별 ctxInc (Table 132)', info.t132.map(function (x) { return '`' + x[0] + '`' + (x[1] ? ' (' + x[1] + ')' : '') + ': ' + x[2].map(function (v, k) { return (k === 5 ? '≥5' : k) + '→' + v; }).join(', '); }).join(' / ') || '—'],
        ['이진화 (Table 127)', info.t127.map(function (x) { return '`' + x[1] + '`: ' + x[2] + (x[3] && x[3] !== '-' ? ' (' + x[3] + ')' : ''); }).join(' / ') || '—']
      ], kit);
      if (s.none) { return h + note(kit, '이 구문 요소는 initType ' + it + '에 문맥이 없다 — Table 51의 그 칸이 비어 있다(그 슬라이스 유형에서는 나오지 않는 구문 요소).') + chips(kit, R.init); }
      var rows = s.list.map(function (c) {
        return { cells: [String(c.ctxInc), String(c.ctxIdx), String(c.iv), c.slopeIdx + ' · ' + c.offsetIdx, c.m + ' · ' + c.n, String(c.pre), c.p0 + ' · ' + c.p1, c.shiftIdx + ' → ' + c.s0 + ' · ' + c.s1, c.valMps + ' · ' + pct(c.pState)], on: c.ctxInc === p.inc };
      });
      h += wrap(F().gridTable(['ctxInc', 'ctxIdx', 'initValue', 'slopeIdx · offsetIdx', 'm · n', 'preCtxState', 'pStateIdx0 · 1', 'shiftIdx → shift0 · 1', 'valMps · pState / 32768'], rows, kit,
        'ctxIdxOffset = ' + s.offset + '(이 initType의 가장 작은 ctxIdx). pState = pStateIdx1 + 16 × pStateIdx0이고 valMps = pState >> 14(식 1593) — pState / 32768이 1이 나올 확률 추정이라 ½ 이상이면 MPS가 1이다.'));
      // 고른 문맥의 갱신
      var c0 = s.list[p.inc], seq = parseBinSeq(p.seq), a = c0.p0, b = c0.p1, v0 = [a / 1024], v1 = [b / 16384], av = [pstate(a, b).pState / 32768], steps = [];
      seq.forEach(function (bin, k) {
        var u = update(a, b, bin, c0.shiftIdx); steps.push({ cells: [String(k + 1), String(bin), a + ' → ' + u.p0, b + ' → ' + u.p1, pstate(u.p0, u.p1).valMps + ' · ' + pct(pstate(u.p0, u.p1).pState)] });
        a = u.p0; b = u.p1; v0.push(a / 1024); v1.push(b / 16384); av.push(pstate(a, b).pState / 32768);
      });
      h += '<h4>ctxInc ' + p.inc + '의 확률 갱신 — shift0 = ' + c0.s0 + ', shift1 = ' + c0.s1 + '</h4>';
      h += '<div class="xf-fig">' + chartP([{ vals: v0, cls: 'en-p0' }, { vals: v1, cls: 'en-p1' }, { vals: av, cls: 'en-pa' }], ctx) +
        legend([['en-k-p0', 'pStateIdx0 / 1024 (빠른 쪽)'], ['en-k-p1', 'pStateIdx1 / 16384 (느린 쪽)'], ['en-k-pa', 'pState / 32768 (둘의 평균)']]) + '</div>';
      if (steps.length) { h += F().gridTable(['걸음', 'bin', 'pStateIdx0 (식 1595)', 'pStateIdx1', 'valMps · 추정'], steps.slice(0, 40), kit, steps.length > 40 ? '40걸음까지 표로 보임(그래프는 전부)' : null); }
      h += note(kit, 'pStateIdx0은 1023 × binVal을 향해 1/2^shift0씩, pStateIdx1은 16383 × binVal을 향해 1/2^shift1씩 다가간다(식 1595). shift0이 작아 pStateIdx0이 먼저 따라가고, pStateIdx1은 천천히 따라가며 흔들림이 적다. 확률 표현은 식의 산술을 그대로 옮긴 것이다.');
      return h + chips(kit, R.init.concat([['9.3.4.3.1', ADG, 40476, 'two exponential decay estimators']]));
    },
    presets: [
      { label: 'sig_coeff_flag · B · QP 32', params: {} },
      { label: '같은 문맥, QP 22', params: { qp: 22 } },
      { label: 'split_cu_flag · I', params: { se: 59, st: 'I', inc: 4, seq: '0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1' } },
      { label: 'P 슬라이스, cabac_init 1', params: { se: 64, st: 'P', cif: 1, inc: 1, seq: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0' } },
      { label: 'I에 없는 문맥 (non_inter_flag)', params: { se: 63, st: 'I' } },
      { label: 'shiftIdx가 큰 문맥 (split_cu_flag)', params: { se: 59, st: 'B', inc: 1, seq: '1 0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1 0' } }
    ]
  };
  withDefaults(initEngine);

  /* ---------- 그림 3. 산술 복호 엔진 스텝 실행기 ---------- */

  var engEngine = {
    side: true,
    defaults: function () { return { fmt: 'hex', bits: '4A 9F 31 07 E2 5C 80', steps: 'c c c c c c b b b c c t', src: 'table', se: 123, it: 2, inc: 10, qp: 32, iv: 33, sh: 5 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.fmt = pickS(p.fmt, ['hex', 'bin']); q.bits = String(p.bits || ''); q.steps = String(p.steps || '');
      q.src = pickS(p.src, ['table', 'own']); q.se = pick1(p.se, T.INIT.map(function (t) { return t.t; })); q.it = pick1(p.it, [0, 1, 2]);
      var s = seInfo(q.se);
      if (!s.ranges[q.it]) { q.it = s.ranges[1] ? 1 : (s.ranges[2] ? 2 : 0); }
      var rg = s.ranges[q.it]; q.inc = int(p.inc, 0, rg[1] - rg[0]);
      q.qp = int(p.qp, -12, 63); q.iv = int(p.iv, 0, 63); q.sh = int(p.sh, 0, 15);
      return q;
    },
    ctx: function (p) {
      if (p.src === 'own') { var c = ctxInit(p.iv, p.qp); c.shiftIdx = p.sh; c.label = 'initValue ' + p.iv + ', shiftIdx ' + p.sh; return c; }
      var s = seInfo(p.se), rg = s.ranges[p.it], idx = rg[0] + p.inc, c2 = ctxInit(s.t.iv[idx], p.qp);
      c2.shiftIdx = s.t.sh[idx]; c2.label = s.t.se + ' ctxIdx ' + idx + ' (initValue ' + s.t.iv[idx] + ', shiftIdx ' + s.t.sh[idx] + ')'; return c2;
    },
    controls: function (p) {
      var c = [
        { key: 'fmt', label: '비트열 형식', value: p.fmt, options: [{ value: 'hex', label: '16진 바이트' }, { value: 'bin', label: '2진' }] },
        { key: 'bits', label: '슬라이스 데이터 비트열', type: 'text', value: p.bits },
        { key: 'steps', label: 'bin 요청 차례 — c 문맥 · b bypass · t terminate', type: 'text', value: p.steps, note: '"c4 b2 t"처럼 되풀이 수를 붙여도 된다. c는 모두 아래의 같은 문맥 변수를 쓴다' },
        { key: 'src', label: '문맥 변수', value: p.src, options: [{ value: 'table', label: '규격 표에서' }, { value: 'own', label: 'initValue·shiftIdx 직접' }] },
        { key: 'qp', label: 'SliceQpY', type: 'number', value: p.qp, min: -12, max: 63 }
      ];
      if (p.src === 'table') {
        var s = seInfo(p.se), rg = s.ranges[p.it];
        c.push({ key: 'se', label: '구문 요소', value: p.se, options: SE_OPTS });
        c.push({ key: 'it', label: 'initType', value: p.it, options: [0, 1, 2].filter(function (k) { return s.ranges[k]; }).map(function (k) { return { value: k, label: String(k) }; }) });
        c.push({ key: 'inc', label: 'ctxInc', value: p.inc, options: range(0, rg[1] - rg[0]).map(function (k) { return { value: k, label: k + ' (ctxIdx ' + (rg[0] + k) + ')' }; }) });
      } else {
        c.push({ key: 'iv', label: 'initValue', type: 'number', value: p.iv, min: 0, max: 63 });
        c.push({ key: 'sh', label: 'shiftIdx', type: 'number', value: p.sh, min: 0, max: 15 });
      }
      return c;
    },
    render: function (p, kit, ctx) {
      var B = parseBits(p.bits, p.fmt), S = parseSteps(p.steps), c = this.ctx(p), h = '';
      if (!S.steps.length) { return note(kit, 'bin 요청을 하나 이상 넣으세요.') + list(kit, '입력', S.errs, 'warn'); }
      var r = engine({ bits: B.bits, steps: S.steps, p0: c.p0, p1: c.p1, shiftIdx: c.shiftIdx });
      var binsOut = r.rows.map(function (x) { return x.bin; }).join('');
      h += F().kvTable([
        ['문맥 변수', c.label + ' → preCtxState ' + c.pre + ', pStateIdx0 ' + c.p0 + ', pStateIdx1 ' + c.p1],
        ['초기화 (9.3.2.5)', 'ivlCurrRange = 510, ivlOffset = read_bits( 9 ) = ' + bits(r.init.offset, 9) + ' = ' + r.init.offset],
        ['복호한 bin', binT(binsOut) + (r.ended ? ' — terminate bin 1에서 CABAC 복호가 끝남' : '')],
        ['읽은 비트', r.used + ' / ' + B.bits.length + (r.over ? ' — 비트열 끝을 ' + r.over + '비트 넘어 0으로 읽음(그림의 가정)' : '')]
      ], kit);
      h += this.bars(r, ctx);
      var rows = r.rows.map(function (x) {
        var kind = x.kind === 'c' ? 'DecodeDecision' : (x.kind === 'b' ? 'DecodeBypass' : 'DecodeTerminate');
        var mid = x.kind === 'c' ? 'qRangeIdx ' + x.q + ', pState ' + x.pState + ', valMps ' + x.valMps + ', ivlLpsRange ' + x.lps + ' → ' + (x.lpsHit ? 'LPS' : 'MPS')
          : (x.kind === 'b' ? 'ivlOffset ≪ 1 | bit = ' + x.offsetShift + (x.bin ? ' ≥ ' : ' < ') + x.range0 : 'ivlCurrRange − 2 = ' + x.split + (x.bin ? ', ivlOffset ≥ → 끝' : ', ivlOffset <'));
        return { cells: ['#' + x.i + ' ' + kind, x.range0 + ' · ' + x.offset0, mid, String(x.bin), x.range1 + ' · ' + x.offset1, String(x.renorm), x.kind === 'c' ? x.p0a + ' · ' + x.p1a : '—'] };
      });
      h += wrap(F().gridTable(['걸음 · 과정', '전 ivlCurrRange · ivlOffset', '계산', 'bin', '뒤 Range · Offset', '재정규화 비트', 'pStateIdx0 · 1 뒤'], rows, kit,
        '문맥 bin은 식 1592·1593으로 ivlLpsRange를 구하고 아래쪽(MPS) 구간 [0, ivlCurrRange − ivlLpsRange)와 위쪽(LPS) 구간을 가른다. bypass는 ivlOffset을 한 비트 늘려 ivlCurrRange와 비교만 한다.'));
      if (r.skipped > 0) { h += note(kit, 'terminate bin이 1이라 뒤의 요청 ' + r.skipped + '개는 읽지 않았다.'); }
      h += list(kit, '규격 제약에 걸린 것', r.bad, 'bad') + list(kit, '입력', B.errs.concat(S.errs), 'warn');
      return h + chips(kit, R.eng);
    },
    bars: function (r, ctx) {
      // 걸음마다 한 줄 — 그 걸음의 구간(폭 K)을 가르는 점과 ivlOffset 자리
      var it = [], n = Math.min(r.rows.length, 24), K = 10, RS = 1.1;
      for (var k = 0; k < n; k++) {
        var x = r.rows[k], y = k * RS, split, mark, den;
        if (x.kind === 'c') { den = x.range0; split = x.split / den; mark = x.offset0 / den; }
        else if (x.kind === 'b') { den = 2 * x.range0; split = 0.5; mark = x.offsetShift / den; }
        else { den = x.range0; split = x.split / den; mark = x.offset0 / den; }
        var loCls = x.kind === 'c' ? (x.valMps ? 'en-b1' : 'en-b0') : 'en-b0', hiCls = x.kind === 'c' ? (x.valMps ? 'en-b0' : 'en-b1') : 'en-b1';
        it.push({ t: 'rect', x: 0, y: y, w: split * K, h: 0.8, cls: 'en-seg ' + loCls + (x.kind === 'c' && !x.lpsHit ? ' en-hit' : (x.kind !== 'c' && x.bin === 0 ? ' en-hit' : '')) });
        it.push({ t: 'rect', x: split * K, y: y, w: (1 - split) * K, h: 0.8, cls: 'en-seg ' + hiCls + (x.kind === 'c' && x.lpsHit ? ' en-hit' : (x.kind !== 'c' && x.bin === 1 ? ' en-hit' : '')) });
        it.push({ t: 'line', x1: Math.min(mark, 0.999) * K, y1: y - 0.08, x2: Math.min(mark, 0.999) * K, y2: y + 0.88, cls: 'en-off' });
        it.push({ t: 'text', x: -0.2, y: y + 0.4, text: '#' + x.i + ' ' + (x.kind === 'c' ? '문맥' : (x.kind === 'b' ? 'bypass' : 'term')), anchor: 'end', cls: 'xf-lab xf-lab-dim', s: 0.88 });
        it.push({ t: 'text', x: K + 0.25, y: y + 0.4, text: String(x.bin), anchor: 'start', cls: 'xf-lab' });
      }
      var px = Math.min(F().fitWidth(ctx, 560), 560);
      return '<div class="xf-fig">' + F().svg({ xMin: -4.4, yMin: -0.2, xMax: K + 1, yMax: n * RS, px: px, font: 14, label: '걸음마다 구간을 가르는 자리와 ivlOffset', items: it, mk: 'ene' }) +
        legend([['en-k-b0', 'bin 0이 되는 구간'], ['en-k-b1', 'bin 1이 되는 구간'], ['en-k-hit', '고른 구간'], ['en-k-off', 'ivlOffset 자리']]) + '</div>' +
        '<p class="xf-cap">' + (r.rows.length > n ? '앞 ' + n + '걸음만 그림. ' : '') + '문맥 bin은 길이 ivlCurrRange인 구간을 MPS(아래쪽)와 LPS(위쪽)로, bypass는 늘린 ivlOffset을 2 × ivlCurrRange 구간의 반으로, terminate는 맨 위 2를 떼어 가른다.</p>';
    },
    presets: [
      { label: '문맥 bin과 bypass 섞기', params: {} },
      { label: '모두 0인 비트열 — MPS만', params: { bits: '00 00 00 00 00 00', steps: 'c16' } },
      { label: '같은 문맥이 적응함', params: { bits: 'FF 00 FF 00 AA 55 AA 55', steps: 'c24', src: 'own', iv: 35, sh: 4 } },
      { label: 'bypass 8개 = 비트 8개', params: { bits: '12 34 56 78', steps: 'b8' } },
      { label: '끝 bin (terminate)', params: { bits: '00 00 01', steps: 'c2 t' } },
      { label: '초기 ivlOffset 511 — 금지', params: { bits: 'FF FF', steps: 'c b' } }
    ]
  };
  withDefaults(engEngine);

  /* ---------- 그림 4. 계수 구문 — ctxInc · Rice 계산기 ---------- */

  var coefEngine = {
    side: true,
    defaults: function () { return { w: 3, h: 3, cIdx: 0, dq: 0, rrc: 0, bd: 10, si: 1, persist: 0, stat: 0, lv: '9 -3 2 0 1 0 0 0; 4 2 -1 1 0 0 0 0; -2 1 1 0 0 0 0 0; 1 0 0 -1 0 0 0 0; 0 1 0 0 0 0 0 0', selX: 0, selY: 0 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.w = pick1(p.w, [2, 3, 4, 5]); q.h = pick1(p.h, [2, 3, 4, 5]); q.cIdx = pick1(p.cIdx, [0, 1]);
      q.dq = yn(p.dq); q.rrc = yn(p.rrc); q.bd = int(p.bd, 8, 16); q.si = yn(p.si); q.persist = yn(p.persist); q.stat = int(p.stat, 0, 15);
      q.lv = String(p.lv || ''); q.selX = int(p.selX, 0, (1 << q.w) - 1); q.selY = int(p.selY, 0, (1 << q.h) - 1);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'w', label: '변환 블록 폭', value: p.w, options: [2, 3, 4, 5].map(function (k) { return { value: k, label: String(1 << k) }; }) },
        { key: 'h', label: '높이', value: p.h, options: [2, 3, 4, 5].map(function (k) { return { value: k, label: String(1 << k) }; }) },
        { key: 'cIdx', label: '성분 cIdx', value: p.cIdx, options: [{ value: 0, label: '0 (루마)' }, { value: 1, label: '1 (크로마)' }] },
        { key: 'dq', label: '`sh_dep_quant_used_flag`', value: p.dq, options: YN, note: '1이면 QState가 문맥과 ZeroPos에 들어간다' },
        { key: 'rrc', label: '`sps_rrc_rice_extension_flag`', value: p.rrc, options: YN },
        { key: 'bd', label: 'BitDepth', type: 'number', value: p.bd, min: 8, max: 16, note: 'rrc 확장의 baseLevel(식 1545)에만 쓴다' },
        { key: 'si', label: 'I 슬라이스', value: p.si, options: YN },
        { key: 'persist', label: '`sps_persistent_rice_adaptation_enabled_flag`', value: p.persist, options: YN },
        { key: 'stat', label: 'StatCoeff[ cIdx ] 시작 값', type: 'number', value: p.stat, min: 0, max: 15, note: 'HistValue = 1 << StatCoeff' },
        { key: 'lv', label: '계수 레벨 — 행은 ; 로, 칸은 빈칸으로 (위 행이 yC = 0)', type: 'text', value: p.lv, note: '파싱되는 값(AbsLevel과 부호)이다. 영점화·부호 숨김·변환 생략은 다루지 않음' },
        { key: 'selX', label: '자세히 볼 xC', value: p.selX, options: opts(range(0, (1 << p.w) - 1)) },
        { key: 'selY', label: 'yC', value: p.selY, options: opts(range(0, (1 << p.h) - 1)) }
      ];
    },
    run: function (p) {
      var W = 1 << p.w, H = 1 << p.h, L = parseLevels(p.lv, W, H);
      var r = residual({ log2W: p.w, log2H: p.h, cIdx: p.cIdx, dq: p.dq, rrc: p.rrc, bitDepth: p.bd, sliceI: p.si, persist: p.persist, stat: p.stat, levels: L.levels });
      r.errs = L.errs; r.levels = L.levels;
      return r;
    },
    render: function (p, kit, ctx) {
      var r = this.run(p), h = '';
      if (r.empty) { return note(kit, '0이 아닌 계수가 없다 — 이 변환 블록은 `tu_*_coded_flag`가 0이라 `residual_coding( )`을 읽지 않는다.') + list(kit, '입력', r.errs, 'warn'); }
      h += this.grid(p, r, ctx);
      var lx = r.lastX, ly = r.lastY;
      function lb(b) { return b ? b.map(function (x) { return x.bin + '[' + x.ctxInc + ']'; }).join(' ') : '없음'; }
      h += F().kvTable([
        ['마지막 유효 계수', '( ' + r.last.x + ', ' + r.last.y + ' ) — 서브블록 ' + r.last.i + ', 스캔 위치 ' + r.last.n],
        ['`last_sig_coeff_x_prefix` · suffix', lx.prefix + (lx.suffix === null ? ' (suffix 없음)' : ' · ' + lx.suffix) + ' — prefix bin[ctxInc]: ' + lb(r.lastXBins)],
        ['`last_sig_coeff_y_prefix` · suffix', ly.prefix + (ly.suffix === null ? ' (suffix 없음)' : ' · ' + ly.suffix) + ' — prefix bin[ctxInc]: ' + lb(r.lastYBins)],
        ['서브블록', (1 << r.sw) + '×' + (1 << r.sh) + ', ' + r.nSbX + '×' + r.nSbY + '개 (log2SbW · log2SbH = ' + r.sw + ' · ' + r.sh + ')'],
        ['remBinsPass1 시작', r.remBins0 + ' = ( ( 1 << ( ' + r.Lw + ' + ' + r.Lh + ' ) ) × 7 ) >> 2'],
        ['bin 수', '문맥 ' + r.reg + ' · bypass ' + r.byp + ' (부호 포함, last prefix 포함)'],
        ['abs_remainder의 baseLevel', r.baseLevelRem + (p.rrc ? ' (식 1545)' : ' (rrc 확장 꺼짐 → 4)')]
      ].concat(p.persist ? [['StatCoeff[ cIdx ]', r.stat0 + ' → ' + r.statEnd + ' (TU의 첫 0 아닌 abs_remainder·dec_abs_level에서 한 번 갱신)']] : []), kit);
      h += this.detail(p, r, kit);
      var rows = [];
      r.events.forEach(function (e) {
        if (e.t === 'sb') { rows.push({ cells: ['sb ' + e.i, '( ' + e.xS + ', ' + e.yS + ' )', '`sb_coded_flag` = ' + e.val + ' [' + e.ctxInc + '] (csbfCtx ' + e.csbfCtx + ')', '', '', ''], cls: 'en-sbrow' }); return; }
        var c = e.c;
        if (e.t === 'p1') {
          rows.push({ cells: ['1 · ' + c.i + '/' + c.n, '( ' + c.x + ', ' + c.y + ' )', c.bins.length ? c.bins.map(function (b) { return '`' + b[0].replace(/\[ n \]/g, '').replace('abs_level_gtx_flag[ 0 ]', 'gt1').replace('abs_level_gtx_flag[ 1 ]', 'gt3').replace('sig_coeff_flag', 'sig').replace('par_level_flag', 'par') + '` ' + b[1] + ' [' + b[2] + ']'; }).join(', ') : (c.sigInferred ? 'sig ' + (c.a ? 1 : 0) + ' (추론)' : ''),
            String(c.q) + (p.dq ? ' → ' + c.qAfter : ''), String(c.remAfter), String(c.p1)] });
        } else if (e.t === 'rem') {
          rows.push({ cells: ['2 · ' + c.i + '/' + c.n, '( ' + c.x + ', ' + c.y + ' )', '`abs_remainder` ' + c.rem + ' — cRiceParam ' + c.rice.cRice + ' (locSumAbs ' + c.rice.raw + ' → ' + c.rice.locSumAbs + '), bin ' + grp(c.remBins.bins, 4), '', '', String(c.p1 + 2 * c.rem)], cls: 'en-remrow' });
        } else {
          rows.push({ cells: ['3 · ' + c.i + '/' + c.n, '( ' + c.x + ', ' + c.y + ' )', c.notCoded ? '서브블록이 부호화되지 않음' : '`dec_abs_level` ' + c.dec + ' — cRiceParam ' + c.rice.cRice + ', ZeroPos ' + c.zeroPos + ', bin ' + grp(c.decBins.bins, 4), String(c.q) + (p.dq ? ' → ' + c.qAfter : ''), '', String(c.a)], cls: 'en-decrow' });
        }
      });
      h += wrap(F().gridTable(['패스 · i/n', '( xC, yC )', '구문 요소 = 값 [ctxInc]', 'QState', 'remBinsPass1 뒤', 'AbsLevel(Pass1)'], rows, kit,
        '복호 차례다: 서브블록 i를 마지막부터 0까지, 그 안에서 첫 패스(sig·gt1·par·gt3 — 문맥 bin), abs_remainder 패스, dec_abs_level 패스(remBinsPass1이 4 아래로 떨어진 뒤의 위치)를 차례로 돈다. 부호는 그 뒤 bypass로 읽는다(표에서 뺌). ctxInc는 그 구문 요소 문맥 집합 안의 번호다.'));
      h += list(kit, '이 입력은 그대로 나를 수 없음', r.bad, 'bad') + list(kit, '입력', r.errs, 'warn');
      if (!r.bad.length) { h += note(kit, '복호 과정을 되짚어 얻은 AbsLevel이 입력과 ' + (r.ok ? '모두 같다.' : '다르다 — 확인 필요.') + ' 마지막 위치 prefix·suffix도 식 200으로 되짚어 ' + (r.lastCheck ? '맞았다.' : '틀렸다.')); }
      return h + chips(kit, R.coef);
    },
    grid: function (p, r, ctx) {
      var W = r.W, H = r.H, it = [], sel = r.cells[p.selX + ',' + p.selY];
      var px = Math.min(F().fitWidth(ctx, 520), Math.max(220, W * 38)), cellPx = px / W;
      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var c = r.cells[x + ',' + y], cls = 'en-cell';
          if (!c) { cls += ' en-c-none'; }
          else if (c.pass === 3) { cls += c.notCoded ? ' en-c-none' : ' en-c-dec'; }
          else if (c.g3) { cls += ' en-c-rem'; }
          else { cls += ' en-c-p1'; }
          if (x === r.last.x && y === r.last.y) { cls += ' en-c-last'; }
          it.push({ t: 'rect', x: x, y: y, w: 1, h: 1, cls: cls });
          var a = r.levels[y][x];
          if (a && cellPx >= 20) { it.push({ t: 'text', x: x + 0.5, y: y + 0.5, text: String(a), cls: 'xf-lab', s: cellPx >= 28 ? 0.95 : 0.88 }); }
        }
      }
      for (var sx = 0; sx <= r.nSbX; sx++) { it.push({ t: 'line', x1: sx << r.sw, y1: 0, x2: sx << r.sw, y2: H, cls: 'en-sbline' }); }
      for (var sy = 0; sy <= r.nSbY; sy++) { it.push({ t: 'line', x1: 0, y1: sy << r.sh, x2: W, y2: sy << r.sh, cls: 'en-sbline' }); }
      if (sel) {
        var used = sel.pass === 1 ? (sel.sigLoc || sel.gtLoc || { used: [] }).used : (sel.rice ? sel.rice.used : []);
        used.forEach(function (u) { it.push({ t: 'rect', x: u[0] + 0.12, y: u[1] + 0.12, w: 0.76, h: 0.76, cls: 'en-tmpl' }); });
      }
      it.push({ t: 'rect', x: p.selX + 0.04, y: p.selY + 0.04, w: 0.92, h: 0.92, cls: 'en-sel' });
      return '<div class="xf-fig">' + F().svg({ xMin: -0.05, yMin: -0.05, xMax: W + 0.05, yMax: H + 0.05, px: px, font: 14, label: '계수 레벨과 그 계수를 나르는 패스 — 칸을 누르면 그 칸의 유도를 봄', items: it, click: true, mk: 'enc' }) +
        legend([['en-k-p1c', '첫 패스만 (sig·gt1·par)'], ['en-k-rem', '첫 패스 + abs_remainder'], ['en-k-dec', 'dec_abs_level (bypass만)'], ['en-k-none', '읽지 않음'], ['en-k-last', '마지막 유효 계수'], ['en-k-tmpl', '고른 칸이 쓰는 이웃']]) + '</div>';
    },
    pickAt: function (p, x, y) {
      var q = copyP(p); q.selX = Math.floor(x); q.selY = Math.floor(y);
      if (q.selX < 0 || q.selY < 0 || q.selX >= (1 << p.w) || q.selY >= (1 << p.h)) { return null; }
      return q;
    },
    detail: function (p, r, kit) {
      var c = r.cells[p.selX + ',' + p.selY], rows = [];
      if (!c) { return note(kit, '고른 칸 ( ' + p.selX + ', ' + p.selY + ' )는 마지막 유효 계수보다 뒤(또는 부호화되지 않은 서브블록)라 구문 요소가 없다.'); }
      rows.push(['고른 칸', '( ' + c.x + ', ' + c.y + ' ), 레벨 ' + c.a + ', d = xC + yC = ' + (c.x + c.y) + ', QState ' + c.q]);
      if (c.pass === 1) {
        if (c.sigLoc) {
          var lsp = c.sigLoc.locSumAbsPass1;
          rows.push(['`sig_coeff_flag` ctxInc', p.cIdx === 0 ? '12 × Max( 0, ' + c.q + ' − 1 ) + Min( ( ' + lsp + ' + 1 ) >> 1, 3 ) + ' + ((c.x + c.y) < 2 ? 8 : ((c.x + c.y) < 5 ? 4 : 0)) + ' = ' + c.sigCtx + ' (식 1574)' : '36 + 8 × Max( 0, ' + c.q + ' − 1 ) + Min( ( ' + lsp + ' + 1 ) >> 1, 3 ) + ' + ((c.x + c.y) < 2 ? 4 : 0) + ' = ' + c.sigCtx + ' (식 1575)']);
          rows.push(['locNumSig · locSumAbsPass1 (9.3.4.2.7)', c.sigLoc.locNumSig + ' · ' + lsp + ' — 이웃 ' + c.sigLoc.used.map(function (u) { return '( ' + u[0] + ', ' + u[1] + ' )'; }).join(' ')]);
        } else { rows.push(['`sig_coeff_flag`', '읽지 않음 — ' + (c.x === r.last.x && c.y === r.last.y ? '마지막 유효 계수라 1로 추론' : '추론')]); }
        if (c.gtLoc) {
          rows.push(['gt1·par ctxInc (9.3.4.2.9)', (c.x === r.last.x && c.y === r.last.y ? '마지막 위치 → ' + c.gtCtx + ' (식 1583)' : 'ctxOffset = Min( ' + c.gtLoc.locSumAbsPass1 + ' − ' + c.gtLoc.locNumSig + ', 4 ) = ' + c.ctxOffset + ' → ' + c.gtCtx + (p.cIdx === 0 ? ' (식 1584)' : ' (식 1585)')) + (c.g1 ? ', gt3은 + 32 = ' + (c.gtCtx + 32) + ' (식 1586)' : '')]);
        }
        if (c.rice) { rows.push(['`abs_remainder` cRiceParam (9.3.3.2)', 'locSumAbs ' + c.rice.raw + (c.rice.hv ? ' (HistValue ' + c.rice.hv + '번 포함)' : '') + (c.rice.shiftVal ? ' >> ' + c.rice.shiftVal : '') + ' − ' + r.baseLevelRem + ' × 5 → Clip3 = ' + c.rice.locSumAbs + ' → Table 128 ' + T.T128[c.rice.locSumAbs] + (c.rice.shiftVal ? ' + ' + c.rice.shiftVal : '') + ' = ' + c.rice.cRice]); rows.push(['`abs_remainder` = ( 레벨 − AbsLevelPass1 ) / 2', c.rem + ' → bin ' + grp(c.remBins.bins, 4) + ' (cMax ' + c.remBins.cMax + (c.remBins.esc ? ', 뒤 제한 EGk' : '') + ')']); }
      } else if (!c.notCoded) {
        rows.push(['`dec_abs_level` cRiceParam (baseLevel 0)', 'locSumAbs ' + c.rice.raw + (c.rice.hv ? ' (HistValue ' + c.rice.hv + '번 포함)' : '') + ' → Clip3 = ' + c.rice.locSumAbs + ' → ' + c.rice.cRice]);
        rows.push(['ZeroPos (식 1537)', '( QState ' + c.q + (c.q < 2 ? ' < 2 → 1' : ' ≥ 2 → 2') + ' ) << ' + c.rice.cRice + ' = ' + c.zeroPos]);
        rows.push(['`dec_abs_level` (7.4.12.11)', c.dec + (c.a === 0 ? ' = ZeroPos → AbsLevel 0' : (c.dec < c.zeroPos ? ' < ZeroPos → AbsLevel = 값 + 1 = ' + c.a : ' > ZeroPos → AbsLevel = 값 = ' + c.a)) + ', bin ' + grp(c.decBins.bins, 4)]);
        rows.push(['이웃 (9.3.3.2)', c.rice.used.map(function (u) { return '( ' + u[0] + ', ' + u[1] + ' )'; }).join(' ') || '없음(가장자리 — HistValue로 채움)']);
      }
      if (c.tcl !== undefined) { rows.push(['TransCoeffLevel (종속 양자화)', '( 2 × ' + c.a + ' − ( QState ' + c.qRec + ' > 1 ? 1 : 0 ) ) × 부호 = ' + c.tcl]); }
      return '<h4>( ' + c.x + ', ' + c.y + ' )의 유도</h4>' + F().kvTable(rows, kit);
    },
    presets: [
      { label: '8×8 루마', params: {} },
      { label: '같은 블록, 종속 양자화', params: { dq: 1 } },
      { label: '4×4 크로마', params: { w: 2, h: 2, cIdx: 1, lv: '3 1 0 0; -1 0 1 0; 0 0 0 0; 1 0 0 0', selX: 1, selY: 0 } },
      { label: '빽빽한 4×4 — 첫 패스 예산이 바닥남', params: { w: 2, h: 2, lv: '7 5 4 3; 6 4 3 2; 4 3 2 2; 3 2 2 1', selX: 0, selY: 0 } },
      { label: '16×16 — 서브블록 건너뛰기', params: { w: 4, h: 4, lv: '12 4 2 1; 3 1 0 0; 1 0 0 0; 0 0 0 0; 0 0 0 0 0 1; 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0; 0; 0; 0 0 0 0 0 0 0 0 1', selX: 0, selY: 0 } },
      { label: '큰 레벨 — 뒤 제한 EGk', params: { w: 2, h: 2, lv: '60 12 0 0; 20 0 0 0; 0 0 0 0; 0 0 0 0', selX: 0, selY: 0 } },
      { label: 'StatCoeff로 HistValue', params: { w: 2, h: 2, persist: 1, stat: 3, lv: '0 0 0 9; 0 0 0 0; 0 0 0 0; 9 0 0 6', selX: 3, selY: 3 } }
    ]
  };
  withDefaults(coefEngine);

  /* ---------- 그림 5. 초기화·저장·동기화 자리와 엔트리 포인트 ---------- */

  var wppEngine = {
    side: true,
    defaults: function () { return { wC: 8, hC: 6, cols: '4 4', rows: '3 3', wpp: 1, ep: 1, tps: '4' }; },
    normalize: function (p) {
      var q = copyP(p);
      q.wC = int(p.wC, 1, 20); q.hC = int(p.hC, 1, 16); q.wpp = yn(p.wpp); q.ep = yn(p.ep);
      q.cols = String(p.cols || ''); q.rows = String(p.rows || ''); q.tps = String(p.tps || '');
      return q;
    },
    controls: function (p) {
      return [
        { key: 'wC', label: '그림 폭 (CTU)', type: 'number', value: p.wC, min: 1, max: 20 },
        { key: 'hC', label: '그림 높이 (CTU)', type: 'number', value: p.hC, min: 1, max: 16 },
        { key: 'cols', label: '타일 열 폭들 (CTU, 빈칸으로)', type: 'text', value: p.cols },
        { key: 'rows', label: '타일 행 높이들', type: 'text', value: p.rows },
        { key: 'wpp', label: '`sps_entropy_coding_sync_enabled_flag`', value: p.wpp, options: YN },
        { key: 'ep', label: '`sps_entry_point_offsets_present_flag`', value: p.ep, options: YN },
        { key: 'tps', label: '슬라이스마다 타일 수 (래스터 슬라이스)', type: 'text', value: p.tps, note: '`sh_num_tiles_in_slice_minus1` + 1을 차례로. 모자라면 남은 타일이 마지막 슬라이스' }
      ];
    },
    plan: function (p) {
      var C = parseSizes(p.cols, p.wC), Rw = parseSizes(p.rows, p.hC), tps = String(p.tps).split(/[\s,]+/).filter(Boolean).map(function (v) { return Math.max(1, Math.round(Number(v)) || 1); });
      var r = ctuPlan({ wC: p.wC, hC: p.hC, cols: C.sizes, rows: Rw.sizes, wpp: p.wpp, ep: p.ep, tps: tps.length ? tps : [99] });
      r.inErrs = C.errs.concat(Rw.errs);
      return r;
    },
    render: function (p, kit, ctx) {
      var r = this.plan(p), h = '', it = [], W = p.wC, H = p.hC;
      var px = Math.min(F().fitWidth(ctx, 560), Math.max(240, W * 46)), cellPx = px / W;
      var y, x;
      for (y = 0; y < H; y++) {
        for (x = 0; x < W; x++) {
          var c = r.ctu[x + ',' + y];
          it.push({ t: 'rect', x: x, y: y, w: 1, h: 1, cls: 'en-ctu en-s' + (c.slice % 4) + (c.init === 'init' ? ' en-ctu-init' : (c.init === 'sync' ? ' en-ctu-sync' : '')) });
          if (cellPx >= 30) { it.push({ t: 'text', x: x + 0.5, y: y + 0.36, text: String(c.idx), cls: 'xf-lab', s: 0.88 }); }
          var mk = (c.init === 'init' ? 'I' : (c.init === 'sync' ? 'S' : '')) + (c.store ? '↓' : '');
          if (mk && cellPx >= 30) { it.push({ t: 'text', x: x + 0.5, y: y + 0.74, text: mk, cls: 'xf-lab xf-lab-dim', s: 0.88 }); }
          if (c.end) { it.push({ t: 'rect', x: x + 0.86, y: y + 0.08, w: 0.1, h: 0.84, cls: c.end === 'end_of_slice_one_bit' ? 'en-endS' : (c.end === 'end_of_tile_one_bit' ? 'en-endT' : 'en-endW') }); }
          if (c.init === 'sync') { it.push({ t: 'arrow', x1: x + 0.5, y1: y - 0.35, x2: x + 0.5, y2: y + 0.12, cls: 'en-syncar' }); }
        }
      }
      r.colBd.forEach(function (b) { it.push({ t: 'line', x1: b, y1: 0, x2: b, y2: H, cls: 'en-tileb' }); });
      r.rowBd.forEach(function (b) { it.push({ t: 'line', x1: 0, y1: b, x2: W, y2: b, cls: 'en-tileb' }); });
      h += '<div class="xf-fig">' + F().svg({ xMin: -0.05, yMin: -0.05, xMax: W + 0.05, yMax: H + 0.05, px: px, font: 14, label: 'CTU 격자 — 칸 위 수는 슬라이스 안 복호 차례, I는 초기화, S는 동기화, ↓는 저장', items: it, mk: 'enw' }) +
        legend([['en-k-init', 'I — 9.3.2.2로 초기화'], ['en-k-sync', 'S — 위 CTU의 저장 값으로 동기화'], ['', '↓ — 이 CTU 뒤에 저장(9.3.2.3)'], ['en-k-endS', 'end_of_slice_one_bit'], ['en-k-endT', 'end_of_tile_one_bit + byte_alignment( )'], ['en-k-endW', 'end_of_subset_one_bit + byte_alignment( )']]) + '</div>';
      var rows = r.slices.map(function (s, si) {
        return { cells: ['슬라이스 ' + si, '타일 ' + s.first + '..' + (s.first + s.n - 1), String(s.list.length), p.ep ? String(s.nep) : '0 (`sps_entry_point_offsets_present_flag` 0)', String(s.nSub)] };
      });
      h += F().gridTable(['슬라이스', '타일', 'CTU 수', 'NumEntryPoints (식 141)', '부분 집합 수 (7.4.8)'], rows, kit, '엔트리 포인트가 있으면 슬라이스 헤더가 `sh_entry_offset_len_minus1`과 NumEntryPoints개의 `sh_entry_point_offset_minus1`[ i ]을 싣고, 슬라이스 데이터는 그만큼 바이트 단위 부분 집합으로 나뉜다.');
      h += list(kit, '7.4.8의 부분 집합 조건과 다름', r.errs, 'bad') + list(kit, '입력', r.inErrs, 'warn');
      h += note(kit, '초기화 조건(9.3.1): 슬라이스의 첫 CTU, 타일의 첫 CTU, WPP에서 타일 안 CTU 행의 첫 CTU. WPP의 행 첫 CTU는 위 CTU T( x0, y0 − CtbSizeY )를 쓸 수 있으면 동기화하고, 같은 타일·슬라이스 밖이라 쓸 수 없으면 초기화한다(9.3.2.1). 저장은 WPP에서 타일 안 CTU 행의 첫 CTU를 다 읽은 뒤다 — 그래서 다음 행은 바로 위 CTU 하나가 끝나면 시작할 수 있다. 오른쪽 위 CTU는 WPP일 때 이웃으로 쓸 수 없다(6.4.4).');
      return h + chips(kit, R.wpp);
    },
    presets: [
      { label: '타일 4개 + WPP', params: {} },
      { label: 'WPP만 (타일 1개)', params: { cols: '8', rows: '6', tps: '1' } },
      { label: '타일만 (WPP 끔)', params: { wpp: 0 } },
      { label: '타일 2개씩 슬라이스 2개', params: { tps: '2 2' } },
      { label: '엔트리 포인트 없음', params: { ep: 0 } },
      { label: '고르지 않은 타일', params: { wC: 10, hC: 6, cols: '3 4 3', rows: '2 4', tps: '6' } }
    ]
  };
  withDefaults(wppEngine);

  /* ---------- 한눈에 — 구문 요소 하나를 읽는 차례 ---------- */

  function flowHTML(kit) {
    var f = kit.fmt;
    function step(no, name, cond, io) {
      return '<li class="lf-step"><div class="lf-sh"><span class="ov-no" aria-hidden="true">' + no + '</span><span class="lf-sn">' + f(name) + '</span>' +
        (cond ? '<span class="lf-cond">' + f(cond) + '</span>' : '') + '</div><div class="lf-io">' + f(io) + '</div></li>';
    }
    return '<div class="lf-chain" id="fig-flow"><h3 class="subhead">ae(v) 구문 요소 하나를 읽을 때 — CABAC 파싱의 차례 (9.3.1 · 9.3.4)</h3>' +
      '<p class="sub-lead">' + f('9.3.1이 적은 순서다. 파라미터 집합·헤더의 u(n)·ue(v)·se(v) 구문 요소는 이 흐름을 타지 않고 read_bits( )와 9.2로 읽는다.') + '</p>' +
      '<ol class="lf-steps-flow">' +
      step('1', '초기화 (9.3.2)', 'CTU 구문을 시작할 때 — 슬라이스 첫 CTU, 타일 첫 CTU, WPP면 타일 안 CTU 행의 첫 CTU', '문맥 변수마다 initValue와 SliceQpY로 pStateIdx0·pStateIdx1(또는 WPP 동기화), StatCoeff, 엔진 레지스터 ivlCurrRange = 510 · ivlOffset = read_bits( 9 )') +
      step('2', '이진화 (9.3.3)', '구문 요소를 요청할 때', 'Table 127이 정한 이진화(FL·TR·TB·EGk·전용 과정)로 값과 bin 문자열의 대응을 정한다') +
      step('3', 'bin마다 ctxTable · ctxIdx · bypassFlag (9.3.4.2)', 'binIdx = 0, 1, 2, …', 'Table 132의 칸이 수(또는 유도 절)면 문맥 bin — ctxIdx = ctxInc + ctxIdxOffset, "bypass"면 bypass bin, "terminate"면 끝 bin') +
      step('4', 'DecodeBin (9.3.4.3)', 'bypassFlag와 ctxTable·ctxIdx로 갈래', 'DecodeDecision(문맥 — 구간 가르기, 상태 전이, 재정규화) · DecodeBypass · DecodeTerminate') +
      step('5', 'bin 문자열 비교 (9.3.4.1)', 'bin을 하나 읽을 때마다', '지금까지의 bin 문자열이 이진화의 어느 문자열과 같으면 그 값이 구문 요소 값, 아니면 다음 bin') +
      step('6', 'CTU 끝 (9.3.1 · 7.3.11.1)', 'CTU 구문이 끝날 때', 'WPP이고 타일 안 CTU 행의 첫 CTU면 문맥 변수를 저장(9.3.2.3). 슬라이스 끝이면 end_of_slice_one_bit, 타일·WPP 행 끝이면 end_of_tile/subset_one_bit와 byte_alignment( ) — 셋 다 terminate bin') +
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
    engines: { bin: binEngine, init: initEngine, engine: engEngine, coef: coefEngine, wpp: wppEngine },
    flowHTML: flowHTML,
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
        section('fig-bin', '이진화 계산기', f('값과 입력 파라미터를 넣으면 9.3.3의 과정대로 bin 문자열을 만들고 앞·뒤로 나눠 보입니다. ue(v)·se(v)는 9.2대로 비트열을 읽습니다.')) +
        section('fig-init', '문맥 변수 초기화와 확률 갱신', f('구문 요소·슬라이스 유형·SliceQpY를 고르면 initType(식 1528), 그 구문 요소의 문맥 변수마다 initValue에서 pStateIdx0·pStateIdx1까지(식 1524~1527)를 계산하고, bin을 넣으면 상태 전이(식 1594·1595)를 따라갑니다.')) +
        section('fig-engine', '산술 복호 엔진 스텝 실행기', f('비트열과 bin 요청 차례(문맥·bypass·terminate)를 넣으면 9.3.2.5의 초기화부터 걸음마다 ivlCurrRange·ivlOffset, ivlLpsRange(식 1592·1593), 재정규화로 읽은 비트, 문맥 상태를 보입니다.')) +
        section('fig-coef', '계수 구문 계산기 — ctxInc와 Rice 파라미터', f('변환 블록의 계수 레벨을 넣으면 `residual_coding( )`의 차례대로 마지막 위치, `sb_coded_flag`, 첫 패스의 sig·gt1·par·gt3와 그 ctxInc, remBinsPass1 예산, `abs_remainder`·`dec_abs_level`의 Rice 파라미터와 ZeroPos를 구합니다.')) +
        section('fig-wpp', '초기화 자리와 엔트리 포인트', f('그림의 CTU 격자·타일·래스터 슬라이스·WPP를 고르면 CTU마다 초기화·동기화·저장 여부, 끝 bit, 엔트리 포인트 수(식 141)를 보입니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return { bin: P(m[0], binEngine, kit), init: P(m[1], initEngine, kit), engine: P(m[2], engEngine, kit), coef: P(m[3], coefEngine, kit), wpp: P(m[4], wppEngine, kit) };
    }
  };
})();
