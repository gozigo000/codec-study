/* VVC 인트라 그림 엔진 — 방향 모드 탐색기(광각 재매핑·참조 위치·참조 필터·PDPC 가중치), MPM 목록, ISP 분할, CCLM 이웃 샘플 고르기.
   근거(JVET-AN2001-v2): 광각 8.4.5.2.7, 각도 표·참조 배열·보간 8.4.5.2.13(Table 23·24·25), refFilterFlag 8.4.5.2.6,
   참조 평활화 8.4.5.2.10, PDPC 8.4.5.2.15, MPM 8.4.2, ISP 7.4.12.5·8.4.5.1, CCLM 8.4.5.2.14.
   계산부(아래 calc)는 DOM을 쓰지 않아 node에서도 돈다. 그리기는 assets/intrafig.js가 맡는다.
   좌표는 규격의 p[ x ][ y ]처럼 변환 블록 왼쪽 위 샘플을 (0, 0)으로 두고, 참조 샘플은 음수 좌표다. */
(function () {
  'use strict';

  /* ---------- 규격 표 ---------- */

  // Table 24 — predModeIntra −14..−1, 2..80의 intraPredAngle
  var ANGLE_NEG = [512, 341, 256, 171, 128, 102, 86, 73, 64, 57, 51, 45, 39, 35];
  var ANGLE_POS = [32, 29, 26, 23, 20, 18, 16, 14, 12, 10, 8, 6, 4, 3, 2, 1, 0, -1, -2, -3, -4, -6, -8, -10, -12, -14, -16, -18, -20,
    -23, -26, -29, -32, -29, -26, -23, -20, -18, -16, -14, -12, -10, -8, -6, -4, -3, -2, -1, 0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18,
    20, 23, 26, 29, 32, 35, 39, 45, 51, 57, 64, 73, 86, 102, 128, 171, 256, 341, 512];
  function angleOf(m) {
    if (m >= -14 && m <= -1) { return ANGLE_NEG[m + 14]; }
    if (m >= 2 && m <= 80) { return ANGLE_POS[m - 2]; }
    return null;
  }

  // Table 25 — fC·fG[ phase ][ j ]
  var FC = [[0, 64, 0, 0], [-1, 63, 2, 0], [-2, 62, 4, 0], [-2, 60, 7, -1], [-2, 58, 10, -2], [-3, 57, 12, -2], [-4, 56, 14, -2], [-4, 55, 15, -2],
    [-4, 54, 16, -2], [-5, 53, 18, -2], [-6, 52, 20, -2], [-6, 49, 24, -3], [-6, 46, 28, -4], [-5, 44, 29, -4], [-4, 42, 30, -4], [-4, 39, 33, -4],
    [-4, 36, 36, -4], [-4, 33, 39, -4], [-4, 30, 42, -4], [-4, 29, 44, -5], [-4, 28, 46, -6], [-3, 24, 49, -6], [-2, 20, 52, -6], [-2, 18, 53, -5],
    [-2, 16, 54, -4], [-2, 15, 55, -4], [-2, 14, 56, -4], [-2, 12, 57, -3], [-2, 10, 58, -2], [-1, 7, 60, -2], [0, 4, 62, -2], [0, 2, 63, -1]];
  var FG = [[16, 32, 16, 0], [16, 32, 16, 0], [15, 31, 17, 1], [15, 31, 17, 1], [14, 30, 18, 2], [14, 30, 18, 2], [13, 29, 19, 3], [13, 29, 19, 3],
    [12, 28, 20, 4], [12, 28, 20, 4], [11, 27, 21, 5], [11, 27, 21, 5], [10, 26, 22, 6], [10, 26, 22, 6], [9, 25, 23, 7], [9, 25, 23, 7],
    [8, 24, 24, 8], [8, 24, 24, 8], [7, 23, 25, 9], [7, 23, 25, 9], [6, 22, 26, 10], [6, 22, 26, 10], [5, 21, 27, 11], [5, 21, 27, 11],
    [4, 20, 28, 12], [4, 20, 28, 12], [3, 19, 29, 13], [3, 19, 29, 13], [2, 18, 30, 14], [2, 18, 30, 14], [1, 17, 31, 15], [1, 17, 31, 15]];

  // Table 23 — intraHorVerDistThres[ nTbS ]
  var THRES = { 2: 24, 3: 14, 4: 2, 5: 0, 6: 0 };
  // 8.4.5.2.6 — refFilterFlag가 1인 predModeIntra
  var REF_FILTER_MODES = [0, -14, -12, -10, -6, 2, 34, 66, 72, 76, 78, 80];

  /* ---------- 산술 도우미 (규격 연산자 그대로) ---------- */

  function log2i(n) { var k = 0; while ((1 << (k + 1)) <= n) { k++; } return k; } // 2의 거듭제곱이면 Log2, 아니면 Floor(Log2)
  function shr(a, b) { return b >= 31 ? (a < 0 ? -1 : 0) : (a >> b); }               // 큰 시프트도 규격대로(JS는 32로 나눈 나머지만큼 민다)
  function round(x) { return (x < 0 ? -1 : 1) * Math.floor(Math.abs(x) + 0.5); }     // 수식 (10) Round( x )
  function invAngleOf(a) { return round(512 * 32 / a); }                             // 수식 (337)

  /* ---------- 8.4.5.2.7 광각 재매핑 ---------- */

  function waip(mode, nW, nH) {
    var whRatio = Math.abs(log2i(nW) - log2i(nH));
    var r = { input: mode, mode: mode, whRatio: whRatio, changed: false, rule: '' };
    if (nW === nH) { r.rule = '정사각 블록이라 바꾸지 않는다.'; return r; }
    if (nW > nH) {
      var lim = whRatio > 1 ? 8 + 2 * whRatio : 8;
      r.limit = lim;
      if (mode >= 2 && mode < lim) { r.mode = mode + 65; r.changed = true; r.rule = 'nW > nH이고 2 ≤ 모드 < ' + lim + '이라 모드 + 65.'; }
      else { r.rule = 'nW > nH이지만 모드가 2 ≤ 모드 < ' + lim + ' 밖이라 그대로.'; }
    } else {
      var lim2 = whRatio > 1 ? 60 - 2 * whRatio : 60;
      r.limit = lim2;
      if (mode <= 66 && mode > lim2) { r.mode = mode - 67; r.changed = true; r.rule = 'nH > nW이고 ' + lim2 + ' < 모드 ≤ 66이라 모드 − 67.'; }
      else { r.rule = 'nH > nW이지만 모드가 ' + lim2 + ' < 모드 ≤ 66 밖이라 그대로.'; }
    }
    return r;
  }

  /* ---------- 8.4.5.2.13 참조 배열·보간 ---------- */

  // 주 참조 배열 ref[ k ]가 가리키는 참조 샘플 p[ x ][ y ] — 수식 (338)~(341)·(348)~(351).
  function refPos(k, s) {
    var r = s.refIdx;
    if (s.vert) {
      if (k < 0) { return { x: -1 - r, y: -1 - r + Math.min(shr(k * s.inv + 256, 9), s.h), ext: true }; }
      if (k > s.refW + r) { return { x: -1 + s.refW, y: -1 - r, pad: true }; }
      return { x: -1 - r + k, y: -1 - r };
    }
    if (k < 0) { return { x: -1 - r + Math.min(shr(k * s.inv + 256, 9), s.w), y: -1 - r, ext: true }; }
    if (k > s.refH + r) { return { x: -1 - r, y: -1 + s.refH, pad: true }; }
    return { x: -1 - r, y: -1 - r + k };
  }

  function explore(p) {
    var w = p.w, h = p.h, r = p.cIdx === 0 ? p.refIdx : 0;
    var wa = waip(p.mode, w, h);
    var m = wa.mode, ang = angleOf(m);
    var s = { vert: m >= 34, w: w, h: h, refIdx: r, refW: 2 * w, refH: 2 * h, inv: ang !== 0 ? invAngleOf(ang) : null };
    var res = { waip: wa, mode: m, angle: ang, inv: s.inv, vert: s.vert, refIdx: r, refW: s.refW, refH: s.refH };
    // 참조 필터 — refFilterFlag(8.4.5.2.6), 참조 평활화 filterFlag(8.4.5.2.10), 보간 filterFlag(8.4.5.2.13)
    res.refFilterFlag = REF_FILTER_MODES.indexOf(m) >= 0 ? 1 : 0;
    res.smooth = (r === 0 && w * h > 32 && p.cIdx === 0 && res.refFilterFlag === 1) ? 1 : 0;
    var nTbS = (log2i(w) + log2i(h)) >> 1;
    res.nTbS = nTbS; res.thres = THRES[nTbS];
    res.minDist = Math.min(Math.abs(m - 50), Math.abs(m - 18));
    res.interpFlag = (res.refFilterFlag === 1 || r !== 0) ? 0 : (res.minDist > res.thres ? 1 : 0);
    // 고른 샘플의 참조 위치
    var pos = s.vert ? p.sy : p.sx, oth = s.vert ? p.sx : p.sy;
    var t = (pos + 1 + r) * ang;
    res.iIdx = (t >> 5) + r;
    res.iFact = t & 31;
    var taps = [];
    if (p.cIdx === 0) {
      var f = res.interpFlag ? FG[res.iFact] : FC[res.iFact];
      res.filter = res.interpFlag ? 'fG' : 'fC';
      for (var i = 0; i < 4; i++) {
        var k = oth + res.iIdx + i;
        var q = refPos(k, s);
        taps.push({ k: k, x: q.x, y: q.y, c: f[i], ext: !!q.ext, pad: !!q.pad, main: (i === 1 || i === 2) && f[i] !== 0 });
      }
    } else {
      res.filter = '2탭 선형';
      var k1 = oth + res.iIdx + 1, q1 = refPos(k1, s);
      if (res.iFact !== 0) {
        var q2 = refPos(k1 + 1, s);
        taps.push({ k: k1, x: q1.x, y: q1.y, c: 32 - res.iFact, ext: !!q1.ext, pad: !!q1.pad, main: true });
        taps.push({ k: k1 + 1, x: q2.x, y: q2.y, c: res.iFact, ext: !!q2.ext, pad: !!q2.pad, main: true });
      } else {
        taps.push({ k: k1, x: q1.x, y: q1.y, c: 32, ext: !!q1.ext, pad: !!q1.pad, main: true });
      }
    }
    res.taps = taps;
    res.pdpc = pdpc(m, w, h, p.sx, p.sy, r, s.inv);
    return res;
  }

  /* ---------- 8.4.5.2.15 PDPC (적용 조건은 8.4.5.2.6) ---------- */

  function pdpc(m, w, h, x, y, refIdx, inv) {
    var o = { applies: false, why: [] };
    if (!(w >= 4 && h >= 4)) { o.why.push('nTbW·nTbH가 4 미만'); }
    if (refIdx !== 0) { o.why.push('refIdx ≠ 0'); }
    var modeOk = m === 0 || m === 1 || m <= 18 || (m >= 50 && m < 81);
    if (!modeOk) { o.why.push('모드가 19..49 (PLANAR·DC·18 이하·50 이상이 아님)'); }
    if (o.why.length) { return o; }
    o.applies = true;
    var lw = log2i(w), lh = log2i(h);
    if (m > 50) { o.nScale = Math.min(2, lh - log2i(3 * inv - 2) + 8); o.nsRule = 'Min( 2, Log2( nTbH ) − Floor( Log2( 3 × invAngle − 2 ) ) + 8 )'; }
    else if (m < 18 && m !== 0 && m !== 1) { o.nScale = Math.min(2, lw - log2i(3 * inv - 2) + 8); o.nsRule = 'Min( 2, Log2( nTbW ) − Floor( Log2( 3 × invAngle − 2 ) ) + 8 )'; }
    else { o.nScale = (lw + lh - 2) >> 2; o.nsRule = '( Log2( nTbW ) + Log2( nTbH ) − 2 ) >> 2'; }
    var ns = o.nScale;
    o.wT = 0; o.wL = 0; o.refT = null; o.refL = null;
    if (m === 0 || m === 1) {
      o.wT = shr(32, shr(y << 1, ns)); o.wL = shr(32, shr(x << 1, ns));
      o.refT = 'p[ ' + x + ' ][ −1 ]'; o.refL = 'p[ −1 ][ ' + y + ' ]';
    } else if (m === 18 || m === 50) {
      if (m === 18) { o.wT = shr(32, shr(y << 1, ns)); o.refT = 'p[ ' + x + ' ][ −1 ] − p[ −1 ][ −1 ] + predSamples'; }
      else { o.wL = shr(32, shr(x << 1, ns)); o.refL = 'p[ −1 ][ ' + y + ' ] − p[ −1 ][ −1 ] + predSamples'; }
    } else if (m < 18 && ns >= 0) {
      var dX = x + shr((y + 1) * inv + 256, 9);
      o.wT = shr(32, shr(y << 1, ns));
      o.refT = y < (3 << ns) ? 'mainRef[ ' + dX + ' ] = p[ ' + dX + ' ][ −1 ]' : '0 (y ≥ 3 << nScale)';
      o.dX = dX;
    } else if (m > 50 && ns >= 0) {
      var dY = y + shr((x + 1) * inv + 256, 9);
      o.wL = shr(32, shr(x << 1, ns));
      o.refL = x < (3 << ns) ? 'sideRef[ ' + dY + ' ] = p[ −1 ][ ' + dY + ' ]' : '0 (x ≥ 3 << nScale)';
      o.dY = dY;
    } else {
      o.zero = true;
    }
    return o;
  }

  /* ---------- 8.4.2 MPM 목록과 모드 복원 ---------- */

  function mpm(A, B) {
    var L, eq;
    if (B === A && A > 1) {
      L = [A, 2 + ((A + 61) % 64), 2 + ((A - 1) % 64), 2 + ((A + 60) % 64), 2 + (A % 64)]; eq = '(210)~(214): A = B > DC';
    } else if (B !== A && (A > 1 || B > 1)) {
      var mn = Math.min(A, B), mx = Math.max(A, B);
      if (A > 1 && B > 1) {
        var d = mx - mn;
        if (d === 1) { L = [A, B, 2 + ((mn + 61) % 64), 2 + ((mx - 1) % 64), 2 + ((mn + 60) % 64)]; eq = '(217)·(218), (219)~(221): 둘 다 DC보다 크고 차 1'; }
        else if (d >= 62) { L = [A, B, 2 + ((mn - 1) % 64), 2 + ((mx + 61) % 64), 2 + (mn % 64)]; eq = '(217)·(218), (222)~(224): 둘 다 DC보다 크고 차 ≥ 62'; }
        else if (d === 2) { L = [A, B, 2 + ((mn - 1) % 64), 2 + ((mn + 61) % 64), 2 + ((mx - 1) % 64)]; eq = '(217)·(218), (225)~(227): 둘 다 DC보다 크고 차 2'; }
        else { L = [A, B, 2 + ((mn + 61) % 64), 2 + ((mn - 1) % 64), 2 + ((mx + 61) % 64)]; eq = '(217)·(218), (228)~(230): 둘 다 DC보다 크고 차 3..61'; }
      } else {
        L = [mx, 2 + ((mx + 61) % 64), 2 + ((mx - 1) % 64), 2 + ((mx + 60) % 64), 2 + (mx % 64)]; eq = '(231)~(235): 하나만 DC보다 큼 → maxAB 기준';
      }
    } else {
      L = [1, 50, 18, 46, 54]; eq = '(236)~(240): 둘 다 PLANAR·DC';
    }
    return { list: L, eq: eq };
  }

  // intra_luma_mpm_remainder → IntraPredModeY (8.4.2 4단계)
  function fromRemainder(list, rem) {
    var c = list.slice().sort(function (a, b) { return a - b; });
    var m = rem + 1;
    for (var i = 0; i < 5; i++) { if (m >= c[i]) { m++; } }
    return m;
  }

  /* ---------- 7.4.12.5 · 8.4.5.1 ISP ---------- */

  function isp(cbW, cbH, split, maxTb) {
    var o = { why: [] };
    if (!(cbW <= maxTb && cbH <= maxTb)) { o.why.push('cbWidth 또는 cbHeight가 MaxTbSizeY(' + maxTb + ')보다 큼'); }
    if (!(cbW * cbH > 16)) { o.why.push('cbWidth × cbHeight(' + cbW * cbH + ')가 MinTbSizeY × MinTbSizeY(16)보다 크지 않음'); }
    o.allowed = o.why.length === 0;
    if (!o.allowed) { return o; }
    o.num = ((cbW === 4 && cbH === 8) || (cbW === 8 && cbH === 4)) ? 2 : 4;
    var ver = split === 'VER';
    o.nW = ver ? cbW / o.num : cbW;
    o.nH = ver ? cbH : cbH / o.num;
    o.nPbW = Math.max(4, o.nW);
    o.pbFactor = o.nPbW / o.nW;
    o.parts = [];
    for (var i = 0; i < o.num; i++) {
      var xi = ver ? i : 0, yi = ver ? 0 : i;
      var pbIdx = xi % o.pbFactor;
      o.parts.push({ i: i, x: o.nW * xi, y: o.nH * yi, w: o.nW, h: o.nH, predict: pbIdx === 0, pbIdx: pbIdx });
    }
    return o;
  }

  /* ---------- 8.4.5.2.14 CCLM 이웃 샘플 고르기 ---------- */

  function cclm(mode, w, h, availT, availL, trAll, lbAll) {
    var numTopRight = mode === 'T' ? (trAll ? w : 0) : 0;     // x = nTbW..2·nTbW − 1을 차례로 보며 가용한 만큼
    var numLeftBelow = mode === 'L' ? (lbAll ? h : 0) : 0;
    var o = { numTopRight: numTopRight, numLeftBelow: numLeftBelow };
    if (mode === 'LT') { o.numSampT = availT ? w : 0; o.numSampL = availL ? h : 0; }
    else {
      o.numSampT = (availT && mode === 'T') ? w + Math.min(numTopRight, h) : 0;
      o.numSampL = (availL && mode === 'L') ? h + Math.min(numLeftBelow, w) : 0;
    }
    var numIs4 = (availT && availL && mode === 'LT') ? 0 : 1;
    o.numIs4 = numIs4;
    ['T', 'L'].forEach(function (N) {
      var num = o['numSamp' + N], av = N === 'T' ? availT : availL;
      var start = num >> (2 + numIs4), step = Math.max(1, num >> (1 + numIs4));
      o['start' + N] = start; o['step' + N] = step;
      if (av && (mode === 'LT' || mode === N)) {
        var cnt = Math.min(num, (1 + numIs4) << 1);
        o['cnt' + N] = cnt;
        o['pick' + N] = [];
        for (var q = 0; q < cnt; q++) { o['pick' + N].push(start + q * step); }
      } else { o['cnt' + N] = 0; o['pick' + N] = []; }
    });
    o.none = o.numSampT === 0 && o.numSampL === 0;
    return o;
  }

  var calc = { angleOf: angleOf, invAngleOf: invAngleOf, waip: waip, explore: explore, pdpc: pdpc, mpm: mpm, fromRemainder: fromRemainder,
    isp: isp, cclm: cclm, tables: { ANGLE_NEG: ANGLE_NEG, ANGLE_POS: ANGLE_POS, FC: FC, FG: FG, THRES: THRES, REF_FILTER_MODES: REF_FILTER_MODES } };

  if (typeof module !== 'undefined' && module.exports) { module.exports = calc; }
  if (typeof window === 'undefined') { return; }

  /* ================= 아래는 그리기 연결(브라우저) ================= */

  var SIZES = [4, 8, 16, 32, 64];
  function opts(list, fn) { return list.map(function (v) { return { value: v, label: fn ? fn(v) : String(v) }; }); }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  function pick1(v, list) { return list.indexOf(v) >= 0 ? v : list[0]; }
  function clampInt(v, a, b) { v = Number(v); return v < a ? a : (v > b ? b : v); }
  function modeName(m) {
    if (m === 0) { return 'INTRA_PLANAR'; }
    if (m === 1) { return 'INTRA_DC'; }
    if (m >= 2 && m <= 66) { return 'INTRA_ANGULAR' + m; }
    return '광각 ' + m;
  }
  function pp(x, y) { return 'p[ ' + String(x).replace('-', '−') + ' ][ ' + String(y).replace('-', '−') + ' ]'; }
  function neg(v) { return String(v).replace(/-/g, '−'); }

  var R = {
    waip: [['8.4.5.2.7', 'Wide angle intra prediction mode mapping process', 17404, 'whRatio'], ['8.4.5.2.7', 'Wide angle intra prediction mode mapping process', 17408, 'predModeIntra'], ['8.4.5.2.7', 'Wide angle intra prediction mode mapping process', 17416, 'predModeIntra']],
    angle: [['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 17673, 'intraPredAngle'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 17692, 'invAngle'], ['8.4.5.2.6', 'General intra sample prediction', 17314, 'refW']],
    filt: [['8.4.5.2.6', 'General intra sample prediction', 17332, 'refFilterFlag'], ['8.4.5.2.10', 'Reference sample filtering process', 17514, 'filterFlag'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 17638, 'filterFlag'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 17663, 'intraHorVerDistThres']],
    refV: [['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18089, 'refIdx'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18093, 'invAngle'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18108, 'iIdx'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18120, 'fT']],
    refH: [['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18139, 'refIdx'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18143, 'invAngle'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18158, 'iIdx'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18170, 'fT']],
    chroma: [['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 18127, 'iFact']],
    pdpc: [['8.4.5.2.6', 'General intra sample prediction', 17358, 'refIdx'], ['8.4.5.2.15', 'Position-dependent intra prediction sample filtering process', 18494, 'nScale'], ['8.4.5.2.15', 'Position-dependent intra prediction sample filtering process', 18565, 'refL']],
    mpm: [['8.4.2', 'Derivation process for luma intra prediction mode', 15739, 'xNbA'], ['8.4.2', 'Derivation process for luma intra prediction mode', 15747, 'candIntraPredModeX'], ['8.4.2', 'Derivation process for luma intra prediction mode', 15761, 'candModeList']],
    mpmDec: [['8.4.2', 'Derivation process for luma intra prediction mode', 15845, 'intra_luma_mpm_idx'], ['8.4.2', 'Derivation process for luma intra prediction mode', 15855, 'intra_luma_mpm_remainder'], ['8.4.2', 'Derivation process for luma intra prediction mode', 15733, 'intra_luma_not_planar_flag']],
    isp: [['7.3.11.5', 'Coding unit syntax', 7560, 'sps_isp_enabled_flag'], ['7.4.12.5', 'Coding unit semantics', 14228, 'NumIntraSubPartitions'], ['8.4.5.1', 'General decoding process for intra blocks', 16166, 'nPbW'], ['8.4.5.1', 'General decoding process for intra blocks', 16182, 'xPartPbIdx']],
    ispRef: [['8.4.5.2.6', 'General intra sample prediction', 17320, 'refW'], ['8.4.5.2.7', 'Wide angle intra prediction mode mapping process', 17400, 'nW'], ['8.4.5.2.10', 'Reference sample filtering process', 17524, 'IntraSubPartitionsSplitType'], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 17644, 'IntraSubPartitionsSplitType']],
    cclm: [['8.4.5.2.14', 'Specification of INTRA_LT_CCLM, INTRA_L_CCLM and INTRA_T_CCLM intra prediction mode', 18235, 'numSampT'], ['8.4.5.2.14', 'Specification of INTRA_LT_CCLM, INTRA_L_CCLM and INTRA_T_CCLM intra prediction mode', 18255, 'numIs4N'], ['8.4.5.2.14', 'Specification of INTRA_LT_CCLM, INTRA_L_CCLM and INTRA_T_CCLM intra prediction mode', 18263, 'cntN'], ['8.4.5.2.14', 'Specification of INTRA_LT_CCLM, INTRA_L_CCLM and INTRA_T_CCLM intra prediction mode', 18265, 'pickPosN']]
  };

  /* ---------- 방향 모드 탐색기 엔진 ---------- */

  var dirEngine = {
    defaults: function () { return { mode: 60, w: 16, h: 8, refIdx: 0, cIdx: 0, sx: 2, sy: 3 }; },
    normalize: function (p) {
      var q = { mode: clampInt(p.mode, 2, 66), w: pick1(Number(p.w), SIZES), h: pick1(Number(p.h), SIZES), cIdx: Number(p.cIdx) === 1 ? 1 : 0 };
      q.refIdx = q.cIdx === 1 ? 0 : clampInt(p.refIdx, 0, 2);
      q.sx = clampInt(p.sx, 0, q.w - 1); q.sy = clampInt(p.sy, 0, q.h - 1);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'mode', label: '신호된 모드 (`IntraPredModeY` 2..66)', value: p.mode, options: opts(range(2, 66), function (v) { return v + (v === 18 ? ' (수평)' : v === 50 ? ' (수직)' : v === 34 ? ' (대각)' : ''); }) },
        { key: 'cIdx', label: '성분', value: p.cIdx, options: [{ value: 0, label: '루마 (4탭)' }, { value: 1, label: '크로마 (2탭)' }] },
        { key: 'w', label: '`nTbW` (블록 폭)', value: p.w, options: opts(SIZES) },
        { key: 'h', label: '`nTbH` (블록 높이)', value: p.h, options: opts(SIZES) },
        { key: 'refIdx', label: '`refIdx` (MRL 참조 줄)', value: p.refIdx, options: p.cIdx === 1 ? [{ value: 0, label: '0 (크로마는 늘 0)' }] : opts([0, 1, 2], function (v) { return v + (v === 0 ? ' (바로 옆 줄)' : ' (' + (v + 1) + '번째 줄)'); }) },
        { key: 'sx', label: '샘플 x', value: p.sx, options: opts(range(0, p.w - 1)) },
        { key: 'sy', label: '샘플 y', value: p.sy, options: opts(range(0, p.h - 1)) }
      ];
    },
    pick: function (p, x, y) {
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) { return null; }
      var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); q.sx = x; q.sy = y; return q;
    },
    model: function (p) {
      var e = explore(p);
      var nl = p.cIdx === 0 ? 3 : 1;
      var lines = []; for (var k = 0; k < nl; k++) { lines.push({ k: k, used: k === e.refIdx }); }
      var side = e.angle === 0 ? (e.vert ? 'top' : 'left') : (e.angle < 0 ? 'both' : (e.vert ? 'top' : 'left'));
      var ang = e.angle;
      var dir = e.vert ? { dx: -ang, dy: 32 } : { dx: 32, dy: -ang };
      var main = e.taps.filter(function (t) { return t.main; })[0] || e.taps[0];
      var proj;
      var pos = e.vert ? p.sy : p.sx, oth = e.vert ? p.sx : p.sy;
      var tt = (pos + 1 + e.refIdx) * ang;
      if (!main.ext && !main.pad) {
        proj = e.vert ? { x: oth + tt / 32, y: -1 - e.refIdx } : { x: -1 - e.refIdx, y: oth + tt / 32 };
      } else { proj = { x: main.x, y: main.y }; }
      return { w: p.w, h: p.h, xMin: -nl, yMin: -nl, xMax: e.refW - 1, yMax: e.refH - 1, lines: lines,
        topTo: e.refW - 1, leftTo: e.refH - 1, side: side, dir: dir, pick: { x: p.sx, y: p.sy }, taps: e.taps, proj: proj };
    },
    info: function (p, kit) {
      var e = explore(p), kv = window.IntraFig.kvTable, chips = kit.chipsHTML;
      var h = '<h4>① 모드와 광각 재매핑</h4>' + kv([
        ['신호된 모드', p.mode + ' (' + modeName(p.mode) + ')'],
        ['whRatio', 'Abs( Log2( ' + p.w + ' ) − Log2( ' + p.h + ' ) ) = ' + e.waip.whRatio],
        ['광각 재매핑', e.waip.rule],
        ['`predModeIntra` (재매핑 뒤)', neg(e.mode) + (e.waip.changed ? ' — 광각 모드' : '')]
      ], kit) + '<div class="if-chips">' + chips(R.waip) + '</div>';
      var mainSide = e.vert ? '위쪽 줄 (predModeIntra ≥ 34)' : '왼쪽 열 (predModeIntra < 34)';
      var ext = e.angle < 0 ? (e.vert ? '각이 음수라 왼쪽 열을 invAngle로 투영해 ref[ −nTbH..−1 ]을 채운다 → 위·왼쪽 둘 다 쓴다.' : '각이 음수라 위쪽 줄을 invAngle로 투영해 ref[ −nTbW..−1 ]을 채운다 → 위·왼쪽 둘 다 쓴다.') :
        (e.angle === 0 ? '각이 0이라 한쪽 변만 그대로 복사한다.' : '각이 양수라 주 참조 변만 쓴다(먼 쪽은 refW·refH까지).');
      h += '<h4>② 각도와 참조 배열</h4>' + kv([
        ['`intraPredAngle`', neg(e.angle) + ' (1/32 샘플 단위 기울기)'],
        ['`invAngle`', e.angle === 0 ? '— (intraPredAngle이 0이면 정의하지 않음)' : 'Round( 512 × 32 / ' + neg(e.angle) + ' ) = ' + neg(e.inv)],
        ['주 참조 배열 ref[ ]', mainSide],
        ['쓰는 변', ext],
        ['refW · refH', e.refW + ' · ' + e.refH + ' (ISP가 아니면 2 × nTbW · 2 × nTbH)']
      ], kit) + '<div class="if-chips">' + chips(R.angle.concat(e.vert ? R.refV.slice(0, 2) : R.refH.slice(0, 2))) + '</div>';
      var smWhy = e.refIdx !== 0 ? 'refIdx ≠ 0' : (p.w * p.h <= 32 ? 'nTbW × nTbH ≤ 32' : (p.cIdx !== 0 ? '크로마' : (e.refFilterFlag ? '조건 모두 참' : 'refFilterFlag = 0')));
      h += '<h4>③ 참조 샘플 필터</h4>' + kv([
        ['`refFilterFlag`', e.refFilterFlag + (e.refFilterFlag ? ' (predModeIntra가 0, −14, −12, −10, −6, 2, 34, 66, 72, 76, 78, 80 중 하나)' : ' (목록에 없는 모드)')],
        ['참조 평활화 [1 2 1] (8.4.5.2.10)', (e.smooth ? '적용' : '적용 안 함') + ' — ' + smWhy],
        ['보간 필터 (루마)', p.cIdx !== 0 ? '크로마는 iFact로 2탭 선형 보간' :
          'filterFlag = ' + e.interpFlag + ' → ' + e.filter + (e.refFilterFlag || e.refIdx ? ' (refFilterFlag = 1 또는 refIdx ≠ 0이면 0)' :
            ' (minDistVerHor ' + e.minDist + (e.interpFlag ? ' > ' : ' ≤ ') + 'intraHorVerDistThres[ ' + e.nTbS + ' ] ' + e.thres + ')')]
      ], kit) + '<div class="if-chips">' + chips(R.filt) + '</div>';
      var posName = e.vert ? 'y' : 'x', posV = e.vert ? p.sy : p.sx;
      var tapTxt = e.taps.map(function (t) {
        return 'ref[ ' + neg(t.k) + ' ] = ' + pp(t.x, t.y) + ' × ' + neg(t.c) + (t.ext ? ' (투영 확장)' : '') + (t.pad ? ' (끝 샘플 반복)' : '');
      }).join(' · ');
      h += '<h4>④ 고른 샘플 (' + p.sx + ', ' + p.sy + ')의 참조 위치</h4>' + kv([
        ['`iIdx`', '( ( ( ' + posName + ' + 1 + refIdx ) × intraPredAngle ) >> 5 ) + refIdx = ( ( ' + (posV + 1 + e.refIdx) + ' × ' + neg(e.angle) + ' ) >> 5 ) + ' + e.refIdx + ' = ' + neg(e.iIdx)],
        ['`iFact` (분수부, 1/32)', '( ' + (posV + 1 + e.refIdx) + ' × ' + neg(e.angle) + ' ) & 31 = ' + e.iFact],
        ['계수 묶음', p.cIdx === 0 ? e.filter + '[ ' + e.iFact + ' ] (합 64, 결과는 + 32 >> 6)' : (e.iFact ? '( 32 − iFact, iFact ) (결과는 + 16 >> 5)' : 'iFact = 0 → 한 샘플 복사')],
        ['탭', tapTxt]
      ], kit) + '<div class="if-chips">' + chips((e.vert ? R.refV.slice(2) : R.refH.slice(2)).concat(p.cIdx ? R.chroma : [])) + '</div>';
      var pd = e.pdpc;
      var pdRows = [['적용', pd.applies ? '한다' : '안 한다 — ' + pd.why.join(', ')]];
      if (pd.applies) {
        pdRows.push(['`nScale`', pd.nsRule + ' = ' + neg(pd.nScale)]);
        if (pd.zero) { pdRows.push(['가중치', 'nScale < 0이라 refL·refT·wT·wL이 모두 0 — 예측값이 그대로 남는다.']); }
        else {
          pdRows.push(['wT[ y ] · wL[ x ]', pd.wT + ' · ' + pd.wL]);
          if (pd.refT) { pdRows.push(['refT', pd.refT]); }
          if (pd.refL) { pdRows.push(['refL', pd.refL]); }
          pdRows.push(['결과', 'Clip1( ( refL × wL + refT × wT + ( 64 − wL − wT ) × predSamples + 32 ) >> 6 )']);
        }
      }
      h += '<h4>⑤ PDPC (위치 의존 보정)</h4>' + kv(pdRows, kit) + '<div class="if-chips">' + chips(R.pdpc) + '</div>';
      if (e.refIdx > 0) { h += '<p class="if-note">' + kit.fmt('refIdx ≠ 0이면 `intra_luma_mpm_flag`·`intra_luma_not_planar_flag`를 읽지 않고 1로 추론하므로, 모드는 MPM 목록에서만(PLANAR 제외) 고른다. 이 탐색기는 모드를 자유롭게 고르게 둔다.') + '</p>'; }
      return h;
    },
    presets: [
      { label: '예시: 16×8, 모드 5 → 광각 70', params: { mode: 5, w: 16, h: 8, refIdx: 0, cIdx: 0, sx: 0, sy: 0 } },
      { label: '예시: 8×32, 모드 62 → 광각 −5', params: { mode: 62, w: 8, h: 32, refIdx: 0, cIdx: 0, sx: 3, sy: 1 } },
      { label: '예시: 모드 34, 위·왼쪽 둘 다', params: { mode: 30, w: 8, h: 8, refIdx: 0, cIdx: 0, sx: 0, sy: 5 } },
      { label: '예시: 모드 50, refIdx 2', params: { mode: 50, w: 8, h: 8, refIdx: 2, cIdx: 0, sx: 0, sy: 0 } }
    ]
  };

  /* ---------- MPM 계산기 ---------- */

  var modeOpts = range(0, 66).map(function (v) { return { value: v, label: v + ' ' + (v === 0 ? 'PLANAR' : v === 1 ? 'DC' : '') }; });
  var mpmEngine = {
    defaults: function () { return { a: 50, b: 18, kind: 'mpm', idx: 0, rem: 0 }; },
    normalize: function (p) { return { a: clampInt(p.a, 0, 66), b: clampInt(p.b, 0, 66), kind: p.kind === 'rem' ? 'rem' : (p.kind === 'planar' ? 'planar' : 'mpm'), idx: clampInt(p.idx, 0, 4), rem: clampInt(p.rem, 0, 60) }; },
    controls: function (p) {
      var c = [
        { key: 'a', label: '`candIntraPredModeA` (왼쪽 이웃)', value: p.a, options: modeOpts, note: '이웃이 없거나, 인트라가 아니거나, MIP 블록이면 PLANAR(0)로 둔다.' },
        { key: 'b', label: '`candIntraPredModeB` (위 이웃)', value: p.b, options: modeOpts, note: '위 조건에 더해, 위 이웃이 현재 CTU 위쪽(다른 CTU 행)에 있으면 PLANAR.' },
        { key: 'kind', label: '읽은 구문', value: p.kind, options: [{ value: 'planar', label: 'PLANAR (not_planar 0)' }, { value: 'mpm', label: '목록 (mpm_idx)' }, { value: 'rem', label: '나머지 (remainder)' }], note: 'PLANAR: mpm_flag 1·not_planar_flag 0. 목록: mpm_flag 1·not_planar_flag 1 + mpm_idx. 나머지: mpm_flag 0 + mpm_remainder.' }
      ];
      if (p.kind === 'mpm') { c.push({ key: 'idx', label: '`intra_luma_mpm_idx`', value: p.idx, options: opts([0, 1, 2, 3, 4]) }); }
      if (p.kind === 'rem') { c.push({ key: 'rem', label: '`intra_luma_mpm_remainder`', value: p.rem, options: opts(range(0, 60)) }); }
      return c;
    },
    render: function (p, kit) {
      var r = mpm(p.a, p.b), L = r.list;
      var mode = p.kind === 'planar' ? 0 : (p.kind === 'mpm' ? L[p.idx] : fromRemainder(L, p.rem));
      var h = '<h4>candModeList — ' + kit.esc(r.eq) + '</h4><ol class="if-list" aria-label="candModeList">' +
        L.map(function (v, i) { return '<li' + (p.kind === 'mpm' && i === p.idx ? ' class="on"' : '') + '><span class="if-i">[' + i + ']</span>' + v + '</li>'; }).join('') + '</ol>';
      h += window.IntraFig.kvTable([
        ['IntraPredModeY', mode + ' (' + modeName(mode) + ')'],
        ['어떻게', p.kind === 'planar' ? '`intra_luma_not_planar_flag`가 0이면 목록과 상관없이 INTRA_PLANAR.' :
          (p.kind === 'mpm' ? 'candModeList[ ' + p.idx + ' ].' : '목록을 오름차순으로 정렬한 뒤 remainder + 1에서 시작해, 정렬된 후보 이상일 때마다 1씩 더한다.')]
      ], kit);
      if (p.kind === 'rem') {
        var all = []; for (var q = 0; q <= 60; q++) { all.push(fromRemainder(L, q)); }
        h += '<h4>remainder 0..60이 가리키는 61개 모드</h4><ol class="if-list" aria-label="remainder가 가리키는 모드">' +
          all.map(function (v, i) { return '<li' + (i === p.rem ? ' class="on"' : '') + '><span class="if-i">' + i + '</span>' + v + '</li>'; }).join('') + '</ol>';
      }
      h += '<p class="if-note">' + kit.fmt('PLANAR는 `intra_luma_not_planar_flag`가 따로 맡고, 목록 5개 + 나머지 61개(TB, cMax 60) + PLANAR 1개 = 67개 모드다.') + '</p>';
      return h + '<div class="if-chips">' + kit.chipsHTML(R.mpm.concat(R.mpmDec)) + '</div>';
    },
    presets: [
      { label: 'A = B = 50', params: { a: 50, b: 50, kind: 'mpm', idx: 0, rem: 0 } },
      { label: 'A 2, B 66 (차 ≥ 62)', params: { a: 2, b: 66, kind: 'mpm', idx: 2, rem: 0 } },
      { label: '둘 다 PLANAR', params: { a: 0, b: 0, kind: 'mpm', idx: 0, rem: 0 } }
    ]
  };

  /* ---------- ISP 분할 ---------- */

  function partsSVG(o, cbW, cbH) {
    var S = 240 / Math.max(cbW, cbH);
    var W = cbW * S, H = cbH * S;
    var s = '<svg class="if-parts" width="' + (W + 4) + '" height="' + (H + 4) + '" viewBox="-2 -2 ' + (W + 4) + ' ' + (H + 4) + '" role="img" aria-label="서브파티션 ' + o.num + '개">';
    o.parts.forEach(function (q) {
      s += '<rect class="if-part' + (q.predict ? ' pred' : '') + '" x="' + q.x * S + '" y="' + q.y * S + '" width="' + q.w * S + '" height="' + q.h * S + '"/>';
      if (q.w * S >= 14 && q.h * S >= 14) {
        s += '<text class="if-plab" x="' + (q.x + q.w / 2) * S + '" y="' + ((q.y + q.h / 2) * S + 5) + '" text-anchor="middle" font-size="14">' + q.i + '</text>';
      }
    });
    return s + '</svg>';
  }

  var ispEngine = {
    defaults: function () { return { w: 16, h: 16, split: 'VER', maxTb: 64 }; },
    normalize: function (p) { return { w: pick1(Number(p.w), SIZES), h: pick1(Number(p.h), SIZES), split: p.split === 'HOR' ? 'HOR' : 'VER', maxTb: Number(p.maxTb) === 32 ? 32 : 64 }; },
    controls: function (p) {
      return [
        { key: 'w', label: '`cbWidth`', value: p.w, options: opts(SIZES) },
        { key: 'h', label: '`cbHeight`', value: p.h, options: opts(SIZES) },
        { key: 'split', label: '`intra_subpartitions_split_flag`', value: p.split, options: [{ value: 'HOR', label: '0 (수평)' }, { value: 'VER', label: '1 (수직)' }], note: '0 → ISP_HOR_SPLIT(가로줄로 나눔), 1 → ISP_VER_SPLIT(세로줄로 나눔).' },
        { key: 'maxTb', label: '`MaxTbSizeY`', value: p.maxTb, options: [{ value: 64, label: '64' }, { value: 32, label: '32' }], note: '`sps_max_luma_transform_size_64_flag`가 1이면 64, 0이면 32.' }
      ];
    },
    render: function (p, kit) {
      var o = isp(p.w, p.h, p.split, p.maxTb), kv = window.IntraFig.kvTable;
      if (!o.allowed) {
        return '<p class="if-note">' + kit.fmt('이 크기에서는 `intra_subpartitions_mode_flag`를 읽지 않는다(0으로 추론): ' + o.why.join('; ') +
          '. 그 밖에 `intra_luma_ref_idx`가 0이어야 하고 `sps_isp_enabled_flag`가 1, `cu_act_enabled_flag`가 0이어야 한다.') + '</p><div class="if-chips">' + kit.chipsHTML(R.isp.slice(0, 2)) + '</div>';
      }
      var h = partsSVG(o, p.w, p.h) + kv([
        ['`NumIntraSubPartitions`', o.num + ((p.w === 4 && p.h === 8) || (p.w === 8 && p.h === 4) ? ' (4×8·8×4는 2)' : ' (4×8·8×4가 아니면 4)')],
        ['서브파티션 크기 nW × nH', o.nW + ' × ' + o.nH],
        ['예측 단위 nPbW × nH', o.nPbW + ' × ' + o.nH + ' — nPbW = Max( 4, nW ), pbFactor = ' + o.pbFactor],
        ['예측 호출', o.pbFactor > 1 ? 'xPartPbIdx = xPartIdx % pbFactor가 0인 서브파티션(색칠)만 ' + o.nPbW + '폭 예측을 만들고, 다음 ' + (o.pbFactor - 1) + '개는 그 예측의 다음 열을 잘라 쓴다.' : '서브파티션마다 예측을 만든다(색칠 전부).'],
        ['복원 순서', '0번부터 차례로 예측·잔차·복원하며, 앞 서브파티션의 복원 샘플이 다음 서브파티션의 참조가 된다.']
      ], kit);
      h += '<p class="if-note">ISP 블록의 참조 폭·높이는 refW = nCbW + nTbW, refH = nCbH + nTbH이고, 광각 재매핑은 서브파티션이 아니라 CU 크기(nCbW·nCbH)로 판정한다. 참조 평활화와 보간 필터 선택(fG)은 ISP에서 꺼진다.</p>';
      return h + '<div class="if-chips">' + kit.chipsHTML(R.isp.concat(R.ispRef)) + '</div>';
    },
    presets: [
      { label: '4×8 수평', params: { w: 4, h: 8, split: 'HOR', maxTb: 64 } },
      { label: '4×16 수직 (nW 1)', params: { w: 4, h: 16, split: 'VER', maxTb: 64 } },
      { label: '4×4 (불가)', params: { w: 4, h: 4, split: 'HOR', maxTb: 64 } }
    ]
  };

  /* ---------- CCLM 이웃 샘플 고르기 ---------- */

  var CS = [2, 4, 8, 16, 32];
  var cclmEngine = {
    defaults: function () { return { mode: 'LT', w: 8, h: 8, t: 1, l: 1, ext: 1 }; },
    normalize: function (p) { return { mode: ['LT', 'L', 'T'].indexOf(p.mode) >= 0 ? p.mode : 'LT', w: pick1(Number(p.w), CS), h: pick1(Number(p.h), CS), t: Number(p.t) ? 1 : 0, l: Number(p.l) ? 1 : 0, ext: Number(p.ext) ? 1 : 0 }; },
    controls: function (p) {
      return [
        { key: 'mode', label: '모드', value: p.mode, options: [{ value: 'LT', label: 'INTRA_LT_CCLM (81)' }, { value: 'L', label: 'INTRA_L_CCLM (82)' }, { value: 'T', label: 'INTRA_T_CCLM (83)' }] },
        { key: 'w', label: '`nTbW` (크로마 샘플)', value: p.w, options: opts(CS) },
        { key: 'h', label: '`nTbH` (크로마 샘플)', value: p.h, options: opts(CS) },
        { key: 't', label: '`availT` (위 이웃)', value: p.t, options: [{ value: 1, label: 'TRUE' }, { value: 0, label: 'FALSE' }] },
        { key: 'l', label: '`availL` (왼쪽 이웃)', value: p.l, options: [{ value: 1, label: 'TRUE' }, { value: 0, label: 'FALSE' }] },
        { key: 'ext', label: '오른쪽 위·왼쪽 아래 이웃', value: p.ext, options: [{ value: 1, label: '모두 가용' }, { value: 0, label: '모두 불가' }], note: 'INTRA_T_CCLM은 오른쪽 위(numTopRight), INTRA_L_CCLM은 왼쪽 아래(numLeftBelow)를 센다.' }
      ];
    },
    render: function (p, kit) {
      var o = cclm(p.mode, p.w, p.h, p.t, p.l, p.ext, p.ext), kv = window.IntraFig.kvTable;
      if (o.none) {
        return kv([['numSampT · numSampL', '0 · 0'], ['예측', '두 값이 모두 0이면 모든 샘플이 1 << ( BitDepth − 1 ).']], kit) + '<div class="if-chips">' + kit.chipsHTML(R.cclm.slice(0, 1)) + '</div>';
      }
      var h = kv([
        ['numSampT · numSampL', o.numSampT + ' · ' + o.numSampL + (p.mode === 'T' ? ' (numTopRight ' + o.numTopRight + ')' : p.mode === 'L' ? ' (numLeftBelow ' + o.numLeftBelow + ')' : '')],
        ['numIs4N', o.numIs4 + (o.numIs4 ? ' (LT에서 위·왼쪽이 다 가용한 경우가 아님)' : ' (LT, 위·왼쪽 모두 가용)')],
        ['위: startPosT · pickStepT · cntT', o.startT + ' · ' + o.stepT + ' · ' + o.cntT],
        ['왼쪽: startPosL · pickStepL · cntL', o.startL + ' · ' + o.stepL + ' · ' + o.cntL],
        ['고른 위 이웃 p[ x ][ −1 ]', o.pickT.length ? 'x = ' + o.pickT.join(', ') : '—'],
        ['고른 왼쪽 이웃 p[ −1 ][ y ]', o.pickL.length ? 'y = ' + o.pickL.join(', ') : '—']
      ], kit);
      h += '<p class="if-note">고른 ' + (o.cntT + o.cntL) + '개 크로마 샘플과 같은 자리의 다운샘플 루마(pSelDsY)로 a·b를 구한다' +
        (o.cntT + o.cntL === 2 ? ' — 2개뿐이면 복제해 4개로 채운다' : '') +
        '. 루마 값으로 작은 둘·큰 둘을 가려 평균한 두 점 (minY, minC)·(maxY, maxC)의 차 diff = maxY − minY, diffC = maxC − minC로 a·k를 구하되 나눗셈 대신 divSigTable을 쓰고, b = minC − ( ( a × minY ) >> k ), predSamples = Clip1( ( ( pDsY × a ) >> k ) + b ).</p>';
      return h + '<div class="if-chips">' + kit.chipsHTML(R.cclm) + '</div>';
    },
    presets: [
      { label: 'LT 8×8', params: { mode: 'LT', w: 8, h: 8, t: 1, l: 1, ext: 1 } },
      { label: 'T 8×4', params: { mode: 'T', w: 8, h: 4, t: 1, l: 1, ext: 1 } },
      { label: 'LT, 위만 가용, 폭 2', params: { mode: 'LT', w: 2, h: 8, t: 1, l: 0, ext: 1 } }
    ]
  };

  /* ---------- 마운트 ---------- */

  function section(id, title, lead) {
    return '<section class="if-sec" id="' + id + '" aria-labelledby="' + id + '-h"><h3 id="' + id + '-h">' + title + '</h3>' +
      (lead ? '<p class="sub-lead">' + lead + '</p>' : '') + '<div class="if-mount"></div></section>';
  }

  window.CARD_FIG = {
    calc: calc,
    mount: function (host, kit) {
      host.innerHTML =
        section('fig-dir', '방향 모드 탐색기 — 광각·참조 위치·필터·PDPC', kit.fmt('모드·블록 크기·참조 줄(`refIdx`)을 고르고 블록 안 샘플을 누르세요. 그 샘플을 만드는 참조 샘플(탭)의 위치와 계수, 광각 재매핑, 참조 필터, PDPC 가중치를 8.4.5.2.6~8.4.5.2.15의 식 그대로 계산합니다. ISP가 아닌 블록(ISP_NO_SPLIT)이고 BDPCM이 아니라고 둡니다.')) +
        section('fig-mpm', 'MPM 목록 계산기', kit.fmt('왼쪽(A)·위(B) 이웃의 모드로 `candModeList`를 만들고, 읽은 구문으로 `IntraPredModeY`를 복원합니다(8.4.2).')) +
        section('fig-isp', 'ISP 서브파티션 모양', kit.fmt('CU 크기와 분할 방향으로 서브파티션 수·크기·예측 단위를 계산합니다(7.4.12.5, 8.4.5.1).')) +
        section('fig-cclm', 'CCLM 이웃 샘플 고르기', kit.fmt('CCLM 세 모드가 모델을 구할 때 고르는 이웃 크로마 샘플 위치를 계산합니다(8.4.5.2.14). 위치는 크로마 샘플 단위입니다.'));
      var mounts = host.querySelectorAll('.if-mount');
      var F = window.IntraFig;
      return {
        dir: F.dir(mounts[0], dirEngine, kit),
        mpm: F.panel(mounts[1], mpmEngine, kit),
        isp: F.panel(mounts[2], ispEngine, kit),
        cclm: F.panel(mounts[3], cclmEngine, kit)
      };
    }
  };
})();
