/* VVC 인터 단계의 작은 그림 — 툴 이름 밑에 붙는 개념도. 인터 카드가 mini.js로 읽는다.
   window.MINI_DEFS.inter[키] = { title, cap, svg, steps, ms, rest }
     title  그림 이름,  cap  한 줄 캡션(무엇을 단순화했는지 — `…`는 code로 바뀐다)
     svg    viewBox 폭 280의 인라인 SVG 문자열. data-at="a"는 a번 장면부터, data-at="a-b"는 a~b번 장면에만 보인다.
     steps  장면 수,  ms  장면 하나의 시간,  rest  움직임을 줄였을 때 서 있을 대표 장면(없으면 마지막)
   그림이 말하는 순서·위치·수(후보 순서, 목록 길이, 오프셋, 가중치, 탭 계수, 탐색 범위)는 규격 식·표를 그대로 따른다(JVET-AN2001-v2):
   merge 목록 8.5.2.2·8.5.2.3, HMVP 8.5.2.6·8.5.2.16, MMVD 7.4.12.7(Table 17·18), CIIP 8.5.6.7, GPM 8.5.7.1·8.5.7.2(Table 36·37),
   SbTMVP 8.5.5.3·8.5.5.4, affine merge 8.5.5.2·8.5.5.5·8.5.5.6, AMVP 8.5.2.9·8.5.2.10, AMVR 7.4.12.5(Table 16), SMVD 8.3.5·7.3.11.5,
   affine 서브블록 MV·PROF의 MV 차 8.5.5.9, PROF 8.5.6.4, BCW 8.5.6.6.2, DMVR 8.5.3.1·8.5.3.3·8.5.3.5, BDOF 8.5.6.5,
   보간 8.5.6.3.2(Table 27), RPR 8.3.2·8.5.6.3.2, 패딩·wraparound 8.5.6.3.2·5.8, TMVP 8.5.2.11·8.5.2.12, 움직임 압축 8.5.2.15.
   MV 값은 규격처럼 루마 1/16 샘플 단위 정수이고, 화면 좌표처럼 오른쪽·아래가 +다. */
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

  /* ---------- 규격 식 ---------- */

  // 8.5.2.14 — 움직임 벡터 반올림: offset = ( 1 << ( rightShift − 1 ) ) − 1, 부호를 떼고 민 뒤 부호를 되돌린다
  function roundMv(v, rs, ls) {
    var off = rs === 0 ? 0 : (1 << (rs - 1)) - 1, sg = v < 0 ? -1 : 1;
    return sg * (((Math.abs(v) + off) >> rs) << (ls || 0));
  }
  function clip3(lo, hi, v) { return v < lo ? lo : v > hi ? hi : v; }
  // 8.5.5.9 — CPMV에서 4×4 서브블록 MV와 기울기 항. cp는 [ [x, y], … ] (2개면 4-파라미터), 블록은 2^log2W × 2^log2H
  function affine(cp, log2W, log2H) {
    var o = { sH: cp[0][0] << 7, sV: cp[0][1] << 7 };
    o.dHorX = (cp[1][0] - cp[0][0]) << (7 - log2W);
    o.dVerX = (cp[1][1] - cp[0][1]) << (7 - log2W);
    if (cp.length === 3) {
      o.dHorY = (cp[2][0] - cp[0][0]) << (7 - log2H);
      o.dVerY = (cp[2][1] - cp[0][1]) << (7 - log2H);
    } else { o.dHorY = -o.dVerX; o.dVerY = o.dHorX; }
    o.mv = function (xSbIdx, ySbIdx) {   // 수식 (870)~(873), rightShift 7
      var xp = 2 + (xSbIdx << 2), yp = 2 + (ySbIdx << 2);
      return [roundMv(o.sH + o.dHorX * xp + o.dHorY * yp, 7), roundMv(o.sV + o.dVerX * xp + o.dVerY * yp, 7)];
    };
    return o;
  }

  var M = {};

  /* ---------- 일반 merge 목록 (8.5.2.2) ---------- */
  // MaxNumMergeCand 6. 공간 후보는 B1만 있고, Col이 있고, HMVP 표에 후보가 하나 있는 경우를 규격 단계 5~9 그대로 채운다.
  M.merge = (function () {
    var MAXC = 6, spatial = ['B1'], hasCol = true, numHmvp = 1, list = [], kind = [], i, s = '';
    spatial.forEach(function (n) { list.push(n); kind.push(1); });
    if (hasCol) { list.push('Col'); kind.push(2); }
    if (list.length < MAXC - 1 && numHmvp > 0) {                                   // 단계 7 — MaxNumMergeCand − 1개까지만
      for (i = 0; i < numHmvp && list.length < MAXC - 1; i++) { list.push('H'); kind.push(3); }
    }
    if (list.length < MAXC && list.length > 1) { list.push('avg'); kind.push(4); } // 단계 8 — 목록 0번·1번의 평균 하나
    while (list.length < MAXC) { list.push('0'); kind.push(5); }                   // 단계 9
    var bx = 40, by = 46, bs = 46, q = 18;
    var nb = { B2: [bx - q, by - q], B1: [bx + bs - q, by - q], B0: [bx + bs, by - q], A1: [bx - q, by + bs - q], A0: [bx - q, by + bs] };
    s += R(bx, by, bs, bs, 'c') + T(bx + bs / 2, by + bs / 2 + 4.5, '현재', 'm mu');
    Object.keys(nb).forEach(function (n) {
      var p = nb[n];
      s += R(p[0], p[1], q, q, spatial.indexOf(n) >= 0 ? 'r' : 'x') + T(p[0] + q / 2, p[1] + 13.5, n, 'm' + (spatial.indexOf(n) >= 0 ? '' : ' mu'));
    });
    s += R(nb.B1[0], nb.B1[1], q, q, 'a', only(1)) + T(nb.B1[0] + q / 2, nb.B1[1] + 13.5, 'B1', 'm b', only(1));
    // Col — 오른쪽 아래 ( xCb + cbWidth, yCb + cbHeight ) 자리의 collocated 그림 쪽 움직임
    s += R(bx + bs, by + bs, q, q, 'r') + R(bx + bs, by + bs, q, q, 'w', only(2)) + T(bx + bs + q / 2, by + bs + 13.5, 'C', 'm');
    s += T(124, 22, '후보 목록 — 번호 0~' + (MAXC - 1), 'mu');
    list.forEach(function (n, k) {
      var x = 124 + k * 25;
      s += T(x + 12, 40, k, 'm mu') + R(x, 46, 23, 26, 'x') + R(x, 46, 23, 26, kind[k] === 2 ? 'w' : 'a', kind[k]) + T(x + 11.5, 64, n, 'm b', kind[k]);
    });
    s += R(124, 44, 48, 30, 'box', only(4), ' rx="4"');
    ['이웃 5곳을 B1→A1→B0→A0→B2 순으로', '① 공간 후보 — 여기서는 B1뿐', '② 시간 후보 Col', '③ HMVP — 최근 것부터, 5칸까지만',
      '④ 0번·1번을 평균한 후보 하나', '⑤ 남은 칸은 zero MV'].forEach(function (m, k) { s += T(10, 142, m, '', only(k)); });
    s += T(124, 96, '점선 = 쓸 수 없는 이웃', 'mu');
    return { title: 'merge 목록 채우기', steps: 6, ms: 1300,
      cap: 'MaxNumMergeCand 6, 공간 이웃 중 B1만 쓸 수 있고 HMVP 표에 후보가 하나뿐인 예. 공간 후보는 넷까지 들어가고(넷이 다 차면 B2는 보지 않음), 같은 움직임은 정해진 짝끼리 비교해 뺀다.',
      svg: SVG(s) };
  })();

  /* ---------- HMVP 표 갱신 (8.5.2.16) ---------- */
  M.hmvp = (function () {
    var tab = ['a', 'b', 'c', 'd', 'e'], cand = 'c', s = '', i, removeIdx = 0, same = false, out;
    for (i = 0; i < tab.length && !same; i++) { if (tab[i] === cand) { same = true; removeIdx = i; } }   // 단계 2
    out = tab.slice();
    if (same || tab.length === 5) { out.splice(removeIdx, 1); }                                          // 단계 3 — 뒤를 당기고
    out.push(cand);                                                                                      //          맨 뒤에 넣는다
    function sx(k) { return 22 + k * 42; }
    s += T(sx(0), 22, '0 — 오래된 것', 'mu') + T(sx(4) + 36, 22, '최근 — 4', 'e mu');
    for (i = 0; i < 5; i++) { s += R(sx(i), 30, 36, 30, 'r'); }
    tab.forEach(function (n, k) { s += T(sx(k) + 18, 50, n, 'm b', '0-1'); });
    s += R(sx(removeIdx), 30, 36, 30, 'w', only(1));
    out.forEach(function (n, k) {
      if (k < 4) { s += T(sx(k) + 18, 50, n, 'm b', 2); }
    });
    s += R(sx(4), 30, 36, 30, 'x', only(2), ' style="fill:var(--surface)"');
    s += R(sx(4), 30, 36, 30, 'a', 3) + T(sx(4) + 18, 50, out[4], 'm b', 3);
    s += AR(sx(4) - 6, 72, sx(removeIdx) + 40, 72, '', only(2));
    s += R(sx(2), 86, 36, 30, 'a') + T(sx(2) + 18, 106, cand, 'm b') + T(sx(2) + 44, 106, '새로 복호한 움직임');
    s += AR(sx(2) + 18, 84, sx(2) + 18, 64, 'w', only(1));
    s += AR(sx(2) + 38, 92, sx(4) + 12, 64, 'a', only(3));
    ['표가 5개로 찼을 때', '① 같은 움직임이 있으면 그것을 빼고', '② 뒤를 한 칸씩 당긴 뒤', '③ 맨 뒤(가장 최근)에 넣는다'].forEach(function (m, k) { s += T(10, 142, m, '', only(k)); });
    return { title: 'HMVP 표 갱신', steps: 4, ms: 1400,
      cap: '표 a~e에 c와 같은 움직임이 들어오는 예. 같은 것이 없고 표가 찼으면 0번(가장 오래된 것)을 빼고, 5개 미만이면 그냥 뒤에 붙인다. merge는 맨 뒤부터 꺼내 본다.',
      svg: SVG(s) };
  })();

  /* ---------- MMVD 오프셋 (7.4.12.7, Table 17·18) ---------- */
  M.mmvd = (function () {
    var DIST = [1, 2, 4, 8, 16, 32, 64, 128];              // Table 17, ph_mmvd_fullpel_only_flag = 0
    var SIGN = [[1, 0], [-1, 0], [0, 1], [0, -1]];         // Table 18
    var cx = 70, cy = 80, st = 7, s = '', d, k, pd = 0, pk = 3;
    var off = [(DIST[pk] << 2) * SIGN[pd][0], (DIST[pk] << 2) * SIGN[pd][1]];   // 수식 (188)·(189), 1/16 샘플
    s += LN(cx - 62, cy, cx + 62, cy, 'ax') + LN(cx, cy - 62, cx, cy + 62, 'ax');
    for (d = 0; d < 4; d++) { for (k = 0; k < 8; k++) { s += DOT(cx + SIGN[d][0] * (k + 1) * st, cy + SIGN[d][1] * (k + 1) * st, 2.5, 'dotw', 1); } }
    s += AR(cx, cy, cx + SIGN[pd][0] * (pk + 1) * st, cy + SIGN[pd][1] * (pk + 1) * st, 'a', only(2), false, 5);
    s += DOT(cx + SIGN[pd][0] * (pk + 1) * st, cy + SIGN[pd][1] * (pk + 1) * st, 4, 'dot', only(2)) + DOT(cx, cy, 4, 'dot');
    s += T(142, 30, '기준 MV', 'ac') + T(142, 48, 'merge 후보 0·1번', 'mu');
    s += T(142, 74, '+ 방향 4 × 거리 8', '', 1);
    s += T(142, 100, '거리 ' + pk + '번 · 방향 ' + pd + '번', 'mu', only(2)) + T(142, 118, '오프셋 ( ' + sgn(off[0]) + ', ' + off[1] + ' )', 'b', only(2)) +
      T(142, 136, '= 오른쪽 ' + (off[0] / 16) + ' 샘플', '', only(2));
    return { title: 'MMVD', steps: 3, ms: 1600,
      cap: '점은 거리 번호 순으로 고르게 찍었다(실제 거리는 1/4·1/2·1·2·4·8·16·32 샘플로 2배씩). `ph_mmvd_fullpel_only_flag`가 1이면 1~128 샘플이다. 양방향 후보에서 다른 리스트 쪽 오프셋을 늘이거나 뒤집는 것은 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- CIIP 가중치 (8.5.6.7) ---------- */
  M.ciip = (function () {
    var bx = 34, by = 40, bs = 56, q = 18, s = '', cases = [[0, 0], [1, 0], [1, 1]];
    s += R(bx, by, bs, bs, 'c') + T(bx + bs / 2, by + bs / 2 + 4.5, '현재', 'm mu');
    s += T(126, 30, '인트라 이웃 수 → w', 'mu');
    cases.forEach(function (c, k) {
      var w = c[0] && c[1] ? 3 : !c[0] && !c[1] ? 1 : 2, g = '', i;
      // A ( xCb − 1, yCb − 1 + cbHeight ), B ( xCb − 1 + cbWidth, yCb − 1 )
      g += R(bx - q, by + bs - q, q, q, c[0] ? 'w' : 'r') + T(bx - q / 2, by + bs - 4.5, 'A', 'm');
      g += R(bx + bs - q, by - q, q, q, c[1] ? 'w' : 'r') + T(bx + bs - q / 2, by - 4.5, 'B', 'm');
      for (i = 0; i < 4; i++) { g += R(126 + i * 34, 42, 34, 24, i < w ? 'w' : 'a'); }
      g += T(126, 86, '인트라 ' + w, 'wa') + T(262, 86, '인터 ' + (4 - w), 'e ac');   // 수식 (998)
      g += T(126, 110, 'w = ' + w, 'b');
      s += G(g, only(k));
    });
    s += R(14, 116, 12, 12, 'w') + T(31, 127, '= 인트라 CU');
    s += T(14, 148, '( w × 인트라 + ( 4 − w ) × 인터 + 2 ) >> 2', 'mu');
    return { title: 'CIIP 가중치', steps: 3, ms: 1600, rest: 1,
      cap: '왼쪽 아래 끝 이웃 A와 위 오른쪽 끝 이웃 B가 인트라인지로 w가 1·2·3이 된다. 인트라 쪽 예측은 언제나 PLANAR다.',
      svg: SVG(s) };
  })();

  /* ---------- GPM 혼합 가중치 (8.5.7.1 Table 36, 8.5.7.2 Table 37) ---------- */
  // 8×8 루마, merge_gpm_partition_idx 7 → angleIdx 3, distanceIdx 1
  M.gpm = (function () {
    var DIS = { 0: 8, 2: 8, 3: 8, 4: 4, 5: 4, 6: 2, 8: 0, 10: -2, 11: -4, 12: -4, 13: -8, 14: -8, 16: -8, 18: -8, 19: -8, 20: -4,
      21: -4, 22: -2, 24: 0, 26: 2, 27: 4, 28: 4, 29: 8, 30: 8 };
    var nW = 8, nH = 8, angleIdx = 3, distanceIdx = 1, u = 14, ox = 14, oy = 24, s = '', x, y, w, sumA = [0, 0, 0], sumB = [0, 0, 0];
    var dX = angleIdx, dY = (angleIdx + 8) % 32, partFlip = (angleIdx >= 13 && angleIdx <= 27) ? 0 : 1;
    var shiftHor = (angleIdx % 16 === 8 || (angleIdx % 16 !== 0 && nH >= nW)) ? 0 : 1, offX, offY, wI, wL, nums = '', shade = '';
    if (shiftHor === 0) { offX = (-nW) >> 1; offY = ((-nH) >> 1) + (angleIdx < 16 ? (distanceIdx * nH) >> 3 : -((distanceIdx * nH) >> 3)); }
    else { offX = ((-nW) >> 1) + (angleIdx < 16 ? (distanceIdx * nW) >> 3 : -((distanceIdx * nW) >> 3)); offY = (-nH) >> 1; }
    s += GRID(ox, oy, nW, nH, u, 'c');
    for (y = 0; y < nH; y++) {
      for (x = 0; x < nW; x++) {
        wI = (((x + offX) << 1) + 1) * DIS[dX] + (((y + offY) << 1) + 1) * DIS[dY];   // 수식 (1013)
        wL = partFlip ? 32 + wI : 32 - wI;
        w = clip3(0, 8, (wL + 4) >> 3);                                                 // 수식 (1015) — predSamplesLA에 붙는 가중치
        if (w > 0) { shade += R(ox + x * u, oy + y * u, u, u, 'sh', null, ' style="fill-opacity:' + n1(w / 8 * 0.85) + '"'); }
        nums += T(ox + x * u + u / 2, oy + y * u + 11.5, w, 'm' + (w >= 5 ? ' in' : ''));
        if (w === 8) { sumA[0] += x + 0.5; sumA[1] += y + 0.5; sumA[2]++; }
        if (w === 0) { sumB[0] += x + 0.5; sumB[1] += y + 0.5; sumB[2]++; }
      }
    }
    s += G(shade + nums, 1);
    // 분할선: weightIdx = 0인 곳 — ( X + offsetX ) × disLut[ dX ] + ( Y + offsetY ) × disLut[ dY ] = 0 (X, Y는 샘플 가운데 좌표)
    var x0 = -offX - (0 + offY) * DIS[dY] / DIS[dX], x1 = -offX - (nH + offY) * DIS[dY] / DIS[dX];
    s += LN(ox + x0 * u, oy, ox + x1 * u, oy + nH * u, 'la', only(0));
    s += T(ox + sumA[0] / sumA[2] * u, oy + sumA[1] / sumA[2] * u + 4.5, 'A', 'm ac', only(0)) + T(ox + sumB[0] / sumB[2] * u, oy + sumB[1] / sumB[2] * u + 4.5, 'B', 'm wa', only(0));
    s += T(140, 40, '직선 하나로 둘로 나눠', '', only(0)) + T(140, 60, '예측 A·B를 따로 만든다', '', only(0));
    s += T(140, 40, '칸의 수 = A의 가중치', '', only(1)) + T(140, 60, '( 0..8, B는 8 − w )', '', only(1));
    s += T(140, 92, '경계 근처만 섞이고', 'mu') + T(140, 110, '멀어지면 한쪽만 쓴다', 'mu');
    return { title: 'GPM 혼합', steps: 2, ms: 2200,
      cap: '8×8 루마, `merge_gpm_partition_idx` 7(angleIdx 3, distanceIdx 1) 예. 수는 샘플마다 식으로 구한 wValue이고 ( A × w + B × ( 8 − w ) ) / 8로 섞는다(반올림 항과 자릿수 줄이기는 뺐다). A·B는 서로 다른 merge 후보의 한 리스트 움직임이다.',
      svg: SVG(s) };
  })();

  /* ---------- SbTMVP (8.5.5.3, 8.5.5.4) ---------- */
  // 16×16 CU → numSbX = numSbY = 2, 8×8 서브블록 넷
  M.sbtmvp = (function () {
    var s = '', u = 22, lx = 46, ly = 50, rx = 180, tv = [16, 10], i, j;
    var mv = [[[-14, 6], [-10, -10]], [[13, 5], [8, -12]]];   // collocated 쪽 서브블록 움직임(그림용 값)
    s += R(8, 28, 126, 100, 'x') + R(146, 28, 126, 100, 'x') + T(12, 20, '현재 그림', 'mu') + T(150, 20, 'ColPic', 'mu');
    s += GRID(lx, ly, 2, 2, u, 'c');
    s += R(lx - 12, ly + 2 * u - 12, 12, 12, 'r') + R(lx - 12, ly + 2 * u - 12, 12, 12, 'a', only(0)) + T(lx - 16, ly + 2 * u - 1, 'A1', 'e');
    s += AR(lx - 6, ly + 2 * u - 6, lx - 6 + tv[0], ly + 2 * u - 6 + tv[1], 'a', only(0), false, 5);
    s += R(rx, ly, 2 * u, 2 * u, 'x');
    s += G(GRID(rx + tv[0], ly + tv[1], 2, 2, u, 'w') + AR(rx + u, ly + u, rx + u + tv[0], ly + u + tv[1], 'a', null, false, 5), 1);
    for (j = 0; j < 2; j++) {
      for (i = 0; i < 2; i++) {
        var cxr = rx + tv[0] + (i + 0.5) * u, cyr = ly + tv[1] + (j + 0.5) * u, cxl = lx + (i + 0.5) * u, cyl = ly + (j + 0.5) * u, v = mv[j][i];
        s += AR(cxr - v[0] / 2, cyr - v[1] / 2, cxr + v[0] / 2, cyr + v[1] / 2, 'w', 2, false, 5);
        s += AR(cxl - v[0] * 0.3, cyl - v[1] * 0.3, cxl + v[0] * 0.3, cyl + v[1] * 0.3, 'a', 3, false, 5);
      }
    }
    ['① A1 이웃의 MV가 ColPic을 가리키면', '② 그만큼 옮긴 자리를 본다', '③ 8×8마다 그 자리의 움직임을 읽어', '④ refIdx 0에 맞게 늘여 물려받는다']
      .forEach(function (m, k) { s += T(10, 146, m, '', only(k)); });
    return { title: 'SbTMVP', steps: 4, ms: 1500,
      cap: '16×16 CU(8×8 서브블록 넷) 예. A1의 MV가 ColPic을 가리키지 않으면 옮기지 않고(0, 0) 같은 자리를 본다. 옮긴 MV는 정수 샘플로 반올림하고, 화살표 길이와 늘이는 비는 그림용이다.',
      svg: SVG(s) };
  })();

  /* ---------- affine merge 후보 (8.5.5.2, 8.5.5.5, 8.5.5.6) ---------- */
  M.affmerge = (function () {
    var s = '', g, q = 12;
    // 상속: 왼쪽 이웃 affine CU(4-파라미터)의 CPMV 둘 → 같은 모델을 현재 블록 모서리 위치에서 계산 — 수식 (740)~(751)
    var nbx = 14, nby = 40, nbw = 44, nbh = 72, cx = 58, cy = 62, cw = 54, ch = 50;
    var c0 = [12, -12], c1 = [20, 0];   // 이웃의 왼쪽 위·오른쪽 위 CPMV(그림 단위)
    var dHX = (c1[0] - c0[0]) / nbw, dVX = (c1[1] - c0[1]) / nbw, dHY = -dVX, dVY = dHX;
    function model(px, py) { return [c0[0] + dHX * (px - nbx) + dHY * (py - nby), c0[1] + dVX * (px - nbx) + dVY * (py - nby)]; }
    g = R(nbx, nby, nbw, nbh, 'r') + T(nbx + nbw / 2, nby + nbh / 2 + 4, 'affine', 'm mu') + T(nbx + nbw / 2, nby + nbh / 2 + 20, '이웃', 'm mu') + R(cx, cy, cw, ch, 'c') + T(cx + cw / 2, cy + ch / 2 + 12, '현재', 'm mu');
    g += AR(nbx, nby, nbx + c0[0], nby + c0[1], 'w', null, false, 5) + AR(nbx + nbw, nby, nbx + nbw + c1[0], nby + c1[1], 'w', null, false, 5);
    g += DOT(nbx, nby, 3, 'dotw') + DOT(nbx + nbw, nby, 3, 'dotw');
    [[cx, cy], [cx + cw, cy]].forEach(function (p) {
      var v = model(p[0], p[1]);
      g += G(AR(p[0], p[1], p[0] + v[0], p[1] + v[1], 'a', null, false, 5) + DOT(p[0], p[1], 3, 'dot'), 1);
    });
    g += T(146, 34, '상속 후보', 'b') + T(146, 56, '이웃 CU의 CPMV', 'wa');
    g += T(146, 82, '→ 같은 모델을', '', 1) + T(146, 100, '현재 모서리에서 계산', 'ac', 1);
    g += T(10, 146, '왼쪽 A0→A1, 위 B0→B1→B2에서 하나씩', 'mu');
    s += G(g, '0-1');
    // 구성: 모서리마다 정해진 순서로 처음 쓸 수 있는 이웃의 MV — CP0 B2→B3→A2, CP1 B1→B0, CP2 A1→A0, CP3 시간(오른쪽 아래)
    var bx = 40, by = 46, bw = 56, bh = 56;
    g = R(bx, by, bw, bh, 'c');
    g += R(bx - q, by - q, q, q, 'a') + R(bx, by - q, q, q, 'a') + R(bx - q, by, q, q, 'a');                 // B2, B3, A2
    g += R(bx + bw - q, by - q, q, q, 'w') + R(bx + bw, by - q, q, q, 'w');                                   // B1, B0
    g += R(bx - q, by + bh - q, q, q, 'w') + R(bx - q, by + bh, q, q, 'w');                                   // A1, A0
    g += R(bx + bw, by + bh, q, q, 'x');                                                                      // collocated 오른쪽 아래
    g += T(bx - q, by - q - 5, 'CP0', 'ac') + T(bx + bw + q, by - q - 5, 'CP1', 'e wa') + T(bx - q - 4, by + bh + q + 14, 'CP2', 'wa') + T(bx + bw + q, by + bh + q + 14, 'CP3', 'e mu');
    g += T(140, 34, '구성 후보', 'b') + T(140, 54, 'CP0: B2→B3→A2') + T(140, 72, 'CP1: B1→B0') + T(140, 90, 'CP2: A1→A0') + T(140, 108, 'CP3: 시간 (Col)');
    g += T(10, 146, '모서리 둘·셋을 묶어 Const1~6을 만든다', 'mu', only(3));
    g += T(10, 146, '모서리마다 처음 쓸 수 있는 이웃의 MV', 'mu', only(2));
    s += G(g, '2-3');
    return { title: 'affine merge 후보', steps: 4, ms: 1700,
      cap: '앞 두 장면은 상속(4-파라미터 이웃 예), 뒤 두 장면은 구성 후보다. 구성 후보는 Const1 {0, 1, 2}·Const2 {0, 1, 3}·Const3 {0, 2, 3}·Const4 {1, 2, 3}·Const5 {0, 1}·Const6 {0, 2}이고, 묶는 모서리의 참조 인덱스가 같아야 한다(Const1~4는 `sps_6param_affine_enabled_flag`가 1일 때만). 화살표 값은 그림용이다.',
      svg: SVG(s) };
  })();

  /* ---------- AMVP 예측자 목록 (8.5.2.9, 8.5.2.10) ---------- */
  M.amvp = (function () {
    var bx = 40, by = 44, bs = 46, q = 18, s = '';
    var A = { A0: [bx - q, by + bs], A1: [bx - q, by + bs - q] }, B = { B0: [bx + bs, by - q], B1: [bx + bs - q, by - q], B2: [bx - q, by - q] };
    s += R(bx, by, bs, bs, 'c') + T(bx + bs / 2, by + bs / 2 + 4.5, '현재', 'm mu');
    Object.keys(A).forEach(function (n) { s += R(A[n][0], A[n][1], q, q, 'r') + R(A[n][0], A[n][1], q, q, 'a', only(0)) + T(A[n][0] + q / 2, A[n][1] + 13.5, n, 'm'); });
    Object.keys(B).forEach(function (n) { s += R(B[n][0], B[n][1], q, q, 'r') + R(B[n][0], B[n][1], q, q, 'w', only(1)) + T(B[n][0] + q / 2, B[n][1] + 13.5, n, 'm'); });
    s += T(134, 24, 'mvpListLX — 2칸', 'mu');
    s += T(152, 44, '0', 'm mu') + T(212, 44, '1', 'm mu') + R(134, 50, 52, 28, 'x') + R(194, 50, 52, 28, 'x');
    s += R(134, 50, 52, 28, 'a', 0) + T(160, 69, 'A', 'm b', 0);
    s += R(194, 50, 52, 28, 'w', 1) + T(220, 69, 'B', 'm b', 1);
    s += T(126, 100, 'A0→A1에서 하나', 'ac', only(0)) + T(126, 100, 'B0→B1→B2에서 하나', 'wa', only(1));
    s += T(126, 100, '예측자 + MVD = MV', '', only(2));
    s += T(10, 146, '두 칸이 안 차면 Col → HMVP → zero MV', 'mu');
    return { title: 'AMVP 예측자', steps: 3, ms: 1600,
      cap: '리스트(L0·L1)마다 따로 만든다. 공간 후보는 참조 그림이 현재 참조와 같은 이웃 MV만 쓰고, A와 B가 같으면 하나만 넣는다. 고르는 것은 `mvp_lX_flag`다.',
      svg: SVG(s) };
  })();

  /* ---------- AMVR 정밀도 (7.4.12.5, Table 16) ---------- */
  M.amvr = (function () {
    // 일반 AMVP: amvr_flag 0 → AmvrShift 2, amvr_flag 1이고 amvr_precision_idx 0·1·2 → 3·4·6
    var rows = [[2, '1/4'], [3, '1/2'], [4, '1'], [6, '4']], s = '', x0 = 60, pps = 50, span = 4;   // 한 샘플 = 50px, 0~4 샘플
    rows.forEach(function (r, k) {
      var y = 34 + k * 22, step = (1 << r[0]) / 16, n = Math.round(span / step), i, g = '';
      s += T(46, y + 4.5, r[1], 'e' + '', null) + LN(x0, y, x0 + span * pps, y, 'ax');
      for (i = 0; i <= n; i++) { s += DOT(x0 + i * step * pps, y, 2.5, 'dotw'); g += DOT(x0 + i * step * pps, y, 3.5, 'dot'); }
      s += G(g + T(10, 148, 'AmvrShift ' + r[0] + ' → MVD 한 눈금이 ' + r[1] + ' 샘플', ''), only(k));
    });
    s += T(x0, 126, '0', 'm mu') + T(x0 + span * pps + 8, 126, '4 샘플', 'e mu') + T(10, 20, 'MVD 단위', 'mu');
    return { title: 'AMVR', steps: 4, ms: 1300, rest: 0,
      cap: '일반 AMVP의 네 단위(`amvr_flag`·`amvr_precision_idx`)를 0~4 샘플 구간의 눈금으로 그렸다. MVD를 AmvrShift만큼 왼쪽으로 밀고 예측자도 같은 단위로 반올림한다. affine은 1/4·1/16·1 샘플이다.',
      svg: SVG(s) };
  })();

  /* ---------- SMVD (8.3.5, 7.3.11.5) ---------- */
  M.smvd = (function () {
    var s = '', px = [20, 108, 196], w = 64, h = 50, y = 34, mvd = [20, -12], i;
    var name = ['L0 참조', '현재', 'L1 참조'], sub = ['가장 가까운 앞', '', '가장 가까운 뒤'];
    for (i = 0; i < 3; i++) {
      s += R(px[i], y, w, h, i === 1 ? 'c' : 'r') + T(px[i] + w / 2, y + h + 17, name[i], 'm' + (i === 1 ? ' b' : ''));
      if (sub[i]) { s += T(px[i] + w / 2, y + h + 34, sub[i], 'm mu', only(0)); }
    }
    s += AR(87, y + h / 2, 105, y + h / 2, '') + AR(175, y + h / 2, 193, y + h / 2, '') + T(10, 20, '표시 순서(POC) →', 'mu');
    s += R(px[1] + 24, y + 17, 16, 16, 'A');
    // L0: 예측자 자리에서 MvdL0만큼, L1: 예측자 자리에서 −MvdL0만큼
    s += G(DOT(px[0] + 22, y + 31, 3, 'dot') + AR(px[0] + 22, y + 31, px[0] + 22 + mvd[0], y + 31 + mvd[1], 'a', null, false, 6), 1);
    s += G(DOT(px[2] + 42, y + 19, 3, 'dotw') + AR(px[2] + 42, y + 19, px[2] + 42 - mvd[0], y + 19 - mvd[1], 'w', null, false, 6), 2);
    s += T(px[0] + w / 2, y + h + 34, 'MvdL0 보냄', 'm ac', 1) + T(px[2] + w / 2, y + h + 34, '−MvdL0', 'm wa', 2);
    s += T(10, 148, '참조 인덱스와 L1 MVD는 보내지 않는다', 'mu');
    return { title: 'SMVD', steps: 3, ms: 1600,
      cap: '점은 리스트마다 고른 예측자(mvp) 자리다. 참조는 슬라이스마다 정한 RefIdxSymL0·L1(단기 참조 중 가장 가까운 앞·뒤)이고, 그 방향으로 짝을 못 찾으면 L0을 뒤쪽·L1을 앞쪽에서 다시 찾는다.',
      svg: SVG(s) };
  })();

  /* ---------- affine 서브블록 MV (8.5.5.9) ---------- */
  // 16×16 CU: log2CbW = log2CbH = 4, numSbX = numSbY = 4
  var AFF_CP = [[0, -24], [16, 8]], AFF_CP3 = [[0, -24], [16, 8], [-8, -40]];
  M.affine = (function () {
    var u = 24, ox = 22, oy = 38, k = 0.75, s = '', f4 = affine(AFF_CP, 4, 4), f6 = affine(AFF_CP3, 4, 4), x, y, a = '', b = '', v;
    s += GRID(ox, oy, 4, 4, u, 'c');
    for (y = 0; y < 4; y++) {
      for (x = 0; x < 4; x++) {
        var cx = ox + (x + 0.5) * u, cy = oy + (y + 0.5) * u;
        v = f4.mv(x, y); a += AR(cx, cy, cx + v[0] * k, cy + v[1] * k, 'a', null, false, 4.5);
        v = f6.mv(x, y); b += AR(cx, cy, cx + v[0] * k, cy + v[1] * k, 'a', null, false, 4.5);
      }
    }
    s += G(a, only(1)) + G(b, only(3));
    function cpm(px, py, c, sc) { return G(AR(px, py, px + c[0] * k, py + c[1] * k, 'w', null, false, 5) + DOT(px, py, 3.5, 'dotw'), sc); }
    s += cpm(ox, oy, AFF_CP[0], null) + cpm(ox + 4 * u, oy, AFF_CP[1], null) + cpm(ox, oy + 4 * u, AFF_CP3[2], 2);
    s += T(142, 40, 'CPMV 2개', 'wa', '0-1') + T(142, 58, '(4-파라미터)', 'mu', '0-1');
    s += T(142, 40, 'CPMV 3개', 'wa', '2-3') + T(142, 58, '(6-파라미터)', 'mu', '2-3');
    s += G(T(142, 90, '4×4 서브블록마다') + T(142, 108, '가운데 위치의 MV', 'ac'), only(1)) + G(T(142, 90, '4×4 서브블록마다') + T(142, 108, '가운데 위치의 MV', 'ac'), only(3));
    return { title: 'affine 움직임', steps: 4, ms: 1500, rest: 1,
      cap: '16×16 CU 예: 왼쪽 위·오른쪽 위(6-파라미터는 왼쪽 아래까지) 모서리의 CPMV로 4×4 서브블록 16개의 MV를 식 그대로 구했다. 4-파라미터는 회전·확대, 6-파라미터는 기울임까지 나타낸다. 화살표 길이는 블록 크기에 견줘 2배로 키웠다.',
      svg: SVG(s) };
  })();

  /* ---------- BCW 가중치 (8.5.6.6.2) ---------- */
  M.bcw = (function () {
    var W1 = [4, 5, 3, 10, -2], s = '', base = 104, u = 7.2;   // bcwWLut
    s += LN(20, base, 124, base, 'ax') + T(42, 148, 'P0', 'm mu') + T(102, 148, 'P1', 'm mu');
    W1.forEach(function (w1, k) {
      var w0 = 8 - w1, g = '';
      function bar(x, w, c) {
        var h = Math.abs(w) * u, y = w >= 0 ? base - h : base;
        return R(x, y, 36, h, c) + T(x + 18, w >= 0 ? y - 5 : y + h + 15, num(w), 'm b');
      }
      g += bar(24, w0, 'a') + bar(84, w1, 'w');
      g += T(142, 44, 'bcwIdx ' + k, 'b') + T(142, 66, 'w0 = ' + num(w0) + ',  w1 = ' + num(w1));
      if (k === 0) { g += T(142, 112, '같은 비중', 'mu'); }
      if (w0 < 0 || w1 < 0) { g += T(142, 112, '음수: 한쪽을 넘겨', 'mu') + T(142, 130, '잡는다(외삽)', 'mu'); }
      s += G(g, only(k));
    });
    s += T(142, 88, '( w0·P0 + w1·P1 ) / 8', 'mu');
    return { title: 'BCW', steps: 5, ms: 1300, rest: 1,
      cap: '`bcw_idx` 0~4의 가중치 쌍(w0 + w1 = 8). 3·4번(음수 가중치)은 현재보다 뒤인 참조가 하나도 없을 때(NoBackwardPredFlag = 1)만 고를 수 있다. 반올림 항과 자릿수 줄이기는 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- DMVR 탐색 (8.5.3.1, 8.5.3.3, 8.5.3.5) ---------- */
  M.dmvr = (function () {
    var s = '', u = 16, cL = [66, 76], cR = [206, 76], x, y, best = [1, -1], sub = [5, -4];   // sub: 포물선 보정량(1/16 샘플, −8..8) — 그림용 값
    var tries = [[0, 0], [-2, -1], [1, 2]];
    function grid(c) {
      var g = '';
      for (y = -2; y <= 2; y++) { for (x = -2; x <= 2; x++) { g += DOT(c[0] + x * u, c[1] + y * u, 2.5, 'dotw'); } }
      return g;
    }
    s += T(cL[0], 20, 'L0 참조', 'm mu') + T(cR[0], 20, 'L1 참조', 'm mu');
    s += R(cL[0] - 40, cL[1] - 40, 80, 80, 'x') + R(cR[0] - 40, cR[1] - 40, 80, 80, 'x') + grid(cL) + grid(cR);
    function pair(d, a, c) {
      return G(DOT(cL[0] + d[0] * u, cL[1] + d[1] * u, 5, c) + DOT(cR[0] - d[0] * u, cR[1] - d[1] * u, 5, c) +
        LN(cL[0] + d[0] * u, cL[1] + d[1] * u, cR[0] - d[0] * u, cR[1] - d[1] * u, 'l ld'), a);
    }
    tries.forEach(function (d, k) { s += pair(d, only(k), 'dot'); });
    s += pair(best, '3-4', 'dot');
    // 분수 보정: L0에 +sub / 16 샘플, L1에 반대로
    s += G(AR(cL[0] + best[0] * u, cL[1] + best[1] * u, cL[0] + (best[0] + sub[0] / 16) * u + 4, cL[1] + (best[1] + sub[1] / 16) * u - 3, 'w', null, false, 5) +
      AR(cR[0] - best[0] * u, cR[1] - best[1] * u, cR[0] - (best[0] + sub[0] / 16) * u - 4, cR[1] - (best[1] + sub[1] / 16) * u + 3, 'w', null, false, 5), only(4));
    ['처음 MV 쌍 — 가운데 ( 0, 0 )', 'L0을 +d, L1을 −d로 옮겨 SAD를 잰다', '정수 ±2 샘플, 25쌍을 모두', 'SAD가 가장 작은 쌍을 고르고', '이웃 SAD로 1/2 샘플 안에서 더 다듬는다']
      .forEach(function (m, k) { s += T(10, 146, m, '', only(k)); });
    return { title: 'DMVR', steps: 5, ms: 1400,
      cap: '점 하나가 정수 샘플 한 칸이다. 서브블록(16×16 이하)마다 따로 찾고, 고른 자리가 ±2 끝이면 분수 보정을 하지 않는다. SAD를 짝수 행만 세는 것, 가운데 ( 0, 0 )의 SAD를 3/4로 줄여 우대하는 것, 일찍 멈추는 조건은 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- BDOF (8.5.6.5) ---------- */
  M.bdof = (function () {
    var u = 15, ox = 18, oy = 28, s = '';
    s += GRID(ox, oy, 6, 6, u, 'r') + GRID(ox + u, oy + u, 4, 4, u, 'c');
    s += R(ox, oy, 6 * u, 6 * u, 'box', only(0)) + R(ox + u, oy + u, 4 * u, 4 * u, 'pk', only(0));
    s += G(GRID(ox, oy, 6, 6, u, 'w'), only(1));
    s += G(GRID(ox + u, oy + u, 4, 4, u, 'a'), only(2));
    s += G(AR(ox + 3 * u, oy + 3 * u, ox + 3 * u + 20, oy + 3 * u - 12, 'a') + DOT(ox + 3 * u, oy + 3 * u, 3.5, 'dot'), 1);
    s += T(124, 44, '4×4 칸 + 둘레 한 줄', '', only(0)) + T(124, 62, '= 6×6 창', 'ac', only(0));
    s += T(124, 44, '창 안 36곳의 기울기와', '', only(1)) + T(124, 62, '두 예측의 차를 모아', '', only(1)) + T(124, 84, '( v_x, v_y ) 하나', 'ac', only(1)) + T(124, 102, '각각 −15..15', 'mu', only(1));
    s += T(124, 44, '4×4 샘플마다 더하는 값', '', only(2)) + T(124, 66, 'v_x × ( gH0 − gH1 )', 'ac', only(2)) + T(124, 84, '+ v_y × ( gV0 − gV1 )', 'ac', only(2));
    s += T(124, 110, 'gH·gV: 예측 L0·L1의', 'mu', only(2)) + T(124, 128, '가로·세로 기울기', 'mu', only(2));
    s += T(10, 148, '신호 없이 두 예측만으로 구한다', 'mu');
    return { title: 'BDOF', steps: 3, ms: 1900,
      cap: '루마 4×4 한 칸의 과정이다. 양방향 예측 P0·P1에서 샘플 기울기와 차이를 6×6 창에 걸쳐 모아 작은 움직임 ( v_x, v_y )를 구하고, 샘플마다 보정값을 더해 ( P0 + P1 + 보정 )을 평균한다. 화살표는 그림용이다.',
      svg: SVG(s) };
  })();

  /* ---------- PROF (8.5.5.9의 diffMv, 8.5.6.4) ---------- */
  // affine 그림과 같은 4-파라미터 CPMV. diffMv는 1/32 샘플 단위, 서브블록 가운데 ( 1.5, 1.5 )에서 0
  M.prof = (function () {
    var u = 24, ox = 18, oy = 28, s = '', f = affine(AFF_CP, 4, 4), x, y, arrows = '';
    var pX = 6 * f.dHorX + 6 * f.dHorY, pY = 6 * f.dVerX + 6 * f.dVerY;                         // 수식 (883)·(884)
    s += GRID(ox, oy, 4, 4, u, 'c');
    for (y = 0; y < 4; y++) {
      for (x = 0; x < 4; x++) {
        var dx = clip3(-31, 31, roundMv(x * (f.dHorX << 2) + y * (f.dHorY << 2) - pX, 8));       // 수식 (885)~(887)
        var dy = clip3(-31, 31, roundMv(x * (f.dVerX << 2) + y * (f.dVerY << 2) - pY, 8));
        var cx = ox + (x + 0.5) * u, cy = oy + (y + 0.5) * u;
        arrows += AR(cx, cy, cx + dx * 1.1, cy + dy * 1.1, 'a', null, false, 4.5);
      }
    }
    s += G(GRID(ox, oy, 4, 4, u, 'a'), only(2)) + G(arrows, 1);
    var m0 = f.mv(0, 0);   // 왼쪽 위 서브블록의 MV
    s += G(AR(ox + 2 * u, oy + 2 * u, ox + 2 * u + m0[0] * 1.1, oy + 2 * u + m0[1] * 1.1, 'w'), only(0)) + DOT(ox + 2 * u, oy + 2 * u, 3.5, 'dotw');
    s += T(128, 44, '서브블록 MV는 하나', '', only(0)) + T(128, 62, '(가운데 기준)', 'mu', only(0));
    s += T(128, 44, '샘플마다 실제 MV와의', '', only(1)) + T(128, 62, '차 ( Δx, Δy )', 'ac', only(1));
    s += T(128, 44, '샘플마다 더하는 값', '', only(2)) + T(128, 66, 'gH × Δx + gV × Δy', 'ac', only(2)) + T(128, 92, 'gH·gV: 예측의', 'mu', only(2)) + T(128, 110, '가로·세로 기울기', 'mu', only(2));
    s += T(10, 148, '4×4 한 칸 = 샘플 16개', 'mu');
    return { title: 'PROF', steps: 3, ms: 1800, rest: 1,
      cap: 'affine 그림의 4-파라미터 예에서 4×4 서브블록 하나를 키워 그렸다. 가운데에서 멀수록 MV 차가 크고, 이 차는 서브블록 위치와 상관없이 같다. MV 차는 식 그대로(1/32 샘플 단위)이고 화살표 길이만 키웠다. 첫 장면의 화살표는 왼쪽 위 서브블록의 MV다.',
      svg: SVG(s) };
  })();

  /* ---------- 루마 8탭 보간 (8.5.6.3.2, Table 27) ---------- */
  M.interp = (function () {
    var F = { 4: [-1, 4, -10, 58, 17, -5, 1, 0], 8: [-1, 4, -11, 40, 40, -11, 4, -1], 12: [0, 1, -5, 17, 58, -10, 4, -1] };   // Table 27, hpelIfIdx 0
    var s = '', x0 = 22, pitch = 30, base = 82, k = 0.9, i, ps = [4, 8, 12], nm = { 4: '1/4', 8: '1/2', 12: '3/4' };
    function sx(i) { return x0 + i * pitch; }
    s += LN(14, base, 266, base, 'ax');
    for (i = 0; i < 8; i++) { s += R(sx(i), 94, 20, 20, i === 3 ? 'r' : 'c'); }
    ps.forEach(function (p, n) {
      var g = '', c = F[p];
      for (i = 0; i < 8; i++) {
        if (c[i] > 0) { g += R(sx(i) + 3, base - c[i] * k, 14, c[i] * k, 'a'); }
        if (c[i] < 0) { g += R(sx(i) + 3, base, 14, -c[i] * k, 'w'); }
        g += T(sx(i) + 10, 132, num(c[i]), 'm' + (c[i] < 0 ? ' wa' : ''));
      }
      // 분수 위치: xInt(= 넷째 샘플, i = 3)에서 p / 16 샘플 오른쪽
      g += DOT(sx(3) + 10 + p / 16 * pitch, 104, 4, 'dot') + T(14, 20, '위치 p = ' + p + ' (' + nm[p] + ' 샘플)', 'b');
      s += G(g, only(n));
    });
    s += T(14, 150, '계수 합 64 — 가로 8탭 뒤 세로 8탭', 'mu');
    return { title: '8탭 보간', steps: 3, ms: 1700, rest: 1,
      cap: '루마 기본 필터(Table 27)의 세 위치. 점이 만들려는 분수 위치이고, 그 둘레 정수 샘플 8개(왼쪽 셋 + 기준 + 오른쪽 넷)에 막대만큼의 계수를 곱해 더한다. 가로·세로 둘 다 분수면 가로로 거른 8줄을 세로로 한 번 더 거른다.',
      svg: SVG(s) };
  })();

  /* ---------- RPR — 참조 크기가 다를 때 (8.3.2, 8.5.6.3.2) ---------- */
  M.rpr = (function () {
    var cur = 1920, refs = [1920, 3840, 960], s = '', note = ['같은 크기', '참조가 2배', '참조가 1/2배'];
    var cw = 60, ch = 40, cx = 12, cy = 52, bx = 20, bw = 12;   // 현재 그림과 그 안 블록(그림 단위)
    s += T(cx, 22, '현재 그림', 'mu') + T(112, 22, '참조 그림', 'mu');
    s += R(cx, cy, cw, ch, 'c') + R(cx + bx, cy + 14, bw, bw, 'A');
    refs.forEach(function (rw, k) {
      var scale = Math.floor(((rw << 14) + (cur >> 1)) / cur), r = scale / 16384, g = '';   // 수식: RefPicScale
      var rx = 112, ry = cy + ch / 2 - ch * r / 2;
      g += R(rx, ry, cw * r, ch * r, 'r') + R(rx + bx * r, ry + 14 * r, bw * r, bw * r, 'a');
      g += LN(cx + bx + bw, cy + 14, rx + bx * r, ry + 14 * r, 'l ld') + LN(cx + bx + bw, cy + 14 + bw, rx + bx * r, ry + (14 + bw) * r, 'l ld');
      g += T(10, 130, note[k] + ' — RefPicScale ' + scale, 'b');
      g += T(10, 148, scale > 28672 ? '비가 28672를 넘어 평활 필터 표를 쓴다' : scale > 20480 ? '비가 20480을 넘어 평활 필터 표를 쓴다' : '기본 보간 필터 표 그대로', 'mu');
      s += G(g, only(k));
    });
    return { title: 'RPR', steps: 3, ms: 1900, rest: 1,
      cap: 'MV가 0일 때 현재 블록이 참조 그림의 어디에 닿는지 그렸다(스케일링 창이 그림 전체인 경우). 참조 쪽 위치와 샘플 간격을 RefPicScale / 16384배로 환산하며, 참조는 현재의 2배 이하·1/8 이상이어야 한다.',
      svg: SVG(s) };
  })();

  /* ---------- 참조 패딩 · wraparound (8.5.6.3.2, 5.8) ---------- */
  M.wrap = (function () {
    var s = '', px = 30, py = 34, pw = 190, ph = 70, bx = 196, by = 52, bw = 48, bh = 36, out = bx + bw - (px + pw), i;
    s += R(px, py, pw, ph, 'c') + T(px, 24, '참조 그림', 'mu');
    s += R(bx, by, bw - out, bh, 'a') + R(px + pw, by, out, bh, 'x');
    // 패딩: Clip3( 0, picW − 1, x ) — 그림 밖 좌표는 맨 끝 열을 읽는다
    var g = R(px + pw - 4, by, 4, bh, 'A') + R(px + pw, by, out, bh, 'a');
    for (i = 0; i < 4; i++) { g += AR(px + pw, by + 5 + i * 9, px + pw + out - 2, by + 5 + i * 9, 'a', null, false, 5); }
    g += T(10, 130, '패딩 — 그림 밖은 맨 끝 샘플을 되풀이', 'b');
    s += G(g, only(0));
    // wraparound: ClipH( v, picW, x ) — x > picW − 1이면 x − v. v = 그림 폭이면 왼쪽 끝으로 이어진다
    g = R(px, by, out, bh, 'w') + R(px + pw, by, out, bh, 'w');
    g += '<path d="M' + (px + out / 2) + ' ' + (by + bh) + 'C' + (px + out / 2) + ' ' + (by + bh + 34) + ' ' + (px + pw + out / 2) + ' ' + (by + bh + 34) + ' ' + (px + pw + out / 2) + ' ' + (by + bh + 3) + '" class="mn-lw mn-ld"/>';
    g += T(10, 130, 'wraparound — 반대쪽 끝에서 이어 읽음', 'b');
    s += G(g, only(1));
    s += T(10, 148, '참조 블록이 오른쪽 경계를 넘은 경우', 'mu');
    return { title: '패딩 · wraparound', steps: 2, ms: 2200,
      cap: '감는 폭(PpsRefWraparoundOffset × MinCbSizeY)이 그림 폭과 같은 예. wraparound는 가로 좌표에만, `pps_ref_wraparound_enabled_flag`가 1이고 참조 그림을 크기 환산 없이 쓸 때(RPR 조건이 걸리지 않을 때)만 쓴다. 세로는 언제나 패딩이다.',
      svg: SVG(s) };
  })();

  /* ---------- TMVP 스케일링 (8.5.2.11, 8.5.2.12) ---------- */
  M.tmvp = (function () {
    var poc = { ref: 0, cur: 2, col: 4 }, mvCol = 64, s = '';
    var td = clip3(-128, 127, poc.col - poc.ref), tb = clip3(-128, 127, poc.cur - poc.ref);   // 수식 (604)·(605)
    var tx = Math.trunc((16384 + (Math.abs(td) >> 1)) / td), dsf = clip3(-4096, 4095, (tb * tx + 32) >> 6);
    var mv = clip3(-131072, 131071, (dsf * mvCol + 128 - (dsf * mvCol >= 0 ? 1 : 0)) >> 8);   // 수식 (603)
    function X(p) { return 28 + p * 40; }
    var y0 = 44, k = 0.75;   // 세로 = 그림 안 위치, mvCol 64(4 샘플)를 48px로
    [['ref', '참조'], ['cur', '현재'], ['col', 'ColPic']].forEach(function (e) {
      s += R(X(poc[e[0]]) - 5, 30, 10, 84, e[0] === 'cur' ? 'c' : 'r') + T(X(poc[e[0]]), 130, e[1], 'm' + (e[0] === 'cur' ? ' b' : '')) + T(X(poc[e[0]]), 22, 'POC ' + poc[e[0]], 'm mu');
    });
    s += AR(X(poc.col), y0, X(poc.ref), y0 + mvCol * k, 'w', null, false, 6) + DOT(X(poc.col), y0, 3.5, 'dotw');
    s += G(AR(X(poc.cur), y0, X(poc.ref), y0 + mv * k, 'a', null, false, 6) + DOT(X(poc.cur), y0, 3.5, 'dot'), 1);
    s += T(244, 44, 'mvCol', 'e wa') + T(274, 44, mvCol, 'e wa') + T(244, 62, 'td', 'e mu') + T(274, 62, td, 'e mu');
    s += G(T(244, 86, 'tb', 'e mu') + T(274, 86, tb, 'e mu'), 1);
    s += G(T(244, 108, '결과', 'e ac') + T(274, 108, mv, 'e ac'), 2);
    s += T(10, 150, 'POC 거리 비 tb / td만큼 늘이거나 줄인다', 'mu');
    return { title: 'TMVP 스케일링', steps: 3, ms: 1700,
      cap: 'collocated 블록의 MV(mvCol)는 ColPic에서 그 참조까지(td), 현재 블록은 현재에서 자기 참조까지(tb)의 거리를 간다. 두 참조가 같은 그림인 예이고, 수는 식 그대로 계산한 한 성분 값(1/16 샘플)이다. 거리가 같으면 그대로 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- 움직임 저장 격자와 압축 (8.5.2.11, 8.5.2.15) ---------- */
  M.mvcomp = (function () {
    var u = 6, ox = 18, oy = 26, s = '', i, q = [[5, 6], [12, 3], [9, 14]], ex = 1000;   // 16×16 샘플 영역, 한 샘플 = 6px
    function comp(mv) {                                                                   // 수식 (611)~(615)
      var sg = mv >> 17, f = Math.floor(Math.log2((mv ^ sg) | 31)) - 4, mask = (-1 << f) >> 1, round = (1 << f) >> 2;
      return { v: (mv + round) & mask, step: -mask };
    }
    var c = comp(ex);
    s += R(ox, oy, 16 * u, 16 * u, 'c');
    for (i = 1; i < 4; i++) { s += LN(ox + i * 4 * u, oy, ox + i * 4 * u, oy + 16 * u, i === 2 ? 'ax' : 'ax ld') + LN(ox, oy + i * 4 * u, ox + 16 * u, oy + i * 4 * u, i === 2 ? 'ax' : 'ax ld'); }
    [[0, 0], [8, 0], [0, 8], [8, 8]].forEach(function (p) { s += R(ox + p[0] * u, oy + p[1] * u, u, u, 'a'); });
    q.forEach(function (p, k) {
      var ax = (p[0] >> 3) << 3, ay = (p[1] >> 3) << 3, g = '';
      g += R(ox + ax * u, oy + ay * u, 8 * u, 8 * u, 'box') + R(ox + ax * u, oy + ay * u, u, u, 'A');
      g += AR(ox + (p[0] + 0.5) * u, oy + (p[1] + 0.5) * u, ox + (ax + 0.9) * u, oy + (ay + 0.9) * u, 'w', null, false, 5) + DOT(ox + (p[0] + 0.5) * u, oy + (p[1] + 0.5) * u, 3, 'dotw');
      g += T(134, 44, '찾는 자리 ( ' + p[0] + ', ' + p[1] + ' )', 'wa') + T(134, 64, '→ 읽는 자리 ( ' + ax + ', ' + ay + ' )', 'ac');
      s += G(g, only(k));
    });
    s += T(134, 90, '8×8마다 왼쪽 위 한 곳', 'mu', '0-2');
    s += G(T(134, 44, '읽은 MV는 반올림한다', '') + T(134, 66, ex + ' → ' + c.v, 'b') + T(134, 86, '(' + c.step + '의 배수로)', 'mu') + T(134, 110, '값이 클수록 눈금이', 'mu') + T(134, 128, '거칠어진다', 'mu'), only(3));
    s += T(10, 148, '16×16 샘플 영역 (점선 = 4×4)', 'mu');
    return { title: '움직임 저장 격자', steps: 4, ms: 1500, rest: 1,
      cap: 'collocated 움직임은 ( ( x >> 3 ) << 3, ( y >> 3 ) << 3 ) 자리 것만 읽는다. 넷째 장면은 읽은 MV 성분을 가수 6비트 + 지수 4비트로 나타낼 수 있게 반올림하는 예(값은 식 그대로)다.',
      svg: SVG(s) };
  })();

  (window.MINI_DEFS = window.MINI_DEFS || {}).inter = M;
})();
