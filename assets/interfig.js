/* 인터 예측 그림 — 카드 페이지 공용 부품(코덱 중립).
   1) panel: 값 고르기(select·number) + 계산 결과 한 덩어리. 결과 안의 누를 수 있는 그림(svg[data-click])을 누르면
      엔진 pickAt(params, x, y)로 새 값을 받는다. 결과 폭이 바뀌면 다시 그려 SVG 글자 크기를 화면 픽셀에 맞춘다.
   2) svg: 샘플 좌표 위에 사각형·점·선·화살표·글자를 그리는 SVG 문자열 만들기(DOM 없이 돌아 node로 검사 가능).
   3) kvTable·gridTable: 결과 표 문자열.
   panel 엔진 계약:
     defaults() → params,  normalize(params) → params,  side(선택, true면 넓은 화면에서 고르기·결과를 나란히),
     controls(params) → [{key, label, type: 'select'|'number'|'text', value, options:[{value, label}], min, max, step, note, group}],
     render(params, kit, ctx) → HTML (ctx.width: 결과 칸의 CSS 픽셀 폭, ctx.uid: 패널마다 다른 이름),  presets(선택) → [{label, params}],
     pickAt(params, x, y)(선택) → params | null — 결과 안 <svg data-click>을 누른 점의 SVG 좌표를 받는다.
     키보드로는 같은 값을 controls의 고르기로 바꿀 수 있게 엔진이 고르기를 함께 둔다.
   file://로 열어도 동작하도록 module·fetch를 쓰지 않는다. */
(function () {
  'use strict';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- 2. SVG 문자열 ---------- */

  // opts: {xMin, yMin, xMax, yMax(샘플 좌표, 끝 포함 아님), px(그릴 CSS 폭), label, items: [...]}
  // 항목: {t:'rect', x, y, w, h, cls, op} · {t:'dot', x, y, r(px), cls} · {t:'line', x1, y1, x2, y2, cls}
  //       {t:'arrow', x1, y1, x2, y2, cls} · {t:'text', x, y, text, s(배율), cls, anchor, dy}
  // 글자 크기와 점 반지름은 화면 픽셀로 받아 좌표 단위로 바꾼다 — 그림이 줄어도 글자가 작아지지 않게.
  // 누를 수 있는 그림은 opts.click을 주면 <svg data-click>이 되고, panel이 누른 점을 좌표로 바꿔 엔진 pickAt에 넘긴다
  // (작은 칸마다 단추를 두지 않으므로 터치 대상은 그림 전체 하나다).
  function svg(opts) {
    var vbW = opts.xMax - opts.xMin, vbH = opts.yMax - opts.yMin;
    var px = Math.max(120, opts.px || 480);
    var k = vbW / px; // 화면 1px이 좌표 몇 단위인가
    var fs = (opts.font || 13) * k;
    var h = '<svg class="xf-svg"' + (opts.click ? ' data-click="1"' : '') + ' viewBox="' + num(opts.xMin) + ' ' + num(opts.yMin) + ' ' + num(vbW) + ' ' + num(vbH) +
      '" width="' + Math.round(px) + '" height="' + Math.round(px * vbH / vbW) + '" role="img" aria-label="' + esc(opts.label || '') + '">';
    // 화살촉은 화살표 class마다 하나 — 촉 색이 줄 색을 따르게(class + '-head').
    var heads = [];
    opts.items.forEach(function (it) { if (it.t === 'arrow' && heads.indexOf(it.cls || '') < 0) { heads.push(it.cls || ''); } });
    var mk = opts.mk || 'xfmk';
    if (heads.length) {
      h += '<defs>' + heads.map(function (c, i) {
        return '<marker id="' + esc(mk + '-' + i) + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">' +
          '<path d="M0 0L10 5L0 10z" class="xf-arrowhead' + (c ? ' ' + esc(c.split(' ')[0]) + '-head' : '') + '"/></marker>';
      }).join('') + '</defs>';
    }
    opts.items.forEach(function (it) {
      var c = it.cls ? ' class="' + esc(it.cls) + '"' : '';
      if (it.t === 'rect') {
        h += '<rect x="' + num(it.x) + '" y="' + num(it.y) + '" width="' + num(it.w) + '" height="' + num(it.h) + '"' + c +
          (it.op !== undefined ? ' fill-opacity="' + num(it.op) + '"' : '') + '/>';
      } else if (it.t === 'dot') {
        h += '<circle cx="' + num(it.x) + '" cy="' + num(it.y) + '" r="' + num((it.r || 5) * k) + '"' + c + '/>';
      } else if (it.t === 'line') {
        h += '<line x1="' + num(it.x1) + '" y1="' + num(it.y1) + '" x2="' + num(it.x2) + '" y2="' + num(it.y2) + '"' + c + '/>';
      } else if (it.t === 'arrow') {
        h += '<line x1="' + num(it.x1) + '" y1="' + num(it.y1) + '" x2="' + num(it.x2) + '" y2="' + num(it.y2) + '"' + c +
          ' marker-end="url(#' + esc(mk + '-' + heads.indexOf(it.cls || '')) + ')"/>';
      } else if (it.t === 'text') {
        h += '<text x="' + num(it.x) + '" y="' + num(it.y + (it.dy || 0.35) * fs * (it.s || 1)) + '" font-size="' + num(fs * (it.s || 1)) + '"' +
          ' text-anchor="' + (it.anchor || 'middle') + '" stroke-width="' + num(3 * k) + '"' + (it.cls ? c : ' class="xf-lab"') + '>' + esc(it.text) + '</text>';
      }
    });
    return h + '</svg>';
  }

  function num(v) { return Math.round(v * 1000) / 1000; }

  /* ---------- 3. 표 ---------- */

  function kvTable(rows, kit) {
    return '<table class="xf-kv"><tbody>' + rows.map(function (r) {
      return '<tr><th scope="row">' + kit.fmt(r[0]) + '</th><td>' + kit.fmt(String(r[1])) + '</td></tr>';
    }).join('') + '</tbody></table>';
  }

  // head: 머리 칸 문자열들, rows: [{cells, on, cls}] — 칸은 fmt를 거친다. 넓은 표는 감싼 칸에서 가로로 굴린다.
  // numeric이면 숫자 칸을 오른쪽으로 맞춘다.
  function gridTable(head, rows, kit, caption, numeric) {
    // 설명은 가로로 굴리는 칸 밖에 두어 좁은 화면에서도 잘리지 않게 한다.
    return (caption ? '<p class="xf-cap">' + kit.fmt(caption) + '</p>' : '') +
      '<div class="xf-tw" tabindex="0" role="region" aria-label="' + esc(caption || '표') + '"><table class="xf-grid' + (numeric ? ' num' : '') + '">' +
      '<thead><tr>' + head.map(function (c) { return '<th scope="col">' + kit.fmt(String(c)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr' + (r.on ? ' class="on"' : (r.cls ? ' class="' + esc(r.cls) + '"' : '')) + '>' + r.cells.map(function (c, i) {
          return (i === 0 ? '<th scope="row">' : '<td>') + kit.fmt(String(c)) + (i === 0 ? '</th>' : '</td>');
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- 1. 계산기 패널 ---------- */

  var seq = 0;

  function controlsHTML(list, uid, kit) {
    var h = '', group = null;
    list.forEach(function (c) {
      if (c.group && c.group !== group) {
        group = c.group;
        h += '<p class="xf-ctl-group">' + kit.fmt(group) + '</p>';
      }
      var id = uid + '-' + c.key;
      // 글 입력은 줄 전체를 쓴다(수 열이 잘리지 않게).
      h += '<div class="bt-ctl-row xf-ctl-row' + (c.type === 'text' ? ' xf-wide' : '') + '"><label for="' + id + '">' + kit.fmt(c.label) + '</label>';
      if (c.type === 'number') {
        h += '<input type="number" inputmode="numeric" id="' + id + '" data-key="' + esc(c.key) + '" value="' + esc(String(c.value)) + '"' +
          (c.min !== undefined ? ' min="' + c.min + '"' : '') + (c.max !== undefined ? ' max="' + c.max + '"' : '') +
          ' step="' + (c.step || 1) + '">';
      } else if (c.type === 'text') {
        // 쉼표로 가른 수 열처럼 한 줄 글을 받는다 — 해석은 엔진 normalize가 맡는다.
        h += '<input type="text" id="' + id + '" data-key="' + esc(c.key) + '" value="' + esc(String(c.value)) + '" autocomplete="off" spellcheck="false">';
      } else {
        h += '<select id="' + id + '" data-key="' + esc(c.key) + '">' + c.options.map(function (o) {
          return '<option value="' + esc(String(o.value)) + '"' + (String(o.value) === String(c.value) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
        }).join('') + '</select>';
      }
      h += (c.note ? '<span class="bt-ctl-note">' + kit.fmt(c.note) + '</span>' : '') + '</div>';
    });
    return h;
  }

  function panel(host, engine, kit) {
    var uid = 'xfp' + (++seq);
    var params = engine.normalize(engine.defaults());
    // engine.side면 넓은 화면에서 고르기(왼쪽)와 결과(오른쪽)를 나란히 둔다 — 고르기가 많은 그림용.
    host.innerHTML = '<div class="xf-panel' + (engine.side ? ' xf-side' : '') + '"><div class="xf-left"><div class="bt-ctl xf-ctl"></div>' +
      (engine.presets && engine.presets.length ? '<div class="bt-presets xf-presets">' + engine.presets.map(function (p, i) {
        return '<button type="button" class="bt-btn" data-preset="' + i + '">' + esc(p.label) + '</button>';
      }).join('') + '</div>' : '') +
      '</div><div class="xf-out" aria-live="polite"></div></div>';
    var ctl = host.querySelector('.xf-ctl');
    var out = host.querySelector('.xf-out');
    var lastW = 0;

    function width() { return out.clientWidth || host.clientWidth || 480; }
    function renderOut() { lastW = width(); out.innerHTML = engine.render(params, kit, { width: lastW, uid: uid }); }
    function render() {
      ctl.innerHTML = controlsHTML(engine.controls(params), uid, kit);
      renderOut();
    }
    function setKey(k, v) {
      var next = {};
      Object.keys(params).forEach(function (q) { next[q] = params[q]; });
      next[k] = typeof params[k] === 'number' ? Number(v) : v;
      params = engine.normalize(next);
      render();
      var again = ctl.querySelector('[data-key="' + k + '"]');
      if (again) { again.focus(); }
    }
    ctl.addEventListener('change', function (e) {
      var s = e.target.closest('select, input');
      if (!s) { return; }
      setKey(s.getAttribute('data-key'), s.value);
    });
    ctl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches && e.target.matches('input')) { setKey(e.target.getAttribute('data-key'), e.target.value); }
    });
    var pb = host.querySelector('.xf-presets');
    if (pb) {
      pb.addEventListener('click', function (e) {
        var b = e.target.closest('[data-preset]');
        if (!b) { return; }
        params = engine.normalize(engine.presets[Number(b.getAttribute('data-preset'))].params);
        render();
      });
    }
    // 그림을 누른 화면 점을 SVG 좌표(엔진이 쓰는 샘플 좌표)로 바꿔 엔진에 넘긴다.
    out.addEventListener('click', function (e) {
      if (!engine.pickAt || !e.target.closest) { return; }
      var s = e.target.closest('svg[data-click]');
      if (!s || !s.getScreenCTM) { return; }
      var ctm = s.getScreenCTM();
      if (!ctm) { return; }
      var pt = s.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      var q = pt.matrixTransform(ctm.inverse());
      var np = engine.pickAt(params, q.x, q.y);
      if (!np) { return; }
      params = engine.normalize(np);
      render();
    });
    var timer = null;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { if (Math.abs(width() - lastW) > 8) { renderOut(); } }, 150);
    });
    render();
    return {
      get: function () { return params; },
      set: function (p) { params = engine.normalize(p); render(); }
    };
  }

  // 그림이 들어갈 픽셀 폭 — 결과 칸 폭과 상한 중 작은 쪽.
  function fitWidth(ctx, max) { return Math.max(200, Math.min(max || 560, (ctx && ctx.width) || 480)); }

  window.InterFig = { panel: panel, svg: svg, kvTable: kvTable, gridTable: gridTable, fitWidth: fitWidth, esc: esc };
})();
