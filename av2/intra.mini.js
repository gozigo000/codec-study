/* AV2 인트라 단계의 작은 그림 — 툴 이름 밑에 붙는 개념도. 인트라 카드와 전체 지도가 mini.js로 읽는다.
   window.MINI_DEFS.intra[키] = { title, cap, svg, steps, ms, rest }
     title  그림 이름,  cap  한 줄 캡션(무엇을 단순화했는지 — `…`는 code로 바뀐다)
     svg    viewBox 폭 280의 인라인 SVG 문자열. data-at="a"는 a번 장면부터, data-at="a-b"는 a~b번 장면에만 보인다.
     steps  장면 수,  ms  장면 하나의 시간,  rest  움직임을 줄였을 때 서 있을 대표 장면(없으면 마지막)
   그림이 말하는 수(각도, 목록 순서, 참조 개수, base·shift, 가중치, 필터 탭)는 규격 식·표를 그대로 계산한 값이다(AV2 v1.0.0):
   모드 체계 5.20.5.5·6.19.5.5·Mode_To_Angle(9.2), 결합 모드 목록 5.20.5.5(get_intra_y_mode_set), DPCM 7.15.4,
   DIP 7.13.2.1·7.13.2.4·7.13.2.5·7.13.2.6, 팔레트 5.20.5.3·5.20.8.1·5.20.8.4·6.19.8.3·7.13.4, 참조 준비·MRLS 7.13.2.1·7.13.2.7,
   가장자리 필터 7.13.2.7·7.13.2.17·7.13.2.18, 광각 5.20.7.29(wide_angle_mapping), 방향 예측 7.13.2.8·Dr_Intra_Derivative(9.2),
   DC 7.13.2.10, SMOOTH 7.13.2.13, PAETH 7.13.2.2, IBP 7.13.2.7·7.13.2.9·7.13.3.22(resolve_divisor), IBP DC 7.13.2.12,
   크로마 모드 목록 5.20.5.6, CFL 7.13.5, MHCCP 7.13.2.1·7.13.6·7.13.7.
   좌표는 규격의 pred[ i ][ j ]처럼 i가 행, j가 열이고 AboveRow[ −1 ]이 왼쪽 위 모서리 샘플이다. 각도는 90°가 수직(위), 180°가 수평(왼쪽)이다. */
(function () {
  'use strict';

  /* ---------- 그리기 도우미 ---------- */

  function n1(v) { return Math.round(v * 10) / 10; }
  function at(a) { return a == null ? '' : ' data-at="' + a + '"'; }
  function only(i) { return i + '-' + i; }
  function cls(c) { return c ? c.split(' ').map(function (k) { return 'mn-' + k; }).join(' ') : ''; }
  function num(v) { return v < 0 ? '−' + (-v) : String(v); }

  function R(x, y, w, h, c, a, extra) {
    return '<rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + n1(w) + '" height="' + n1(h) + '" class="mn-' + c + '"' + at(a) + (extra || '') + '/>';
  }
  function T(x, y, s, c, a) {
    return '<text x="' + n1(x) + '" y="' + n1(y) + '"' + (c ? ' class="' + cls(c) + '"' : '') + at(a) + '>' + s + '</text>';
  }
  function G(inner, a) { return '<g' + at(a) + '>' + inner + '</g>'; }
  function DOT(x, y, r, c, a) { return '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + r + '" class="mn-' + c + '"' + at(a) + '/>'; }
  function LN(x1, y1, x2, y2, c, a) {
    return '<path d="M' + n1(x1) + ' ' + n1(y1) + 'L' + n1(x2) + ' ' + n1(y2) + '" class="' + cls(c) + '"' + at(a) + '/>';
  }
  // 화살표 — k는 색 갈래('' 회색, 'a' 강조, 'w' 둘째 갈래), dash면 점선
  function AR(x1, y1, x2, y2, k, a, dash) {
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / len, uy = dy / len;
    var bx = x2 - ux * 7, by = y2 - uy * 7, px = -uy * 3.5, py = ux * 3.5;
    return G(LN(x1, y1, bx, by, 'l' + (k || '') + (dash ? ' ld' : '')) +
      '<path d="M' + n1(x2) + ' ' + n1(y2) + 'L' + n1(bx + px) + ' ' + n1(by + py) + 'L' + n1(bx - px) + ' ' + n1(by - py) + 'Z" class="mn-h' + (k || '') + '"/>', a);
  }
  // 정사각 칸 w × h개 — 왼쪽 위가 (x0, y0), 칸 크기 u
  function GRID(x0, y0, w, h, u, c, a) {
    var s = '', x, y;
    for (y = 0; y < h; y++) { for (x = 0; x < w; x++) { s += R(x0 + x * u, y0 + y * u, u, u, c); } }
    return a == null ? s : G(s, a);
  }
  // 농도로 값을 보이는 칸
  function SH(x, y, w, h, op, a) { return R(x, y, w, h, 'sh', a, ' style="fill-opacity:' + (Math.round(op * 100) / 100) + '"'); }
  function SVG(inner) { return '<svg viewBox="0 0 280 156" aria-hidden="true" focusable="false">' + inner + '</svg>'; }
  // 장면마다 바뀌는 아래 한 줄
  function LINES(list, y) { return list.map(function (m, k) { return T(10, y || 148, m, '', only(k)); }).join(''); }

  /* ---------- 규격 식·표 ---------- */

  function round2(x, n) { return n === 0 ? x : Math.floor((x + Math.pow(2, n - 1)) / Math.pow(2, n)); }
  function floorLog2(x) { var s = 0; while (x >= 2) { x = Math.floor(x / 2); s++; } return s; }
  // 9.2 mode_to_angle.h — DC, V, H, D45, D135, D113, D157, D203, D67, SMOOTH, SMOOTH_V, SMOOTH_H, PAETH
  var MODE_TO_ANGLE = [0, 90, 180, 45, 135, 113, 157, 203, 67, 0, 0, 0, 0];
  var ANGLE_STEP = 3, MAX_ANGLE_DELTA = 3;
  // 9.2 dr_intra_derivative.h — Dr_Intra_Derivative[ 90 ]
  var DRD = [0, 4096, 2048, 1365, 1024, 819, 682, 585, 512, 455, 409, 409, 409, 372, 341, 292, 273, 256, 227, 215,
    204, 186, 178, 170, 157, 151, 146, 136, 132, 128, 117, 110, 107, 99, 97, 97, 93, 87, 83, 81,
    77, 74, 73, 69, 66, 64, 62, 59, 56, 55, 53, 50, 49, 47, 44, 42, 42, 41, 38, 37,
    35, 32, 31, 30, 28, 27, 26, 24, 23, 22, 20, 19, 18, 16, 15, 14, 12, 11, 10, 10,
    10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  // 7.13.3.22 — Div_Lut[ 129 ]와 resolve_divisor
  var DIV_LUT = [512, 508, 504, 500, 496, 493, 489, 485, 482, 478, 475, 471, 468, 465, 462,
    458, 455, 452, 449, 446, 443, 440, 437, 434, 431, 428, 426, 423, 420, 417,
    415, 412, 410, 407, 405, 402, 400, 397, 395, 392, 390, 388, 386, 383, 381,
    379, 377, 374, 372, 370, 368, 366, 364, 362, 360, 358, 356, 354, 352, 350,
    349, 347, 345, 343, 341, 340, 338, 336, 334, 333, 331, 329, 328, 326, 324,
    323, 321, 320, 318, 317, 315, 314, 312, 311, 309, 308, 306, 305, 303, 302,
    301, 299, 298, 297, 295, 294, 293, 291, 290, 289, 287, 286, 285, 284, 282,
    281, 280, 279, 278, 277, 275, 274, 273, 272, 271, 270, 269, 267, 266, 265,
    264, 263, 262, 261, 260, 259, 258, 257, 256];
  var DIV_LUT_BITS = 7, DIV_LUT_PREC_BITS = 9;
  function resolveDivisor(d) {
    var n = floorLog2(d), e = d - Math.pow(2, n);
    var f = n > DIV_LUT_BITS ? round2(e, n - DIV_LUT_BITS) : e * Math.pow(2, DIV_LUT_BITS - n);
    return { shift: n + DIV_LUT_PREC_BITS, div: DIV_LUT[f] };
  }

  var M = {};

  /* ---------- 모드 체계: 공칭 방향 8개 × AngleDelta 7단계 (6.19.5.5, 7.13.2.7) ---------- */
  M.modes = (function () {
    var cx = 88, cy = 102, r = 56, s = '', d, k;
    var DIRS = [1, 2, 3, 4, 5, 6, 7, 8];                       // V_PRED..D67_PRED (is_directional_mode)
    function pt(a, rad) { var t = a * Math.PI / 180; return [cx + rad * Math.cos(t), cy - rad * Math.sin(t)]; }
    function ray(a, c, sc) { var p = pt(a, r); return LN(cx, cy, p[0], p[1], c, sc); }
    DIRS.forEach(function (m) {
      var a = MODE_TO_ANGLE[m], p = pt(a, 70);
      s += ray(a, 'l') + ray(a, 'la', only(0)) + T(p[0], p[1] + 4.5, a, 'm mu');
      for (d = -MAX_ANGLE_DELTA; d <= MAX_ANGLE_DELTA; d++) { s += ray(a + d * ANGLE_STEP, 'la', 2); }
    });
    for (k = -MAX_ANGLE_DELTA; k <= MAX_ANGLE_DELTA; k++) { s += ray(MODE_TO_ANGLE[8] + k * ANGLE_STEP, 'lw', only(1)); }
    s += DOT(cx, cy, 3.5, 'dot');
    s += T(160, 30, 'pAngle (도)', 'mu');
    s += T(160, 58, '공칭 방향 8개', 'ac', only(0)) + T(160, 78, 'V 90° · H 180°', '', only(0)) + T(160, 98, '그 밖의 각 6개', '', only(0));
    s += T(160, 58, 'D67 ± 3단계', 'wa', only(1)) + T(160, 78, (67 - 9) + '° ~ ' + (67 + 9) + '°', '', only(1)) + T(160, 98, '한 단계 3°', '', only(1));
    s += T(160, 58, '8 × 7 = 56방향', 'ac', 2) + T(160, 78, '+ 비방향 5개', '', 2) + T(160, 98, '= 결합 모드 61개', '', 2);
    return { title: '방향 모드와 AngleDelta', steps: 3, ms: 1700, rest: 1,
      cap: '선은 샘플에서 참조 쪽으로 거슬러 가는 방향이다. 방향 모드 8개(V·H·D45·D67·D113·D135·D157·D203)에 `AngleDeltaY` −3..+3(3°씩)을 더하고, 비방향은 DC·SMOOTH·SMOOTH_V·SMOOTH_H·PAETH다.',
      svg: SVG(s) };
  })();

  /* ---------- 결합 모드 목록 (5.20.5.5 get_intra_y_mode_set) ---------- */
  // 16×16 블록(BLOCK_8X8 이상, 면적 256 > 64), 왼쪽 이웃 결합 모드 22(V_PRED + 0), 위 이웃 10(D45_PRED + 2)
  M.jointlist = (function () {
    var NON = 5, DIRN = 56, left = 22, above = 10, s = '';
    // modeIdx 5.. 의 앞부분: 이웃(왼쪽, 위) → 이웃의 ±1..4 — 규격 루프를 그대로 돈다
    function head() {
      var out = [], sel = {}, dirModes = [], i, j, sg, mode;
      [left, above].forEach(function (m) {
        if (m >= NON) { m -= NON; if (!dirModes.length || m !== dirModes[0]) { out.push(m + NON); sel[m] = 1; dirModes.push(m); } }
      });
      for (i = 1; i <= 4; i++) {
        for (j = 0; j < dirModes.length; j++) {
          for (sg = -1; sg <= 1; sg += 2) {
            mode = dirModes[j] + i * sg;
            if (mode < 0) { mode += DIRN; } else if (mode >= DIRN) { mode -= DIRN; }
            if (!sel[mode]) { out.push(mode + NON); sel[mode] = 1; }
          }
        }
      }
      return out;
    }
    var list = head().slice(0, 6), how = ['L', 'A', 'L−1', 'L+1', 'A−1', 'A+1'];
    s += R(44, 40, 50, 50, 'c') + T(69, 62, '현재', 'm mu') + T(69, 80, '16×16', 'm mu');
    // 왼쪽 이웃: ( MiRow + 높이 − 1, MiCol − 1 ), 위 이웃: ( MiRow − 1, MiCol + 폭 − 1 )
    s += R(18, 70, 26, 20, 'a') + T(31, 85, left, 'm b') + T(31, 64, 'L', 'm ac');
    s += R(68, 20, 26, 20, 'a') + T(81, 35, above, 'm b') + T(58, 35, 'A', 'm ac');
    s += T(118, 16, '목록 번호 modeIdx', 'mu');
    s += R(118, 24, 156, 22, 'd') + T(196, 40, '0~4: 비방향 5개', 'm');
    list.forEach(function (v, i) {
      var x = 118 + i * 26, from = i < 2 ? 1 : 2;
      s += T(x + 13, 64, i + 5, 'm mu') + R(x, 68, 26, 24, 'x') + R(x, 68, 26, 24, 'a', from) + T(x + 13, 85, v, 'm b', from) + T(x + 13, 108, how[i], 'm mu', from);
    });
    s += T(10, 130, '이웃의 결합 모드, 그 ±1~4, 기본 목록 순', '') + T(10, 149, '모드는 목록 번호(0~60)로 보낸다', '');
    return { title: '결합 모드 목록', steps: 3, ms: 1400,
      cap: '16×16 블록, 왼쪽 이웃(L)의 결합 모드 22(V_PRED), 위 이웃(A) 10(D45_PRED + 2) 예. ±1은 방향 번호 0~55 안에서 돈다. 4×4·4×8·8×4 블록은 이웃을 쓰지 않고, 면적이 64 이하면 ±1~4를 넣지 않는다.',
      svg: SVG(s) };
  })();

  /* ---------- DPCM 잔차 누적 (7.15.4) ---------- */
  M.dpcm = (function () {
    var res = [[3, 1, 0, -2], [0, 2, -1, 0], [1, 0, 0, 1], [-2, 1, 1, 0]]; // Residual[ 행 i ][ 열 j ]
    var u = 22, lx = 14, rx = 164, oy = 30, s = '', i, j, acc = [0, 0, 0, 0];
    s += T(lx, 20, '역변환 뒤 잔차', 'mu') + T(rx, 20, '누적한 잔차', 'mu');
    s += GRID(lx, oy, 4, 4, u, 'c') + GRID(rx, oy, 4, 4, u, 'c');
    for (i = 0; i < 4; i++) { s += R(rx, oy + i * u, 4 * u, u, 'a', only(i + 1)); }
    for (i = 0; i < 4; i++) {
      for (j = 0; j < 4; j++) {
        acc[j] += res[i][j]; // V_PRED: Residual[ i ][ j ] += Residual[ i − 1 ][ j ]
        s += T(lx + j * u + 11, oy + i * u + 16, num(res[i][j]), 'm');
        s += T(rx + j * u + 11, oy + i * u + 16, num(acc[j]), 'm b', i + 1);
      }
    }
    s += AR(112, 74, 154, 74, '');
    s += T(14, 142, '열마다 바로 윗값(누적) + 자기 값', '');
    return { title: 'DPCM 잔차 누적', steps: 5, ms: 900,
      cap: '4×4 루마, V_PRED(`dpcm_mode_y` = 0) 예. H_PRED면 행마다 왼쪽에서 오른쪽으로 누적한다. 무손실 블록에서만 쓴다. 루마 예측은 각 보정 없는(`AngleDeltaY` 0, `mrl_index` 0) V_PRED·H_PRED이고, 크로마는 UVMode가 YMode와 같으면 `AngleDeltaY`를 따른다.',
      svg: SVG(s) };
  })();

  /* ---------- DIP (7.13.2.1, 7.13.2.4, 7.13.2.5, 7.13.2.6) ---------- */
  // 16×16: numAboveNeeded = 16 + 4, dip_avg의 down = 16 >> 2 = 4(다섯 묶음), upx = upy = 2
  M.dip = (function () {
    var u = 4, ox = 24, oy = 30, rx = 198, s = '', i, j, vec = '', a = '', b = '';
    var fc = ['w', 'A', 'A', 'A', 'A', 'a', 'a', 'a', 'a', 'A', 'a']; // f[ 0 ] 모서리, f[ 1..4 ]·f[ 9 ] 위, f[ 5..8 ]·f[ 10 ] 왼쪽
    s += T(ox - 4, 16, '참조와 블록', 'mu') + T(rx, 20, '예측', 'mu');
    s += R(ox - u, oy - u, u, u, 'w');
    for (i = 0; i < 20; i++) { s += R(ox + i * u, oy - u, u, u, 'r') + R(ox - u, oy + i * u, u, u, 'r'); }
    s += R(ox, oy - u, 20 * u, u, 'a', only(0)) + R(ox - u, oy, u, 20 * u, 'a', only(0));
    s += R(ox, oy, 16 * u, 16 * u, 'c') + T(ox + 32, oy + 37, '16×16', 'm mu');
    for (i = 0; i < 5; i++) { s += R(ox + i * 16 + 0.5, oy - u, 15, u, 'A', 1) + R(ox - u, oy + i * 16 + 0.5, u, 15, 'a', 1); }
    for (i = 0; i < 11; i++) { vec += R(116, 32 + i * 6, 8, 6, fc[i]); }
    s += G(AR(106, 65, 114, 65, '') + vec + AR(126, 65, 134, 65, '') +
      R(136, 51, 46, 28, 'c', null, ' rx="4"') + T(159, 70, '가중치', 'm') + AR(184, 65, 194, 65, ''), 2);
    s += R(rx, oy, 64, 64, 'c') + R(rx, oy, 64, 64, 'a', 5);
    for (i = 0; i < 8; i++) {
      // 8×8 출력은 ( ( i + 1 ) × upy − 1, ( j + 1 ) × upx − 1 ) 자리에 그대로 놓인다
      a += R(rx, oy + (2 * i + 1) * u, 64, u, 'a');
      for (j = 0; j < 8; j++) { b += R(rx + (2 * j + 1) * u, oy + (2 * i + 1) * u, u, u, 'A'); }
    }
    s += G(a, 4) + G(b, 3);
    s += LINES(['위 20개 · 왼쪽 20개 · 모서리 1개', '넷씩 평균해 위 5 + 왼쪽 5개로', '특징 11개에 가중치 표를 곱해', '8×8 예측을 한 칸 걸러 놓고',
      '왼쪽 열과 이어 가로로 보간하고', '위 줄과 이어 세로로 보간해 완성'], 140);
    return { title: 'DIP', steps: 6, ms: 1300,
      cap: '16×16 변환 블록 예(위 16 + 4개, 왼쪽 16 + 4개). 특징은 늘 11개, 가중치를 곱한 결과는 늘 8×8이다. 변이 8보다 크면 보간으로 늘리고, 변환 분할로 변이 8보다 작아지면 8×8에서 걸러 뽑는다. 가중치 표는 `dip_mode`가 6벌 중에서 고른다. `dip_transpose`(위·왼쪽 바꿈)와 클리핑은 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- 팔레트 (5.20.8.1, 5.20.8.4, 6.19.8.3, 7.13.4) ---------- */
  // 8×8 블록(팔레트는 BLOCK_8X8 이상), palette_direction 0. 줄마다 identity_row_y: 0 샘플마다, 1 한 줄 한 색, 2 윗줄 복사
  M.palette = (function () {
    var s = '', u = 10, mx = 132, my = 26, r, c, col = ['a', 'w', 'A'];
    var ident = [0, 2, 1, 0, 2, 2, 1, 1];
    var first = { 0: [0, 0, 1, 1, 1, 2, 2, 2], 2: [1], 3: [0, 1, 1, 2, 2, 2, 1, 0], 6: [0], 7: [2] };
    var map = [], row;
    for (r = 0; r < 8; r++) {
      row = [];
      for (c = 0; c < 8; c++) {
        // identity_row_y 2: ColorMapY[ r − 1 ][ c ], 1이고 c > 0: ColorMapY[ r ][ c − 1 ], 그 밖: 읽은 번호
        row.push(ident[r] === 2 ? map[r - 1][c] : ident[r] === 1 ? (c ? row[c - 1] : first[r][0]) : first[r][c]);
      }
      map.push(row);
    }
    s += T(10, 18, '팔레트', 'mu') + T(mx, 18, '색 번호 지도', 'mu') + T(232, 18, '방식', 'm mu');
    for (r = 0; r < 3; r++) { s += R(16, 30 + r * 24, 20, 20, col[r]) + T(48, 45 + r * 24, r, 'm b'); }
    for (r = 0; r < 8; r++) {
      for (c = 0; c < 8; c++) { s += R(mx + c * u, my + r * u, u, u, col[map[r][c]]); }
      s += T(232, my + r * u + 9.5, ident[r], 'm mu') + T(232, my + r * u + 9.5, ident[r], 'm ac', only(ident[r]));
      s += R(mx - 1.5, my + r * u, 8 * u + 3, u, 'pk', only(ident[r]));
    }
    s += LINES(['0 — 샘플마다 색 번호를 읽는다', '1 — 한 줄 전체가 첫 샘플의 색', '2 — 윗줄을 그대로 복사한다', '번호가 가리키는 팔레트 색이 예측값'], 134);
    return { title: '팔레트', steps: 4, ms: 1600, rest: 3,
      cap: '8×8 블록, 행 단위(`palette_direction` = 0) 예. 오른쪽 숫자는 줄마다 읽는 `identity_row_y`다. 팔레트 색은 위·왼쪽 블록의 팔레트로 만든 캐시에서 고르거나 새로 받아 오름차순으로 놓는다. 루마(Y)만 팔레트로 예측한다.',
      svg: SVG(s) };
  })();

  /* ---------- 참조 샘플 채우기 (7.13.2.1) ---------- */
  // 4×4, MrlIndex 0: numAboveNeeded = numLeftNeeded = w + h = 8. num4AboveRight 1(오른쪽 위 복원됨), num4BelowLeft 0(왼쪽 아래 아직)
  M.refs = (function () {
    var u = 13, ox = 30, oy = 28, s = '', i;
    var msg = [['위 8개 · 왼쪽 8개', '(w + h개씩) + 모서리'], ['복원된 샘플은', '그대로 읽고'], ['없는 자리는 마지막', '샘플 값을 반복한다']];
    function left(y, c, a) { return R(ox - u, oy + y * u, u, u, c, a); }
    function top(x, c, a) { return R(ox + x * u, oy - u, u, u, c, a); }
    s += R(ox, oy, 4 * u, 4 * u, 'c');
    for (i = -1; i <= 7; i++) { s += top(i, 'r') + top(i, 'a', only(1)); }                           // AboveRow[ −1..7 ]
    for (i = 0; i <= 7; i++) { s += left(i, i >= 4 ? 'x' : 'r') + (i < 4 ? left(i, 'a', only(1)) : ''); } // LeftCol[ 0..7 ], 4..7은 아직 없다
    // LeftCol[ i ] = CurrFrame[ Min( leftLimit, y + i ) ][ x − 1 ], leftLimit = y + h − 1
    s += left(3, 'A', 2);
    for (i = 4; i <= 7; i++) { s += left(i, 'a', 2); }
    s += AR(ox - u - 7, oy + 3.5 * u, ox - u - 7, oy + 8 * u - 1, 'a', 2);
    msg.forEach(function (m, k) { s += T(150, 68, m[0], '', only(k)) + T(150, 88, m[1], '', only(k)); });
    s += T(150, 122, '점선: 아직 없는 샘플', 'mu');
    return { title: '참조 샘플 채우기', steps: 3, ms: 1500,
      cap: '4×4 블록, `mrl_index` 0, 오른쪽 위는 복원됐고 왼쪽 아래는 아직인 예. 왼쪽이 통째로 없으면 위 줄 첫 샘플로, 위가 통째로 없으면 왼쪽 열 첫 샘플로 채우고, 둘 다 없으면 중간값 근처 상수를 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- MRLS 참조 줄 (7.13.2.1, 7.13.2.7) ---------- */
  M.mrls = (function () {
    var u = 6, ox = 34, oy = 34, s = '', k;
    var names = ['블록 바로 옆 줄', '둘째 줄', '셋째 줄', '넷째 줄'], MRL_DELTA = [0, 1, -1, 0]; // Mrl_Index_To_Delta
    // 줄 k: AboveRow[ −( 1 + k )..N − 1 ]은 y − 1 − k 행, LeftCol[ −( 1 + k )..N − 1 ]은 x − 1 − k 열. N = w + h + 2k (4×4: 8 + 2k)
    function line(k, c, a) {
      var g = '', i, N = 8 + 2 * k;
      for (i = -(1 + k); i < N; i++) { g += R(ox + i * u, oy - (1 + k) * u, u, u, c); }
      for (i = -k; i < N; i++) { g += R(ox - (1 + k) * u, oy + i * u, u, u, c); }
      return G(g, a);
    }
    s += GRID(ox, oy, 4, 4, u, 'c');
    for (k = 0; k < 4; k++) { s += line(k, 'r'); }
    for (k = 0; k < 4; k++) {
      s += line(k, 'a', only(k)) + T(138, 64, 'mrl_index ' + k, 'ac', only(k)) + T(138, 84, names[k], '', only(k)) +
        T(138, 104, '각도 보정 ' + (MRL_DELTA[k] ? (MRL_DELTA[k] > 0 ? '+' : '−') + '1°' : '없음'), '', only(k));
    }
    s += T(138, 38, '참조 줄 고르기', 'mu') + T(138, 130, '방향 모드에서만', 'mu');
    return { title: 'MRLS — 참조 줄', steps: 4, ms: 1300, rest: 1,
      cap: '4×4 블록 예. 줄 k는 위·왼쪽으로 w + h + 2k개씩 쓴다. superblock 위 경계에 닿은 블록은 위쪽만 0번 줄을 쓰고, 0이 아닌 줄에서는 가장자리 필터와 IBP를 하지 않는다.',
      svg: SVG(s) };
  })();

  /* ---------- 두 번째 줄 예측 평균 (7.13.2.7) ---------- */
  M.mrlsec = (function () {
    var s = '', by = 44, bw = 44;
    function blk(x, off, k, a) {
      // 블록과 참조 줄(ㄱ자) — off만큼 떨어진 줄
      var g = R(x, by, bw, bw, 'c');
      if (off != null) { g += R(x - off - 5, by - off - 5, bw + off + 5, 5, k) + R(x - off - 5, by - off - 5, 5, bw + off + 5, k); }
      return G(g, a);
    }
    s += blk(30, 9, 'a') + blk(122, 0, 'w', 1) + blk(212, null, '', 2) + R(212, by, bw, bw, 'a', 2);
    s += T(93, by + 27, '+', 'm', 1) + AR(172, by + 22, 204, by + 22, '', 2);
    s += T(52, 108, '먼 줄 예측', 'm') + T(144, 108, '옆 줄 예측', 'm', 1) + T(234, 108, '평균', 'm b', 2);
    s += T(10, 140, '( 먼 줄 + 옆 줄 + 1 ) >> 1', '', 2);
    return { title: '두 번째 줄 예측', steps: 3, ms: 1500,
      cap: '`mrl_index`가 0보다 크고 `mrl_sec_index`가 1인 블록(4×4 제외). 같은 각도로 고른 줄(`mrl_index`)과 블록 바로 옆 줄(0번)에서 한 번씩 예측해 샘플마다 평균한다.',
      svg: SVG(s) };
  })();

  /* ---------- 가장자리 필터 (7.13.2.7, 7.13.2.17, 7.13.2.18) ---------- */
  M.edge = (function () {
    var KERNEL = [[0, 4, 8, 4, 0], [0, 5, 6, 5, 0], [2, 4, 4, 4, 2]];     // Intra_Edge_Kernel
    var v = [20, 12, 30, 14, 34, 20, 36, 28, 30], s = '', i, st, base = 118, k = 2.3; // edge[ 0..8 ] = AboveRow[ −1..7 ], 그 가운데 앞 7개를 그린다
    function bx(i) { return 24 + i * 28; }
    function filt(st, i) {
      var sum = 0, j;
      for (j = 0; j < 5; j++) { sum += KERNEL[st - 1][j] * v[Math.max(0, i - 2 + j)]; } // k = Clip3( 0, sz − 1, i − 2 + j ) — 오른쪽 끝은 그림 밖
      return (sum + 8) >> 4;
    }
    for (i = 0; i < 7; i++) { s += R(bx(i), base - v[i] * k, 22, v[i] * k, 'r'); }
    s += T(222, 112, '…', 'mu');
    for (st = 1; st <= 3; st++) {
      var g = '', wide = st === 3, o;
      for (i = 1; i <= 6; i++) { o = filt(st, i); g += R(bx(i) + 6, base - o * k, 10, o * k, 'A'); }
      // 커널이 셋째 막대(i = 3)에 놓인 모습
      g += R(bx(wide ? 1 : 2) - 3, 30, wide ? 140 : 84, base - 26, 'box', null, ' rx="4"');
      for (i = 0; i < 5; i++) { if (KERNEL[st - 1][i]) { g += T(bx(1 + i) + 11, 24, KERNEL[st - 1][i], 'm ac'); } }
      s += G(g, only(st - 1));
    }
    s += R(226, 44, 10, 10, 'r') + T(241, 54, '원래') + R(226, 66, 10, 10, 'A') + T(241, 76, '결과');
    s += LINES(['세기 1 — 이웃 셋을 4 : 8 : 4로', '세기 2 — 이웃 셋을 5 : 6 : 5로', '세기 3 — 다섯을 2 : 4 : 4 : 4 : 2로'], 142);
    return { title: '가장자리 필터', steps: 3, ms: 1700, rest: 2,
      cap: '위 참조 줄의 왼쪽 끝 7개만 그렸다(막대 높이 = 샘플 값, 맨 왼쪽은 모서리 샘플이라 그대로 둔다). 세기 0~3은 블록의 w + h, 예측 각이 90°(위 줄)·180°(왼쪽 열)와 벌어진 정도, 이웃 블록이 SMOOTH 계열인지로 정한다. 방향 모드, `mrl_index` 0, 각이 90°·180°가 아닐 때만 건다.',
      svg: SVG(s) };
  })();

  /* ---------- 광각 재매핑 (5.20.7.29 wide_angle_mapping, 7.13.2.8) ---------- */
  // 4×8 블록(h = 2w): pAngle 45 < WAIP_WH_RATIO_2_THRES(61) → 180 + 45 = 225
  M.wide = (function () {
    var u = 9, ox = 24, oy = 22, s = '', i, pi = 2, pj = 1;
    var cx = ox + (pj + 0.5) * u, cy = oy + (pi + 0.5) * u;
    for (i = -1; i <= 11; i++) { s += R(ox + i * u, oy - u, u, u, 'r'); }   // AboveRow[ −1..w + h − 1 ]
    for (i = 0; i <= 11; i++) { s += R(ox - u, oy + i * u, u, u, 'r'); }    // LeftCol[ 0..w + h − 1 ]
    s += GRID(ox, oy, 4, 8, u, 'c');
    // 45°: dx = Dr_Intra_Derivative[ 45 ] = 64 → base = ( ( i + 1 ) × 64 >> 6 ) + j, shift 0
    var b0 = (((pi + 1) * DRD[45]) >> 6) + pj;
    s += R(ox + b0 * u, oy - u, u, u, 'w', only(0)) + AR(ox + (b0 + 0.5) * u, oy - u / 2, cx, cy, 'w', only(0));
    s += LN(ox + (b0 + 0.5) * u, oy - u / 2, cx, cy, 'l ld', only(1));
    // 225°: dy = Dr_Intra_Derivative[ 270 − 225 ] = 64 → base = ( ( j + 1 ) × 64 >> 6 ) + i, shift 0
    var b1 = (((pj + 1) * DRD[270 - 225]) >> 6) + pi;
    s += R(ox - u, oy + b1 * u, u, u, 'a', only(1)) + AR(ox - u / 2, oy + (b1 + 0.5) * u, cx, cy, 'a', only(1));
    s += R(ox + pj * u, oy + pi * u, u, u, 'A');
    s += T(96, 62, '신호된 각 45°', 'wa', only(0)) + T(96, 82, '오른쪽 위에서 온다', '', only(0));
    s += T(96, 62, '→ 225° (45 + 180)', 'ac', only(1)) + T(96, 82, '왼쪽 아래에서 온다', '', only(1));
    s += T(96, 112, '높이가 폭의 2배인 블록', 'mu');
    return { title: '광각 재매핑', steps: 2, ms: 2000,
      cap: '4×8 블록 예: 높이가 폭의 2배면 61° 미만인 각에 180°를 더한다. 폭이 높이의 2배면 209° 초과인 각에서 180°를 뺀다. 비가 4·8·16배면 문턱이 73·82·86°(반대쪽은 270°에서 뺀 값)로 넓어진다.',
      svg: SVG(s) };
  })();

  /* ---------- 방향 예측 (7.13.2.8) ---------- */
  // 4×4 루마, D67_PRED + 0: pAngle 67 < 90 → dx = Dr_Intra_Derivative[ 67 ] = 24
  M.direction = (function () {
    var u = 13, ox = 30, oy = 30, pAngle = 67, dx = DRD[pAngle], s = '', i, picks = [[0, 0], [1, 1], [2, 1], [3, 3]]; // [ 행 i, 열 j ]
    for (i = -1; i <= 7; i++) { s += R(ox + i * u, oy - u, u, u, 'r'); }
    for (i = 0; i <= 7; i++) { s += R(ox - u, oy + i * u, u, u, 'r'); }
    s += GRID(ox, oy, 4, 4, u, 'c');
    picks.forEach(function (p, k) {
      var pi = p[0], pj = p[1], idx = (pi + 1) * dx, base = (idx >> 6) + pj, shift = (idx >> 1) & 0x1F, g = '', t; // mrlIndex 0
      var lx = ox + (base + 0.5 + shift / 32) * u, ly = oy - u / 2;
      for (t = 0; t < 4; t++) { g += R(ox + (base + t - 1) * u, oy - u, u, u, 'a'); }   // AboveRow[ base − 1..base + 2 ]
      g += R(ox + pj * u, oy + pi * u, u, u, 'A') + AR(lx, ly, ox + (pj + 0.5) * u, oy + (pi + 0.5) * u, 'a') + DOT(lx, ly, 3, 'dot');
      g += T(150, 92, 'base ' + base + ' · shift ' + shift) + T(150, 112, '→ 이웃 4개를 보간', 'ac');
      s += G(g, only(k));
    });
    s += T(150, 44, '방향을 거슬러 가면', 'mu') + T(150, 62, '참조 줄에 닿는다', 'mu');
    return { title: '방향 예측', steps: 4, ms: 1500, rest: 2,
      cap: '4×4 루마, D67_PRED(pAngle 67°, 한 줄에 ' + dx + '/64 샘플씩 옆으로) 예. 닿는 자리의 정수부가 base, 1/32 단위 분수부가 shift이고 루마는 Dr_Interp_Filter[ shift ] 4탭을 건다. 크로마는 이웃 2개의 선형 보간이고, 180° 초과 각은 같은 일을 왼쪽 열로 한다.',
      svg: SVG(s) };
  })();

  /* ---------- DC (7.13.2.10) ---------- */
  M.dc = (function () {
    var u = 13, ax = 28, bx = 132, oy = 44, s = '', i;
    s += T(15, 22, '정사각', 'mu') + T(119, 22, '가로로 긴 블록', 'mu');
    for (i = 0; i < 4; i++) { s += R(ax + i * u, oy - u, u, u, 'a') + R(ax - u, oy + i * u, u, u, 'a'); }
    for (i = 0; i < 8; i++) { s += R(bx + i * u, oy - u, u, u, 'a'); }
    for (i = 0; i < 4; i++) { s += R(bx - u, oy + i * u, u, u, 'a'); }
    s += GRID(ax, oy, 4, 4, u, 'c') + GRID(bx, oy, 8, 4, u, 'c');
    s += R(ax, oy, 4 * u, 4 * u, 'a', 1) + R(bx, oy, 8 * u, 4 * u, 'a', 1);
    s += T(15, 118, '위 4 + 왼쪽 4') + T(119, 118, '위 8 + 왼쪽 4');
    s += T(15, 142, '위 w개 + 왼쪽 h개의 평균 하나로 채운다');
    return { title: 'DC', steps: 2, ms: 1600,
      cap: '4×4와 8×4 예. 직사각 블록도 위 w개와 왼쪽 h개를 모두 더해 w + h로 나눈다(표를 쓰는 근사 나눗셈 뒤 Clip1). 한쪽만 쓸 수 있으면 그쪽만 평균한다. `enable_ibp`면 4×4가 아닌 블록은 이어서 IBP DC가 가장자리를 참조 샘플과 섞는다(IBP DC 그림).',
      svg: SVG(s) };
  })();

  /* ---------- SMOOTH (7.13.2.13) ---------- */
  // 4×4: scale = Round2( 2 + 2 − 4, 2 ) = 0, sLeft = BLEND_WEIGHT_MAX >> Min( 6, ( j << 1 ) >> scale )
  M.smooth = (function () {
    var u = 16, ox = 36, oy = 34, N = 4, s = '', i, picks = [[0, 0], [1, 2], [3, 3]], scale = round2(2 + 2 - 4, 2); // [ 행 i, 열 j ]
    function pull(k) { return 32 >> Math.min(6, (k << 1) >> scale); }
    for (i = -1; i <= N; i++) { s += R(ox + i * u, oy - u, u, u, 'r'); }  // AboveRow[ −1..w ] — tr = AboveRow[ w ]
    for (i = 0; i <= N; i++) { s += R(ox - u, oy + i * u, u, u, 'r'); }   // LeftCol[ 0..h ] — bl = LeftCol[ h ]
    s += GRID(ox, oy, N, N, u, 'c');
    picks.forEach(function (p, k) {
      var pi = p[0], pj = p[1], g = '', my = oy + (pi + 0.5) * u, mx = ox + (pj + 0.5) * u;
      // predH: left × ( w − 1 − j ), tr × ( j + 1 ) — predV: top × ( h − 1 − i ), bl × ( i + 1 )
      g += R(ox - u, oy + pi * u, u, u, 'a') + R(ox + N * u, oy - u, u, u, 'a') + R(ox + N * u, oy + pi * u, u, u, 'x');
      g += R(ox + pj * u, oy - u, u, u, 'w') + R(ox - u, oy + N * u, u, u, 'w') + R(ox + pj * u, oy + N * u, u, u, 'x');
      g += LN(ox, my, ox + N * u, my, 'la') + LN(mx, oy, mx, oy + N * u, 'lw');
      g += R(ox + pj * u, oy + pi * u, u, u, 'A');
      g += T(ox - u / 2, my + 4.5, N - 1 - pj, 'm') + T(ox + (N + 0.5) * u, my + 4.5, pj + 1, 'm');
      g += T(mx, oy - u / 2 + 4.5, N - 1 - pi, 'm') + T(mx, oy + (N + 0.5) * u + 4.5, pi + 1, 'm');
      g += T(138, 28, '가로 ' + (N - 1 - pj) + ' : ' + (pj + 1), 'ac') + T(138, 46, '세로 ' + (N - 1 - pi) + ' : ' + (pi + 1), 'wa');
      g += T(138, 90, '왼쪽 값 쪽 ' + pull(pj) + '/64') + T(138, 108, '위 값 쪽 ' + pull(pi) + '/64');
      s += G(g, only(k));
    });
    s += T(138, 70, '가장자리로 더 당김', 'mu') + T(138, 132, '끝으로 두 값의 평균', 'mu');
    return { title: 'SMOOTH', steps: 3, ms: 1700, rest: 1,
      cap: '4×4, SMOOTH_PRED 예. 숫자는 그 샘플의 가로·세로 선형 보간에서 네 참조에 붙는 가중치다(점선 칸 자리에는 오른쪽 위·왼쪽 아래 샘플 값을 쓴다). 그 뒤 가장자리에 가까울수록 왼쪽·위 참조 값 쪽으로 더 당긴다. SMOOTH_V는 세로, SMOOTH_H는 가로 값만 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- PAETH (7.13.2.2) ---------- */
  M.paeth = (function () {
    var u = 18, ox = 40, oy = 38, s = '', i, pi = 1, pj = 2, left = 40, top = 60, tl = 45;
    var base = top + left - tl, pL = Math.abs(base - left), pT = Math.abs(base - top), pTL = Math.abs(base - tl);
    var pick = (pL <= pT && pL <= pTL) ? ['왼쪽', left] : (pT <= pTL) ? ['위', top] : ['왼쪽 위', tl];
    for (i = -1; i <= 3; i++) { s += R(ox + i * u, oy - u, u, u, 'r'); }
    for (i = 0; i <= 3; i++) { s += R(ox - u, oy + i * u, u, u, 'r'); }
    s += GRID(ox, oy, 4, 4, u, 'c');
    s += R(ox - u, oy - u, u, u, 'a') + T(ox - u / 2, oy - u / 2 + 4.5, tl, 'm');
    s += R(ox + pj * u, oy - u, u, u, 'a') + T(ox + (pj + 0.5) * u, oy - u / 2 + 4.5, top, 'm');
    s += R(ox - u, oy + pi * u, u, u, 'a') + T(ox - u / 2, oy + (pi + 0.5) * u + 4.5, left, 'm');
    s += R(ox + pj * u, oy + pi * u, u, u, 'pk') + R(ox + pj * u, oy + pi * u, u, u, 'A', 3) + T(ox + (pj + 0.5) * u, oy + (pi + 0.5) * u + 4.5, pick[1], 'm in', 3);
    s += R(ox + pj * u, oy - u, u, u, 'pk', 3);
    s += T(138, 28, 'base = 위 + 왼쪽', 'mu') + T(138, 45, '− 왼쪽 위', 'mu');
    s += T(138, 66, '= ' + top + ' + ' + left + ' − ' + tl + ' = ' + base, 'b', 1);
    s += T(138, 88, '차이: 왼쪽 ' + pL + ' · 위 ' + pT, '', 2) + T(138, 106, '왼쪽 위 ' + pTL, '', 2);
    s += T(138, 132, '→ ' + pick[0] + ' 샘플 ' + pick[1], 'ac', 3);
    return { title: 'PAETH', steps: 4, ms: 1400,
      cap: '4×4 블록의 샘플 하나 예(값은 그림용). 왼쪽·위·왼쪽 위 세 샘플 가운데 base에 가장 가까운 값을 그대로 쓴다. 차이가 같으면 왼쪽, 위, 왼쪽 위 순으로 고른다.',
      svg: SVG(s) };
  })();

  /* ---------- IBP — 방향 예측 둘 섞기 (7.13.2.7, 7.13.2.9) ---------- */
  // 8×8 루마, D45_PRED + 0: pAngle 45, secondAngle 225. cShift = rShift = 8 >> 5 = 0이라 weights[ r ][ c ]를 그대로 쓴다.
  M.ibp = (function () {
    var u = 7, ox = 22, oy = 26, s = '', r, c, pr = 2, pc = 5, pAngle = 45, W = [];
    (function () {
      var dy = DRD[90 - Math.max(39, pAngle)], y, dist, d;
      for (r = 0; r < 16; r++) {
        W.push([]);
        y = dy;
        for (c = 0; c < 16; c++) {
          dist = ((r + 1) << 6) + y;
          d = resolveDivisor(dist);
          W[r].push(round2(y * d.div, d.shift - DIV_LUT_BITS));
          y += dy;
        }
      }
    })();
    var cx = ox + (pc + 0.5) * u, cy = oy + (pr + 0.5) * u, sw = W[pr][pc], cells = '';
    s += R(ox - u, oy - u, 17 * u, u, 'r') + R(ox - u, oy, u, 16 * u, 'r');     // 위 줄·왼쪽 열 w + h개씩(칸은 줄였다)
    s += R(ox, oy, 8 * u, 8 * u, 'c');
    for (r = 0; r < 8; r++) { for (c = 0; c < 8; c++) { cells += SH(ox + c * u, oy + r * u, u, u, W[r][c] / 128 * 0.9); } }
    s += G(cells, 2);
    // 45°: base = ( i + 1 ) + j → AboveRow, 225°: base = ( j + 1 ) + i → LeftCol (Dr_Intra_Derivative[ 45 ] = 64)
    var b0 = (((pr + 1) * DRD[45]) >> 6) + pc, b1 = (((pc + 1) * DRD[45]) >> 6) + pr;
    s += R(ox + b0 * u, oy - u, u, u, 'a') + AR(ox + (b0 + 0.5) * u, oy - u / 2, cx, cy, 'a');
    s += G(R(ox - u, oy + b1 * u, u, u, 'w') + AR(ox - u / 2, oy + (b1 + 0.5) * u, cx, cy, 'w'), 1);
    s += R(ox + pc * u, oy + pr * u, u, u, 'pk');
    s += T(146, 50, '첫 예측 45°', 'ac') + T(146, 68, '오른쪽 위 참조');
    s += T(146, 92, '둘째 예측 225°', 'wa', 1) + T(146, 110, '왼쪽 아래 참조', '', 1);
    s += T(146, 130, '이 샘플 ' + sw + ' : ' + (128 - sw), 'b', 2);
    s += T(40, 150, '가까운 참조 쪽 예측의 몫이 크다', '', 2);
    return { title: 'IBP — 반대 방향 예측 섞기', steps: 3, ms: 1700,
      cap: '8×8 루마, D45_PRED(45°) 예. 반대 방향(± 180°)으로 한 번 더 예측해 위치별 가중치로 섞는다. 칸이 짙을수록 첫 예측의 몫이 크다(합 128). 각이 90° 미만이거나 180° 초과, `AngleDeltaY` 짝수, `mrl_index` 0, 4×4가 아닌 루마 블록에서만 한다.',
      svg: SVG(s) };
  })();

  /* ---------- IBP DC (7.13.2.12) ---------- */
  // 8×8: 위 h >> 2 = 2행은 s = Ibp_Weights[ log2H − 2 ][ r ], 왼쪽 w >> 2 = 2열은 Ibp_Weights[ log2W − 2 ][ c ]. w >= h라 왼쪽 열은 r = 2부터.
  M.ibpdc = (function () {
    var IBPW = [86, 107], u = 11, ox = 38, oy = 34, s = '', r, c, top = '', lft = '';   // Ibp_Weights[ 1 ]의 앞 둘
    s += R(ox, oy - 7, 8 * u, 6, 'r') + R(ox - 7, oy, 6, 8 * u, 'r');
    s += R(ox, oy - 7, 8 * u, 6, 'a', only(1)) + R(ox - 7, oy, 6, 8 * u, 'w', only(2));
    s += GRID(ox, oy, 8, 8, u, 'c');
    for (r = 0; r < 2; r++) {
      for (c = 0; c < 8; c++) { top += SH(ox + c * u, oy + r * u, u, u, (128 - IBPW[r]) / 64); }
      top += T(ox + 8 * u + 14, oy + r * u + 10, 128 - IBPW[r], 'm mu');
    }
    for (c = 0; c < 2; c++) {
      for (r = 2; r < 8; r++) { lft += SH(ox + c * u, oy + r * u, u, u, (128 - IBPW[c]) / 64); }
    }
    lft += T(ox + u, oy + 8 * u + 14, (128 - IBPW[0]) + ' · ' + (128 - IBPW[1]), 'm mu');
    s += G(top, 1) + G(lft, 2);
    s += T(162, 40, 'DC 예측(한 값)', '', only(0));
    s += T(162, 40, '위 2행(h/4)은', '', 1) + T(162, 58, '위 줄 샘플과 섞고', '', 1);
    s += T(162, 82, '왼쪽 2열(w/4)은', '', 2) + T(162, 100, '왼쪽 열 샘플과', '', 2) + T(162, 118, '섞는다', '', 2);
    return { title: 'IBP DC', steps: 3, ms: 1700,
      cap: '8×8 DC_PRED 예. 숫자는 그 행·열에서 가장자리 참조 샘플의 몫(128 중)이고 나머지가 DC 값의 몫이다. 섞는 줄 수는 변의 1/4이고 몫은 안쪽으로 갈수록 줄어든다. DIP 블록, 4×4, CFL에 쓰는 크로마 DC에는 하지 않는다.',
      svg: SVG(s) };
  })();

  /* ---------- 크로마 모드 목록 (5.20.5.6 get_intra_uv_mode_set) ---------- */
  M.uvlist = (function () {
    var DEF = ['DC', 'SM', 'SMV', 'SMH', 'PAE', 'V', 'H', 'D45', 'D135', 'D67', 'D113', 'D157', 'D203']; // Default_Mode_List_Uv
    var y = 'D67', re = [y].concat(DEF.filter(function (m) { return m !== y; })), s = '';
    function slot(i) { return i < 7 ? [8 + i * 38, 40] : [8 + (i - 7) * 38, 86]; }
    DEF.forEach(function (m, i) {
      var p = slot(i);
      s += T(p[0] + 18, p[1] - 4, i, 'm mu') + R(p[0], p[1], 36, 22, 'c');
      s += T(p[0] + 18, p[1] + 16, m, 'm', only(0));
      s += (i === 0 ? R(p[0], p[1], 36, 22, 'a', 1) : '') + T(p[0] + 18, p[1] + 16, re[i], i === 0 ? 'm ac' : 'm', 1);
    });
    s += T(8, 16, 'YMode가 비방향: 기본 순서', '', only(0)) + T(8, 16, 'YMode가 D67: 그 모드가 0번', '', 1);
    s += T(8, 129, '0~6은 uv_mode 하나로,', '') + T(8, 147, '7~12는 uv_mode_idx를 더 읽는다', '');
    return { title: '크로마 모드 목록', steps: 2, ms: 2200,
      cap: 'SM·SMV·SMH는 SMOOTH·SMOOTH_V·SMOOTH_H, PAE는 PAETH다. YMode가 방향 모드면 그 모드가 0번이 되고 나머지는 기본 순서에서 그것만 빠진다. UVMode가 YMode와 같으면 `AngleDeltaUV`도 `AngleDeltaY`를 따른다. CFL 계열은 이 목록보다 먼저 `is_cfl`로 고른다.',
      svg: SVG(s) };
  })();

  /* ---------- CFL (7.13.5) ---------- */
  // 4:2:0, 크로마 4×4. cfl_ds_filter_index 0: Cfl_Filters_420[ 0 ]은 ( dy, dx ) = ( 0..1, 0..1 )에만 2 — 2×2 합의 2배(소수 3비트)
  M.cfl = (function () {
    var lx = 12, oy = 46, ax = 74, dx = 142, px = 210, s = '', i, j, ac = '', pr = '', alpha = 0.6;
    var L = [[20, 30, 60, 70], [20, 40, 60, 80], [30, 40, 70, 80], [30, 50, 70, 90]], avg = 52;  // 줄인 루마와 이웃 평균(그림용 값)
    s += T(lx + 24, 28, '루마', 'm mu') + T(ax + 24, 28, 'α × 변화분', 'm mu') + T(dx + 24, 28, 'DC', 'm mu') + T(px + 24, 28, '크로마', 'm mu');
    s += R(lx, oy - 7, 48, 5, 'r') + R(lx - 7, oy, 5, 48, 'r') + R(lx, oy - 7, 48, 5, 'w', only(1)) + R(lx - 7, oy, 5, 48, 'w', only(1));
    s += GRID(lx, oy, 8, 8, 6, 'c') + R(lx + 12, oy + 12, 12, 12, 'a', only(0));
    s += AR(62, 70, 72, 70, '');
    s += GRID(ax, oy, 4, 4, 12, 'c') + GRID(dx, oy, 4, 4, 12, 'c') + GRID(px, oy, 4, 4, 12, 'c');
    s += R(ax + 12, oy + 12, 12, 12, 'a', only(0));
    for (i = 0; i < 4; i++) {
      for (j = 0; j < 4; j++) {
        ac += SH(ax + j * 12, oy + i * 12, 12, 12, 0.45 + (L[i][j] - avg) / 100);
        pr += SH(px + j * 12, oy + i * 12, 12, 12, 0.4 + alpha * (L[i][j] - avg) / 100);
      }
    }
    s += G(ac, 1) + SH(dx, oy, 48, 48, 0.4) + G(pr, 2);
    s += T(132, 75, '+', 'm') + T(200, 75, '=', 'm');
    s += LINES(['① 같은 자리 루마 2×2를 평균해 줄인다', '② 이웃 루마 평균을 빼 변화분만 남긴다', '③ α를 곱해 DC 예측에 더한다'], 122);
    s += T(10, 146, '크로마 = DC + α × ( 루마 − 평균 )', 'mu');
    return { title: 'CFL', steps: 3, ms: 1800,
      cap: '4:2:0, 크로마 4×4 예(①은 `cfl_ds_filter_index` 0일 때). 평균은 블록 위·왼쪽 이웃 자리의 줄인 루마로 구한다. α는 구문으로 받거나(CFL_EXPLICIT) 이웃 루마·크로마 표본에서 유도한다(CFL_DERIVED_ALPHA). 칸의 농도는 그림용 값이다.',
      svg: SVG(s) };
  })();

  /* ---------- MHCCP (7.13.2.1, 7.13.6, 7.13.7) ---------- */
  // 크로마 8×8, 위·왼쪽 가용(CflAbove = CflLeft = 2), 오른쪽 위·왼쪽 아래 없음: CflRef는 크로마 10×10 자리.
  // 통계는 i = 1..8, j = 1..8 가운데 i < CflAbove 또는 j < CflLeft인 자리 — 블록에 붙은 줄의 15곳(모서리 포함, 끝 자리 제외)
  M.mhccp = (function () {
    var u = 8, gx = 10, gy = 28, n = 10, s = '', i, j, use;
    for (i = 0; i < n; i++) {
      for (j = 0; j < n; j++) {
        if (i >= 2 && j >= 2) { continue; }
        use = i >= 1 && i <= n - 2 && j >= 1 && j <= n - 2;
        s += R(gx + j * u, gy + i * u, u, u, use ? 'a' : 'r');
      }
    }
    s += R(gx + 2 * u, gy + 2 * u, 8 * u, 8 * u, 'c') + R(gx + 2 * u, gy + 2 * u, 8 * u, 8 * u, 'a', 2) + T(gx + 6 * u, gy + 6 * u + 5, '8×8', 'm mu');
    s += T(110, 44, '크로마 = 세 항의 합') + T(110, 64, 'p0 × 루마') + T(110, 84, 'p1 × 루마²') + T(110, 104, 'p2 × 중간값');
    s += R(106, 50, 22, 60, 'box', only(1), ' rx="4"');
    s += LINES(['칠한 이웃 15곳의 루마·크로마에서', '크로마를 가장 잘 맞히는 p0·p1·p2를 풀고', '블록 안 샘플마다 식에 넣는다'], 136);
    return { title: 'MHCCP', steps: 3, ms: 1900,
      cap: '크로마 8×8, 오른쪽 위·왼쪽 아래 이웃이 없는 예. 칠한 15곳은 블록에 붙은 위 줄·왼쪽 열에서 모서리를 넣고 마지막 열의 위·마지막 행의 왼쪽 자리를 뺀 것이다. 여기서 (줄인 루마, 루마², 중간값)과 복원 크로마를 모아 최소제곱으로 계수 셋을 구한다. `cfl_mh_dir` 1·2면 첫 항에 한 행 위·한 열 왼쪽의 루마를 쓰며, 칠하지 않은 자리 가운데 일부는 이때만 읽힌다. 루마² 항은 2^BitDepth로 나눈 값이다.',
      svg: SVG(s) };
  })();

  (window.MINI_DEFS = window.MINI_DEFS || {}).intra = M;
})();
