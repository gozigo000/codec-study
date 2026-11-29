/* 작은 그림(mini) 공용 장치 — 툴 설명에 붙는 개념도의 틀을 만들고 장면을 넘긴다. 전체 지도(study.js)와 툴 카드(card.js)가 함께 쓴다.
   정의는 단계별 파일 {stage}.mini.js가 window.MINI_DEFS[단계 이름][키]에 등록한다(다른 단계와 키가 겹쳐도 된다).
     (window.MINI_DEFS = window.MINI_DEFS || {}).intra = { dc: { title, cap, svg, steps, ms, rest }, … };
   정의는 객체 또는 그것을 돌려주는 함수다.
     title  그림 이름,  cap  한 줄 캡션(무엇을 단순화했는지),  svg  viewBox 폭 280의 인라인 SVG 문자열,
     steps  장면 수,  ms  장면 하나의 시간,  rest  움직임을 줄였을 때 서 있을 대표 장면(없으면 마지막)
   svg 안의 data-at="a"(a번 장면부터)·"a-b"(a~b번 장면만) 요소를 장면 번호에 맞춰 보이고 숨긴다. 스타일은 mini.css.
   툴 데이터의 mini 필드는 '키' 또는 ['키', …]이고, 키는 그 툴이 속한 단계에서 찾는다. 다른 단계의 그림은 '단계:키'로 가리킨다.
   file://로 열어도 동작하도록 fetch·module을 쓰지 않는다. */
(function () {
  'use strict';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function find(key, stage) {
    var D = window.MINI_DEFS || {}, k = String(key), i = k.indexOf(':');
    var set = i > 0 ? D[k.slice(0, i)] : D[stage];
    var d = set && set[i > 0 ? k.slice(i + 1) : k];
    if (typeof d === 'function') { d = d(); }
    return d && d.svg ? d : null;
  }

  // keys의 그림을 한 줄(.mn-row)로 돌려준다. 정의가 하나도 없으면 빈 문자열이다. fmt는 캡션 문자열을 HTML로 바꾸는 호출 쪽 함수.
  function html(keys, stage, fmt) {
    if (keys == null || keys === '') { return ''; }
    var count = 0;
    var h = [].concat(keys).map(function (k) {
      var d = find(k, stage);
      if (!d) { return ''; }
      var n = d.steps || 1;
      count++;
      return '<figure class="mn-fig" data-mini="' + esc(k) + '" data-steps="' + n + '" data-ms="' + (d.ms || 1100) +
        '" data-rest="' + (d.rest == null ? n - 1 : d.rest) + '"><button type="button" class="mn-stage" aria-pressed="false" aria-label="' +
        esc(d.title || k) + ' 그림' + (n > 1 ? ' — 누르면 멈춤·재생' : '') + '">' + d.svg +
        '<span class="mn-state" aria-hidden="true">멈춤</span></button><figcaption class="mn-cap">' +
        (d.title ? '<b>' + esc(d.title) + '</b> ' : '') + (fmt || esc)(d.cap || '') + '</figcaption></figure>';
    }).join('');
    return h ? '<div class="mn-row ' + (count > 1 ? 'mn-many' : 'mn-one') + '">' + h + '</div>' : '';
  }

  // root 안의 그림을 돌린다 — 화면에 보일 때만 장면을 넘기고, 누르면 멈추거나 다시 돈다.
  // 움직임 줄이기 설정이면 대표 장면에 서 있고 누를 때마다 한 장면씩 넘긴다. 돌려주는 함수를 부르면 타이머와 관찰을 모두 멈춘다
  // (그림을 DOM에서 치우기 전에 부른다).
  function run(root) {
    var still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var stops = [];
    Array.prototype.forEach.call((root || document).querySelectorAll('.mn-fig'), function (fig) {
      if (fig.__mini) { return; }
      var n = +fig.getAttribute('data-steps'), ms = +fig.getAttribute('data-ms'), step = +fig.getAttribute('data-rest');
      var btn = fig.querySelector('.mn-stage'), seen = !window.IntersectionObserver, paused = false, timer = null, io = null;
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
      fig.__mini = { show: show, steps: n, running: function () { return timer !== null; } };
      if (n < 2) { return; }
      btn.addEventListener('click', function () {
        if (still) { show((step + 1) % n); return; }
        paused = !paused;
        fig.classList.toggle('mn-paused', paused);
        btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
        sync();
      });
      if (window.IntersectionObserver) {
        io = new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; sync(); });
        io.observe(fig);
      } else { sync(); }
      stops.push(function () {
        if (io) { io.disconnect(); }
        seen = false;
        sync();
      });
    });
    return function () { stops.forEach(function (f) { f(); }); stops = []; };
  }

  window.Mini = { html: html, run: run };
})();
