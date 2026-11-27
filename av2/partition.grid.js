/* AV2 분할 카드 — 블록 크기 × 분할 유형 표 보기.
   칸의 값은 그림 엔진(partition.fig.js)이 첨부 표(all_tables.h)에서 옮긴 Partition_Subsize·H_Partition_Midsize 그대로다.
   넓은 화면은 격자 하나, 720px 이하는 유형을 하나 골라 그 유형의 값만 블록 크기별 칸으로 보인다(두 꼴을 함께 그리고 CSS가 고른다).
   그림에서 블록을 고르면(blocktree의 'bt-select') 그 크기의 행을 강조하고, 그 블록 크기를 내준 칸(부모 크기 행 × 부모가 고른 유형 열,
   HORZ_3·VERT_3 가운데 조각이면 H_Partition_Midsize 열, 4A·4B의 큰·중간 조각이면 decode_partition이 HORZ·VERT 열을 한 번·두 번 찾은 칸)에 테를 두른다.
   CardKit(card.js)이 정의된 뒤 그리므로 card.js보다 먼저 읽어 첫 'bt-select'도 받는다. */
(function () {
  'use strict';

  var C = window.CARD, F = window.CARD_FIG;
  var host = document.getElementById('fig-grid');
  var figHost = document.getElementById('fig-host');
  if (!C || !C.figure || !C.figure.grid || !F || !F.tables || !host) { return; }
  var G = C.figure.grid, T = F.tables;
  var NB = T.BS.length, INV = T.BLOCK_INVALID;
  var HORZ = 1, VERT = 2, HORZ_3 = 3, VERT_3 = 4;

  // 열: 분할 유형 10가지(값 0~9) + H_Partition_Midsize
  var COLS = T.P.map(function (p, i) { return { key: String(i), p: i, name: p.replace('PARTITION_', '') }; });
  COLS.push({ key: 'mid', p: -1, name: 'H_Partition_Midsize', short: '가운데 (Midsize)' });

  var rendered = false;
  var pick = String(9); // 좁은 화면에서 처음 보이는 유형 — PARTITION_SPLIT
  var cur = { b: -1, src: null, how: '' }; // src: {b, col} — 고른 블록의 크기를 내준 칸

  function sz(b) { return T.BS[b][0] + '×' + T.BS[b][1]; }
  function val(col, b) { return col.p < 0 ? T.H_PARTITION_MIDSIZE[b] : T.PARTITION_SUBSIZE[col.p][b]; }

  // 칸 설명(마우스를 올리면 보임): 4A·4B의 큰·중간 조각과 3조각 유형의 가운데 조각
  function tip(col, b) {
    var v = val(col, b);
    var head = (col.p < 0 ? 'H_Partition_Midsize[ ' : 'Partition_Subsize[ ' + T.P[col.p] + ' ][ ') + T.bname(b) + ' ] = ' + (v === INV ? 'BLOCK_INVALID' : T.bname(v));
    if (v === INV || col.p < 0) { return head; }
    if (col.p >= 5 && col.p <= 8) {
      var dir = col.p <= 6 ? HORZ : VERT;
      var big = T.PARTITION_SUBSIZE[dir][b], med = T.PARTITION_SUBSIZE[dir][big];
      return head + ' · 큰 조각 ' + T.bname(big) + ' · 중간 조각 ' + T.bname(med);
    }
    if (col.p === HORZ_3 || col.p === VERT_3) { return head + ' · 가운데 두 조각 ' + T.bname(T.H_PARTITION_MIDSIZE[b]); }
    return head;
  }

  function cellHTML(col, b) {
    var v = val(col, b);
    var cls = (col.p < 0 ? 'sg-mid' : '') + (v === INV ? ' sg-inv' : '');
    var body = v === INV ? '<span aria-hidden="true">—</span><span class="sg-sr">BLOCK_INVALID</span>' : sz(v);
    return '<td class="' + cls + '" data-b="' + b + '" data-col="' + col.key + '" title="' + K().esc(tip(col, b)) + '">' + body + '</td>';
  }

  function K() { return window.CardKit; }

  function wideHTML() {
    var h = '<div class="table-wrap sg-wide"><table class="sg-table"><caption class="sg-sr">' + K().esc(G.title) + '</caption><thead><tr>' +
      '<th scope="col" class="sg-corner">블록 크기 <span class="sg-p">값</span></th>';
    COLS.forEach(function (c) {
      h += '<th scope="col" class="' + (c.p < 0 ? 'sg-mid' : '') + '" data-col="' + c.key + '">' +
        (c.p < 0 ? '<code>H_<wbr>Partition_<wbr>Midsize</code>' : '<span class="sg-p">' + c.p + '</span>' + K().esc(c.name.replace(/_/g, '_​'))) + '</th>';
    });
    h += '</tr></thead><tbody>';
    for (var b = 0; b < NB; b++) {
      h += '<tr data-b="' + b + '"><th scope="row"><span class="sg-no">' + b + '</span>' + sz(b) + '</th>';
      COLS.forEach(function (c) { h += cellHTML(c, b); });
      h += '</tr>';
    }
    return h + '</tbody></table></div>';
  }

  function pickHTML() {
    return '<div class="sg-pick" role="group" aria-label="보일 분할 유형 고르기">' + COLS.map(function (c) {
      return '<button type="button" data-col="' + c.key + '" aria-pressed="' + (c.key === pick ? 'true' : 'false') + '">' +
        K().esc(c.short || c.name) + '</button>';
    }).join('') + '</div>';
  }

  function listHTML() {
    var col = COLS.filter(function (c) { return c.key === pick; })[0];
    var n = 0, h = '';
    for (var b = 0; b < NB; b++) {
      var v = val(col, b);
      if (v !== INV) { n++; }
      h += '<li class="' + (v === INV ? 'inv' : '') + '" data-b="' + b + '" title="' + K().esc(tip(col, b)) + '">' +
        '<span class="sg-b">' + sz(b) + '</span><span class="sg-v">' + (v === INV ? '<span aria-hidden="true">—</span><span class="sg-sr">BLOCK_INVALID</span>' : sz(v)) + '</span></li>';
    }
    var label = col.p < 0 ? '<code>H_Partition_Midsize</code>' : '<code>PARTITION_' + K().esc(col.name) + '</code>';
    return '<p class="sg-count">' + label + ' — 값이 있는 블록 크기 ' + n + ' / ' + NB + '</p><ol class="sg-list">' + h + '</ol>';
  }

  function render() {
    if (rendered || !K()) { return; }
    rendered = true;
    host.innerHTML = '<h3 class="subhead" id="' + K().esc(G.id) + '">' + K().esc(G.title) + '</h3>' +
      '<p class="sub-lead">' + K().fmt(G.lead) + '</p>' +
      '<p class="sg-cur" aria-live="polite"></p>' +
      wideHTML() +
      '<div class="sg-narrow"><p class="sub-lead">' + K().fmt(G.narrowLead || '') + '</p>' + pickHTML() + '<div class="sg-listbox">' + listHTML() + '</div></div>' +
      K().chipsHTML(G.refs);
    host.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.sg-pick button');
      if (!btn) { return; }
      setPick(btn.getAttribute('data-col'));
    });
    mark();
  }

  function setPick(key) {
    pick = key;
    Array.prototype.forEach.call(host.querySelectorAll('.sg-pick button'), function (x) {
      x.setAttribute('aria-pressed', x.getAttribute('data-col') === pick ? 'true' : 'false');
    });
    host.querySelector('.sg-listbox').innerHTML = listHTML();
    mark();
  }

  // 고른 블록의 행 강조, 그 크기를 내준 칸의 테, 한 줄 설명
  function mark() {
    if (!rendered) { return; }
    Array.prototype.forEach.call(host.querySelectorAll('.cur, .src'), function (x) { x.classList.remove('cur'); x.classList.remove('src'); });
    var line = host.querySelector('.sg-cur');
    if (cur.b < 0) { line.textContent = ''; return; }
    var row = host.querySelector('.sg-table tr[data-b="' + cur.b + '"]');
    if (row) { row.classList.add('cur'); }
    var own = host.querySelector('.sg-list li[data-b="' + cur.b + '"]');
    if (own) { own.classList.add('cur'); }
    var t = '그림에서 고른 블록: ' + T.bname(cur.b) + ' (행 ' + cur.b + ')';
    if (cur.src) {
      var td = host.querySelector('.sg-table td[data-b="' + cur.src.b + '"][data-col="' + cur.src.col + '"]');
      if (td) { td.classList.add('src'); }
      if (cur.src.col === pick) {
        var li = host.querySelector('.sg-list li[data-b="' + cur.src.b + '"]');
        if (li) { li.classList.add('src'); }
      }
      t += ' · 크기를 내준 칸: ' + cur.how;
    } else {
      t += ' — superblock(뿌리)';
    }
    line.textContent = t;
  }

  // 자식 크기가 어느 표 칸에서 왔는지 — decode_partition이 표를 찾는 순서 그대로
  function source(n, parent) {
    if (!parent || !parent.choice) { return null; }
    var p = T.P.indexOf(parent.choice.id), pb = T.bidx(parent.w, parent.h), b = T.bidx(n.w, n.h);
    var tbl = function (q, bb) { return 'Partition_Subsize[ ' + T.P[q] + ' ][ ' + T.bname(bb) + ' ]'; };
    if (T.PARTITION_SUBSIZE[p][pb] === b) { return { b: pb, col: String(p), how: tbl(p, pb) + ' (subSize)' }; }
    if ((p === HORZ_3 || p === VERT_3) && T.H_PARTITION_MIDSIZE[pb] === b) { return { b: pb, col: 'mid', how: 'H_Partition_Midsize[ ' + T.bname(pb) + ' ]' }; }
    if (p >= 5 && p <= 8) {
      var dir = p <= 6 ? HORZ : VERT, big = T.PARTITION_SUBSIZE[dir][pb];
      if (big === b) { return { b: pb, col: String(dir), how: tbl(dir, pb) + ' (bSizeBig)' }; }
      if (T.PARTITION_SUBSIZE[dir][big] === b) { return { b: big, col: String(dir), how: tbl(dir, big) + ' (bsizeMed)' }; }
    }
    return null;
  }

  function onSelect(e) {
    render();
    var n = e.detail && e.detail.node;
    if (!n) { return; }
    cur.b = T.bidx(n.w, n.h);
    cur.src = source(n, e.detail.parent);
    cur.how = cur.src ? cur.src.how : '';
    // 좁은 화면 목록은 크기를 내준 칸의 열로 바꿔 그 칸이 보이게 한다.
    if (cur.src && cur.src.col !== pick) { setPick(cur.src.col); } else { mark(); }
  }

  if (figHost) { figHost.addEventListener('bt-select', onSelect); }
  document.addEventListener('DOMContentLoaded', render);
})();
