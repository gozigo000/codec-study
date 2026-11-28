/* VVC 역양자화 그림 엔진 — QP 유도(8.7.1), 스케일링(8.7.3), 종속 양자화 상태 기계(7.3.11.11·7.4.12.11),
   sign data hiding(7.3.11.11), scaling list(7.3.2.20·7.4.3.20·Table 38), levelScale 배율 곡선.
   근거(JVET-AN2001-v2): levelScale·Table 38은 8.7.3, QStateTransTable은 식 198, ChromaQpTable은 식 57 둘레, 대각 스캔은 6.5.2.
   행렬 초기값 { { … } { … } }는 5.10의 약속대로 읽는다 — 안쪽 괄호 하나가 둘째 첨자 하나이고, 괄호 안 순서가 첫째 첨자다.
   계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다. 그리기는 assets/interfig.js가 맡는다. */
(function () {
  'use strict';

  /* ---------- 산술 (5.2·5.8) ---------- */

  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function shr(v, n) { return Math.floor(v / Math.pow(2, n)); }        // ">>" 산술 시프트
  function shl(v, n) { return v * Math.pow(2, n); }                    // "<<"
  function tdiv(a, b) { var q = a / b; return q < 0 ? Math.ceil(q) : Math.floor(q); }   // "/" 0 쪽 버림
  function log2(n) { var k = 0; while ((1 << (k + 1)) <= n) { k++; } return k; }

  /* ---------- 규격 표 ---------- */

  // levelScale[ rectNonTsFlag ][ k ] — 8.7.3의 { { 40, 57 }, … , { 72, 102 } }를 5.10 순서로 읽은 값.
  var LEVEL_SCALE = [[40, 45, 51, 57, 64, 72], [57, 64, 72, 80, 90, 102]];
  // QStateTransTable[ QState ][ k ] — 식 198의 { { 0, 2, 1, 3 }, { 2, 0, 3, 1 } }를 5.10 순서로 읽은 값.
  var QSTATE_TRANS = [[0, 2], [2, 0], [1, 3], [3, 1]];
  // Table 38 — id[ predMode ][ cIdx ][ Max( nTbW, nTbH ) ].
  var TABLE38 = {
    intra: [{ 4: 2, 8: 8, 16: 14, 32: 20, 64: 26 }, { 4: 3, 8: 9, 16: 15, 32: 21, 64: 21 }, { 4: 4, 8: 10, 16: 16, 32: 22, 64: 22 }],
    inter: [{ 4: 5, 8: 11, 16: 17, 32: 23, 64: 27 }, { 2: 0, 4: 6, 8: 12, 16: 18, 32: 24, 64: 24 }, { 2: 1, 4: 7, 8: 13, 16: 19, 32: 25, 64: 25 }]
  };

  /* ---------- 대각 스캔 (6.5.2) ---------- */

  function diagScan(w, h) {
    var out = [], x = 0, y = 0, stop = false;
    while (!stop) {
      while (y >= 0) {
        if (x < w && y < h) { out.push([x, y]); }
        y--; x++;
      }
      y = x; x = 0;
      if (out.length >= w * h) { stop = true; }
    }
    return out;
  }

  /* ---------- 1. QP 유도 (8.7.1, 7.4.3.4 식 57) ---------- */

  // ChromaQpTable[ i ] — pts: [{ dIn: sps_delta_qp_in_val_minus1, diff: sps_delta_qp_diff_val }].
  function chromaTable(bd, start26, pts) {
    var off = 6 * (bd - 8), qin = [start26 + 26], qout = [start26 + 26], T = {}, k, j, m, ok = true;
    pts.forEach(function (p, i) { qin[i + 1] = qin[i] + p.dIn + 1; qout[i + 1] = qout[i] + (p.dIn ^ p.diff); });
    qin.forEach(function (v, i) { if (v < -off || v > 63 || qout[i] < -off || qout[i] > 63) { ok = false; } });
    if (!ok) { return { ok: false, qin: qin, qout: qout, off: off }; }
    T[qin[0]] = qout[0];
    for (k = qin[0] - 1; k >= -off; k--) { T[k] = clip3(-off, 63, T[k + 1] - 1); }
    for (j = 0; j < pts.length; j++) {
      var sh = (pts[j].dIn + 1) >> 1;
      for (k = qin[j] + 1, m = 1; k <= qin[j + 1]; k++, m++) {
        T[k] = T[qin[j]] + tdiv((qout[j + 1] - qout[j]) * m + sh, pts[j].dIn + 1);
      }
    }
    for (k = qin[pts.length] + 1; k <= 63; k++) { T[k] = clip3(-off, 63, T[k - 1] + 1); }
    return { ok: true, qin: qin, qout: qout, off: off, T: T };
  }

  // p: bd, pos('slice'|'inner'|'ctbrow'), sliceQp, prev, aOk, qpA, bOk, qpB, above, delta, table{start26, pts},
  //    cb/cr/jc: [pps, sh, cu], target('Y'|'Cb'|'Cr'|'CbCr'), ts, act, tsMin
  function deriveQp(p) {
    var off = 6 * (p.bd - 8), r = { off: off };
    if (p.pos === 'ctbrow') {
      r.qpA = null; r.qpB = null; r.pred = p.above; r.how = 'ctbrow';
    } else {
      r.prev = p.pos === 'slice' ? p.sliceQp : p.prev;
      r.qpA = (p.pos !== 'slice' && p.aOk) ? p.qpA : r.prev;
      r.qpB = (p.pos !== 'slice' && p.bOk) ? p.qpB : r.prev;
      r.pred = (r.qpA + r.qpB + 1) >> 1;                                    // 식 1120
      r.how = 'avg';
    }
    r.qpY = ((r.pred + p.delta + 64 + 2 * off) % (64 + off)) - off;          // 식 1121
    r.qpYp = r.qpY + off;                                                    // 식 1122
    var ct = chromaTable(p.bd, p.table.start26, p.table.pts);
    r.table = ct;
    if (ct.ok) {
      r.qpC = clip3(-off, 63, r.qpY);                                         // 식 1123
      r.qpCb = ct.T[r.qpC]; r.qpCr = ct.T[r.qpC]; r.qpCbCr = ct.T[r.qpC];      // 식 1124~1126 (표 하나를 셋에 씀)
      r.qpCbp = clip3(-off, 63, r.qpCb + p.cb[0] + p.cb[1] + p.cb[2]) + off;    // 식 1127
      r.qpCrp = clip3(-off, 63, r.qpCr + p.cr[0] + p.cr[1] + p.cr[2]) + off;    // 식 1128
      r.qpCbCrp = clip3(-off, 63, r.qpCbCr + p.jc[0] + p.jc[1] + p.jc[2]) + off; // 식 1129
    }
    // 8.7.3 — 성분별 qP와 QpActOffset, 변환 생략이면 하한 QpPrimeTsMin.
    var base = { Y: r.qpYp, Cb: r.qpCbp, Cr: r.qpCrp, CbCr: r.qpCbCrp }[p.target];
    r.actOff = p.act ? ({ Y: -5, Cb: 1, Cr: 3, CbCr: 1 }[p.target]) : 0;      // 식 1135·1137·1139·1141
    r.tsMinQp = 4 + 6 * p.tsMin;                                              // 식 61
    r.qpIn = base;
    r.lo = p.ts ? r.tsMinQp : 0;
    r.qP = base === undefined ? undefined : clip3(r.lo, 63 + off, base + r.actOff);   // 식 1142·1145
    return r;
  }

  /* ---------- 2. 스케일링 (8.7.3) ---------- */

  // p: level(dz), qP(8.7.1의 값), act(QpActOffset), w, h, bd, ext, ts, dq, m, tsMin
  function scale(p) {
    var off = 6 * (p.bd - 8), r = {};
    r.lo = p.ts ? 4 + 6 * p.tsMin : 0;
    r.qP = clip3(r.lo, 63 + off, p.qP + p.act);                               // 식 1142·1145
    var lw = log2(p.w), lh = log2(p.h);
    r.L2 = p.ext ? Math.max(15, Math.min(20, p.bd + 6)) : 15;                 // 식 106
    r.cmin = -Math.pow(2, r.L2); r.cmax = Math.pow(2, r.L2) - 1;               // 식 196·197
    r.rect = p.ts ? 0 : ((((lw + lh) & 1) === 1) ? 1 : 0);                     // 식 1143·1146
    r.bdShift = p.ts ? 10 : p.bd + r.rect + ((lw + lh) >> 1) + 10 - r.L2 + (p.dq ? 1 : 0);   // 식 1144·1147
    r.bdOffset = shr(shl(1, r.bdShift), 1);                                  // 식 1148
    r.m = p.ts ? 16 : p.m;
    r.useDq = !!(p.dq && !p.ts);
    r.qq = r.useDq ? r.qP + 1 : r.qP;
    r.lsIdx = r.qq % 6; r.lsShift = Math.floor(r.qq / 6);
    r.levelScale = LEVEL_SCALE[r.rect][r.lsIdx];
    r.ls = shl(r.m * r.levelScale, r.lsShift);                                // 식 1152·1153
    r.prod = p.level * r.ls;
    r.dnc = shr(r.prod + r.bdOffset, r.bdShift);                             // 식 1156
    r.d = clip3(r.cmin, r.cmax, r.dnc);                                       // 식 1157
    return r;
  }

  /* ---------- 3. 종속 양자화 (7.3.11.11 재구성 고리) ---------- */

  // levels: 처리 순서(스캔 위치 큰 쪽 → 0)의 부호 있는 레벨. 0도 상태를 옮긴다.
  function dqRun(levels, start) {
    var s = start, steps = [];
    levels.forEach(function (v) {
      var a = Math.abs(v), sign = v < 0 ? -1 : 1;
      var tcl = a > 0 ? (2 * a - (s > 1 ? 1 : 0)) * sign : 0;
      var next = QSTATE_TRANS[s][a & 1];
      steps.push({ state: s, abs: a, sign: sign, parity: a & 1, tcl: tcl, next: next });
      s = next;
    });
    return { steps: steps, end: s };
  }

  /* ---------- 4. sign data hiding (7.3.11.11) ---------- */

  // vals: 스캔 위치 n = 0..15의 레벨(부호는 부호화된 coeff_sign_flag 몫). flag = sh_sign_data_hiding_used_flag.
  function sdh(vals, flag) {
    var first = 16, last = -1, n;
    for (n = 0; n < vals.length; n++) { if (vals[n] !== 0) { if (last === -1 || n > last) { last = n; } if (n < first) { first = n; } } }
    var hidden = !!(flag && (last - first > 3));
    var sum = 0, out = [], read = [];
    for (n = vals.length - 1; n >= 0; n--) {
      var a = Math.abs(vals[n]);
      var signRead = a > 0 && (!hidden || n !== first);
      var csf = signRead ? (vals[n] < 0 ? 1 : 0) : 0;
      read[n] = signRead;
      var t = a * (1 - 2 * csf);
      if (a > 0 && hidden) {
        sum += a;
        if (n === first && sum % 2 === 1) { t = -t; }
      }
      out[n] = t;
    }
    return { first: first, last: last, hidden: hidden, sum: sum, out: out, read: read };
  }

  /* ---------- 5. scaling list (7.3.2.20·7.4.3.20·8.7.3) ---------- */

  function matrixSizeOf(id) { return id < 2 ? 2 : (id < 8 ? 4 : 8); }   // 식 103
  function maxIdDelta(id) { return id < 2 ? id : (id < 8 ? id - 2 : id - 8); }   // 식 101

  // 명시 부호화 한 벌 — 구문 고리 그대로: DC 계수가 nextCoef를 먼저 옮기고, 그 뒤 i마다 델타를 더한다.
  // deltas(i) → scaling_list_delta_coef[ id ][ i ].
  function scalingList(id, dc, deltas) {
    var ms = matrixSizeOf(id), d8 = diagScan(8, 8), next = 0, sl = [];
    if (id > 13) { next += dc; }
    for (var i = 0; i < ms * ms; i++) {
      var x = d8[i][0], y = d8[i][1];
      if (!(id > 25 && x >= 4 && y >= 4)) { next += deltas(i); }
      sl[i] = next;
    }
    return sl;
  }

  // o: { id, copy, pred, delta(pred_id_delta), dc, d0, inc, ref: { dc, d0, inc } }
  function scalingMatrix(o) {
    var id = o.id, ms = matrixSizeOf(id), r = { id: id, ms: ms };
    var sc = diagScan(ms, ms);
    var pred = [], dcPred, x, y;
    function fill(v) { var a = []; for (x = 0; x < ms; x++) { a.push(new Array(ms).fill(v)); } return a; }
    if (!o.copy && !o.pred) { pred = fill(8); dcPred = 8; r.predFrom = '8'; }
    else if (o.delta === 0) { pred = fill(16); dcPred = 16; r.predFrom = '16'; }
    else {
      var refId = id - o.delta;
      var ref = scalingMatrix({ id: refId, copy: 0, pred: 0, delta: 0, dc: o.ref.dc, d0: o.ref.d0, inc: o.ref.inc });
      pred = ref.rec; dcPred = refId > 13 ? ref.dcRec : pred[0][0];
      r.refId = refId; r.ref = ref; r.predFrom = 'ref';
    }
    r.dcPred = dcPred;
    var sl = o.copy ? new Array(ms * ms).fill(0) : scalingList(id, o.dc, function (i) { return i === 0 ? o.d0 : o.inc; });
    var dc = o.copy ? 0 : o.dc;
    r.sl = sl;
    r.rec = fill(0);
    for (var k = 0; k < ms * ms; k++) { x = sc[k][0]; y = sc[k][1]; r.rec[x][y] = (pred[x][y] + sl[k]) & 255; }   // 식 105
    if (id > 13) { r.dcRec = (dcPred + dc) & 255; }                                                              // 식 104
    r.bad = [];
    for (x = 0; x < ms; x++) { for (y = 0; y < ms; y++) { if (r.rec[x][y] === 0) { r.bad.push('ScalingMatrixRec[ ' + x + ' ][ ' + y + ' ] = 0'); } } }
    if (id > 13 && r.dcRec === 0) { r.bad.push('ScalingMatrixDcRec = 0'); }
    return r;
  }

  function scalingId(predMode, cIdx, w, h) { var t = TABLE38[predMode][cIdx]; var v = t[Math.max(w, h)]; return v === undefined ? null : v; }

  // m[ x ][ y ] (식 1149~1151) — rec·dcRec는 scalingMatrix 결과.
  function mGrid(id, rec, dcRec, w, h) {
    var l = id < 2 ? 1 : (id < 8 ? 2 : 3), lw = log2(w), lh = log2(h), g = [];
    for (var x = 0; x < w; x++) {
      g.push([]);
      for (var y = 0; y < h; y++) {
        var i = shr(shl(x, l), lw), j = shr(shl(y, l), lh);
        g[x].push((id > 13 && x === 0 && y === 0) ? dcRec : rec[i][j]);
      }
    }
    return { grid: g, log2MatrixSize: l };
  }

  /* ---------- 6. 배율 곡선 ---------- */

  function lsOf(qP, rect) { return shl(LEVEL_SCALE[rect][qP % 6], Math.floor(qP / 6)); }

  var calc = { clip3: clip3, shr: shr, tdiv: tdiv, diagScan: diagScan, chromaTable: chromaTable, deriveQp: deriveQp, scale: scale, dqRun: dqRun, sdh: sdh,
    scalingList: scalingList, scalingMatrix: scalingMatrix, scalingId: scalingId, mGrid: mGrid, matrixSizeOf: matrixSizeOf, maxIdDelta: maxIdDelta, lsOf: lsOf,
    LEVEL_SCALE: LEVEL_SCALE, QSTATE_TRANS: QSTATE_TRANS, TABLE38: TABLE38 };

  /* ---------- 근거 칩 ---------- */

  var SPSS = 'Sequence parameter set RBSP semantics', PPSS = 'Picture parameter set RBSP semantics', PHS = 'Picture header structure semantics', SHS = 'Slice header semantics';
  var QPD = 'Derivation process for quantization parameters', SC = 'Scaling process for transform coefficients', RC = 'Residual coding syntax', RCS = 'Residual coding semantics';
  var SLS = 'Scaling list data semantics', SL = 'Scaling list data syntax', TUS = 'Transform unit semantics', VARS = 'Variables, syntax elements and tables';
  var R = {
    qp: [['8.7.1', QPD, 25685, 'SliceQp'], ['8.7.1', QPD, 25723, 'Qp'], ['8.7.1', QPD, 25731, '1120'], ['8.7.1', QPD, 25735, 'QpBdOffset'], ['8.7.1', QPD, 25739, '1122'],
      ['7.4.12.10', TUS, 14907, 'CuQpDeltaVal'], ['7.4.3.4', SPSS, 11286, 'QpBdOffset']],
    chroma: [['7.4.3.4', SPSS, 11438, 'qpInVal'], ['7.4.3.4', SPSS, 11443, 'sps_delta_qp_diff_val'], ['7.4.3.4', SPSS, 11447, 'ChromaQpTable'], ['7.4.3.4', SPSS, 11452, 'sps_delta_qp_in_val_minus1'],
      ['7.4.3.4', SPSS, 11455, 'ChromaQpTable'], ['8.7.1', QPD, 25747, '1123'], ['8.7.1', QPD, 25757, 'pps_cb_qp_offset'], ['8.7.1', QPD, 25763, 'pps_joint_cbcr_qp_offset_value']],
    qp873: [['8.7.3', SC, 25844, 'QpActOffset'], ['8.7.3', SC, 25848, '1136'], ['8.7.3', SC, 25862, 'QpActOffset'], ['8.7.3', SC, 25868, '1142'], ['8.7.3', SC, 25877, 'QpPrimeTsMin'],
      ['7.4.3.4', SPSS, 11573, 'QpPrimeTsMin']],
    scale: [['8.7.3', SC, 25870, 'rectNonTsFlag'], ['8.7.3', SC, 25872, 'bdShift'], ['8.7.3', SC, 25881, 'bdShift'], ['8.7.3', SC, 25885, 'bdOffset'], ['8.7.3', SC, 25887, 'levelScale'],
      ['8.7.3', SC, 25937, '1152'], ['8.7.3', SC, 25941, '1153'], ['8.7.3', SC, 25955, 'dnc'], ['8.7.3', SC, 25959, 'Clip3'], ['7.4.12.11', RCS, 14947, 'CoeffMin'],
      ['5.10', VARS, 1455, 'inner pair of brackets']],
    dq: [['7.3.11.11', RC, 9422, 'QState'], ['7.3.11.11', RC, 9430, 'startQStateSb'], ['7.3.11.11', RC, 9764, 'startQStateSb'], ['7.3.11.11', RC, 9785, 'QState'],
      ['7.3.11.11', RC, 9790, 'QStateTransTable'], ['7.4.12.11', RCS, 14953, 'QStateTransTable'], ['5.10', VARS, 1455, 'inner pair of brackets']],
    dqScale: [['8.7.3', SC, 25873, 'sh_dep_quant_used_flag'], ['8.7.3', SC, 25937, '1152']],
    sdh: [['7.3.11.11', RC, 9472, 'firstSigScanPosSb'], ['7.3.11.11', RC, 9476, 'lastSigScanPosSb'], ['7.3.11.11', RC, 9730, 'signHiddenFlag'], ['7.3.11.11', RC, 9748, 'firstSigScanPosSb'],
      ['7.3.11.11', RC, 9831, 'sumAbsLevel'], ['7.3.11.11', RC, 9835, 'sumAbsLevel'], ['7.4.12.11', RCS, 15083, 'coeff_sign_flag']],
    sl: [['7.3.2.20', SL, 5304, 'matrixSize'], ['7.3.2.20', SL, 5349, 'scaling_list_dc_coef'], ['7.3.2.20', SL, 5369, 'id'], ['7.3.2.20', SL, 5385, 'ScalingList'],
      ['7.4.3.20', SLS, 12802, 'maxIdDelta'], ['7.4.3.20', SLS, 12812, 'scalingMatrixPred'], ['7.4.3.20', SLS, 12814, 'scalingMatrixPred'], ['7.4.3.20', SLS, 12816, 'refId'],
      ['7.4.3.20', SLS, 12826, 'ScalingMatrixDcRec'], ['7.4.3.20', SLS, 12834, 'ScalingMatrixRec']],
    slMap: [['8.7.3', SC, 25895, 'm[ x ][ y ]'], ['8.7.3', SC, 25907, 'Table 38'], ['8.7.3', SC, 25909, 'log2MatrixSize'], ['8.7.3', SC, 25913, 'ScalingMatrixRec'],
      ['8.7.3', SC, 25919, 'ScalingMatrixDcRec'], ['8.7.3', SC, 25961, 'Table 38']],
    curve: [['8.7.3', SC, 25887, 'levelScale'], ['8.7.3', SC, 25941, '1153'], ['8.7.3', SC, 25937, '1152'], ['5.10', VARS, 1455, 'inner pair of brackets']]
  };

  /* ---------- 공통 그리기 도우미 ---------- */

  function F() { return window.InterFig; }
  function opts(list) { return list.map(function (v) { return { value: v, label: String(v) }; }); }
  function pick1(v, list) { v = Number(v); return list.indexOf(v) >= 0 ? v : list[0]; }
  function pickS(v, list) { return list.indexOf(v) >= 0 ? v : list[0]; }
  function int(v, lo, hi) { v = Math.round(Number(v)); if (!isFinite(v)) { v = 0; } return clip3(lo, hi, v); }
  function yn(v) { return Number(v) ? 1 : 0; }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  var YN = [{ value: 1, label: '1' }, { value: 0, label: '0' }];
  function chips(kit, a) { return '<div class="if-chips">' + kit.chipsHTML(a) + '</div>'; }
  function note(kit, s) { return '<p class="if-note">' + kit.fmt(s) + '</p>'; }
  function copyP(p) { var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); return q; }
  // "3, -1, 0 2" 같은 글을 정수 열로 — 수가 아닌 조각은 버리고 개수·범위를 묶는다.
  function parseList(s, maxN, lo, hi) {
    var out = [];
    String(s).split(/[\s,;]+/).forEach(function (t) {
      if (t === '' || out.length >= maxN) { return; }
      var v = Number(t.replace('−', '-'));
      if (isFinite(v)) { out.push(clip3(lo, hi, Math.round(v))); }
    });
    return out;
  }
  function sgn(v) { return v < 0 ? '−' + (-v) : '+' + v; }
  // 식 안에서 더하기 항으로 — "+ 3" · "− 3".
  function pm(v) { return v < 0 ? '− ' + (-v) : '+ ' + v; }
  function heatCls(v, lo, hi) { var t = hi > lo ? (v - lo) / (hi - lo) : 0.5; return Math.round(t * 4); }

  /* ---------- 1. QP 유도 계산기 ---------- */

  var TABLE_PRESETS = {
    ident: { label: '항등 — 시작 26', start26: 0, pts: [{ dIn: 0, diff: 1 }] },
    bend: { label: '예 — 시작 17, 점 셋', start26: -9, pts: [{ dIn: 8, diff: 6 }, { dIn: 11, diff: 3 }, { dIn: 7, diff: 13 }] },
    flat: { label: '예 — 시작 30, 점 하나', start26: 4, pts: [{ dIn: 19, diff: 30 }] }
  };
  var qpEngine = {
    side: true,
    defaults: function () {
      return { bd: 10, pos: 'inner', sliceQp: 32, prev: 32, aOk: 1, qpA: 30, bOk: 1, qpB: 35, above: 33, delta: -3, tbl: 'bend',
        ppsCb: 0, shCb: 0, cuCb: 0, ppsCr: 0, shCr: 0, cuCr: 0, ppsJc: 0, shJc: 0, cuJc: 0, target: 'Cb', ts: 0, act: 0, tsMin: 0 };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.bd = pick1(p.bd, [8, 10, 12]);
      var off = 6 * (q.bd - 8);
      q.pos = pickS(p.pos, ['slice', 'inner', 'ctbrow']);
      ['sliceQp', 'prev', 'qpA', 'qpB', 'above'].forEach(function (k) { q[k] = int(p[k], -off, 63); });
      q.aOk = yn(p.aOk); q.bOk = yn(p.bOk);
      q.delta = int(p.delta, -(32 + off / 2), 31 + off / 2);
      q.tbl = pickS(p.tbl, Object.keys(TABLE_PRESETS));
      ['ppsCb', 'shCb', 'cuCb', 'ppsCr', 'shCr', 'cuCr', 'ppsJc', 'shJc', 'cuJc'].forEach(function (k) { q[k] = int(p[k], -12, 12); });
      q.target = pickS(p.target, ['Y', 'Cb', 'Cr', 'CbCr']);
      q.ts = yn(p.ts); q.act = yn(p.act); q.tsMin = int(p.tsMin, 0, 8);
      return q;
    },
    controls: function (p) {
      var off = 6 * (p.bd - 8), qps = opts(range(-off, 63)), o12 = opts(range(-12, 12));
      var c = [
        { key: 'bd', label: 'BitDepth (QpBdOffset = 6 × ( BitDepth − 8 ))', value: p.bd, options: opts([8, 10, 12]), group: '루마 — 예측 QP와 CuQpDeltaVal' },
        { key: 'pos', label: '양자화 그룹의 자리', value: p.pos, options: [{ value: 'slice', label: '슬라이스·타일의 첫 QG (왼쪽·위 비가용으로 둠)' }, { value: 'inner', label: '그 밖' }, { value: 'ctbrow', label: '타일 안 CTB 행의 첫 QG(위 가용)' }] }
      ];
      if (p.pos === 'slice') { c.push({ key: 'sliceQp', label: 'SliceQpY', value: p.sliceQp, options: qps }); }
      if (p.pos === 'inner') {
        c.push({ key: 'prev', label: 'qPY_PREV (직전 QG 마지막 CU의 QpY)', value: p.prev, options: qps });
        c.push({ key: 'aOk', label: '왼쪽 ( xQg − 1, yQg ) 가용·같은 CTB', value: p.aOk, options: YN });
        if (p.aOk) { c.push({ key: 'qpA', label: '그 CU의 QpY', value: p.qpA, options: qps }); }
        c.push({ key: 'bOk', label: '위 ( xQg, yQg − 1 ) 가용·같은 CTB', value: p.bOk, options: YN });
        if (p.bOk) { c.push({ key: 'qpB', label: '그 CU의 QpY', value: p.qpB, options: qps }); }
      }
      if (p.pos === 'ctbrow') { c.push({ key: 'above', label: '위 ( xQg, yQg − 1 ) CU의 QpY', value: p.above, options: qps }); }
      c.push({ key: 'delta', label: 'CuQpDeltaVal', type: 'number', value: p.delta, min: -(32 + off / 2), max: 31 + off / 2 });
      c.push({ key: 'tbl', label: 'ChromaQpTable (`sps_same_qp_table_for_chroma_flag` = 1)', value: p.tbl, group: '크로마 — 매핑 표와 오프셋(PPS · SH · CU)',
        options: Object.keys(TABLE_PRESETS).map(function (k) { return { value: k, label: TABLE_PRESETS[k].label }; }), note: '괄호는 ( `sps_delta_qp_in_val_minus1` + 1, `sps_delta_qp_diff_val` ).' });
      c.push({ key: 'ppsCb', label: '`pps_cb_qp_offset`', value: p.ppsCb, options: o12 });
      c.push({ key: 'shCb', label: '`sh_cb_qp_offset`', value: p.shCb, options: o12 });
      c.push({ key: 'cuCb', label: 'CuQpOffsetCb', value: p.cuCb, options: o12 });
      c.push({ key: 'ppsCr', label: '`pps_cr_qp_offset`', value: p.ppsCr, options: o12 });
      c.push({ key: 'shCr', label: '`sh_cr_qp_offset`', value: p.shCr, options: o12 });
      c.push({ key: 'cuCr', label: 'CuQpOffsetCr', value: p.cuCr, options: o12 });
      c.push({ key: 'ppsJc', label: '`pps_joint_cbcr_qp_offset_value`', value: p.ppsJc, options: o12 });
      c.push({ key: 'shJc', label: '`sh_joint_cbcr_qp_offset`', value: p.shJc, options: o12 });
      c.push({ key: 'cuJc', label: 'CuQpOffsetCbCr', value: p.cuJc, options: o12 });
      c.push({ key: 'target', label: '스케일링할 성분(8.7.3)', value: p.target, group: '8.7.3이 쓰는 qP',
        options: [{ value: 'Y', label: '루마 (cIdx 0)' }, { value: 'Cb', label: 'Cb (TuCResMode 0·1)' }, { value: 'Cr', label: 'Cr (TuCResMode 0·3)' }, { value: 'CbCr', label: 'JCCR TuCResMode 2' }] });
      c.push({ key: 'ts', label: '`transform_skip_flag`', value: p.ts, options: YN });
      c.push({ key: 'act', label: '`cu_act_enabled_flag`', value: p.act, options: YN });
      if (p.ts) { c.push({ key: 'tsMin', label: '`sps_min_qp_prime_ts`', value: p.tsMin, options: opts(range(0, 8)) }); }
      return c;
    },
    run: function (p) {
      var t = TABLE_PRESETS[p.tbl];
      return deriveQp({ bd: p.bd, pos: p.pos, sliceQp: p.sliceQp, prev: p.prev, aOk: p.aOk, qpA: p.qpA, bOk: p.bOk, qpB: p.qpB, above: p.above, delta: p.delta,
        table: { start26: t.start26, pts: t.pts }, cb: [p.ppsCb, p.shCb, p.cuCb], cr: [p.ppsCr, p.shCr, p.cuCr], jc: [p.ppsJc, p.shJc, p.cuJc],
        target: p.target, ts: p.ts, act: p.act, tsMin: p.tsMin });
    },
    render: function (p, kit, ctx) {
      var r = this.run(p), off = r.off, h = '';
      var predTxt = r.how === 'ctbrow' ? '위 CU의 QpY를 그대로 = ' + r.pred :
        '( qPY_A + qPY_B + 1 ) >> 1 = ( ' + r.qpA + ' + ' + r.qpB + ' + 1 ) >> 1 = ' + r.pred;
      h += '<h4>① 루마 (8.7.1)</h4>' + F().kvTable([
        ['QpBdOffset', '6 × ( ' + p.bd + ' − 8 ) = ' + off],
        ['qPY_PREV', r.how === 'ctbrow' ? '— (쓰지 않음)' : (p.pos === 'slice' ? 'SliceQpY = ' + r.prev : String(r.prev))],
        ['qPY_A · qPY_B', r.how === 'ctbrow' ? '—' : r.qpA + ' · ' + r.qpB + (p.pos === 'slice' ? ' (둘 다 qPY_PREV)' : '')],
        ['qPY_PRED', predTxt],
        ['QpY (식 1121)', '( ( ' + r.pred + ' ' + pm(p.delta) + ' + 64 + 2 × ' + off + ' ) % ( 64 + ' + off + ' ) ) − ' + off + ' = ' + r.qpY],
        ["Qp′Y (식 1122)", r.qpY + ' + ' + off + ' = ' + r.qpYp]
      ], kit);
      if (!r.table.ok) {
        h += note(kit, '이 표 설정은 qpInVal·qpOutVal이 −QpBdOffset..63 밖으로 나가 적합성 조건을 어긴다(7.4.3.4).');
      } else {
        var tp = TABLE_PRESETS[p.tbl];
        h += '<h4>② 크로마 (8.7.1)</h4>' + F().kvTable([
          ['표 피벗 (식 57 둘레)', '( `sps_delta_qp_in_val_minus1` + 1, `sps_delta_qp_diff_val` ) = ' + tp.pts.map(function (q) { return '( ' + (q.dIn + 1) + ', ' + q.diff + ' )'; }).join(' · ') +
            ' → qpInVal ' + r.table.qin.join(', ') + ' · qpOutVal ' + r.table.qout.join(', ')],
          ['qPChroma (식 1123)', 'Clip3( −' + off + ', 63, ' + r.qpY + ' ) = ' + r.qpC],
          ['qPCb · qPCr · qPCbCr', 'ChromaQpTable[ · ][ ' + r.qpC + ' ] = ' + r.qpCb],
          ["Qp′Cb (식 1127)", 'Clip3( −' + off + ', 63, ' + r.qpCb + ' ' + pm(p.ppsCb) + ' ' + pm(p.shCb) + ' ' + pm(p.cuCb) + ' ) + ' + off + ' = ' + r.qpCbp],
          ["Qp′Cr (식 1128)", 'Clip3( −' + off + ', 63, ' + r.qpCr + ' ' + pm(p.ppsCr) + ' ' + pm(p.shCr) + ' ' + pm(p.cuCr) + ' ) + ' + off + ' = ' + r.qpCrp],
          ["Qp′CbCr (식 1129)", 'Clip3( −' + off + ', 63, ' + r.qpCbCr + ' ' + pm(p.ppsJc) + ' ' + pm(p.shJc) + ' ' + pm(p.cuJc) + ' ) + ' + off + ' = ' + r.qpCbCrp]
        ], kit);
        h += this.tableFig(r, p, kit, ctx);
      }
      var nm = { Y: "Qp′Y", Cb: "Qp′Cb", Cr: "Qp′Cr", CbCr: "Qp′CbCr" }[p.target];
      h += '<h4>③ 8.7.3이 쓰는 qP</h4>' + F().kvTable([
        ['qP', nm + ' = ' + (r.qpIn === undefined ? '—' : r.qpIn)],
        ['QpActOffset', p.act ? sgn(r.actOff) + ' (`cu_act_enabled_flag` = 1)' : '0'],
        [p.ts ? 'qP (식 1145)' : 'qP (식 1142)', r.qP === undefined ? '—' : 'Clip3( ' + (p.ts ? 'QpPrimeTsMin = ' + r.tsMinQp : '0') + ', 63 + ' + off + ', ' + r.qpIn + ' ' + pm(r.actOff) + ' ) = ' + r.qP]
      ], kit);
      return h + chips(kit, R.qp.concat(R.chroma).concat(R.qp873));
    },
    // ChromaQpTable 선 그림 — 가로 qPChroma(입력), 세로 표 값. 고른 입력에 점.
    tableFig: function (r, p, kit, ctx) {
      var off = r.off, T = r.table.T, px = F().fitWidth(ctx, 460), lo = -off, hi = 63, span = hi - lo;
      var it = [{ t: 'rect', x: lo, y: lo, w: span, h: span, cls: 'tf-plot' }];
      [0, 20, 40, 60].forEach(function (g) { if (g >= lo) { it.push({ t: 'line', x1: g, y1: lo, x2: g, y2: hi, cls: 'tf-grid' }); it.push({ t: 'line', x1: lo, y1: hi - (g - lo), x2: hi, y2: hi - (g - lo), cls: 'tf-grid' }); } });
      it.push({ t: 'line', x1: lo, y1: hi, x2: hi, y2: lo, cls: 'qf-diag' });
      for (var k = lo; k < hi; k++) { it.push({ t: 'line', x1: k, y1: hi - (T[k] - lo), x2: k + 1, y2: hi - (T[k + 1] - lo), cls: 'tf-curve' }); }
      r.table.qin.forEach(function (v, i) { it.push({ t: 'dot', x: v, y: hi - (r.table.qout[i] - lo), r: 4, cls: 'qf-pivot' }); });
      it.push({ t: 'dot', x: r.qpC, y: hi - (T[r.qpC] - lo), r: 6, cls: 'qf-cur' });
      var unit = span / px;
      it.push({ t: 'text', x: lo + 3 * unit, y: lo + 12 * unit, text: '63', anchor: 'start', cls: 'xf-lab xf-lab-dim' });
      it.push({ t: 'text', x: hi - 3 * unit, y: hi - 10 * unit, text: 'qPChroma 63', anchor: 'end', cls: 'xf-lab xf-lab-dim' });
      var svg = F().svg({ xMin: lo - 1, yMin: lo - 1, xMax: hi + 1, yMax: hi + 1, px: px, label: 'ChromaQpTable — 가로 입력 qPChroma, 세로 출력', items: it, mk: ctx.uid + 'ct' });
      return '<div class="xf-fig">' + svg + '<p class="bt-legend"><span class="bt-lg"><span class="bt-key tf-k-dot"></span>표 값(선)</span><span class="bt-lg"><span class="bt-key qf-k-pivot"></span>( qpInVal, qpOutVal )</span>' +
        '<span class="bt-lg"><span class="bt-key qf-k-cur"></span>지금 qPChroma</span><span class="bt-lg">점선 = 입력과 같은 값</span></p></div>';
    },
    presets: [
      { label: '첫 QG (슬라이스 QP)', params: { pos: 'slice', sliceQp: 27, delta: 0, tbl: 'ident', target: 'Y' } },
      { label: '이웃 평균 + 델타', params: { pos: 'inner', prev: 32, aOk: 1, qpA: 30, bOk: 1, qpB: 35, delta: -3, tbl: 'bend', target: 'Cb' } },
      { label: '크로마 오프셋 쌓기', params: { pos: 'inner', prev: 40, aOk: 0, bOk: 0, delta: 2, tbl: 'bend', ppsCb: 2, shCb: -3, cuCb: 4, target: 'Cb' } },
      { label: 'JCCR 모드 2', params: { pos: 'inner', prev: 37, aOk: 1, qpA: 37, bOk: 1, qpB: 37, delta: 0, tbl: 'bend', ppsJc: -2, target: 'CbCr' } },
      { label: '변환 생략 하한', params: { bd: 10, pos: 'slice', sliceQp: -8, delta: 0, tbl: 'ident', target: 'Y', ts: 1, tsMin: 2 } },
      { label: 'ACT 루마 −5', params: { bd: 8, pos: 'slice', sliceQp: 3, delta: 0, tbl: 'ident', target: 'Y', act: 1 } }
    ]
  };
  qpEngine.presets.forEach(function (ps) { var d = qpEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 2. 스케일링 계산기 ---------- */

  var DIMS = [1, 2, 4, 8, 16, 32, 64];
  var scaleEngine = {
    side: true,
    defaults: function () { return { level: 7, qP: 37, act: 0, w: 16, h: 8, bd: 10, ext: 0, ts: 0, dq: 0, m: 16, tsMin: 0 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.bd = pick1(p.bd, [8, 10, 12]);
      var off = 6 * (q.bd - 8);
      q.level = int(p.level, -32768, 32767);
      q.qP = int(p.qP, 0, 63 + off);
      q.act = pick1(p.act, [0, -5, 1, 3]);
      q.w = pick1(p.w, DIMS); q.h = pick1(p.h, DIMS);
      if (q.w * q.h < 4) { q.h = 4; }
      q.ext = yn(p.ext); q.ts = yn(p.ts); q.dq = yn(p.dq); q.tsMin = int(p.tsMin, 0, 8);
      q.m = int(p.m, 1, 255);
      return q;
    },
    controls: function (p) {
      var off = 6 * (p.bd - 8);
      var c = [
        { key: 'level', label: '계수 레벨 TransCoeffLevel (= dz)', type: 'number', value: p.level, min: -32768, max: 32767, group: '입력' },
        { key: 'qP', label: "qP (8.7.1이 낸 Qp′ 값)", value: p.qP, options: opts(range(0, 63 + off)) },
        { key: 'act', label: 'QpActOffset', value: p.act, options: [{ value: 0, label: '0' }, { value: -5, label: '−5 (ACT 루마)' }, { value: 1, label: '1 (ACT Cb · CbCr)' }, { value: 3, label: '3 (ACT Cr)' }] },
        { key: 'w', label: 'nTbW', value: p.w, options: opts(DIMS), group: '블록' },
        { key: 'h', label: 'nTbH', value: p.h, options: opts(DIMS) },
        { key: 'ts', label: '`transform_skip_flag`', value: p.ts, options: YN },
        { key: 'dq', label: '`sh_dep_quant_used_flag`', value: p.dq, options: YN, note: '1이면 레벨은 이미 상태 기계를 거친 TransCoeffLevel이다.' },
        { key: 'm', label: 'm[ x ][ y ] (scaling list 원소)', type: 'number', value: p.m, min: 1, max: 255, note: '평탄이면 16. 변환 생략은 늘 16.' },
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([8, 10, 12]), group: '정밀도' },
        { key: 'ext', label: '`sps_extended_precision_flag`', value: p.ext, options: YN }
      ];
      if (p.ts) { c.push({ key: 'tsMin', label: '`sps_min_qp_prime_ts`', value: p.tsMin, options: opts(range(0, 8)) }); }
      return c;
    },
    render: function (p, kit) {
      var r = scale(p), off = 6 * (p.bd - 8), lw = log2(p.w), lh = log2(p.h);
      var h = '<h4>① qP와 시프트</h4>' + F().kvTable([
        [p.ts ? 'qP (식 1145)' : 'qP (식 1142)', 'Clip3( ' + r.lo + ', ' + (63 + off) + ', ' + p.qP + ' ' + pm(p.act) + ' ) = ' + r.qP],
        ['rectNonTsFlag', p.ts ? '0 (변환 생략)' : '( ' + lw + ' + ' + lh + ' ) & 1 = ' + r.rect],
        ['Log2TransformRange', r.L2 + ' → CoeffMin..CoeffMax = ' + r.cmin + '..' + r.cmax],
        ['bdShift', p.ts ? '10 (식 1147)' : p.bd + ' + ' + r.rect + ' + ( ' + lw + ' + ' + lh + ' ) / 2 + 10 − ' + r.L2 + ' + ' + (p.dq ? 1 : 0) + ' = ' + r.bdShift],
        ['bdOffset', '( 1 << ' + r.bdShift + ' ) >> 1 = ' + r.bdOffset]
      ], kit);
      h += '<h4>② 배율 ls</h4>' + F().kvTable([
        ['쓰는 qP', r.useDq ? 'qP + 1 = ' + r.qq + ' (종속 양자화, 식 1152)' : r.qq + ' (식 1153)'],
        ['levelScale[ ' + r.rect + ' ][ ' + r.qq + ' % 6 ]', 'levelScale[ ' + r.rect + ' ][ ' + r.lsIdx + ' ] = ' + r.levelScale],
        ['m', r.m + (p.ts && p.m !== 16 ? ' (변환 생략이라 16)' : '')],
        ['ls', '( ' + r.m + ' × ' + r.levelScale + ' ) << ' + r.lsShift + ' = ' + r.ls]
      ], kit);
      h += '<h4>③ 스케일된 계수</h4>' + F().kvTable([
        ['dz × ls', p.level + ' × ' + r.ls + ' = ' + r.prod],
        ['dnc (식 1156)', '( ' + r.prod + ' + ' + r.bdOffset + ' ) >> ' + r.bdShift + ' = ' + r.dnc],
        ['d (식 1157)', 'Clip3( ' + r.cmin + ', ' + r.cmax + ', ' + r.dnc + ' ) = ' + r.d + (r.d !== r.dnc ? ' — 잘림' : '')]
      ], kit);
      if (p.ts && p.qP + p.act <= 4 && r.qP === 4 && r.m === 16) {
        h += note(kit, '변환 생략에서 qP = 4면 ls = 16 × 64 = 1024 = 2^10, bdShift = 10이라 d = dz다(잘림 범위 안이면).');
      }
      return h + chips(kit, R.scale.concat(R.qp873.slice(3, 5)));
    },
    presets: [
      { label: '16×8 기본', params: { level: 7, qP: 37, w: 16, h: 8, ts: 0, dq: 0, m: 16 } },
      { label: '정사각 8×8', params: { level: 7, qP: 37, w: 8, h: 8, ts: 0, dq: 0, m: 16 } },
      { label: '종속 양자화', params: { level: 13, qP: 37, w: 8, h: 8, ts: 0, dq: 1, m: 16 } },
      { label: '행렬 원소 24', params: { level: 7, qP: 37, w: 8, h: 8, m: 24 } },
      { label: '변환 생략 qP 4', params: { level: 5, qP: 4, w: 4, h: 4, ts: 1, tsMin: 0, m: 16 } },
      { label: '잘림', params: { level: 3000, qP: 63, w: 4, h: 4, ts: 0, dq: 0, m: 16, bd: 8 } }
    ]
  };
  scaleEngine.presets.forEach(function (ps) { var d = scaleEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 3. 종속 양자화 상태 기계 탐색기 ---------- */

  // 상태 격자 그림 — 가로 = 처리 차례, 세로 = 상태. nS개 상태, trans[s][k], steps[{state, parity, next}].
  function trellisSVG(kit, ctx, nS, trans, steps, uid, labels) {
    var N = steps.length, px = F().fitWidth(ctx, 620), it = [];
    var W = Math.max(N, 4), xs = function (i) { return 1 + i * 1.0; }, ys = function (s) { return 0.9 + s * 0.8; };
    var Hc = ys(nS - 1) + 0.45;
    for (var i = 0; i < N; i++) {
      for (var s = 0; s < nS; s++) {
        for (var k = 0; k < 2; k++) { it.push({ t: 'line', x1: xs(i), y1: ys(s), x2: xs(i + 1), y2: ys(trans[s][k]), cls: 'qf-edge' }); }
      }
    }
    steps.forEach(function (st, i2) { it.push({ t: 'arrow', x1: xs(i2), y1: ys(st.state), x2: xs(i2 + 1), y2: ys(st.next), cls: st.parity ? 'qf-path1' : 'qf-path0' }); });
    for (var c = 0; c <= N; c++) { for (var s2 = 0; s2 < nS; s2++) { it.push({ t: 'dot', x: xs(c), y: ys(s2), r: 3, cls: 'qf-node' }); } }
    var at = steps.length ? steps[0].state : 0;
    it.push({ t: 'dot', x: xs(0), y: ys(at), r: 6, cls: 'qf-cur' });
    steps.forEach(function (st, i3) { it.push({ t: 'dot', x: xs(i3 + 1), y: ys(st.next), r: 6, cls: 'qf-cur' }); });
    for (var s3 = 0; s3 < nS; s3++) { it.push({ t: 'text', x: 0.35, y: ys(s3), text: String(s3), anchor: 'middle', cls: 'xf-lab xf-lab-dim' }); }
    var big = px / (W + 1) >= 30;
    steps.forEach(function (st, i4) {
      if (big || N <= 10) { it.push({ t: 'text', x: (xs(i4) + xs(i4 + 1)) / 2, y: 0.32, text: labels[i4], s: N > 10 ? 0.93 : 1 }); }
    });
    return F().svg({ xMin: 0, yMin: 0, xMax: W + 1.2, yMax: Hc, px: px, label: '상태 격자 — 가로는 처리 차례, 세로는 상태', items: it, mk: uid });
  }
  // 전이 표 그림 — 행 = 지금 상태, 열 = 패리티 0·1, 칸 = 다음 상태. used[s][k]는 이번 열에서 지난 횟수.
  function transTableSVG(ctx, nS, trans, used, uid, name) {
    var px = Math.min(F().fitWidth(ctx, 300), 300), it = [], cw = 1.4, ch = 0.62, x0 = 1.3, y0 = 0.7;
    it.push({ t: 'text', x: x0 + cw / 2, y: 0.32, text: '패리티 0', s: 0.95 });
    it.push({ t: 'text', x: x0 + cw * 1.5, y: 0.32, text: '패리티 1', s: 0.95 });
    for (var s = 0; s < nS; s++) {
      it.push({ t: 'text', x: 0.6, y: y0 + s * ch + ch / 2, text: name + ' ' + s, s: 0.95, cls: 'xf-lab xf-lab-dim' });
      for (var k = 0; k < 2; k++) {
        it.push({ t: 'rect', x: x0 + k * cw, y: y0 + s * ch, w: cw, h: ch, cls: used[s][k] ? 'qf-cell on' : 'qf-cell' });
        it.push({ t: 'text', x: x0 + k * cw + cw / 2, y: y0 + s * ch + ch / 2, text: '→ ' + trans[s][k] + (used[s][k] ? ' (' + used[s][k] + ')' : '') });
      }
    }
    return F().svg({ xMin: 0, yMin: 0, xMax: x0 + 2 * cw + 0.1, yMax: y0 + nS * ch + 0.1, px: px, label: '상태 전이 표', items: it, mk: uid });
  }

  var dqEngine = {
    side: true,
    defaults: function () { return { levels: '2, -1, 0, 3, 1, 0, -2, 1', start: 0, qP: 32, w: 8, h: 8, bd: 10 }; },
    normalize: function (p) {
      var q = copyP(p);
      var l = parseList(p.levels, 16, -500, 500);
      if (!l.length) { l = [1]; }
      q.levels = l.join(', ');
      q.start = pick1(p.start, [0, 1, 2, 3]);
      q.bd = pick1(p.bd, [8, 10, 12]);
      q.qP = int(p.qP, 0, 63 + 6 * (q.bd - 8));
      q.w = pick1(p.w, [4, 8, 16, 32]); q.h = pick1(p.h, [4, 8, 16, 32]);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'levels', label: '레벨 열 — 처리 차례(스캔 위치 큰 쪽 → 0), 부호 포함, 최대 16개', type: 'text', value: p.levels, group: '서브블록 하나의 재구성 고리',
          note: 'AbsLevel과 `coeff_sign_flag`를 합친 값으로 적는다. 0도 상태를 옮긴다.' },
        { key: 'start', label: 'startQStateSb (이 서브블록 시작 상태)', value: p.start, options: opts([0, 1, 2, 3]), note: '변환 블록의 첫 서브블록은 QState = 0에서 시작한다.' },
        { key: 'qP', label: "qP (8.7.3, 클리핑 뒤)", value: p.qP, options: opts(range(0, 63 + 6 * (p.bd - 8))), group: '스케일(8.7.3, m = 16)' },
        { key: 'w', label: 'nTbW', value: p.w, options: opts([4, 8, 16, 32]) },
        { key: 'h', label: 'nTbH', value: p.h, options: opts([4, 8, 16, 32]) },
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([8, 10, 12]) }
      ];
    },
    render: function (p, kit, ctx) {
      var lv = parseList(p.levels, 16, -500, 500), run = dqRun(lv, p.start);
      var used = [[0, 0], [0, 0], [0, 0], [0, 0]];
      run.steps.forEach(function (s) { used[s.state][s.parity]++; });
      var labels = run.steps.map(function (s) { return String(s.abs * s.sign); });
      var h = '<div class="xf-fig">' + trellisSVG(kit, ctx, 4, QSTATE_TRANS, run.steps, ctx.uid + 'tr', labels) +
        '<p class="bt-legend"><span class="bt-lg"><span class="bt-key qf-k-path0"></span>패리티 0으로 옮김</span><span class="bt-lg"><span class="bt-key qf-k-path1"></span>패리티 1로 옮김</span>' +
        '<span class="bt-lg">세로 0..3 = QState, 위 숫자 = 레벨, 옅은 선 = 가능한 모든 전이</span></p></div>';
      h += '<div class="qf-pair"><figure class="tf-fig"><figcaption>QStateTransTable — 이번 열에서 지난 칸 진하게</figcaption>' + transTableSVG(ctx, 4, QSTATE_TRANS, used, ctx.uid + 'tt', 'QState') + '</figure>' +
        '<div class="qf-side">' + F().gridTable(['AbsLevel', 'QState 0·1', 'QState 2·3'], [1, 2, 3, 4].map(function (a) { return { cells: [a, 2 * a, 2 * a - 1] }; }), kit,
          '|TransCoeffLevel| = 2 × AbsLevel − ( QState > 1 ? 1 : 0 )', true) + '</div></div>';
      var rows = run.steps.map(function (s, i) {
        var sc = scale({ level: s.tcl, qP: p.qP, act: 0, w: p.w, h: p.h, bd: p.bd, ext: 0, ts: 0, dq: 1, m: 16, tsMin: 0 });
        return { cells: [i, s.state, s.abs * s.sign, s.parity, s.tcl, s.next, sc.d] };
      });
      var sc0 = scale({ level: 1, qP: p.qP, act: 0, w: p.w, h: p.h, bd: p.bd, ext: 0, ts: 0, dq: 1, m: 16, tsMin: 0 });
      h += F().gridTable(['차례', 'QState', '레벨', 'AbsLevel & 1', 'TransCoeffLevel', '다음 QState', 'd (8.7.3)'], rows, kit,
        'TransCoeffLevel = ( 2 × AbsLevel − ( QState > 1 ? 1 : 0 ) ) × 부호, 다음 QState = QStateTransTable[ QState ][ AbsLevel & 1 ]. d는 ls = ( 16 × levelScale[ ' + sc0.rect + ' ][ ( qP + 1 ) % 6 ] ) << ( ( qP + 1 ) / 6 ) = ' + sc0.ls + ', bdShift = ' + sc0.bdShift + '(+1 포함)로 계산', true);
      h += note(kit, '끝 상태 ' + run.end + '가 다음 서브블록의 시작 상태가 된다. 파싱 때도 같은 전이로 상태를 따라가며(첫 패스는 AbsLevelPass1의 패리티), 그 상태가 `sig_coeff_flag` 문맥(9.3.4.2.8)과 `dec_abs_level`의 ZeroPos(9.3.3.2)에 들어간다.');
      return h + chips(kit, R.dq.concat(R.dqScale).concat([['9.3.3.2', 'Rice parameter derivation process for abs_remainder[ ] and dec_abs_level[ ]', 38478, 'ZeroPos'],
        ['9.3.4.2.8', 'Derivation process of ctxInc for the syntax element sig_coeff_flag', 40337, 'QState']]));
    },
    presets: [
      { label: '기본 8개', params: { levels: '2, -1, 0, 3, 1, 0, -2, 1', start: 0 } },
      { label: '홀수만', params: { levels: '1, 1, 1, 1, 1, 1', start: 0 } },
      { label: '짝수만', params: { levels: '2, 2, -2, 4', start: 0 } },
      { label: '상태 2에서 시작', params: { levels: '1, 2, 0, 0, 1', start: 2 } },
      { label: '16개', params: { levels: '0, 0, 1, 0, -1, 2, 0, 1, 3, -1, 0, 2, 1, -4, 2, 6', start: 0 } }
    ]
  };
  dqEngine.presets.forEach(function (ps) { var d = dqEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 4. 부호 숨김 판정기 ---------- */

  var sdhEngine = {
    side: true,
    defaults: function () { return { vals: '-3, 0, 1, 0, -2, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0', flag: 1, dq: 0 }; },
    normalize: function (p) {
      var q = copyP(p), l = parseList(p.vals, 16, -500, 500);
      while (l.length < 16) { l.push(0); }
      q.vals = l.join(', ');
      q.flag = yn(p.flag); q.dq = yn(p.dq);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'vals', label: '4×4 서브블록의 레벨 — 스캔 위치 n = 0..15 순, 부호 포함', type: 'text', value: p.vals, group: '입력',
          note: '부호는 부호화기가 보낼 `coeff_sign_flag` 몫으로 적는다. 숨겨진 자리의 부호는 읽지 않으므로 무시된다.' },
        { key: 'dq', label: '`sh_dep_quant_used_flag`', value: p.dq, options: YN, group: '슬라이스' },
        { key: 'flag', label: '`sh_sign_data_hiding_used_flag`', value: p.dq ? 0 : p.flag, options: p.dq ? [{ value: 0, label: '0 (종속 양자화면 읽지 않고 0)' }] : YN }
      ];
    },
    render: function (p, kit, ctx) {
      var vals = parseList(p.vals, 16, -500, 500), flag = p.dq ? 0 : p.flag, r = sdh(vals, flag);
      var sc = diagScan(4, 4), px = Math.min(F().fitWidth(ctx, 300), 300), it = [];
      sc.forEach(function (xy, n) {
        var a = vals[n] !== 0, hid = r.hidden && n === r.first;
        it.push({ t: 'rect', x: xy[0], y: xy[1], w: 1, h: 1, cls: hid ? 'qf-hid' : (a ? 'qf-nz' : 'tf-zero') });
        it.push({ t: 'text', x: xy[0] + 0.5, y: xy[1] + 0.33, text: 'n' + n, s: 0.93, cls: 'xf-lab xf-lab-dim' });
        if (a) { it.push({ t: 'text', x: xy[0] + 0.5, y: xy[1] + 0.68, text: String(r.out[n]) }); }
      });
      for (var g = 1; g < 4; g++) { it.push({ t: 'line', x1: g, y1: 0, x2: g, y2: 4, cls: 'tf-grid' }); it.push({ t: 'line', x1: 0, y1: g, x2: 4, y2: g, cls: 'tf-grid' }); }
      it.push({ t: 'rect', x: 0, y: 0, w: 4, h: 4, cls: 'xf-frame' });
      var svg = F().svg({ xMin: -0.06, yMin: -0.06, xMax: 4.06, yMax: 4.06, px: px, label: '4×4 서브블록 — 칸마다 스캔 위치와 복원된 레벨', items: it, mk: ctx.uid + 'sd' });
      var h = '<div class="xf-fig">' + svg + '<p class="bt-legend"><span class="bt-lg"><span class="bt-key qf-k-nz"></span>0이 아닌 레벨</span><span class="bt-lg"><span class="bt-key qf-k-hid"></span>부호를 읽지 않는 자리</span><span class="bt-lg">칸 = ( x, y ) 자리, n = 대각 스캔 위치</span></p></div>';
      var nz = vals.some(function (v) { return v !== 0; });
      h += '<h4>① 숨김 조건</h4>' + F().kvTable([
        ['firstSigScanPosSb · lastSigScanPosSb', nz ? r.first + ' · ' + r.last : '— (0이 아닌 레벨 없음)'],
        ['lastSigScanPosSb − firstSigScanPosSb > 3', nz ? (r.last - r.first) + (r.last - r.first > 3 ? ' > 3 ✓' : ' ≤ 3 ✗') : '—'],
        ['signHiddenFlag', (r.hidden ? 1 : 0) + (p.dq ? ' — 종속 양자화 슬라이스는 `sh_sign_data_hiding_used_flag`가 없어 0' : (!flag ? ' — 슬라이스 플래그 0' : ''))]
      ], kit);
      if (r.hidden) {
        h += '<h4>② 부호 유도</h4>' + F().kvTable([
          ['부호를 읽지 않는 자리', 'n = ' + r.first + ' (`coeff_sign_flag` 없음 → 0으로 추론)'],
          ['sumAbsLevel', '서브블록의 AbsLevel 합 = ' + r.sum + (r.sum % 2 ? ' (홀수)' : ' (짝수)')],
          ['n = ' + r.first + '의 레벨', (r.sum % 2 ? '홀수라 음수로 바꿈 → ' : '짝수라 양수 그대로 → ') + r.out[r.first]],
          ['입력한 부호와', (vals[r.first] < 0) === (r.out[r.first] < 0) ? '같다' : '다르다 — 이 서브블록의 합 패리티로는 입력한 부호가 나오지 않는다'],
          ['읽는 `coeff_sign_flag` 수', r.read.filter(Boolean).length + ' (0이 아닌 레벨 ' + vals.filter(function (v) { return v !== 0; }).length + '개 중)']
        ], kit);
      } else {
        h += note(kit, '숨김이 아니면 0이 아닌 레벨마다 `coeff_sign_flag`를 읽고 TransCoeffLevel = AbsLevel × ( 1 − 2 × `coeff_sign_flag` )다.');
      }
      return h + chips(kit, R.sdh.concat([['7.3.7', 'Slice header syntax', 6139, 'sh_dep_quant_used_flag']]));
    },
    presets: [
      { label: '숨김 · 짝수 합', params: { vals: '-3, 0, 1, 0, -2, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0', flag: 1, dq: 0 } },
      { label: '숨김 · 홀수 합', params: { vals: '-3, 0, 1, 0, -2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0', flag: 1, dq: 0 } },
      { label: '거리 3 — 숨김 아님', params: { vals: '0, 2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0', flag: 1, dq: 0 } },
      { label: '종속 양자화', params: { vals: '-3, 0, 1, 0, -2, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0', flag: 1, dq: 1 } }
    ]
  };
  sdhEngine.presets.forEach(function (ps) { var d = sdhEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 5. scaling list 보기 ---------- */

  function matGridSVG(ctx, M, w, h, uid, label, hl, maxPx) {
    var lo = 255, hi = 0, x, y;
    for (x = 0; x < w; x++) { for (y = 0; y < h; y++) { lo = Math.min(lo, M[x][y]); hi = Math.max(hi, M[x][y]); } }
    var px = Math.min(F().fitWidth(ctx, maxPx || 360), (maxPx || 360)), sc = px / Math.max(w, h), it = [];
    for (x = 0; x < w; x++) {
      for (y = 0; y < h; y++) {
        it.push({ t: 'rect', x: x, y: y, w: 1, h: 1, cls: 'qf-h' + heatCls(M[x][y], lo, hi) });
        if (sc >= 22) { it.push({ t: 'text', x: x + 0.5, y: y + 0.5, text: String(M[x][y]), s: sc >= 30 ? 1 : 0.95 }); }
      }
    }
    if (sc >= 6) {
      for (x = 1; x < w; x++) { it.push({ t: 'line', x1: x, y1: 0, x2: x, y2: h, cls: 'tf-grid' }); }
      for (y = 1; y < h; y++) { it.push({ t: 'line', x1: 0, y1: y, x2: w, y2: y, cls: 'tf-grid' }); }
    }
    if (hl) { it.push({ t: 'rect', x: hl[0], y: hl[1], w: hl[2], h: hl[3], cls: 'tf-sb' }); }
    it.push({ t: 'rect', x: 0, y: 0, w: w, h: h, cls: 'xf-frame' });
    var pad = Math.max(w, h) * 0.015;
    return { svg: F().svg({ xMin: -pad, yMin: -pad, xMax: w + pad, yMax: h + pad, px: (w + 2 * pad) * sc, label: label, items: it, mk: uid }), lo: lo, hi: hi, txt: sc >= 22 };
  }

  var SL_SIZES = [2, 4, 8, 16, 32, 64];
  var slEngine = {
    side: true,
    defaults: function () { return { pm: 'intra', cIdx: 0, w: 16, h: 16, mode: 'explicit', delta: 1, dc: 4, d0: 0, inc: 1, rdc: 0, rd0: 4, rinc: 2, flat: 'none' }; },
    normalize: function (p) {
      var q = copyP(p);
      q.pm = pickS(p.pm, ['intra', 'inter']); q.cIdx = pick1(p.cIdx, [0, 1, 2]);
      q.w = pick1(p.w, SL_SIZES); q.h = pick1(p.h, SL_SIZES);
      // Table 38에 칸이 없는 조합(긴 변 2인 루마·인트라)은 4로 올린다.
      if (scalingId(q.pm, q.cIdx, q.w, q.h) === null) { q.w = Math.max(q.w, 4); q.h = Math.max(q.h, 4); }
      q.mode = pickS(p.mode, ['explicit', 'copy0', 'pred0', 'copyRef', 'predRef']);
      var id = scalingId(q.pm, q.cIdx, q.w, q.h), md = maxIdDelta(id);
      if ((q.mode === 'copyRef' || q.mode === 'predRef') && md < 1) { q.mode = 'copy0'; }
      q.delta = int(p.delta, 1, Math.max(1, md));
      ['dc', 'd0', 'inc', 'rdc', 'rd0', 'rinc'].forEach(function (k) { q[k] = int(p[k], -128, 127); });
      q.flat = pickS(p.flat, ['none', 'sh0', 'ts', 'lfnst', 'act']);
      return q;
    },
    controls: function (p) {
      var id = scalingId(p.pm, p.cIdx, p.w, p.h), md = maxIdDelta(id), c128 = { min: -128, max: 127 };
      var modes = [{ value: 'explicit', label: '명시 — copy 0, pred 0 (예측 8 + 델타)' }, { value: 'copy0', label: '복사 — copy 1, pred_id_delta 0 (평탄 16)' },
        { value: 'pred0', label: '예측 — pred 1, pred_id_delta 0 (16 + 델타)' }];
      if (md >= 1) { modes.push({ value: 'copyRef', label: '복사 — copy 1, 참조 행렬 그대로' }); modes.push({ value: 'predRef', label: '예측 — pred 1, 참조 행렬 + 델타' }); }
      var c = [
        { key: 'pm', label: 'predMode', value: p.pm, options: [{ value: 'intra', label: 'MODE_INTRA' }, { value: 'inter', label: 'MODE_INTER · MODE_IBC' }], group: '변환 블록 → id (Table 38)' },
        { key: 'cIdx', label: 'cIdx', value: p.cIdx, options: [{ value: 0, label: '0 (Y)' }, { value: 1, label: '1 (Cb)' }, { value: 2, label: '2 (Cr)' }] },
        { key: 'w', label: 'nTbW', value: p.w, options: opts(SL_SIZES) },
        { key: 'h', label: 'nTbH', value: p.h, options: opts(SL_SIZES) },
        { key: 'mode', label: '부호화 방식', value: p.mode, options: modes, group: 'scaling_list_data( ) — id ' + id }
      ];
      if (p.mode === 'copyRef' || p.mode === 'predRef') { c.push({ key: 'delta', label: '`scaling_list_pred_id_delta` (1..' + md + ')', value: p.delta, options: opts(range(1, md)) }); }
      if (p.mode === 'explicit' || p.mode === 'pred0' || p.mode === 'predRef') {
        if (id > 13) { c.push({ key: 'dc', label: '`scaling_list_dc_coef`', type: 'number', value: p.dc, min: c128.min, max: c128.max }); }
        c.push({ key: 'd0', label: '첫 `scaling_list_delta_coef` (i = 0)', type: 'number', value: p.d0, min: c128.min, max: c128.max });
        c.push({ key: 'inc', label: '그 뒤 델타 (i ≥ 1, 모두 같은 값)', type: 'number', value: p.inc, min: c128.min, max: c128.max });
      }
      if (p.mode === 'copyRef' || p.mode === 'predRef') {
        var refId = id - p.delta;
        if (refId > 13) { c.push({ key: 'rdc', label: '참조 id ' + refId + '의 DC 계수', type: 'number', value: p.rdc, min: c128.min, max: c128.max, group: '참조 행렬(명시 부호화로 둔 예)' }); }
        c.push({ key: 'rd0', label: '참조 id ' + refId + '의 첫 델타', type: 'number', value: p.rd0, min: c128.min, max: c128.max, group: refId > 13 ? undefined : '참조 행렬(명시 부호화로 둔 예)' });
        c.push({ key: 'rinc', label: '참조의 그 뒤 델타', type: 'number', value: p.rinc, min: c128.min, max: c128.max });
      }
      c.push({ key: 'flat', label: 'm = 16이 되는 조건', value: p.flat, group: '8.7.3 적용', options: [{ value: 'none', label: '없음 — 행렬 적용' }, { value: 'sh0', label: '`sh_explicit_scaling_list_used_flag` = 0' },
        { value: 'ts', label: '`transform_skip_flag` = 1' }, { value: 'lfnst', label: 'LFNST 블록 + `sps_scaling_matrix_for_lfnst_disabled_flag`' },
        { value: 'act', label: 'ACT 색공간 조건(식 위 넷째 줄)' }] });
      return c;
    },
    run: function (p) {
      var id = scalingId(p.pm, p.cIdx, p.w, p.h);
      var o = { id: id, copy: p.mode === 'copy0' || p.mode === 'copyRef' ? 1 : 0, pred: p.mode === 'pred0' || p.mode === 'predRef' ? 1 : 0,
        delta: (p.mode === 'copyRef' || p.mode === 'predRef') ? p.delta : 0, dc: p.dc, d0: p.d0, inc: p.inc, ref: { dc: p.rdc, d0: p.rd0, inc: p.rinc } };
      var sm = scalingMatrix(o);
      var g = mGrid(id, sm.rec, sm.dcRec, p.w, p.h);
      return { id: id, sm: sm, g: g };
    },
    render: function (p, kit, ctx) {
      var o = this.run(p), sm = o.sm, id = o.id, ms = sm.ms, h = '';
      var A = matGridSVG(ctx, sm.rec, ms, ms, ctx.uid + 'sa', 'ScalingMatrixRec[ ' + id + ' ] ' + ms + '×' + ms, null, 300);
      h += '<div class="qf-pair"><figure class="tf-fig"><figcaption>ScalingMatrixRec[ ' + id + ' ] (' + ms + '×' + ms + ')' + (id > 13 ? ' · DC ' + sm.dcRec : '') + '</figcaption>' + A.svg + '</figure>';
      var flat = p.flat !== 'none', W = p.w, H = p.h, show = o.g.grid;
      if (flat) { show = []; for (var x = 0; x < W; x++) { show.push(new Array(H).fill(16)); } }
      var B = matGridSVG(ctx, show, W, H, ctx.uid + 'sb', 'm[ x ][ y ] ' + W + '×' + H, null, 300);
      h += '<figure class="tf-fig"><figcaption>m[ x ][ y ] — ' + W + '×' + H + ' 변환 블록' + (flat ? ' (평탄 16)' : '') + '</figcaption>' + B.svg + '</figure></div>';
      h += '<p class="bt-legend"><span class="bt-lg"><span class="bt-key qf-k-h0"></span>작은 값</span><span class="bt-lg"><span class="bt-key qf-k-h4"></span>큰 값</span><span class="bt-lg">진하기는 그림마다 최솟값..최댓값</span>' + (A.txt ? '' : '<span class="bt-lg">칸이 작아 수는 아래 표에</span>') + '</p>';
      var predTxt = sm.predFrom === '8' ? '모든 원소 8, scalingMatrixDcPred 8 (copy·pred 둘 다 0)' : (sm.predFrom === '16' ? '모든 원소 16, scalingMatrixDcPred 16 (pred_id_delta 0)' :
        'ScalingMatrixRec[ refId = ' + id + ' − ' + p.delta + ' = ' + sm.refId + ' ]' + (sm.refId > 13 ? ', scalingMatrixDcPred = ScalingMatrixDcRec[ ' + (sm.refId - 14) + ' ] = ' + sm.ref.dcRec : ', scalingMatrixDcPred = 참조[ 0 ][ 0 ] = ' + sm.dcPred));
      h += '<h4>① 유도</h4>' + F().kvTable([
        ['id (Table 38)', id + ' — ' + (p.pm === 'intra' ? 'MODE_INTRA' : 'MODE_INTER·IBC') + ', cIdx ' + p.cIdx + ', Max( ' + W + ', ' + H + ' ) = ' + Math.max(W, H)],
        ['matrixSize · log2MatrixSize', ms + ' · ' + o.g.log2MatrixSize],
        ['scalingMatrixPred', predTxt],
        ['ScalingList[ id ][ i ]', (p.mode === 'copy0' || p.mode === 'copyRef') ? '모두 0 (복사 모드)' : '앞 8개: ' + sm.sl.slice(0, 8).join(', ') + (ms * ms > 8 ? ' …' : '') + (id > 25 ? ' (오른쪽 아래 4×4 자리는 델타를 읽지 않고 직전 값 유지)' : '')],
        ['ScalingMatrixRec (식 105)', '( scalingMatrixPred + ScalingList ) & 255 — 대각 스캔 차례로 놓는다'],
        ['DC (식 104 · 1151)', id > 13 ? '( ' + sm.dcPred + ' + ' + ((p.mode === 'copy0' || p.mode === 'copyRef') ? 0 : p.dc) + ' ) & 255 = ' + sm.dcRec + ' → m[ 0 ][ 0 ]' : '— (id ≤ 13은 DC를 따로 두지 않음)'],
        ['m[ x ][ y ] (식 1150)', flat ? '16 (8.7.3의 평탄 조건)' : 'ScalingMatrixRec[ ' + id + ' ][ ( x << ' + o.g.log2MatrixSize + ' ) >> ' + log2(W) + ' ][ ( y << ' + o.g.log2MatrixSize + ' ) >> ' + log2(H) + ' ]']
      ], kit);
      if (sm.bad.length) { h += note(kit, '적합성 조건 위반: ' + sm.bad.slice(0, 3).join(', ') + ' — 행렬 원소와 DC는 0보다 커야 한다(7.4.3.20).'); }
      if (!A.txt || ms <= 8) {
        var rows = [];
        for (var yy = 0; yy < ms; yy++) { var cells = ['y = ' + yy]; for (var xx = 0; xx < ms; xx++) { cells.push(sm.rec[xx][yy]); } rows.push({ cells: cells }); }
        var head = ['']; for (var x2 = 0; x2 < ms; x2++) { head.push('x = ' + x2); }
        h += F().gridTable(head, rows, kit, 'ScalingMatrixRec[ ' + id + ' ][ x ][ y ]', true);
      }
      if (Math.max(W, H) === 64) { h += note(kit, '규격 NOTE: x 또는 y가 31보다 크면(기본 변환이 아니면 15보다 크면) 그 자리 행렬 원소는 영점화될 수 있다.'); }
      return h + chips(kit, R.sl.concat(R.slMap));
    },
    presets: [
      { label: '인트라 Y 16×16 명시', params: { pm: 'intra', cIdx: 0, w: 16, h: 16, mode: 'explicit', dc: 4, d0: 0, inc: 1, flat: 'none' } },
      { label: '인터 Cb 2×2', params: { pm: 'inter', cIdx: 1, w: 2, h: 2, mode: 'explicit', d0: 10, inc: 3, flat: 'none' } },
      { label: '8×32 업샘플', params: { pm: 'intra', cIdx: 0, w: 8, h: 32, mode: 'explicit', dc: 2, d0: 4, inc: 1, flat: 'none' } },
      { label: '참조에서 예측', params: { pm: 'inter', cIdx: 0, w: 16, h: 16, mode: 'predRef', delta: 6, dc: -3, d0: 1, inc: 0, rdc: 0, rd0: 4, rinc: 2, flat: 'none' } },
      { label: '64×64 (id 26)', params: { pm: 'intra', cIdx: 0, w: 64, h: 64, mode: 'explicit', dc: 0, d0: 2, inc: 1, flat: 'none' } },
      { label: '변환 생략 → 16', params: { pm: 'intra', cIdx: 0, w: 8, h: 8, mode: 'explicit', d0: 3, inc: 2, flat: 'ts' } }
    ]
  };
  slEngine.presets.forEach(function (ps) { var d = slEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 6. 배율 곡선 ---------- */

  var curveEngine = {
    side: true,
    defaults: function () { return { bd: 10, qP: 37, rect: 1, dq: 1 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.bd = pick1(p.bd, [8, 10, 12]);
      q.qP = int(p.qP, 0, 63 + 6 * (q.bd - 8));
      q.rect = yn(p.rect); q.dq = yn(p.dq);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'bd', label: 'BitDepth (가로축 끝 63 + QpBdOffset)', value: p.bd, options: opts([8, 10, 12]) },
        { key: 'qP', label: '살펴볼 qP', value: p.qP, options: opts(range(0, 63 + 6 * (p.bd - 8))) },
        { key: 'rect', label: 'rectNonTsFlag = 1 선도 그리기', value: p.rect, options: YN },
        { key: 'dq', label: '종속 양자화(qP + 1) 선도 그리기', value: p.dq, options: YN }
      ];
    },
    render: function (p, kit, ctx) {
      var top = 63 + 6 * (p.bd - 8), px = F().fitWidth(ctx, 620), it = [];
      var ymax = Math.log2(lsOf(top + 1, 1)) + 0.3, ymin = Math.log2(40) - 0.3;
      var Hc = top * 0.55;
      function Y(v) { return Hc - (Math.log2(v) - ymin) / (ymax - ymin) * Hc; }
      it.push({ t: 'rect', x: 0, y: 0, w: top, h: Hc, cls: 'tf-plot' });
      for (var d = 6; d <= top; d += 6) { it.push({ t: 'line', x1: d, y1: 0, x2: d, y2: Hc, cls: 'tf-grid' }); }
      var unit0 = top / F().fitWidth(ctx, 620);
      for (var e = Math.ceil(ymin); e <= ymax; e += 2) {
        it.push({ t: 'line', x1: 0, y1: Y(Math.pow(2, e)), x2: top, y2: Y(Math.pow(2, e)), cls: 'tf-grid' });
        if (Y(Math.pow(2, e)) > 14 * unit0) { it.push({ t: 'text', x: 3 * unit0, y: Y(Math.pow(2, e)) - 8 * unit0, text: String(Math.pow(2, e)), anchor: 'start', cls: 'xf-lab xf-lab-dim' }); }
      }
      function line(fn, cls) { for (var q = 0; q < top; q++) { it.push({ t: 'line', x1: q, y1: Y(fn(q)), x2: q + 1, y2: Y(fn(q + 1)), cls: cls }); } }
      line(function (q) { return lsOf(q, 0); }, 'tf-curve');
      if (p.rect) { line(function (q) { return lsOf(q, 1); }, 'qf-curve2'); }
      if (p.dq) { line(function (q) { return lsOf(q + 1, 0); }, 'qf-curve3'); }
      it.push({ t: 'line', x1: p.qP, y1: 0, x2: p.qP, y2: Hc, cls: 'qf-mark' });
      it.push({ t: 'dot', x: p.qP, y: Y(lsOf(p.qP, 0)), r: 5, cls: 'qf-cur' });
      var unit = top / px;
      it.push({ t: 'text', x: top - 2 * unit, y: Hc - 9 * unit, text: 'qP ' + top, anchor: 'end', cls: 'xf-lab xf-lab-dim' });
      var svg = F().svg({ xMin: -0.5, yMin: -0.5, xMax: top + 0.5, yMax: Hc + 0.5, px: px, label: 'qP에 따른 levelScale << ( qP / 6 ) — 세로는 로그 눈금', items: it, mk: ctx.uid + 'cv' });
      var h = '<div class="xf-fig">' + svg + '<p class="bt-legend"><span class="bt-lg"><span class="bt-key tf-k-dot"></span>levelScale[ 0 ][ qP % 6 ] << ( qP / 6 )</span>' +
        (p.rect ? '<span class="bt-lg"><span class="bt-key qf-k-c2"></span>rectNonTsFlag 1</span>' : '') + (p.dq ? '<span class="bt-lg"><span class="bt-key qf-k-c3"></span>qP + 1 (종속 양자화)</span>' : '') +
        '<span class="bt-lg">세로 로그 눈금, 세로선 6 간격</span></p></div>';
      var rows = [];
      for (var q = Math.max(0, p.qP - 3); q <= Math.min(top, p.qP + 6); q++) { rows.push({ cells: [q, q % 6, LEVEL_SCALE[0][q % 6], Math.floor(q / 6), lsOf(q, 0), lsOf(q, 1)], on: q === p.qP }); }
      h += F().gridTable(['qP', 'qP % 6', 'levelScale[ 0 ]', 'qP / 6', '<< 결과 (rect 0)', '<< 결과 (rect 1)'], rows, kit,
        '규격 식 1153에서 계산한 값 — m과 bdShift를 빼고 본 정수 배율. qP가 6 늘면 둘째 자리 시프트가 1 늘어 두 배가 된다', true);
      h += note(kit, '실제 스케일된 계수는 ( dz × m × 이 값 + bdOffset ) >> bdShift이고, bdShift는 BitDepth·블록 크기·`sh_dep_quant_used_flag`로 정한다(스케일링 계산기 참고). 종속 양자화는 qP + 1로 읽고 bdShift가 1 커진다.');
      return h + chips(kit, R.curve);
    },
    presets: [
      { label: 'qP 37', params: { bd: 10, qP: 37, rect: 1, dq: 1 } },
      { label: 'qP 43 (+6)', params: { bd: 10, qP: 43, rect: 1, dq: 1 } },
      { label: '8비트', params: { bd: 8, qP: 22, rect: 0, dq: 0 } }
    ]
  };

  /* ---------- 마운트 ---------- */

  function section(id, title, lead) {
    return '<section class="if-sec xf-sec" id="' + id + '" aria-labelledby="' + id + '-h"><h3 id="' + id + '-h">' + title + '</h3>' +
      (lead ? '<p class="sub-lead">' + lead + '</p>' : '') + '<div class="xf-mount"></div></section>';
  }

  window.CARD_FIG = {
    calc: calc,
    refs: R,
    mount: function (host, kit) {
      var f = kit.fmt;
      host.innerHTML =
        section('fig-qp', 'QP 유도 계산기', f('예측 QP 입력과 `CuQpDeltaVal`로 QpY·Qp′Y를(식 1120~1122), ChromaQpTable과 PPS·SH·CU 오프셋으로 Qp′Cb·Qp′Cr·Qp′CbCr를(식 1123~1129), 그리고 8.7.3이 실제로 쓰는 qP(ACT 오프셋, 변환 생략 하한)를 계산합니다.')) +
        section('fig-scale', '스케일링 계산기', f('계수 레벨 하나를 8.7.3 식 그대로 스케일합니다 — qP 클리핑, rectNonTsFlag·bdShift, levelScale 배율, m, 반올림 시프트, CoeffMin..CoeffMax 클리핑을 차례로 보입니다.')) +
        section('fig-dq', '종속 양자화 상태 기계 탐색기', f('서브블록 하나의 레벨 열을 넣으면 `residual_coding( )` 재구성 고리처럼 QState를 옮기며 TransCoeffLevel을 만들고(7.3.11.11), 8.7.3의 ( qP + 1 ) 배율로 스케일된 계수까지 냅니다.')) +
        section('fig-sdh', '부호 숨김 판정기', f('계수 서브블록 하나(가장 흔한 4×4)의 레벨을 넣으면 `signHiddenFlag` 조건(첫·마지막 유효 위치 거리 > 3)과 부호를 읽지 않는 자리, 레벨 합의 패리티로 정해지는 부호를 판정합니다.')) +
        section('fig-sl', 'scaling list 보기', f('변환 블록의 predMode·cIdx·크기로 id(Table 38)를 고르고, APS의 부호화 방식(명시·복사·예측)에서 ScalingMatrixRec를 만든 뒤, 블록 크기로 늘리고 DC를 바꾼 m[ x ][ y ]까지 보입니다.')) +
        section('fig-curve', '배율 곡선', f('qP에 따른 정수 배율 levelScale[ rectNonTsFlag ][ qP % 6 ] << ( qP / 6 )을 로그 눈금으로 그립니다. 규격 식 1152·1153에서 계산한 값입니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return {
        qp: P(m[0], qpEngine, kit), scale: P(m[1], scaleEngine, kit), dq: P(m[2], dqEngine, kit),
        sdh: P(m[3], sdhEngine, kit), sl: P(m[4], slEngine, kit), curve: P(m[5], curveEngine, kit)
      };
    }
  };
})();
