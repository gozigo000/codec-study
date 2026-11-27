/* VVC 인터 그림 엔진 — merge 후보 위치·순서, MMVD 오프셋, GPM 가중치·움직임 저장, affine 서브블록 MV·PROF,
   AMVR 정밀도, 보간 필터 표, DMVR·BDOF·PROF 적용 판정, 시간 후보 MV 압축·스케일링.
   근거(JVET-AN2001-v2): 공간 merge 8.5.2.3, 목록 8.5.2.2·8.5.2.4~8.5.2.6, MMVD 7.4.12.7(Table 17·18)·8.5.2.7,
   GPM 7.4.12.7·8.5.4.2·8.5.7.2(Table 36·37)·8.5.7.3, affine 8.5.5.9, AMVR 7.4.12.5(Table 16)·8.5.2.9·8.5.2.14,
   보간 8.5.6.3(Table 27~35), DMVR 8.5.1, BDOF 8.5.6.1, PROF 8.5.5.9, TMVP 8.5.2.11·8.5.2.12·8.5.2.15, 이웃 가용성 6.4.4.
   계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다. 그리기는 assets/interfig.js가 맡는다.
   MV 값은 규격처럼 루마 1/16 샘플 단위 정수다. */
(function () {
  'use strict';

  /* ---------- 규격 표 ---------- */

  // Table 17 — MmvdDistance[ ph_mmvd_fullpel_only_flag ][ mmvd_distance_idx ]
  var MMVD_DIST = [[1, 2, 4, 8, 16, 32, 64, 128], [4, 8, 16, 32, 64, 128, 256, 512]];
  // Table 18 — MmvdSign[ mmvd_direction_idx ] = [ x, y ]
  var MMVD_SIGN = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // Table 36 — merge_gpm_partition_idx 0..63 → angleIdx, distanceIdx
  var GPM_ANGLE = [0, 0, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 8, 8, 11, 11, 11, 11, 12, 12, 12, 12, 13, 13, 13, 13,
    14, 14, 14, 14, 16, 16, 18, 18, 18, 19, 19, 19, 20, 20, 20, 21, 21, 21, 24, 24, 27, 27, 27, 28, 28, 28, 29, 29, 29, 30, 30, 30];
  var GPM_DIST = [1, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 1, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3,
    0, 1, 2, 3, 1, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3];
  // Table 37 — disLut[ idx ]
  var DISLUT = { 0: 8, 2: 8, 3: 8, 4: 4, 5: 4, 6: 2, 8: 0, 10: -2, 11: -4, 12: -4, 13: -8, 14: -8, 16: -8, 18: -8, 19: -8, 20: -4,
    21: -4, 22: -2, 24: 0, 26: 2, 27: 4, 28: 4, 29: 8, 30: 8 };
  // Table 16 — AmvrShift (키: amvr_flag 또는 amvr_flag-amvr_precision_idx)
  var AMVR = {
    normal: { '0': 2, '1-0': 3, '1-1': 4, '1-2': 6 },
    affine: { '0': 2, '1-0': 0, '1-1': 4 },
    ibc: { '1-0': 4, '1-1': 6 }
  };
  // 8.5.6.6.2 — bcwWLut[ bcwIdx ] (w1), w0 = 8 − w1
  var BCW_W1 = [4, 5, 3, 10, -2];

  // Table 27·28·29·30·31·32 (루마, 1/16 위치 p → 8탭) · Table 33·34·35 (크로마, 1/32 위치 p → 4탭). 빈 칸은 규격 표에 행이 없는 위치.
  var FILTERS = {
    T27: { name: 'Table 27 — 루마 8탭 (기본)', unit: 16, rows: {
      1: [0, 1, -3, 63, 4, -2, 1, 0], 2: [-1, 2, -5, 62, 8, -3, 1, 0], 3: [-1, 3, -8, 60, 13, -4, 1, 0], 4: [-1, 4, -10, 58, 17, -5, 1, 0],
      5: [-1, 4, -11, 52, 26, -8, 3, -1], 6: [-1, 3, -9, 47, 31, -10, 4, -1], 7: [-1, 4, -11, 45, 34, -10, 4, -1],
      8: [-1, 4, -11, 40, 40, -11, 4, -1], 9: [-1, 4, -10, 34, 45, -11, 4, -1], 10: [-1, 4, -10, 31, 47, -9, 3, -1], 11: [-1, 3, -8, 26, 52, -11, 4, -1],
      12: [0, 1, -5, 17, 58, -10, 4, -1], 13: [0, 1, -4, 13, 60, -8, 3, -1], 14: [0, 1, -3, 8, 62, -5, 2, -1], 15: [0, 1, -2, 4, 63, -3, 1, 0] } },
    T27h: { name: 'Table 27 — p = 8, hpelIfIdx = 1 (1/2 샘플 대체 필터)', unit: 16, rows: { 8: [0, 3, 9, 20, 20, 9, 3, 0] } },
    T28: { name: 'Table 28 — 루마, scalingRatio > 20 480', unit: 16, rows: {
      0: [-1, -5, 17, 42, 17, -5, -1, 0], 1: [0, -5, 15, 41, 19, -5, -1, 0], 2: [0, -5, 13, 40, 21, -4, -1, 0], 3: [0, -5, 11, 39, 24, -4, -2, 1],
      4: [0, -5, 9, 38, 26, -3, -2, 1], 5: [0, -5, 7, 38, 28, -2, -3, 1], 6: [1, -5, 5, 36, 30, -1, -3, 1], 7: [1, -4, 3, 35, 32, 0, -4, 1],
      8: [1, -4, 2, 33, 33, 2, -4, 1], 9: [1, -4, 0, 32, 35, 3, -4, 1], 10: [1, -3, -1, 30, 36, 5, -5, 1], 11: [1, -3, -2, 28, 38, 7, -5, 0],
      12: [1, -2, -3, 26, 38, 9, -5, 0], 13: [1, -2, -4, 24, 39, 11, -5, 0], 14: [0, -1, -4, 21, 40, 13, -5, 0], 15: [0, -1, -5, 19, 41, 15, -5, 0] } },
    T29: { name: 'Table 29 — 루마, scalingRatio > 28 672', unit: 16, rows: {
      0: [-4, 2, 20, 28, 20, 2, -4, 0], 1: [-4, 0, 19, 29, 21, 5, -4, -2], 2: [-4, -1, 18, 29, 22, 6, -4, -2], 3: [-4, -1, 16, 29, 23, 7, -4, -2],
      4: [-4, -1, 16, 28, 24, 7, -4, -2], 5: [-4, -1, 14, 28, 25, 8, -4, -2], 6: [-3, -3, 14, 27, 26, 9, -3, -3],
      7: [-3, -1, 12, 28, 25, 10, -4, -3], 8: [-3, -3, 11, 27, 27, 11, -3, -3], 9: [-3, -4, 10, 25, 28, 12, -1, -3],
      10: [-3, -3, 9, 26, 27, 14, -3, -3], 11: [-2, -4, 8, 25, 28, 14, -1, -4], 12: [-2, -4, 7, 24, 28, 16, -1, -4],
      13: [-2, -4, 7, 23, 29, 16, -1, -4], 14: [-2, -4, 6, 22, 29, 18, -1, -4], 15: [-2, -4, 5, 21, 29, 19, 0, -4] } },
    T30: { name: 'Table 30 — 루마 affine (4×4 서브블록)', unit: 16, rows: {
      1: [0, 1, -3, 63, 4, -2, 1, 0], 2: [0, 1, -5, 62, 8, -3, 1, 0], 3: [0, 2, -8, 60, 13, -4, 1, 0], 4: [0, 3, -10, 58, 17, -5, 1, 0],
      5: [0, 3, -11, 52, 26, -8, 2, 0], 6: [0, 2, -9, 47, 31, -10, 3, 0], 7: [0, 3, -11, 45, 34, -10, 3, 0], 8: [0, 3, -11, 40, 40, -11, 3, 0],
      9: [0, 3, -10, 34, 45, -11, 3, 0], 10: [0, 3, -10, 31, 47, -9, 2, 0], 11: [0, 2, -8, 26, 52, -11, 3, 0], 12: [0, 1, -5, 17, 58, -10, 3, 0],
      13: [0, 1, -4, 13, 60, -8, 2, 0], 14: [0, 1, -3, 8, 62, -5, 1, 0], 15: [0, 1, -2, 4, 63, -3, 1, 0] } },
    T31: { name: 'Table 31 — 루마 affine, scalingRatio > 20 480', unit: 16, rows: {
      0: [0, -6, 17, 42, 17, -5, -1, 0], 1: [0, -5, 15, 41, 19, -5, -1, 0], 2: [0, -5, 13, 40, 21, -4, -1, 0], 3: [0, -5, 11, 39, 24, -4, -1, 0],
      4: [0, -5, 9, 38, 26, -3, -1, 0], 5: [0, -5, 7, 38, 28, -2, -2, 0], 6: [0, -4, 5, 36, 30, -1, -2, 0], 7: [0, -3, 3, 35, 32, 0, -3, 0],
      8: [0, -3, 2, 33, 33, 2, -3, 0], 9: [0, -3, 0, 32, 35, 3, -3, 0], 10: [0, -2, -1, 30, 36, 5, -4, 0], 11: [0, -2, -2, 28, 38, 7, -5, 0],
      12: [0, -1, -3, 26, 38, 9, -5, 0], 13: [0, -1, -4, 24, 39, 11, -5, 0], 14: [0, -1, -4, 21, 40, 13, -5, 0], 15: [0, -1, -5, 19, 41, 15, -5, 0] } },
    T32: { name: 'Table 32 — 루마 affine, scalingRatio > 28 672', unit: 16, rows: {
      0: [0, -2, 20, 28, 20, 2, -4, 0], 1: [0, -4, 19, 29, 21, 5, -6, 0], 2: [0, -5, 18, 29, 22, 6, -6, 0], 3: [0, -5, 16, 29, 23, 7, -6, 0],
      4: [0, -5, 16, 28, 24, 7, -6, 0], 5: [0, -5, 14, 28, 25, 8, -6, 0], 6: [0, -6, 14, 27, 26, 9, -6, 0], 7: [0, -4, 12, 28, 25, 10, -7, 0],
      8: [0, -6, 11, 27, 27, 11, -6, 0], 9: [0, -7, 10, 25, 28, 12, -4, 0], 10: [0, -6, 9, 26, 27, 14, -6, 0], 11: [0, -6, 8, 25, 28, 14, -5, 0],
      12: [0, -6, 7, 24, 28, 16, -5, 0], 13: [0, -6, 7, 23, 29, 16, -5, 0], 14: [0, -6, 6, 22, 29, 18, -5, 0], 15: [0, -6, 5, 21, 29, 19, -4, 0] } },
    T33: { name: 'Table 33 — 크로마 4탭 (기본)', unit: 32, rows: {
      1: [-1, 63, 2, 0], 2: [-2, 62, 4, 0], 3: [-2, 60, 7, -1], 4: [-2, 58, 10, -2], 5: [-3, 57, 12, -2], 6: [-4, 56, 14, -2], 7: [-4, 55, 15, -2],
      8: [-4, 54, 16, -2], 9: [-5, 53, 18, -2], 10: [-6, 52, 20, -2], 11: [-6, 49, 24, -3], 12: [-6, 46, 28, -4], 13: [-5, 44, 29, -4],
      14: [-4, 42, 30, -4], 15: [-4, 39, 33, -4], 16: [-4, 36, 36, -4], 17: [-4, 33, 39, -4], 18: [-4, 30, 42, -4], 19: [-4, 29, 44, -5],
      20: [-4, 28, 46, -6], 21: [-3, 24, 49, -6], 22: [-2, 20, 52, -6], 23: [-2, 18, 53, -5], 24: [-2, 16, 54, -4], 25: [-2, 15, 55, -4],
      26: [-2, 14, 56, -4], 27: [-2, 12, 57, -3], 28: [-2, 10, 58, -2], 29: [-1, 7, 60, -2], 30: [0, 4, 62, -2], 31: [0, 2, 63, -1] } },
    T34: { name: 'Table 34 — 크로마, 약 1.5배', unit: 32, rows: {
      0: [12, 40, 12, 0], 1: [11, 40, 13, 0], 2: [10, 40, 15, -1], 3: [9, 40, 16, -1], 4: [8, 40, 17, -1], 5: [8, 39, 18, -1], 6: [7, 39, 19, -1],
      7: [6, 38, 21, -1], 8: [5, 38, 22, -1], 9: [4, 38, 23, -1], 10: [4, 37, 24, -1], 11: [3, 36, 25, 0], 12: [3, 35, 26, 0], 13: [2, 34, 28, 0],
      14: [2, 33, 29, 0], 15: [1, 33, 30, 0], 16: [1, 31, 31, 1], 17: [0, 30, 33, 1], 18: [0, 29, 33, 2], 19: [0, 28, 34, 2], 20: [0, 26, 35, 3],
      21: [0, 25, 36, 3], 22: [-1, 24, 37, 4], 23: [-1, 23, 38, 4], 24: [-1, 22, 38, 5], 25: [-1, 21, 38, 6], 26: [-1, 19, 39, 7],
      27: [-1, 18, 39, 8], 28: [-1, 17, 40, 8], 29: [-1, 16, 40, 9], 30: [-1, 15, 40, 10], 31: [0, 13, 40, 11] } },
    T35: { name: 'Table 35 — 크로마, 약 2배', unit: 32, rows: {
      0: [17, 30, 17, 0], 1: [17, 30, 18, -1], 2: [16, 30, 18, 0], 3: [16, 30, 18, 0], 4: [15, 30, 18, 1], 5: [14, 30, 18, 2], 6: [13, 29, 19, 3],
      7: [13, 29, 19, 3], 8: [12, 29, 20, 3], 9: [11, 28, 21, 4], 10: [10, 28, 22, 4], 11: [10, 27, 22, 5], 12: [9, 27, 23, 5], 13: [9, 26, 24, 5],
      14: [8, 26, 24, 6], 15: [7, 26, 25, 6], 16: [7, 25, 25, 7], 17: [6, 25, 26, 7], 18: [6, 24, 26, 8], 19: [5, 24, 26, 9], 20: [5, 23, 27, 9],
      21: [5, 22, 27, 10], 22: [4, 22, 28, 10], 23: [4, 21, 28, 11], 24: [3, 20, 29, 12], 25: [3, 19, 29, 13], 26: [3, 19, 29, 13],
      27: [2, 18, 30, 14], 28: [1, 18, 30, 15], 29: [0, 18, 30, 16], 30: [0, 18, 30, 16], 31: [-1, 18, 30, 17] } }
  };

  /* ---------- 산술 도우미 (규격 연산자 그대로) ---------- */

  function sign(v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); }
  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function idiv(a, b) { var q = a / b; return q < 0 ? Math.ceil(q) : Math.floor(q); }     // "/" — 0 쪽으로 버림(5.2)
  function shr(v, n) { return Math.floor(v / Math.pow(2, n)); }                       // ">>" 산술 시프트(32비트를 넘는 중간값도)
  function floorLog2(n) { var k = 0; while (Math.pow(2, k + 1) <= n) { k++; } return k; }
  var MV_MIN = -131072, MV_MAX = 131071;                                               // −2^17, 2^17 − 1

  // 8.5.2.14 — 수식 (608)~(610)
  function roundMv(v, rightShift, leftShift) {
    var off = rightShift === 0 ? 0 : Math.pow(2, rightShift - 1) - 1;
    return sign(v) * shr(Math.abs(v) + off, rightShift) * Math.pow(2, leftShift);
  }

  // 8.5.2.15 — 수식 (611)~(615), 성분 하나
  function compress(mv) {
    var s = mv >> 17;
    var f = floorLog2((mv ^ s) | 31) - 4;
    var mask = (-1 << f) >> 1;
    var rnd = (1 << f) >> 2;
    return { s: s, f: f, mask: mask, round: rnd, out: (mv + rnd) & mask };
  }

  // 8.5.2.12 수식 (601)~(605)·8.5.2.7 수식 (563)~(568)의 공통 꼴 — td·tb로 MV 성분 하나를 늘이거나 줄인다.
  function scaleComp(v, td0, tb0) {
    var td = clip3(-128, 127, td0), tb = clip3(-128, 127, tb0);
    var tx = idiv(16384 + (Math.abs(td) >> 1), td);
    var dsf = clip3(-4096, 4095, (tb * tx + 32) >> 6);
    var prod = dsf * v;
    return { td: td, tb: tb, tx: tx, dsf: dsf, out: clip3(MV_MIN, MV_MAX, (prod + 128 - (prod >= 0 ? 1 : 0)) >> 8) };
  }

  /* ---------- 6.4.4 + 8.5.2.2~8.5.2.6 + 8.5.2.11 — 일반 merge 후보 ---------- */

  var NB = ['B1', 'A1', 'B0', 'A0', 'B2'];

  function nbPos(n, x, y, w, h) {
    switch (n) {
      case 'B1': return { x: x + w - 1, y: y - 1 };
      case 'A1': return { x: x - 1, y: y + h - 1 };
      case 'B0': return { x: x + w, y: y - 1 };
      case 'A0': return { x: x - 1, y: y + h };
      default: return { x: x - 1, y: y - 1 }; // B2
    }
  }

  // 6.4.4의 위치 조건(그림 밖·오른쪽 CTU·아래 CTU 행)과 병합 영역 조건. 복호 여부·예측 모드는 사용자가 정한다.
  function nbAvail(nb, x, y, p) {
    var c = floorLog2(p.ctb), L = p.pml;
    if (nb.x < 0 || nb.y < 0 || nb.x >= p.picW || nb.y >= p.picH) { return { ok: false, why: '그림 밖(6.4.4)' }; }
    if ((nb.x >> c) > (x >> c) && (nb.y >> c) >= (y >> c)) { return { ok: false, why: '오른쪽 CTU — 아직 복호 전(6.4.4)' }; }
    if ((nb.y >> c) >= (y >> c) + 1) { return { ok: false, why: '아래 CTU 행(6.4.4)' }; }
    if ((x >> L) === (nb.x >> L) && (y >> L) === (nb.y >> L)) { return { ok: false, why: '같은 병합 영역(Log2ParMrgLevel)' }; }
    return { ok: true, why: '' };
  }

  function mergeList(p) {
    var x = p.x, y = p.y, w = p.w, h = p.h;
    var pos = {}, av = {}, flag = {}, why = {};
    NB.forEach(function (n) {
      pos[n] = nbPos(n, x, y, w, h);
      var a = nbAvail(pos[n], x, y, p);
      if (a.ok && !p['n' + n]) { a = { ok: false, why: '이웃 CU가 복호 전이거나 인터가 아님' }; }
      av[n] = a.ok; why[n] = a.why;
    });
    // 8.5.2.3 — 비교 쌍
    flag.B1 = av.B1;
    flag.A1 = av.A1 && !(av.B1 && p.dA1B1);
    if (av.A1 && av.B1 && p.dA1B1) { why.A1 = 'B1과 같은 움직임 — 빠짐'; }
    flag.B0 = av.B0 && !(av.B1 && p.dB0B1);
    if (av.B0 && av.B1 && p.dB0B1) { why.B0 = 'B1과 같은 움직임 — 빠짐'; }
    flag.A0 = av.A0 && !(av.A1 && p.dA0A1);
    if (av.A0 && av.A1 && p.dA0A1) { why.A0 = 'A1과 같은 움직임 — 빠짐'; }
    var four = (flag.A0 ? 1 : 0) + (flag.A1 ? 1 : 0) + (flag.B0 ? 1 : 0) + (flag.B1 ? 1 : 0) === 4;
    flag.B2 = av.B2 && !(av.A1 && p.dB2A1) && !(av.B1 && p.dB2B1) && !four;
    if (av.B2) {
      if (av.A1 && p.dB2A1) { why.B2 = 'A1과 같은 움직임 — 빠짐'; }
      else if (av.B1 && p.dB2B1) { why.B2 = 'B1과 같은 움직임 — 빠짐'; }
      else if (four) { why.B2 = 'A0·A1·B0·B1이 모두 들어가 검사하지 않음'; }
    }
    // 8.5.2.11 — 시간 후보 위치
    var col = { tried: [], pos: null, used: null, ok: false, why: '' };
    var c = floorLog2(p.ctb);
    if (!p.tmvp) { col.why = '`ph_temporal_mvp_enabled_flag` = 0'; }
    else if (w * h <= 32) { col.why = 'cbWidth × cbHeight ≤ 32'; }
    else {
      var xBr = x + w, yBr = y + h;
      var br = { name: 'C0', x: xBr, y: yBr, gx: (xBr >> 3) << 3, gy: (yBr >> 3) << 3 };
      if ((y >> c) === (yBr >> c) && yBr <= p.picH - 1 && xBr <= p.picW - 1) {
        br.inside = true; br.ok = !!p.colBr; br.why = p.colBr ? '' : 'collocated 블록이 인트라·IBC·팔레트';
      } else {
        br.inside = false; br.ok = false;
        br.why = (y >> c) !== (yBr >> c) ? '아래 CTU 행이라 쓰지 않음' : '그림 밖이라 쓰지 않음';
      }
      col.tried.push(br);
      if (br.ok) { col.ok = true; col.used = br; }
      else {
        var xC = x + (w >> 1), yC = y + (h >> 1);
        var ct = { name: 'C1', x: xC, y: yC, gx: (xC >> 3) << 3, gy: (yC >> 3) << 3, inside: true, ok: !!p.colCtr, why: p.colCtr ? '' : 'collocated 블록이 인트라·IBC·팔레트' };
        col.tried.push(ct);
        if (ct.ok) { col.ok = true; col.used = ct; }
      }
      if (!col.ok) { col.why = '두 위치 모두 쓸 수 없음'; }
    }
    // 8.5.2.2 단계 5 — 목록 채움
    var list = [];
    NB.forEach(function (n) { if (flag[n]) { list.push({ name: n, kind: 'spatial' }); } });
    if (col.ok) { list.push({ name: 'Col', kind: 'temporal', from: col.used.name }); }
    var steps = [];
    steps.push('공간·시간 후보 ' + list.length + '개 (B1 → A1 → B0 → A0 → B2 → Col)');
    var max = p.maxCand;
    // 단계 7 — HMVP
    var hmvpAdded = 0, hmvpSkipped = [];
    if (list.length < max - 1 && p.hmvp > 0) {
      for (var k = 1; k <= p.hmvp && list.length < max - 1; k++) {
        var same = k <= 2 && (k === 1 ? p.hd1 : p.hd2);
        if (same) { hmvpSkipped.push(k); continue; }
        list.push({ name: 'HMVP[' + (p.hmvp - k) + ']', kind: 'hmvp' });
        hmvpAdded++;
      }
      steps.push('HMVP: 최신 후보부터 ' + hmvpAdded + '개 더함' + (hmvpSkipped.length ? ' (hMvpIdx ' + hmvpSkipped.join('·') + '는 A1·B1과 같아 건너뜀)' : '') + ' — MaxNumMergeCand − 1 = ' + (max - 1) + '개에서 멈춤');
    } else {
      steps.push('HMVP: ' + (p.hmvp === 0 ? 'NumHmvpCand = 0이라 건너뜀' : '이미 MaxNumMergeCand − 1개 이상이라 건너뜀'));
    }
    // 단계 8 — pairwise
    if (list.length < max && list.length > 1) {
      list.push({ name: 'avg(' + list[0].name + ', ' + list[1].name + ')', kind: 'pair' });
      steps.push('pairwise average: 목록 [0]·[1]의 평균 후보 1개');
    } else {
      steps.push('pairwise average: ' + (list.length <= 1 ? '후보가 1개 이하라 건너뜀' : '목록이 이미 참'));
    }
    // 단계 9 — zero
    var zi = 0, zeros = 0;
    while (list.length < max) {
      list.push({ name: 'zero', kind: 'zero', refIdx: zi < p.numRef ? zi : 0 });
      zi++; zeros++;
    }
    steps.push('zero: ' + zeros + '개 (refIdx = zeroIdx < numRefIdx ? zeroIdx : 0)');
    var L = p.pml;
    var hmvpUpdate = ((x + w) >> L) > (x >> L) && ((y + h) >> L) > (y >> L);
    return { pos: pos, av: av, flag: flag, why: why, col: col, list: list, steps: steps, hmvpUpdate: hmvpUpdate, four: four };
  }

  /* ---------- 7.4.12.7 + 8.5.2.7 — MMVD ---------- */

  function mmvd(p) {
    var D = MMVD_DIST[p.fp][p.dist], S = MMVD_SIGN[p.dir];
    var off = [(D << 2) * S[0], (D << 2) * S[1]];
    var r = { D: D, S: S, off: off, m0: [0, 0], m1: [0, 0], branch: '', scale: null };
    if (p.pred === 'BI') {
      var d0 = p.poc - p.poc0, d1 = p.poc - p.poc1;
      r.d0 = d0; r.d1 = d1;
      var anyLt = p.lt0 || p.lt1;
      if (d0 === d1) {
        r.m0 = off.slice(); r.m1 = off.slice(); r.branch = 'eq';
      } else if (Math.abs(d0) >= Math.abs(d1)) {
        r.m0 = off.slice(); r.branch = 'l0';
        if (!anyLt) {
          var s0 = scaleComp(off[0], d0, d1), s1 = scaleComp(off[1], d0, d1);
          r.scale = s0; r.m1 = [s0.out, s1.out];
        } else {
          r.m1 = sign(d0) === sign(d1) ? off.slice() : [-off[0], -off[1]];
        }
      } else {
        r.m1 = off.slice(); r.branch = 'l1';
        if (!anyLt) {
          var t0 = scaleComp(off[0], d1, d0), t1 = scaleComp(off[1], d1, d0);
          r.scale = t0; r.m0 = [t0.out, t1.out];
        } else {
          r.m0 = sign(d0) === sign(d1) ? off.slice() : [-off[0], -off[1]];
        }
      }
      // −0 대신 0
      r.m0 = r.m0.map(function (v) { return v || 0; }); r.m1 = r.m1.map(function (v) { return v || 0; });
    } else if (p.pred === 'L0') { r.m0 = off.slice(); r.branch = 'uni'; }
    else { r.m1 = off.slice(); r.branch = 'uni'; }
    return r;
  }

  /* ---------- 8.5.7.2·8.5.7.3 — GPM ---------- */

  function gpmAllowed(w, h) {
    var why = [];
    if (w < 8 || h < 8) { why.push('cbWidth·cbHeight ≥ 8이어야 함'); }
    if (!(w < 8 * h) || !(h < 8 * w)) { why.push('cbWidth < 8 × cbHeight이고 cbHeight < 8 × cbWidth이어야 함'); }
    if (w >= 128 || h >= 128) { why.push('cbWidth·cbHeight < 128이어야 함'); }
    return why;
  }

  function gpmSetup(w, h, idx) {
    var a = GPM_ANGLE[idx], d = GPM_DIST[idx];
    var dX = a, dY = (a + 8) % 32;
    var partFlip = (a >= 13 && a <= 27) ? 0 : 1;
    var shiftHor = (a % 16 === 8 || (a % 16 !== 0 && h >= w)) ? 0 : 1;
    var offX, offY;
    if (shiftHor === 0) {
      offX = (-w) >> 1;
      offY = ((-h) >> 1) + (a < 16 ? (d * h) >> 3 : -((d * h) >> 3));
    } else {
      offX = ((-w) >> 1) + (a < 16 ? (d * w) >> 3 : -((d * w) >> 3));
      offY = (-h) >> 1;
    }
    return { angleIdx: a, distanceIdx: d, dX: dX, dY: dY, lutX: DISLUT[dX], lutY: DISLUT[dY], partFlip: partFlip, isFlip: 1 - partFlip,
      shiftHor: shiftHor, offX: offX, offY: offY };
  }

  // 루마 샘플 (x, y)의 가중치 — 수식 (1013)~(1015)
  function gpmWeight(g, x, y) {
    var wi = (((x + g.offX) << 1) + 1) * g.lutX + (((y + g.offY) << 1) + 1) * g.lutY;
    var wiL = g.partFlip ? 32 + wi : 32 - wi;
    return { weightIdx: wi, weightIdxL: wiL, wValue: clip3(0, 8, (wiL + 4) >> 3) };
  }

  // 4×4 단위 움직임 저장 종류 — 수식 (1025)·(1026)
  function gpmStore(g, xs, ys) {
    var mi = (((4 * xs + g.offX) << 1) + 5) * g.lutX + (((4 * ys + g.offY) << 1) + 5) * g.lutY;
    var sType = Math.abs(mi) < 32 ? 2 : (mi <= 0 ? (1 - g.isFlip) : g.isFlip);
    return { motionIdx: mi, sType: sType };
  }

  /* ---------- 8.5.5.9 — affine 서브블록 MV ---------- */

  function affine(p) {
    var lw = floorLog2(p.w), lh = floorLog2(p.h);
    var cp = [[p.v0x, p.v0y], [p.v1x, p.v1y], [p.v2x, p.v2y]];
    var r = {};
    r.mvScaleHor = cp[0][0] * 128; r.mvScaleVer = cp[0][1] * 128;           // << 7
    r.dHorX = (cp[1][0] - cp[0][0]) * Math.pow(2, 7 - lw);
    r.dVerX = (cp[1][1] - cp[0][1]) * Math.pow(2, 7 - lw);
    if (p.cp === 3) {
      r.dHorY = (cp[2][0] - cp[0][0]) * Math.pow(2, 7 - lh);
      r.dVerY = (cp[2][1] - cp[0][1]) * Math.pow(2, 7 - lh);
    } else { r.dHorY = -r.dVerX; r.dVerY = r.dHorX; }
    r.dHorY = r.dHorY || 0; r.dVerY = r.dVerY || 0;
    var dHorX = r.dHorX, dVerX = r.dVerX, dHorY = r.dHorY, dVerY = r.dVerY;
    // 수식 (858)~(867)
    var a = 4 * (2048 + dHorX), b = 4 * dHorY, c = 4 * dVerX, d = 4 * (2048 + dVerY);
    var maxW4 = Math.max(0, Math.max(a, Math.max(b, a + b))), minW4 = Math.min(0, Math.min(a, Math.min(b, a + b)));
    var maxH4 = Math.max(0, Math.max(c, Math.max(d, c + d))), minH4 = Math.min(0, Math.min(c, Math.min(d, c + d)));
    r.bxW4 = shr(maxW4 - minW4, 11) + 9; r.bxH4 = shr(maxH4 - minH4, 11) + 9;
    r.bxWh = shr(Math.max(0, a) - Math.min(0, a), 11) + 9; r.bxHh = shr(Math.max(0, c) - Math.min(0, c), 11) + 9;
    r.bxWv = shr(Math.max(0, b) - Math.min(0, b), 11) + 9; r.bxHv = shr(Math.max(0, d) - Math.min(0, d), 11) + 9;
    r.fallback = 1;
    if (p.bi && r.bxW4 * r.bxH4 <= 225) { r.fallback = 0; }
    else if (!p.bi && r.bxWh * r.bxHh <= 165 && r.bxWv * r.bxHv <= 165) { r.fallback = 0; }
    r.numSbX = p.w >> 2; r.numSbY = p.h >> 2;
    r.mv = [];
    for (var ys = 0; ys < r.numSbY; ys++) {
      var row = [];
      for (var xs = 0; xs < r.numSbX; xs++) {
        var xp = r.fallback ? (p.w >> 1) : 2 + (xs << 2), yp = r.fallback ? (p.h >> 1) : 2 + (ys << 2);
        var rawX = r.mvScaleHor + dHorX * xp + dHorY * yp, rawY = r.mvScaleVer + dVerX * xp + dVerY * yp;
        row.push({ xPos: xp, yPos: yp, rawX: rawX, rawY: rawY,
          x: clip3(MV_MIN, MV_MAX, roundMv(rawX, 7, 0)), y: clip3(MV_MIN, MV_MAX, roundMv(rawY, 7, 0)) });
      }
      r.mv.push(row);
    }
    // cbProfFlagLX
    var why = [];
    if (p.profOff) { why.push('`ph_prof_disabled_flag` = 1'); }
    if (r.fallback) { why.push('fallbackModeTriggered = 1'); }
    var eq01 = cp[1][0] === cp[0][0] && cp[1][1] === cp[0][1];
    if (p.cp === 2 && eq01) { why.push('두 CPMV가 같음'); }
    if (p.cp === 3 && eq01 && cp[2][0] === cp[0][0] && cp[2][1] === cp[0][1]) { why.push('세 CPMV가 같음'); }
    if (p.rpr) { why.push('`RprConstraintsActiveFlag` = 1'); }
    r.prof = !why.length; r.profWhy = why;
    if (r.prof) {
      r.posOffsetX = 6 * dHorX + 6 * dHorY; r.posOffsetY = 6 * dVerX + 6 * dVerY;
      r.diff = [];
      for (var yy = 0; yy < 4; yy++) {
        var dr = [];
        for (var xx = 0; xx < 4; xx++) {
          var ex = xx * (dHorX * 4) + yy * (dHorY * 4) - r.posOffsetX, ey = xx * (dVerX * 4) + yy * (dVerY * 4) - r.posOffsetY;
          dr.push([clip3(-31, 31, roundMv(ex, 8, 0)), clip3(-31, 31, roundMv(ey, 8, 0))]);
        }
        r.diff.push(dr);
      }
    }
    return r;
  }

  /* ---------- AMVR (Table 16, 8.5.2.1, 8.5.2.9) ---------- */

  function amvr(p) {
    var key = p.flag ? '1-' + p.idx : '0';
    var tab = AMVR[p.mode];
    var shift = tab[key];
    var r = { key: key, shift: shift, ok: shift !== undefined };
    if (!r.ok) { return r; }
    r.mvd = p.mvd * Math.pow(2, shift);
    r.mvpR = roundMv(p.mvp, shift, shift);
    var u = ((r.mvpR + r.mvd) % 262144 + 262144) % 262144;                      // & ( 2^18 − 1 )
    r.mv = u >= 131072 ? u - 262144 : u;                                         // 수식 (471)·(472)
    r.hpel = p.mode === 'normal' && shift === 3 ? 1 : 0;                         // 수식 (475)
    return r;
  }

  /* ---------- DMVR (8.5.1) · BDOF (8.5.6.1) · PROF (8.5.5.9) 판정 ---------- */

  var MODES = {
    merge: { label: '일반 merge', gm: 1, mmvd: 0, ciip: 0, gpm: 0, sub: 0, mm: 0, sym: 0 },
    mmvd: { label: 'MMVD', gm: 1, mmvd: 1, ciip: 0, gpm: 0, sub: 0, mm: 0, sym: 0 },
    ciip: { label: 'CIIP', gm: 1, mmvd: 0, ciip: 1, gpm: 0, sub: 0, mm: 0, sym: 0 },
    gpm: { label: 'GPM', gm: 1, mmvd: 0, ciip: 0, gpm: 1, sub: 0, mm: 0, sym: 0 },
    sbtmvp: { label: 'subblock merge — SbTMVP 후보', gm: 1, mmvd: 0, ciip: 0, gpm: 0, sub: 1, mm: 0, sym: 0, sbcol: 1 },
    affmerge: { label: 'subblock merge — affine 후보', gm: 1, mmvd: 0, ciip: 0, gpm: 0, sub: 1, mm: 1, sym: 0 },
    amvp: { label: 'AMVP', gm: 0, mmvd: 0, ciip: 0, gpm: 0, sub: 0, mm: 0, sym: 0 },
    smvd: { label: 'AMVP + SMVD', gm: 0, mmvd: 0, ciip: 0, gpm: 0, sub: 0, mm: 0, sym: 1 },
    affamvp: { label: 'affine AMVP', gm: 0, mmvd: 0, ciip: 0, gpm: 0, sub: 0, mm: 1, sym: 0 }
  };

  function judge(p) {
    var m = MODES[p.mode];
    var bi = p.bi === 1;
    var symPoc = bi && (p.poc - p.poc0) === (p.poc1 - p.poc);
    var size = p.w >= 8 && p.h >= 8 && p.w * p.h >= 128;
    function c(text, ok, ref) { return { text: text, ok: !!ok, ref: ref }; }
    var dm = [
      c('8.5.2.1 경로(GPM·affine·subblock merge가 아님)', !m.gpm && !m.mm && !m.sub, 'branch'),
      c('`ph_dmvr_disabled_flag` = 0', !p.dmvrOff, 'ph'),
      c('`general_merge_flag` = 1', m.gm, 'gm'),
      c('양방향(predFlagL0·L1 모두 1)', bi, 'bi'),
      c('`mmvd_merge_flag` = 0', !m.mmvd, 'mmvd'),
      c('`ciip_flag` = 0', !m.ciip, 'ciip'),
      c('POC 거리 대칭 — DiffPicOrderCnt( 현재, L0 참조 ) = DiffPicOrderCnt( L1 참조, 현재 )', symPoc, 'poc'),
      c('두 참조 모두 단기 참조(STRP)', !p.lt, 'strp'),
      c('bcwIdx = 0', p.bcw === 0, 'bcw'),
      c('가중 예측 플래그(luma·chroma_weight_lX_flag) 모두 0', !p.wp, 'wp'),
      c('cbWidth ≥ 8, cbHeight ≥ 8, cbWidth × cbHeight ≥ 128', size, 'size'),
      c('`RprConstraintsActiveFlag` 두 참조 모두 0', !p.rpr, 'rpr')
    ];
    var bd = [
      c('8.5.6.1을 거침(GPM이 아님 — GPM은 8.5.7)', !m.gpm, 'branch'),
      c('`ph_bdof_disabled_flag` = 0', !p.bdofOff, 'ph'),
      c('양방향(predFlagL0·L1 모두 1)', bi, 'bi'),
      c('POC 거리 대칭', symPoc, 'poc'),
      c('두 참조 모두 STRP', !p.lt, 'strp'),
      c('`MotionModelIdc` = 0 (affine 아님)', !m.mm, 'mm'),
      c('`merge_subblock_flag` = 0', !m.sub, 'sub'),
      c('`sym_mvd_flag` = 0', !m.sym, 'sym'),
      c('`ciip_flag` = 0', !m.ciip, 'ciip'),
      c('bcwIdx = 0', p.bcw === 0, 'bcw'),
      c('가중 예측 플래그 모두 0', !p.wp, 'wp'),
      c('cbWidth ≥ 8, cbHeight ≥ 8, cbWidth × cbHeight ≥ 128', size, 'size'),
      c('`RprConstraintsActiveFlag` 두 참조 모두 0', !p.rpr, 'rpr'),
      c('루마 성분(cIdx = 0)', true, 'cidx')
    ];
    var pf = [
      c('affine 움직임(8.5.5.9를 거침 — affine AMVP 또는 affine merge 후보)', m.mm, 'mm'),
      c('`ph_prof_disabled_flag` = 0', !p.profOff, 'ph'),
      c('fallbackModeTriggered = 0', !p.fallback, 'fb'),
      c('CPMV가 모두 같지 않음', !p.cpEq, 'cpeq'),
      c('`RprConstraintsActiveFlag[ X ][ refIdxLX ]` = 0', !p.rpr, 'rpr')
    ];
    function all(a) { return a.every(function (q) { return q.ok; }); }
    return { mode: m, dmvr: { on: all(dm), conds: dm }, bdof: { on: all(bd), conds: bd }, prof: { on: all(pf), conds: pf }, symPoc: symPoc };
  }

  /* ---------- 8.5.2.12·8.5.2.15 — 시간 후보 MV ---------- */

  function tmvp(p) {
    var cx = compress(p.mvx), cy = compress(p.mvy);
    var r = { cx: cx, cy: cy };
    if (p.lt || p.colDiff === p.curDiff) {
      r.scaled = false;
      r.out = [clip3(MV_MIN, MV_MAX, cx.out), clip3(MV_MIN, MV_MAX, cy.out)];
    } else {
      var sx = scaleComp(cx.out, p.colDiff, p.curDiff), sy = scaleComp(cy.out, p.colDiff, p.curDiff);
      r.scaled = true; r.s = sx; r.out = [sx.out, sy.out];
    }
    return r;
  }

  var calc = { sign: sign, clip3: clip3, idiv: idiv, roundMv: roundMv, compress: compress, scaleComp: scaleComp,
    nbPos: nbPos, mergeList: mergeList, mmvd: mmvd, gpmAllowed: gpmAllowed, gpmSetup: gpmSetup, gpmWeight: gpmWeight, gpmStore: gpmStore,
    affine: affine, amvr: amvr, judge: judge, tmvp: tmvp,
    tables: { MMVD_DIST: MMVD_DIST, MMVD_SIGN: MMVD_SIGN, GPM_ANGLE: GPM_ANGLE, GPM_DIST: GPM_DIST, DISLUT: DISLUT, AMVR: AMVR, BCW_W1: BCW_W1, FILTERS: FILTERS } };

  /* ---------- 근거 칩 ---------- */

  var MG = 'Derivation process for luma motion vectors for merge mode', SP = 'Derivation process for spatial merging candidates';
  var TM = 'Derivation process for temporal luma motion vector prediction', CO = 'Derivation process for collocated motion vectors';
  var AV = 'Derivation process for neighbouring block availability', HM = 'Derivation process for history-based merging candidates';
  var MD = 'Merge data semantics', CUS = 'Coding unit semantics', MMV = 'Derivation process for merge motion vector difference';
  var GW = 'Weighted sample prediction process for geometric partitioning mode', GS = 'Motion vector storing process for geometric partitioning mode';
  var AF = 'Derivation process for motion vector arrays from affine control point motion vectors', LI = 'Luma sample interpolation filtering process';
  var R = {
    mergePos: [['8.5.2.3', SP, 19089, 'cbWidth'], ['8.5.2.3', SP, 19115, 'cbHeight'], ['8.5.2.3', SP, 19145, 'cbWidth'], ['8.5.2.3', SP, 19175, 'cbHeight'], ['8.5.2.3', SP, 19205, 'xCb']],
    mergeAv: [['6.4.4', AV, 1965, 'CtbLog2SizeY'], ['6.4.4', AV, 1967, 'CtbLog2SizeY'], ['8.5.2.3', SP, 19093, 'Log2ParMrgLevel']],
    mergePrune: [['8.5.2.3', SP, 19129, 'availableB'], ['8.5.2.3', SP, 19219, 'availableA'], ['8.5.2.3', SP, 19223, 'availableFlagB']],
    mergeList: [['8.5.2.2', MG, 19005, 'mergeCandList'], ['8.5.2.2', MG, 19019, 'NumHmvpCand'], ['8.5.2.2', MG, 19025, 'MaxNumMergeCand'],
      ['8.5.2.6', HM, 19431, 'hMvpIdx'], ['8.5.2.5', 'Derivation process for zero motion vector merging candidates', 19391, 'zeroIdx']],
    col: [['8.5.2.11', TM, 19707, 'ph_temporal_mvp_enabled_flag'], ['8.5.2.11', TM, 19723, 'CtbLog2SizeY'], ['8.5.2.11', TM, 19725, 'xColBr'], ['8.5.2.11', TM, 19739, 'xColCtr'], ['8.5.2.12', CO, 19777, 'colCb']],
    hmvpUpd: [['8.5.2.1', 'General', 18951, 'Log2ParMrgLevel']],
    mmvdTab: [['7.4.12.7', MD, 14661, 'MmvdDistance'], ['7.4.12.7', MD, 14725, 'MmvdSign'], ['7.4.12.7', MD, 14736, 'MmvdOffset']],
    mmvdBi: [['8.5.2.7', MMV, 19463, 'currPocDiffL0'], ['8.5.2.7', MMV, 19473, 'currPocDiffL0'], ['8.5.2.7', MMV, 19485, 'tx'], ['8.5.2.7', MMV, 19487, 'distScaleFactor'], ['8.5.2.7', MMV, 19497, 'Sign'], ['5.2', 'Arithmetic operators', 1284, 'truncation']],
    mmvdUni: [['8.5.2.7', MMV, 19535, 'MmvdOffset'], ['7.4.12.7', MD, 14655, 'mmvd_cand_flag']],
    gpmTab: [['8.5.7.1', 'General', 24925, 'angleIdx'], ['8.5.7.2', GW, 25013, 'disLut']],
    gpmW: [['8.5.7.2', GW, 24969, 'displacementY'], ['8.5.7.2', GW, 24971, 'partFlip'], ['8.5.7.2', GW, 24973, 'shiftHor'], ['8.5.7.2', GW, 24982, 'distanceIdx'], ['8.5.7.2', GW, 25001, 'weightIdx'], ['8.5.7.2', GW, 25006, 'wValue'], ['8.5.7.2', GW, 25010, 'predSamplesLA']],
    gpmS: [['8.5.7.3', GS, 25075, 'motionIdx'], ['8.5.7.3', GS, 25080, 'sType'], ['8.5.7.3', GS, 25120, 'predListFlagB']],
    gpmOk: [['7.4.12.7', MD, 14768, 'MergeGpmFlag'], ['7.3.11.7', 'Merge data syntax', 8784, 'cbWidth']],
    afD: [['8.5.5.9', AF, 21780, 'mvScaleHor'], ['8.5.5.9', AF, 21784, 'dHorX'], ['8.5.5.9', AF, 21792, 'dHorY'], ['8.5.5.9', AF, 21798, 'dHorY']],
    afFb: [['8.5.5.9', AF, 21818, 'bxWX'], ['8.5.5.9', AF, 21830, 'fallbackModeTriggered'], ['8.5.5.9', AF, 21832, 'fallbackModeTriggered']],
    afMv: [['8.5.5.9', AF, 21846, 'xPosCb'], ['8.5.5.9', AF, 21852, 'mvScaleHor'], ['8.5.5.9', AF, 21856, 'rightShift'], ['8.5.2.14', 'Rounding process for motion vectors', 19862, 'rightShift'], ['8.5.5.1', 'General', 20478, 'numSbX']],
    afProf: [['8.5.5.9', AF, 21887, 'cbProfFlagLX'], ['8.5.5.9', AF, 21911, 'posOffsetX'], ['8.5.5.9', AF, 21917, 'diffMvLX'], ['8.5.5.9', AF, 21925, 'dmvLimit']],
    amvrTab: [['7.4.12.5', CUS, 14412, 'AmvrShift'], ['7.4.12.5', CUS, 14378, 'AmvrShift']],
    amvrMvp: [['8.5.2.9', 'Derivation process for motion vector predictor candidate list', 19579, 'AmvrShift'], ['8.5.2.1', 'General', 18927, 'mvpLX'], ['8.5.2.1', 'General', 18939, 'hpelIfIdx']],
    filt: [['8.5.6.3.2', LI, 22325, 'Table 30'], ['8.5.6.3.2', LI, 22329, 'scalingRatio'], ['8.5.6.3.2', LI, 22331, 'hpelHorIfIdx'], ['8.5.6.3.2', LI, 22315, 'hpelIfIdx']],
    filtTab: { T27: [['8.5.6.3.2', LI, 22399, 'luma interpolation filter coefficients']], T27h: [['8.5.6.3.2', LI, 22399, 'luma interpolation filter coefficients']], T28: [['8.5.6.3.2', LI, 22610, 'luma interpolation filter coefficients']], T29: [['8.5.6.3.2', LI, 22821, 'luma interpolation filter coefficients']],
      T30: [['8.5.6.3.2', LI, 23032, 'luma interpolation filter coefficients']], T31: [['8.5.6.3.2', LI, 23230, 'luma interpolation filter coefficients']], T32: [['8.5.6.3.2', LI, 23441, 'luma interpolation filter coefficients']],
      T33: [['8.5.6.3.4', 'Chroma sample interpolation process', 23788, 'chroma interpolation filter coefficients']], T34: [['8.5.6.3.4', 'Chroma sample interpolation process', 24032, 'chroma interpolation filter coefficients']], T35: [['8.5.6.3.4', 'Chroma sample interpolation process', 24281, 'chroma interpolation filter coefficients']] },
    dmvr: [['8.5.1', 'General decoding process for coding units coded in inter prediction mode', 18747, 'dmvrFlag'], ['8.5.1', 'General decoding process for coding units coded in inter prediction mode', 18759, 'DiffPicOrderCnt'], ['8.5.1', 'General decoding process for coding units coded in inter prediction mode', 18773, 'cbWidth']],
    bdof: [['8.5.6.1', 'General', 21973, 'bdofFlag'], ['8.5.6.1', 'General', 21987, 'sym_mvd_flag'], ['8.5.6.1', 'General', 22043, 'dmvrSad']],
    prof: [['8.5.5.9', AF, 21887, 'cbProfFlagLX'], ['8.5.5.9', AF, 21897, 'RprConstraintsActiveFlag']],
    tmvp: [['8.5.2.15', 'Temporal motion buffer compression process for collocated motion vectors', 19876, 'mv'], ['8.5.2.15', 'Temporal motion buffer compression process for collocated motion vectors', 19884, 'mask'],
      ['8.5.2.12', CO, 19813, 'mvCol'], ['8.5.2.12', CO, 19815, 'colPocDiff'], ['8.5.2.12', CO, 19821, 'tx'], ['8.5.2.12', CO, 19825, 'distScaleFactor']]
  };

  /* ---------- 공통 그리기 도우미 ---------- */

  function F() { return window.InterFig; }
  function opts(list) { return list.map(function (v) { return { value: v, label: String(v) }; }); }
  function range(a, b) { var r = []; for (var i = a; i <= b; i++) { r.push(i); } return r; }
  function pick1(v, list) { v = Number(v); return list.indexOf(v) >= 0 ? v : list[0]; }
  function int(v, lo, hi) { v = Math.round(Number(v)); if (!isFinite(v)) { v = 0; } return clip3(lo, hi, v); }
  function yn(v) { return Number(v) ? 1 : 0; }
  function mvTxt(v) { return '(' + v[0] + ', ' + v[1] + ')'; }
  function smp(v) { var s = v / 16; return (Math.round(s * 10000) / 10000).toString(); }
  function mvS(v) { return '(' + smp(v[0]) + ', ' + smp(v[1]) + ') 샘플'; }
  var YN = [{ value: 1, label: '예' }, { value: 0, label: '아니요' }];
  function chips(kit, a) { return '<div class="if-chips">' + kit.chipsHTML(a) + '</div>'; }
  function note(kit, s) { return '<p class="if-note">' + kit.fmt(s) + '</p>'; }

  /* ---------- 1. merge 후보 위치·순서 탐색기 ---------- */

  var SZ = [4, 8, 16, 32, 64, 128];
  var mergeEngine = {
    side: true,
    defaults: function () {
      return { w: 16, h: 8, x: 64, y: 32, picW: 1920, picH: 1080, ctb: 128, pml: 2, maxCand: 6, tmvp: 1, numRef: 2, hmvp: 3,
        nA0: 0, nA1: 1, nB0: 1, nB1: 1, nB2: 1, dA1B1: 0, dB0B1: 0, dA0A1: 0, dB2A1: 0, dB2B1: 0, colBr: 1, colCtr: 1, hd1: 0, hd2: 0 };
    },
    normalize: function (p) {
      var q = {};
      q.w = pick1(p.w, SZ); q.h = pick1(p.h, SZ);
      if (q.w === 4 && q.h === 4) { q.h = 8; }
      q.ctb = pick1(p.ctb, [128, 64, 32]);
      q.picW = int(p.picW, 64, 8192); q.picH = int(p.picH, 64, 4320);
      q.picW -= q.picW % 8; q.picH -= q.picH % 8;
      q.x = int(p.x, 0, q.picW - q.w); q.x -= q.x % 4;
      q.y = int(p.y, 0, q.picH - q.h); q.y -= q.y % 4;
      var c = floorLog2(q.ctb);
      q.pml = int(p.pml, 2, c);
      q.maxCand = int(p.maxCand, 1, 6); q.tmvp = yn(p.tmvp); q.numRef = int(p.numRef, 1, 15); q.hmvp = int(p.hmvp, 0, 5);
      ['nA0', 'nA1', 'nB0', 'nB1', 'nB2', 'dA1B1', 'dB0B1', 'dA0A1', 'dB2A1', 'dB2B1', 'colBr', 'colCtr', 'hd1', 'hd2'].forEach(function (k) { q[k] = yn(p[k]); });
      return q;
    },
    controls: function (p) {
      var g1 = '블록과 그림', g2 = '슬라이스·SPS', g3 = '이웃 상태 (복호 순서·예측 모드는 직접 고름)', g4 = '같은 움직임(비교 쌍)', g5 = '시간·HMVP';
      return [
        { group: g1, key: 'w', label: '`cbWidth`', value: p.w, options: opts(SZ) },
        { group: g1, key: 'h', label: '`cbHeight`', value: p.h, options: opts(SZ), note: '4×4는 인터 CU가 될 수 없어 4×8로 바꾼다.' },
        { group: g1, key: 'x', label: '`xCb`', type: 'number', value: p.x, min: 0, max: p.picW - p.w, step: 4 },
        { group: g1, key: 'y', label: '`yCb`', type: 'number', value: p.y, min: 0, max: p.picH - p.h, step: 4 },
        { group: g1, key: 'picW', label: '그림 폭', type: 'number', value: p.picW, min: 64, max: 8192, step: 8 },
        { group: g1, key: 'picH', label: '그림 높이', type: 'number', value: p.picH, min: 64, max: 4320, step: 8 },
        { group: g2, key: 'ctb', label: '`CtbSizeY`', value: p.ctb, options: opts([128, 64, 32]) },
        { group: g2, key: 'pml', label: '`Log2ParMrgLevel`', value: p.pml, options: opts(range(2, floorLog2(p.ctb))), note: '`sps_log2_parallel_merge_level_minus2` + 2.' },
        { group: g2, key: 'maxCand', label: '`MaxNumMergeCand`', value: p.maxCand, options: opts(range(1, 6)), note: '6 − `sps_six_minus_max_num_merge_cand`.' },
        { group: g2, key: 'numRef', label: 'numRefIdx', value: p.numRef, options: opts(range(1, 4)), note: 'P: NumRefIdxActive[ 0 ], B: 두 리스트 중 작은 값 — zero 후보의 refIdx에만 쓰인다.' },
        { group: g3, key: 'nB1', label: 'B1 이웃 CU', value: p.nB1, options: YN, note: '"예" = 이미 복호된 인터 CU.' },
        { group: g3, key: 'nA1', label: 'A1 이웃 CU', value: p.nA1, options: YN },
        { group: g3, key: 'nB0', label: 'B0 이웃 CU', value: p.nB0, options: YN },
        { group: g3, key: 'nA0', label: 'A0 이웃 CU', value: p.nA0, options: YN, note: '왼쪽 아래는 복호 순서상 아직 없는 경우가 많다.' },
        { group: g3, key: 'nB2', label: 'B2 이웃 CU', value: p.nB2, options: YN },
        { group: g4, key: 'dA1B1', label: 'A1 = B1', value: p.dA1B1, options: YN },
        { group: g4, key: 'dB0B1', label: 'B0 = B1', value: p.dB0B1, options: YN },
        { group: g4, key: 'dA0A1', label: 'A0 = A1', value: p.dA0A1, options: YN },
        { group: g4, key: 'dB2A1', label: 'B2 = A1', value: p.dB2A1, options: YN },
        { group: g4, key: 'dB2B1', label: 'B2 = B1', value: p.dB2B1, options: YN },
        { group: g5, key: 'tmvp', label: '`ph_temporal_mvp_enabled_flag`', value: p.tmvp, options: opts([1, 0]) },
        { group: g5, key: 'colBr', label: 'C0 위치 collocated 블록이 인터', value: p.colBr, options: YN },
        { group: g5, key: 'colCtr', label: 'C1 위치 collocated 블록이 인터', value: p.colCtr, options: YN },
        { group: g5, key: 'hmvp', label: '`NumHmvpCand`', value: p.hmvp, options: opts(range(0, 5)) },
        { group: g5, key: 'hd1', label: '가장 최근 HMVP 후보 = A1 또는 B1', value: p.hd1, options: YN },
        { group: g5, key: 'hd2', label: '두 번째 최근 HMVP 후보 = A1 또는 B1', value: p.hd2, options: YN }
      ];
    },
    render: function (p, kit, ctx) {
      var r = mergeList(p);
      var px = F().fitWidth(ctx, 520);
      var m = Math.max(6, Math.round(Math.max(p.w, p.h) / 3));
      var x0 = p.x - m, y0 = p.y - m, x1 = p.x + p.w + m, y1 = p.y + p.h + m;
      var k = (x1 - x0) / px;
      var it = [];
      // 그림 밖
      if (x0 < 0) { it.push({ t: 'rect', x: x0, y: y0, w: -x0, h: y1 - y0, cls: 'xf-outside' }); }
      if (y0 < 0) { it.push({ t: 'rect', x: x0, y: y0, w: x1 - x0, h: -y0, cls: 'xf-outside' }); }
      if (x1 > p.picW) { it.push({ t: 'rect', x: p.picW, y: y0, w: x1 - p.picW, h: y1 - y0, cls: 'xf-outside' }); }
      if (y1 > p.picH) { it.push({ t: 'rect', x: x0, y: p.picH, w: x1 - x0, h: y1 - p.picH, cls: 'xf-outside' }); }
      // 병합 영역
      var L = p.pml, ms = 1 << L;
      it.push({ t: 'rect', x: (p.x >> L) << L, y: (p.y >> L) << L, w: ms, h: ms, cls: 'xf-mer' });
      // CTU 경계
      for (var gx = Math.ceil(x0 / p.ctb) * p.ctb; gx <= x1; gx += p.ctb) { it.push({ t: 'line', x1: gx, y1: y0, x2: gx, y2: y1, cls: 'xf-ctu' }); }
      for (var gy = Math.ceil(y0 / p.ctb) * p.ctb; gy <= y1; gy += p.ctb) { it.push({ t: 'line', x1: x0, y1: gy, x2: x1, y2: gy, cls: 'xf-ctu' }); }
      it.push({ t: 'rect', x: p.x, y: p.y, w: p.w, h: p.h, cls: 'xf-cur' });
      it.push({ t: 'text', x: p.x + 6 * k, y: p.y + 12 * k, text: p.w + '×' + p.h, anchor: 'start', cls: 'xf-lab xf-lab-dim' });
      // 시간 후보 위치(collocated 그림 기준) — 8×8 격자 칸
      r.col.tried.forEach(function (c) {
        it.push({ t: 'rect', x: c.gx, y: c.gy, w: 8, h: 8, cls: 'xf-colgrid' + (c.ok ? ' on' : '') });
        it.push({ t: 'dot', x: c.x + 0.5, y: c.y + 0.5, r: 5, cls: 'xf-col' + (c.ok ? ' on' : '') });
        it.push({ t: 'text', x: c.x + 0.5 + 10 * k, y: c.y + 0.5 + 10 * k, text: c.name, anchor: 'start', cls: 'xf-lab' });
      });
      // 공간 이웃
      var lab = { B1: [-8, -12, 'end'], B0: [8, -12, 'start'], A1: [-10, -6, 'end'], A0: [-10, 12, 'end'], B2: [-8, -12, 'end'] };
      NB.forEach(function (n) {
        var q = r.pos[n];
        var st = r.flag[n] ? 'on' : (r.av[n] ? 'dup' : 'off');
        it.push({ t: 'dot', x: q.x + 0.5, y: q.y + 0.5, r: 6, cls: 'xf-nb ' + st });
        var o = lab[n];
        var idx = -1; r.list.forEach(function (c, i) { if (c.name === n) { idx = i; } });
        it.push({ t: 'text', x: q.x + 0.5 + o[0] * k, y: q.y + 0.5 + o[1] * k, text: n + (idx >= 0 ? ' [' + idx + ']' : ''), anchor: o[2], cls: 'xf-lab' });
      });
      var svg = F().svg({ xMin: x0, yMin: y0, xMax: x1, yMax: y1, px: px, label: '현재 블록과 공간·시간 후보 위치', items: it });
      var legend = '<p class="bt-legend"><span class="bt-lg"><span class="bt-key xf-k-on"></span>목록에 들어감 [번호]</span>' +
        '<span class="bt-lg"><span class="bt-key xf-k-dup"></span>쓸 수 있으나 같은 움직임이라 빠짐</span>' +
        '<span class="bt-lg"><span class="bt-key xf-k-off"></span>쓸 수 없음</span>' +
        '<span class="bt-lg"><span class="bt-key xf-k-mer"></span>현재 병합 영역(1 &lt;&lt; Log2ParMrgLevel)</span>' +
        '<span class="bt-lg"><span class="bt-key xf-k-col"></span>시간 후보 8×8 칸</span></p>';
      var rows = NB.map(function (n) {
        var q = r.pos[n];
        return { cells: [n, '( ' + q.x + ', ' + q.y + ' )', '( ' + (q.x - p.x) + ', ' + (q.y - p.y) + ' )',
          r.flag[n] ? '들어감' : (r.av[n] ? '빠짐' : '불가'), r.why[n] || '—'], on: r.flag[n] };
      });
      r.col.tried.forEach(function (c) {
        rows.push({ cells: [c.name + (c.name === 'C0' ? ' (오른쪽 아래)' : ' (가운데)'), '( ' + c.x + ', ' + c.y + ' ) → ( ' + c.gx + ', ' + c.gy + ' )', '( ' + (c.x - p.x) + ', ' + (c.y - p.y) + ' )',
          c.ok ? 'Col로 들어감' : '불가', c.why || '—'], on: c.ok });
      });
      var h = '<div class="xf-fig">' + svg + legend + '</div>';
      h += F().gridTable(['후보', '좌표 ( x, y )', 'CU 기준', '결과', '까닭'], rows, kit, '공간 후보는 B1 → A1 → B0 → A0 → B2 순으로 검사한다. 시간 후보는 ( ( x >> 3 ) << 3, ( y >> 3 ) << 3 ) 칸의 움직임을 쓴다.');
      if (!r.col.tried.length) { h += note(kit, '시간 후보: ' + r.col.why + '이라 찾지 않는다.'); }
      h += '<h4>mergeCandList (MaxNumMergeCand = ' + p.maxCand + ')</h4><ol class="if-list xf-list" aria-label="mergeCandList">' +
        r.list.map(function (c, i) {
          return '<li class="xf-c-' + c.kind + '"><span class="if-i">merge_idx ' + i + '</span>' + kit.esc(c.name) + (c.kind === 'zero' ? ' (refIdx ' + c.refIdx + ')' : '') + '</li>';
        }).join('') + '</ol>';
      h += '<ol class="xf-steps">' + r.steps.map(function (s) { return '<li>' + kit.fmt(s) + '</li>'; }).join('') + '</ol>';
      h += note(kit, 'HMVP 표 갱신: 이 CU가 끝나면 ' + (r.hmvpUpdate ? '갱신한다' : '갱신하지 않는다') + ' — ( xCb + cbWidth ) >> Log2ParMrgLevel > xCb >> Log2ParMrgLevel이고 y도 같을 때만(8.5.2.1). 양방향 후보를 받은 8×4·4×8 CU(cbWidth + cbHeight = 12)는 L1을 버리고 단방향이 된다.');
      return h + chips(kit, R.mergePos.concat(R.mergeAv, R.mergePrune, R.mergeList, R.col, R.hmvpUpd));
    },
    presets: [
      { label: '16×8, 기본', params: {} },
      { label: '모두 가용 → B2 검사 안 함', params: { nA0: 1 } },
      { label: '병합 영역 64', params: { w: 16, h: 16, x: 80, y: 80, pml: 6 } },
      { label: 'CTU 아래 줄 → C1', params: { w: 16, h: 16, x: 48, y: 112 } },
      { label: '8×4 → 시간 후보 없음', params: { w: 8, h: 4 } }
    ]
  };
  mergeEngine.presets.forEach(function (ps) { var d = mergeEngine.defaults(); Object.keys(ps.params).forEach(function (k2) { d[k2] = ps.params[k2]; }); ps.params = d; });

  /* ---------- 2. MMVD 계산기 ---------- */

  var DIR_LABEL = ['0 (+x)', '1 (−x)', '2 (+y)', '3 (−y)'];
  var mmvdEngine = {
    defaults: function () { return { fp: 0, dist: 2, dir: 3, pred: 'BI', poc: 8, poc0: 4, poc1: 16, lt0: 0, lt1: 0, cand: 0 }; },
    normalize: function (p) {
      var q = { fp: yn(p.fp), dist: int(p.dist, 0, 7), dir: int(p.dir, 0, 3), pred: ['L0', 'L1', 'BI'].indexOf(p.pred) >= 0 ? p.pred : 'BI',
        poc: int(p.poc, -1000, 1000), poc0: int(p.poc0, -1000, 1000), poc1: int(p.poc1, -1000, 1000), lt0: yn(p.lt0), lt1: yn(p.lt1), cand: yn(p.cand) };
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'cand', label: '`mmvd_cand_flag`', value: p.cand, options: opts([0, 1]), note: '기준 후보 = mergeCandList[ mmvd_cand_flag ].' },
        { key: 'fp', label: '`ph_mmvd_fullpel_only_flag`', value: p.fp, options: opts([0, 1]) },
        { key: 'dist', label: '`mmvd_distance_idx`', value: p.dist, options: opts(range(0, 7)) },
        { key: 'dir', label: '`mmvd_direction_idx`', value: p.dir, options: DIR_LABEL.map(function (l, i) { return { value: i, label: l }; }) },
        { key: 'pred', label: '기준 후보의 예측 방향', value: p.pred, options: [{ value: 'BI', label: '양방향 (L0 + L1)' }, { value: 'L0', label: 'L0만' }, { value: 'L1', label: 'L1만' }] }
      ];
      if (p.pred === 'BI') {
        c.push({ key: 'poc', label: '현재 그림 POC', type: 'number', value: p.poc });
        c.push({ key: 'poc0', label: 'L0 참조 POC', type: 'number', value: p.poc0 });
        c.push({ key: 'poc1', label: 'L1 참조 POC', type: 'number', value: p.poc1 });
        c.push({ key: 'lt0', label: 'L0 참조가 장기 참조', value: p.lt0, options: YN });
        c.push({ key: 'lt1', label: 'L1 참조가 장기 참조', value: p.lt1, options: YN });
      }
      return c;
    },
    render: function (p, kit) {
      if (p.pred === 'BI' && (p.poc === p.poc0 || p.poc === p.poc1)) {
        return note(kit, '참조 그림의 POC가 현재 그림과 같을 수 없습니다. 값을 바꾸세요.');
      }
      var r = mmvd(p), kv = F().kvTable;
      var h = '<h4>① 표에서 오프셋</h4>' + kv([
        ['MmvdDistance (Table 17)', r.D + (p.fp ? ' (`ph_mmvd_fullpel_only_flag` = 1 열)' : ' (`ph_mmvd_fullpel_only_flag` = 0 열)')],
        ['MmvdSign (Table 18)', mvTxt(r.S)],
        ['MmvdOffset = ( MmvdDistance << 2 ) × MmvdSign', mvTxt(r.off) + ' — 1/16 샘플 단위, ' + mvS(r.off)]
      ], kit) + chips(kit, R.mmvdTab);
      var rows = [];
      if (p.pred === 'BI') {
        rows.push(['currPocDiffL0 · currPocDiffL1', r.d0 + ' · ' + r.d1 + ' (현재 POC − 참조 POC)']);
        if (r.branch === 'eq') { rows.push(['갈래', '두 값이 같아 두 리스트 모두 MmvdOffset을 그대로 쓴다.']); }
        else {
          var big = r.branch === 'l0' ? 'L0' : 'L1', small = r.branch === 'l0' ? 'L1' : 'L0';
          rows.push(['갈래', 'Abs( currPocDiff' + big + ' )가 ' + (r.branch === 'l0' ? '크거나 같아' : '커서') + ' ' + big + '에 MmvdOffset을 주고 ' + small + '을 유도한다.']);
          if (r.scale) {
            rows.push(['td · tb', r.scale.td + ' · ' + r.scale.tb + ' (Clip3( −128, 127, ·))']);
            rows.push(['tx', '( 16384 + ( Abs( td ) >> 1 ) ) / td = ' + r.scale.tx + ' ("/"는 0 쪽으로 버림)']);
            rows.push(['distScaleFactor', 'Clip3( −4096, 4095, ( tb × tx + 32 ) >> 6 ) = ' + r.scale.dsf]);
            rows.push(['mMvd' + small, 'Clip3( −2^17, 2^17 − 1, ( distScaleFactor × mMvd' + big + ' + 128 − ( distScaleFactor × mMvd' + big + ' >= 0 ) ) >> 8 )']);
          } else {
            rows.push(['장기 참조', '둘 중 하나가 장기 참조라 늘이지 않고, 두 POC 차의 부호가 같으면 그대로, 다르면 부호만 바꾼다.']);
          }
        }
      } else {
        rows.push(['갈래', '단방향이라 쓰는 리스트에만 MmvdOffset을 주고 다른 쪽은 0.']);
      }
      rows.push(['mMvdL0', mvTxt(r.m0) + ' = ' + mvS(r.m0)]);
      rows.push(['mMvdL1', mvTxt(r.m1) + ' = ' + mvS(r.m1)]);
      h += '<h4>② 두 리스트의 오프셋 (8.5.2.7)</h4>' + kv(rows, kit);
      h += note(kit, '결과는 mergeCandList[ ' + p.cand + ' ]의 mvLX에 더한 뒤 Clip3( −2^17, 2^17 − 1, ·)로 자른다(8.5.2.2 단계 11). MMVD는 `merge_idx`를 읽지 않고 `mmvd_cand_flag`로 0번·1번 후보만 고른다.');
      return h + chips(kit, R.mmvdBi.concat(R.mmvdUni));
    },
    presets: [
      { label: '양방향, 거리 1:2', params: { fp: 0, dist: 2, dir: 3, pred: 'BI', poc: 8, poc0: 4, poc1: 16, lt0: 0, lt1: 0, cand: 0 } },
      { label: '양쪽 대칭(±4)', params: { fp: 0, dist: 0, dir: 0, pred: 'BI', poc: 8, poc0: 4, poc1: 12, lt0: 0, lt1: 0, cand: 0 } },
      { label: '같은 쪽 같은 거리', params: { fp: 0, dist: 3, dir: 2, pred: 'BI', poc: 8, poc0: 4, poc1: 4, lt0: 0, lt1: 0, cand: 1 } },
      { label: '정수만(fullpel)', params: { fp: 1, dist: 1, dir: 1, pred: 'L0', poc: 8, poc0: 4, poc1: 16, lt0: 0, lt1: 0, cand: 0 } }
    ]
  };

  /* ---------- 3. GPM 탐색기 ---------- */

  var GSZ = [8, 16, 32, 64];
  var gpmEngine = {
    side: true,
    defaults: function () { return { w: 32, h: 16, idx: 13, sx: 0, sy: 0, view: 'w' }; },
    normalize: function (p) {
      var q = { w: pick1(p.w, GSZ), h: pick1(p.h, GSZ), idx: int(p.idx, 0, 63), view: p.view === 's' ? 's' : 'w' };
      q.sx = int(p.sx, 0, q.w - 1); q.sy = int(p.sy, 0, q.h - 1);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'w', label: '`cbWidth`', value: p.w, options: opts(GSZ) },
        { key: 'h', label: '`cbHeight`', value: p.h, options: opts(GSZ) },
        { key: 'idx', label: '`merge_gpm_partition_idx`', value: p.idx, options: range(0, 63).map(function (i) { return { value: i, label: i + ' (angleIdx ' + GPM_ANGLE[i] + ', distanceIdx ' + GPM_DIST[i] + ')' }; }) },
        { key: 'view', label: '보기', value: p.view, options: [{ value: 'w', label: '루마 가중치 wValue' }, { value: 's', label: '4×4 움직임 저장 sType' }] },
        { key: 'sx', label: '고른 샘플 x', value: p.sx, options: opts(range(0, p.w - 1)) },
        { key: 'sy', label: '고른 샘플 y', value: p.sy, options: opts(range(0, p.h - 1)) }
      ];
    },
    pickAt: function (p, x, y) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) { return null; }
      var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); q.sx = x; q.sy = y; return q;
    },
    render: function (p, kit, ctx) {
      var bad = gpmAllowed(p.w, p.h);
      if (bad.length) { return note(kit, p.w + '×' + p.h + '는 GPM을 쓸 수 없다(`MergeGpmFlag` = 0): ' + bad.join('; ') + '.') + chips(kit, R.gpmOk); }
      var g = gpmSetup(p.w, p.h, p.idx);
      var px = F().fitWidth(ctx, 520);
      var it = [{ t: 'rect', x: 0, y: 0, w: p.w, h: p.h, cls: 'xf-gb' }];
      if (p.view === 'w') {
        for (var y = 0; y < p.h; y++) {
          var x = 0;
          while (x < p.w) {
            var v = gpmWeight(g, x, y).wValue, x2 = x + 1;
            while (x2 < p.w && gpmWeight(g, x2, y).wValue === v) { x2++; }
            if (v > 0) { it.push({ t: 'rect', x: x, y: y, w: x2 - x, h: 1, cls: 'xf-ga', op: v / 8 }); }
            x = x2;
          }
        }
      } else {
        for (var ys = 0; ys < p.h / 4; ys++) {
          for (var xs = 0; xs < p.w / 4; xs++) {
            var st = gpmStore(g, xs, ys).sType;
            it.push({ t: 'rect', x: xs * 4, y: ys * 4, w: 4, h: 4, cls: st === 0 ? 'xf-ga' : (st === 1 ? 'xf-gb2' : 'xf-gab'), op: st === 2 ? undefined : 0.85 });
            if (px / p.w * 4 >= 22) { it.push({ t: 'text', x: xs * 4 + 2, y: ys * 4 + 2, text: st === 2 ? 'AB' : (st === 0 ? 'A' : 'B'), cls: 'xf-lab' }); }
          }
        }
      }
      var step = p.w >= 64 ? 8 : 4;
      for (var gx = step; gx < p.w; gx += step) { it.push({ t: 'line', x1: gx, y1: 0, x2: gx, y2: p.h, cls: 'xf-gline' }); }
      for (var gy = step; gy < p.h; gy += step) { it.push({ t: 'line', x1: 0, y1: gy, x2: p.w, y2: gy, cls: 'xf-gline' }); }
      it.push({ t: 'rect', x: 0, y: 0, w: p.w, h: p.h, cls: 'xf-frame' });
      it.push({ t: 'rect', x: p.sx, y: p.sy, w: 1, h: 1, cls: 'xf-sel' });
      var pad = p.w * 0.02;
      var svg = F().svg({ xMin: -pad, yMin: -pad, xMax: p.w + pad, yMax: p.h + pad, px: px, label: 'GPM 분할 ' + p.idx + ', ' + p.w + '×' + p.h, items: it, click: true });
      var legend = p.view === 'w' ?
        '<p class="bt-legend"><span class="bt-lg"><span class="bt-key xf-k-a"></span>A 예측 (wValue 8)</span><span class="bt-lg"><span class="bt-key xf-k-b"></span>B 예측 (wValue 0)</span><span class="bt-lg">그 사이 진하기 = wValue / 8</span></p>' :
        '<p class="bt-legend"><span class="bt-lg"><span class="bt-key xf-k-a"></span>sType 0 — A의 움직임 저장</span><span class="bt-lg"><span class="bt-key xf-k-b2"></span>sType 1 — B</span><span class="bt-lg"><span class="bt-key xf-k-ab"></span>sType 2 — 두 리스트가 다르면 A+B 양방향, 같으면 B</span></p>';
      var sw = gpmWeight(g, p.sx, p.sy);
      var kv = F().kvTable;
      var h = '<div class="xf-fig">' + svg + legend + '<p class="if-hint">블록 안을 누르거나 위 "고른 샘플 x·y"로 샘플을 고르세요.</p></div>';
      h += '<h4>① 분할 번호 → 각도·거리 (Table 36)</h4>' + kv([
        ['angleIdx · distanceIdx', g.angleIdx + ' · ' + g.distanceIdx],
        ['displacementX · displacementY', g.dX + ' · ' + g.dY + ' = ( angleIdx + 8 ) % 32'],
        ['disLut[ displacementX ] · disLut[ displacementY ] (Table 37)', g.lutX + ' · ' + g.lutY],
        ['partFlip', g.partFlip + ' (angleIdx가 13..27이면 0)'],
        ['shiftHor', g.shiftHor + ' (angleIdx % 16 = 8이거나, % 16 ≠ 0이고 nH ≥ nW면 0)'],
        ['offsetX · offsetY', g.offX + ' · ' + g.offY]
      ], kit);
      h += '<h4>② 고른 샘플 (' + p.sx + ', ' + p.sy + ')의 가중치</h4>' + kv([
        ['weightIdx', '( ( ( ' + p.sx + ' + ' + g.offX + ' ) << 1 ) + 1 ) × ' + g.lutX + ' + ( ( ( ' + p.sy + ' + ' + g.offY + ' ) << 1 ) + 1 ) × ' + g.lutY + ' = ' + sw.weightIdx],
        ['weightIdxL', (g.partFlip ? '32 + weightIdx' : '32 − weightIdx') + ' = ' + sw.weightIdxL],
        ['wValue', 'Clip3( 0, 8, ( weightIdxL + 4 ) >> 3 ) = ' + sw.wValue],
        ['예측', '( predSamplesLA × ' + sw.wValue + ' + predSamplesLB × ' + (8 - sw.wValue) + ' + offset1 ) >> shift1']
      ], kit);
      var pts = [[0, 0], [p.w - 1, 0], [0, p.h - 1], [p.w - 1, p.h - 1], [p.w >> 1, p.h >> 1]];
      h += F().gridTable(['표본 샘플', 'weightIdx', 'weightIdxL', 'wValue'], pts.map(function (q) {
        var o = gpmWeight(g, q[0], q[1]);
        return { cells: ['( ' + q[0] + ', ' + q[1] + ' )', o.weightIdx, o.weightIdxL, o.wValue] };
      }), kit, '모서리와 가운데 샘플의 가중치', true);
      var s0 = gpmStore(g, p.sx >> 2, p.sy >> 2);
      h += note(kit, '고른 샘플이 든 4×4 칸 ( ' + (p.sx >> 2) + ', ' + (p.sy >> 2) + ' ): motionIdx = ' + s0.motionIdx + ', sType = ' + s0.sType +
        ' — Abs( motionIdx ) < 32면 2, 아니면 motionIdx ≤ 0일 때 1 − isFlip, 아니면 isFlip (isFlip = 1 − partFlip = ' + g.isFlip + '). A·B는 `merge_gpm_idx0`·`merge_gpm_idx1`로 고른 merge 후보에서 m·n 짝홀에 따라 한 리스트의 움직임만 가져온 단방향이다.');
      return h + chips(kit, R.gpmTab.concat(R.gpmW, R.gpmS));
    },
    presets: [
      { label: '분할 13 (각 4·거리 3)', params: { w: 32, h: 16, idx: 13, sx: 0, sy: 0, view: 'w' } },
      { label: '분할 0 (각 0)', params: { w: 16, h: 16, idx: 0, sx: 8, sy: 8, view: 'w' } },
      { label: '분할 18 (각 8 — 수평선)', params: { w: 16, h: 32, idx: 18, sx: 0, sy: 15, view: 'w' } },
      { label: '움직임 저장 보기', params: { w: 32, h: 32, idx: 40, sx: 0, sy: 0, view: 's' } }
    ]
  };

  /* ---------- 4. affine 움직임 필드 ---------- */

  var ASZ = [8, 16, 32, 64, 128];
  var affEngine = {
    side: true,
    defaults: function () { return { w: 16, h: 16, cp: 2, bi: 0, v0x: 0, v0y: 0, v1x: 64, v1y: 0, v2x: 0, v2y: 64, profOff: 0, rpr: 0, sbx: 1, sby: 0 }; },
    normalize: function (p) {
      var q = { w: pick1(p.w, ASZ), h: pick1(p.h, ASZ), cp: Number(p.cp) === 3 ? 3 : 2, bi: yn(p.bi), profOff: yn(p.profOff), rpr: yn(p.rpr) };
      ['v0x', 'v0y', 'v1x', 'v1y', 'v2x', 'v2y'].forEach(function (k) { q[k] = int(p[k], MV_MIN, MV_MAX); });
      q.sbx = int(p.sbx, 0, (q.w >> 2) - 1); q.sby = int(p.sby, 0, (q.h >> 2) - 1);
      return q;
    },
    controls: function (p) {
      var c = [
        { group: '블록·모델', key: 'w', label: '`cbWidth`', value: p.w, options: opts(ASZ), note: 'affine AMVP는 16 이상, affine merge는 8 이상.' },
        { group: '블록·모델', key: 'h', label: '`cbHeight`', value: p.h, options: opts(ASZ) },
        { group: '블록·모델', key: 'cp', label: 'numCpMv', value: p.cp, options: [{ value: 2, label: '2 (4-파라미터)' }, { value: 3, label: '3 (6-파라미터)' }] },
        { group: '블록·모델', key: 'bi', label: '예측 방향', value: p.bi, options: [{ value: 0, label: '단방향' }, { value: 1, label: '양방향' }], note: 'fallback 판정의 기준이 다르다.' },
        { group: 'CPMV (1/16 샘플)', key: 'v0x', label: 'cpMvLX[ 0 ] x (왼쪽 위)', type: 'number', value: p.v0x },
        { group: 'CPMV (1/16 샘플)', key: 'v0y', label: 'cpMvLX[ 0 ] y', type: 'number', value: p.v0y },
        { group: 'CPMV (1/16 샘플)', key: 'v1x', label: 'cpMvLX[ 1 ] x (오른쪽 위)', type: 'number', value: p.v1x },
        { group: 'CPMV (1/16 샘플)', key: 'v1y', label: 'cpMvLX[ 1 ] y', type: 'number', value: p.v1y }
      ];
      if (p.cp === 3) {
        c.push({ group: 'CPMV (1/16 샘플)', key: 'v2x', label: 'cpMvLX[ 2 ] x (왼쪽 아래)', type: 'number', value: p.v2x });
        c.push({ group: 'CPMV (1/16 샘플)', key: 'v2y', label: 'cpMvLX[ 2 ] y', type: 'number', value: p.v2y });
      }
      c.push({ group: 'PROF·고른 서브블록', key: 'profOff', label: '`ph_prof_disabled_flag`', value: p.profOff, options: opts([0, 1]) });
      c.push({ group: 'PROF·고른 서브블록', key: 'rpr', label: '`RprConstraintsActiveFlag`', value: p.rpr, options: opts([0, 1]) });
      c.push({ group: 'PROF·고른 서브블록', key: 'sbx', label: 'xSbIdx', value: p.sbx, options: opts(range(0, (p.w >> 2) - 1)) });
      c.push({ group: 'PROF·고른 서브블록', key: 'sby', label: 'ySbIdx', value: p.sby, options: opts(range(0, (p.h >> 2) - 1)) });
      return c;
    },
    pickAt: function (p, x, y) {
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) { return null; }
      var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); q.sbx = Math.floor(x / 4); q.sby = Math.floor(y / 4); return q;
    },
    render: function (p, kit, ctx) {
      var r = affine(p), kv = F().kvTable;
      var px = F().fitWidth(ctx, 520);
      var maxMv = 1;
      r.mv.forEach(function (row) { row.forEach(function (v) { maxMv = Math.max(maxMv, Math.abs(v.x), Math.abs(v.y)); }); });
      [[p.v0x, p.v0y], [p.v1x, p.v1y], [p.v2x, p.v2y]].slice(0, p.cp).forEach(function (v) { maxMv = Math.max(maxMv, Math.abs(v[0]), Math.abs(v[1])); });
      var sc = (p.w >= 64 ? 3.2 : 3.4) / maxMv; // 가장 긴 성분이 서브블록 한 칸 안쪽 길이가 되게
      var pad = Math.max(p.w, p.h) * 0.08;
      var it = [{ t: 'rect', x: 0, y: 0, w: p.w, h: p.h, cls: 'xf-cur' }];
      for (var gx = 4; gx < p.w; gx += 4) { it.push({ t: 'line', x1: gx, y1: 0, x2: gx, y2: p.h, cls: 'xf-gline' }); }
      for (var gy = 4; gy < p.h; gy += 4) { it.push({ t: 'line', x1: 0, y1: gy, x2: p.w, y2: gy, cls: 'xf-gline' }); }
      it.push({ t: 'rect', x: p.sbx * 4, y: p.sby * 4, w: 4, h: 4, cls: 'xf-selsb' });
      r.mv.forEach(function (row, ys) {
        row.forEach(function (v, xs) {
          var cx = xs * 4 + 2, cy = ys * 4 + 2;
          if (v.x === 0 && v.y === 0) { it.push({ t: 'dot', x: cx, y: cy, r: 1.5, cls: 'xf-mv0' }); return; }
          it.push({ t: 'arrow', x1: cx - v.x * sc / 2, y1: cy - v.y * sc / 2, x2: cx + v.x * sc / 2, y2: cy + v.y * sc / 2, cls: 'xf-mv' });
        });
      });
      var corners = [[0, 0], [p.w, 0], [0, p.h]];
      [[p.v0x, p.v0y], [p.v1x, p.v1y], [p.v2x, p.v2y]].slice(0, p.cp).forEach(function (v, i) {
        var c = corners[i];
        it.push({ t: 'dot', x: c[0], y: c[1], r: 5, cls: 'xf-cp' });
        if (v[0] || v[1]) { it.push({ t: 'arrow', x1: c[0], y1: c[1], x2: c[0] + v[0] * sc, y2: c[1] + v[1] * sc, cls: 'xf-cpmv' }); }
      });
      var svg = F().svg({ xMin: -pad, yMin: -pad, xMax: p.w + pad, yMax: p.h + pad, px: px, label: 'affine 서브블록 MV ' + r.numSbX + '×' + r.numSbY, items: it, mk: (ctx && ctx.uid ? ctx.uid : 'xf') + '-mk', click: true });
      var h = '<div class="xf-fig">' + svg + '<p class="bt-legend"><span class="bt-lg"><span class="bt-key xf-k-cp"></span>제어점 CPMV</span>' +
        '<span class="bt-lg"><span class="bt-key xf-k-mv"></span>서브블록 MV (4×4)</span><span class="bt-lg"><span class="bt-key xf-k-selsb"></span>고른 서브블록</span></p>' +
        '<p class="if-hint">화살표 길이는 비율만 맞췄습니다(가장 긴 성분이 서브블록 한 칸 안에 들게). 블록 안을 누르면 그 서브블록을 고릅니다.</p></div>';
      h += '<h4>① 기울기 변수 (수식 850~857)</h4>' + kv([
        ['mvScaleHor · mvScaleVer', r.mvScaleHor + ' · ' + r.mvScaleVer + ' (cpMvLX[ 0 ] << 7)'],
        ['dHorX · dVerX', r.dHorX + ' · ' + r.dVerX + ' ((cpMvLX[ 1 ] − cpMvLX[ 0 ]) << ( 7 − Log2( cbWidth ) ))'],
        ['dHorY · dVerY', r.dHorY + ' · ' + r.dVerY + (p.cp === 3 ? ' ((cpMvLX[ 2 ] − cpMvLX[ 0 ]) << ( 7 − Log2( cbHeight ) ))' : ' (4-파라미터: dHorY = −dVerX, dVerY = dHorX)')]
      ], kit);
      h += '<h4>② fallback 판정 (수식 858~867)</h4>' + kv(p.bi ? [
        ['bxWX4 × bxHX4', r.bxW4 + ' × ' + r.bxH4 + ' = ' + (r.bxW4 * r.bxH4) + (r.bxW4 * r.bxH4 <= 225 ? ' ≤ 225' : ' > 225')],
        ['fallbackModeTriggered', r.fallback + (r.fallback ? ' — 모든 서브블록이 CU 가운데 ( cbWidth >> 1, cbHeight >> 1 )의 MV 하나를 쓴다.' : '')]
      ] : [
        ['bxWXh × bxHXh', r.bxWh + ' × ' + r.bxHh + ' = ' + (r.bxWh * r.bxHh) + (r.bxWh * r.bxHh <= 165 ? ' ≤ 165' : ' > 165')],
        ['bxWXv × bxHXv', r.bxWv + ' × ' + r.bxHv + ' = ' + (r.bxWv * r.bxHv) + (r.bxWv * r.bxHv <= 165 ? ' ≤ 165' : ' > 165')],
        ['fallbackModeTriggered', r.fallback + (r.fallback ? ' — 모든 서브블록이 CU 가운데 ( cbWidth >> 1, cbHeight >> 1 )의 MV 하나를 쓴다.' : '')]
      ], kit);
      var s = r.mv[p.sby][p.sbx];
      h += '<h4>③ 서브블록 ( ' + p.sbx + ', ' + p.sby + ' )의 MV</h4>' + kv([
        ['xPosCb · yPosCb', s.xPos + ' · ' + s.yPos + (r.fallback ? ' (fallback)' : ' (2 + ( xSbIdx << 2 ), 2 + ( ySbIdx << 2 ))')],
        ['mvScaleHor + dHorX × xPosCb + dHorY × yPosCb', s.rawX],
        ['mvScaleVer + dVerX × xPosCb + dVerY × yPosCb', s.rawY],
        ['반올림 (rightShift 7, 8.5.2.14)', 'Sign × ( ( Abs + 63 ) >> 7 ) → ' + mvTxt([s.x, s.y]) + ' = ' + mvS([s.x, s.y])]
      ], kit);
      var row0 = r.mv[p.sby].map(function (v, i) { return { cells: ['xSbIdx ' + i, v.x, v.y, smp(v.x) + ', ' + smp(v.y)], on: i === p.sbx }; });
      h += F().gridTable(['서브블록 (ySbIdx ' + p.sby + ' 줄)', 'mv x', 'mv y', '샘플'], row0, kit, '고른 줄의 서브블록 MV (1/16 샘플)', true);
      h += '<h4>④ PROF (cbProfFlagLX)</h4>' + kv([['cbProfFlagLX', r.prof ? 'TRUE' : 'FALSE — ' + r.profWhy.join(', ')]], kit);
      if (r.prof) {
        h += F().gridTable(['diffMvLX[ x ][ y ]', 'x = 0', 'x = 1', 'x = 2', 'x = 3'], r.diff.map(function (dr, yy) {
          return { cells: ['y = ' + yy].concat(dr.map(function (dv) { return '( ' + dv[0] + ', ' + dv[1] + ' )'; })) };
        }), kit, '4×4 서브블록 안 샘플별 MV 차 — 1/32 샘플 단위로 반올림(rightShift 8)하고 ±31로 자른다(모든 서브블록에서 같다)', true);
      }
      return h + chips(kit, R.afD.concat(R.afFb, R.afMv, R.afProf));
    },
    presets: [
      { label: '확대 (4-파라미터)', params: { w: 16, h: 16, cp: 2, bi: 0, v0x: 0, v0y: 0, v1x: 64, v1y: 0, v2x: 0, v2y: 0, profOff: 0, rpr: 0, sbx: 1, sby: 0 } },
      { label: '회전 (4-파라미터)', params: { w: 32, h: 32, cp: 2, bi: 0, v0x: 0, v0y: 0, v1x: 0, v1y: 48, v2x: 0, v2y: 0, profOff: 0, rpr: 0, sbx: 7, sby: 7 } },
      { label: '6-파라미터 전단', params: { w: 32, h: 16, cp: 3, bi: 1, v0x: 16, v0y: 0, v1x: 16, v1y: 0, v2x: 80, v2y: 0, profOff: 0, rpr: 0, sbx: 0, sby: 3 } },
      { label: '평행 이동 (PROF 꺼짐)', params: { w: 16, h: 16, cp: 2, bi: 1, v0x: 40, v0y: -24, v1x: 40, v1y: -24, v2x: 0, v2y: 0, profOff: 0, rpr: 0, sbx: 0, sby: 0 } },
      { label: '큰 변형 → fallback', params: { w: 16, h: 16, cp: 2, bi: 1, v0x: 0, v0y: 0, v1x: 2048, v1y: 0, v2x: 0, v2y: 0, profOff: 0, rpr: 0, sbx: 0, sby: 0 } }
    ]
  };

  /* ---------- 5. AMVR 계산기 ---------- */

  var SHIFT_TXT = { 0: '1/16 루마 샘플', 2: '1/4 루마 샘플', 3: '1/2 루마 샘플', 4: '1 루마 샘플', 6: '4 루마 샘플' };
  var amvrEngine = {
    defaults: function () { return { mode: 'normal', flag: 1, idx: 0, mvd: 3, mvp: 37 }; },
    normalize: function (p) {
      var q = { mode: ['normal', 'affine', 'ibc'].indexOf(p.mode) >= 0 ? p.mode : 'normal', mvd: int(p.mvd, -4096, 4096), mvp: int(p.mvp, MV_MIN, MV_MAX) };
      q.flag = q.mode === 'ibc' ? 1 : yn(p.flag);
      var cMax = q.mode === 'normal' ? 2 : 1;
      q.idx = q.flag ? int(p.idx, 0, cMax) : 0;
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'mode', label: '예측', value: p.mode, options: [{ value: 'normal', label: '일반 AMVP' }, { value: 'affine', label: 'affine AMVP' }, { value: 'ibc', label: 'IBC' }] }
      ];
      if (p.mode !== 'ibc') { c.push({ key: 'flag', label: '`amvr_flag`', value: p.flag, options: opts([0, 1]) }); }
      if (p.flag) { c.push({ key: 'idx', label: '`amvr_precision_idx`', value: p.idx, options: opts(range(0, p.mode === 'normal' ? 2 : 1)), note: 'TR cMax = ( 일반 AMVP ) ? 2 : 1.' }); }
      c.push({ key: 'mvd', label: 'lMvd (복호한 MVD 성분)', type: 'number', value: p.mvd });
      c.push({ key: 'mvp', label: '예측자 후보 성분 (1/16 샘플)', type: 'number', value: p.mvp });
      return c;
    },
    render: function (p, kit) {
      var r = amvr(p), kv = F().kvTable;
      var rows = [['AmvrShift (Table 16)', r.shift + ' → MVD 단위 ' + SHIFT_TXT[r.shift]],
        ['MvdLX = lMvd << AmvrShift', p.mvd + ' << ' + r.shift + ' = ' + r.mvd + ' (1/16 샘플) = ' + smp(r.mvd) + ' 샘플'],
        ['예측자 반올림 (rightShift = leftShift = AmvrShift)', p.mvp + ' → ' + r.mvpR],
        ['mvLX = ( mvp + mvd ) 18비트 감김', r.mv + ' = ' + smp(r.mv) + ' 샘플']];
      if (p.mode === 'normal') { rows.push(['hpelIfIdx', r.hpel + (r.hpel ? ' — 1/2 샘플 위치(p = 8)에서 Table 27의 대체 필터 ( 0, 3, 9, 20, 20, 9, 3, 0 )를 쓴다' : ' — AmvrShift가 3일 때만 1')]); }
      if (p.mode === 'ibc') { rows.push(['IBC', '`amvr_flag`는 읽지 않고 1로 추론하므로 MVD 해상도는 1 또는 4 샘플뿐이다.']); }
      var h = kv(rows, kit);
      var tab = F().gridTable(['amvr_flag', 'amvr_precision_idx', 'affine', 'IBC', '일반 AMVP'], [
        { cells: ['0', '—', '2 (1/4)', '—', '2 (1/4)'], on: !p.flag },
        { cells: ['1', '0', '0 (1/16)', '4 (1)', '3 (1/2)'], on: p.flag && p.idx === 0 },
        { cells: ['1', '1', '4 (1)', '6 (4)', '4 (1)'], on: p.flag && p.idx === 1 },
        { cells: ['1', '2', '—', '—', '6 (4)'], on: p.flag && p.idx === 2 }
      ], kit, 'Table 16 — AmvrShift (괄호는 루마 샘플 단위)');
      return h + tab + note(kit, 'affine AMVP는 같은 AmvrShift로 세 CPMV의 MVD를 모두 민다. `amvr_flag`는 MVD가 하나라도 0이 아닐 때만 읽는다.') + chips(kit, R.amvrTab.concat(R.amvrMvp));
    },
    presets: [
      { label: '일반 1/2 샘플', params: { mode: 'normal', flag: 1, idx: 0, mvd: 3, mvp: 37 } },
      { label: '일반 4 샘플', params: { mode: 'normal', flag: 1, idx: 2, mvd: -2, mvp: 100 } },
      { label: 'affine 1/16', params: { mode: 'affine', flag: 1, idx: 0, mvd: 5, mvp: 37 } },
      { label: 'IBC 4 샘플', params: { mode: 'ibc', flag: 1, idx: 1, mvd: 2, mvp: -64 } }
    ]
  };

  /* ---------- 6. 보간 필터 표 보기 ---------- */

  var FKEYS = ['T27', 'T27h', 'T30', 'T33', 'T28', 'T29', 'T31', 'T32', 'T34', 'T35'];
  var filtEngine = {
    defaults: function () { return { tab: 'T27', pos: 8 }; },
    normalize: function (p) {
      var t = FKEYS.indexOf(p.tab) >= 0 ? p.tab : 'T27';
      var keys = Object.keys(FILTERS[t].rows).map(Number);
      var pos = Number(p.pos);
      if (keys.indexOf(pos) < 0) { pos = keys.indexOf(8) >= 0 ? 8 : keys[0]; }
      return { tab: t, pos: pos };
    },
    controls: function (p) {
      return [
        { key: 'tab', label: '표', value: p.tab, options: FKEYS.map(function (k) { return { value: k, label: FILTERS[k].name }; }) },
        { key: 'pos', label: '분수 위치 p', value: p.pos, options: Object.keys(FILTERS[p.tab].rows).map(function (k) { return { value: Number(k), label: k + '/' + FILTERS[p.tab].unit }; }) }
      ];
    },
    render: function (p, kit) {
      var T = FILTERS[p.tab], c = T.rows[p.pos];
      var n = c.length;
      var head = ['p'].concat(range(0, n - 1).map(function (i) { return (n === 8 ? 'f[ ' : 'f[ ') + i + ' ]'; })).concat(['합']);
      var rows = Object.keys(T.rows).map(function (k) {
        var v = T.rows[k];
        return { cells: [k + '/' + T.unit].concat(v).concat([v.reduce(function (a, b) { return a + b; }, 0)]), on: Number(k) === p.pos };
      });
      var taps = n === 8 ? '샘플 xInt − 3 … xInt + 4' : '샘플 xInt − 1 … xInt + 2';
      var h = F().kvTable([
        ['고른 행', 'p = ' + p.pos + '/' + T.unit + ' → ( ' + c.join(', ') + ' )'],
        ['탭 위치', taps + ' (' + n + '탭, 계수 합 64)'],
        ['정수 위치', T.rows[0] ? '이 표는 p = 0에도 계수가 있다 — scalingRatio가 20 480을 넘으면 정수 위치도 거른다.' : 'p = 0 행은 표에 없다 — 두 분수부가 0이고 scalingRatio가 20 481 미만이면 정수 샘플을 그대로 가져온다(수식 932).']
      ], kit);
      h += F().gridTable(head, rows, kit, T.name, true);
      return h + chips(kit, R.filtTab[p.tab].concat(R.filt));
    },
    presets: [
      { label: '루마 1/2 (기본)', params: { tab: 'T27', pos: 8 } },
      { label: '루마 1/2 (hpelIfIdx 1)', params: { tab: 'T27h', pos: 8 } },
      { label: 'affine 1/4', params: { tab: 'T30', pos: 4 } },
      { label: '크로마 1/32', params: { tab: 'T33', pos: 1 } }
    ]
  };

  /* ---------- 7. DMVR·BDOF·PROF 적용 판정기 ---------- */

  var refineEngine = {
    side: true,
    defaults: function () { return { mode: 'merge', bi: 1, poc: 8, poc0: 4, poc1: 12, lt: 0, bcw: 0, wp: 0, w: 16, h: 16, rpr: 0, dmvrOff: 0, bdofOff: 0, profOff: 0, fallback: 0, cpEq: 0 }; },
    normalize: function (p) {
      var q = { mode: MODES[p.mode] ? p.mode : 'merge', bi: yn(p.bi), poc: int(p.poc, -1000, 1000), poc0: int(p.poc0, -1000, 1000), poc1: int(p.poc1, -1000, 1000),
        lt: yn(p.lt), bcw: int(p.bcw, 0, 4), wp: yn(p.wp), w: pick1(p.w, SZ), h: pick1(p.h, SZ), rpr: yn(p.rpr),
        dmvrOff: yn(p.dmvrOff), bdofOff: yn(p.bdofOff), profOff: yn(p.profOff), fallback: yn(p.fallback), cpEq: yn(p.cpEq) };
      if (!q.bi) { q.bcw = 0; }
      return q;
    },
    controls: function (p) {
      var c = [
        { group: '모드·블록', key: 'mode', label: '예측 모드', value: p.mode, options: Object.keys(MODES).map(function (k) { return { value: k, label: MODES[k].label }; }) },
        { group: '모드·블록', key: 'w', label: '`cbWidth`', value: p.w, options: opts(SZ) },
        { group: '모드·블록', key: 'h', label: '`cbHeight`', value: p.h, options: opts(SZ) },
        { group: '참조', key: 'bi', label: '예측 방향', value: p.bi, options: [{ value: 1, label: '양방향' }, { value: 0, label: '단방향' }] },
        { group: '참조', key: 'poc', label: '현재 POC', type: 'number', value: p.poc },
        { group: '참조', key: 'poc0', label: 'L0 참조 POC', type: 'number', value: p.poc0 },
        { group: '참조', key: 'poc1', label: 'L1 참조 POC', type: 'number', value: p.poc1 },
        { group: '참조', key: 'lt', label: '장기 참조가 끼어 있음', value: p.lt, options: YN },
        { group: '참조', key: 'rpr', label: '`RprConstraintsActiveFlag` (크기 다른 참조)', value: p.rpr, options: opts([0, 1]) },
        { group: '가중치', key: 'bcw', label: 'bcwIdx', value: p.bcw, options: opts(range(0, 4)) },
        { group: '가중치', key: 'wp', label: '명시적 가중 예측 플래그가 켜짐', value: p.wp, options: YN },
        { group: '그림 단위 끄기', key: 'dmvrOff', label: '`ph_dmvr_disabled_flag`', value: p.dmvrOff, options: opts([0, 1]) },
        { group: '그림 단위 끄기', key: 'bdofOff', label: '`ph_bdof_disabled_flag`', value: p.bdofOff, options: opts([0, 1]) },
        { group: '그림 단위 끄기', key: 'profOff', label: '`ph_prof_disabled_flag`', value: p.profOff, options: opts([0, 1]) }
      ];
      if (MODES[p.mode].mm) {
        c.push({ group: 'affine', key: 'fallback', label: 'fallbackModeTriggered', value: p.fallback, options: opts([0, 1]), note: 'affine 그림에서 계산할 수 있다.' });
        c.push({ group: 'affine', key: 'cpEq', label: 'CPMV가 모두 같음', value: p.cpEq, options: YN });
      }
      return c;
    },
    render: function (p, kit) {
      var j = judge(p);
      function block(name, o, refs) {
        return '<div class="xf-judge ' + (o.on ? 'on' : 'off') + '"><h4>' + name + ' — <span class="xf-verdict">' + (o.on ? '적용' : '적용 안 함') + '</span></h4>' +
          '<ul class="xf-conds">' + o.conds.map(function (q) {
            return '<li class="' + (q.ok ? 'ok' : 'ng') + '"><span class="xf-mark" aria-hidden="true">' + (q.ok ? '✓' : '✗') + '</span><span class="sg-sr">' + (q.ok ? '충족: ' : '걸림: ') + '</span>' + kit.fmt(q.text) + '</li>';
          }).join('') + '</ul>' + chips(kit, refs) + '</div>';
      }
      var h = '<div class="xf-judges">' + block('DMVR', j.dmvr, R.dmvr) + block('BDOF', j.bdof, R.bdof) + block('PROF', j.prof, R.prof) + '</div>';
      h += note(kit, 'POC: DiffPicOrderCnt( 현재, L0 참조 ) = ' + (p.poc - p.poc0) + ', DiffPicOrderCnt( L1 참조, 현재 ) = ' + (p.poc1 - p.poc) + (j.symPoc ? ' — 같다(현재 그림을 사이에 두고 같은 거리).' : ' — 다르다.') +
        ' DMVR과 BDOF가 둘 다 켜져도 DMVR 서브블록의 dmvrSad가 2 × sbWidth × sbHeight보다 작으면 그 서브블록은 BDOF를 건너뛴다(8.5.6.1).');
      return h;
    },
    presets: [
      { label: '대칭 merge 16×16 → 셋 판정', params: { mode: 'merge', bi: 1, poc: 8, poc0: 4, poc1: 12, w: 16, h: 16 } },
      { label: '비대칭 POC', params: { mode: 'merge', bi: 1, poc: 16, poc0: 12, poc1: 24, w: 16, h: 8 } },
      { label: 'AMVP + SMVD', params: { mode: 'smvd', bi: 1, poc: 8, poc0: 4, poc1: 12, w: 16, h: 16 } },
      { label: 'affine merge', params: { mode: 'affmerge', bi: 1, poc: 8, poc0: 4, poc1: 12, w: 16, h: 16 } },
      { label: '8×8 (너무 작음)', params: { mode: 'merge', bi: 1, poc: 8, poc0: 4, poc1: 12, w: 8, h: 8 } }
    ]
  };
  refineEngine.presets.forEach(function (ps) { var d = refineEngine.defaults(); Object.keys(ps.params).forEach(function (k2) { d[k2] = ps.params[k2]; }); ps.params = d; });

  /* ---------- 8. 시간 후보 MV 압축·스케일링 ---------- */

  var tmvpEngine = {
    defaults: function () { return { mvx: 1000, mvy: -37, colDiff: 4, curDiff: 2, lt: 0 }; },
    normalize: function (p) { return { mvx: int(p.mvx, MV_MIN, MV_MAX), mvy: int(p.mvy, MV_MIN, MV_MAX), colDiff: int(p.colDiff, -255, 255) || 1, curDiff: int(p.curDiff, -255, 255) || 1, lt: yn(p.lt) }; },
    controls: function (p) {
      return [
        { key: 'mvx', label: 'mvCol x (1/16 샘플)', type: 'number', value: p.mvx },
        { key: 'mvy', label: 'mvCol y', type: 'number', value: p.mvy },
        { key: 'colDiff', label: 'colPocDiff', type: 'number', value: p.colDiff, note: 'DiffPicOrderCnt( ColPic, collocated 블록의 참조 ) — 0은 안 된다.' },
        { key: 'curDiff', label: 'currPocDiff', type: 'number', value: p.curDiff, note: 'DiffPicOrderCnt( 현재 그림, 현재 참조 ) — 0은 안 된다.' },
        { key: 'lt', label: '현재 참조가 장기 참조', value: p.lt, options: YN }
      ];
    },
    render: function (p, kit) {
      var r = tmvp(p), kv = F().kvTable;
      function cmp(c, v) { return 's = ' + c.s + ', f = ' + c.f + ', mask = ' + c.mask + ', round = ' + c.round + ' → ( ' + v + ' + ' + c.round + ' ) & mask = ' + c.out; }
      var h = '<h4>① 저장 압축 (8.5.2.15)</h4>' + kv([['x', cmp(r.cx, p.mvx)], ['y', cmp(r.cy, p.mvy)]], kit);
      var rows = [];
      if (!r.scaled) { rows.push(['스케일링', (p.lt ? '현재 참조가 장기 참조라' : 'colPocDiff = currPocDiff라') + ' 늘이지 않고 Clip3( −131072, 131071, mvCol )']); }
      else {
        rows.push(['td · tb', r.s.td + ' · ' + r.s.tb + ' (colPocDiff · currPocDiff를 Clip3( −128, 127, ·))']);
        rows.push(['tx', '( 16384 + ( Abs( td ) >> 1 ) ) / td = ' + r.s.tx]);
        rows.push(['distScaleFactor', 'Clip3( −4096, 4095, ( tb × tx + 32 ) >> 6 ) = ' + r.s.dsf]);
      }
      rows.push(['mvLXCol', mvTxt(r.out) + ' = ' + mvS(r.out)]);
      h += '<h4>② POC 거리로 늘이기 (8.5.2.12)</h4>' + kv(rows, kit);
      h += note(kit, '압축은 6비트 가수 + 4비트 지수 꼴로 저장할 수 있게 값을 반올림한다(규격 NOTE). 장기 참조 여부가 현재 쪽과 collocated 쪽에서 다르면 후보를 쓰지 않는다.');
      return h + chips(kit, R.tmvp);
    },
    presets: [
      { label: '절반 거리', params: { mvx: 1000, mvy: -37, colDiff: 4, curDiff: 2, lt: 0 } },
      { label: '반대 방향', params: { mvx: 256, mvy: 96, colDiff: 2, curDiff: -2, lt: 0 } },
      { label: '같은 거리', params: { mvx: 3000, mvy: 5, colDiff: 4, curDiff: 4, lt: 0 } }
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
        section('fig-merge', 'merge 후보 위치·순서 탐색기', f('블록 크기·위치와 이웃 상태를 고르면 공간 후보 다섯 자리(8.5.2.3 좌표식)와 비교 쌍, 시간 후보 두 자리(8.5.2.11), HMVP·pairwise·zero로 채우는 순서(8.5.2.2)를 보입니다. 이웃이 이미 복호된 인터 CU인지와 움직임이 같은지는 직접 고릅니다(슬라이스·타일 경계와 `sps_entropy_coding_sync_enabled_flag`는 없다고 둡니다).')) +
        section('fig-mmvd', 'MMVD 오프셋 계산기', f('거리·방향 번호로 Table 17·18의 MmvdOffset을 만들고, 양방향 기준 후보면 두 참조의 POC 거리로 다른 리스트의 오프셋을 유도합니다(8.5.2.7).')) +
        section('fig-gpm', 'GPM 분할 탐색기', f('분할 번호(Table 36)로 각도·거리를 정하고, 루마 샘플마다 가중치 wValue를 8.5.7.2 식 그대로 계산해 칠합니다. "보기"를 바꾸면 4×4 단위 움직임 저장 종류(8.5.7.3)를 봅니다.')) +
        section('fig-affine', 'affine 서브블록 움직임 필드', f('CPMV 2개(4-파라미터) 또는 3개(6-파라미터)로 4×4 서브블록마다 MV를 8.5.5.9 식 그대로 유도하고, fallback과 PROF 적용 여부·샘플별 MV 차를 계산합니다.')) +
        section('fig-amvr', 'AMVR 정밀도 계산기', f('`amvr_flag`·`amvr_precision_idx`와 예측 종류로 AmvrShift(Table 16)를 정하고, MVD 확대·예측자 반올림·최종 MV와 `hpelIfIdx`를 보입니다.')) +
        section('fig-filter', '보간 필터 계수 표 보기', f('규격 Table 27~35의 계수를 그대로 옮겼습니다. 표와 분수 위치를 고르면 그 행을 강조합니다. 어떤 표를 쓰는지는 아래 "움직임 보상" 표에 정리했습니다.')) +
        section('fig-refine', 'DMVR·BDOF·PROF 적용 판정기', f('모드·참조 POC·가중치·블록 크기 같은 규격 조건 항목을 고르면 세 툴의 적용 여부와 걸린 조건을 보입니다(DMVR 8.5.1, BDOF 8.5.6.1, PROF 8.5.5.9).')) +
        section('fig-tmvp', '시간 후보 MV 압축·스케일링 계산기', f('collocated 블록의 MV를 저장 압축(8.5.2.15)한 뒤 POC 거리 비로 늘이거나 줄입니다(8.5.2.12). MMVD의 두 번째 리스트 유도도 같은 꼴의 식을 씁니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return {
        merge: P(m[0], mergeEngine, kit), mmvd: P(m[1], mmvdEngine, kit), gpm: P(m[2], gpmEngine, kit), affine: P(m[3], affEngine, kit),
        amvr: P(m[4], amvrEngine, kit), filter: P(m[5], filtEngine, kit), refine: P(m[6], refineEngine, kit), tmvp: P(m[7], tmvpEngine, kit)
      };
    }
  };
})();
