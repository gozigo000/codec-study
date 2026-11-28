/* AV2 역양자화 그림 엔진 — 양자화 인덱스와 스텝(7.14.2), 블록 delta q·세그먼트(5.20.5.11·7.14.2), 역양자화 식(7.14.4),
   TCQ 상태 기계(5.20.7.27), parity hiding(5.20.7.27), 양자화 행렬(7.14.4·9.4·5.4.11), qlookup 곡선.
   근거(AV2 v1.0.0): Ac_Qlookup은 7.14.2, Tcq_Next_State는 5.20.7.27, 상수는 3절 표, Quantizer_Matrix·Qm_Offset은 첨부 표(quant.qm.js가 옮김).
   AV2 규격의 배열 초기값은 C 표기라 첫 첨자가 바깥 괄호다. 계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다. 그리기는 assets/interfig.js가 맡는다. */
(function () {
  'use strict';

  /* ---------- 산술 (4.2·4.8) ---------- */

  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function shl(v, n) { return v * Math.pow(2, n); }
  function shr(v, n) { return Math.floor(v / Math.pow(2, n)); }
  function round2(x, n) { return n === 0 ? x : shr(x + Math.pow(2, n - 1), n); }
  function mod2p(x, n) { var m = Math.pow(2, n); return x - Math.floor(x / m) * m; }   // x & ( 2^n − 1 ), x ≥ 0
  function tdiv(a, b) { var q = a / b; return q < 0 ? Math.ceil(q) : Math.floor(q); }

  /* ---------- 규격 표와 상수 ---------- */

  var AC_QLOOKUP = [64, 40, 41, 43, 44, 45, 47, 48, 49, 51, 52, 54, 55, 57, 59, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78];   // 7.14.2
  var TCQ_NEXT = [[0, 4], [4, 0], [1, 5], [5, 1], [6, 2], [2, 6], [7, 3], [3, 7]];                                         // 5.20.7.27
  var K = { MAXQ_8_BITS: 255, MAXQ_OFFSET: 24, QUANT_TABLE_BITS: 3, NUM_CUSTOM_QMS: 15, PHTHRESH: 4, NUM_BASE_LEVELS: 2, COEFF_BASE_RANGE: 3,
    DELTA_DCQUANT_BITS: 5, MAX_SEGMENTS: 16 };
  K.MAXQ_10_BITS = K.MAXQ_8_BITS + 2 * K.MAXQ_OFFSET;
  K.MAXQ_BITS = K.MAXQ_8_BITS + 4 * K.MAXQ_OFFSET;
  K.DELTA_DCQUANT_MAX = 1 << (K.DELTA_DCQUANT_BITS - 2);
  K.DELTA_DCQUANT_MIN = K.DELTA_DCQUANT_MAX - (1 << K.DELTA_DCQUANT_BITS) + 1;
  // TxSize 0..24 (6.19.6.1) — 이름의 가로 × 세로.
  var TX = ['4X4', '8X8', '16X16', '32X32', '64X64', '4X8', '8X4', '8X16', '16X8', '16X32', '32X16', '32X64', '64X32', '4X16', '16X4', '8X32', '32X8',
    '16X64', '64X16', '4X32', '32X4', '8X64', '64X8', '4X64', '64X4'].map(function (n) { var a = n.split('X'); return { name: 'TX_' + n, w: Number(a[0]), h: Number(a[1]) }; });

  function maxQOf(bd) { return bd === 8 ? K.MAXQ_8_BITS : K.MAXQ_10_BITS; }   // Table 6.3

  /* ---------- 1. 양자화 인덱스와 스텝 (7.14.2) ---------- */

  function qlookup(q) { return q < 25 ? AC_QLOOKUP[q] : shl(AC_QLOOKUP[((q - 1) % 24) + 1], Math.floor((q - 1) / 24)); }
  function getQ(qindex, delta, maxQ) {
    if (qindex === 0 && delta <= 0) { return { q: AC_QLOOKUP[0], clamped: null }; }
    var c = clip3(1, maxQ, qindex + delta);
    return { q: qlookup(c), clamped: c };
  }
  // o: base, cur(CurrentQIndex), dqPresent, segActive, data, ignoreDeltaQ, maxQ
  function getQindex(o) {
    if (o.segActive) {
      var q = o.base + o.data;
      if (!o.ignoreDeltaQ && o.dqPresent) { q = o.cur + o.data; }
      return clip3(0, o.maxQ, q);
    }
    if (!o.ignoreDeltaQ && o.dqPresent) { return o.cur; }
    return o.base;
  }

  // p: bd, base, equal, yDcRaw, uvDcRaw, uvAcRaw, yDcOn, uvDcOn, uvAcOn, dYdc, dUdc, dUac, dVdc, dVac, diffUv,
  //    segOn, data, dqPresent, res, deltas[]
  function deriveQ(p) {
    var r = { maxQ: maxQOf(p.bd) };
    // 시퀀스 수준(5.4.8)
    r.baseYDc = p.equal ? 0 : K.DELTA_DCQUANT_MIN + p.yDcRaw;
    r.baseUVAc = K.DELTA_DCQUANT_MIN + p.uvAcRaw;
    r.baseUVDc = p.equal ? r.baseUVAc : K.DELTA_DCQUANT_MIN + p.uvDcRaw;
    var yDcOn = p.equal ? 0 : p.yDcOn, uvDcOn = p.equal ? 0 : p.uvDcOn;
    // 프레임 수준(5.18.6.1)
    r.dYdc = yDcOn ? p.dYdc : 0;
    r.dUdc = uvDcOn ? p.dUdc : 0;
    r.dUac = p.uvAcOn ? p.dUac : 0;
    if (p.equal) { r.dUdc = r.dUac; }
    if (p.diffUv) {
      r.dVdc = uvDcOn ? p.dVdc : 0; r.dVac = p.uvAcOn ? p.dVac : 0;
      if (p.equal) { r.dVdc = r.dVac; }
    } else { r.dVdc = r.dUdc; r.dVac = r.dUac; }
    // 블록 수준(5.20.5.11) — 슈퍼블록마다 첫 블록에서 하나씩
    r.dqPresent = p.base > 0 ? p.dqPresent : 0;
    r.trail = [];
    var cur = p.base;
    if (r.dqPresent) {
      p.deltas.forEach(function (d) {
        if (d !== 0) { cur = clip3(1, r.maxQ, cur + shl(d, p.res)); }
        cur = clip3(1, r.maxQ, cur);
        r.trail.push(cur);
      });
    }
    r.cur = cur;
    var o = { base: p.base, cur: cur, dqPresent: r.dqPresent, segActive: !!p.segOn, data: p.data, maxQ: r.maxQ };
    r.qindex = getQindex(Object.assign({ ignoreDeltaQ: 0 }, o));
    r.qindexLossless = getQindex(Object.assign({ ignoreDeltaQ: 1 }, o));
    // 성분별 DC·AC (get_dc_quant·get_ac_quant)
    r.deltas = { Y: [r.dYdc + r.baseYDc, 0], U: [r.dUdc + r.baseUVDc, r.dUac + r.baseUVAc], V: [r.dVdc + r.baseUVDc, r.dVac + r.baseUVAc] };
    r.q = {};
    ['Y', 'U', 'V'].forEach(function (pl) { r.q[pl] = [getQ(r.qindex, r.deltas[pl][0], r.maxQ), getQ(r.qindex, r.deltas[pl][1], r.maxQ)]; });
    // LosslessArray (5.18.2)
    r.lossless = r.qindexLossless === 0 && r.dqPresent === 0 && r.dYdc + r.baseYDc <= 0 && r.dUdc + r.baseUVDc <= 0 && r.dVdc + r.baseUVDc <= 0 &&
      r.dUac + r.baseUVAc <= 0 && r.dVac + r.baseUVAc <= 0;
    return r;
  }

  /* ---------- 2. 역양자화 식 (7.14.4) ---------- */

  // p: qc, q, txIdx, plane, allowTcq, cls('2d'|'h'|'v'), idtx, useFsc, lossless, qmOn, m, bd
  function dequant(p) {
    var t = TX[p.txIdx], r = {};
    r.tw = Math.min(32, t.w); r.th = Math.min(32, t.h);
    r.pels = t.w * t.h;
    r.shift0 = (r.pels > 256 ? 1 : 0) + (r.pels > 1024 ? 1 : 0);
    r.tcqShift = (p.allowTcq && p.plane === 0 && !p.lossless && p.cls === '2d' && !p.useFsc) ? 1 : 0;
    r.shift = r.shift0 + r.tcqShift;
    r.dqDenom = 1 << r.shift;
    r.useQm = !!(p.qmOn && !p.idtx && p.cls === '2d');
    r.q2 = r.useQm ? round2(p.q * p.m, 5) : p.q;
    r.sign = p.qc < 0 ? -1 : 1;
    r.dqHigh = Math.abs(p.qc) * r.q2;
    r.masked = mod2p(r.dqHigh, 24);
    r.dq = round2(r.masked, K.QUANT_TABLE_BITS);
    r.dq2 = r.sign * Math.floor(r.dq / r.dqDenom);
    r.lim = shl(1, 7 + p.bd);
    r.out = clip3(-r.lim, r.lim - 1, r.dq2);
    return r;
  }

  /* ---------- 3. TCQ (5.20.7.27 둘째 고리) ---------- */

  // quants: 처리 차례(c = eob − 1 → 0)의 read_quant 결과(부호 포함). 0도 상태를 옮긴다.
  function tcqRun(quants) {
    var s = 0, steps = [];
    quants.forEach(function (v) {
      var a = Math.abs(v), q0 = (s >> 1) & 1, next = TCQ_NEXT[s][a & 1];
      var out = a > 0 ? a * 2 - q0 : 0;
      steps.push({ state: s, q0: q0, abs: a, sign: v < 0 ? -1 : 1, parity: a & 1, quant: (v < 0 ? -1 : 1) * out, next: next });
      s = next;
    });
    return { steps: steps, end: s };
  }

  /* ---------- 4. parity hiding (5.20.7.27) ---------- */

  // levels: 첫 고리의 level(스캔 c = 1 … eob − 1). quant0: c = 0 자리 read_quant 결과. flags: allow, lossless, plane, idtx.
  function parityHide(levels, quant0, f) {
    var r = { on: !!(f.allow && !f.lossless && f.plane === 0 && !f.idtx), numNz: 0, sum: 0, rows: [] };
    var cap = K.NUM_BASE_LEVELS + K.COEFF_BASE_RANGE + 1;
    levels.forEach(function (lv, i) {
      var bit = Math.min(lv, cap) & 1;
      if (r.on) { r.sum ^= bit; if (lv !== 0) { r.numNz += 1; } }
      r.rows.push({ c: i + 1, level: lv, capped: Math.min(lv, cap), bit: bit });
    });
    r.cap = cap;
    r.hidden = r.on && r.numNz >= K.PHTHRESH;
    r.maxLevel0 = r.hidden ? K.NUM_BASE_LEVELS + 1 : null;
    r.dc = r.hidden ? 2 * quant0 + r.sum : quant0;
    r.signRead = quant0 !== 0 || (r.hidden && r.sum > 0);
    return r;
  }

  /* ---------- 5. 양자화 행렬 (7.14.4·9.4) ---------- */

  function qmTable(level, chroma) {
    var Q = window.AV2_QM, s = Q.qm[level][chroma ? 1 : 0], a = new Array(3600);
    for (var k = 0; k < 3600; k++) { a[k] = parseInt(s.substr(2 * k, 2), 16); }
    return a;
  }
  // 변환 크기 txIdx의 행렬 — 행 i(세로) × 열 j(가로), 값 = Quantizer_Matrix[ 수준 ][ 평면 ][ Qm_Offset + i × tw + j ].
  function qmMatrix(level, chroma, txIdx) {
    var t = TX[txIdx], tw = Math.min(32, t.w), th = Math.min(32, t.h), off = window.AV2_QM.off[txIdx], a = qmTable(level, chroma), m = [];
    for (var i = 0; i < th; i++) { m.push(a.slice(off + i * tw, off + i * tw + tw)); }
    return { tw: tw, th: th, off: off, m: m, all: a };
  }
  // 9.4.2(참고) 유도 — 기본 크기 32×32·32×16·16×32에서 솎아 만든 값.
  function qmDerive(all, tw, th) {
    var fw, fh, base;
    if (tw === th) { fw = 32; fh = 32; base = window.AV2_QM.off[3]; } else if (tw > th) { fw = 32; fh = 16; base = window.AV2_QM.off[10]; } else { fw = 16; fh = 32; base = window.AV2_QM.off[9]; }
    var rW = fw / tw, rH = fh / th, pW = tdiv(rW + 1, 2) - 1, pH = tdiv(rH + 1, 2) - 1, m = [];
    for (var i = 0; i < th; i++) { var row = []; for (var j = 0; j < tw; j++) { row.push(all[base + (rH * i + pH) * fw + rW * j + pW]); } m.push(row); }
    return { m: m, fw: fw, fh: fh, rW: rW, rH: rH, pW: pW, pH: pH };
  }
  // 사용자 정의 행렬을 쓸 때 고르는 칸(7.14.4) — tw·th ≤ 8.
  function userQmPick(tw, th, i, j) {
    if (tw < th) { return { t: 2, i: i, j: j }; }
    if (tw > th) { return { t: 1, i: i, j: j }; }
    return { t: 0, i: Math.floor(i * 8 / th), j: Math.floor(j * 8 / tw) };
  }

  var calc = { clip3: clip3, round2: round2, qlookup: qlookup, getQ: getQ, getQindex: getQindex, deriveQ: deriveQ, dequant: dequant, tcqRun: tcqRun,
    parityHide: parityHide, qmMatrix: qmMatrix, qmDerive: qmDerive, userQmPick: userQmPick, maxQOf: maxQOf, AC_QLOOKUP: AC_QLOOKUP, TCQ_NEXT: TCQ_NEXT, K: K, TX: TX };

  /* ---------- 근거 칩 ---------- */

  var SYM = 'Symbols', DQF = 'Dequantization functions', DQ = 'Dequantization process', RC = 'Reconstruct process', CO = 'Coefficients syntax', RQ = 'Read quantized coefficient syntax';
  var SQ = 'Sequence transform quant entropy config syntax', FH = 'Frame header info syntax', QP = 'Quantization params syntax', DQS = 'Quantizer index delta syntax';
  var QMT = 'Quantizer matrix tables', DER = 'Derivation process (Informative)', UQ = 'User defined QM syntax', CDF = 'Cdf selection process', MATH = 'Mathematical functions';
  var R = {
    q: [['7.14.2', DQF, 22920, 'qlookup'], ['7.14.2', DQF, 22924, 'Ac_Qlookup'], ['7.14.2', DQF, 22932, 'Ac_Qlookup'], ['7.14.2', DQF, 22943, 'qindex'], ['7.14.2', DQF, 22946, 'MaxQ'],
      ['7.14.2', DQF, 22953, 'SEG_LVL_ALT_Q'], ['7.14.2', DQF, 22957, 'CurrentQIndex'], ['7.14.2', DQF, 22966, 'BaseYDcDeltaQ'], ['7.14.2', DQF, 22973, 'BaseUVAcDeltaQ'],
      ['5.4.8', SQ, 1932, 'DELTA_DCQUANT_MIN'], ['3', SYM, 591, 'DELTA_DCQUANT_MIN'], ['5.18.6.1', QP, 4336, 'base_q_idx'], ['3', SYM, 704, 'MAXQ_10_BITS'],
      ['5.20.5.11', DQS, 7464, 'CurrentQIndex'], ['5.18.2', FH, 3843, 'LosslessArray']],
    dq: [['7.14.4', DQ, 23025, 'shift'], ['7.14.4', DQ, 23028, 'allow_tcq'], ['7.14.4', DQ, 23045, 'useQm'], ['7.14.4', DQ, 23074, 'Round2'], ['7.14.4', DQ, 23079, 'dqHigh'],
      ['7.14.4', DQ, 23080, 'QUANT_TABLE_BITS'], ['7.14.4', DQ, 23081, 'dqDenom'], ['7.14.4', DQ, 23082, 'Clip3'], ['3', SYM, 791, 'QUANT_TABLE_BITS'], ['4.8', MATH, 981, 'Round2']],
    tcq: [['5.20.7.27', CO, 9639, 'useTcq'], ['5.20.7.27', CO, 9705, 'Tcq_Next_State'], ['5.20.7.27', CO, 9719, 'tcqState'], ['5.20.7.27', CO, 9763, 'q0'],
      ['5.20.7.27', CO, 9766, 'quant'], ['5.20.7.27', CO, 9829, 'Tcq_Next_State'], ['7.14.4', DQ, 23028, 'allow_tcq']],
    tcqParse: [['5.20.7.28', RQ, 9846, 'allowTcq'], ['5.20.7.28', RQ, 9873, 'allowTcq'], ['8.3.2', CDF, 27633, 'tcqState']],
    ph: [['5.20.7.27', CO, 9634, 'parityHiding'], ['5.20.7.27', CO, 9709, 'sumAbs1'], ['5.20.7.27', CO, 9713, 'PHTHRESH'], ['5.20.7.27', CO, 9724, 'isHidden'],
      ['5.20.7.27', CO, 9751, 'maxLevel'], ['5.20.7.27', CO, 9756, 'sumAbs1'], ['3', SYM, 787, 'PHTHRESH'], ['5.18.2', FH, 3876, 'allow_tcq']],
    qm: [['7.14.4', DQ, 23036, 'qm_y'], ['7.14.4', DQ, 23043, 'SegQMLevel'], ['7.14.4', DQ, 23045, 'IDTX'], ['7.14.4', DQ, 23046, 'QmDataPresent'], ['7.14.4', DQ, 23066, 'qi'],
      ['7.14.4', DQ, 23071, 'Quantizer_Matrix'], ['9.4.1', 'General', 28551, 'Quantizer_Matrix'], ['9.4.2', DER, 28567, 'fundamental'], ['9.4.2', DER, 28587, 'derivedMatrix'],
      ['9.4.3', 'quantizer_matrix.h', 28003, 'Quantizer_Matrix', 'av2tables'], ['9.4.3', 'qm_offset.h', 27990, 'Qm_Offset', 'av2tables'], ['5.4.11', UQ, 2087, 'Fundamental_Tx_Size']],
    curve: [['7.14.2', DQF, 22924, 'Ac_Qlookup'], ['7.14.2', DQF, 22932, 'Ac_Qlookup'], ['3', SYM, 703, 'MAXQ_8_BITS'], ['3', SYM, 704, 'MAXQ_10_BITS']]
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
  function parseList(s, maxN, lo, hi) {
    var out = [];
    String(s).split(/[\s,;]+/).forEach(function (t) {
      if (t === '' || out.length >= maxN) { return; }
      var v = Number(t.replace('−', '-'));
      if (isFinite(v)) { out.push(clip3(lo, hi, Math.round(v))); }
    });
    return out;
  }
  function pm(v) { return v < 0 ? '− ' + (-v) : '+ ' + v; }
  function heatCls(v, lo, hi) { var t = hi > lo ? (v - lo) / (hi - lo) : 0.5; return Math.round(t * 4); }
  var TXOPTS = TX.map(function (t, i) { return { value: i, label: t.name + ' (' + t.w + '×' + t.h + ')' }; });

  /* ---------- 1. 양자화 인덱스 계산기 ---------- */

  var qpEngine = {
    side: true,
    defaults: function () {
      return { bd: 10, base: 120, equal: 0, yDcRaw: 23, uvDcRaw: 20, uvAcRaw: 20, yDcOn: 1, uvDcOn: 0, uvAcOn: 1, dYdc: -6, dUdc: 0, dUac: 4, dVdc: 0, dVac: 0, diffUv: 0,
        segOn: 0, data: 0, dqPresent: 1, res: 1, deltas: '3, -2, 5', plane: 'Y' };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.bd = pick1(p.bd, [10, 8]);
      q.base = int(p.base, 0, q.bd === 8 ? 255 : 511);
      ['equal', 'yDcOn', 'uvDcOn', 'uvAcOn', 'diffUv', 'segOn', 'dqPresent'].forEach(function (k) { q[k] = yn(p[k]); });
      ['yDcRaw', 'uvDcRaw', 'uvAcRaw'].forEach(function (k) { q[k] = int(p[k], 0, 31); });
      ['dYdc', 'dUdc', 'dUac', 'dVdc', 'dVac'].forEach(function (k) { q[k] = int(p[k], -64, 63); });
      q.data = int(p.data, -K.MAXQ_BITS, K.MAXQ_BITS);
      q.res = int(p.res, 0, 3);
      var l = parseList(p.deltas, 12, -200, 200);
      q.deltas = l.join(', ');
      q.plane = pickS(p.plane, ['Y', 'U', 'V']);
      return q;
    },
    controls: function (p) {
      var raw = opts(range(0, 31)), d7 = opts(range(-64, 63));
      var c = [
        { key: 'bd', label: 'BitDepth (MaxQ — 8비트 255, 10비트 303)', value: p.bd, options: [{ value: 10, label: '10 (bit_depth_idc 0)' }, { value: 8, label: '8 (bit_depth_idc 1)' }], group: '프레임 기준' },
        { key: 'base', label: '`base_q_idx` (f(' + (p.bd === 8 ? 8 : 9) + '))', type: 'number', value: p.base, min: 0, max: p.bd === 8 ? 255 : 511 },
        { key: 'equal', label: '`equal_ac_dc_q`', value: p.equal, options: YN, group: '시퀀스 수준 오프셋 (5.4.8)' }
      ];
      if (!p.equal) { c.push({ key: 'yDcRaw', label: '`base_y_dc_delta_q` (→ −23 + 값)', value: p.yDcRaw, options: raw }); c.push({ key: 'uvDcRaw', label: '`base_uv_dc_delta_q`', value: p.uvDcRaw, options: raw }); }
      c.push({ key: 'uvAcRaw', label: '`base_uv_ac_delta_q`', value: p.uvAcRaw, options: raw });
      if (!p.equal) { c.push({ key: 'yDcOn', label: '`y_dc_delta_q_enabled`', value: p.yDcOn, options: YN }); c.push({ key: 'uvDcOn', label: '`uv_dc_delta_q_enabled`', value: p.uvDcOn, options: YN }); }
      c.push({ key: 'uvAcOn', label: '`uv_ac_delta_q_enabled`', value: p.uvAcOn, options: YN });
      if (!p.equal && p.yDcOn) { c.push({ key: 'dYdc', label: 'DeltaQYDc (`delta_q`, su(7))', value: p.dYdc, options: d7, group: '프레임 수준 delta (5.18.6.1)' }); }
      if (!p.equal && p.uvDcOn) { c.push({ key: 'dUdc', label: 'DeltaQUDc', value: p.dUdc, options: d7, group: (!p.equal && p.yDcOn) ? undefined : '프레임 수준 delta (5.18.6.1)' }); }
      if (p.uvAcOn) { c.push({ key: 'dUac', label: 'DeltaQUAc', value: p.dUac, options: d7, group: ((!p.equal && (p.yDcOn || p.uvDcOn))) ? undefined : '프레임 수준 delta (5.18.6.1)' }); }
      c.push({ key: 'diffUv', label: '`diff_uv_delta` (`separate_uv_delta_q` = 1일 때)', value: p.diffUv, options: YN });
      if (p.diffUv && !p.equal && p.uvDcOn) { c.push({ key: 'dVdc', label: 'DeltaQVDc', value: p.dVdc, options: d7 }); }
      if (p.diffUv && p.uvAcOn) { c.push({ key: 'dVac', label: 'DeltaQVAc', value: p.dVac, options: d7 }); }
      c.push({ key: 'segOn', label: '세그먼트 SEG_LVL_ALT_Q 켜짐', value: p.segOn, options: YN, group: '세그먼트 · 블록 delta' });
      if (p.segOn) { c.push({ key: 'data', label: 'FeatureData[ segment_id ][ SEG_LVL_ALT_Q ]', type: 'number', value: p.data, min: -K.MAXQ_BITS, max: K.MAXQ_BITS }); }
      c.push({ key: 'dqPresent', label: '`delta_q_present`', value: p.base > 0 ? p.dqPresent : 0, options: p.base > 0 ? YN : [{ value: 0, label: '0 (`base_q_idx` = 0이면 읽지 않음)' }] });
      if (p.dqPresent && p.base > 0) {
        c.push({ key: 'res', label: '`delta_q_res` (왼쪽 시프트)', value: p.res, options: opts([0, 1, 2, 3]) });
        c.push({ key: 'deltas', label: 'reducedDeltaQIndex 열 — 슈퍼블록마다 하나(최대 12)', type: 'text', value: p.deltas, note: '부호 붙은 델타 값. 0은 읽지 않은 슈퍼블록과 같다.' });
      }
      c.push({ key: 'plane', label: '평면', value: p.plane, options: [{ value: 'Y', label: 'Y (0)' }, { value: 'U', label: 'U (1)' }, { value: 'V', label: 'V (2)' }], group: '결과' });
      return c;
    },
    run: function (p) {
      return deriveQ({ bd: p.bd, base: p.base, equal: p.equal, yDcRaw: p.yDcRaw, uvDcRaw: p.uvDcRaw, uvAcRaw: p.uvAcRaw, yDcOn: p.yDcOn, uvDcOn: p.uvDcOn, uvAcOn: p.uvAcOn,
        dYdc: p.dYdc, dUdc: p.dUdc, dUac: p.dUac, dVdc: p.dVdc, dVac: p.dVac, diffUv: p.diffUv, segOn: p.segOn, data: p.data, dqPresent: p.dqPresent, res: p.res,
        deltas: parseList(p.deltas, 12, -200, 200) });
    },
    render: function (p, kit) {
      var r = this.run(p), h = '';
      function qtxt(g, idx, d) {
        if (g.clamped === null) { return 'get_q( ' + idx + ', ' + d + ' ) → qindex 0 · delta ≤ 0 → Ac_Qlookup[ 0 ] = 64'; }
        return 'get_q( ' + idx + ', ' + d + ' ) → Clip3( 1, ' + r.maxQ + ', ' + (idx + d) + ' ) = ' + g.clamped + ' → qlookup = ' + g.q;
      }
      h += '<h4>① 오프셋</h4>' + F().kvTable([
        ['BaseYDcDeltaQ · BaseUVDcDeltaQ · BaseUVAcDeltaQ', r.baseYDc + ' · ' + r.baseUVDc + ' · ' + r.baseUVAc + (p.equal ? ' (`equal_ac_dc_q`: Y DC 0, UV DC = UV AC)' : '')],
        ['DeltaQYDc · DeltaQUDc · DeltaQUAc', r.dYdc + ' · ' + r.dUdc + ' · ' + r.dUac],
        ['DeltaQVDc · DeltaQVAc', r.dVdc + ' · ' + r.dVac + (p.diffUv ? '' : ' (`diff_uv_delta` 0 → U 값)')]
      ], kit);
      var trail = r.dqPresent ? (r.trail.length ? r.trail.join(' → ') : '—') : '`delta_q_present` 0 — 쓰지 않음';
      var how = p.segOn ? (r.dqPresent ? 'CurrentQIndex + FeatureData = ' + r.cur + ' ' + pm(p.data) : '`base_q_idx` + FeatureData = ' + p.base + ' ' + pm(p.data)) + ' → Clip3( 0, ' + r.maxQ + ', · )' :
        (r.dqPresent ? 'CurrentQIndex' : '`base_q_idx`');
      h += '<h4>② 블록의 qindex (get_qindex( 0, segment_id ))</h4>' + F().kvTable([
        ['MaxQ', String(r.maxQ)],
        ['CurrentQIndex (슈퍼블록마다)', p.base + ' → ' + trail + (r.dqPresent ? ' (각각 Clip3( 1, MaxQ, 앞 값 + ( 델타 << ' + p.res + ' ) ))' : '')],
        ['qindex', how + ' = ' + r.qindex]
      ], kit);
      var d = r.deltas[p.plane];
      h += '<h4>③ 스텝 (' + p.plane + ' 평면)</h4>' + F().kvTable([
        ['DC 델타', String(d[0])],
        ['get_dc_quant', qtxt(r.q[p.plane][0], r.qindex, d[0])],
        ['AC 델타', String(d[1])],
        ['get_ac_quant', qtxt(r.q[p.plane][1], r.qindex, d[1])]
      ], kit);
      h += F().gridTable(['평면', 'DC 델타', 'DC 스텝', 'AC 델타', 'AC 스텝'], ['Y', 'U', 'V'].map(function (pl) {
        return { cells: [pl, r.deltas[pl][0], r.q[pl][0].q, r.deltas[pl][1], r.q[pl][1].q], on: pl === p.plane };
      }), kit, '세 평면의 스텝 — qlookup 값(역양자화 식은 이 값을 곱한 뒤 Round2( ·, 3 ))', true);
      h += note(kit, 'LosslessArray[ segment_id ] = ' + (r.lossless ? '1 — get_qindex( 1, · ) = 0이고 `delta_q_present` 0이며 DC·AC 델타 합이 모두 0 이하라 이 세그먼트는 무손실이다.' :
        '0 (조건: get_qindex( 1, · ) = 0, `delta_q_present` = 0, 다섯 DC·AC 델타 합 ≤ 0 — 지금 get_qindex( 1, · ) = ' + r.qindexLossless + ')'));
      return h + chips(kit, R.q);
    },
    presets: [
      { label: '기본', params: {} },
      { label: '같은 AC·DC', params: { equal: 1, uvAcRaw: 23, uvAcOn: 0, dqPresent: 0 } },
      { label: '세그먼트 −40', params: { segOn: 1, data: -40, dqPresent: 0 } },
      { label: '델타 누적 · 끝 잘림', params: { base: 290, dqPresent: 1, res: 2, deltas: '5, 5, -20' } },
      { label: '무손실 세그먼트', params: { base: 60, segOn: 1, data: -255, dqPresent: 0, yDcRaw: 0, uvDcRaw: 0, uvAcRaw: 0, yDcOn: 0, uvDcOn: 0, uvAcOn: 0 } },
      { label: '8비트 끝', params: { bd: 8, base: 255, dqPresent: 0, yDcOn: 0, uvAcOn: 0, uvAcRaw: 23 } }
    ]
  };
  qpEngine.presets.forEach(function (ps) { var d = qpEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 2. 역양자화 계산기 ---------- */

  var dqEngine = {
    side: true,
    defaults: function () { return { qc: 5, qsrc: 'idx', qindex: 120, qdelta: 0, q: 400, txIdx: 3, plane: 0, cls: '2d', idtx: 0, allowTcq: 0, useFsc: 0, lossless: 0, qmOn: 0, m: 32, bd: 10 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.bd = pick1(p.bd, [10, 8]);
      q.qc = int(p.qc, -1048575, 1048575);
      q.qsrc = pickS(p.qsrc, ['idx', 'raw']);
      q.qindex = int(p.qindex, 0, maxQOf(q.bd)); q.qdelta = int(p.qdelta, -64, 64);
      q.q = int(p.q, 1, 2000000);
      q.txIdx = int(p.txIdx, 0, 24); q.plane = pick1(p.plane, [0, 1, 2]);
      q.cls = pickS(p.cls, ['2d', 'h', 'v']);
      ['idtx', 'allowTcq', 'useFsc', 'lossless', 'qmOn'].forEach(function (k) { q[k] = yn(p[k]); });
      if (q.cls !== '2d') { q.idtx = 0; }
      if (!q.idtx || q.plane !== 0) { q.useFsc = 0; }
      // 무손실 세그먼트는 SegQMLevel 15라 행렬을 쓰지 않는다.
      if (q.lossless) { q.qsrc = 'idx'; q.qindex = 0; q.qdelta = 0; q.qmOn = 0; }
      q.m = int(p.m, 1, 255);
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'qc', label: 'Quant[ pos ] (부호 포함, TCQ면 이미 2 × quant − q0)', type: 'number', value: p.qc, min: -1048575, max: 1048575, group: '계수와 스텝' },
        { key: 'qsrc', label: '스텝 q', value: p.qsrc, options: [{ value: 'idx', label: 'qindex·델타로 get_q' }, { value: 'raw', label: 'q 직접' }] }
      ];
      if (p.qsrc === 'idx') {
        c.push({ key: 'qindex', label: 'qindex (get_qindex 결과)', type: 'number', value: p.qindex, min: 0, max: maxQOf(p.bd) });
        c.push({ key: 'qdelta', label: 'DC·AC 델타 합', type: 'number', value: p.qdelta, min: -64, max: 64 });
      } else {
        c.push({ key: 'q', label: 'q', type: 'number', value: p.q, min: 1, max: 2000000 });
      }
      c.push({ key: 'txIdx', label: 'txSz', value: p.txIdx, options: TXOPTS, group: '변환 블록' });
      c.push({ key: 'plane', label: 'plane', value: p.plane, options: [{ value: 0, label: '0 (Y)' }, { value: 1, label: '1 (U)' }, { value: 2, label: '2 (V)' }] });
      c.push({ key: 'cls', label: 'get_tx_class( PlaneTxType )', value: p.cls, options: [{ value: '2d', label: 'TX_CLASS_2D (V_*·H_* 아닌 유형, IDTX 포함)' }, { value: 'h', label: 'TX_CLASS_HORIZ (H_*)' }, { value: 'v', label: 'TX_CLASS_VERT (V_*)' }] });
      if (p.cls === '2d') { c.push({ key: 'idtx', label: 'PlaneTxType = IDTX', value: p.idtx, options: YN }); }
      if (p.idtx && p.plane === 0) { c.push({ key: 'useFsc', label: 'useFsc (`enable_fsc` && IDTX && 루마 && (`fsc_mode` || 인터))', value: p.useFsc, options: YN }); }
      c.push({ key: 'allowTcq', label: '`allow_tcq`', value: p.allowTcq, options: YN, group: '도구' });
      c.push({ key: 'lossless', label: 'Lossless', value: p.lossless, options: YN, note: '1이면 qindex 0 · 델타 0, 행렬 없음(SegQMLevel 15)으로 둔다.' });
      c.push({ key: 'qmOn', label: '`using_qmatrix`이고 segLvl < 15', value: p.qmOn, options: YN });
      if (p.qmOn) { c.push({ key: 'm', label: '행렬 값 m (32가 평탄)', type: 'number', value: p.m, min: 1, max: 255 }); }
      c.push({ key: 'bd', label: 'BitDepth', value: p.bd, options: opts([10, 8]) });
      return c;
    },
    render: function (p, kit) {
      var q = p.qsrc === 'idx' ? getQ(p.qindex, p.qdelta, maxQOf(p.bd)).q : p.q;
      var r = dequant({ qc: p.qc, q: q, txIdx: p.txIdx, plane: p.plane, allowTcq: p.allowTcq, cls: p.cls, idtx: p.idtx, useFsc: p.useFsc, lossless: p.lossless, qmOn: p.qmOn, m: p.m, bd: p.bd });
      var t = TX[p.txIdx];
      var h = '<h4>① 나눗수 dqDenom</h4>' + F().kvTable([
        ['tw × th (계수 영역)', 'Min( 32, ' + t.w + ' ) × Min( 32, ' + t.h + ' ) = ' + r.tw + ' × ' + r.th],
        ['pels', t.w + ' × ' + t.h + ' = ' + r.pels],
        ['shift', '( pels > 256 ) + ( pels > 1024 ) = ' + r.shift0 + (r.tcqShift ? ' + 1 (TCQ: `allow_tcq` · 루마 · 무손실 아님 · TX_CLASS_2D · FSC 아님)' : (p.allowTcq ? ' (TCQ 조건 불충족 — +1 없음)' : ''))],
        ['dqDenom', '1 << ' + r.shift + ' = ' + r.dqDenom]
      ], kit);
      h += '<h4>② 스텝과 행렬</h4>' + F().kvTable([
        ['q', p.qsrc === 'idx' ? 'get_q( ' + p.qindex + ', ' + p.qdelta + ' ) = ' + q : String(q)],
        ['useQm', r.useQm ? '1' : '0' + (p.qmOn && (p.idtx || p.cls !== '2d') ? ' (PlaneTxType ≥ IDTX)' : '')],
        ['q2', r.useQm ? 'Round2( ' + q + ' × ' + p.m + ', 5 ) = ' + r.q2 : 'q = ' + r.q2]
      ], kit);
      h += '<h4>③ Dequant</h4>' + F().kvTable([
        ['dqHigh', '|' + p.qc + '| × ' + r.q2 + ' = ' + r.dqHigh],
        ['dq', 'Round2( dqHigh & 0xFFFFFF, 3 ) = Round2( ' + r.masked + ', 3 ) = ' + r.dq + (r.masked !== r.dqHigh ? ' — 24비트 밖이 버려짐' : '')],
        ['dq2', (r.sign < 0 ? '−' : '') + '( ' + r.dq + ' / ' + r.dqDenom + ' ) = ' + r.dq2],
        ['Dequant[ i ][ j ]', 'Clip3( −2^( 7 + ' + p.bd + ' ), 2^( 7 + ' + p.bd + ' ) − 1, ' + r.dq2 + ' ) = ' + r.out + (r.out !== r.dq2 ? ' — 잘림' : '')]
      ], kit);
      if (p.lossless) { h += note(kit, '무손실: q = Ac_Qlookup[ 0 ] = 64라 dq = Round2( |Quant| × 64, 3 ) = |Quant| × 8. 역변환 과정이 이 값을 줄여 쓴다(역변환 카드).'); }
      if (r.useQm && p.m === 32) { h += note(kit, 'm = 32면 Round2( q × 32, 5 ) = q — 행렬 값 32가 평탄이다.'); }
      return h + chips(kit, R.dq);
    },
    presets: [
      { label: '32×32 기본', params: { qc: 5, qsrc: 'idx', qindex: 120, qdelta: 0, txIdx: 3 } },
      { label: '64×32 큰 블록', params: { qc: 5, qsrc: 'idx', qindex: 120, txIdx: 12 } },
      { label: 'TCQ 켜짐', params: { qc: 9, qsrc: 'idx', qindex: 120, txIdx: 1, allowTcq: 1 } },
      { label: 'IDTX FSC', params: { qc: 9, qsrc: 'idx', qindex: 120, txIdx: 1, allowTcq: 1, cls: '2d', idtx: 1, useFsc: 1 } },
      { label: '행렬 m 48', params: { qc: 5, qsrc: 'idx', qindex: 120, txIdx: 1, qmOn: 1, m: 48 } },
      { label: '무손실', params: { qc: -7, txIdx: 0, lossless: 1 } },
      { label: '24비트 마스크', params: { qc: 100000, qsrc: 'raw', q: 400, txIdx: 0 } }
    ]
  };
  dqEngine.presets.forEach(function (ps) { var d = dqEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 3. TCQ 상태 기계 탐색기 ---------- */

  function trellisSVG(ctx, nS, trans, steps, uid, labels) {
    var N = steps.length, px = F().fitWidth(ctx, 620), it = [];
    var W = Math.max(N, 4), xs = function (i) { return 1 + i; }, ys = function (s) { return 0.9 + s * 0.6; };
    var Hc = ys(nS - 1) + 0.45;
    for (var i = 0; i < N; i++) { for (var s = 0; s < nS; s++) { for (var k = 0; k < 2; k++) { it.push({ t: 'line', x1: xs(i), y1: ys(s), x2: xs(i + 1), y2: ys(trans[s][k]), cls: 'qf-edge' }); } } }
    steps.forEach(function (st, i2) { it.push({ t: 'arrow', x1: xs(i2), y1: ys(st.state), x2: xs(i2 + 1), y2: ys(st.next), cls: st.parity ? 'qf-path1' : 'qf-path0' }); });
    for (var c = 0; c <= N; c++) { for (var s2 = 0; s2 < nS; s2++) { it.push({ t: 'dot', x: xs(c), y: ys(s2), r: 3, cls: 'qf-node' }); } }
    it.push({ t: 'dot', x: xs(0), y: ys(steps.length ? steps[0].state : 0), r: 6, cls: 'qf-cur' });
    steps.forEach(function (st, i3) { it.push({ t: 'dot', x: xs(i3 + 1), y: ys(st.next), r: 6, cls: 'qf-cur' }); });
    for (var s3 = 0; s3 < nS; s3++) { it.push({ t: 'text', x: 0.35, y: ys(s3), text: String(s3), anchor: 'middle', cls: 'xf-lab xf-lab-dim' }); }
    var big = px / (W + 1) >= 30;
    steps.forEach(function (st, i4) { if (big || N <= 10) { it.push({ t: 'text', x: (xs(i4) + xs(i4 + 1)) / 2, y: 0.32, text: labels[i4], s: N > 10 ? 0.93 : 1 }); } });
    return F().svg({ xMin: 0, yMin: 0, xMax: W + 1.2, yMax: Hc, px: px, label: '상태 격자 — 가로는 처리 차례, 세로는 tcqState', items: it, mk: uid });
  }
  function transTableSVG(ctx, nS, trans, used, uid, name) {
    var px = Math.min(F().fitWidth(ctx, 300), 300), it = [], cw = 1.4, ch = 0.62, x0 = 1.5, y0 = 0.7;
    it.push({ t: 'text', x: x0 + cw / 2, y: 0.32, text: '패리티 0', s: 0.95 });
    it.push({ t: 'text', x: x0 + cw * 1.5, y: 0.32, text: '패리티 1', s: 0.95 });
    for (var s = 0; s < nS; s++) {
      it.push({ t: 'text', x: 0.7, y: y0 + s * ch + ch / 2, text: name + ' ' + s, s: 0.95, cls: 'xf-lab xf-lab-dim' });
      for (var k = 0; k < 2; k++) {
        it.push({ t: 'rect', x: x0 + k * cw, y: y0 + s * ch, w: cw, h: ch, cls: used[s][k] ? 'qf-cell on' : 'qf-cell' });
        it.push({ t: 'text', x: x0 + k * cw + cw / 2, y: y0 + s * ch + ch / 2, text: '→ ' + trans[s][k] + (used[s][k] ? ' (' + used[s][k] + ')' : '') });
      }
    }
    return F().svg({ xMin: 0, yMin: 0, xMax: x0 + 2 * cw + 0.1, yMax: y0 + nS * ch + 0.1, px: px, label: '상태 전이 표', items: it, mk: uid });
  }

  var tcqEngine = {
    side: true,
    defaults: function () { return { quants: '2, -1, 0, 3, 1, 0, -2, 1', qindex: 120, txIdx: 1, bd: 10 }; },
    normalize: function (p) {
      var q = copyP(p), l = parseList(p.quants, 16, -500, 500);
      if (!l.length) { l = [1]; }
      q.quants = l.join(', ');
      q.bd = pick1(p.bd, [10, 8]);
      q.qindex = int(p.qindex, 1, maxQOf(q.bd)); q.txIdx = int(p.txIdx, 0, 24);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'quants', label: 'read_quant 결과 열 — 처리 차례(c = eob − 1 → 0), 부호 포함, 최대 16개', type: 'text', value: p.quants, group: '변환 블록 하나의 둘째 고리',
          note: '고리 시작에서 tcqState = 0. 0도 상태를 옮긴다.' },
        { key: 'qindex', label: 'qindex (AC 스텝용)', type: 'number', value: p.qindex, min: 1, max: maxQOf(p.bd), group: 'Dequant (7.14.4, 행렬 없음, AC 스텝)' },
        { key: 'txIdx', label: 'txSz', value: p.txIdx, options: TXOPTS },
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([10, 8]) }
      ];
    },
    render: function (p, kit, ctx) {
      var lv = parseList(p.quants, 16, -500, 500), run = tcqRun(lv);
      var used = []; for (var s = 0; s < 8; s++) { used.push([0, 0]); }
      run.steps.forEach(function (st) { used[st.state][st.parity]++; });
      var h = '<div class="xf-fig">' + trellisSVG(ctx, 8, TCQ_NEXT, run.steps, ctx.uid + 'tr', run.steps.map(function (st) { return String(st.abs * st.sign); })) +
        '<p class="bt-legend"><span class="bt-lg"><span class="bt-key qf-k-path0"></span>패리티 0으로 옮김</span><span class="bt-lg"><span class="bt-key qf-k-path1"></span>패리티 1로 옮김</span>' +
        '<span class="bt-lg">세로 0..7 = tcqState, 위 숫자 = read_quant 결과, 옅은 선 = 가능한 모든 전이</span></p></div>';
      h += '<div class="qf-pair"><figure class="tf-fig"><figcaption>Tcq_Next_State[ 8 ][ 2 ] — 이번 열에서 지난 칸 진하게</figcaption>' + transTableSVG(ctx, 8, TCQ_NEXT, used, ctx.uid + 'tt', '상태') + '</figure>' +
        '<div class="qf-side">' + F().gridTable(['quant', '상태 0·1·4·5 (q0 = 0)', '상태 2·3·6·7 (q0 = 1)'], [1, 2, 3, 4].map(function (a) { return { cells: [a, 2 * a, 2 * a - 1] }; }), kit,
          'quant > 0이면 quant × 2 − q0, q0 = ( tcqState >> 1 ) & 1', true) + '</div></div>';
      var q = getQ(p.qindex, 0, maxQOf(p.bd)).q;
      var rows = run.steps.map(function (st, i) {
        var d = dequant({ qc: st.quant, q: q, txIdx: p.txIdx, plane: 0, allowTcq: 1, cls: '2d', idtx: 0, useFsc: 0, lossless: 0, qmOn: 0, m: 32, bd: p.bd });
        return { cells: [i, st.state, st.q0, st.abs * st.sign, st.parity, st.quant, st.next, d.out] };
      });
      var d0 = dequant({ qc: 1, q: q, txIdx: p.txIdx, plane: 0, allowTcq: 1, cls: '2d', idtx: 0, useFsc: 0, lossless: 0, qmOn: 0, m: 32, bd: p.bd });
      h += F().gridTable(['차례', 'tcqState', 'q0', 'read_quant', 'quant & 1', 'Quant (× 2 − q0)', '다음 상태', 'Dequant'], rows, kit,
        'Dequant는 q = get_q( ' + p.qindex + ', 0 ) = ' + q + ', dqDenom = ' + d0.dqDenom + '(TCQ +1 포함)로 sign × ( Round2( |Quant| × q, 3 ) / dqDenom )', true);
      h += note(kit, '첫 고리(계수 값을 읽는 고리)도 같은 표로 상태를 옮기며, 계수를 읽을 때의 상태(앞 계수까지 옮긴 상태)의 ( tcqState >> 1 ) & 1이 그 계수 `coeff_base`의 CDF를 고른다. TCQ면 read_quant는 문턱을 하나 낮추고(quant ≥ maxLevel − 1) Golomb 나머지를 두 배로 더한다.');
      return h + chips(kit, R.tcq.concat(R.tcqParse));
    },
    presets: [
      { label: '기본 8개', params: { quants: '2, -1, 0, 3, 1, 0, -2, 1' } },
      { label: '홀수만', params: { quants: '1, 1, 1, 1, 1, 1, 1, 1' } },
      { label: '짝수만', params: { quants: '2, 2, -2, 4' } },
      { label: '16개', params: { quants: '0, 0, 1, 0, -1, 2, 0, 1, 3, -1, 0, 2, 1, -4, 2, 6' } }
    ]
  };
  tcqEngine.presets.forEach(function (ps) { var d = tcqEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 4. parity hiding 판정기 ---------- */

  var phEngine = {
    side: true,
    defaults: function () { return { levels: '3, 0, 1, 2, 0, 1, 7', q0: 2, allow: 1, lossless: 0, plane: 0, idtx: 0 }; },
    normalize: function (p) {
      var q = copyP(p), l = parseList(p.levels, 24, 0, 8);
      q.levels = l.join(', ');
      q.q0 = int(p.q0, 0, 2000);
      ['allow', 'lossless', 'idtx'].forEach(function (k) { q[k] = yn(p[k]); });
      q.plane = pick1(p.plane, [0, 1, 2]);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'levels', label: '첫 고리 level — 스캔 c = 1, 2, … (c = 0 뺀 나머지, 0..8)', type: 'text', value: p.levels, group: '변환 블록의 계수',
          note: 'coeff_base(+ coeff_br)까지의 값. Golomb 나머지는 넣지 않는다.' },
        { key: 'q0', label: 'c = 0 자리 read_quant 결과', type: 'number', value: p.q0, min: 0, max: 2000, note: '숨김이면 maxLevel = NUM_BASE_LEVELS + 1 = 3으로 읽은 값.' },
        { key: 'allow', label: '`allow_parity_hiding`', value: p.allow, options: YN, group: '조건' },
        { key: 'plane', label: 'plane', value: p.plane, options: [{ value: 0, label: '0 (Y)' }, { value: 1, label: '1 (U)' }, { value: 2, label: '2 (V)' }] },
        { key: 'idtx', label: 'PlaneTxType = IDTX', value: p.idtx, options: YN },
        { key: 'lossless', label: 'Lossless', value: p.lossless, options: YN }
      ];
    },
    render: function (p, kit) {
      var lv = parseList(p.levels, 24, 0, 8), r = parityHide(lv, p.q0, { allow: p.allow, lossless: p.lossless, plane: p.plane, idtx: p.idtx });
      var h = '<h4>① 조건</h4>' + F().kvTable([
        ['parityHiding', (r.on ? '1' : '0') + ' = `allow_parity_hiding` && !Lossless && plane = 0 && PlaneTxType ≠ IDTX'],
        ['numNz (c > 0의 0 아닌 level)', String(r.numNz)],
        ['isHidden', (r.hidden ? '1' : '0') + ' = numNz ≥ PHTHRESH(' + K.PHTHRESH + ')' + (r.on ? '' : ' — parityHiding 0')]
      ], kit);
      h += F().gridTable(['c', 'level', 'Min( level, ' + r.cap + ' )', '& 1'], r.rows.map(function (x) { return { cells: [x.c, x.level, x.capped, x.bit] }; }), kit,
        'sumAbs1 ^= Min( level, NUM_BASE_LEVELS + COEFF_BASE_RANGE + 1 ) & 1 (c > 0, parityHiding일 때)', true);
      h += '<h4>② c = 0 자리</h4>' + F().kvTable([
        ['sumAbs1', r.on ? String(r.sum) : '— (계산하지 않음)'],
        ['maxLevel', r.hidden ? 'NUM_BASE_LEVELS + 1 = 3' : '보통 값(저주파 여부로)'],
        ['quant', r.hidden ? '2 × ' + p.q0 + ' + ' + r.sum + ' = ' + r.dc : p.q0 + ' (숨김 아님)'],
        ['부호를 읽나', r.signRead ? '읽는다' : '읽지 않는다(값 0)']
      ], kit);
      return h + chips(kit, R.ph);
    },
    presets: [
      { label: '숨김 · sumAbs1 1', params: { levels: '3, 0, 1, 2, 0, 1, 7', q0: 2 } },
      { label: '숨김 · sumAbs1 0', params: { levels: '2, 0, 1, 1, 0, 2', q0: 2 } },
      { label: '0 아닌 것 3개', params: { levels: '1, 0, 2, 0, 1', q0: 2 } },
      { label: 'IDTX', params: { levels: '3, 0, 1, 2, 0, 1, 7', q0: 2, idtx: 1 } },
      { label: 'q0 = 0, 합 1', params: { levels: '1, 1, 1, 0, 2', q0: 0 } }
    ]
  };
  phEngine.presets.forEach(function (ps) { var d = phEngine.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; });

  /* ---------- 5. 양자화 행렬 보기 ---------- */

  function matSVG(ctx, M, tw, th, uid, label, maxPx) {
    var lo = 255, hi = 0, i, j;
    for (i = 0; i < th; i++) { for (j = 0; j < tw; j++) { lo = Math.min(lo, M[i][j]); hi = Math.max(hi, M[i][j]); } }
    var px = Math.min(F().fitWidth(ctx, maxPx), maxPx), sc = px / Math.max(tw, th), it = [];
    for (i = 0; i < th; i++) {
      for (j = 0; j < tw; j++) {
        it.push({ t: 'rect', x: j, y: i, w: 1, h: 1, cls: 'qf-h' + heatCls(M[i][j], lo, hi) });
        if (sc >= 30) { it.push({ t: 'text', x: j + 0.5, y: i + 0.5, text: String(M[i][j]), s: 1 }); }
      }
    }
    if (sc >= 6) {
      for (j = 1; j < tw; j++) { it.push({ t: 'line', x1: j, y1: 0, x2: j, y2: th, cls: 'tf-grid' }); }
      for (i = 1; i < th; i++) { it.push({ t: 'line', x1: 0, y1: i, x2: tw, y2: i, cls: 'tf-grid' }); }
    }
    it.push({ t: 'rect', x: 0, y: 0, w: tw, h: th, cls: 'xf-frame' });
    var pad = Math.max(tw, th) * 0.015;
    return { svg: F().svg({ xMin: -pad, yMin: -pad, xMax: tw + pad, yMax: th + pad, px: (tw + 2 * pad) * sc, label: label, items: it, mk: uid }), lo: lo, hi: hi, txt: sc >= 30 };
  }

  var qmEngine = {
    side: true,
    defaults: function () { return { level: 4, chroma: 0, txIdx: 1 }; },
    normalize: function (p) { var q = copyP(p); q.level = int(p.level, 0, 14); q.chroma = yn(p.chroma); q.txIdx = int(p.txIdx, 0, 24); return q; },
    controls: function (p) {
      return [
        { key: 'level', label: '수준 segLvl (`qm_y`·`qm_u`·`qm_v` 값, 0..14)', value: p.level, options: opts(range(0, 14)) },
        { key: 'chroma', label: '평면 종류', value: p.chroma, options: [{ value: 0, label: '루마 ([ · ][ 0 ])' }, { value: 1, label: '크로마 ([ · ][ 1 ])' }] },
        { key: 'txIdx', label: 'txSz', value: p.txIdx, options: TXOPTS }
      ];
    },
    render: function (p, kit, ctx) {
      var M = qmMatrix(p.level, p.chroma, p.txIdx), t = TX[p.txIdx], D = qmDerive(M.all, M.tw, M.th);
      var same = true; for (var i = 0; i < M.th; i++) { for (var j = 0; j < M.tw; j++) { if (M.m[i][j] !== D.m[i][j]) { same = false; } } }
      var A = matSVG(ctx, M.m, M.tw, M.th, ctx.uid + 'qm', 'Quantizer_Matrix 수준 ' + p.level + ' ' + (p.chroma ? '크로마' : '루마') + ' ' + M.tw + '×' + M.th, 420);
      var h = '<div class="xf-fig"><figure class="tf-fig"><figcaption>' + t.name + ' — 수준 ' + p.level + ' · ' + (p.chroma ? '크로마' : '루마') + ' · ' + M.tw + '×' + M.th + (t.w > 32 || t.h > 32 ? ' (64 변은 32로)' : '') + '</figcaption>' + A.svg + '</figure>' +
        '<p class="bt-legend"><span class="bt-lg"><span class="bt-key qf-k-h0"></span>' + A.lo + '</span><span class="bt-lg"><span class="bt-key qf-k-h4"></span>' + A.hi + '</span><span class="bt-lg">가로 j(열), 세로 i(행). 32가 평탄(Round2( q × 32, 5 ) = q)</span></p></div>';
      h += '<h4>① 표에서 찾기</h4>' + F().kvTable([
        ['Qm_Offset[ ' + t.name + ' ]', M.off + (t.w > 32 || t.h > 32 ? ' — 32×32·16×32·32×16과 같은 자리' : '')],
        ['원소', 'Quantizer_Matrix[ ' + p.level + ' ][ ' + (p.chroma ? 1 : 0) + ' ][ ' + M.off + ' + i × ' + M.tw + ' + j ]'],
        ['9.4.2 유도(참고)', (M.tw === M.th ? '32×32' : (M.tw > M.th ? '32×16' : '16×32')) + '에서 ratio ' + D.rW + '·' + D.rH + ', phase ' + D.pW + '·' + D.pH + '로 솎음 → ' + (same ? '표 값과 모두 같다' : '표 값과 다른 칸이 있다')]
      ], kit);
      if (M.tw <= 8 && M.th <= 8) {
        var pk = userQmPick(M.tw, M.th, 1, 1);
        h += '<h4>② 사용자 정의 행렬을 쓸 때</h4>' + F().kvTable([
          ['useUserQm 조건', 'useQm && tw ≤ 8 && th ≤ 8 && QmDataPresent[ segLvl ]'],
          ['고르는 행렬', pk.t === 0 ? 'UserQm[ segLvl ][ 0 ] (8×8)' + (M.tw < 8 ? ' — qi = i × 8 / ' + M.th + ', qj = j × 8 / ' + M.tw + '로 솎음' : '') : (pk.t === 1 ? 'UserQm[ segLvl ][ 1 ] (8×4)' : 'UserQm[ segLvl ][ 2 ] (4×8)')],
          ['Fundamental_Tx_Size', '{ TX_8X8, TX_8X4, TX_4X8 } — QM OBU가 보내는 세 크기']
        ], kit);
      } else {
        h += note(kit, 'tw 또는 th가 8보다 크면 세그먼트와 상관없이 segLvl = `qm_y[ 0 ]`(U·V는 `qm_u[ 0 ]`·`qm_v[ 0 ]`)이고 사용자 정의 행렬은 쓰지 않는다 — 행렬이 걸리면(useQm) 늘 이 기본 표다.');
      }
      if (!A.txt) {
        var rows = []; for (var r0 = 0; r0 < Math.min(M.th, 8); r0++) { rows.push({ cells: ['i = ' + r0].concat(M.m[r0].slice(0, Math.min(M.tw, 8))) }); }
        var head = ['']; for (var c0 = 0; c0 < Math.min(M.tw, 8); c0++) { head.push('j = ' + c0); }
        h += F().gridTable(head, rows, kit, '왼쪽 위 ' + Math.min(M.th, 8) + '×' + Math.min(M.tw, 8) + ' 값', true);
      }
      return h + chips(kit, R.qm);
    },
    presets: [
      { label: '수준 4 · 8×8', params: { level: 4, chroma: 0, txIdx: 1 } },
      { label: '수준 0 · 4×4', params: { level: 0, chroma: 0, txIdx: 0 } },
      { label: '수준 14 · 4×4', params: { level: 14, chroma: 0, txIdx: 0 } },
      { label: '크로마 16×8', params: { level: 6, chroma: 1, txIdx: 8 } },
      { label: '32×32', params: { level: 2, chroma: 0, txIdx: 3 } },
      { label: '64×16 → 32×16', params: { level: 8, chroma: 0, txIdx: 18 } }
    ]
  };

  /* ---------- 6. 스텝 곡선 ---------- */

  var curveEngine = {
    side: true,
    defaults: function () { return { bd: 10, q: 120 }; },
    normalize: function (p) { var q = copyP(p); q.bd = pick1(p.bd, [10, 8]); q.q = int(p.q, 0, maxQOf(q.bd)); return q; },
    controls: function (p) {
      return [
        { key: 'bd', label: 'BitDepth (가로축 끝 MaxQ)', value: p.bd, options: opts([10, 8]) },
        { key: 'q', label: '살펴볼 인덱스 q', type: 'number', value: p.q, min: 0, max: maxQOf(p.bd) }
      ];
    },
    render: function (p, kit, ctx) {
      var top = maxQOf(p.bd), px = F().fitWidth(ctx, 620), it = [], unit = top / px;
      var ymin = Math.log2(40) - 0.2, ymax = Math.log2(qlookup(top)) + 0.3, Hc = top * 0.5;
      function Y(v) { return Hc - (Math.log2(v) - ymin) / (ymax - ymin) * Hc; }
      it.push({ t: 'rect', x: 0, y: 0, w: top, h: Hc, cls: 'tf-plot' });
      for (var d = 1; d <= top; d += 24) { it.push({ t: 'line', x1: d, y1: 0, x2: d, y2: Hc, cls: 'tf-grid' }); }
      for (var e = Math.ceil(ymin); e <= ymax; e += 2) {
        it.push({ t: 'line', x1: 0, y1: Y(Math.pow(2, e)), x2: top, y2: Y(Math.pow(2, e)), cls: 'tf-grid' });
        if (Y(Math.pow(2, e)) > 14 * unit) { it.push({ t: 'text', x: 3 * unit, y: Y(Math.pow(2, e)) - 8 * unit, text: String(Math.pow(2, e)), anchor: 'start', cls: 'xf-lab xf-lab-dim' }); }
      }
      for (var q = 1; q < top; q++) { it.push({ t: 'line', x1: q, y1: Y(qlookup(q)), x2: q + 1, y2: Y(qlookup(q + 1)), cls: 'tf-curve' }); }
      it.push({ t: 'line', x1: p.q, y1: 0, x2: p.q, y2: Hc, cls: 'qf-mark' });
      it.push({ t: 'dot', x: p.q, y: Y(qlookup(p.q)), r: 5, cls: 'qf-cur' });
      it.push({ t: 'text', x: top - 2 * unit, y: Hc - 9 * unit, text: 'q ' + top, anchor: 'end', cls: 'xf-lab xf-lab-dim' });
      var svg = F().svg({ xMin: -0.5, yMin: -0.5, xMax: top + 0.5, yMax: Hc + 0.5, px: px, label: 'qlookup( q ) — 세로 로그 눈금', items: it, mk: ctx.uid + 'cv' });
      var h = '<div class="xf-fig">' + svg + '<p class="bt-legend"><span class="bt-lg"><span class="bt-key tf-k-dot"></span>qlookup( q ), q = 1..' + top + '</span><span class="bt-lg">세로선 q = 1, 25, 49, … (24 간격)</span></p></div>';
      var rows = [];
      for (var k = Math.max(0, p.q - 2); k <= Math.min(top, p.q + 4); k++) {
        rows.push({ cells: [k, k < 25 ? 'Ac_Qlookup[ ' + k + ' ]' : 'Ac_Qlookup[ ' + (((k - 1) % 24) + 1) + ' ] << ' + Math.floor((k - 1) / 24), qlookup(k), round2(qlookup(k), 3)], on: k === p.q });
      }
      h += F().gridTable(['q', '식', 'qlookup', 'Round2( q, 3 )'], rows, kit, '7.14.2 qlookup — q < 25는 표 그대로, 그 위는 24 주기로 표 값을 왼쪽 시프트. Ac_Qlookup[ 0 ] = 64는 get_q의 qindex 0 · 델타 ≤ 0 갈래가 쓴다', true);
      var acRows = [];
      for (var s0 = 0; s0 < 25; s0 += 5) { acRows.push({ cells: ['k = ' + s0 + '..' + (s0 + 4)].concat(AC_QLOOKUP.slice(s0, s0 + 5)) }); }
      h += F().gridTable(['', '+0', '+1', '+2', '+3', '+4'], acRows, kit, 'Ac_Qlookup[ 25 ] (7.14.2)', true);
      return h + chips(kit, R.curve);
    },
    presets: [
      { label: 'q 120', params: { bd: 10, q: 120 } },
      { label: 'q 144 (+24)', params: { bd: 10, q: 144 } },
      { label: 'q 24 · 25', params: { bd: 10, q: 25 } },
      { label: '10비트 끝 303', params: { bd: 10, q: 303 } }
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
        section('fig-qp', '양자화 인덱스 계산기', f('`base_q_idx`, 시퀀스·프레임 수준 DC·AC 델타, 세그먼트 SEG_LVL_ALT_Q, 슈퍼블록마다 쌓이는 delta q로 블록의 qindex(get_qindex)와 평면별 DC·AC 스텝(get_q·qlookup)을 계산하고 무손실 조건을 판정합니다(7.14.2).')) +
        section('fig-scale', '역양자화 계산기', f('계수 하나를 7.14.4 식 그대로 역양자화합니다 — 큰 블록·TCQ의 나눗수 dqDenom, 행렬 q2 = Round2( q × m, 5 ), 24비트 마스크, Round2( ·, 3 ), 클리핑을 차례로 보입니다.')) +
        section('fig-tcq', 'TCQ 상태 기계 탐색기', f('read_quant 결과 열을 넣으면 `coeffs( )` 둘째 고리처럼 8개 상태를 옮기며 Quant = quant × 2 − q0를 만들고(5.20.7.27), 7.14.4로 Dequant까지 냅니다.')) +
        section('fig-ph', 'parity hiding 판정기', f('스캔 c > 0의 level과 c = 0 자리 값을 넣으면 숨김 조건(0 아닌 계수 PHTHRESH개 이상)과 sumAbs1, 복원되는 c = 0 자리 값 2 × quant + sumAbs1을 계산합니다.')) +
        section('fig-qm', '양자화 행렬 보기', f('기본 행렬 Quantizer_Matrix(첨부 표)를 수준·평면·변환 크기로 펼쳐 보이고, 9.4.2(참고)의 솎음 유도가 표 값과 같은지, 사용자 정의 행렬을 쓸 때 어떤 칸을 고르는지 보입니다.')) +
        section('fig-curve', '스텝 곡선', f('인덱스 q에 따른 qlookup( q )를 로그 눈금으로 그립니다 — 7.14.2 표와 식의 값입니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return {
        qp: P(m[0], qpEngine, kit), scale: P(m[1], dqEngine, kit), tcq: P(m[2], tcqEngine, kit),
        ph: P(m[3], phEngine, kit), qm: P(m[4], qmEngine, kit), curve: P(m[5], curveEngine, kit)
      };
    }
  };
})();
