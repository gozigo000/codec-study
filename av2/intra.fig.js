/* AV2 인트라 그림 엔진 — 방향 모드 탐색기(pAngle·광각·참조 위치·IDIF 탭·가장자리 필터 세기·IBP), 루마 모드 목록, CFL 유도 alpha 표본 위치.
   근거(AV2 v1.0.0): pAngle·IBP 7.13.2.7, 단일 방향 예측 7.13.2.8(Dr_Interp_Filter), AboveRow·LeftCol 7.13.2.1, 광각 wide_angle_mapping(5.20.7.29),
   가장자리 필터 세기 7.13.2.17, 모드 목록 get_intra_y_mode_set(5.20.5.5), UV 목록 get_intra_uv_mode_set(5.20.5.6), CFL 7.13.5.
   표 Mode_To_Angle·Dr_Intra_Derivative는 첨부 all_tables.h, 상수(ANGLE_STEP, WAIP_WH_RATIO_*_THRES 등)는 3절 표에서 옮겼다.
   계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다. 그리기는 assets/intrafig.js가 맡는다.
   좌표는 블록 왼쪽 위 샘플을 (0, 0)으로 두고 x가 열(j), y가 행(i)이다. 참조 샘플은 음수 좌표다. */
(function () {
  'use strict';

  /* ---------- 규격 표·상수 ---------- */

  var NAMES = ['DC_PRED', 'V_PRED', 'H_PRED', 'D45_PRED', 'D135_PRED', 'D113_PRED', 'D157_PRED', 'D203_PRED', 'D67_PRED',
    'SMOOTH_PRED', 'SMOOTH_V_PRED', 'SMOOTH_H_PRED', 'PAETH_PRED'];
  var M = {}; NAMES.forEach(function (n, i) { M[n] = i; });
  var MODE_TO_ANGLE = [0, 90, 180, 45, 135, 113, 157, 203, 67, 0, 0, 0, 0];           // mode_to_angle.h
  var DR_INTRA_DERIVATIVE = [0, 4096, 2048, 1365, 1024, 819, 682, 585, 512, 455, 409, 409, 409, 372, 341, 292, 273, 256, 227, 215,
    204, 186, 178, 170, 157, 151, 146, 136, 132, 128, 117, 110, 107, 99, 97, 97, 93, 87, 83, 81, 77, 74, 73, 69, 66, 64, 62, 59, 56,
    55, 53, 50, 49, 47, 44, 42, 42, 41, 38, 37, 35, 32, 31, 30, 28, 27, 26, 24, 23, 22, 20, 19, 18, 16, 15, 14, 12, 11, 10, 10, 10,
    9, 8, 7, 6, 5, 4, 3, 2, 1];                                                          // dr_intra_derivative.h
  var DR_INTERP_FILTER = [[0, 128, 0, 0], [-2, 127, 4, -1], [-3, 125, 8, -2], [-5, 123, 13, -3], [-6, 121, 17, -4], [-7, 118, 22, -5],
    [-9, 116, 27, -6], [-9, 112, 32, -7], [-10, 109, 37, -8], [-11, 106, 41, -8], [-11, 102, 46, -9], [-12, 98, 52, -10],
    [-12, 94, 56, -10], [-12, 90, 61, -11], [-12, 85, 66, -11], [-12, 81, 71, -12], [-12, 76, 76, -12], [-12, 71, 81, -12],
    [-11, 66, 85, -12], [-11, 61, 90, -12], [-10, 56, 94, -12], [-10, 52, 98, -12], [-9, 46, 102, -11], [-8, 41, 106, -11],
    [-8, 37, 109, -10], [-7, 32, 112, -9], [-6, 27, 116, -9], [-5, 22, 118, -7], [-4, 17, 121, -6], [-3, 13, 123, -5],
    [-2, 8, 125, -3], [-1, 4, 127, -2]];                                                // 7.13.2.8
  var MRL_INDEX_TO_DELTA = [0, 1, -1, 0];                                               // 7.13.2.7
  var ANGLE_STEP = 3, MAX_ANGLE_DELTA = 3, TOTAL_ANGLE_DELTA_COUNT = 7, NON_DIRECTIONAL_MODES_COUNT = 5, DIRECTIONAL_MODES_COUNT = 56;
  var WAIP = { 2: 61, 4: 73, 8: 82, 16: 86 };                                           // WAIP_WH_RATIO_{2,4,8,16}_THRES
  var REORDERED_Y_MODE = [M.DC_PRED, M.SMOOTH_PRED, M.SMOOTH_V_PRED, M.SMOOTH_H_PRED, M.PAETH_PRED, M.D45_PRED, M.D67_PRED, M.V_PRED,
    M.D113_PRED, M.D135_PRED, M.D157_PRED, M.H_PRED, M.D203_PRED];
  var DEFAULT_MODE_LIST_Y = [17, 45, 3, 10, 24, 31, 38, 52, 15, 19, 43, 47, 1, 5, 8, 12, 22, 26, 29, 33, 36, 40, 50, 54,
    16, 18, 44, 46, 2, 4, 9, 11, 23, 25, 30, 32, 37, 39, 51, 53, 14, 20, 42, 48, 0, 6, 7, 13, 21, 27, 28, 34, 35, 41, 49, 55];
  var DEFAULT_MODE_LIST_UV = [M.DC_PRED, M.SMOOTH_PRED, M.SMOOTH_V_PRED, M.SMOOTH_H_PRED, M.PAETH_PRED, M.V_PRED, M.H_PRED, M.D45_PRED,
    M.D135_PRED, M.D67_PRED, M.D113_PRED, M.D157_PRED, M.D203_PRED];
  var NUM_REF_SAM_CFL = 8;

  function isDirectional(m) { return m >= M.V_PRED && m <= M.D67_PRED; }

  /* ---------- 광각 (wide_angle_mapping) ---------- */

  function wideAngle(mode, w, h, pAngle) {
    var r = { mode: mode, pAngle: pAngle, changed: false, rule: '' };
    for (var k = 2; k <= 16; k *= 2) {
      if (h === k * w && pAngle < WAIP[k]) { r.mode = M.D203_PRED; r.pAngle = 180 + pAngle; r.changed = true; r.rule = 'h = ' + k + 'w이고 pAngle < ' + WAIP[k] + ' → (D203_PRED, 180 + pAngle)'; return r; }
    }
    for (var q = 2; q <= 16; q *= 2) {
      if (w === q * h && pAngle > 270 - WAIP[q]) { r.mode = M.D45_PRED; r.pAngle = pAngle - 180; r.changed = true; r.rule = 'w = ' + q + 'h이고 pAngle > ' + (270 - WAIP[q]) + ' → (D45_PRED, pAngle − 180)'; return r; }
    }
    r.rule = w === h ? '정사각이라 그대로' : '가로세로 비와 각도가 문턱 밖이라 그대로';
    return r;
  }

  /* ---------- 7.13.2.7 · 7.13.2.8 방향 예측 ---------- */

  // AboveRow[ k ]·LeftCol[ k ]가 가리키는 샘플(7.13.2.1). haveAbove·haveLeft 모두 1, 오른쪽 위·왼쪽 아래가 충분히 가용하다고 둔다.
  function abovePos(k, s) { return { x: k, y: -1 - s.aboveMrl }; }
  function leftPos(k, s) { return k >= 0 ? { x: -1 - s.mrl, y: k } : { x: -1 - s.mrl, y: -Math.min(-k, 1 + s.aboveMrl) }; }

  // IDIF 패딩(7.13.2.8 앞부분)으로 복사된 자리를 원래 자리로 돌린다.
  function padIdx(k, s, isAbove) {
    var minBase = -(1 + s.mrl), maxBase = s.w + s.h - 1 + (s.mrl << 1);
    if (!s.idif) { return { k: k, pad: false }; }
    if (k === minBase - 1) { return { k: minBase, pad: true }; }
    if (s.pAngle > 90 && s.pAngle < 180) {
      var n = isAbove ? s.w : s.h;
      if (k === n || k === n + 1) { return { k: n - 1, pad: true }; }
    } else if (k === maxBase + 1 || k === maxBase + 2) { return { k: maxBase, pad: true }; }
    return { k: k, pad: false };
  }

  function tapsFrom(arr, base, shift, s) {
    var out = [], isAbove = arr === 'AboveRow';
    function pos(k) { var q = padIdx(k, s, isAbove); var p = isAbove ? abovePos(q.k, s) : leftPos(q.k, s); return { x: p.x, y: p.y, pad: q.pad, src: q.k }; }
    if (s.idif) {
      var f = DR_INTERP_FILTER[shift];
      for (var t = 0; t < 4; t++) { var p = pos(base + t - 1); out.push({ arr: arr, k: base + t - 1, x: p.x, y: p.y, pad: p.pad, src: p.src, c: f[t], main: t === 1 || t === 2 }); }
    } else {
      var p0 = pos(base), p1 = pos(base + 1);
      out.push({ arr: arr, k: base, x: p0.x, y: p0.y, pad: p0.pad, src: p0.src, c: 32 - shift, main: true });
      if (shift) { out.push({ arr: arr, k: base + 1, x: p1.x, y: p1.y, pad: p1.pad, src: p1.src, c: shift, main: true }); }
    }
    return out;
  }

  function directional(p) {
    var plane = p.plane, w = p.w, h = p.h;
    var mrl = plane === 0 ? p.mrl : 0;
    var aboveMrl = p.sbTop ? 0 : mrl;
    var delta = p.delta;
    var base0 = MODE_TO_ANGLE[p.mode] + delta * ANGLE_STEP + MRL_INDEX_TO_DELTA[mrl];
    var wa = wideAngle(p.mode, w, h, base0);
    var pAngle = wa.pAngle;
    var s = { w: w, h: h, mrl: mrl, aboveMrl: aboveMrl, pAngle: pAngle, idif: plane === 0 };
    var r = { pAngle0: base0, wide: wa, pAngle: pAngle, mrl: mrl, aboveMrl: aboveMrl, idif: s.idif };
    var i = p.sy, j = p.sx, idx, base, shift, dx, dy;
    if (pAngle < 90) {
      dx = DR_INTRA_DERIVATIVE[pAngle]; idx = (i + 1 + mrl) * dx; base = (idx >> 6) + j; shift = (idx >> 1) & 0x1F;
      var maxBaseX = w + h - 1 + (mrl << 1);
      r.branch = 'pAngle < 90 — AboveRow'; r.dx = dx; r.idx = idx; r.base = base; r.shift = shift; r.maxBase = maxBaseX;
      if (base < maxBaseX + (s.idif ? 1 : 0)) { r.taps = tapsFrom('AboveRow', base, shift, s); }
      else { var q = abovePos(maxBaseX, s); r.clamped = true; r.taps = [{ arr: 'AboveRow', k: maxBaseX, x: q.x, y: q.y, c: s.idif ? 128 : 32, main: true }]; }
    } else if (pAngle > 90 && pAngle < 180) {
      dx = DR_INTRA_DERIVATIVE[180 - pAngle]; dy = DR_INTRA_DERIVATIVE[pAngle - 90];
      idx = (j << 6) - (i + 1 + mrl) * dx; base = idx >> 6;
      r.dx = dx; r.dy = dy;
      if (base >= -(1 + mrl)) {
        shift = (idx >> 1) & 0x1F;
        r.branch = '90 < pAngle < 180, base ≥ −(1 + mrlIndex) — AboveRow'; r.idx = idx; r.base = base; r.shift = shift;
        r.taps = tapsFrom('AboveRow', base, shift, s);
      } else {
        idx = (i << 6) - (j + 1 + mrl) * dy; base = idx >> 6; shift = (idx >> 1) & 0x1F;
        r.branch = '90 < pAngle < 180, base < −(1 + mrlIndex) — LeftCol'; r.idx = idx; r.base = base; r.shift = shift; r.useDy = true;
        r.taps = tapsFrom('LeftCol', base, shift, s);
      }
    } else if (pAngle > 180) {
      dy = DR_INTRA_DERIVATIVE[270 - pAngle]; idx = (j + 1 + mrl) * dy; base = (idx >> 6) + i; shift = (idx >> 1) & 0x1F;
      var maxBaseY = w + h - 1 + (mrl << 1);
      r.branch = 'pAngle > 180 — LeftCol'; r.dy = dy; r.idx = idx; r.base = base; r.shift = shift; r.maxBase = maxBaseY;
      if (base < maxBaseY + (s.idif ? 1 : 0)) { r.taps = tapsFrom('LeftCol', base, shift, s); }
      else { var q2 = leftPos(maxBaseY, s); r.clamped = true; r.taps = [{ arr: 'LeftCol', k: maxBaseY, x: q2.x, y: q2.y, c: s.idif ? 128 : 32, main: true }]; }
    } else if (pAngle === 90) {
      var a = abovePos(j, s); r.branch = 'pAngle = 90 — AboveRow[ j ] 복사'; r.taps = [{ arr: 'AboveRow', k: j, x: a.x, y: a.y, c: 1, main: true, copy: true }];
    } else {
      var l = leftPos(i, s); r.branch = 'pAngle = 180 — LeftCol[ i ] 복사'; r.taps = [{ arr: 'LeftCol', k: i, x: l.x, y: l.y, c: 1, main: true, copy: true }];
    }
    // 가장자리 필터·모서리 필터·IBP (7.13.2.7)
    var not4x4 = (w !== 4 || h !== 4);
    var applyIbp = !!p.ibp && not4x4;
    r.applyIbp = applyIbp;
    var ef = { on: !!p.edge && mrl === 0 && pAngle !== 90 && pAngle !== 180 };
    if (ef.on) {
      var angleAbove = pAngle - 90, angleLeft = pAngle - 180;
      var ftA = p.smoothA ? 1 : 0, ftL = p.smoothL ? 1 : 0;
      if (applyIbp) {
        if (angleAbove > 90) { angleAbove -= 180; }
        if (angleLeft < -90) { angleLeft += 180; }
      } else { ftA = ftA | ftL; ftL = ftA; }
      ef.angleAbove = angleAbove; ef.angleLeft = angleLeft; ef.ftA = ftA; ef.ftL = ftL;
      ef.strengthA = edgeStrength(w, h, ftA, angleAbove);
      ef.strengthL = edgeStrength(w, h, ftL, angleLeft);
      ef.corner = (applyIbp || (pAngle > 90 && pAngle < 180)) && (w + h) >= 24;
      ef.needRight = pAngle < 90 || (applyIbp && pAngle > 180);
      ef.needBottom = pAngle > 180 || (applyIbp && pAngle < 90);
    }
    r.edge = ef;
    r.useIBP = applyIbp && (delta % 2 === 0) && plane === 0 && (pAngle < 90 || pAngle > 180) && mrl === 0;
    if (r.useIBP) { r.secondAngle = pAngle < 90 ? pAngle + 180 : pAngle - 180; r.ibpWeightAngle = pAngle < 90 ? pAngle : 270 - pAngle; }
    r.secLine = mrl > 0 && !!p.sec && not4x4;
    return r;
  }

  // 7.13.2.17 가장자리 필터 세기
  function edgeStrength(w, h, filterType, delta) {
    var d = Math.abs(delta), blkWh = w + h, s = 0;
    if (filterType === 0) {
      if (blkWh <= 8) { if (d >= 56) { s = 1; } }
      else if (blkWh <= 12) { if (d >= 40) { s = 1; } }
      else if (blkWh <= 16) { if (d >= 40) { s = 1; } }
      else if (blkWh <= 24) { if (d >= 8) { s = 1; } if (d >= 16) { s = 2; } if (d >= 32) { s = 3; } }
      else if (blkWh <= 32) { s = 1; if (d >= 4) { s = 2; } if (d >= 32) { s = 3; } }
      else { s = 3; }
    } else {
      if (blkWh <= 8) { if (d >= 40) { s = 1; } if (d >= 64) { s = 2; } }
      else if (blkWh <= 16) { if (d >= 20) { s = 1; } if (d >= 48) { s = 2; } }
      else if (blkWh <= 24) { if (d >= 4) { s = 3; } }
      else { s = 3; }
    }
    return s;
  }

  /* ---------- 5.20.5.5 루마 모드 목록 (get_intra_y_mode_set) ---------- */

  function jointToMode(d) {
    if (d < NON_DIRECTIONAL_MODES_COUNT) { return { y: REORDERED_Y_MODE[d], delta: 0 }; }
    var e = d - NON_DIRECTIONAL_MODES_COUNT;
    return { y: REORDERED_Y_MODE[Math.floor(e / TOTAL_ANGLE_DELTA_COUNT) + NON_DIRECTIONAL_MODES_COUNT], delta: (e % TOTAL_ANGLE_DELTA_COUNT) - MAX_ANGLE_DELTA };
  }
  function modeToJoint(y, delta) {
    var r = REORDERED_Y_MODE.indexOf(y);
    if (r < NON_DIRECTIONAL_MODES_COUNT) { return r; }
    return NON_DIRECTIONAL_MODES_COUNT + (r - NON_DIRECTIONAL_MODES_COUNT) * TOTAL_ANGLE_DELTA_COUNT + delta + MAX_ANGLE_DELTA;
  }

  // 모든 modeIdx(0..60)에 대한 결과 목록 — get_intra_y_mode_set을 modeIdx마다 그대로 돌린다.
  function yModeSet(modeIdx, left, above, ge8x8, area) {
    if (modeIdx < NON_DIRECTIONAL_MODES_COUNT) { return modeIdx; }
    modeIdx -= NON_DIRECTIONAL_MODES_COUNT;
    var sel = []; for (var i = 0; i < DIRECTIONAL_MODES_COUNT; i++) { sel[i] = 0; }
    var dirModes = [];
    if (ge8x8) {
      var count = 0, nb = [left, above];
      for (var dir = 0; dir < 2; dir++) {
        var mode = nb[dir];
        if (mode >= NON_DIRECTIONAL_MODES_COUNT) {
          mode -= NON_DIRECTIONAL_MODES_COUNT;
          if (count === 0 || mode !== dirModes[0]) {
            if (modeIdx === 0) { return mode + NON_DIRECTIONAL_MODES_COUNT; }
            modeIdx -= 1; sel[mode] = 1; dirModes[count] = mode; count += 1;
          }
        }
      }
      if (area > 64) {
        for (i = 1; i <= 4; i++) {
          for (var j = 0; j < count; j++) {
            for (var sgn = -1; sgn <= 1; sgn += 2) {
              var m2 = dirModes[j] + i * sgn;
              if (m2 < 0) { m2 += DIRECTIONAL_MODES_COUNT; } else if (m2 >= DIRECTIONAL_MODES_COUNT) { m2 -= DIRECTIONAL_MODES_COUNT; }
              if (!sel[m2]) {
                if (modeIdx === 0) { return m2 + NON_DIRECTIONAL_MODES_COUNT; }
                modeIdx -= 1; sel[m2] = 1;
              }
            }
          }
        }
      }
    }
    for (i = 0; i < DIRECTIONAL_MODES_COUNT; i++) {
      var m3 = DEFAULT_MODE_LIST_Y[i];
      if (!sel[m3]) {
        if (modeIdx === 0) { return m3 + NON_DIRECTIONAL_MODES_COUNT; }
        modeIdx -= 1;
      }
    }
    return null;
  }
  function yModeList(left, above, ge8x8, area) { var o = []; for (var k = 0; k < 61; k++) { o.push(yModeSet(k, left, above, ge8x8, area)); } return o; }

  // modeIdx를 실어 나르는 구문 (read_intra_y_mode)
  function modeIdxSyntax(k) {
    if (k < 7) { return { set: 0, index: k }; }
    if (k < 13) { return { set: 0, index: 7, offset: k - 7 }; }
    var e = k - 13;
    return { set: 1 + Math.floor(e / 16), second: e % 16 };
  }

  // 5.20.5.6 UV 목록 (get_intra_uv_mode_set): uvIdx = uv_mode (+ uv_mode_idx)
  function uvModeList(yMode) {
    var o = [];
    if (isDirectional(yMode)) { o.push(yMode); }
    DEFAULT_MODE_LIST_UV.forEach(function (m) { if (m !== yMode || !isDirectional(yMode)) { o.push(m); } });
    return o;
  }

  /* ---------- 7.13.5 CFL_DERIVED_ALPHA 표본 위치 ---------- */

  function cflSamples(w, h, availU, availL) {
    var numAbove, numLeft;
    if (availU && availL) {
      if (w > h * 2) { numLeft = 0; numAbove = NUM_REF_SAM_CFL; }
      else if (h > w * 2) { numAbove = 0; numLeft = NUM_REF_SAM_CFL; }
      else { numAbove = NUM_REF_SAM_CFL >> 1; numLeft = NUM_REF_SAM_CFL >> 1; }
    } else { numAbove = availU ? NUM_REF_SAM_CFL : 0; numLeft = availL ? NUM_REF_SAM_CFL : 0; }
    numAbove = Math.min(numAbove, w); numLeft = Math.min(numLeft, h);
    var o = { numAbove: numAbove, numLeft: numLeft, above: [], left: [] };
    if (numAbove > 0) { o.stepA = w / numAbove; for (var i = o.stepA >> 1; i < w; i += o.stepA) { o.above.push(i); } }
    if (numLeft > 0) { o.stepL = h / numLeft; for (var j = o.stepL >> 1; j < h; j += o.stepL) { o.left.push(j); } }
    return o;
  }

  var calc = { NAMES: NAMES, M: M, isDirectional: isDirectional, wideAngle: wideAngle, directional: directional, edgeStrength: edgeStrength,
    jointToMode: jointToMode, modeToJoint: modeToJoint, yModeSet: yModeSet, yModeList: yModeList, modeIdxSyntax: modeIdxSyntax,
    uvModeList: uvModeList, cflSamples: cflSamples,
    tables: { MODE_TO_ANGLE: MODE_TO_ANGLE, DR_INTRA_DERIVATIVE: DR_INTRA_DERIVATIVE, DR_INTERP_FILTER: DR_INTERP_FILTER, MRL_INDEX_TO_DELTA: MRL_INDEX_TO_DELTA,
      WAIP: WAIP, REORDERED_Y_MODE: REORDERED_Y_MODE, DEFAULT_MODE_LIST_Y: DEFAULT_MODE_LIST_Y, DEFAULT_MODE_LIST_UV: DEFAULT_MODE_LIST_UV } };

  if (typeof module !== 'undefined' && module.exports) { module.exports = calc; }
  if (typeof window === 'undefined') { return; }

  /* ================= 아래는 그리기 연결(브라우저) ================= */

  var SIZES = [4, 8, 16, 32, 64];
  var DIR_MODES = [M.V_PRED, M.H_PRED, M.D45_PRED, M.D135_PRED, M.D113_PRED, M.D157_PRED, M.D203_PRED, M.D67_PRED];
  function opts(list, fn) { return list.map(function (v) { return { value: v, label: fn ? fn(v) : String(v) }; }); }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  function pick1(v, list) { return list.indexOf(v) >= 0 ? v : list[0]; }
  function clampInt(v, a, b) { v = Number(v); if (isNaN(v)) { v = a; } return v < a ? a : (v > b ? b : v); }
  function neg(v) { return String(v).replace(/-/g, '−'); }
  function sgn(v) { return v > 0 ? '+' + v : neg(v); }

  var DIRP = 'Directional intra prediction process', SINGLE = 'Single directional prediction process', GENT = 'General',
    EDGES = 'Intra edge filter strength selection process', YTX = 'Compute transform type function';
  var R = {
    angle: [['7.13.2.7', DIRP, 19411, 'pAngle'], ['5.20.7.29', YTX, 10009, 'wide_angle_mapping'], ['9.2', 'mode_to_angle.h', 25789, 'Mode_To_Angle', 'av2tables']],
    deriv: [['9.2', 'dr_intra_derivative.h', 9871, 'Dr_Intra_Derivative', 'av2tables'], ['7.13.2.8', SINGLE, 19571, 'Dr_Intra_Derivative'], ['7.13.2.8', SINGLE, 19594, 'idx']],
    rows: [['7.13.2.1', GENT, 19150, 'aboveMrlIndex'], ['7.13.2.1', GENT, 19169, 'MrlIndex'], ['7.13.2.1', GENT, 19183, 'aboveMrlIndex']],
    interp: [['7.13.2.8', SINGLE, 19547, 'enableIdif'], ['7.13.2.8', SINGLE, 19582, 'Dr_Interp_Filter'], ['7.13.2.8', SINGLE, 19586, 'AboveRow']],
    edge: [['7.13.2.7', DIRP, 19424, 'enable_intra_edge_filter'], ['7.13.2.7', DIRP, 19450, 'applyIbp'], ['7.13.2.17', EDGES, 19969]],
    ibp: [['7.13.2.7', DIRP, 19420, 'applyIbp'], ['7.13.2.7', DIRP, 19491, 'useIBP'], ['7.13.2.7', DIRP, 19506, 'secondAngle']],
    mrl: [['7.13.2.7', DIRP, 19475, 'mrl_sec_index'], ['7.13.2.7', DIRP, 19486, 'Mrl_Index_To_Delta']],
    ylist: [['5.20.5.5', 'Read intra Y mode syntax', 7090, 'FIRST_MODE_COUNT'], ['5.20.5.5', 'Read intra Y mode syntax', 7100, 'Reordered_Y_Mode'], ['5.20.5.5', 'Read intra Y mode syntax', 7161, 'get_joint_mode'], ['5.20.5.5', 'Read intra Y mode syntax', 7175, 'Block_Width'], ['5.20.5.5', 'Read intra Y mode syntax', 7199, 'Default_Mode_List_Y']],
    uvlist: [['5.20.5.6', 'Read intra UV mode syntax', 7263, 'get_intra_uv_mode_set'], ['5.20.5.6', 'Read intra UV mode syntax', 7265, 'AngleDeltaUV'], ['5.20.5.6', 'Read intra UV mode syntax', 7291, 'Default_Mode_List_Uv']],
    cfl: [['7.13.5', 'Predict chroma from luma process', 22570, 'AvailUChroma'], ['7.13.5', 'Predict chroma from luma process', 22588, 'numAbove'], ['7.13.5', 'Predict chroma from luma process', 22598, 'step'], ['7.13.5', 'Predict chroma from luma process', 22632, 'implicitAlpha']]
  };

  /* ---------- 방향 모드 탐색기 엔진 ---------- */

  function sideOf(pAngle) { return pAngle < 90 ? 'top' : (pAngle > 180 ? 'left' : (pAngle === 90 ? 'top' : (pAngle === 180 ? 'left' : 'both'))); }

  var dirEngine = {
    defaults: function () { return { mode: M.D67_PRED, delta: 1, w: 16, h: 8, mrl: 0, plane: 0, sbTop: 0, ibp: 1, edge: 1, smoothA: 0, smoothL: 0, sec: 0, sx: 2, sy: 3 }; },
    normalize: function (p) {
      var q = { mode: pick1(Number(p.mode), DIR_MODES), delta: clampInt(p.delta, -3, 3), w: pick1(Number(p.w), SIZES), h: pick1(Number(p.h), SIZES),
        plane: Number(p.plane) === 1 ? 1 : 0, sbTop: Number(p.sbTop) ? 1 : 0, ibp: Number(p.ibp) ? 1 : 0, edge: Number(p.edge) ? 1 : 0,
        smoothA: Number(p.smoothA) ? 1 : 0, smoothL: Number(p.smoothL) ? 1 : 0, sec: Number(p.sec) ? 1 : 0 };
      q.mrl = q.plane === 1 ? 0 : clampInt(p.mrl, 0, 3);
      if (q.mrl === 0) { q.sec = 0; }
      q.sx = clampInt(p.sx, 0, q.w - 1); q.sy = clampInt(p.sy, 0, q.h - 1);
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'mode', label: '`YMode` (방향 모드 8개)', value: p.mode, options: opts(DIR_MODES, function (v) { return NAMES[v] + ' (' + MODE_TO_ANGLE[v] + '°)'; }) },
        { key: 'delta', label: '`AngleDeltaY` (× 3°)', value: p.delta, options: opts(range(-3, 3), sgn) },
        { key: 'w', label: '폭 w', value: p.w, options: opts(SIZES) },
        { key: 'h', label: '높이 h', value: p.h, options: opts(SIZES) },
        { key: 'plane', label: '평면', value: p.plane, options: [{ value: 0, label: '루마 (IDIF 4탭)' }, { value: 1, label: '크로마 (2탭)' }] },
        { key: 'mrl', label: '`mrl_index` (MRLS 참조 줄)', value: p.mrl, options: p.plane === 1 ? [{ value: 0, label: '0 (크로마는 늘 0)' }] : opts([0, 1, 2, 3], function (v) { return v + (v ? ' (' + (v + 1) + '번째 줄, 각 ' + sgn(MRL_INDEX_TO_DELTA[v]) + '°)' : ' (바로 옆 줄)'); }) }
      ];
      if (p.mrl > 0) {
        c.push({ key: 'sbTop', label: '블록이 superblock 위 경계에 붙음', value: p.sbTop, options: [{ value: 0, label: '아니오' }, { value: 1, label: '예 (위 줄은 0번)' }] });
        c.push({ key: 'sec', label: '`mrl_sec_index`', value: p.sec, options: [{ value: 0, label: '0' }, { value: 1, label: '1 (옆 줄 예측과 평균)' }] });
      }
      c.push({ key: 'edge', label: '`enable_intra_edge_filter`', value: p.edge, options: [{ value: 1, label: '1' }, { value: 0, label: '0' }] });
      c.push({ key: 'ibp', label: '`enable_ibp`', value: p.ibp, options: [{ value: 1, label: '1' }, { value: 0, label: '0' }] });
      c.push({ key: 'smoothA', label: '위 이웃이 SMOOTH 계열', value: p.smoothA, options: [{ value: 0, label: '아니오' }, { value: 1, label: '예' }] });
      c.push({ key: 'smoothL', label: '왼쪽 이웃이 SMOOTH 계열', value: p.smoothL, options: [{ value: 0, label: '아니오' }, { value: 1, label: '예' }] });
      c.push({ key: 'sx', label: '샘플 열 j', value: p.sx, options: opts(range(0, p.w - 1)) });
      c.push({ key: 'sy', label: '샘플 행 i', value: p.sy, options: opts(range(0, p.h - 1)) });
      return c;
    },
    pick: function (p, x, y) {
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) { return null; }
      var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); q.sx = x; q.sy = y; return q;
    },
    model: function (p) {
      var e = directional(p);
      var nl = p.plane === 0 ? 4 : 1;
      var lines = []; for (var k = 0; k < nl; k++) { lines.push({ k: k, used: k === e.mrl }); }
      var ext = p.w + p.h - 1 + 2 * (nl - 1);
      var rad = e.pAngle * Math.PI / 180;
      // pAngle은 수평 오른쪽에서 반시계로 잰 각이며, 예측은 그 방향의 참조에서 블록 쪽으로 온다.
      var dir = { dx: -Math.cos(rad), dy: Math.sin(rad) };
      var main = e.taps.filter(function (t) { return t.main; });
      var proj = null;
      if (main.length) {
        var a = main[0];
        proj = { x: a.x, y: a.y };
        if (main.length === 2 && !a.pad && !main[1].pad && e.shift) {
          var f = e.shift / 32;
          proj = { x: a.x + (main[1].x - a.x) * f, y: a.y + (main[1].y - a.y) * f };
        }
      }
      return { w: p.w, h: p.h, xMin: -nl, yMin: -nl, xMax: ext, yMax: ext, lines: lines, topTo: ext, leftTo: ext,
        side: sideOf(e.pAngle), dir: dir, pick: { x: p.sx, y: p.sy }, taps: e.taps, proj: proj };
    },
    info: function (p, kit) {
      var e = directional(p), kv = window.IntraFig.kvTable, chips = kit.chipsHTML;
      var h = '<h4>① pAngle과 광각</h4>' + kv([
        ['pAngle', 'Mode_To_Angle[ ' + NAMES[p.mode] + ' ] ' + MODE_TO_ANGLE[p.mode] + ' + ( ' + neg(p.delta) + ' ) × ANGLE_STEP 3 + Mrl_Index_To_Delta[ ' + e.mrl + ' ] ' + neg(MRL_INDEX_TO_DELTA[e.mrl]) + ' = ' + neg(e.pAngle0) + '°'],
        ['wide_angle_mapping', e.wide.rule + (e.wide.changed ? ' → ' + neg(e.pAngle) + '°' : '')],
        ['예측에 쓰는 pAngle', neg(e.pAngle) + '°']
      ], kit) + '<div class="if-chips">' + chips(R.angle) + '</div>';
      var bt = e.branch;
      var rows = [['경우', bt]];
      var pa = e.pAngle;
      if (e.dx !== undefined) { rows.push(['dx', 'Dr_Intra_Derivative[ ' + (pa < 90 ? pa : 180 - pa) + ' ] = ' + e.dx]); }
      if (e.dy !== undefined) { rows.push(['dy', 'Dr_Intra_Derivative[ ' + (pa > 180 ? 270 - pa : pa - 90) + ' ] = ' + e.dy + (e.useDy ? '' : ' (이 샘플은 위 줄로 끝나 쓰지 않음)')]); }
      if (e.idx !== undefined) {
        rows.push(['idx', neg(e.idx)]);
        rows.push(['base', neg(e.base) + (e.maxBase !== undefined ? ' (maxBase ' + e.maxBase + ')' : '')]);
        rows.push(['shift (1/32)', '( idx >> 1 ) & 0x1F = ' + e.shift]);
      }
      if (e.clamped) { rows.push(['끝 넘김', 'base ≥ maxBase' + (e.idif ? ' + 1' : '') + '이라 끝 샘플을 그대로 쓴다.']); }
      rows.push(['탭', e.taps.map(function (t) {
        return t.arr + '[ ' + neg(t.k) + ' ]' + (t.pad ? ' (= [ ' + neg(t.src) + ' ] 복사)' : '') + ' → (' + neg(t.x) + ', ' + neg(t.y) + ')' + (t.copy ? '' : ' × ' + neg(t.c));
      }).join(' · ')]);
      rows.push(['필터', e.idif ? 'Dr_Interp_Filter[ shift ] 4탭(합 128), Round2( s, 7 )' : '( 32 − shift, shift ) 2탭, Round2( …, 5 )']);
      h += '<h4>② 고른 샘플 (j ' + p.sx + ', i ' + p.sy + ')의 참조 위치</h4>' + kv(rows, kit) +
        '<div class="if-chips">' + chips(R.deriv.concat(R.interp)) + '</div>';
      h += '<h4>③ 참조 줄 (MRLS)</h4>' + kv([
        ['MrlIndex', e.mrl + (p.plane ? ' (크로마는 0)' : '')],
        ['위 줄', 'y = −1 − aboveMrlIndex = ' + neg(-1 - e.aboveMrl) + (p.sbTop && e.mrl ? ' (superblock 위 경계라 aboveMrlIndex = 0)' : '')],
        ['왼쪽 열', 'x = −1 − MrlIndex = ' + neg(-1 - e.mrl)],
        ['두 번째 예측', e.secLine ? 'mrl_sec_index 1 → 바로 옆 줄(AboveSecRow·LeftSecCol)로 한 번 더 예측해 ( pred + pred2 + 1 ) >> 1' : (e.mrl ? 'mrl_sec_index 0 (또는 4×4)이라 하지 않음' : '—')]
      ], kit) + '<div class="if-chips">' + chips(R.rows.concat(R.mrl)) + '</div>';
      var ef = e.edge;
      var efRows = [['적용', ef.on ? '한다 (enable_intra_edge_filter 1, MrlIndex 0, pAngle ≠ 90·180)' : '안 한다' + (e.mrl ? ' — MrlIndex ≠ 0' : (e.pAngle === 90 || e.pAngle === 180 ? ' — pAngle이 90 또는 180' : ' — enable_intra_edge_filter 0'))]];
      if (ef.on) {
        efRows.push(['위 가장자리', 'angleAbove ' + neg(ef.angleAbove) + ', filterType ' + ef.ftA + ' → 세기 ' + ef.strengthA]);
        efRows.push(['왼쪽 가장자리', 'angleLeft ' + neg(ef.angleLeft) + ', filterType ' + ef.ftL + ' → 세기 ' + ef.strengthL]);
        efRows.push(['모서리 필터', ef.corner ? '한다 — LeftCol[ −1 ] = AboveRow[ −1 ] = Round2( 5·LeftCol[ 0 ] + 6·AboveRow[ −1 ] + 5·AboveRow[ 0 ], 4 )' : '안 한다 (applyIbp도 90 < pAngle < 180도 아니거나 w + h < 24)']);
        efRows.push(['오른쪽 위 · 왼쪽 아래까지 거르기', (ef.needRight ? '위 줄은 + h개 더' : '위 줄은 w개까지') + ' · ' + (ef.needBottom ? '왼쪽 열은 + w개 더' : '왼쪽 열은 h개까지')]);
      }
      h += '<h4>④ 가장자리 필터 (intra edge filter)</h4>' + kv(efRows, kit) + '<div class="if-chips">' + chips(R.edge) + '</div>';
      var ibRows = [['applyIbp', (e.applyIbp ? 1 : 0) + ' (enable_ibp && not4x4)'], ['useIBP', e.useIBP ? '1 — AngleDelta 짝수, 루마, pAngle < 90 또는 > 180, MrlIndex 0' :
        '0 — ' + [!e.applyIbp ? 'applyIbp 0' : '', p.delta % 2 ? 'AngleDelta 홀수' : '', p.plane ? '크로마' : '', (e.pAngle >= 90 && e.pAngle <= 180) ? 'pAngle이 90..180' : '', e.mrl ? 'MrlIndex ≠ 0' : ''].filter(Boolean).join(', ')]];
      if (e.useIBP) {
        ibRows.push(['두 번째 방향', 'secondAngle = ' + neg(e.secondAngle) + '° (반대 방향)']);
        ibRows.push(['가중치', 'ibp_weights( ' + e.ibpWeightAngle + ' ) — 16×16 가중치를 블록에 늘려 pred × s + secondPred × ( 128 − s ), Round2 7']);
      }
      h += '<h4>⑤ IBP (인트라 양방향 예측)</h4>' + kv(ibRows, kit) + '<div class="if-chips">' + chips(R.ibp) + '</div>';
      h += '<p class="if-note">AboveRow·LeftCol은 위·왼쪽이 가용하고 오른쪽 위·왼쪽 아래도 충분히 가용하다고 둔 자리입니다. 가장자리·모서리 필터는 이 자리의 값을 바꾸며 위치는 그대로입니다.</p>';
      return h;
    },
    presets: [
      { label: '예시: D67 + 1, 16×8', params: { mode: M.D67_PRED, delta: 1, w: 16, h: 8, mrl: 0, plane: 0, sx: 2, sy: 3, edge: 1, ibp: 1 } },
      { label: '예시: 8×16 D45 − 3 → 광각', params: { mode: M.D45_PRED, delta: -3, w: 8, h: 16, mrl: 0, plane: 0, sx: 0, sy: 0, edge: 1, ibp: 1 } },
      { label: '예시: D135, 왼쪽 열로 넘어감', params: { mode: M.D135_PRED, delta: 0, w: 8, h: 8, mrl: 0, plane: 0, sx: 0, sy: 5, edge: 1, ibp: 1 } },
      { label: '예시: V, mrl_index 2', params: { mode: M.V_PRED, delta: 0, w: 8, h: 8, mrl: 2, plane: 0, sx: 0, sy: 0, edge: 1, ibp: 1 } }
    ]
  };

  /* ---------- 루마 모드 목록 계산기 ---------- */

  var BS = [[4, 4], [4, 8], [8, 4], [8, 8], [8, 16], [16, 8], [16, 16], [4, 16], [16, 4], [32, 32], [8, 32], [64, 64]];
  function jointLabel(d) { var m = jointToMode(d); return d + ' ' + NAMES[m.y].replace('_PRED', '') + (isDirectional(m.y) ? ' ' + sgn(m.delta) : ''); }
  var jointOpts = range(0, 60).map(function (d) { return { value: d, label: jointLabel(d) }; });

  var ylistEngine = {
    defaults: function () { return { left: modeToJoint(M.V_PRED, 0), above: modeToJoint(M.D45_PRED, 2), bs: 6, k: 5 }; },
    normalize: function (p) { return { left: clampInt(p.left, 0, 60), above: clampInt(p.above, 0, 60), bs: clampInt(p.bs, 0, BS.length - 1), k: clampInt(p.k, 0, 60) }; },
    controls: function (p) {
      return [
        { key: 'left', label: '왼쪽 이웃 `IntraJointMode`', value: p.left, options: jointOpts, note: '이웃이 프레임 밖이거나 인터 블록이면 DC_PRED(0).' },
        { key: 'above', label: '위 이웃 `IntraJointMode`', value: p.above, options: jointOpts },
        { key: 'bs', label: '블록 크기', value: p.bs, options: BS.map(function (b, i) { return { value: i, label: b[0] + '×' + b[1] }; }) },
        { key: 'k', label: 'modeIdx (구문이 실어 온 번호)', value: p.k, options: opts(range(0, 60)) }
      ];
    },
    render: function (p, kit) {
      // BLOCK_8X8보다 작은 MiSize는 BLOCK_4X4·4X8·8X4뿐이다(블록 크기 번호표).
      var b = BS[p.bs], ge8 = !((b[0] === 4 && b[1] === 4) || (b[0] === 4 && b[1] === 8) || (b[0] === 8 && b[1] === 4));
      var L = yModeList(p.left, p.above, ge8, b[0] * b[1]);
      var syn = modeIdxSyntax(p.k), m = jointToMode(L[p.k]);
      var h = window.IntraFig.kvTable([
        ['조건', 'MiSize ≥ BLOCK_8X8: ' + (ge8 ? '예' : '아니오 (이웃을 보지 않음)') + ' · 면적 ' + b[0] * b[1] + (b[0] * b[1] > 64 ? ' > 64 (이웃 ±1..4도 넣음)' : ' ≤ 64 (이웃 ±는 넣지 않음)')],
        ['modeIdx ' + p.k + '의 구문', 'y_mode_set ' + syn.set + (syn.set === 0 ? ', y_mode_index ' + syn.index + (syn.offset !== undefined ? ', y_mode_offset ' + syn.offset : '') : ', y_second_mode ' + syn.second)],
        ['결과', 'IntraJointMode ' + L[p.k] + ' → YMode ' + NAMES[m.y] + (isDirectional(m.y) ? ', AngleDeltaY ' + sgn(m.delta) : '')]
      ], kit);
      h += '<h4>modeIdx 0..60이 가리키는 결합 모드</h4><p class="sub-lead">' + kit.fmt('0~6은 `y_mode_index`만, 7~12는 index 7 + `y_mode_offset`, 13~60은 `y_mode_set` 1~3 + `y_second_mode`(16개씩)로 실린다.') + '</p>' +
        '<ol class="if-list" aria-label="modeIdx 목록">' + L.map(function (d, i) {
          var mm = jointToMode(d);
          return '<li' + (i === p.k ? ' class="on"' : '') + '><span class="if-i">' + i + '</span>' + NAMES[mm.y].replace('_PRED', '') + (isDirectional(mm.y) ? ' ' + sgn(mm.delta) : '') + '</li>';
        }).join('') + '</ol>';
      var uv = uvModeList(m.y);
      h += '<h4>이 YMode일 때 크로마 uv_mode 목록</h4><p class="sub-lead">' + kit.fmt('`uv_mode` 0~6, 7이면 + `uv_mode_idx`(0~5)로 13개를 고른다. YMode가 방향 모드면 맨 앞에 YMode가 오고 그때만 `AngleDeltaUV` = `AngleDeltaY`. CFL은 `is_cfl`로 따로.') + '</p>' +
        '<ol class="if-list" aria-label="uv_mode 목록">' + uv.map(function (u, i) { return '<li><span class="if-i">' + i + '</span>' + NAMES[u].replace('_PRED', '') + '</li>'; }).join('') + '</ol>';
      return h + '<div class="if-chips">' + kit.chipsHTML(R.ylist.concat(R.uvlist)) + '</div>';
    },
    presets: [
      { label: '왼쪽 V, 위 D45 + 2, 16×16', params: { left: modeToJoint(M.V_PRED, 0), above: modeToJoint(M.D45_PRED, 2), bs: 6, k: 5 } },
      { label: '이웃 모두 DC', params: { left: 0, above: 0, bs: 6, k: 5 } },
      { label: '8×8 (면적 64)', params: { left: modeToJoint(M.H_PRED, -1), above: modeToJoint(M.H_PRED, -1), bs: 3, k: 6 } }
    ]
  };

  /* ---------- CFL 유도 alpha 표본 위치 ---------- */

  var CS = [4, 8, 16, 32, 64];
  var cflEngine = {
    defaults: function () { return { w: 16, h: 16, u: 1, l: 1 }; },
    normalize: function (p) { return { w: pick1(Number(p.w), CS), h: pick1(Number(p.h), CS), u: Number(p.u) ? 1 : 0, l: Number(p.l) ? 1 : 0 }; },
    controls: function (p) {
      return [
        { key: 'w', label: 'w (크로마 변환 블록 폭)', value: p.w, options: opts(CS) },
        { key: 'h', label: 'h (크로마 변환 블록 높이)', value: p.h, options: opts(CS) },
        { key: 'u', label: '`AvailUChroma` (위)', value: p.u, options: [{ value: 1, label: '1' }, { value: 0, label: '0' }] },
        { key: 'l', label: '`AvailLChroma` (왼쪽)', value: p.l, options: [{ value: 1, label: '1' }, { value: 0, label: '0' }] }
      ];
    },
    render: function (p, kit) {
      var o = cflSamples(p.w, p.h, p.u, p.l);
      var h = window.IntraFig.kvTable([
        ['numAbove · numLeft', o.numAbove + ' · ' + o.numLeft + (p.u && p.l ? (p.w > p.h * 2 ? ' (w > 2h라 위만)' : p.h > p.w * 2 ? ' (h > 2w라 왼쪽만)' : ' (위·왼쪽 반반)') : '')],
        ['위 표본 열 (step ' + (o.stepA || '—') + ')', o.above.length ? o.above.join(', ') : '—'],
        ['왼쪽 표본 행 (step ' + (o.stepL || '—') + ')', o.left.length ? o.left.join(', ') : '—'],
        ['alpha', o.above.length + o.left.length ? '표본 ' + (o.above.length + o.left.length) + '쌍의 (다운샘플 루마, 크로마)로 sumX·sumY·sumXY·sumXX를 모아 der = sumXX − sumX² / count, nor = sumXY − sumX·sumY / count, implicitAlpha = resolve_division( nor, der, 8 )' : '표본이 없어 implicitAlpha = 0']
      ], kit);
      h += '<p class="if-note">' + kit.fmt('`cfl_index`가 CFL_EXPLICIT이면 alpha = `CflAlphaU`(또는 V) × 32를 비트스트림에서 받는다. 예측은 크로마 DC 예측값 + Round2Signed( alpha × ( L − lumaAvg ), 11 )이며 lumaAvg는 위·왼쪽 이웃의 다운샘플 루마 평균이다.') + '</p>';
      return h + '<div class="if-chips">' + kit.chipsHTML(R.cfl) + '</div>';
    },
    presets: [
      { label: '16×16 위·왼쪽', params: { w: 16, h: 16, u: 1, l: 1 } },
      { label: '32×8 (w > 2h)', params: { w: 32, h: 8, u: 1, l: 1 } },
      { label: '8×8 위만', params: { w: 8, h: 8, u: 1, l: 0 } }
    ]
  };

  function section(id, title, lead) {
    return '<section class="if-sec" id="' + id + '" aria-labelledby="' + id + '-h"><h3 id="' + id + '-h">' + title + '</h3>' +
      (lead ? '<p class="sub-lead">' + lead + '</p>' : '') + '<div class="if-mount"></div></section>';
  }

  window.CARD_FIG = {
    calc: calc,
    mount: function (host, kit) {
      host.innerHTML =
        section('fig-dir', '방향 모드 탐색기 — pAngle·광각·MRLS·참조 위치·필터·IBP', kit.fmt('YMode와 `AngleDeltaY`, 블록 크기, `mrl_index`를 고르고 블록 안 샘플을 누르세요. 7.13.2.7·7.13.2.8의 식 그대로 pAngle, 참조 배열(AboveRow·LeftCol)의 탭 위치와 계수, 가장자리 필터 세기, IBP 여부를 계산합니다. 인터-인트라가 아닌 인트라 블록으로 둡니다.')) +
        section('fig-ylist', '루마 모드 목록 계산기', kit.fmt('왼쪽·위 이웃의 결합 모드(`IntraJointMode`)로 `get_intra_y_mode_set`이 만드는 61개 순서를 계산하고, 그 번호를 실어 나르는 구문을 보입니다(5.20.5.5).')) +
        section('fig-cfl', 'CFL 유도 alpha의 표본 위치', kit.fmt('`cfl_index`가 CFL_DERIVED_ALPHA일 때 alpha를 구하는 이웃 표본 위치를 계산합니다(7.13.5). 위치는 크로마 샘플 단위입니다.'));
      var mounts = host.querySelectorAll('.if-mount');
      var F = window.IntraFig;
      return { dir: F.dir(mounts[0], dirEngine, kit), ylist: F.panel(mounts[1], ylistEngine, kit), cfl: F.panel(mounts[2], cflEngine, kit) };
    }
  };
})();
