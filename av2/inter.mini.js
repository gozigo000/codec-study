/* AV2 인터 단계의 작은 그림 — 툴 이름 밑에 붙는 개념도. 인터 카드와 전체 지도가 mini.js로 읽는다.
   window.MINI_DEFS.inter[키] = { title, cap, svg, steps, ms, rest }
     title  그림 이름,  cap  한 줄 캡션(무엇을 단순화했는지 — `…`는 code로 바뀐다)
     svg    viewBox 폭 280의 인라인 SVG 문자열. data-at="a"는 a번 장면부터, data-at="a-b"는 a~b번 장면에만 보인다.
     steps  장면 수,  ms  장면 하나의 시간,  rest  움직임을 줄였을 때 서 있을 대표 장면(없으면 마지막)
   그림이 말하는 순서·위치·수(스캔 순서, 목록 길이, 가중치, 표 값, 탐색 범위)는 규격 식·표를 그대로 따른다(AV2 v1.0.0):
   MV stack 7.12.2·7.12.2.6·7.12.2.12·7.12.2.19, ref MV bank 5.20.4.1(update_ref_mv_bank)·7.12.2.21, DRL 5.20.7.8,
   MVD 5.20.7.20·5.20.7.21, 블록 정밀도 5.20.7.6, JOINT_NEWMV 5.20.7.13·7.9.4, refine MV 5.20.7.17·7.13.3.3·7.13.3.6,
   optical flow 7.13.3.8·7.13.3.9·7.13.3.12, TIP 7.13.3.1·7.13.3.2·7.22(get_tip_cand), 보간 7.13.3.18, 참조 스케일링 7.13.3.17,
   warp 7.13.3.19·7.13.3.21·7.13.3.23(get_warp_translation), 복합 가중·암묵 마스크 5.20.7.6·7.13.3.14, wedge 7.13.3.27·7.13.3.30,
   inter-intra 7.13.3.29, BAWP 7.13.3.25, 움직임 필드 투영 7.9.1·7.9.3·7.9.7, 시간 표본 7.12.2.7, 움직임 저장 7.22.
   MV 값은 규격처럼 루마 1/8 샘플 단위 정수이고 ( 행, 열 ) 순서다. 그림에서는 화면 좌표처럼 오른쪽·아래가 +다. */
(function () {
  'use strict';

  /* ---------- 그리기 도우미 ---------- */

  function n1(v) { return Math.round(v * 10) / 10; }
  function at(a) { return a == null ? '' : ' data-at="' + a + '"'; }
  function only(i) { return i + '-' + i; }
  function cls(c) { return c ? c.split(' ').map(function (k) { return 'mn-' + k; }).join(' ') : ''; }
  function num(v) { return v < 0 ? '−' + (-v) : String(v); }
  function sgn(v) { return v < 0 ? '−' + (-v) : '+' + v; }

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
  function POLY(pts, c, a) {
    return '<path d="M' + pts.map(function (p) { return n1(p[0]) + ' ' + n1(p[1]); }).join('L') + 'Z" class="' + cls(c) + '"' + at(a) + '/>';
  }
  // 화살표 — k는 색 갈래('' 회색, 'a' 강조, 'w' 둘째 갈래), dash면 점선, hs는 촉 길이(기본 7)
  function AR(x1, y1, x2, y2, k, a, dash, hs) {
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / len, uy = dy / len, h = Math.min(hs || 7, len);
    var bx = x2 - ux * h, by = y2 - uy * h, px = -uy * h / 2, py = ux * h / 2;
    return G(LN(x1, y1, bx, by, 'l' + (k || '') + (dash ? ' ld' : '')) +
      '<path d="M' + n1(x2) + ' ' + n1(y2) + 'L' + n1(bx + px) + ' ' + n1(by + py) + 'L' + n1(bx - px) + ' ' + n1(by - py) + 'Z" class="mn-h' + (k || '') + '"/>', a);
  }
  // 정사각 칸 w × h개 — 왼쪽 위가 (x0, y0), 칸 크기 u
  function GRID(x0, y0, w, h, u, c, a) {
    var s = '', x, y;
    for (y = 0; y < h; y++) { for (x = 0; x < w; x++) { s += R(x0 + x * u, y0 + y * u, u, u, c); } }
    return a == null ? s : G(s, a);
  }
  function SVG(inner) { return '<svg viewBox="0 0 280 156" aria-hidden="true" focusable="false">' + inner + '</svg>'; }
  // 장면마다 바뀌는 아래 한 줄
  function LINES(list, y) { return list.map(function (m, k) { return T(10, y || 148, m, '', only(k)); }).join(''); }

  /* ---------- 규격 식·표 ---------- */

  function clip3(lo, hi, v) { return v < lo ? lo : v > hi ? hi : v; }
  function round2(x, n) { return n === 0 ? x : Math.floor((x + Math.pow(2, n - 1)) / Math.pow(2, n)); }
  function round2s(x, n) { return x >= 0 ? round2(x, n) : -round2(-x, n); }                 // Round2Signed
  function floorLog2(x) { var s = 0; while (x >= 2) { x = Math.floor(x / 2); s++; } return s; }
  var MV_LOW = -(1 << 16), MV_UPP = 1 << 16, MAX_FRAME_DISTANCE = 31, PREC = 65536;          // PREC = 1 << WARPEDMODEL_PREC_BITS
  // 7.9.4 — Div_Mult[ 32 ]
  var DIV_MULT = [0, 16384, 8192, 5461, 4096, 3276, 2730, 2340, 2048, 1820, 1638, 1489, 1365, 1260, 1170, 1092, 1024, 963, 910, 862, 819, 780,
    744, 712, 682, 655, 630, 606, 585, 564, 546, 528];
  // 7.9.4 — get_mv_projection 한 성분: mv × numerator / denominator
  function mvProj(v, numerator, denominator) {
    var cd = Math.min(MAX_FRAME_DISTANCE, denominator), cn = clip3(-MAX_FRAME_DISTANCE, MAX_FRAME_DISTANCE, numerator);
    return clip3(MV_LOW + 1, MV_UPP - 1, round2s(v * cn * DIV_MULT[cd], 14));
  }

  var M = {};

  /* ---------- MV stack 구성 (7.12.2) ---------- */
  // 단일 예측, bw4 = bh4 = 8(32×32), isSbBorder 0. 이웃 상태는 그림용이다. 스캔 순서는 7.12.2의 단계 7~14.
  M.stack = (function () {
    var MAXS = 6, bx = 34, by = 46, bs = 48, q = 16, s = '';
    // [ deltaRow, deltaCol ] (4×4 단위) — 단계 7, 8, 9, 10, 11, 12, 14
    var bw4 = 8, bh4 = 8, pos = [[bh4 - 1, -1], [-1, bw4 - 1], [0, -1], [-1, 0], [bh4, -1], [-1, bw4], [-1, -1]];
    var state = ['a', 'b', '', 'b', null, 'c', ''];     // 같은 참조의 MV 이름 · '' 다른 참조 · null 아직 복호되지 않음
    var u4 = bs / bw4;
    function cell(p) {   // 4×4 한 칸을 q 크기로 키워 그린 자리
      var x = p[1] < 0 ? bx - q : p[1] >= bw4 ? bx + bs : bx + (p[1] === 0 ? 0 : bs - q);
      var y = p[0] < 0 ? by - q : p[0] >= bh4 ? by + bs : by + (p[0] === 0 ? 0 : bs - q);
      return [x, y];
    }
    // 7.12.2.6 가중치와 7.12.2.12 쌓기 — 같은 MV는 가중치만 더한다
    var list = [], wt = [], log = [];
    function push(mv, w) { var i = list.indexOf(mv); if (i >= 0) { wt[i] += w; } else if (list.length < MAXS) { list.push(mv); wt.push(w); } }
    pos.forEach(function (p, k) {
      var w = (p[0] === -1 && p[1] === -1) ? 0 : (p[1] < -1 ? 0 : 1);
      if (k === 6) { push('t', 1); }                    // 단계 13 — 시간 표본(참조까지 거리가 3 이상이라 가중치 1인 경우)
      if (state[k]) { push(state[k], w); }
      log.push({ list: list.slice(), wt: wt.slice() });
    });
    // 7.12.2.19 — 가중치가 가장 큰 하나를 맨 앞과 바꾼다
    var sorted = list.slice(), swt = wt.slice(), mi = 0, i, tmp;
    for (i = 1; i < sorted.length; i++) { if (swt[mi] < swt[i]) { mi = i; } }
    if (mi !== 0) { tmp = sorted[0]; sorted[0] = sorted[mi]; sorted[mi] = tmp; tmp = swt[0]; swt[0] = swt[mi]; swt[mi] = tmp; }
    var fin = sorted.concat(['k', 'd']).slice(0, MAXS);   // 단계 20 ref MV bank, 단계 21 유도 후보(단일 예측)
    s += R(bx, by, bs, bs, 'c') + T(bx + bs / 2, by + 20, '현재', 'm mu');
    s += R(bx + bs - 2 * u4, by + bs - 2 * u4, 2 * u4, 2 * u4, 'r') + R(bx + bs - 2 * u4, by + bs - 2 * u4, 2 * u4, 2 * u4, 'w', only(4)) + T(bx + bs - 2 * u4 - 4, by + bs - 2, 'T', 'e');
    pos.forEach(function (p, k) {
      var c = cell(p);
      s += R(c[0], c[1], q, q, state[k] === null ? 'x' : 'r') + T(c[0] + q / 2, c[1] + 12.5, k + 1, 'm' + (state[k] === null ? ' mu' : ''));
    });
    function hot(k, c, a) { var p = cell(pos[k]); return R(p[0], p[1], q, q, c, a) + T(p[0] + q / 2, p[1] + 12.5, k + 1, 'm b', a); }
    s += hot(0, 'a', only(1)) + hot(1, 'a', only(1)) + hot(2, 'w', only(2)) + hot(3, 'a', only(3)) + hot(5, 'a', only(4)) + hot(6, 'w', only(4));
    s += T(124, 22, 'RefStackMv — 번호 0~' + (MAXS - 1), 'mu');
    // 장면별 목록 상태: 1 = ①②, 2 = ③, 3 = ④, 4 = ⑥·T·⑦, 5 = 맨 앞으로, 6 = 채우기
    var shots = [null, log[1], log[2], log[3], log[6], { list: sorted, wt: swt }, { list: fin, wt: swt }];
    for (i = 0; i < MAXS; i++) { s += T(124 + i * 25 + 12, 40, i, 'm mu') + R(124 + i * 25, 46, 23, 26, 'x'); }
    shots.forEach(function (sh, k) {
      if (!sh) { return; }
      var g = '';
      sh.list.forEach(function (n, j) {
        g += R(124 + j * 25, 46, 23, 26, n === 't' || n === 'k' || n === 'd' ? 'w' : 'a') + T(124 + j * 25 + 11.5, 64, n, 'm b');
        if (sh.wt[j] != null && j < sorted.length) { g += T(124 + j * 25 + 11.5, 90, sh.wt[j], 'm' + (sh.wt[j] > 1 ? ' ac' : ' mu')); }
      });
      s += G(g, only(k));
    });
    s += T(124, 108, '↑ 가중치', 'mu', 1);
    s += R(124, 44, 48, 30, 'box', only(5), ' rx="4"');
    s += LINES(['이웃 일곱 곳을 번호 순으로 훑는다', '①·② 같은 참조의 MV a, b를 쌓는다', '③ 다른 참조 — 유도 후보 재료로만', '④의 MV = b → 칸 대신 가중치 +1',
      '⑥ c → 시간 표본 T → ⑦', '가중치가 가장 큰 b를 맨 앞으로', '남은 칸: ref MV bank k → 유도 후보 d'], 146);
    return { title: 'MV stack 채우기', steps: 7, ms: 1400,
      cap: 'MAX_REF_MV_STACK_SIZE 6, 단일 예측 32×32 블록이 superblock 위 경계에 있지 않은 예(이웃 상태와 MV 이름은 임의). ⑤는 아직 복호되지 않아 건너뛴다. 가중치는 ⑦이 0, 그 밖 이웃이 1이고 시간 표본은 참조 거리가 2 이하면 2다. 맨 앞으로 옮기기는 `DrlReorder` 조건이 맞을 때만 한다. 시간 표본을 먼저 보는 경우, 왼쪽 세 번째 열 훑기, warp 후보 모으기는 뺐고, ref MV bank와 유도 후보는 후보가 max_drl_bits_minus_1 + 2개가 될 때까지만 넣으므로 여섯 칸이 이렇게 차는 것은 그 값이 4일 때이고, 전역 MV는 그 뒤에도 칸이 남으면 들어간다.',
      svg: SVG(s) };
  })();

  /* ---------- ref MV bank 갱신 (5.20.4.1 update_ref_mv_bank) ---------- */
  M.bank = (function () {
    var SIZE = 4, tab = ['a', 'b', 'c', 'd'], cand = 'b', s = '', i, found = -1, out;
    for (i = 0; i < tab.length; i++) { if (tab[i] === cand) { found = i; break; } }
    out = tab.slice();
    if (found >= 0) { out.splice(found, 1); out.push(cand); }      // 뒤를 당기고 맨 뒤(tail)에 둔다
    else { if (out.length === SIZE) { out.shift(); } out.push(cand); }
    function sx(k) { return 40 + k * 52; }
    s += T(sx(0), 22, '0 — 오래된 것', 'mu') + T(sx(SIZE - 1) + 44, 22, '최근 — ' + (SIZE - 1), 'e mu');
    for (i = 0; i < SIZE; i++) { s += R(sx(i), 30, 44, 30, 'r'); }
    tab.forEach(function (n, k) { s += T(sx(k) + 22, 50, n, 'm b', '0-1'); });
    s += R(sx(found), 30, 44, 30, 'w', only(1));
    out.forEach(function (n, k) { if (k < SIZE - 1) { s += T(sx(k) + 22, 50, n, 'm b', 2); } });
    s += R(sx(SIZE - 1), 30, 44, 30, 'x', only(2), ' style="fill:var(--surface)"');
    s += R(sx(SIZE - 1), 30, 44, 30, 'a', 3) + T(sx(SIZE - 1) + 22, 50, out[SIZE - 1], 'm b', 3);
    s += AR(sx(SIZE - 1) - 6, 72, sx(found) + 48, 72, '', only(2));
    s += R(sx(1), 86, 44, 30, 'a') + T(sx(1) + 22, 106, cand, 'm b') + T(sx(1) + 52, 106, '방금 끝낸 블록의 MV');
    s += AR(sx(1) + 22, 84, sx(1) + 22, 64, 'w', only(1));
    s += AR(sx(1) + 46, 90, sx(SIZE - 1) + 14, 64, 'a', only(3));
    s += LINES(['은행이 4개로 찼을 때', '① 같은 항목이 있으면 그것을 빼고', '② 뒤를 한 칸씩 당긴 뒤', '③ 맨 뒤(가장 최근)에 넣는다'], 142);
    return { title: 'ref MV bank 갱신', steps: 4, ms: 1400,
      cap: '은행 9개(단일 참조 0~5가 하나씩, 복합 ( 0, 0 )·( 0, 1 )이 하나씩, 그 밖은 함께 쓰는 하나) 중 하나(REF_MV_BANK_SIZE 4)에 b와 같은 항목이 들어오는 예. 원형 버퍼를 오래된 순으로 펴서 그렸다. 같은 것이 없고 은행이 찼으면 가장 오래된 것을 덮어쓰고, 4개 미만이면 뒤에 붙인다. 후보 목록에는 가장 최근 것부터 꺼내 넣는다.',
      svg: SVG(s) };
  })();

  /* ---------- DRL 인덱스 (5.20.7.8 read_drl_idx) ---------- */
  M.drl = (function () {
    var m = 3, bits = [1, 1, 0], s = '', idx, k, g;
    for (idx = 0; idx < m; idx++) { if (bits[idx] === 0) { break; } }   // 처음 0이 나온 번호, 끝까지 1이면 m
    function sx(i) { return 22 + i * 62; }
    s += T(22, 22, 'RefStackMv 후보', 'mu');
    for (k = 0; k <= m; k++) { s += R(sx(k), 32, 50, 30, 'r') + T(sx(k) + 25, 52, k, 'm b'); }
    for (k = 0; k <= idx; k++) {
      g = R(sx(k), 32, 50, 30, bits[k] ? 'w' : 'a') + T(sx(k) + 25, 52, k, 'm b') + T(sx(k) + 25, 84, bits[k], 'm b' + (bits[k] ? ' wa' : ' ac'));
      s += G(g, k + 1 + '-' + (k < idx ? k + 1 : 3));
      if (k < idx) { s += T(sx(k) + 25, 84, bits[k], 'm mu', k + 2) + AR(sx(k) + 40, 80, sx(k + 1) + 12, 80, '', k + 1, false, 5); }
    }
    s += T(22, 108, '아래 수 = 읽은 drl_mode', 'mu', 1);
    s += LINES(['후보 0번부터 차례로 묻는다', 'drl_mode = 1 → 다음 후보로', 'drl_mode = 1 → 다음 후보로', 'drl_mode = 0 → RefMvIdx = ' + idx], 142);
    return { title: 'DRL 인덱스', steps: 4, ms: 1400,
      cap: '`drl_mode`를 많아야 m = max_drl_bits_minus_1 + 1번 읽는다(m = 3인 예, 읽은 값은 임의). 처음 0이 나온 번호가 RefMvIdx이고, 세 번 모두 1이면 더 읽지 않고 RefMvIdx = 3이다.',
      svg: SVG(s) };
  })();

  /* ---------- MVD shell 부호화 (5.20.7.20 read_mv) ---------- */
  // 보내려는 크기: |행| 4, |열| 1 (MvPrecision 단위)
  M.shell = (function () {
    var absRow = 4, absCol = 1, s = '', ox = 30, oy = 122, st = 14, N = 6, x, y;
    var shellIndex = absRow + absCol;
    var shellClass = shellIndex < 2 ? shellIndex : floorLog2(shellIndex);       // shellClassBaseIndex = shellClass ? 1 << shellClass : 0
    var base = shellClass === 0 ? 0 : (1 << shellClass), offset = shellIndex - base;
    var maximumPairIndex = shellIndex >> 1, col = Math.min(absRow, absCol), colMvIndex = absCol === col ? 0 : 1;
    function px(c) { return ox + c * st; }
    function py(r) { return oy - r * st; }
    s += LN(ox, oy, px(N) + 8, oy, 'ax') + LN(ox, oy, ox, py(N) - 8, 'ax');
    s += T(px(N) + 12, oy + 4, '|열|', 'mu') + T(ox - 12, py(N) - 12, '|행|', 'mu') + T(ox - 6, oy + 14, '0', 'e mu') + T(px(5), oy + 15, '5', 'm mu') + T(ox - 6, py(5) + 4.5, '5', 'e mu');
    for (y = 0; y <= N; y++) { for (x = 0; x <= N; x++) { s += DOT(px(x), py(y), 2, 'dotw'); } }
    s += LN(px(shellIndex), py(0), px(0), py(shellIndex), 'la', 1);
    for (x = 0; x <= shellIndex; x++) { s += DOT(px(x), py(shellIndex - x), 3.5, 'dot', only(1)); }
    s += G(DOT(px(col), py(shellIndex - col), 4.5, 'dot') + DOT(px(shellIndex - col), py(col), 4.5, 'dot'), only(2));
    s += G(DOT(px(absCol), py(absRow), 5, 'dot') + LN(px(absCol), py(absRow), px(absCol), oy, 'la ld') + LN(px(absCol), py(absRow), ox, py(absRow), 'la ld'), 3);
    var tx = 138;
    s += T(tx, 40, 'MVD 크기 두 개', '', only(0)) + T(tx, 60, '( |행|, |열| )', 'mu', only(0));
    s += T(tx, 40, '① 두 크기의 합', '', only(1)) + T(tx, 60, 'shellIndex = ' + shellIndex, 'ac', only(1)) + T(tx, 82, '클래스 ' + shellClass + ': ' + base + ' + ' + offset, 'mu', only(1));
    s += T(tx, 40, '② 작은 쪽 크기', '', only(2)) + T(tx, 60, 'col = ' + col, 'ac', only(2)) + T(tx, 82, '(0..' + maximumPairIndex + ' 가운데)', 'mu', only(2));
    s += T(tx, 40, '③ col_mv_index = ' + colMvIndex, '', only(3)) + T(tx, 60, '|열| = ' + absCol + ', |행| = ' + absRow, 'ac', only(3));
    s += T(tx, 40, '④ 성분마다 부호,', '', only(4)) + T(tx, 60, '정밀도만큼 밀기', '', only(4)) + T(tx, 82, '<< ( 6 − MvPrecision )', 'mu', only(4));
    s += T(tx, 108, '대각선 = 합이 같은 점', 'mu', 1);
    return { title: 'MVD shell', steps: 5, ms: 1600,
      cap: '크기 ( |행| 4, |열| 1 )을 보내는 예(값은 임의). 합이 같은 점들이 한 대각선(shell)이고, 작은 쪽 크기 col은 0..shellIndex >> 1 범위라 절삭 단항(`col_mv_greater` 최대 2번, 넘으면 `col_remainder`)으로 보낸다. `col_mv_index`가 0이면 열, 1이면 행이 col이고, 두 크기가 같으면 읽지 않는다. 클래스와 offset의 이진화는 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- 블록 MV 정밀도 (5.20.7.6) ---------- */
  M.precision = (function () {
    var FRAME = 6, NAME = ['8', '4', '2', '1', '1/2', '1/4', '1/8'], rows = [{ prec: FRAME, how: '프레임 기본' }], pb, s = '', x0 = 60, pps = 50, span = 4;
    for (pb = 0; pb < 3; pb++) {
      var adjusted = Math.max(3, FRAME - 2) - pb;                              // Max( MV_PRECISION_ONE_PEL, FrameMvPrecision − 2 ) − pb_mv_precision
      rows.push({ prec: adjusted <= 2 ? adjusted - 1 : adjusted, how: 'pb_mv_precision ' + pb });
    }
    rows.forEach(function (r, k) {
      var y = 34 + k * 22, step = (1 << (6 - r.prec)) / 8, n = Math.round(span / step), i, g = '';
      s += T(46, y + 4.5, NAME[r.prec], 'e') + LN(x0, y, x0 + span * pps, y, 'ax');
      for (i = 0; i <= n; i++) { s += DOT(x0 + i * step * pps, y, 2.5, 'dotw'); g += DOT(x0 + i * step * pps, y, 3.5, 'dot'); }
      s += G(g + T(10, 148, r.how + ' → 한 눈금 ' + NAME[r.prec] + ' 샘플', ''), only(k));
    });
    s += T(x0, 126, '0', 'm mu') + T(x0 + span * pps + 8, 126, '4 샘플', 'e mu') + T(10, 20, 'MVD 단위', 'mu');
    return { title: '블록 MV 정밀도', steps: 4, ms: 1300, rest: 0,
      cap: '프레임 기본 정밀도가 1/8 샘플일 때 블록이 고를 수 있는 네 단위를 0~4 샘플 구간의 눈금으로 그렸다. 첫 줄은 `use_most_probable_precision` = 1, 나머지는 `pb_mv_precision` 0·1·2다. 프레임 기본이 1/4 또는 1/2이면 1·4·8 샘플이 된다. MVD를 ( 6 − MvPrecision )만큼 왼쪽으로 밀고, 1/2보다 거친 단위에서는 예측자도 그 단위로 낮춘다.',
      svg: SVG(s) };
  })();

  /* ---------- AMVD (5.20.7.20, 5.20.7.21) ---------- */
  M.amvd = (function () {
    var MVD = [2, 4, 6, 8, 16, 32, 64, 128];                 // Amvd_Index_To_Mvd
    var SIGN = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var cx = 70, cy = 80, st = 7, s = '', d, k, rowIdx = 2, colIdx = 4, rowSign = 1, colSign = 0;   // mv_sign 1이면 −
    var row = (rowSign ? -1 : 1) * MVD[rowIdx], col = (colSign ? -1 : 1) * MVD[colIdx];
    var ex = cx + (colSign ? -1 : 1) * (colIdx + 1) * st, ey = cy + (rowSign ? -1 : 1) * (rowIdx + 1) * st;
    s += LN(cx - 62, cy, cx + 62, cy, 'ax') + LN(cx, cy - 62, cx, cy + 62, 'ax');
    for (d = 0; d < 4; d++) { for (k = 0; k < 8; k++) { s += DOT(cx + SIGN[d][0] * (k + 1) * st, cy + SIGN[d][1] * (k + 1) * st, 2.5, 'dotw', 1); } }
    s += G(LN(ex, cy, ex, ey, 'la ld') + LN(cx, ey, ex, ey, 'la ld') + DOT(ex, cy, 4, 'dot') + DOT(cx, ey, 4, 'dot') +
      AR(cx, cy, ex, ey, 'a', null, false, 5) + DOT(ex, ey, 4, 'dot'), only(2));
    s += DOT(cx, cy, 4, 'dot');
    s += T(142, 30, '기준 MV', 'ac') + T(142, 48, '고른 예측자', 'mu');
    s += T(142, 74, '+ 성분마다 크기 8가지', '', 1);
    s += T(142, 100, '행 ' + num(row) + ', 열 ' + sgn(col), 'b', only(2)) + T(142, 118, '= 위 ' + (-row / 8) + ', 오른쪽 ' + (col / 8), '', only(2)) + T(142, 136, '(샘플)', 'mu', only(2));
    return { title: 'AMVD', steps: 3, ms: 1600,
      cap: '점은 `amvd_index` 번호 순으로 고르게 찍었다(실제 크기는 1/4·1/2·3/4·1·2·4·8·16 샘플). `mv_joint`가 0이 아닌 성분을 정하고 성분마다 크기와 부호를 따로 보내므로 축 위뿐 아니라 그 사이도 가리킬 수 있다. 셋째 장면은 행에 번호 2·부호 −, 열에 번호 4를 고른 예(값은 임의)다.',
      svg: SVG(s) };
  })();

  /* ---------- JOINT_NEWMV (5.20.7.13, 7.9.4) ---------- */
  M.joint = (function () {
    var oh = { far: 0, cur: 4, near: 6 }, mvd = [-16, 40], s = '', px = [20, 108, 196], w = 64, h = 50, y = 34, i, k = 0.6;
    var firstDist = Math.abs(oh.far - oh.cur), secondDist = Math.abs(oh.near - oh.cur);   // 먼 쪽이 first(baseList)
    var sameSide = (oh.far < oh.cur) === (oh.near < oh.cur);
    if (!sameSide) { secondDist = -secondDist; }
    var proj = [mvProj(mvd[0], secondDist, firstDist), mvProj(mvd[1], secondDist, firstDist)];
    var name = ['먼 참조', '현재', '가까운 참조'], sub = ['거리 ' + firstDist, '', '거리 ' + Math.abs(secondDist)];
    for (i = 0; i < 3; i++) {
      s += R(px[i], y, w, h, i === 1 ? 'c' : 'r') + T(px[i] + w / 2, y + h + 17, name[i], 'm' + (i === 1 ? ' b' : ''));
      if (sub[i]) { s += T(px[i] + w / 2, y + h + 34, sub[i], 'm mu', only(0)); }
    }
    s += AR(87, y + h / 2, 105, y + h / 2, '') + AR(175, y + h / 2, 193, y + h / 2, '') + T(10, 20, '표시 순서 →', 'mu');
    s += R(px[1] + 24, y + 17, 16, 16, 'A');
    s += G(DOT(px[0] + 20, y + 31, 3, 'dot') + AR(px[0] + 20, y + 31, px[0] + 20 + mvd[1] * k, y + 31 + mvd[0] * k, 'a', null, false, 6), 1);
    s += G(DOT(px[2] + 40, y + 21, 3, 'dotw') + AR(px[2] + 40, y + 21, px[2] + 40 + proj[1] * k, y + 21 + proj[0] * k, 'w', null, false, 6), 2);
    s += T(px[0] + w / 2, y + h + 34, '( ' + num(mvd[0]) + ', ' + num(mvd[1]) + ' )', 'm ac', 1) + T(px[2] + w / 2, y + h + 34, '( ' + num(proj[0]) + ', ' + num(proj[1]) + ' )', 'm wa', 2);
    s += LINES(['MVD는 먼 참조 것 하나만 읽는다', 'MVD는 먼 참조 것 하나만 읽는다', '가까운 쪽 = MVD × ( ' + num(secondDist) + ' / ' + firstDist + ' ) — 거리 비'], 148);
    return { title: 'JOINT_NEWMV', steps: 3, ms: 1700,
      cap: '두 참조가 현재의 반대쪽에 있고 거리(OrderHint 차)가 4와 2인 예. 수는 식 그대로 계산한 ( 행, 열 ) 값(1/8 샘플, 읽은 MVD는 임의)이고 점은 리스트마다 고른 예측자 자리다. 두 참조가 같은 쪽이면 부호가 뒤집히지 않는다. `jmvd_scale_mode`는 늘인 MVD의 한 성분을(AMVD면 두 성분을 함께) 다시 ×2 또는 /2 한다.',
      svg: SVG(s) };
  })();

  /* ---------- refine MV 탐색 (7.13.3.3, 7.13.3.6) ---------- */
  M.refinemv = (function () {
    // Refinemv_Neighbors[ 24 ] = { dy, dx }
    var NB = [[-2, -2], [-2, -1], [-2, 0], [-2, 1], [-2, 2], [-1, -2], [-1, -1], [-1, 0], [-1, 1], [-1, 2], [0, -2], [0, -1],
      [0, 1], [0, 2], [1, -2], [1, -1], [1, 0], [1, 1], [1, 2], [2, -2], [2, -1], [2, 0], [2, 1], [2, 2]];
    var s = '', u = 16, cL = [66, 76], cR = [206, 76], best = NB[8], tries = [NB[5], NB[18]];
    function grid(c) {
      var g = DOT(c[0], c[1], 2.5, 'dotw');
      NB.forEach(function (p) { g += DOT(c[0] + p[1] * u, c[1] + p[0] * u, 2.5, 'dotw'); });
      return g;
    }
    // offset_refinemv: 리스트 0에 ( +dy, +dx ), 리스트 1에 ( −dy, −dx ) — 각각 정수 샘플(× 8)
    function pair(p, a) {
      return G(DOT(cL[0] + p[1] * u, cL[1] + p[0] * u, 5, 'dot') + DOT(cR[0] - p[1] * u, cR[1] - p[0] * u, 5, 'dot') +
        LN(cL[0] + p[1] * u, cL[1] + p[0] * u, cR[0] - p[1] * u, cR[1] - p[0] * u, 'l ld'), a);
    }
    s += T(cL[0], 20, '참조 0', 'm mu') + T(cR[0], 20, '참조 1', 'm mu');
    s += R(cL[0] - 40, cL[1] - 40, 80, 80, 'x') + R(cR[0] - 40, cR[1] - 40, 80, 80, 'x') + grid(cL) + grid(cR);
    s += pair([0, 0], only(0)) + pair(tries[0], only(1)) + pair(tries[1], only(2)) + pair(best, only(3));
    s += LINES(['처음 MV 쌍 — 가운데 ( 0, 0 )', '한쪽을 +d, 다른 쪽을 −d로 옮겨 SAD', '정수 ±2 샘플, 둘레 ' + NB.length + '곳을 차례로', '가장 작은 쌍을 쓴다 — 분수 보정 없음'], 146);
    return { title: 'refine MV', steps: 4, ms: 1500,
      cap: '점 하나가 정수 샘플 한 칸이다. 두 참조가 현재의 반대쪽에 같은 거리로 있을 때 16×16 이하 단위마다 따로 찾는다. 가운데(오프셋 없음)는 `use_refinemv`를 읽지 않고 켜는 블록과 TIP에서만 비교 대상이고, 그때는 SAD를 1/8 줄여 우대하며 충분히 작으면 둘레를 찾지 않는다. SAD는 2샘플 넓힌 영역을 한 줄 건너 센다.',
      svg: SVG(s) };
  })();

  /* ---------- optical flow (7.13.3.8, 7.13.3.9, 7.13.3.12) ---------- */
  M.opfl = (function () {
    var s = '', u = 44, ox = 18, oy = 34, w = 16, h = 16;
    var lumaN = (h <= 8 && w <= 8) ? 4 : 8, n = w / lumaN, cxu = ox + u / 2, cyu = oy + u / 2, v = [13, -8];   // v: 그림용 보정량
    var dist = [1, -1];                                                                                  // 거리가 같고 반대쪽
    s += GRID(ox, oy, n, n, u, 'c');
    s += R(ox, oy, u, u, 'box', '1-2') + G(R(ox, oy, u, u, 'a'), only(3));
    s += G(AR(cxu, cyu, cxu + v[0] * dist[0], cyu + v[1] * dist[0], 'a', null, false, 5) + AR(cxu, cyu, cxu + v[0] * dist[1], cyu + v[1] * dist[1], 'w', null, false, 5) + DOT(cxu, cyu, 3, 'dot'), 2);
    var tx = 124;
    s += T(tx, 44, '블록을 ' + lumaN + '×' + lumaN + ' 칸으로', '', only(0)) + T(tx, 62, '(8×8 이하 블록은 4×4)', 'mu', only(0));
    s += T(tx, 44, '칸마다 두 예측의 차와', '', only(1)) + T(tx, 62, '기울기를 모아', '', only(1)) + T(tx, 84, '( vx, vy ) 하나', 'ac', only(1));
    s += T(tx, 44, '두 MV를 거리 비만큼', '', only(2)) + T(tx, 62, '옮긴다', '', only(2)) + T(tx, 84, 'v × ' + dist[0] + ',  v × ( ' + num(dist[1]) + ' )', 'ac', only(2)) + T(tx, 106, '각 성분 ±1 샘플까지', 'mu', only(2));
    s += T(tx, 44, '새 MV(1/16 단위)로', '', only(3)) + T(tx, 62, '그 칸을 다시 보상', 'ac', only(3));
    s += T(10, 148, '신호 없이 두 예측만으로 구한다', 'mu');
    return { title: 'optical flow', steps: 4, ms: 1800,
      cap: '16×16 복합 블록의 8×8 한 칸을 따라간 그림이다. 칸마다 2×2 연립식을 풀어 보정량 하나를 구하고, 그것에 두 참조까지 거리의 비(1 : 1 또는 2 : 1 — 두 참조가 현재의 반대쪽일 때만 쓰는 툴이라 부호는 서로 반대)를 곱해 두 MV에 더한 뒤 그 MV로 칸을 다시 움직임 보상한다. 샘플마다 보정값을 더하는 방식이 아니다. 화살표 길이는 그림용이다.',
      svg: SVG(s) };
  })();

  /* ---------- TIP 블록의 두 MV (7.13.3.1, 7.13.3.2, 7.22 get_tip_cand) ---------- */
  M.tip = (function () {
    var oh = { past: 0, cur: 2, future: 4 }, fieldMv = 64, s = '', y0 = 72, k = 0.75;
    var refOffset = Math.min(oh.future - oh.past, MAX_FRAME_DISTANCE);          // get_tip_offsets
    var pastOffset = oh.cur - oh.past, futureOffset = oh.cur - oh.future;
    var mv0 = mvProj(fieldMv, pastOffset, refOffset), mv1 = mvProj(fieldMv, futureOffset, refOffset);
    function X(p) { return 26 + p * 32; }
    [['past', '과거'], ['cur', '현재'], ['future', '미래']].forEach(function (e) {
      s += R(X(oh[e[0]]) - 5, 30, 10, 84, e[0] === 'cur' ? 'c' : 'r') + T(X(oh[e[0]]), 130, e[1], 'm' + (e[0] === 'cur' ? ' b' : ''));
    });
    s += LN(X(oh.future), y0 + mv1 * k, X(oh.past), y0 + mv0 * k, 'l ld') + DOT(X(oh.cur), y0, 3.5, 'dot');
    s += AR(X(oh.cur), y0, X(oh.past), y0 + mv0 * k, 'a', 1, false, 6) + AR(X(oh.cur), y0, X(oh.future), y0 + mv1 * k, 'w', 2, false, 6);
    var tx = 176;
    s += T(tx, 40, '필드 MV', 'mu') + T(274, 40, fieldMv, 'e') + T(tx, 58, '그 거리', 'mu') + T(274, 58, refOffset, 'e');
    s += G(T(tx, 84, '과거 쪽', 'ac') + T(274, 84, num(mv0), 'e ac'), 1);
    s += G(T(tx, 102, '미래 쪽', 'wa') + T(274, 102, num(mv1), 'e wa'), 2);
    s += LINES(['현재 자리를 지나는 필드 MV', '과거까지 거리 ' + pastOffset + ' / ' + refOffset + '배', '미래까지 거리 ' + num(futureOffset) + ' / ' + refOffset + '배', '두 예측을 섞는다 — w : 16 − w'], 150);
    return { title: 'TIP 블록의 두 MV', steps: 4, ms: 1700,
      cap: '가장 가까운 과거·미래 참조가 거리 2씩인 예. 수는 식 그대로 계산한 한 성분 값(1/8 샘플, 필드 MV는 임의)이고 블록 MV를 더하기 전이다. 8×8(또는 16×16) 단위마다 그 자리의 필드 MV로 구한다. w는 `tip_global_wtd_index`로 고르는 { 8, 12, 16, 18, 20, 4, 6, −4 } 중 과거 쪽 가중치이고, 16이면 과거 참조 하나만 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- 8탭 보간 (7.13.3.18, Subpel_Filters) ---------- */
  M.interp = (function () {
    // Subpel_Filters[ 종류 ][ 8 ] — 16위상 중 8(1/2 샘플)
    var F = [['EIGHTTAP', [0, 2, -14, 76, 76, -14, 2, 0]], ['EIGHTTAP_SMOOTH', [0, -2, 14, 52, 52, 14, -2, 0]],
      ['EIGHTTAP_SHARP', [-4, 12, -24, 80, 80, -24, 12, -4]], ['BILINEAR', [0, 0, 0, 64, 64, 0, 0, 0]]];
    var s = '', x0 = 22, pitch = 30, base = 76, k = 0.5, i, phase = 8;
    function sx(i) { return x0 + i * pitch; }
    s += LN(14, base, 266, base, 'ax');
    for (i = 0; i < 8; i++) { s += R(sx(i), 96, 20, 20, i === 3 ? 'r' : 'c'); }
    s += DOT(sx(3) + 10 + phase / 16 * pitch, 106, 4, 'dot');
    F.forEach(function (f, n) {
      var g = '', c = f[1];
      for (i = 0; i < 8; i++) {
        if (c[i] > 0) { g += R(sx(i) + 3, base - c[i] * k, 14, c[i] * k, 'a'); }
        if (c[i] < 0) { g += R(sx(i) + 3, base, 14, -c[i] * k, 'w'); }
        g += T(sx(i) + 10, 133, num(c[i]), 'm' + (c[i] < 0 ? ' wa' : ''));
      }
      g += T(14, 20, f[0], 'b');
      s += G(g, only(n));
    });
    s += T(14, 151, '위치 8 / 16 — 계수 합 128, 가로 뒤 세로', 'mu');
    return { title: '보간 필터 네 가지', steps: 4, ms: 1700, rest: 0,
      cap: '1/2 샘플 위치(16위상 중 8)의 계수를 필터 종류별로 그렸다. 점이 만들려는 위치이고 둘레 정수 샘플 8개(왼쪽 셋 + 기준 + 오른쪽 넷)에 막대만큼의 계수를 곱해 더한다. 폭(높이)이 4 이하면 그 방향은 4탭판을 쓴다(EIGHTTAP과 EIGHTTAP_SHARP는 같은 4탭판, EIGHTTAP_SMOOTH는 따로, BILINEAR는 그대로).',
      svg: SVG(s) };
  })();

  /* ---------- 참조 스케일링 (7.13.3.17) ---------- */
  M.scale = (function () {
    var cur = 1920, refs = [1920, 3840, 960], s = '', note = ['같은 크기', '참조가 2배', '참조가 1/2배'];
    var cw = 60, ch = 40, cx = 12, cy = 52, bx = 20, bw = 12;
    s += T(cx, 22, '현재 프레임', 'mu') + T(112, 22, '참조 프레임', 'mu');
    s += R(cx, cy, cw, ch, 'c') + R(cx + bx, cy + 14, bw, bw, 'A');
    refs.forEach(function (rw, k) {
      var xScale = Math.floor(((rw << 14) + Math.floor(cur / 2)) / cur), stepX = round2s(xScale, 14 - 10), r = xScale / 16384, g = '';
      var rx = 112, ry = cy + ch / 2 - ch * r / 2;
      g += R(rx, ry, cw * r, ch * r, 'r') + R(rx + bx * r, ry + 14 * r, bw * r, bw * r, 'a');
      g += LN(cx + bx + bw, cy + 14, rx + bx * r, ry + 14 * r, 'l ld') + LN(cx + bx + bw, cy + 14 + bw, rx + bx * r, ry + (14 + bw) * r, 'l ld');
      g += T(10, 130, note[k] + ' — xScale ' + xScale, 'b');
      g += T(10, 148, 'stepX ' + stepX + ' → 한 샘플마다 참조 ' + (stepX / 1024) + '샘플', 'mu');
      s += G(g, only(k));
    });
    return { title: '참조 스케일링', steps: 3, ms: 1900, rest: 1,
      cap: 'MV가 0일 때 현재 블록이 참조 프레임의 어디에 닿는지 그렸다. 위치를 xScale / 16384배로 옮기고 현재 한 샘플마다 참조에서 stepX / 1024 샘플씩 나아가며, 샘플마다 그 자리의 위상으로 같은 Subpel_Filters를 쓴다. 참조는 현재의 2배 이하·1/16 이상이어야 한다.',
      svg: SVG(s) };
  })();

  /* ---------- warp 예측 (7.13.3.19, 7.13.3.21, 7.13.3.23 get_warp_translation) ---------- */
  // 16×16 블록, 모델 params[ 2..5 ] = 1.25, 0.25, −0.25, 1.25 (× 2^16), BlockMvs = ( −16, 40 ).
  // setup_shear: alpha 16384, beta 16384, gamma −13120, delta 19648 (Div_Lut[ 32 ] = 410) → 두 조건 180224, 131072 < 3 << 16 이라 warpValid = 1.
  M.warp = (function () {
    var x = 32, y = 32, bw = 16, bh = 16, mv = [-16, 40], p = [0, 0, 1.25 * PREC, 0.25 * PREC, -0.25 * PREC, 1.25 * PREC];
    var midX = x + (bw >> 2) * 2 - 1, midY = y + (bh >> 2) * 2 - 1;
    p[0] = mv[1] * (PREC / 8) - (midX * (p[2] - PREC) + midY * p[3]);           // get_warp_translation
    p[1] = mv[0] * (PREC / 8) - (midX * p[4] + midY * (p[5] - PREC));
    var u = 4, ox = 14, oy = 56, s = '', i8, j8, arrows = '', quads = '';
    function proj(sx, sy) { return [(p[2] * sx + p[3] * sy + p[0]) / PREC, (p[4] * sx + p[5] * sy + p[1]) / PREC]; }   // 샘플 단위 ( x, y )
    function PX(q) { return [ox + (q[0] - x) * u, oy + (q[1] - y) * u]; }
    s += GRID(ox, oy, 2, 2, 8 * u, 'c');
    for (i8 = 0; i8 < 2; i8++) {
      for (j8 = 0; j8 < 2; j8++) {
        var srcX = x + j8 * 8 + 4, srcY = y + i8 * 8 + 4;
        var dstX = p[2] * srcX + p[3] * srcY + p[0], dstY = p[4] * srcX + p[5] * srcY + p[1];
        var sub = [round2s(dstY - srcY * PREC, 13), round2s(dstX - srcX * PREC, 13)];                                  // SubMvs — ( 행, 열 )
        var a = PX([srcX, srcY]);
        arrows += AR(a[0], a[1], a[0] + sub[1] / 8 * u, a[1] + sub[0] / 8 * u, 'a', null, false, 5) + DOT(a[0], a[1], 2.5, 'dot');
        var x0 = x + j8 * 8, y0 = y + i8 * 8;
        quads += POLY([PX(proj(x0, y0)), PX(proj(x0 + 8, y0)), PX(proj(x0 + 8, y0 + 8)), PX(proj(x0, y0 + 8))], 'lw ld');
      }
    }
    s += G(quads, only(2)) + G(arrows, 1);
    var tx = 136;
    s += T(tx, 36, '모델 하나', 'b', only(0)) + T(tx, 56, '(2×2 행렬 + 이동)', 'mu', only(0));
    s += T(tx, 36, '8×8마다 가운데를', '', only(1)) + T(tx, 56, '모델로 옮긴 MV', 'ac', only(1));
    s += T(tx, 36, '그 안 샘플은 필터', '', only(2)) + T(tx, 56, '위상을 하나씩 달리해', '', only(2)) + T(tx, 76, '모델의 모양을 따른다', 'wa', only(2));
    s += T(10, 148, '16×16 블록 = 8×8 넷', 'mu', '0-1') + T(10, 148, '점선 = 모델이 가리키는 참조 쪽 자리', 'mu', only(2));
    return { title: 'warp 예측', steps: 3, ms: 1900, rest: 1,
      cap: '16×16 블록, 모델 [ 1.25 0.25 ; −0.25 1.25 ], 블록 MV ( −16, 40 )인 예(값은 임의). 화살표는 8×8마다 ( +4, +4 ) 자리를 모델로 옮겨 얻는 MV(식 그대로)이고, 이동 항은 블록 가운데에서 블록 MV와 같아지도록 맞춘다. 8×8 안에서는 shear 네 값(alpha·beta·gamma·delta)으로 샘플마다 필터 위상을 달리한다. shear가 유효하지 않거나 변이 8보다 작거나 참조가 스케일돼 있으면 4×4마다 고정 위상으로 예측한다.',
      svg: SVG(s) };
  })();

  /* ---------- 복합 가중치 CWP (5.20.7.6, 7.13.3.14) ---------- */
  M.cwp = (function () {
    var W = [[8, 12, 4, 10, 6], [8, 12, 4, 20, -4]], s = '', base = 100, u = 4.4;   // Cwp_Weighting_Factor[ is_same_side ][ idx ]
    s += LN(20, base, 124, base, 'ax') + T(42, 120, 'P0', 'm mu') + T(102, 120, 'P1', 'm mu');
    W[0].forEach(function (w0, k) {
      var g = '';
      function bar(x, w, c) { return R(x, base - w * u, 36, w * u, c) + T(x + 18, base - w * u - 5, w, 'm b'); }
      g += bar(24, w0, 'a') + bar(84, 16 - w0, 'w');
      g += T(142, 40, 'idx ' + k, 'b') + T(142, 62, '반대쪽  ' + w0 + ' : ' + (16 - w0)) + T(142, 84, '같은 쪽  ' + num(W[1][k]) + ' : ' + num(16 - W[1][k]), W[1][k] !== w0 ? 'wa' : '');
      if (W[1][k] !== w0) { g += T(142, 106, '음수 = 외삽', 'mu'); }
      s += G(g, only(k));
    });
    s += T(10, 148, '( w × P0 + ( 16 − w ) × P1 ) / 16', 'mu');
    return { title: 'CWP 가중치', steps: 5, ms: 1300, rest: 1,
      cap: '`cwp_idx`를 0이 나올 때까지(많아야 4번) 읽어 얻는 번호 0~4의 가중치 쌍(합 16). 막대는 두 참조가 현재의 반대쪽일 때 값이고, 같은 쪽이면 번호 3·4가 20 : −4와 −4 : 20이 된다. NEAR_NEARMV와 `jmvd_scale_mode` 0인 JOINT_NEWMV에서만 읽는다. 반올림 항과 자릿수 줄이기는 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- 암묵 마스크 (7.13.3.14 get_mask) ---------- */
  M.impmask = (function () {
    var s = '', px = 14, py = 36, pw = 96, ph = 66, bx = 88, by = 52, bw = 40, bh = 34, out = bx + bw - (px + pw), cxb = 176, z = 2;
    s += R(px, py, pw, ph, 'c') + T(px, 26, '참조 0', 'mu') + T(cxb, 26, '현재 블록', 'mu');
    s += R(bx, by, bw - out, bh, 'a') + R(px + pw, by, out, bh, 'x');
    s += R(cxb, by, bw * z, bh, 'c');
    // get_mask: 참조 0만 그림 안 → 2, 참조 1만 → 0, 그 밖 → 1.  Round2( m × P0 + ( 2 − m ) × P1, 1 + … )
    var m = { both: 1, only1: 0 };
    s += G(R(cxb, by, (bw - out) * z, bh, 'a') + R(cxb + (bw - out) * z, by, out * z, bh, 'w') +
      T(cxb + (bw - out) * z / 2, by + bh + 17, m.both + ' : ' + (2 - m.both), 'm ac') + T(cxb + (bw - out / 2) * z + 2, by + bh + 17, m.only1 + ' : ' + (2 - m.only1), 'm wa') +
      AR(px + pw + out / 2, by - 5, cxb + (bw - out / 2) * z, by - 5, 'w', null, true, 5), 1);
    s += T(cxb + bw * z / 2, by + bh + 35, 'P0 : P1의 몫', 'm mu', 1);
    s += LINES(['참조 0 쪽 블록이 오른쪽 경계를 넘었다', '밖을 가리킨 샘플은 P1만 쓴다'], 148);
    s += T(px, py + ph + 16, '참조 1 쪽은 모두 안', 'mu');
    return { title: '암묵 마스크', steps: 2, ms: 2200,
      cap: '`enable_imp_msk_bld`이고 가중치가 같은(8 : 8) 평균 복합일 때 샘플마다 판정한다. 한쪽 참조 위치만 그림 안이면 그쪽 예측만 쓰고, 둘 다 안이거나 둘 다 밖이면 평균한다. 위치는 정수 샘플 자리로 본다. GLOBAL_GLOBALMV, 스케일된 참조, 복합 local warp에는 쓰지 않는다.',
      svg: SVG(s) };
  })();

  /* ---------- wedge 마스크 (7.13.3.27, 7.13.3.30) ---------- */
  // 8×8 루마, WedgeIndex 11 = Wedge_Codebook { WEDGE_45, 4, 4 }, wedge_sign 0. BLOCK_8X8은 WEDGE_BOUNDARY_SHARP.
  M.wedge = (function () {
    var COS = [4, 4, 4, 2, 2, 0, -2, -2, -4, -4, -4, -4, -4, -2, -2, 0, 2, 2, 4, 4];          // Wedge_Cos_Lut
    var SIN = [0, -1, -2, -2, -4, -4, -4, -2, -2, -1, 0, 1, 2, 2, 4, 4, 4, 2, 2, 1];          // Wedge_Sin_Lut
    var POS = [8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 12, 13, 13, 13, 14, 14, 14, 14, 14, 15, 15, 15, 15, 15, 15, 15, 15, 15, 16, 16, 16, 16];
    var NEG = [8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0];
    var SIZE = 128, w = 8, h = 8, cb = [3, 4, 4], sharp = 1, u = 17, ox = 6, oy = 12, s = '', i, j, shade = '', nums = '';
    var xoff = SIZE / 2 - ((cb[1] * w) >> 3), yoff = SIZE / 2 - ((cb[2] * h) >> 3);
    s += GRID(ox, oy, w, h, u, 'c');
    for (i = 0; i < h; i++) {
      for (j = 0; j < w; j++) {
        var n = yoff + i, mm = xoff + j, d = ((mm << 1) - SIZE + 1) * COS[cb[0]] + ((n << 1) - SIZE + 1) * SIN[cb[0]];
        if (sharp) { d = d * 2; }
        var cd = clip3(-31, 31, d), v = (cd >= 0 ? POS[cd] : NEG[-cd]) << 2;
        if (v > 0) { shade += R(ox + j * u, oy + i * u, u, u, 'sh', null, ' style="fill-opacity:' + n1(v / 64 * 0.85) + '"'); }
        nums += T(ox + j * u + u / 2, oy + i * u + 13, v, 'm' + (v >= 40 ? ' in' : ''));
      }
    }
    s += G(shade + nums, 1);
    s += LN(ox, oy, ox + w * u, oy + h * u, 'la', only(0));                                   // d = 0 — 이 예에서는 블록 대각선
    s += T(ox + 6 * u, oy + 2.4 * u, 'P0', 'm ac', only(0)) + T(ox + 2 * u, oy + 6.2 * u, 'P1', 'm wa', only(0));
    var tx = 150;
    s += T(tx, 40, '직선 하나로 나눠', '', only(0)) + T(tx, 60, '두 예측을 섞는다', '', only(0));
    s += T(tx, 40, '수 = P0의 몫 m', '', only(1)) + T(tx, 60, '0..64 (P1: 64 − m)', '', only(1));
    s += T(tx, 92, '경계 근처만 섞이고', 'mu') + T(tx, 110, '멀면 한쪽만 쓴다', 'mu');
    return { title: 'wedge 마스크', steps: 2, ms: 2200,
      cap: '8×8 루마, WedgeIndex 11(WEDGE_45, 블록 가운데를 지남), `wedge_sign` 0인 예. 수는 MasterMask 식으로 구한 값이고 ( P0 × m + P1 × ( 64 − m ) ) / 64로 섞는다(반올림 항과 자릿수 줄이기는 뺐다). P0·P1은 복합 블록의 두 참조 예측이다. 8×8·8×16·16×8·16×16은 이렇게 경계가 날카롭고 더 큰 블록은 넓게 섞인다. 크로마는 루마 마스크를 평균해 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- inter-intra 마스크 (7.13.3.29, 7.13.3.30) ---------- */
  M.interintra = (function () {
    var IIW = [60, 58, 56, 54, 52, 50, 48, 47, 45, 44, 42, 41, 39, 38, 37, 35, 34, 33, 32,
      31, 30, 29, 28, 27, 26, 25, 24, 23, 22, 22, 21, 20, 19, 19, 18, 18, 17, 16,
      16, 15, 15, 14, 14, 13, 13, 12, 12, 12, 11, 11, 10, 10, 10, 9, 9, 9, 8,
      8, 8, 8, 7, 7, 7, 7, 6, 6, 6, 6, 6, 5, 5, 5, 5, 5, 4, 4,
      4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2,
      2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1,
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];                                              // Ii_Weights_1d[ 128 ]
    var w = 8, h = 8, u = 17, ox = 6, oy = 12, s = '', sizeScale = Math.floor(128 / Math.max(h, w));
    var modes = [['II_DC_PRED', '어디서나 32', ''], ['II_V_PRED', '위에서 멀수록', '인트라 몫이 준다'], ['II_H_PRED', '왼쪽에서 멀수록', '인트라 몫이 준다'],
      ['II_SMOOTH_PRED', '위·왼쪽 중 가까운', '쪽 거리로 정한다']];
    s += GRID(ox, oy, w, h, u, 'c');
    modes.forEach(function (md, k) {
      var g = '', i, j, v;
      for (i = 0; i < h; i++) {
        for (j = 0; j < w; j++) {
          v = k === 1 ? IIW[i * sizeScale] : k === 2 ? IIW[j * sizeScale] : k === 3 ? IIW[Math.min(i, j) * sizeScale] : 32;
          g += R(ox + j * u, oy + i * u, u, u, 'sh', null, ' style="fill-opacity:' + n1(v / 64 * 0.85) + '"') + T(ox + j * u + u / 2, oy + i * u + 13, v, 'm' + (v >= 40 ? ' in' : ''));
        }
      }
      g += T(150, 40, md[0], 'b') + T(150, 62, md[1]) + (md[2] ? T(150, 80, md[2]) : '');
      s += G(g, only(k));
    });
    s += T(150, 112, '수 = 인트라 몫 m', 'mu') + T(150, 130, '( 인터는 64 − m )', 'mu');
    return { title: 'inter-intra 마스크', steps: 4, ms: 1700, rest: 3,
      cap: '8×8 블록에서 `interintra_mode` 네 가지의 마스크를 표 Ii_Weights_1d로 구했다(블록이 작을수록 표를 성기게 읽는다 — 8×8은 16칸씩). ( 인트라 × m + 인터 × ( 64 − m ) ) / 64로 섞는다. `wedge_interintra`면 이 마스크 대신 wedge 마스크를 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- BAWP (7.13.3.25) ---------- */
  M.bawp = (function () {
    var s = '', bs = 44, t = 6, cx = 30, cy = 52, rx = 176, ry = 62, w = 8, h = 8;
    var numUp = (w > 4 && h > 4) ? (w === 16 && h === 16 ? 16 : 8) : 4, numLeft = numUp;      // 위·왼쪽이 모두 있는 경우
    function tpl(x, y, c, a) { return R(x, y - t, bs, t, c, a) + R(x - t, y, t, bs, c, a); }
    s += T(cx - t, 24, '현재 프레임', 'mu') + T(rx - t, 24, '참조 프레임', 'mu');
    s += R(cx, cy, bs, bs, 'c') + R(rx, ry, bs, bs, 'r') + tpl(cx, cy, 'r') + tpl(rx, ry, 'r');
    s += tpl(cx, cy, 'a', '0-2') + tpl(rx, ry, 'w', '1-2');
    s += AR(cx + bs + 4, cy + bs / 2, rx - t - 4, ry + bs / 2, '', 1, true, 6) + T((cx + bs + rx - t) / 2, cy + bs / 2 - 6, '정수 MV', 'm mu', 1);
    s += G(R(cx, cy, bs, bs, 'a'), only(3)) + T(cx + bs / 2, cy + bs / 2 + 4.5, 'P', 'm b', only(3));
    s += LINES(['블록 위 줄 · 왼쪽 열의 복원 샘플', '정수 MV로 옮긴 참조 쪽 같은 자리', '두 묶음을 견줘 alpha · beta를 구한다', '예측 = ( P × alpha + beta ) >> 8'], 132);
    s += T(10, 150, '8×8 블록: 위 ' + numUp + '개 + 왼쪽 ' + numLeft + '개', 'mu');
    return { title: 'BAWP', steps: 4, ms: 1700,
      cap: '블록 바로 위 한 줄과 왼쪽 한 열의 복원 샘플을, 참조 프레임에서 정수 MV만큼 옮긴 같은 자리 샘플과 짝짓는다(루마는 많아야 16 + 16개). alpha(1/256 단위)는 두 묶음의 함께 변하는 정도를 참조 쪽 분산으로 나눈 값이고 beta는 평균을 맞추는 값이다. `explicit_bawp`면 alpha를 256 ± 16 × scale로 둔다.',
      svg: SVG(s) };
  })();

  /* ---------- 움직임 필드 투영 (7.9.1, 7.9.3, 7.9.7) ---------- */
  // 미래 참조(src, isBwd 0 → dstSign 1)의 한 칸이 가진 MV 한 성분을 현재 프레임으로 투영한다.
  M.mfe = (function () {
    var oh = { ref: 0, cur: 2, src: 4 }, mv = 256, y8 = 1, s = '', u = 12, top = 30, dstSign = 1;
    var refOffset = oh.src - oh.ref, refToCur = oh.src - oh.cur;                 // get_relative_dist
    var projMv = mvProj(mv, refToCur * dstSign, refOffset);
    var offset8 = projMv >= 0 ? projMv >> 6 : -((-projMv) >> 6);                // project_no_constraint: >> ( 3 + 1 + MI_SIZE_LOG2 )
    var pos8 = y8 + dstSign * offset8, end8 = y8 + (mv >> 6);
    function X(p) { return 26 + p * 34; }
    function Y(c) { return top + c * u + u / 2; }
    [['ref', '그 참조'], ['cur', '현재'], ['src', '미래 참조']].forEach(function (e) {
      var i;
      for (i = 0; i < 7; i++) { s += R(X(oh[e[0]]) - 6, top + i * u, 12, u, e[0] === 'cur' ? 'c' : 'r'); }
      s += T(X(oh[e[0]]), 130, e[1], 'm' + (e[0] === 'cur' ? ' b' : ''));
    });
    s += R(X(oh.src) - 6, top + y8 * u, 12, u, 'w') + AR(X(oh.src), Y(y8), X(oh.ref), Y(end8), 'w', null, false, 6);
    s += G(R(X(oh.cur) - 6, top + pos8 * u, 12, u, 'A'), 1);
    var tx = 196;
    s += T(tx, 40, 'MV', 'mu') + T(274, 40, mv, 'e wa') + T(tx, 58, '거리', 'mu') + T(274, 58, refOffset, 'e wa');
    s += G(T(tx, 84, '투영', 'mu') + T(274, 84, projMv, 'e ac') + T(tx, 102, '칸 이동', 'mu') + T(274, 102, sgn(offset8), 'e ac'), 1);
    s += LINES(['미래 참조의 8×8 칸이 저장한 MV', '현재까지 ' + refToCur + ' / ' + refOffset + '만 가면 닿는 칸', '그 칸에 원래 MV와 거리 ' + refOffset + '를 적는다'], 150);
    return { title: '움직임 필드 투영', steps: 3, ms: 1800,
      cap: '세로 한 줄이 프레임의 8×8 칸들이다. 미래 참조 프레임의 한 칸이 가진 MV를 따라가 현재 프레임에서 지나는 칸을 찾는 예(한 성분, 1/8 샘플 — 값은 임의). 옮기는 칸 수는 투영한 MV를 64(8 샘플)로 나눈 몫이다. 적어 두는 것은 늘이기 전 MV와 그 거리(MotionFieldOffset)이고, 쓰는 쪽이 필요한 거리로 다시 늘인다. ProjStep 2면 짝수 칸에 맞춘다.',
      svg: SVG(s) };
  })();

  /* ---------- 시간 후보 표본 (7.12.2.7) ---------- */
  M.tsample = (function () {
    var bw4 = 8, bh4 = 8, s = '', u = 22, ox = 18, oy = 30;
    var stepW4 = bw4 >= 16 ? 4 : 2, stepH4 = bh4 >= 16 ? 4 : 2, rowEnd = Math.min(bh4, 16), colEnd = Math.min(bw4, 16);
    var first = [rowEnd - stepH4, colEnd - stepW4], second = [rowEnd >> 1, colEnd >> 1], hasSecond = rowEnd >= 3 * stepH4 || colEnd >= 3 * stepW4;
    function cell(p, c, a) { return R(ox + (p[1] >> 1) * u, oy + (p[0] >> 1) * u, u, u, c, a); }   // x8 = mvCol >> 1, y8 = mvRow >> 1
    s += GRID(ox, oy, bw4 >> 1, bh4 >> 1, u, 'c');
    s += cell(first, 'A', only(1)) + cell(first, 'd', only(2)) + (hasSecond ? cell(second, 'w', only(2)) : '');
    var tx = 124;
    s += T(tx, 44, (bw4 * 4) + '×' + (bh4 * 4) + ' 블록', 'b') + T(tx, 62, '한 칸 = 8×8', 'mu');
    s += T(tx, 90, '① ( ' + first[0] + ', ' + first[1] + ' ) 자리', 'ac', only(1)) + T(tx, 108, '끝 − 간격 ' + stepW4, 'mu', only(1));
    s += T(tx, 90, '② ( ' + second[0] + ', ' + second[1] + ' ) 자리', 'wa', only(2)) + T(tx, 108, '가운데', 'mu', only(2));
    s += LINES(['움직임 필드에서 표본을 많아야 두 곳', '먼저 오른쪽 아래 끝 쪽 칸', '후보가 늘지 않았으면 가운데 칸'], 146);
    return { title: '시간 후보 표본', steps: 3, ms: 1600,
      cap: '32×32 블록 예. 4×4 단위로 ( Min( bh4, 16 ) − 간격, Min( bw4, 16 ) − 간격 ) 자리가 든 8×8 칸을 먼저 보고, 거기서 후보가 늘지 않았고 변이 간격의 3배 이상이면 ( Min( bh4, 16 ) / 2, Min( bw4, 16 ) / 2 ) 자리(위 왼쪽 64×64 영역의 가운데)를 본다. 간격은 변이 64 이상이면 4, 아니면 2다. 그 칸의 필드 MV를 참조까지 거리로 늘여 후보로 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- 움직임 저장 압축 (7.22 compression_mv · uncompression_mv) ---------- */
  M.compress = (function () {
    var LIMIT = (1 << 11) - 1, ex = [25, 100, 1000], s = '', i;
    function comp(v) { var a = Math.abs(v), stepLog2 = Math.max(0, floorLog2(a || 1) - 4), c = (a >> stepLog2) + (stepLog2 << 4); return v < 0 ? -c : c; }
    function uncomp(v) { var c = Math.abs(v), stepLog2 = Math.max(0, (c >> 4) - 1), a = (c - (stepLog2 << 4)) << stepLog2; return v < 0 ? -a : a; }
    function stepOf(a) { return 1 << Math.max(0, floorLog2(a || 1) - 4); }
    function bin(a) { return a < 32 ? 0 : floorLog2(a) - 4; }                    // 눈금이 같은 구간 번호
    function sx(k) { return 12 + k * 37; }
    s += T(12, 22, 'MV 성분 크기 → 저장 눈금', 'mu');
    for (i = 0; i < 7; i++) { s += R(sx(i), 32, 35, 28, 'r') + T(sx(i) + 17.5, 51, 1 << i, 'm b') + T(sx(i) + 17.5, 76, i === 0 ? 0 : 16 << i, 'm mu'); }
    s += T(12, 96, '위 = 눈금, 아래 = 구간이 시작하는 크기', 'mu');
    ex.forEach(function (a, k) {
      var b = bin(a), back = uncomp(comp(a));
      s += G(R(sx(b), 32, 35, 28, 'a') + T(sx(b) + 17.5, 51, stepOf(a), 'm b') + T(12, 124, a + ' → ' + back + '  (눈금 ' + stepOf(a) + ')', 'b'), only(k));
    });
    s += G(T(12, 124, LIMIT + '을 넘는 성분이 있으면', 'b') + T(12, 142, '그 리스트의 MV는 버린다', 'b'), only(3));
    s += T(12, 148, '되읽으면 눈금의 배수로 버려져 있다', 'mu', '0-2');
    return { title: '움직임 저장 눈금', steps: 4, ms: 1500, rest: 2,
      cap: '8×8마다 남기는 MV 성분을 compression_mv로 줄인다: 크기의 위 5비트(16..31)와 지수만 남기므로 32 미만은 그대로이고 클수록 눈금이 2배씩 거칠어진다. 수는 줄였다가 되읽은 값(식 그대로)이다. 성분 크기가 REFMVS_LIMIT(2047)를 넘는 MV는 버리고, 다른 리스트에 MV가 남아 있으면 그것을 빈 쪽에 복사한다.',
      svg: SVG(s) };
  })();

  (window.MINI_DEFS = window.MINI_DEFS || {}).inter = M;
})();
