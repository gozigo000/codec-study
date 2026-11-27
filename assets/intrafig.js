/* 인트라 예측 그림 — 카드 페이지 공용 부품 두 가지.
   1) dir: 방향 모드 탐색기. 블록·참조 줄·예측 방향 화살표·고른 샘플이 참조하는 샘플(탭)을 그린다.
   2) panel: 값 고르기 + 계산 결과 한 덩어리(작은 계산기용).
   코덱별 계산(각도 표·광각 재매핑·참조 위치·탭 계수)은 엔진이 맡고, 이 파일은 그리기·고르기만 한다.
   dir 엔진 계약:
     defaults() → params,  normalize(params) → params,  controls(params) → [{key, label, value, options:[{value, label}], note}]
     model(params) → {
       w, h,                       블록 폭·높이(샘플)
       xMin, xMax, yMin, yMax,     그릴 범위(블록 왼쪽 위 샘플이 (0, 0), 참조 샘플은 음수 좌표)
       lines: [{k, used}],         참조 줄 k(0이 바로 옆 줄): 위 줄은 y = −1 − k, 왼쪽 열은 x = −1 − k
       topTo, leftTo,              위 줄은 x = −1 − k .. topTo, 왼쪽 열은 y = −1 − k .. leftTo까지 그린다
       side: 'top'|'left'|'both'|'none',   주로 쓰는 참조 변(강조)
       dir: {dx, dy} | null,       예측 방향(참조 → 블록) 단위 벡터에 가까운 값
       pick: {x, y},               고른 샘플
       taps: [{x, y, c, main}],    그 샘플 값을 만드는 참조 샘플 위치와 계수(c), main은 굵게
       proj: {x, y} | null         고른 샘플에서 방향을 거슬러 참조 줄에 닿는 점(분수 위치)
     }
     info(params) → HTML 문자열(계산 결과 표·설명),  pick(params, x, y) → params(블록 밖이면 null)
     presets → [{label, params}]
   panel 엔진 계약: defaults(), normalize(p), controls(p), render(p) → HTML, presets(선택).
   계산부는 엔진 파일이 DOM 없이 두므로 node로 검사할 수 있다. file://로 열어도 동작하도록 module·fetch를 쓰지 않는다. */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var U = 10; // 샘플 한 칸의 그림 좌표 크기

  function el(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) { parent.appendChild(n); }
    return n;
  }

  var seq = 0;

  // 값 고르기 줄(select) — blocktree와 같은 모양(.bt-ctl-row)을 쓴다.
  function controlsHTML(list, uid, kit) {
    return list.map(function (c) {
      var id = uid + '-' + c.key;
      return '<div class="bt-ctl-row"><label for="' + id + '">' + kit.fmt(c.label) + '</label>' +
        '<select id="' + id + '" data-key="' + kit.esc(c.key) + '">' +
        c.options.map(function (o) {
          return '<option value="' + kit.esc(String(o.value)) + '"' + (String(o.value) === String(c.value) ? ' selected' : '') + '>' + kit.esc(o.label) + '</option>';
        }).join('') + '</select>' +
        (c.note ? '<span class="bt-ctl-note">' + kit.fmt(c.note) + '</span>' : '') + '</div>';
    }).join('');
  }

  function readValue(sel, old) {
    var v = sel.value;
    return typeof old === 'number' ? Number(v) : v;
  }

  function presetsHTML(engine, kit) {
    if (!engine.presets || !engine.presets.length) { return ''; }
    return engine.presets.map(function (p, i) {
      return '<button type="button" class="bt-btn" data-preset="' + i + '">' + kit.esc(p.label) + '</button>';
    }).join('');
  }

  /* ---------- 1. 방향 모드 탐색기 ---------- */

  function drawDir(svgHost, m) {
    var x0 = m.xMin, y0 = m.yMin;
    var W = (m.xMax - m.xMin + 1) * U, H = (m.yMax - m.yMin + 1) * U;
    var pad = 4;
    svgHost.innerHTML = '';
    var svg = el('svg', { viewBox: (-pad) + ' ' + (-pad) + ' ' + (W + 2 * pad) + ' ' + (H + 2 * pad), role: 'img',
      'aria-label': '블록 ' + m.w + '×' + m.h + ', 고른 샘플 (' + m.pick.x + ', ' + m.pick.y + ')과 그 참조 샘플' }, svgHost);
    function X(x) { return (x - x0) * U; }
    function Y(y) { return (y - y0) * U; }
    var g = el('g', {}, svg);
    // 참조 줄 — 먼 줄부터 그려 가까운 줄이 위에 오게 한다.
    m.lines.slice().sort(function (a, b) { return b.k - a.k; }).forEach(function (ln) {
      var k = ln.k;
      var cls = 'if-ref' + (ln.used ? ' used' : '');
      var topCls = cls + (ln.used && (m.side === 'top' || m.side === 'both') ? ' main' : '');
      var leftCls = cls + (ln.used && (m.side === 'left' || m.side === 'both') ? ' main' : '');
      el('rect', { x: X(-1 - k), y: Y(-1 - k), width: (m.topTo + 2 + k) * U, height: U, 'class': topCls }, g);
      el('rect', { x: X(-1 - k), y: Y(-k), width: U, height: (m.leftTo + 1 + k) * U, 'class': leftCls }, g);
    });
    // 블록
    el('rect', { x: X(0), y: Y(0), width: m.w * U, height: m.h * U, 'class': 'if-blk' }, g);
    var step = Math.max(m.w, m.h) > 32 ? 8 : (Math.max(m.w, m.h) > 16 ? 4 : 1);
    var d = '';
    for (var i = step; i < m.w; i += step) { d += 'M' + X(i) + ' ' + Y(0) + 'V' + Y(m.h); }
    for (var j = step; j < m.h; j += step) { d += 'M' + X(0) + ' ' + Y(j) + 'H' + X(m.w); }
    if (d) { el('path', { d: d, 'class': 'if-grid' }, g); }
    // 예측 방향 화살표 — 블록 가운데를 지나 참조 쪽에서 블록 쪽으로.
    if (m.dir) {
      var cx = X(m.w / 2), cy = Y(m.h / 2);
      var L = Math.min(m.w, m.h) * U * 0.42 + U;
      var n = Math.sqrt(m.dir.dx * m.dir.dx + m.dir.dy * m.dir.dy) || 1;
      var ux = m.dir.dx / n, uy = m.dir.dy / n;
      el('line', { x1: cx - ux * L, y1: cy - uy * L, x2: cx + ux * L, y2: cy + uy * L, 'class': 'if-arrow', 'marker-end': 'url(#' + svgHost.getAttribute('data-mk') + ')' }, g);
    }
    // 탭
    m.taps.forEach(function (t) {
      el('rect', { x: X(t.x) + 0.8, y: Y(t.y) + 0.8, width: U - 1.6, height: U - 1.6, 'class': 'if-tap' + (t.main ? ' main' : '') }, g);
    });
    // 고른 샘플과 투영선
    var px = X(m.pick.x) + U / 2, py = Y(m.pick.y) + U / 2;
    if (m.proj) {
      el('line', { x1: px, y1: py, x2: X(m.proj.x) + U / 2, y2: Y(m.proj.y) + U / 2, 'class': 'if-proj' }, g);
      el('circle', { cx: X(m.proj.x) + U / 2, cy: Y(m.proj.y) + U / 2, r: 2.6, 'class': 'if-projpt' }, g);
    }
    el('rect', { x: X(m.pick.x), y: Y(m.pick.y), width: U, height: U, 'class': 'if-pick' }, g);
    // 화살촉 정의
    var defs = el('defs', {}, svg);
    var mk = el('marker', { id: svgHost.getAttribute('data-mk'), viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0 0L10 5L0 10z', 'class': 'if-arrowhead' }, mk);
    return { svg: svg, toSample: function (cx, cy) {
      var pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy;
      var ctm = svg.getScreenCTM(); if (!ctm) { return null; }
      var q = pt.matrixTransform(ctm.inverse());
      return { x: Math.floor(q.x / U) + x0, y: Math.floor(q.y / U) + y0 };
    } };
  }

  function mountDir(host, engine, kit) {
    var uid = 'ifd' + (++seq);
    var params = engine.normalize(engine.defaults());
    host.innerHTML =
      '<div class="if-grid2">' +
        '<div class="if-fig">' +
          '<div class="if-svg" data-mk="' + uid + '-mk"></div>' +
          '<p class="bt-legend"><span class="bt-lg"><span class="bt-key if-key-pick"></span>고른 샘플</span>' +
          '<span class="bt-lg"><span class="bt-key if-key-tap"></span>참조하는 샘플(굵은 칸이 주 탭)</span>' +
          '<span class="bt-lg"><span class="bt-key if-key-used"></span>쓰는 참조 줄</span>' +
          '<span class="bt-lg"><span class="bt-key if-key-ref"></span>쓰지 않는 참조 줄</span></p>' +
          '<p class="if-hint">블록 안 칸을 누르거나 아래 "샘플 x·y"로 샘플을 고르세요.</p>' +
        '</div>' +
        '<div class="if-side">' +
          '<div class="bt-ctl if-ctl"></div>' +
          '<div class="bt-presets if-presets">' + presetsHTML(engine, kit) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="if-info" aria-live="polite"></div>';
    var svgHost = host.querySelector('.if-svg');
    var ctl = host.querySelector('.if-ctl');
    var info = host.querySelector('.if-info');
    var drawn = null;

    function render() {
      ctl.innerHTML = controlsHTML(engine.controls(params), uid, kit);
      drawn = drawDir(svgHost, engine.model(params));
      info.innerHTML = engine.info(params, kit);
    }
    ctl.addEventListener('change', function (e) {
      var s = e.target.closest('select');
      if (!s) { return; }
      var k = s.getAttribute('data-key');
      var next = {};
      Object.keys(params).forEach(function (q) { next[q] = params[q]; });
      next[k] = readValue(s, params[k]);
      params = engine.normalize(next);
      render();
      var again = ctl.querySelector('select[data-key="' + k + '"]');
      if (again) { again.focus(); }
    });
    svgHost.addEventListener('click', function (e) {
      if (!drawn) { return; }
      var s = drawn.toSample(e.clientX, e.clientY);
      if (!s) { return; }
      var np = engine.pick(params, s.x, s.y);
      if (np) { params = engine.normalize(np); render(); }
    });
    host.querySelector('.if-presets').addEventListener('click', function (e) {
      var b = e.target.closest('[data-preset]');
      if (!b) { return; }
      params = engine.normalize(engine.presets[Number(b.getAttribute('data-preset'))].params);
      render();
    });
    render();
    return {
      get: function () { return params; },
      set: function (p) { params = engine.normalize(p); render(); }
    };
  }

  /* ---------- 2. 작은 계산기 ---------- */

  function mountPanel(host, engine, kit) {
    var uid = 'ifp' + (++seq);
    var params = engine.normalize(engine.defaults());
    host.innerHTML = '<div class="bt-ctl if-ctl"></div>' +
      (engine.presets && engine.presets.length ? '<div class="bt-presets if-presets">' + presetsHTML(engine, kit) + '</div>' : '') +
      '<div class="if-out" aria-live="polite"></div>';
    var ctl = host.querySelector('.if-ctl');
    var out = host.querySelector('.if-out');
    function render() {
      ctl.innerHTML = controlsHTML(engine.controls(params), uid, kit);
      out.innerHTML = engine.render(params, kit);
    }
    ctl.addEventListener('change', function (e) {
      var s = e.target.closest('select');
      if (!s) { return; }
      var k = s.getAttribute('data-key');
      var next = {};
      Object.keys(params).forEach(function (q) { next[q] = params[q]; });
      next[k] = readValue(s, params[k]);
      params = engine.normalize(next);
      render();
      var again = ctl.querySelector('select[data-key="' + k + '"]');
      if (again) { again.focus(); }
    });
    var pb = host.querySelector('.if-presets');
    if (pb) {
      pb.addEventListener('click', function (e) {
        var b = e.target.closest('[data-preset]');
        if (!b) { return; }
        params = engine.normalize(engine.presets[Number(b.getAttribute('data-preset'))].params);
        render();
      });
    }
    render();
    return {
      get: function () { return params; },
      set: function (p) { params = engine.normalize(p); render(); }
    };
  }

  // 작은 표(행 = [이름, 값])를 HTML로 — 엔진 info/render가 함께 쓴다.
  function kvTable(rows, kit) {
    return '<table class="if-kv"><tbody>' + rows.map(function (r) {
      return '<tr><th scope="row">' + kit.fmt(r[0]) + '</th><td>' + kit.fmt(String(r[1])) + '</td></tr>';
    }).join('') + '</tbody></table>';
  }

  window.IntraFig = { dir: mountDir, panel: mountPanel, kvTable: kvTable };
})();
