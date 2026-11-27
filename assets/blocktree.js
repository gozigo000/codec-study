/* 블록 분할 나무 그림 — 카드 페이지 공용 부품.
   코덱별 규칙(허용 판정·구문 값·자식 블록 위치)은 엔진 객체가 맡고, 이 파일은 그리기·선택·조작만 한다.
   엔진 계약:
     defaults() → params
     normalize(params) → params            값 범위를 규격 제약에 맞춘다
     controls(params) → [{key, label, value, options:[{value, label}], note}]
     root(params) → node                   node는 {x, y, w, h, …엔진 상태}
     options(node, params) → {note, items:[{id, label, leaf, allowed, reason:{text, assumed}, syms:[{n, v, how}]}]}
     split(node, id, params) → [child]     구문의 호출 순서대로. 그림 밖이라 호출되지 않는 자식은 outside: true
     describe(node) → 문자열
     frame(params) → {w, h, size}          size는 뿌리 블록 한 변(샘플), w·h는 그 안에서 그림(프레임)이 남은 폭·높이
     presets → [{label, params, ops}]     ops: 선택한 블록에 차례로 적용할 id, '-'는 잎으로 두고 다음 블록
   다시 그릴 때마다 host에 'bt-select' 이벤트(detail: {node, parent, params})를 보낸다 — parent는 고른 블록을 낳은 블록(뿌리면 null)이고
   parent.choice가 그 분할, node.choice가 있으면 그 블록을 잎으로 확정한 선택이다.
   file://로 열어도 동작하도록 module·fetch를 쓰지 않는다. */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var VB = 360; // 그림 좌표계 한 변

  function el(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) { parent.appendChild(n); }
    return n;
  }

  function mount(host, engine, kit) {
    var esc = kit.esc, fmt = kit.fmt;
    var params = engine.normalize(engine.defaults());
    var root, sel, history;
    var uid = 'bt' + Math.random().toString(36).slice(2, 7);

    host.innerHTML =
      '<div class="bt-grid">' +
        '<div class="bt-fig">' +
          '<div class="bt-svg" aria-label="블록 분할 그림"></div>' +
          '<p class="bt-legend"><span class="bt-lg"><span class="bt-key bt-key-sel"></span>선택한 블록</span>' +
          '<span class="bt-lg"><span class="bt-key bt-key-out"></span>그림 밖(구문 없음)</span>' +
          '<span class="bt-lg"><span class="bt-key bt-key-done"></span>잎으로 확정</span></p>' +
          '<div class="bt-walk">' +
            '<button type="button" class="bt-btn" data-act="prev">‹ 앞 블록</button>' +
            '<button type="button" class="bt-btn" data-act="next">다음 블록 ›</button>' +
            '<button type="button" class="bt-btn" data-act="undo">되돌리기</button>' +
            '<button type="button" class="bt-btn" data-act="reset">처음부터</button>' +
          '</div>' +
        '</div>' +
        '<div class="bt-side">' +
          '<div class="bt-sel" aria-live="polite"></div>' +
          '<div class="bt-opts" role="group" aria-label="분할 고르기"></div>' +
        '</div>' +
      '</div>' +
      '<div class="bt-lower">' +
        '<details class="bt-params"><summary>조건 바꾸기 — 크기·제약·경계</summary><div class="bt-ctl"></div></details>' +
        '<div class="bt-presets"></div>' +
        '<h4 class="bt-h">구문 기록 (복호 순서)</h4>' +
        '<ol class="bt-log"></ol>' +
      '</div>';

    var svgHost = host.querySelector('.bt-svg');
    var selBox = host.querySelector('.bt-sel');
    var optBox = host.querySelector('.bt-opts');
    var ctlBox = host.querySelector('.bt-ctl');
    var logBox = host.querySelector('.bt-log');
    var presetBox = host.querySelector('.bt-presets');

    function reset() {
      root = engine.root(params);
      root.path = '0';
      history = [];
      sel = firstOpen(root) || root;
      renderAll();
    }

    /* ---------- 나무 순회 ---------- */

    function leaves(n, out) {
      out = out || [];
      if (n.outside) { return out; }
      if (!n.children) { out.push(n); return out; }
      n.children.forEach(function (c) { leaves(c, out); });
      return out;
    }
    function firstOpen(n) {
      var ls = leaves(n);
      for (var i = 0; i < ls.length; i++) { if (!ls[i].done) { return ls[i]; } }
      return null;
    }
    function nextAfter(n, onlyOpen) {
      var ls = leaves(root);
      var i = ls.indexOf(n);
      for (var k = i + 1; k < ls.length; k++) { if (!onlyOpen || !ls[k].done) { return ls[k]; } }
      return null;
    }
    function decided(n, out) {
      out = out || [];
      if (n.outside) { return out; }
      if (n.children || n.done) { out.push(n); }
      (n.children || []).forEach(function (c) { decided(c, out); });
      return out;
    }

    /* ---------- 조작 ---------- */

    function apply(id) {
      var o = engine.options(sel, params);
      var it = o.items.filter(function (x) { return x.id === id; })[0];
      if (!it || !it.allowed) { return false; }
      history.push({ node: sel, prevDone: !!sel.done });
      sel.choice = it;
      if (it.leaf) {
        sel.done = true;
        sel = nextAfter(sel, true) || sel;
      } else {
        sel.children = engine.split(sel, id, params);
        sel.children.forEach(function (c, i) { c.path = sel.path + '.' + i; });
        sel = firstOpen(sel) || sel;
      }
      return true;
    }

    function undo() {
      var h = history.pop();
      if (!h) { return; }
      delete h.node.children;
      h.node.done = h.prevDone;
      delete h.node.choice;
      sel = h.node;
    }

    function runPreset(p) {
      if (p.params) {
        Object.keys(p.params).forEach(function (k) { params[k] = p.params[k]; });
        params = engine.normalize(params);
      }
      root = engine.root(params);
      root.path = '0';
      history = [];
      sel = root;
      for (var i = 0; i < p.ops.length; i++) {
        var op = p.ops[i];
        if (op === '-') {
          var o = engine.options(sel, params);
          var lf = o.items.filter(function (x) { return x.leaf; })[0];
          if (lf && lf.allowed) { apply(lf.id); } else { sel = nextAfter(sel, true) || sel; }
        } else if (!apply(op)) {
          break;
        }
      }
      renderAll();
    }

    /* ---------- 그리기 ---------- */

    function symText(s) {
      return '<code>' + esc(s.n) + '</code>=' + esc(String(s.v)) + '<span class="bt-how bt-how-' + (s.how === '신호' ? 'sig' : 'inf') + '">' + esc(s.how) + '</span>';
    }
    function symsHTML(syms) {
      if (!syms || !syms.length) { return '<span class="bt-nosym">읽는 구문 없음</span>'; }
      return syms.map(symText).join('<span class="bt-sep" aria-hidden="true"> · </span>');
    }

    // 고른 분할이 이 블록을 어떻게 나누는지 작은 그림으로 보인다(자식 위치는 엔진의 split 결과 그대로).
    function iconSVG(node, id) {
      var kids;
      try { kids = engine.split(node, id, params); } catch (e) { kids = null; }
      var s = 40 / Math.max(node.w, node.h);
      var w = node.w * s, h = node.h * s;
      var out = '<svg class="bt-icon" viewBox="-1 -1 ' + (42) + ' ' + (42) + '" aria-hidden="true" focusable="false">' +
        '<rect x="' + (20 - w / 2) + '" y="' + (20 - h / 2) + '" width="' + w + '" height="' + h + '" class="bt-ic-box"/>';
      (kids || []).forEach(function (k) {
        out += '<rect x="' + (20 - w / 2 + (k.x - node.x) * s) + '" y="' + (20 - h / 2 + (k.y - node.y) * s) +
          '" width="' + (k.w * s) + '" height="' + (k.h * s) + '" class="bt-ic-kid' + (k.outside ? ' out' : '') + '"/>';
      });
      return out + '</svg>';
    }

    function renderSVG() {
      var fr = engine.frame(params);
      var k = VB / fr.size;
      var px = svgHost.clientWidth || VB;
      var f = px / VB; // 화면 1px당 그림 좌표
      var fs = 13 / f; // 화면에서 13px로 보이도록
      svgHost.innerHTML = '';
      var svg = el('svg', { viewBox: '0 0 ' + VB + ' ' + VB, role: 'group', 'aria-label': '블록 분할 그림 — 블록을 눌러 고르기' }, svgHost);
      var defs = el('defs', {}, svg);
      var pat = el('pattern', { id: uid + '-hatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
      el('line', { x1: 0, y1: 0, x2: 0, y2: 8, 'class': 'bt-hatch' }, pat);
      var ls = leaves(root);
      var order = {};
      ls.forEach(function (n, i) { order[n.path] = i + 1; });

      function draw(n) {
        if (n.children) { n.children.forEach(draw); return; }
        var x = n.x * k, y = n.y * k, w = n.w * k, h = n.h * k;
        if (n.outside) {
          el('rect', { x: x, y: y, width: w, height: h, fill: 'url(#' + uid + '-hatch)', 'class': 'bt-out' }, svg);
          return;
        }
        var g = el('g', { 'class': 'bt-leaf' + (n === sel ? ' sel' : '') + (n.done ? ' done' : ''), tabindex: '0', role: 'button',
          'data-path': n.path, 'aria-label': n.w + '×' + n.h + ' 블록, 위치 (' + n.x + ', ' + n.y + ')' + (n === sel ? ', 선택됨' : '') }, svg);
        el('rect', { x: x, y: y, width: w, height: h, 'class': 'bt-rect' }, g);
        var label = n.w + '×' + n.h;
        var lw = label.length * fs * 0.6;
        if (w * f >= lw * f + 6 && h * f >= fs * f * 1.5) {
          var t = el('text', { x: x + w / 2, y: y + h / 2 + fs * 0.35, 'text-anchor': 'middle', 'class': 'bt-lab', 'font-size': fs }, g);
          t.textContent = label;
          if (h * f >= fs * f * 3) {
            var t2 = el('text', { x: x + w / 2, y: y + h / 2 + fs * 1.55, 'text-anchor': 'middle', 'class': 'bt-ord', 'font-size': fs * 0.95 }, g);
            t2.textContent = '#' + order[n.path];
          }
        }
      }
      draw(root);
      // 그림(프레임) 경계 — 뿌리 블록 안에서 끝나면 점선으로 보인다.
      if (fr.w < fr.size) { el('line', { x1: fr.w * k, y1: 0, x2: fr.w * k, y2: VB, 'class': 'bt-edge' }, svg); }
      if (fr.h < fr.size) { el('line', { x1: 0, y1: fr.h * k, x2: VB, y2: fr.h * k, 'class': 'bt-edge' }, svg); }
      el('rect', { x: 0.5, y: 0.5, width: VB - 1, height: VB - 1, 'class': 'bt-frame' }, svg);
    }

    function renderSide() {
      if (!sel) { selBox.innerHTML = ''; optBox.innerHTML = ''; return; }
      var o = engine.options(sel, params);
      var ls = leaves(root);
      var idx = ls.indexOf(sel) + 1;
      var h = '<div class="bt-sel-head"><span class="bt-sel-no">#' + idx + '</span> <b>' + esc(sel.w + '×' + sel.h) + '</b> 블록</div>' +
        '<div class="bt-sel-desc">' + fmt(engine.describe(sel)) + '</div>';
      if (sel.children) {
        h += '<p class="bt-note">이미 나눈 블록입니다. 되돌리기로 합칠 수 있습니다.</p>';
      } else if (sel.done) {
        h += '<p class="bt-note">잎으로 확정했습니다: ' + symsHTML(sel.choice && sel.choice.syms) + '</p>';
      }
      if (o.note) { h += '<p class="bt-note">' + fmt(o.note) + '</p>'; }
      selBox.innerHTML = h;
      if (sel.children || sel.done) { optBox.innerHTML = ''; return; }
      function optHTML(it) {
        var dis = it.allowed ? '' : ' disabled';
        var r = (!it.allowed && it.reason) ? '<span class="bt-why">' + fmt(it.reason.text) + (it.reason.assumed ? kit.badgeHTML(it.reason.assumed) : '') + '</span>' : '';
        return '<button type="button" class="bt-opt' + (it.leaf ? ' leaf' : '') + '" data-id="' + esc(it.id) + '"' + dis + '>' +
          (it.leaf ? '<span class="bt-icon bt-icon-leaf" aria-hidden="true"></span>' : iconSVG(sel, it.id)) +
          '<span class="bt-opt-body"><span class="bt-opt-name">' + fmt(it.label) + '</span>' +
          (it.allowed ? '<span class="bt-syms">' + symsHTML(it.syms) + '</span>' : r) + '</span></button>';
      }
      // 고를 수 있는 분할을 먼저 두고, 고를 수 없는 것은 이유와 함께 접어 둔다(넓은 화면은 펼친 채).
      var yes = o.items.filter(function (it) { return it.allowed; });
      var no = o.items.filter(function (it) { return !it.allowed; });
      var wide = window.matchMedia ? window.matchMedia('(min-width: 721px)').matches : true;
      optBox.innerHTML = yes.map(optHTML).join('') +
        (no.length ? '<details class="bt-no"' + (wide ? ' open' : '') + '><summary>고를 수 없는 분할 ' + no.length + '가지 — 이유 보기</summary>' +
          '<div class="bt-no-list">' + no.map(optHTML).join('') + '</div></details>' : '');
    }

    function renderLog() {
      var ds = decided(root);
      if (!ds.length) { logBox.innerHTML = '<li class="bt-empty">아직 고른 분할이 없습니다.</li>'; return; }
      logBox.innerHTML = ds.map(function (n) {
        var c = n.choice || {};
        return '<li><span class="bt-log-blk">' + esc(n.w + '×' + n.h) + ' (' + n.x + ', ' + n.y + ')</span> → <b>' + fmt(c.label || '') + '</b>' +
          '<div class="bt-log-syms">' + symsHTML(c.syms) + '</div></li>';
      }).join('');
    }

    function renderControls() {
      var cs = engine.controls(params);
      ctlBox.innerHTML = cs.map(function (c) {
        var id = uid + '-' + c.key;
        return '<div class="bt-ctl-row"><label for="' + id + '">' + fmt(c.label) + '</label>' +
          '<select id="' + id + '" data-key="' + esc(c.key) + '">' + c.options.map(function (o) {
            return '<option value="' + esc(String(o.value)) + '"' + (String(o.value) === String(c.value) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
          }).join('') + '</select>' + (c.note ? '<span class="bt-ctl-note">' + fmt(c.note) + '</span>' : '') + '</div>';
      }).join('');
    }

    function renderPresets() {
      presetBox.innerHTML = (engine.presets || []).map(function (p, i) {
        return '<button type="button" class="bt-btn bt-preset" data-preset="' + i + '">' + esc(p.label) + '</button>';
      }).join('');
    }

    function renderWalk() {
      var ls = leaves(root);
      var i = ls.indexOf(sel);
      host.querySelector('[data-act="prev"]').disabled = i <= 0;
      host.querySelector('[data-act="next"]').disabled = i < 0 || i >= ls.length - 1;
      host.querySelector('[data-act="undo"]').disabled = !history.length;
    }

    function renderAll() {
      renderSVG();
      renderSide();
      renderLog();
      renderWalk();
      // 그림 밖 부품(예: 블록 크기 표)이 고른 블록을 따라가도록 알린다.
      if (typeof CustomEvent === 'function') {
        var parent = sel && sel.path && sel.path.indexOf('.') > 0 ? byPath(sel.path.replace(/\.\d+$/, '')) : null;
        host.dispatchEvent(new CustomEvent('bt-select', { detail: { node: sel, parent: parent, params: params } }));
      }
    }

    /* ---------- 이벤트 ---------- */

    function byPath(p) {
      var found = null;
      (function walk(n) { if (found) { return; } if (n.path === p) { found = n; return; } (n.children || []).forEach(walk); })(root);
      return found;
    }

    svgHost.addEventListener('click', function (e) {
      var g = e.target.closest && e.target.closest('.bt-leaf');
      if (!g) { return; }
      sel = byPath(g.getAttribute('data-path')) || sel;
      renderAll();
    });
    svgHost.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') { return; }
      var g = e.target.closest && e.target.closest('.bt-leaf');
      if (!g) { return; }
      e.preventDefault();
      sel = byPath(g.getAttribute('data-path')) || sel;
      renderAll();
      var again = svgHost.querySelector('.bt-leaf.sel');
      if (again) { again.focus(); }
    });
    optBox.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.bt-opt');
      if (!b || b.disabled) { return; }
      if (apply(b.getAttribute('data-id'))) { renderAll(); }
      var first = optBox.querySelector('.bt-opt:not([disabled])');
      if (first) { first.focus({ preventScroll: true }); }
      // 1단 배치에서는 단추가 그림 밑에 있으므로, 나눈 결과가 보이도록 그림으로 되돌아간다.
      if (window.matchMedia && window.matchMedia('(max-width: 720px)').matches) {
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        svgHost.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      }
    });
    host.querySelector('.bt-walk').addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (!b || b.disabled) { return; }
      var act = b.getAttribute('data-act');
      var ls = leaves(root);
      var i = ls.indexOf(sel);
      if (act === 'prev' && i > 0) { sel = ls[i - 1]; }
      if (act === 'next' && i < ls.length - 1) { sel = ls[i + 1]; }
      if (act === 'undo') { undo(); }
      if (act === 'reset') { reset(); return; }
      renderAll();
    });
    ctlBox.addEventListener('change', function (e) {
      var s = e.target.closest && e.target.closest('select');
      if (!s) { return; }
      var v = s.value;
      params[s.getAttribute('data-key')] = /^-?\d+$/.test(v) ? parseInt(v, 10) : v;
      params = engine.normalize(params);
      renderControls();
      reset();
    });
    presetBox.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-preset]');
      if (!b) { return; }
      runPreset(engine.presets[+b.getAttribute('data-preset')]);
      renderControls();
    });

    var rt = null;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(renderSVG, 80);
    });

    renderControls();
    renderPresets();
    reset();

    // 검증·스크린샷용: 미리 정한 조작을 실행한다.
    return { preset: function (i) { runPreset(engine.presets[i]); renderControls(); }, apply: function (id) { var ok = apply(id); renderAll(); return ok; } };
  }

  window.BlockTree = { mount: mount };
})();
