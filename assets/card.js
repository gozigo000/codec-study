/* 툴 카드 페이지 공용 동작 — 한 단계의 툴을 다섯 부분(한눈에·개념 그림·규격 추적·VVC 대응·확인 문제)으로 보인다.
   페이지마다 읽는 것: window.STUDY(그 코덱 전체 지도 data.js — 단계 이름과 카드 경로), window.CARD(카드 데이터),
   window.CARD_FIG(그림 엔진, 있으면). refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이며
   문서 키가 없으면 그 코덱 규격서다. 문서 키가 첨부 파일(docs의 file: true)을 가리키면 refs는
   [그 파일을 가리키는 규격 절, 파일 안 header 이름, 파일 행, 그 행의 표 이름, 문서 키]이고 칩은 `파일 · header · L행`으로 보이고 복사된다.
   한눈에(overview)는 단계 줄(chain) 대신 또는 함께 구문 갈래 나무(tree)와 툴 묶음(groups — 툴마다 앵커 id)을 쓸 수 있고,
   규격 추적(trace)은 filters가 있으면 항목의 tags로 거르는 단추 줄을 둔다.
   file://로 열어도 동작하도록 fetch·module을 쓰지 않는다. */
(function () {
  'use strict';

  var S = window.STUDY || { stages: {} };
  var C = window.CARD;
  if (!C) { return; }

  // 단계 이동 줄의 순서 — 분할부터 복호 흐름을 따라간다(역양자화가 역변환 앞, 전체 지도의 잔차 줄과 같은 차례).
  var STAGE_ORDER = ['partition', 'intra', 'inter', 'quant', 'transform', 'loopfilter', 'refs', 'entropy'];
  // 규격 추적 패널은 표 옆에 둘 폭(980px)이 안 되면 고른 행 바로 밑에 펼친다(card.css와 같은 값).
  var mqNarrow = window.matchMedia ? window.matchMedia('(max-width: 979px)') : { matches: false };
  function narrow() { return mqNarrow.matches; }

  /* ---------- 공통 도우미 ---------- */

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // 데이터 문자열의 `...`만 <code>로 바꾼다. 긴 영문 구문 이름은 밑줄 뒤에서 줄을 바꿀 수 있게 한다.
  function fmt(s) {
    return esc(s).replace(/`([^`]+)`/g, function (m, c) { return '<code>' + c.replace(/_/g, '_<wbr>') + '</code>'; })
      .replace(/·(?=\S)/g, '·<wbr>');
  }

  // 구문·변수 이름 하나를 <code>로 — 좁은 화면에서 밑줄 뒤에서 줄을 바꿀 수 있다.
  function codeName(n) { return '<code>' + esc(n).replace(/_/g, '_<wbr>') + '</code>'; }

  function docOf(r) {
    var key = r[4];
    if (key && C.docs && C.docs[key]) { return C.docs[key]; }
    return { label: C.codecLabel, title: C.docLabel };
  }

  function refText(r) {
    if (docOf(r).file) { return r[1] + ' · L' + r[2]; }
    return '§' + r[0] + ' ' + r[1] + ' · L' + r[2];
  }

  function chipHTML(r) {
    var t = refText(r);
    var d = docOf(r);
    var copyText = d.file ? d.label + ' · ' + t : t;
    return '<button type="button" class="chip" data-copy="' + esc(copyText) + '" title="누르면 복사 — ' + esc(d.title) + '">' +
      '<span class="chip-codec">' + esc(d.label) + '</span>' + esc(t) + '</button>';
  }

  function chipsHTML(refs) {
    if (!refs || !refs.length) { return ''; }
    return '<div class="chips">' + refs.map(chipHTML).join('') + '</div>';
  }

  function badgeHTML(reason) {
    if (!reason) { return ''; }
    return '<span class="badge-check" tabindex="0" role="button" aria-expanded="false" title="' + esc(reason) +
      '" data-reason="' + esc(reason) + '">확인 필요</span>';
  }

  var kit = { esc: esc, fmt: fmt, chipHTML: chipHTML, chipsHTML: chipsHTML, badgeHTML: badgeHTML };
  window.CardKit = kit;

  function $(id) { return document.getElementById(id); }

  /* ---------- 머리말·단계 이동 ---------- */

  // 근거 문서 한 건 — 이름·판본, 발행 기구, 공식 출처(있을 때만 링크).
  function docHTML(title, org, url) {
    return esc(title) + (org ? ', ' + esc(org) : '') +
      (url ? ' — <a href="' + esc(url) + '">' + esc(url.replace(/^https?:\/\//, '').replace(/\/$/, '')) + '</a>' : '');
  }

  function renderHead() {
    var g = $('guide');
    if (g) {
      // 그 코덱 규격서 다음에 이 카드가 함께 쓰는 문서(docs)를 쓰임새(role)와 함께 적는다.
      var docs = C.docs ? Object.keys(C.docs).map(function (k) { return C.docs[k]; }) : [];
      var files = docs.filter(function (d) { return d.file; });
      g.innerHTML = '근거 문서: ' + docHTML(C.docLabel, C.docOrg, C.docUrl) +
        docs.map(function (d) { return ' · ' + esc(d.role || d.label) + ': ' + docHTML(d.title, d.org, d.url); }).join('') + '. ' +
        '규격 근거 칩을 누르면 <code>§절 제목 · L행</code> 문자열이 복사됩니다' +
        (files.length ? '(첨부 표의 칩은 <code>파일 · header 이름 · L행</code>)' : '') + '. ' +
        (docs.length ? '다른 문서의 칩은 칩 머리의 이름으로 구분합니다. ' : '') +
        '<code>L행</code>은 작성자가 규격을 md로 변환한 사본의 행 번호라, 그 사본이 없으면 절 번호·제목으로 찾으면 됩니다.';
    }
    var bar = $('stagebar');
    if (bar) {
      var h = '<span class="sb-label">단계</span>';
      STAGE_ORDER.forEach(function (id) {
        var st = S.stages && S.stages[id];
        if (!st) { return; }
        var name = st.title;
        if (id === C.stage) {
          h += '<span class="sb-item cur" aria-current="page">' + esc(name) + '</span>';
        } else if (st.card) {
          h += '<a class="sb-item" href="' + esc(st.card.href) + '">' + esc(name) + '</a>';
        } else {
          h += '<span class="sb-item off" title="카드 준비 중">' + esc(name) + '</span>';
        }
      });
      bar.innerHTML = h;
    }
  }

  /* ---------- 작은 그림 (mini) ---------- */

  // 툴(chain 단계·groups의 툴)에 mini: '키' 또는 ['키', …]가 있고 window.CARD_MINI(카드별 {stage}.mini.js)에 그 키가 있으면
  // 설명 밑에 작은 그림을 둔다. 정의는 { title, cap, svg, steps, ms, rest } 또는 그것을 돌려주는 함수다.
  // svg 안의 data-at="a"(a번 장면부터)·"a-b"(a~b번 장면만) 요소를 장면 번호에 맞춰 보이고 숨긴다. 스타일은 mini.css.
  var MINI = window.CARD_MINI || null;

  function miniHTML(keys) {
    if (!MINI || !keys) { return ''; }
    var h = [].concat(keys).map(function (k) {
      var d = typeof MINI[k] === 'function' ? MINI[k]() : MINI[k];
      if (!d || !d.svg) { return ''; }
      var n = d.steps || 1;
      return '<figure class="mn-fig" data-mini="' + esc(k) + '" data-steps="' + n + '" data-ms="' + (d.ms || 1100) +
        '" data-rest="' + (d.rest == null ? n - 1 : d.rest) + '"><button type="button" class="mn-stage" aria-pressed="false" aria-label="' +
        esc(d.title || k) + ' 그림' + (n > 1 ? ' — 누르면 멈춤·재생' : '') + '">' + d.svg +
        '<span class="mn-state" aria-hidden="true">멈춤</span></button><figcaption class="mn-cap">' +
        (d.title ? '<b>' + esc(d.title) + '</b> ' : '') + fmt(d.cap || '') + '</figcaption></figure>';
    }).join('');
    return h ? '<div class="mn-row">' + h + '</div>' : '';
  }

  // 장면 넘기기 — 화면에 보일 때만 돌고, 누르면 멈추거나 다시 돈다. 움직임 줄이기 설정이면 대표 장면에 서 있고 누를 때마다 한 장면씩 넘긴다.
  function runMinis() {
    var still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    Array.prototype.forEach.call(document.querySelectorAll('.mn-fig'), function (fig) {
      var n = +fig.getAttribute('data-steps'), ms = +fig.getAttribute('data-ms'), step = +fig.getAttribute('data-rest');
      var btn = fig.querySelector('.mn-stage'), seen = !window.IntersectionObserver, paused = false, timer = null;
      var parts = Array.prototype.map.call(fig.querySelectorAll('[data-at]'), function (el) {
        var r = el.getAttribute('data-at').split('-');
        return { el: el, a: +r[0], b: r.length > 1 ? +r[1] : n };
      });
      function show(k) {
        step = k;
        parts.forEach(function (p) { p.el.classList.toggle('mn-off', k < p.a || k > p.b); });
      }
      function tick() { show((step + 1) % n); timer = setTimeout(tick, step === n - 1 ? ms * 2.2 : ms); }
      function sync() {
        clearTimeout(timer);
        timer = null;
        if (!still && n > 1 && seen && !paused) { timer = setTimeout(tick, ms); }
      }
      show(step);
      fig.__mini = { show: show, steps: n };
      if (n < 2) { return; }
      btn.addEventListener('click', function () {
        if (still) { show((step + 1) % n); return; }
        paused = !paused;
        fig.classList.toggle('mn-paused', paused);
        btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
        sync();
      });
      if (window.IntersectionObserver) {
        new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; sync(); }).observe(fig);
      } else { sync(); }
    });
  }

  /* ---------- 1. 한눈에 ---------- */

  // 구문 갈래 나무 — tree: {id, title, lead, nodes: [{cond, what, to, kids}]}. to는 같은 페이지 앵커(툴 칸)다.
  function treeHTML(T) {
    function nodes(list) {
      return '<ul>' + list.map(function (n) {
        return '<li><div class="ov-tn"><span class="ov-cond">' + fmt(n.cond) + '</span>' +
          (n.what ? '<span class="ov-arrow" aria-hidden="true">→</span><span class="ov-what">' + fmt(n.what) + '</span>' : '') +
          (n.to ? ' <a class="ov-jump" href="#' + esc(n.to) + '">' + esc(n.toLabel || '툴 보기') + '</a>' : '') + '</div>' +
          (n.kids && n.kids.length ? nodes(n.kids) : '') + '</li>';
      }).join('') + '</ul>';
    }
    return '<div class="ov-treebox"' + (T.id ? ' id="' + esc(T.id) + '"' : '') + '>' + (T.title ? '<h3 class="subhead">' + esc(T.title) + '</h3>' : '') +
      (T.lead ? '<p class="sub-lead">' + fmt(T.lead) + '</p>' : '') + '<div class="ov-tree">' + nodes(T.nodes) + '</div>' + chipsHTML(T.refs) + '</div>';
  }

  // 툴 묶음 — groups: [{id, name, ko, lead, tools: [{id, name, ko, text, links: [{href, label}], refs, check}]}].
  // 툴 id는 다른 카드가 링크하는 안정적인 앵커다.
  function groupsHTML(G) {
    return '<ol class="ov-groups">' + G.map(function (g, gi) {
      return '<li class="ov-group" id="' + esc(g.id) + '"><h3 class="ov-gh"><span class="ov-no" aria-hidden="true">' + (gi + 1) + '</span>' +
        '<span class="ov-name">' + fmt(g.name) + '</span>' + (g.ko ? '<span class="ov-ko">' + fmt(g.ko) + '</span>' : '') + '</h3>' +
        (g.lead ? '<p class="ov-note">' + fmt(g.lead) + '</p>' : '') + '<div class="ov-tools">' + g.tools.map(function (t) {
          return '<article class="ov-tool" id="' + esc(t.id) + '" aria-labelledby="' + esc(t.id) + '-h"><h4 class="ov-tname" id="' + esc(t.id) + '-h">' + fmt(t.name) +
            (t.ko ? ' <span class="ov-ko">' + fmt(t.ko) + '</span>' : '') + badgeHTML(t.check) + '</h4><p>' + fmt(t.text) + '</p>' +
            (t.links && t.links.length ? '<p class="ov-links">' + t.links.map(function (l) {
              return '<a href="' + esc(l.href) + '">' + esc(l.label) + '</a>';
            }).join('') + '</p>' : '') + miniHTML(t.mini) + chipsHTML(t.refs) + '</article>';
        }).join('') + '</div></li>';
    }).join('') + '</ol>';
  }

  function renderOverview() {
    var host = $('overview-body');
    if (!host || !C.overview) { return; }
    var O = C.overview;
    // 칸 이름은 단계마다 다를 수 있어 데이터의 labels가 덮어쓴다(없으면 분할 카드의 이름).
    var LB = O.labels || {};
    var lbSplits = LB.splits || '나누는 것', lbLevel = LB.level || '신호 수준', lbSyntax = LB.syntax || '구문 요소';
    var h = '';
    if (O.lead) { h += '<p class="part-lead">' + fmt(O.lead) + '</p>'; }
    if (O.tree) { h += treeHTML(O.tree); }
    if (O.groups) { h += groupsHTML(O.groups); }
    if (!O.chain) {
      if (O.after) { h += '<p class="ov-after">' + fmt(O.after) + '</p>'; }
      host.innerHTML = h;
      return;
    }
    h += '<ol class="ov-chain">';
    var no = 0;
    O.chain.forEach(function (s) {
      // 갈래(branch)는 번호를 세지 않는다 — 본줄기 단계만 1, 2, 3 …
      if (!s.branch) { no++; }
      h += '<li class="ov-step' + (s.branch ? ' branch' : '') + '">' +
        '<div class="ov-head"><span class="ov-no" aria-hidden="true">' + (s.branch ? '⤷' : no) + '</span>' +
        '<span class="ov-name">' + fmt(s.name) + '</span>' + (s.ko ? '<span class="ov-ko">' + fmt(s.ko) + '</span>' : '') +
        badgeHTML(s.check) + '</div>' +
        '<div class="ov-grid">' +
          '<div><span class="ov-k">' + esc(lbSplits) + '</span>' + fmt(s.splits) + '</div>' +
          '<div><span class="ov-k">' + esc(lbLevel) + '</span><span class="ov-level">' + fmt(s.level) + '</span></div>' +
          (s.syntax && s.syntax.length ? '<div class="ov-syn"><span class="ov-k">' + esc(lbSyntax) + '</span>' + s.syntax.map(codeName).join(' ') + '</div>' : '') +
        '</div>' +
        (s.note ? '<p class="ov-note">' + fmt(s.note) + '</p>' : '') + miniHTML(s.mini) + chipsHTML(s.refs) + '</li>';
    });
    h += '</ol>';
    if (O.after) { h += '<p class="ov-after">' + fmt(O.after) + '</p>'; }
    host.innerHTML = h;
  }

  /* ---------- 2. 개념 그림 ---------- */

  function tableHTML(t) {
    var hasRefs = t.rows.some(function (r) { return r.refs && r.refs.length; });
    var cols = t.columns.slice();
    if (hasRefs) { cols.push('근거'); }
    var h = '<div class="table-wrap"><table class="data"><thead><tr>' +
      cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    t.rows.forEach(function (r) {
      h += '<tr>';
      r.cells.forEach(function (c, i) {
        h += '<td data-label="' + esc(t.columns[i]) + '">' + fmt(c) + (i === 0 ? badgeHTML(r.check) : '') + '</td>';
      });
      if (hasRefs) { h += '<td data-label="근거">' + chipsHTML(r.refs) + '</td>'; }
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }

  var figHandle = null;

  function renderFigure() {
    var F = C.figure;
    if (!F) { return; }
    var lead = $('figure-lead');
    if (lead && F.lead) { lead.innerHTML = fmt(F.lead); }
    var host = $('fig-host');
    // 그림 엔진이 스스로 그리는 mount를 가지면 그것을, 아니면 블록 나무 부품을 쓴다.
    if (host && window.CARD_FIG && typeof window.CARD_FIG.mount === 'function') {
      figHandle = window.CARD_FIG.mount(host, kit);
    } else if (host && window.CARD_FIG && window.BlockTree) {
      figHandle = window.BlockTree.mount(host, window.CARD_FIG, kit);
    }
    var notes = $('fig-notes');
    if (notes && F.notes) {
      notes.innerHTML = '<ul class="note-list">' + F.notes.map(function (n) {
        return '<li>' + fmt(n.text) + badgeHTML(n.check) + chipsHTML(n.refs) + '</li>';
      }).join('') + '</ul>';
    }
    var tb = $('fig-tables');
    if (tb && F.tables) {
      tb.innerHTML = F.tables.map(function (t) {
        return '<h3 class="subhead" id="' + esc(t.id) + '">' + esc(t.title) + '</h3>' +
          (t.lead ? '<p class="sub-lead">' + fmt(t.lead) + '</p>' : '') + tableHTML(t);
      }).join('');
    }
  }

  /* ---------- 3. 규격 추적 ---------- */

  var SLOT_LABEL = {
    syntax: ['구문 — 나오는 구조와 조건', '의미 — 한국어 풀이 (규격 문장의 번역 요약)', '복호·파싱 과정에서 쓰이는 자리'],
    var: ['유도 — 정의하는 식과 자리', '의미 — 한국어 풀이 (규격 문장의 번역 요약)', '쓰이는 자리']
  };
  var traceItems = {};
  var traceCur = null;

  function renderTrace() {
    var T = C.trace;
    var host = $('trace-body');
    if (!host || !T) { return; }
    var h = (T.lead ? '<p class="part-lead">' + fmt(T.lead) + '</p>' : '') +
      (T.filters ? '<div class="trace-filter" role="group" aria-label="툴 묶음으로 거르기">' + T.filters.map(function (f, i) {
        return '<button type="button" class="tf-btn" data-filter="' + esc(f.id) + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' + esc(f.label) + '</button>';
      }).join('') + '<span class="tf-count" aria-live="polite"></span></div>' : '') +
      '<div class="trace-grid"><div class="table-wrap trace-wrap"><table class="data trace-table"><thead><tr>' +
      '<th scope="col">이름</th><th scope="col">종류</th><th scope="col">놓인 곳</th><th scope="col">한 줄 뜻</th></tr></thead><tbody>';
    T.groups.forEach(function (g) {
      h += '<tr class="trace-group"><th colspan="4" scope="colgroup">' + esc(g.title) + '</th></tr>';
      g.items.forEach(function (it) {
        traceItems[it.id] = it;
        h += '<tr class="trace-row" data-id="' + esc(it.id) + '"' + (it.tags ? ' data-tags=" ' + esc(it.tags.join(' ')) + ' "' : '') + '>' +
          '<td data-label="이름"><button type="button" class="trace-btn" aria-expanded="false" aria-controls="trace-panel" data-id="' + esc(it.id) + '">' +
          codeName(it.name) + '</button></td>' +
          '<td data-label="종류">' + (it.kind === 'var' ? '변수' : '구문 요소') + '</td>' +
          '<td data-label="놓인 곳">' + fmt(it.where) + '</td>' +
          '<td data-label="한 줄 뜻">' + fmt(it.short) + badgeHTML(it.check) + '</td></tr>';
      });
    });
    h += '</tbody></table></div>' +
      '<aside class="trace-panel" id="trace-panel" aria-live="polite"><p class="empty">왼쪽 표에서 이름을 누르면 구문·의미·과정이 여기에 모입니다.</p></aside></div>';
    host.innerHTML = h;
    if (T.filters) {
      host.querySelector('.trace-filter').addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.tf-btn');
        if (b) { filterTrace(b.getAttribute('data-filter')); }
      });
      filterTrace(T.filters[0].id);
    }
    host.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.trace-btn, .trace-row');
      if (!b) { return; }
      if (e.target.closest('.chip, .badge-check, a')) { return; }
      var id = b.getAttribute('data-id');
      if (traceCur === id && narrow()) { closeTrace(); return; }
      openTrace(id, true);
    });
    if (mqNarrow.addEventListener) { mqNarrow.addEventListener('change', placeTrace); }
    else if (mqNarrow.addListener) { mqNarrow.addListener(placeTrace); }
  }

  // 첫 거르개는 전부 보인다. 그 밖은 tags에 그 id가 든 행만 남기고, 남은 행이 없는 묶음 머리는 숨긴다.
  function filterTrace(id) {
    var F = C.trace.filters, all = id === F[0].id, shown = 0;
    Array.prototype.forEach.call(document.querySelectorAll('.trace-row'), function (r) {
      var on = all || (r.getAttribute('data-tags') || '').indexOf(' ' + id + ' ') >= 0;
      r.hidden = !on;
      if (on) { shown++; }
    });
    Array.prototype.forEach.call(document.querySelectorAll('tr.trace-group'), function (g) {
      var n = g.nextElementSibling, any = false;
      while (n && !n.classList.contains('trace-group')) {
        if (n.classList.contains('trace-row') && !n.hidden) { any = true; }
        n = n.nextElementSibling;
      }
      g.hidden = !any;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tf-btn'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-filter') === id ? 'true' : 'false');
    });
    var cnt = document.querySelector('.tf-count');
    if (cnt) { cnt.textContent = shown + '개'; }
    if (traceCur) {
      var cur = document.querySelector('.trace-row[data-id="' + traceCur + '"]');
      if (cur && cur.hidden) { closeTrace(); }
    }
  }

  function tracePanelHTML(it) {
    var L = SLOT_LABEL[it.kind === 'var' ? 'var' : 'syntax'];
    var slots = it.kind === 'var' ? [it.derive, it.semantics, it.process] : [it.syntax, it.semantics, it.process];
    var h = '<div class="tp-kind">' + (it.kind === 'var' ? '변수' : '구문 요소') + ' · ' + fmt(it.where) + '</div>' +
      '<h3 class="tp-name">' + codeName(it.name) + '</h3>';
    slots.forEach(function (s, i) {
      if (!s) { return; }
      h += '<section class="tp-slot"><h4 class="sec-label"><span class="tp-no">' + '①②③'.charAt(i) + '</span> ' + esc(L[i]) + '</h4>' +
        '<p>' + fmt(s.text) + badgeHTML(s.check) + '</p>' + chipsHTML(s.refs) + '</section>';
    });
    return h;
  }

  function placeTrace() {
    var panel = $('trace-panel');
    var grid = document.querySelector('.trace-grid');
    if (!panel || !grid) { return; }
    var old = document.querySelector('tr.trace-detail');
    if (narrow() && traceCur) {
      var row = document.querySelector('.trace-row[data-id="' + traceCur + '"]');
      var tr = old || document.createElement('tr');
      tr.className = 'trace-detail';
      if (!old) { tr.innerHTML = '<td colspan="4"></td>'; }
      if (row.nextSibling !== tr) { row.parentNode.insertBefore(tr, row.nextSibling); }
      if (panel.parentNode !== tr.firstChild) { tr.firstChild.appendChild(panel); }
    } else {
      if (panel.parentNode !== grid) { grid.appendChild(panel); }
      if (old) { old.remove(); }
    }
    Array.prototype.forEach.call(document.querySelectorAll('.trace-row'), function (r) {
      var on = r.getAttribute('data-id') === traceCur;
      r.classList.toggle('sel', on);
      r.querySelector('.trace-btn').setAttribute('aria-expanded', on ? 'true' : 'false');
    });
  }

  function openTrace(id, user) {
    var it = traceItems[id];
    if (!it) { return; }
    var row0 = document.querySelector('.trace-row[data-id="' + id + '"]');
    if (row0 && row0.hidden && C.trace.filters) { filterTrace(C.trace.filters[0].id); }
    traceCur = id;
    var panel = $('trace-panel');
    panel.innerHTML = tracePanelHTML(it);
    panel.scrollTop = 0;
    placeTrace();
    if (user && history.replaceState) { history.replaceState(null, '', '#t-' + id); }
    if (user && narrow()) {
      var row = document.querySelector('.trace-row[data-id="' + id + '"]');
      if (row) { row.scrollIntoView({ block: 'start', behavior: 'auto' }); }
    }
  }

  function closeTrace() {
    traceCur = null;
    var panel = $('trace-panel');
    panel.innerHTML = '<p class="empty">표에서 이름을 누르면 구문·의미·과정이 여기에 모입니다.</p>';
    placeTrace();
  }

  /* ---------- 4. VVC 대응 ---------- */

  function renderVvcMap() {
    var V = C.vvcmap;
    var host = $('vvcmap-body');
    if (!host || !V) { return; }
    var h = (V.lead ? '<p class="part-lead">' + fmt(V.lead) + '</p>' : '') +
      '<div class="table-wrap"><table class="data vm-table"><thead><tr><th scope="col">항목</th><th scope="col">' + esc(C.codecLabel) +
      '</th><th scope="col">VVC</th><th scope="col">근거</th></tr></thead><tbody>';
    V.rows.forEach(function (r) {
      h += '<tr><td data-label="항목">' + fmt(r.aspect) + badgeHTML(r.check) + '</td>' +
        '<td data-label="' + esc(C.codecLabel) + '">' + fmt(r.self) + '</td>' +
        '<td data-label="VVC">' + fmt(r.vvc) + (r.anchor ? ' <a class="vm-link" href="' + esc(V.vvcHref || ('../vvc/' + C.stage + '.html')) + '#' + esc(r.anchor) + '">VVC 카드 →</a>' : '') + '</td>' +
        '<td data-label="근거">' + chipsHTML((r.refs || []).concat(r.vvcRefs || [])) + '</td></tr>';
    });
    host.innerHTML = h + '</tbody></table></div>';
  }

  /* ---------- 5. 확인 문제 ---------- */

  function renderQuiz() {
    var Q = C.quiz;
    var host = $('quiz-body');
    if (!host || !Q) { return; }
    host.innerHTML = '<ol class="quiz">' + Q.map(function (q, i) {
      var aid = 'quiz-a-' + (i + 1);
      return '<li class="quiz-item"><p class="quiz-q">' + fmt(q.q) + '</p>' +
        '<button type="button" class="quiz-btn" aria-expanded="false" aria-controls="' + aid + '">답 보기</button>' +
        '<div class="quiz-a" id="' + aid + '" hidden><p>' + fmt(q.a) + '</p>' + chipsHTML(q.refs) + '</div></li>';
    }).join('') + '</ol>';
    host.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.quiz-btn');
      if (!b) { return; }
      var a = $(b.getAttribute('aria-controls'));
      var open = a.hidden;
      a.hidden = !open;
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.textContent = open ? '답 접기' : '답 보기';
    });
  }

  function renderEcm() {
    var host = $('ecm-body');
    if (!host || !C.ecm) { return; }
    host.innerHTML = '<p class="ecm">' + fmt(C.ecm.text) + '</p>' + chipsHTML(C.ecm.refs);
  }

  /* ---------- 복사·배지 (전체 지도 페이지와 같은 동작) ---------- */

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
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
    var box = $('copybox');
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
    if (bd) { e.stopPropagation(); toggleReason(bd); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') { return; }
    var bd = e.target.closest && e.target.closest('.badge-check[data-reason]');
    if (bd) { e.preventDefault(); toggleReason(bd); }
  });

  /* ---------- hash 진입 ---------- */

  function fromHash() {
    var id = decodeURIComponent((location.hash || '').slice(1));
    if (id.indexOf('t-') === 0 && traceItems[id.slice(2)]) {
      openTrace(id.slice(2), false);
      var row = document.querySelector('.trace-row[data-id="' + id.slice(2) + '"]');
      if (row) { row.scrollIntoView({ block: 'start' }); }
      return;
    }
    var el = id && document.getElementById(id);
    if (el) { el.scrollIntoView({ block: 'start' }); }
  }

  renderHead();
  renderOverview();
  runMinis();
  renderFigure();
  renderTrace();
  renderVvcMap();
  renderQuiz();
  renderEcm();
  fromHash();
  window.addEventListener('hashchange', fromHash);
  window.__card = { fig: function () { return figHandle; }, openTrace: function (id) { openTrace(id, false); } };
})();
