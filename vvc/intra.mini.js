/* VVC 인트라 단계의 작은 그림 — 툴 이름 밑에 붙는 개념도. 인트라 카드와 전체 지도가 mini.js로 읽는다.
   window.MINI_DEFS.intra[키] = { title, cap, svg, steps, ms, rest }
     title  그림 이름,  cap  한 줄 캡션(무엇을 단순화했는지 — `…`는 code로 바뀐다)
     svg    viewBox 폭 280의 인라인 SVG 문자열. data-at="a"는 a번 장면부터, data-at="a-b"는 a~b번 장면에만 보인다.
     steps  장면 수,  ms  장면 하나의 시간,  rest  움직임을 줄였을 때 서 있을 대표 장면(없으면 마지막)
   그림이 말하는 수(참조 줄 수·샘플 수·가중치·모드 번호)는 규격 식을 그대로 계산한 값이다(JVET-AN2001-v2):
   MPM 8.4.2, BDPCM 8.7.3, 참조 범위·대체·평활화 8.4.5.2.6·8.4.5.2.9·8.4.5.2.10, 광각 8.4.5.2.7, PLANAR 8.4.5.2.11,
   DC 8.4.5.2.12, 방향 8.4.5.2.13, MIP 8.4.5.2.2·8.4.5.2.3·8.4.5.2.5, ISP 7.4.12.5·8.4.5.1, PDPC 8.4.5.2.15, CCLM 8.4.5.2.14,
   팔레트 6.5.3·7.3.11.5·7.3.11.6·7.4.12.6·8.4.5.3, IBC 7.3.11.1·7.4.3.4·7.4.12.5·8.6.2.1·8.6.3·8.7.5.1.
   좌표는 규격의 p[ x ][ y ]처럼 블록 왼쪽 위 샘플이 (0, 0)이고 참조 샘플은 −1이다. */
(function () {
  'use strict';

  /* ---------- 그리기 도우미 ---------- */

  function n1(v) { return Math.round(v * 10) / 10; }
  function at(a) { return a == null ? '' : ' data-at="' + a + '"'; }
  function only(i) { return i + '-' + i; }
  function cls(c) { return c ? c.split(' ').map(function (k) { return 'mn-' + k; }).join(' ') : ''; }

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
  function SVG(inner) { return '<svg viewBox="0 0 280 156" aria-hidden="true" focusable="false">' + inner + '</svg>'; }

  var M = {};

  /* ---------- MPM 목록 (8.4.2) ---------- */
  // A = 18, B = 50: 둘 다 DC보다 크고 차가 32 → 수식 (217)·(218)·(228)~(230)
  M.mpm = (function () {
    var A = 18, B = 50, mn = Math.min(A, B), mx = Math.max(A, B);
    var list = [A, B, 2 + ((mn + 61) % 64), 2 + ((mn - 1) % 64), 2 + ((mx + 61) % 64)];
    var how = ['A', 'B', 'A−1', 'A+1', 'B−1'];
    var s = R(40, 34, 56, 56, 'c') + T(68, 67, '현재 CU', 'm mu');
    // A는 왼쪽 아래 샘플의 왼쪽( xCb − 1, yCb + cbHeight − 1 ), B는 오른쪽 위 샘플의 위( xCb + cbWidth − 1, yCb − 1 )
    s += R(16, 70, 24, 20, 'a') + T(28, 85, A, 'm b') + T(28, 64, 'A', 'm ac');
    s += R(72, 14, 24, 20, 'a') + T(84, 29, B, 'm b') + T(62, 29, 'B', 'm ac');
    s += T(130, 16, '후보 목록 — 번호 0~4', 'mu');
    list.forEach(function (v, i) {
      var x = 130 + i * 29, from = i < 2 ? 1 : 2;
      s += T(x + 13, 36, i, 'm mu') + R(x, 42, 26, 26, 'x') + R(x, 42, 26, 26, 'a', from) + T(x + 13, 60, v, 'm b', from) + T(x + 13, 86, how[i], 'm mu', from);
    });
    s += T(14, 122, '목록에 있으면 번호(0~4)만,', '') + T(14, 142, '없으면 나머지 61개 중 번호를 보낸다', '');
    return { title: 'MPM 목록', steps: 3, ms: 1300,
      cap: '왼쪽 이웃 A가 18, 위 이웃 B가 50인 예(둘 다 방향 모드, 차이 32). A·B 값에 따라 채우는 규칙이 다르고, PLANAR는 목록에 넣지 않고 따로 신호한다.',
      svg: SVG(s) };
  })();

  /* ---------- BDPCM 잔차 누적 (8.7.3) ---------- */
  M.bdpcm = (function () {
    var dz = [[3, 1, 0, -2], [0, 2, -1, 0], [1, 0, 0, 1], [-2, 1, 1, 0]]; // dz[ 행 y ][ 열 x ]
    var u = 22, lx = 14, rx = 164, oy = 30, s = '', x, y, acc;
    function num(v) { return v < 0 ? '−' + (-v) : String(v); }
    s += T(lx, 20, '읽은 값', 'mu') + T(rx, 20, '누적한 값', 'mu');
    s += GRID(lx, oy, 4, 4, u, 'c') + GRID(rx, oy, 4, 4, u, 'c');
    for (x = 0; x < 4; x++) { s += R(rx + x * u, oy, u, 4 * u, 'a', only(x + 1)); }
    for (y = 0; y < 4; y++) {
      acc = 0;
      for (x = 0; x < 4; x++) {
        acc += dz[y][x]; // 수식 (1154): dz[ x ][ y ] = dz[ x − 1 ][ y ] + dz[ x ][ y ]
        s += T(lx + x * u + 11, oy + y * u + 16, num(dz[y][x]), 'm');
        s += T(rx + x * u + 11, oy + y * u + 16, num(acc), 'm b', x + 1);
      }
    }
    s += AR(112, 74, 154, 74, '');
    s += T(14, 142, '행마다 왼쪽 누적값 + 자기 값', '');
    return { title: 'BDPCM 잔차 누적', steps: 5, ms: 900,
      cap: '4×4, 수평(`intra_bdpcm_luma_dir_flag` = 0) 예. 수직이면 열마다 위에서 아래로 누적한다. 값 범위 자르기(Clip3)는 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- MRL 참조 줄 (7.4.12.5, 8.4.5.2.6) ---------- */
  M.mrl = (function () {
    var u = 11, ox = 47, oy = 45, s = '', k, names = ['블록 바로 옆 줄', '둘째 줄', '셋째 줄'];
    // refIdx 줄: 위 x = −refIdx..refW − 1, 왼쪽 y = −1 − refIdx..refH − 1 (4×4: refW = refH = 8)
    function line(k, c, a) {
      var g = '', i;
      for (i = -k; i <= 7; i++) { g += R(ox + i * u, oy - (1 + k) * u, u, u, c); }
      for (i = -1 - k; i <= 7; i++) { g += R(ox - (1 + k) * u, oy + i * u, u, u, c); }
      return G(g, a);
    }
    s += GRID(ox, oy, 4, 4, u, 'c');
    for (k = 0; k < 3; k++) { s += line(k, 'r'); }
    for (k = 0; k < 3; k++) {
      s += line(k, 'a', only(k)) + T(158, 70, 'refIdx ' + k, 'ac', only(k)) + T(158, 90, names[k], '', only(k));
    }
    s += T(158, 44, '참조 줄 고르기', 'mu') + T(158, 122, '세 줄 중 하나', 'mu');
    return { title: 'MRL — 참조 줄', steps: 3, ms: 1300, rest: 1,
      cap: '4×4 블록 예. `intra_luma_ref_idx` 0·1·2가 그대로 줄 번호이고, 줄마다 위 2 × nTbW개·왼쪽 2 × nTbH개와 모서리 쪽 샘플을 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- 참조 샘플 대체 (8.4.5.2.9) ---------- */
  M.subst = (function () {
    var u = 13, ox = 30, oy = 28, s = '', i;
    var msg = [['점선: 쓸 수 없는', '참조 샘플'], ['① 아래 끝에서 위로', '첫 가용 샘플 찾기'], ['② 그 값을', '아래 끝에 넣기'],
      ['③ 위로 가며', '바로 아래 값 복사'], ['④ 위 줄은', '바로 왼쪽 값 복사']];
    function left(y, c, a) { return R(ox - u, oy + y * u, u, u, c, a); }
    function top(x, c, a) { return R(ox + x * u, oy - u, u, u, c, a); }
    s += R(ox, oy, 4 * u, 4 * u, 'c');
    for (i = -1; i <= 7; i++) { s += top(i, i >= 4 ? 'x' : 'r'); }   // 위 줄 x = −1..7, 오른쪽 위 넷이 없다
    for (i = 0; i <= 7; i++) { s += left(i, i >= 4 ? 'x' : 'r'); }    // 왼쪽 열 y = 0..7, 왼쪽 아래 넷이 없다
    s += left(3, 'A', '1-3') + AR(ox - u - 7, oy + 8 * u - 1, ox - u - 7, oy + 3.5 * u, 'a', only(1));
    s += left(7, 'a', 2);
    for (i = 4; i <= 6; i++) { s += left(i, 'a', 3); }
    s += AR(ox - u - 7, oy + 7.5 * u, ox - u - 7, oy + 4.2 * u, 'a', only(3));
    s += top(3, 'A', only(4));
    for (i = 4; i <= 7; i++) { s += top(i, 'a', 4); }
    s += AR(ox + 3.5 * u, oy - u - 6, ox + 7.9 * u, oy - u - 6, 'a', only(4));
    msg.forEach(function (m, k) { s += T(150, 68, m[0], '', only(k)) + T(150, 88, m[1], '', only(k)); });
    return { title: '참조 샘플 대체', steps: 5, ms: 1300,
      cap: '4×4 블록, refIdx 0 예. 왼쪽 열에 가용 샘플이 없으면 위 줄까지 이어서 찾고, 전부 없으면 모두 1 << ( BitDepth − 1 )로 채운다.',
      svg: SVG(s) };
  })();

  /* ---------- 참조 평활화 [1 2 1] (8.4.5.2.10) ---------- */
  M.smooth = (function () {
    var v = [12, 30, 14, 34, 20, 36, 28], out = [], s = '', i, base = 118, k = 2.3;
    function bx(i) { return 24 + i * 28; }
    for (i = 1; i <= 5; i++) { out[i] = (v[i - 1] + 2 * v[i] + v[i + 1] + 2) >> 2; } // 수식 (328)
    out[6] = v[6];                                                                   // 줄 끝 샘플은 그대로 — 수식 (329)
    s += T(8, 112, '…', 'mu');
    for (i = 0; i < 7; i++) { s += R(bx(i), base - v[i] * k, 22, v[i] * k, 'r'); }
    for (i = 1; i <= 6; i++) { s += R(bx(i) + 6, base - out[i] * k, 10, out[i] * k, 'A', i); }
    for (i = 1; i <= 5; i++) {
      s += G(R(bx(i - 1) - 3, 30, 84, base - 26, 'box', null, ' rx="4"') + T(bx(i - 1) + 11, 24, '1', 'm ac') + T(bx(i) + 11, 24, '2', 'm ac') + T(bx(i + 1) + 11, 24, '1', 'm ac'), only(i));
    }
    s += G(R(bx(6) - 3, 30, 28, base - 26, 'box', null, ' rx="4"') + T(bx(6) + 11, 24, '그대로', 'm ac'), only(6));
    s += R(226, 52, 10, 10, 'r') + T(241, 62, '원래') + R(226, 74, 10, 10, 'A') + T(241, 84, '결과');
    s += T(24, 142, '이웃 셋을 1 : 2 : 1로 평균');
    return { title: '참조 평활화', steps: 7, ms: 800,
      cap: '위 참조 줄의 오른쪽 끝 7개만 그렸다(막대 높이 = 샘플 값). 루마, refIdx 0, 블록 크기 nTbW × nTbH가 32 초과, ISP 아님, PLANAR와 일부 방향 모드(2·34·66 등)일 때만 한다.',
      svg: SVG(s) };
  })();

  /* ---------- 광각 재매핑 (8.4.5.2.7) ---------- */
  M.wide = (function () {
    var u = 12, ox = 26, oy = 36, s = '', i, px = 3, py = 1, ang = 35; // 8×4 블록, 고른 샘플 (3, 1), 모드 67의 intraPredAngle
    var cx = ox + (px + 0.5) * u, cy = oy + (py + 0.5) * u;
    for (i = -1; i <= 15; i++) { s += R(ox + i * u, oy - u, u, u, 'r'); }   // 위 줄 x = −1..refW − 1 (refW = 16)
    for (i = 0; i <= 7; i++) { s += R(ox - u, oy + i * u, u, u, 'r'); }      // 왼쪽 열 y = 0..refH − 1 (refH = 8)
    s += GRID(ox, oy, 8, 4, u, 'c');
    // 모드 2(각 32): 왼쪽 열 p[ −1 ][ x + y + 1 ]
    s += R(ox - u, oy + (px + py + 1) * u, u, u, 'w', only(0));
    s += AR(ox - u / 2, oy + (px + py + 1.5) * u, cx, cy, 'w', only(0));
    s += LN(ox - u / 2, oy + (px + py + 1.5) * u, cx, cy, 'l ld', only(1));
    // 모드 67(각 35): 위 줄, iIdx = ( ( y + 1 ) × 35 ) >> 5, 탭은 p[ x + iIdx − 1 .. x + iIdx + 2 ]
    var t = (py + 1) * ang, iIdx = t >> 5;
    for (i = 0; i < 4; i++) { s += R(ox + (px + iIdx - 1 + i) * u, oy - u, u, u, 'a', only(1)); }
    s += AR(ox + (px + 0.5 + t / 32) * u, oy - u / 2, cx, cy, 'a', only(1));
    s += DOT(ox + (px + 0.5 + t / 32) * u, oy - u / 2, 3, 'dot', only(1));
    s += R(ox + px * u, oy + py * u, u, u, 'A');
    s += T(104, 108, '신호된 모드 2', 'wa', only(0)) + T(104, 126, '왼쪽 아래에서 온다', '', only(0));
    s += T(104, 108, '→ 모드 67 (2 + 65)', 'ac', only(1)) + T(104, 126, '오른쪽 위에서 온다', '', only(1));
    s += T(104, 146, '폭이 높이의 2배인 블록', 'mu');
    return { title: '광각 재매핑', steps: 2, ms: 2000,
      cap: '8×4 블록 예: 신호된 모드 2~7이 67~72로 바뀐다. 높이가 폭의 2배면 반대로 61~66이 −6~−1이 되고, 더 길쭉하면 바뀌는 모드가 늘어난다.',
      svg: SVG(s) };
  })();

  /* ---------- PLANAR (8.4.5.2.11) ---------- */
  M.planar = (function () {
    var u = 16, ox = 36, oy = 34, N = 4, s = '', i, picks = [[0, 0], [2, 1], [3, 3]];
    for (i = -1; i <= N; i++) { s += R(ox + i * u, oy - u, u, u, 'r'); }  // 위 줄 x = −1..nTbW
    for (i = 0; i <= N; i++) { s += R(ox - u, oy + i * u, u, u, 'r'); }   // 왼쪽 열 y = 0..nTbH
    s += GRID(ox, oy, N, N, u, 'c');
    picks.forEach(function (p, k) {
      var x = p[0], y = p[1], g = '', my = oy + (y + 0.5) * u, mx = ox + (x + 0.5) * u;
      // 가로 쌍: p[ −1 ][ y ] × ( nTbW − 1 − x ), p[ nTbW ][ −1 ] × ( x + 1 ) — 세로 쌍: p[ x ][ −1 ] × ( nTbH − 1 − y ), p[ −1 ][ nTbH ] × ( y + 1 )
      g += R(ox - u, oy + y * u, u, u, 'a') + R(ox + N * u, oy - u, u, u, 'a') + R(ox + N * u, oy + y * u, u, u, 'x');
      g += R(ox + x * u, oy - u, u, u, 'w') + R(ox - u, oy + N * u, u, u, 'w') + R(ox + x * u, oy + N * u, u, u, 'x');
      g += LN(ox, my, ox + N * u, my, 'la') + LN(mx, oy, mx, oy + N * u, 'lw');
      g += R(ox + x * u, oy + y * u, u, u, 'A');
      g += T(ox - u / 2, my + 4.5, N - 1 - x, 'm') + T(ox + (N + 0.5) * u, my + 4.5, x + 1, 'm');
      g += T(mx, oy - u / 2 + 4.5, N - 1 - y, 'm') + T(mx, oy + (N + 0.5) * u + 4.5, y + 1, 'm');
      g += T(138, 48, '가로 ' + (N - 1 - x) + ' : ' + (x + 1), 'ac') + T(138, 68, '세로 ' + (N - 1 - y) + ' : ' + (y + 1), 'wa');
      s += G(g, only(k));
    });
    s += T(138, 92, '두 보간값의 평균') + T(138, 118, '점선 칸 = 오른쪽 위·', 'mu') + T(138, 136, '왼쪽 아래 샘플 값', 'mu');
    return { title: 'PLANAR', steps: 3, ms: 1500, rest: 1,
      cap: '4×4 블록 예. 숫자는 그 샘플을 만들 때 네 참조에 붙는 가중치다. 오른쪽·아래에는 실제 샘플이 없어 오른쪽 위·왼쪽 아래 참조 하나씩을 대신 쓴다.',
      svg: SVG(s) };
  })();

  /* ---------- DC (8.4.5.2.12) ---------- */
  M.dc = (function () {
    var u = 13, ax = 28, bx = 132, oy = 44, s = '', i;
    s += T(15, 22, '정사각', 'mu') + T(119, 22, '가로로 긴 블록', 'mu');
    for (i = 0; i < 4; i++) { s += R(ax + i * u, oy - u, u, u, 'a') + R(ax - u, oy + i * u, u, u, 'a'); }
    for (i = 0; i < 8; i++) { s += R(bx + i * u, oy - u, u, u, 'a'); }
    for (i = 0; i < 4; i++) { s += R(bx - u, oy + i * u, u, u, 'r'); }
    s += GRID(ax, oy, 4, 4, u, 'c') + GRID(bx, oy, 8, 4, u, 'c');
    s += R(ax, oy, 4 * u, 4 * u, 'a', 1) + R(bx, oy, 8 * u, 4 * u, 'a', 1);
    s += T(15, 118, '위 + 왼쪽') + T(119, 118, '위쪽만');
    s += T(15, 142, '고른 참조의 평균 하나로 블록을 채운다');
    return { title: 'DC', steps: 2, ms: 1600,
      cap: '4×4와 8×4, refIdx 0 예. 정사각이 아니면 긴 변 쪽 참조만 평균한다(세로로 긴 블록은 왼쪽 열만).',
      svg: SVG(s) };
  })();

  /* ---------- 방향 예측 (8.4.5.2.13) ---------- */
  M.angular = (function () {
    var u = 13, ox = 30, oy = 30, ang = 16, s = '', i, picks = [[0, 0], [0, 2], [2, 2], [3, 3]]; // 모드 60의 intraPredAngle = 16
    for (i = -1; i <= 7; i++) { s += R(ox + i * u, oy - u, u, u, 'r'); }
    for (i = 0; i <= 7; i++) { s += R(ox - u, oy + i * u, u, u, 'r'); }
    s += GRID(ox, oy, 4, 4, u, 'c');
    picks.forEach(function (p, k) {
      var x = p[0], y = p[1], t = (y + 1) * ang, iIdx = t >> 5, iFact = t & 31, g = '', j; // 수식 (342)·(343), refIdx 0
      var lx = ox + (x + 0.5 + t / 32) * u, ly = oy - u / 2;
      // 탭 ref[ x + iIdx + j ] = p[ x + iIdx − 1 + j ][ −1 ]. iFact 0이면 fC[ 0 ] = ( 0, 64, 0, 0 )이라 j = 1 하나만 쓰인다(4×4 모드 60은 fC).
      for (j = 0; j < 4; j++) { if (iFact || j === 1) { g += R(ox + (x + iIdx - 1 + j) * u, oy - u, u, u, 'a'); } }
      g += R(ox + x * u, oy + y * u, u, u, 'A') + AR(lx, ly, ox + (x + 0.5) * u, oy + (y + 0.5) * u, 'a') + DOT(lx, ly, 3, 'dot');
      g += T(150, 92, iFact ? '닿는 곳: 샘플 사이' : '닿는 곳: 샘플 자리') + T(150, 112, iFact ? '→ 이웃 4개를 보간' : '→ 그 샘플 값', 'ac');
      s += G(g, only(k));
    });
    s += T(150, 44, '방향을 거슬러 가면', 'mu') + T(150, 62, '참조 줄에 닿는다', 'mu');
    return { title: '방향 예측', steps: 4, ms: 1400, rest: 2,
      cap: '4×4 루마, 모드 60(한 줄 내려갈 때마다 반 샘플씩 옆으로) 예. 모드 34 미만은 같은 일을 왼쪽 열로 한다. 크로마는 이웃 2개만 보간한다.',
      svg: SVG(s) };
  })();

  /* ---------- MIP (8.4.5.2.2, 8.4.5.2.3, 8.4.5.2.5) ---------- */
  // 8×8: mipSizeId 1 — boundarySize 4, inSize 8, predSize 4, upHor = upVer = 2
  M.mip = (function () {
    var u = 9, ox = 30, oy = 34, rx = 190, s = '', i, x, y, a = '', b = '', c = '', vec = '';
    var msg = ['위 8개 · 왼쪽 8개 참조', '둘씩 평균해 4 + 4개로', '8개 입력에 행렬을 곱해', '4×4 예측을 한 칸 걸러 놓고', '가로로 보간하고', '세로로 보간해 8×8 완성'];
    for (i = 0; i < 8; i++) { s += R(ox + i * u, oy - u, u, u, 'a') + R(ox - u, oy + i * u, u, u, 'a'); }
    s += GRID(ox, oy, 8, 8, u, 'c');
    for (i = 0; i < 4; i++) { s += R(ox + i * 2 * u + 1.5, oy - 2 * u - 3, 2 * u - 3, u - 1, 'A', 1) + R(ox - 2 * u - 3, oy + i * 2 * u + 1.5, u - 1, 2 * u - 3, 'A', 1); }
    for (i = 0; i < 8; i++) { vec += R(116, oy + i * u + 1, u, u - 2, 'A'); }
    s += G(AR(104, 70, 114, 70, '') + vec + AR(127, 70, 137, 70, '') +
      R(139, 56, 36, 28, 'c', null, ' rx="4"') + T(157, 75, '행렬', 'm') + AR(177, 70, 187, 70, ''), 2);
    s += GRID(rx, oy, 8, 8, u, 'c');
    for (y = 0; y < 8; y++) {
      for (x = 0; x < 8; x++) {
        // 드문 자리 ( ( x + 1 ) × 2 − 1, ( y + 1 ) × 2 − 1 ) → 그 행의 나머지(가로 보간) → 나머지 행(세로 보간)
        if (y % 2 === 1 && x % 2 === 1) { a += R(rx + x * u, oy + y * u, u, u, 'A'); }
        else if (y % 2 === 1) { b += R(rx + x * u, oy + y * u, u, u, 'a'); }
        else { c += R(rx + x * u, oy + y * u, u, u, 'a'); }
      }
    }
    s += G(b, 4) + G(c, 5) + G(a, 3);
    msg.forEach(function (m, k) { s += T(9, 134, m, '', only(k)); });
    return { title: 'MIP', steps: 6, ms: 1200,
      cap: '8×8 블록 예(경계 4 + 4개 → 4×4 → 8×8). 블록 크기에 따라 이 개수가 달라진다. 입력에서 첫 값을 빼고 뒤에 다시 더하는 처리, 전치, 클리핑은 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- ISP (7.4.12.5, 8.4.5.1) ---------- */
  // 8×8 CU 수평 분할: NumIntraSubPartitions 4, nH = 8 / 4 = 2
  M.isp = (function () {
    var u = 11, ox = 30, oy = 32, s = '', i, j;
    for (i = -1; i <= 7; i++) { s += R(ox + i * u, oy - u, u, u, 'r'); }
    for (i = 0; i <= 7; i++) { s += R(ox - u, oy + i * u, u, u, 'r'); }
    for (i = 0; i < 4; i++) { s += R(ox, oy + i * 2 * u, 8 * u, 2 * u, 'c'); }
    for (i = 0; i < 4; i++) {
      s += R(ox, oy + i * 2 * u, 8 * u, 2 * u, 'd', i + 1);
      s += R(ox, oy + i * 2 * u, 8 * u, 2 * u, 'a', only(i));
      for (j = 0; j < 8; j++) { s += R(ox + j * u, oy + (i * 2 - 1) * u, u, u, 'w', only(i)); }       // 맞닿은 윗줄
      for (j = 0; j < 2; j++) { s += R(ox - u, oy + (i * 2 + j) * u, u, u, 'w', only(i)); }           // 맞닿은 왼쪽
      s += T(ox + 8 * u + 9, oy + i * 2 * u + 15.5, i, 'm mu');
    }
    s += T(19, 142, '앞 조각의 복원 샘플이 다음 조각의 참조');
    s += R(160, 26, 40, 40, 'c') + LN(170, 26, 170, 66, 'l') + LN(180, 26, 180, 66, 'l') + LN(190, 26, 190, 66, 'l') + T(208, 50, '수직 분할');
    s += R(160, 84, 40, 20, 'c') + LN(160, 94, 200, 94, 'l') + T(208, 92, '4×8·8×4') + T(208, 110, 'CU는 2개');
    return { title: 'ISP', steps: 5, ms: 1100, rest: 2,
      cap: '8×8 CU 수평 분할(8×2 조각 넷) 예. 번호 순서로 같은 모드로 예측·복원한다. 참조는 조각에 맞닿은 부분만 칠했다(실제 참조 줄은 더 길다).',
      svg: SVG(s) };
  })();

  /* ---------- PDPC (8.4.5.2.15) ---------- */
  // PLANAR·DC, 4×4: nScale = ( 2 + 2 − 2 ) >> 2 = 0, wT[ y ] = 32 >> ( ( y << 1 ) >> nScale )
  M.pdpc = (function () {
    var u = 22, ox = 44, oy = 34, nScale = 0, w = [], s = '', x, y, picks = [[0, 0], [1, 0], [1, 2], [3, 3]];
    for (x = 0; x < 4; x++) { w[x] = ((x << 1) >> nScale) > 30 ? 0 : 32 >> ((x << 1) >> nScale); }
    for (x = 0; x < 4; x++) { s += R(ox + x * u, oy - 12, u, 12, 'r') + R(ox - 12, oy + x * u, 12, u, 'r'); }
    for (y = 0; y < 4; y++) {
      for (x = 0; x < 4; x++) {
        s += R(ox + x * u, oy + y * u, u, u, 'c');
        if (w[x] + w[y] > 0) { s += R(ox + x * u, oy + y * u, u, u, 'sh', null, ' style="fill-opacity:' + n1((w[x] + w[y]) / 64 * 0.9) + '"'); }
      }
    }
    s += T(138, 26, '위', 'mu') + T(8, 142, '왼쪽', 'mu');
    for (x = 0; x < 4; x++) { s += T(138, oy + x * u + 15.5, w[x], 'mu') + T(ox + x * u + 11, 142, w[x], 'm mu'); }
    picks.forEach(function (p, k) {
      var px = p[0], py = p[1], g = '';
      g += R(ox + px * u, oy - 12, u, 12, 'w') + R(ox - 12, oy + py * u, 12, u, 'w') + R(ox + px * u, oy + py * u, u, u, 'pk');
      g += T(172, 56, '위 참조 ' + w[py]) + T(172, 76, '왼쪽 참조 ' + w[px]) + T(172, 96, '예측값 ' + (64 - w[px] - w[py]), 'b'); // 수식 (424)
      s += G(g, only(k));
    });
    s += T(172, 120, '(합 64)', 'mu');
    return { title: 'PDPC', steps: 4, ms: 1500, rest: 1,
      cap: 'PLANAR·DC, 4×4 블록 예. 칸이 짙을수록 예측값 대신 위·왼쪽 참조 샘플의 비중이 크다. 오른쪽 숫자는 행마다 위 참조에, 아래 숫자는 열마다 왼쪽 참조에 붙는 가중치다. 방향 모드는 섞는 참조와 범위가 다르다.',
      svg: SVG(s) };
  })();

  /* ---------- CCLM (8.4.5.2.14) ---------- */
  // 4:2:0, 크로마 4×4, INTRA_LT_CCLM, 위·왼쪽 가용: numSampT = numSampL = 4, pickPos = 1, 3
  M.cclm = (function () {
    var lx = 8, cx = 100, oy = 44, s = '', i, gx = 190, gy = 110;
    var msg = ['① 같은 자리 루마를 줄여 맞춘다', '② 이웃 4곳의 (루마, 크로마) 쌍', '③ 작은 둘·큰 둘의 평균을 잇는 직선', '④ 크로마 = a × 루마 + b'];
    var pts = [[15, 20], [30, 34], [55, 52], [70, 70]]; // 루마 순으로 놓은 네 쌍(그림용 값)
    var lo = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2], hi = [(pts[2][0] + pts[3][0]) / 2, (pts[2][1] + pts[3][1]) / 2];
    var a = (hi[1] - lo[1]) / (hi[0] - lo[0]);
    s += T(lx, 18, '복원 루마', 'mu') + T(88, 18, '크로마 블록', 'mu') + T(182, 30, '크로마', 'mu') + T(274, 128, '루마', 'e mu');
    s += GRID(lx, oy, 8, 8, 8, 'c') + AR(74, 76, 86, 76, '');
    for (i = 0; i < 4; i++) { s += R(cx + i * 16, oy - 12, 16, 10, 'r') + R(cx - 12, oy + i * 16, 10, 16, 'r'); }
    s += GRID(cx, oy, 4, 4, 16, 'c');
    // pDsY[ 1 ][ 1 ]: 루마 x = 1..3, y = 2..3의 여섯 샘플 — 수식 (369)
    s += R(lx + 8, oy + 16, 24, 16, 'a', only(0)) + R(cx + 16, oy + 16, 16, 16, 'a', only(0));
    s += R(cx, oy, 64, 64, 'a', 3);
    [1, 3].forEach(function (p) { s += R(cx + p * 16, oy - 12, 16, 10, 'w', 1) + R(cx - 12, oy + p * 16, 10, 16, 'w', 1); });
    s += '<path d="M' + gx + ' 38V' + gy + 'H274" class="mn-ax"/>';
    s += LN(gx + 6, gy - (lo[1] + a * (6 - lo[0])), gx + 80, gy - (lo[1] + a * (80 - lo[0])), 'la', 2);
    pts.forEach(function (p) { s += DOT(gx + p[0], gy - p[1], 3.5, 'dotw', 1); });
    s += DOT(gx + lo[0], gy - lo[1], 4, 'dot', 2) + DOT(gx + hi[0], gy - hi[1], 4, 'dot', 2);
    msg.forEach(function (m, k) { s += T(lx, 146, m, '', only(k)); });
    return { title: 'CCLM', steps: 4, ms: 1600,
      cap: '4:2:0, 크로마 4×4, INTRA_LT_CCLM 예(①은 `sps_chroma_vertical_collocated_flag` = 0일 때의 여섯 샘플). 이웃 쪽 루마도 줄여서 쓰며(CTU 위 경계에 닿은 위 이웃만 한 줄 세 샘플), 점의 값은 그림용이다.',
      svg: SVG(s) };
  })();

  /* ---------- 팔레트 (6.5.3, 7.3.11.5, 7.3.11.6, 7.4.12.6, 8.4.5.3) ---------- */
  // 팔레트는 샘플 16개보다 큰 CU에만 쓰므로(7.3.11.5) 4×8 CU의 위 네 줄, 곧 수평 traverse scan의 첫 16샘플을 그린다.
  // 예측 팔레트 넷 중 재사용 표시가 1인 둘이 현재 팔레트의 0·1번, 새로 받은 하나가 2번 — 수식 (185)
  M.palette = (function () {
    var s = '', i, x, y, u = 22, px = 10, cx = 106, mx = 166, oy = 30;
    var pred = ['a', 'r', 'w', 'c'], reuse = [1, 0, 1, 0], cur = ['a', 'w', 'A'];
    var idx = [[0, 0, 1, 1], [0, 2, 2, 1], [0, 2, 2, 1], [0, 2, 2, 1]]; // idx[ 행 y ][ 열 x ] — 아래 두 줄은 윗줄과 같다
    var msg = ['예측 팔레트: 앞 CU들이 쓴 색', '① 재사용 표시가 1인 색을 앞 번호에', '② 새로 받은 색을 그 뒤 번호에', '③ 샘플마다 색 번호가 정해진다', '④ 윗줄 복사: 윗줄 번호를 그대로'];
    s += T(4, 20, '예측 팔레트', 'mu') + T(cx + 10, 20, '현재 팔레트', 'm mu') + T(mx, 20, '색 번호', 'mu');
    for (i = 0; i < 4; i++) {
      s += R(px, oy + i * 20, 20, 20, pred[i]) + T(px + 34, oy + i * 20 + 15, reuse[i], reuse[i] ? 'm ac' : 'm mu');
    }
    s += AR(56, oy + 10, cx - 3, oy + 10, 'a', only(1)) + AR(56, oy + 50, cx - 3, oy + 31, 'a', only(1));
    for (i = 0; i < 3; i++) {
      s += R(cx, oy + i * 20, 20, 20, 'x') + R(cx, oy + i * 20, 20, 20, cur[i], i < 2 ? 1 : 2) +
        T(cx + 10, oy + i * 20 + 15, i, i === 2 ? 'm in' : 'm b', i < 2 ? 1 : 2);
    }
    s += T(cx + 10, oy + 76, '새 색', 'm ac', only(2));
    s += GRID(mx, oy, 4, 4, u, 'c');
    for (y = 0; y < 4; y++) {
      for (x = 0; x < 4; x++) {
        // 예측 샘플 = 현재 팔레트[ 색 번호 ] — 수식 (438)
        s += R(mx + x * u, oy + y * u, u, u, cur[idx[y][x]], y < 2 ? 3 : 4) +
          T(mx + x * u + 11, oy + y * u + 16, idx[y][x], idx[y][x] === 2 ? 'm in' : 'm b', y < 2 ? 3 : 4);
      }
      // 수평 traverse scan: 짝수 줄은 왼쪽에서 오른쪽, 홀수 줄은 오른쪽에서 왼쪽 — 수식 (25)
      s += T(mx + 4 * u + 5, oy + y * u + 16, y % 2 ? '←' : '→', 'mu', 3);
    }
    s += R(mx - 2, oy - 2, 4 * u + 4, 2 * u + 4, 'box', only(3), ' rx="3"') + R(mx - 2, oy + 2 * u - 2, 4 * u + 4, 2 * u + 4, 'box', only(4), ' rx="3"');
    msg.forEach(function (m, k) { s += T(8, 146, m, '', only(k)); });
    return { title: '팔레트', steps: 5, ms: 1500,
      cap: '폭 4 × 높이 8 CU의 위 네 줄, 수평 traverse scan(`palette_transpose_flag` = 0) 예. 화살표처럼 줄마다 방향을 바꿔 가며 훑는다. 직전 샘플과 같은 방식이 이어지면(같은 번호, 또는 계속 윗줄 복사) `run_copy_flag` 1만 보내고, 방식이 바뀌는 자리에서만 윗줄 복사 여부(`copy_above_palette_indices_flag`)나 번호(`palette_idx_idc`)를 보낸다. 번호 값의 조정, 플래그와 번호를 묶음별로 나눠 보내는 순서, 팔레트에 없는 값을 직접 보내는 escape 샘플은 뺐다.',
      svg: SVG(s) };
  })();

  /* ---------- IBC 참조 범위와 블록 벡터 (7.3.11.1, 7.4.3.4, 7.4.12.5, 8.6.2.1, 8.6.3, 8.7.5.1) ---------- */
  // CtbSizeY 128: IbcBufWidthY = 256 × 128 / 128 = 256, VSize = 64 — 수식 (45)·(47). 칸 하나가 64×64.
  // CTU와 64×64 칸을 모두 쿼드트리로 나눈 경우다. 현재 CU는 현재 CTU의 오른쪽 위 64×64 칸 안(그 칸을 32×32 넷으로 나눈 셋째)에 있다.
  // 버퍼는 타일 안 CTU 줄의 첫 CTU에서 통째로 지워진다(7.3.11.1의 ResetIbcBuf, 수식 (181)) — 그림은 같은 줄에 왼쪽 CTU가 있는 경우다.
  M.ibc = (function () {
    var s = '', ox = 12, oy = 32, U = 40, q = 20, cx = ox + 2 * U;
    var msg = ['복원을 마친 가까운 영역만 참조한다', '블록 벡터가 같은 그림 안을 가리킨다', '그 자리의 샘플을 복사해 예측으로 쓴다'];
    s += T(ox + U, 22, '왼쪽 CTU', 'm mu') + T(cx + U, 22, '현재 CTU', 'm mu');
    // 64×64 칸에 들어설 때 버퍼에서 ( x + IbcBufWidthY / 2 ) % IbcBufWidthY 자리, 곧 왼쪽 CTU의 같은 자리 칸이 지워진다 — 수식 (182)
    s += R(ox, oy, U, U, 'x') + R(ox + U, oy, U, U, 'x') + R(ox, oy + U, U, U, 'a') + R(ox + U, oy + U, U, U, 'a');
    s += R(cx, oy, U, U, 'a') + R(cx, oy + U, U, U, 'x') + R(cx + U, oy + U, U, U, 'x');
    s += R(cx + U, oy, q, q, 'a') + R(cx + U + q, oy, q, q, 'a') + R(cx + U + q, oy + q, q, q, 'x');
    s += R(cx + U, oy + q, q, q, 'w') + R(cx + U, oy + q, q, q, 'A', 2);
    s += LN(cx, oy - 5, cx, oy + 2 * U + 5, 'l');
    // 참조 블록: 왼쪽 CTU의 오른쪽 아래 칸 안 — 블록 전체가 지워지지 않은 자리에 있고, 버퍼의 세로 끝(CTU 높이)을 넘어 감기지 않는다(8.6.2.1의 두 제약)
    s += R(ox + U + 10, oy + U + 10, q, q, 'pk', only(1)) + R(ox + U + 10, oy + U + 10, q, q, 'A', 2);
    s += AR(cx + U + 10, oy + q + 10, ox + U + 22, oy + U + 19, 'a', only(1)) + DOT(cx + U + 10, oy + q + 10, 3, 'dot', only(1));
    s += R(184, 40, 12, 12, 'a') + T(201, 51, '참조 가능') + R(184, 62, 12, 12, 'x') + T(201, 73, '참조 불가') + R(184, 84, 12, 12, 'w') + T(201, 95, '현재 CU');
    msg.forEach(function (m, k) { s += T(8, 146, m, '', only(k)); });
    return { title: 'IBC', steps: 3, ms: 1800, rest: 1,
      cap: 'CTU 128×128을 쿼드트리로 나눈 예(칸 하나가 64×64). 참조 블록은 통째로 참조 가능한 곳에 있어야 한다. 그곳은 현재 CTU에서 이미 복원한 부분과, 같은 타일·같은 CTU 줄의 왼쪽 CTU 중 현재 CTU가 아직 들어서지 않은 칸과 같은 자리의 칸이다. 루프 필터를 거치기 전 샘플을 쓰고, 블록 벡터는 정수 샘플 단위로 적용한다. CTU가 더 작으면 참조 버퍼가 CTU 여러 개 폭이 된다.',
      svg: SVG(s) };
  })();

  (window.MINI_DEFS = window.MINI_DEFS || {}).intra = M;
})();
