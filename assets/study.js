/* 코덱 학습 페이지 공용 동작 — 블록도 렌더·패널·칩 복사·비트스트림 구조·용어 검색.
   코덱별 내용은 각 폴더의 data.js가 window.STUDY로 넘긴다. 작은 그림 장치(mini.js)와 정의가 실린 페이지에서는
   툴의 mini 필드로 그림을 붙인다. file://로 열어도 동작하도록
   fetch·module을 쓰지 않는다. */
(function () {
  'use strict';

  var S = window.STUDY;
  if (!S) { return; }

  var STAGE_IDS = ['partition', 'intra', 'inter', 'transform', 'quant', 'entropy', 'loopfilter', 'refs'];
  // 좁은 화면 세로 흐름의 단계 순서 — 블록도의 위에서 아래, 왼쪽 열(잔차)에서 오른쪽 열(예측) 순이다.
  var FLOW_ORDER = ['entropy', 'partition', 'quant', 'transform', 'intra', 'inter', 'loopfilter', 'refs'];
  var SVGNS = 'http://www.w3.org/2000/svg';
  var NARROW = 980;
  // 이 폭 이하에서는 SVG 블록도 대신 세로 흐름을 보이고, 패널을 누른 단계 바로 밑에 펼친다(CSS와 같은 값).
  var mqFlow = window.matchMedia ? window.matchMedia('(max-width: 720px)') : { matches: false };
  function isFlow() { return mqFlow.matches; }
  function smooth() {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return reduce ? 'auto' : 'smooth';
  }

  /* ---------- 공통 도우미 ---------- */

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // 데이터 문자열의 `...`만 <code>로 바꾼다. 그 밖의 마크업은 받지 않는다.
  // 좁은 화면에서는 'A·B·C'처럼 공백 없이 이어진 긴 나열이 낱말 중간에서 끊기지 않도록 가운뎃점 뒤에 줄바꿈 자리를 둔다.
  function fmt(s) {
    var h = esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
    return isFlow() ? h.replace(/·(?=\S)/g, '·<wbr>') : h;
  }

  function refText(r) {
    return '§' + r[0] + ' ' + r[1] + ' · L' + r[2];
  }

  function chipHTML(r) {
    var t = refText(r);
    return '<button type="button" class="chip" data-copy="' + esc(t) + '" title="누르면 복사">' +
      '<span class="chip-codec">' + esc(S.codecLabel) + '</span>' + esc(t) + '</button>';
  }

  function chipsHTML(refs) {
    if (!refs || !refs.length) { return ''; }
    return '<div class="chips">' + refs.map(chipHTML).join('') + '</div>';
  }

  // 이유는 title(마우스 올림)과 함께, 터치에서도 보이도록 누르면 배지 밑에 펼친다.
  function badgeHTML(reason) {
    if (!reason) { return ''; }
    return '<span class="badge-check" tabindex="0" role="button" aria-expanded="false" title="' + esc(reason) +
      '" data-reason="' + esc(reason) + '">확인 필요</span>';
  }

  function svg(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) { parent.appendChild(n); }
    return n;
  }

  // SVG에는 자동 줄바꿈이 없어 글자 폭을 어림해 직접 나눈다(한글 1em, 그 밖 0.58em).
  function units(str) {
    var u = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      u += (c >= 0x1100) ? 1.0 : (c === 32 ? 0.32 : 0.58);
    }
    return u;
  }

  function wrap(text, maxUnits, maxLines) {
    var words = String(text).split(' ');
    var lines = [];
    var cur = '';
    words.forEach(function (w) {
      var trial = cur ? cur + ' ' + w : w;
      if (units(trial) <= maxUnits || !cur) { cur = trial; } else { lines.push(cur); cur = w; }
    });
    if (cur) { lines.push(cur); }
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length > 1 && units(last + '…') > maxUnits) { last = last.slice(0, -1); }
      lines[maxLines - 1] = last.replace(/[\s·]+$/, '') + '…';
    }
    return lines;
  }

  /* ---------- 머리말·내비 ---------- */

  // 근거 문서 한 건 — 이름·판본, 발행 기구, 공식 출처(있을 때만 링크).
  function docHTML(title, org, url) {
    return esc(title) + (org ? ', ' + esc(org) : '') +
      (url ? ' — <a href="' + esc(url) + '">' + esc(url.replace(/^https?:\/\//, '').replace(/\/$/, '')) + '</a>' : '');
  }

  function renderHead() {
    var g = document.getElementById('guide');
    if (g) {
      g.innerHTML = '근거 문서: ' + docHTML(S.docLabel, S.docOrg, S.docUrl) + '. ' +
        '규격 근거 칩을 누르면 <code>§절 제목 · L행</code> 문자열이 복사됩니다. ' +
        '<code>L행</code>은 작성자가 규격을 md로 변환한 사본의 행 번호라, 그 사본이 없으면 절 번호·제목으로 찾으면 됩니다.';
    }
    var c = document.getElementById('cross-link');
    if (c) {
      if (S.crossLink) {
        c.href = S.crossLink.href;
        // 좁은 내비에서는 짧은 이름(shortLabel)을 보인다.
        c.innerHTML = S.crossLink.shortLabel ?
          '<span class="nl">' + esc(S.crossLink.label) + '</span><span class="ns" aria-hidden="true">' + esc(S.crossLink.shortLabel) + '</span>' :
          esc(S.crossLink.label);
        c.setAttribute('aria-label', S.crossLink.label);
      } else { c.remove(); }
    }
  }

  /* ---------- 블록도 ---------- */

  // 두 페이지가 같은 자리를 쓰도록 배치를 여기서 고정한다.
  var W = 640, M = 16, COLW = 296;
  var LAYOUT = {
    bitstream: { x: M, y: 12, w: W - 2 * M, h: 40, plain: true },
    entropy: { x: M, y: 70, w: W - 2 * M, h: 72 },
    partition: { x: M, y: 160, w: W - 2 * M, h: 72 },
    quant: { x: M, y: 250, w: COLW, h: 72 },
    intra: { x: W - M - COLW, y: 250, w: COLW, h: 72 },
    transform: { x: M, y: 340, w: COLW, h: 72 },
    inter: { x: W - M - COLW, y: 340, w: COLW, h: 72 },
    recon: { x: M, y: 430, w: W - 2 * M, h: 38, plain: true },
    loopfilter: { x: M, y: 486, w: W - 2 * M, h: 120 },
    refs: { x: M, y: 624, w: W - 2 * M, h: 72 },
    output: { x: 200, y: 714, w: 240, h: 34, plain: true }
  };
  var H = 760;

  function arrow(g, pts) {
    var d = 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L');
    svg('path', { d: d, 'class': 'flow' }, g);
    var a = pts[pts.length - 2], b = pts[pts.length - 1];
    var ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    var s = 6;
    var p1 = [b[0] - s * Math.cos(ang - 0.45), b[1] - s * Math.sin(ang - 0.45)];
    var p2 = [b[0] - s * Math.cos(ang + 0.45), b[1] - s * Math.sin(ang + 0.45)];
    svg('path', { d: 'M' + b[0] + ' ' + b[1] + ' L' + p1[0] + ' ' + p1[1] + ' L' + p2[0] + ' ' + p2[1] + ' Z', 'class': 'flow-head' }, g);
  }

  function text(g, x, y, str, cls, anchor) {
    var t = svg('text', { x: x, y: y, 'class': cls }, g);
    if (anchor) { t.setAttribute('text-anchor', anchor); }
    t.textContent = str;
    return t;
  }

  function plainBox(g, box, label) {
    svg('rect', { x: box.x, y: box.y, width: box.w, height: box.h, rx: 8, 'class': 'plain-box' }, g);
    text(g, box.x + box.w / 2, box.y + box.h / 2 + 4.5, label, 'plain-text', 'middle');
  }

  function stageBlock(root, id) {
    var st = S.stages[id];
    var box = LAYOUT[id];
    var g = svg('g', { 'class': 'blk', tabindex: '0', role: 'button', 'data-stage': id, id: 'blk-' + id,
      'aria-label': st.title + ' — 상세 보기' }, root);
    svg('rect', { x: box.x, y: box.y, width: box.w, height: box.h, rx: 9, 'class': 'blk-box' }, g);
    text(g, box.x + 12, box.y + 22, st.title, 'blk-title');
    text(g, box.x + box.w - 10, box.y + 19, '#' + id, 'blk-anchor', 'end');
    if (id === 'loopfilter') {
      drawChain(g, box, st);
    } else {
      var maxU = (box.w - 24) / 12.5;
      var lines = wrap((st.short || []).join(' · '), maxU, 2);
      lines.forEach(function (ln, i) { text(g, box.x + 12, box.y + 43 + i * 17, ln, 'blk-sub'); });
    }
    return g;
  }

  function drawChain(g, box, st) {
    var steps = st.chain || [];
    var n = steps.length;
    var gap = 14;
    var innerX = box.x + 12, innerW = box.w - 24;
    var sw = (innerW - gap * (n - 1)) / n;
    var sy = box.y + 34, sh = 52;
    steps.forEach(function (label, i) {
      var sx = innerX + i * (sw + gap);
      svg('rect', { x: sx, y: sy, width: sw, height: sh, rx: 6, 'class': 'step-box' }, g);
      text(g, sx + 7, sy + 15, String(i + 1), 'step-num');
      var lines = wrap(label, (sw - 12) / 12, 2);
      lines.forEach(function (ln, k) { text(g, sx + sw / 2, sy + 30 + k * 14, ln, 'step-label', 'middle'); });
      if (i < n - 1) { arrow(g, [[sx + sw + 1, sy + sh / 2], [sx + sw + gap - 1, sy + sh / 2]]); }
    });
    if (st.chainNote) {
      var lines2 = wrap(st.chainNote, (innerW) / 11.5, 1);
      text(g, innerX, box.y + box.h - 12, lines2[0], 'blk-sub');
    }
  }

  function renderDiagram() {
    var host = document.getElementById('diagram');
    if (!host) { return; }
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'group', 'aria-label': S.codecLabel + ' 디코더 블록도' });
    host.appendChild(root);
    var flows = svg('g', {}, root);

    var bs = svg('g', { 'class': 'blk', tabindex: '0', role: 'link', 'data-link': 'bitstream', 'aria-label': '비트스트림 구조로 이동' }, root);
    plainBox(bs, LAYOUT.bitstream, S.inputLabel || '비트스트림 입력');
    plainBox(root, LAYOUT.recon, S.reconLabel || '복원 = 예측 + 잔차');
    plainBox(root, LAYOUT.output, S.outputLabel || '출력');

    STAGE_IDS.forEach(function (id) { stageBlock(root, id); });

    var cx = W / 2;
    var lc = M + COLW / 2, rc = W - M - COLW / 2;
    arrow(flows, [[cx, 52], [cx, 70]]);
    arrow(flows, [[cx, 142], [cx, 160]]);
    arrow(flows, [[lc, 232], [lc, 250]]);
    arrow(flows, [[rc, 232], [rc, 250]]);
    arrow(flows, [[lc, 322], [lc, 340]]);
    arrow(flows, [[lc, 412], [lc, 430]]);
    // 인트라·인터 예측은 두 열 사이 통로로 복원 단계에 합류한다.
    svg('path', { d: 'M' + (W - M - COLW) + ' 286 L' + cx + ' 286 M' + (W - M - COLW) + ' 376 L' + cx + ' 376', 'class': 'flow' }, flows);
    arrow(flows, [[cx, 286], [cx, 430]]);
    text(flows, lc + 8, 425, '잔차', 'flow-label');
    text(flows, cx + 6, 425, '예측', 'flow-label');
    arrow(flows, [[cx, 468], [cx, 486]]);
    arrow(flows, [[cx, 606], [cx, 624]]);
    arrow(flows, [[cx, 696], [cx, 714]]);
    // 참조 프레임에서 인터 예측으로 되돌아가는 경로.
    arrow(flows, [[W - M, 660], [W - 5, 660], [W - 5, 376], [W - M + 1, 376]]);

    root.addEventListener('click', function (e) {
      var g = e.target.closest('.blk');
      if (!g) { return; }
      activate(g, true);
    });
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') { return; }
      var g = e.target.closest('.blk');
      if (!g) { return; }
      e.preventDefault();
      activate(g, true);
    });
  }

  function activate(g, user) {
    if (g.getAttribute('data-link')) {
      location.hash = g.getAttribute('data-link');
      return;
    }
    selectStage(g.getAttribute('data-stage'), user);
  }

  /* ---------- 좁은 화면 세로 흐름 ---------- */

  // SVG 블록도는 폭에 맞춰 줄어 글자가 작아지므로, 좁은 화면에서는 같은 데이터를 HTML 세로 흐름으로 보인다.
  // 단계 버튼을 누르면 패널(#panel)을 그 단계 바로 밑으로 옮겨 펼친다(아코디언).
  function flowItemHTML(id) {
    var st = S.stages[id];
    var h = '<div class="fl-item" data-stage="' + esc(id) + '">' +
      '<button type="button" class="fl-btn" aria-expanded="false" data-stage="' + esc(id) + '">' +
      '<span class="fl-head"><span class="fl-title">' + esc(st.title) + '</span>' +
      '<span class="fl-anchor">#' + esc(id) + '</span><span class="fl-chev" aria-hidden="true"></span></span>';
    // 가운뎃점 앞은 줄을 바꾸지 않아 줄 머리에 '·'가 오지 않게 한다.
    if (id !== 'loopfilter') { h += '<span class="fl-short">' + esc((st.short || []).join(' · ')) + '</span>'; }
    h += '</button>';
    // 루프 필터 적용 순서는 버튼(펼치면 내비 밑에 붙는 머리) 밖에 두어, 펼친 뒤에도 붙는 머리가 낮게 유지되게 한다.
    if (id === 'loopfilter') {
      h += '<div class="fl-extra"><ol class="fl-chain" aria-label="적용 순서">' + (st.chain || []).map(function (s, i) {
        return '<li class="fl-step"><span class="fl-step-no" aria-hidden="true">' + (i + 1) + '</span>' + esc(s) + '</li>';
      }).join('') + '</ol>';
      if (st.chainNote) { h += '<p class="fl-note">' + esc(st.chainNote) + '</p>'; }
      h += '</div>';
    }
    return h + '<div class="fl-slot"></div></div>';
  }

  function renderFlow() {
    var host = document.getElementById('diagram');
    if (!host) { return; }
    var arrowH = '<div class="fl-arrow" aria-hidden="true"></div>';
    var h = '<p class="fl-hint">단계를 누르면 바로 밑에 그 단계의 설명이 펼쳐집니다. 위에서 아래가 복호 순서이고, 루프 필터 안 번호는 적용 순서입니다.</p>';
    h += '<a class="fl-plain fl-link" href="#bitstream">' + esc(S.inputLabel || '비트스트림 입력') + '</a>' + arrowH;
    h += flowItemHTML('entropy') + arrowH + flowItemHTML('partition') + arrowH;
    h += '<div class="fl-split">' +
      '<div class="fl-lane"><div class="fl-lane-label">잔차</div>' + flowItemHTML('quant') + arrowH + flowItemHTML('transform') + '</div>' +
      '<div class="fl-lane"><div class="fl-lane-label">예측</div>' + flowItemHTML('intra') + flowItemHTML('inter') +
      '<div class="fl-back">↺ ' + esc(S.stages.refs.title) + ' → ' + esc(S.stages.inter.title) + '</div></div>' +
      '</div>' + arrowH;
    h += '<div class="fl-plain">' + esc(S.reconLabel || '복원 = 예측 + 잔차') + '</div>' + arrowH;
    h += flowItemHTML('loopfilter') + arrowH + flowItemHTML('refs') + arrowH;
    h += '<div class="fl-plain">' + esc(S.outputLabel || '출력') + '</div>';
    var flow = document.createElement('div');
    flow.className = 'fl-wrap';
    flow.id = 'flow';
    flow.innerHTML = h;
    host.parentNode.insertBefore(flow, host.nextSibling);

    flow.addEventListener('click', function (e) {
      var b = e.target.closest('.fl-btn, .fl-extra');
      if (!b) { return; }
      var id = b.closest('.fl-item').getAttribute('data-stage');
      // 적용 순서 줄은 접혀 있을 때만 여는 데 쓰고, 펼친 뒤에는 읽는 내용이라 눌러도 접지 않는다.
      if (current === id) { if (b.classList.contains('fl-btn')) { closeStage(); } }
      else { selectStage(id, true); }
    });

    var bar = document.createElement('div');
    bar.className = 'fl-bar';
    bar.id = 'fl-bar';
    bar.hidden = true;
    bar.innerHTML =
      '<button type="button" class="fl-nb" data-act="prev"><span class="fl-nb-k">‹ 이전</span><span class="fl-nb-t"></span></button>' +
      '<button type="button" class="fl-close" data-act="close">닫기</button>' +
      '<button type="button" class="fl-nb fl-nb-next" data-act="next"><span class="fl-nb-k">다음 ›</span><span class="fl-nb-t"></span></button>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || b.disabled) { return; }
      var act = b.getAttribute('data-act');
      if (act === 'close') { closeStage(); return; }
      var i = FLOW_ORDER.indexOf(current) + (act === 'next' ? 1 : -1);
      if (i >= 0 && i < FLOW_ORDER.length) { selectStage(FLOW_ORDER[i], true); }
    });

    if (mqFlow.addEventListener) { mqFlow.addEventListener('change', onFlowChange); }
    else if (mqFlow.addListener) { mqFlow.addListener(onFlowChange); }
  }

  function flowItem(id) {
    return document.querySelector('.fl-item[data-stage="' + id + '"]');
  }

  // 열린 단계가 화면에 보일 때만 아래 고정 바(이전·닫기·다음)를 띄운다.
  var barIO = null;
  var openVisible = false;
  function updateBar() {
    var bar = document.getElementById('fl-bar');
    if (!bar) { return; }
    var on = isFlow() && !!current && openVisible;
    bar.hidden = !on;
    document.body.classList.toggle('flbar-on', on);
    if (!current) { return; }
    var i = FLOW_ORDER.indexOf(current);
    var prev = FLOW_ORDER[i - 1], next = FLOW_ORDER[i + 1];
    var bp = bar.querySelector('[data-act="prev"]'), bn = bar.querySelector('[data-act="next"]');
    bp.disabled = !prev;
    bn.disabled = !next;
    bp.querySelector('.fl-nb-t').textContent = prev ? S.stages[prev].title : '처음 단계';
    bn.querySelector('.fl-nb-t').textContent = next ? S.stages[next].title : '마지막 단계';
    bp.setAttribute('aria-label', prev ? '이전 단계: ' + S.stages[prev].title : '이전 단계 없음');
    bn.setAttribute('aria-label', next ? '다음 단계: ' + S.stages[next].title : '다음 단계 없음');
    bar.querySelector('[data-act="close"]').setAttribute('aria-label', S.stages[current].title + ' 설명 닫기');
  }

  function watchOpen() {
    if (barIO) { barIO.disconnect(); barIO = null; }
    openVisible = false;
    var it = current && isFlow() ? flowItem(current) : null;
    if (it && window.IntersectionObserver) {
      barIO = new IntersectionObserver(function (es) {
        openVisible = es[es.length - 1].isIntersecting;
        updateBar();
      });
      barIO.observe(it);
    } else {
      openVisible = !!it;
    }
    updateBar();
  }

  var panelEmptyHTML = null;

  // 패널을 좁은 화면이면 열린 단계 밑에, 넓은 화면이면 블록도 옆 자리에 둔다.
  function placePanel() {
    var panel = document.getElementById('panel');
    var grid = document.querySelector('.map-grid');
    if (!panel || !grid) { return; }
    var it = isFlow() && current ? flowItem(current) : null;
    var dest = it ? it.querySelector('.fl-slot') : grid;
    if (panel.parentNode !== dest) { dest.appendChild(panel); }
    Array.prototype.forEach.call(document.querySelectorAll('.fl-item'), function (el) {
      var on = !!current && el.getAttribute('data-stage') === current;
      el.classList.toggle('open', on);
      el.querySelector('.fl-btn').setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    watchOpen();
  }

  function onFlowChange() {
    placePanel();
  }

  function scrollToItem(id, behavior) {
    var it = flowItem(id);
    if (it) { it.scrollIntoView({ behavior: behavior || 'auto', block: 'start' }); }
  }

  function closeStage() {
    var was = current;
    current = null;
    Array.prototype.forEach.call(document.querySelectorAll('svg .blk'), function (b) {
      b.classList.remove('sel');
      if (b.getAttribute('data-stage')) { b.setAttribute('aria-pressed', 'false'); }
    });
    var panel = document.getElementById('panel');
    haltMinis();
    if (panel && panelEmptyHTML !== null) { panel.innerHTML = panelEmptyHTML; }
    placePanel();
    if (history.replaceState) { history.replaceState(null, '', '#map'); }
    // 길게 읽다 닫으면 단계 머리가 화면 위로 나가 있으므로 되돌린다.
    var it = was ? flowItem(was) : null;
    var nav = document.querySelector('.topnav');
    var navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
    if (it && it.getBoundingClientRect().top < navBottom) { scrollToItem(was, 'auto'); }
    if (it) { it.querySelector('.fl-btn').focus({ preventScroll: true }); }
  }

  /* ---------- 패널 ---------- */

  // 툴에 mini: '키' 또는 ['키', …]가 있고 그 단계의 작은 그림 정의가 실려 있으면(mini.js·{stage}.mini.js) 이름 바로 밑,
  // 설명보다 먼저 그림을 둔다. 그림 줄과 글(.mn-text)을 .mn-split으로 묶어 폭이 되면 그림이 글 왼쪽에 온다(mini.css).
  function toolHTML(t, stageId) {
    var mini = window.Mini && t.mini ? window.Mini.html(t.mini, stageId, fmt) : '';
    var h = '<div class="tool">';
    h += '<div>' + (t.step ? '<span class="step-no">' + esc(t.step) + '</span>' : '') +
      '<span class="tool-name">' + fmt(t.name) + '</span>' +
      (t.ko ? '<span class="tool-ko">' + fmt(t.ko) + '</span>' : '') + badgeHTML(t.check) + '</div>';
    if (mini) { h += '<div class="mn-split">' + mini + '<div class="mn-text">'; }
    h += '<p>' + fmt(t.desc) + '</p>';
    h += chipsHTML(t.refs);
    if (mini) { h += '</div></div>'; }
    h += '</div>';
    return h;
  }

  function panelHTML(id) {
    var st = S.stages[id];
    var h = '<div class="stage-anchor">#' + esc(id) + '</div><h3>' + esc(st.title) + '</h3>';
    // 툴 카드가 있는 단계만 카드로 가는 링크를 둔다(data.js의 card 필드).
    if (st.card) {
      h += '<p class="card-link-row"><a class="card-link" href="' + esc(st.card.href) + '">' + esc(st.card.label) + '</a></p>';
    }
    if (st.concept) {
      h += '<h4 class="sec-label">이 단계가 하는 일</h4><p class="concept">' + fmt(st.concept) + '</p>';
    }
    h += '<h4 class="sec-label">' + esc(S.codecLabel) + '의 툴' + (st.ordered ? ' (적용 순서대로)' : '') + '</h4>';
    h += st.tools.map(function (t) { return toolHTML(t, id); }).join('');
    if (st.ecm) {
      h += '<h4 class="sec-label">ECM에서 더해진 것</h4><p class="ecm">' + fmt(st.ecm) + '</p>';
    }
    if (st.vvc) {
      h += '<h4 class="sec-label">VVC 대응</h4><div class="vvc-map">';
      h += '<div class="vm-names">' + fmt(st.vvc.names) + badgeHTML(st.vvc.check) + '</div>';
      h += '<p>' + fmt(st.vvc.diff) + '</p>';
      h += '<a href="../vvc/index.html#' + esc(id) + '">VVC 쪽 설명 보기 →</a></div>';
    }
    return h;
  }

  var current = null;

  // 패널의 작은 그림은 패널을 채울 때 돌리고, 패널을 비우거나 다른 단계로 바꾸기 전에 멈춘다(접힌 단계에서는 타이머가 없다).
  var stopMinis = null;
  function haltMinis() {
    if (stopMinis) { stopMinis(); stopMinis = null; }
  }

  function selectStage(id, user) {
    if (STAGE_IDS.indexOf(id) < 0) { return; }
    current = id;
    Array.prototype.forEach.call(document.querySelectorAll('svg .blk'), function (b) {
      var on = b.getAttribute('data-stage') === id;
      b.classList.toggle('sel', on);
      if (b.getAttribute('data-stage')) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    });
    var panel = document.getElementById('panel');
    if (panelEmptyHTML === null) { panelEmptyHTML = panel.innerHTML; }
    haltMinis();
    panel.innerHTML = panelHTML(id);
    panel.scrollTop = 0;
    placePanel();
    if (window.Mini) { stopMinis = window.Mini.run(panel); }
    if (user) {
      if (history.replaceState) { history.replaceState(null, '', '#' + id); }
      if (isFlow()) { scrollToItem(id, smooth()); }
      else if (window.innerWidth < NARROW) { panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
  }

  /* ---------- 비트스트림 구조 ---------- */

  function nodeHTML(n) {
    var h = '<div class="bs-node"><div class="bs-name">' + fmt(n.name) + badgeHTML(n.check) + '</div>';
    if (n.desc) { h += '<div class="bs-desc">' + fmt(n.desc) + '</div>'; }
    h += chipsHTML(n.refs);
    if (n.children && n.children.length) {
      h += '<div class="bs-children' + (n.cols ? ' cols' : '') + '">' + n.children.map(nodeHTML).join('') + '</div>';
    }
    return h + '</div>';
  }

  function tableHTML(t) {
    var hasRefs = t.rows.some(function (r) { return r.refs && r.refs.length; });
    var cols = t.columns.slice();
    if (hasRefs) { cols.push('근거'); }
    var h = '<div class="table-wrap"><table class="data"><thead><tr>' +
      cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    t.rows.forEach(function (r) {
      h += '<tr>';
      r.cells.forEach(function (c, i) {
        var cls = (t.monoCols && t.monoCols.indexOf(i) >= 0) ? ' class="mono"' : '';
        h += '<td' + cls + ' data-label="' + esc(t.columns[i]) + '">' + fmt(c) + (i === 0 ? badgeHTML(r.check) : '') + '</td>';
      });
      if (hasRefs) { h += '<td data-label="근거">' + chipsHTML(r.refs) + '</td>'; }
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }

  function renderBitstream() {
    var host = document.getElementById('bitstream-body');
    if (!host || !S.bitstream) { return; }
    var h = '';
    S.bitstream.blocks.forEach(function (b) {
      if (b.title) { h += '<h3 class="subhead">' + esc(b.title) + '</h3>'; }
      if (b.kind === 'para') { h += '<p class="bs-intro">' + fmt(b.text) + '</p>'; }
      if (b.kind === 'tree') { h += '<div class="bs-tree">' + b.nodes.map(nodeHTML).join('') + '</div>'; }
      if (b.kind === 'table') { h += tableHTML(b); }
      if (b.kind === 'list') {
        h += '<ul class="note-list">' + b.items.map(function (it) {
          return '<li><b>' + fmt(it.name) + '</b>' + badgeHTML(it.check) + ' — ' + fmt(it.desc) + chipsHTML(it.refs) + '</li>';
        }).join('') + '</ul>';
      }
      if (b.kind === 'link') { h += '<p><a href="' + esc(b.href) + '">' + esc(b.label) + '</a></p>'; }
    });
    host.innerHTML = h;
  }

  /* ---------- 용어표 ---------- */

  function renderTerms() {
    var host = document.getElementById('terms-body');
    if (!host || !S.terms) { return; }
    var T = S.terms;
    var h = '<p class="terms-note">' + fmt(T.note) + (T.refAll ? ' ' + chipHTML(T.refAll) : '') + '</p>';
    h += '<div class="search-row"><label for="term-q" class="count">검색</label>' +
      '<input id="term-q" type="search" placeholder="용어·풀이로 거르기 (예: CDF, 슬롯, slice)" autocomplete="off">' +
      '<span class="count" id="term-count"></span></div>';
    h += '<div class="table-wrap"><table class="data" id="term-table"><thead><tr>' +
      T.columns.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    T.rows.forEach(function (r) {
      h += '<tr>';
      r.cells.forEach(function (c, i) {
        var body = fmt(c);
        var linkable = T.linkCol === i && T.linkHref && c && c.charAt(0) !== '—' && c.indexOf('없음') !== 0;
        if (linkable) { body = '<a href="' + esc(T.linkHref) + '">' + body + '</a>'; }
        h += '<td data-label="' + esc(T.columns[i]) + '"' + (i === 0 ? ' class="mono"' : '') + '>' + body + (i === 0 ? badgeHTML(r.check) : '') + '</td>';
      });
      h += '</tr>';
    });
    h += '</tbody></table></div>';
    host.innerHTML = h;

    var q = document.getElementById('term-q');
    var rows = Array.prototype.slice.call(host.querySelectorAll('tbody tr'));
    var count = document.getElementById('term-count');
    function apply() {
      var v = q.value.trim().toLowerCase();
      var shown = 0;
      rows.forEach(function (tr) {
        var on = !v || tr.textContent.toLowerCase().indexOf(v) >= 0;
        tr.hidden = !on;
        if (on) { shown++; }
      });
      count.textContent = shown + ' / ' + rows.length + '개';
    }
    q.addEventListener('input', apply);
    apply();
  }

  /* ---------- 복사 ---------- */

  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) { return; }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1600);
  }

  function fallbackCopy(str) {
    var ta = document.createElement('textarea');
    ta.value = str;
    // 16px 미만이면 iOS가 포커스 때 화면을 확대하고, readonly면 iOS가 선택을 막는다.
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;';
    document.body.appendChild(ta);
    var ok = false;
    try {
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, str.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  // 자동 복사가 모두 막히면 문자열을 선택된 입력란으로 보여 길게 눌러 복사하게 한다.
  function copyBox(str) {
    var box = document.getElementById('copybox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'copybox';
      box.className = 'copybox';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', '복사할 문자열');
      box.innerHTML = '<p class="copybox-msg">자동 복사가 막혔습니다. 아래 글자를 길게 눌러(또는 Ctrl+C) 복사하세요.</p>' +
        '<div class="copybox-row"><textarea readonly rows="2" class="copybox-in" aria-label="복사할 문자열"></textarea>' +
        '<button type="button" class="copybox-close">닫기</button></div>';
      document.body.appendChild(box);
      box.querySelector('.copybox-close').addEventListener('click', function () { box.classList.remove('show'); });
    }
    var inp = box.querySelector('.copybox-in');
    inp.value = str;
    box.classList.add('show');
    inp.focus({ preventScroll: true });
    inp.select();
  }

  function copied(chip, str) {
    toast('복사됨: ' + str);
    if (!chip) { return; }
    chip.classList.add('copied');
    setTimeout(function () { chip.classList.remove('copied'); }, 1200);
  }

  function copy(str, chip) {
    // file://·비보안 맥락에서는 Clipboard API가 없거나 거절되므로 execCommand, 그다음 수동 복사 상자로 넘어간다.
    function fallback() {
      if (fallbackCopy(str)) { copied(chip, str); } else { copyBox(str); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext !== false) {
      navigator.clipboard.writeText(str).then(function () { copied(chip, str); }, fallback);
    } else {
      fallback();
    }
  }

  function toggleReason(bd) {
    var nx = bd.nextElementSibling;
    if (nx && nx.classList.contains('badge-reason')) {
      nx.remove();
      bd.setAttribute('aria-expanded', 'false');
      return;
    }
    var r = document.createElement('span');
    r.className = 'badge-reason';
    r.textContent = bd.getAttribute('data-reason');
    bd.parentNode.insertBefore(r, bd.nextSibling);
    bd.setAttribute('aria-expanded', 'true');
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest) { return; }
    var c = e.target.closest('.chip');
    if (c) { copy(c.getAttribute('data-copy'), c); return; }
    var bd = e.target.closest('.badge-check[data-reason]');
    if (bd) { toggleReason(bd); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') { return; }
    var bd = e.target.closest && e.target.closest('.badge-check[data-reason]');
    if (bd) { e.preventDefault(); toggleReason(bd); }
  });

  /* ---------- hash 진입 ---------- */

  function fromHash(initial) {
    var id = decodeURIComponent((location.hash || '').slice(1));
    if (STAGE_IDS.indexOf(id) >= 0) {
      selectStage(id, false);
      var target = isFlow() ? flowItem(id) :
        (window.innerWidth < NARROW ? document.getElementById('panel') : document.getElementById('map'));
      if (target) { target.scrollIntoView({ block: 'start' }); }
      return;
    }
    if (initial && id) {
      var el = document.getElementById(id);
      if (el) { el.scrollIntoView({ block: 'start' }); }
    }
  }

  renderHead();
  renderDiagram();
  renderFlow();
  renderBitstream();
  renderTerms();
  fromHash(true);
  window.addEventListener('hashchange', function () { fromHash(false); });
})();
