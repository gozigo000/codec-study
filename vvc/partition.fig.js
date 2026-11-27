/* VVC 분할 그림 엔진 — CTU에서 quadtree → multi-type tree로 나누는 규칙.
   근거(JVET-AN2001-v2): 허용 판정 6.4.1~6.4.3, 구문 조건·자식 위치 7.3.11.4 coding_tree, 추론 규칙·MttSplitMode 표 7.4.12.4,
   제약 변수 7.4.3.4·7.4.8. 계산은 treeType SINGLE_TREE, modeType MODE_TYPE_ALL로 한다
   (ModeTypeCondition이 0인 경우 — 예: sps_chroma_format_idc가 0 또는 3 — 와 같다).
   좌표는 CTU 왼쪽 위를 원점으로 둔다. 그림 경계 판정(x0 + cbWidth > 그림 너비)은 원점을 옮겨도 같으므로
   그림 너비·높이 대신 "CTU 안에 남은 그림 너비·높이"를 쓴다. DOM을 쓰지 않아 node에서도 돈다. */
(function () {
  'use strict';

  var MODE_LABEL = {
    LEAF: '분할 안 함 (CU)',
    QT: '쿼드트리 4분할 (QT)',
    SPLIT_BT_VER: 'BT 수직 — 좌우 2분할 (SPLIT_BT_VER)',
    SPLIT_BT_HOR: 'BT 수평 — 위아래 2분할 (SPLIT_BT_HOR)',
    SPLIT_TT_VER: 'TT 수직 — 좌우 1:2:1 (SPLIT_TT_VER)',
    SPLIT_TT_HOR: 'TT 수평 — 위아래 1:2:1 (SPLIT_TT_HOR)'
  };
  var ORDER = ['LEAF', 'QT', 'SPLIT_BT_VER', 'SPLIT_BT_HOR', 'SPLIT_TT_VER', 'SPLIT_TT_HOR'];

  function lg(n) { return Math.round(Math.log(n) / Math.LN2); }
  function pow2(a, b) { var o = []; for (var e = a; e <= b; e++) { o.push(1 << e); } return o; }
  function clampTo(v, list) {
    if (list.indexOf(v) >= 0) { return v; }
    var best = list[0];
    list.forEach(function (x) { if (Math.abs(x - v) < Math.abs(best - v)) { best = x; } });
    return best;
  }

  // 예시 기본값 — 규격이 정한 기본값이 아니라 그림을 처음 열 때의 값이다.
  function defaults() {
    return { ctb: 128, minCb: 4, minQt: 16, maxMtt: 3, maxBt: 128, maxTt: 64, picW: 128, picH: 128 };
  }

  // 값 범위는 7.4.3.4의 SPS 의미 정의를 따른다.
  function ranges(p) {
    var ctbL = lg(p.ctb);
    var r = {};
    r.ctb = [32, 64, 128];                                  // sps_log2_ctu_size_minus5 0..2
    r.minCb = pow2(2, Math.min(6, ctbL));                   // sps_log2_min_luma_coding_block_size_minus2 0..Min(4, ctu+3)
    var cbL = lg(clampTo(p.minCb, r.minCb));
    r.minQt = pow2(cbL, Math.min(6, ctbL));                 // log2_diff_min_qt_min_cb 0..Min(6, CtbLog2SizeY) − MinCbLog2SizeY
    var qtL = lg(clampTo(p.minQt, r.minQt));
    r.maxMtt = []; for (var d = 0; d <= 2 * (ctbL - cbL); d++) { r.maxMtt.push(d); } // 0..2*(CtbLog2SizeY − MinCbLog2SizeY)
    var mtt = clampTo(p.maxMtt, r.maxMtt);
    r.maxBt = mtt === 0 ? [1 << qtL] : pow2(qtL, ctbL);    // log2_diff_max_bt_min_qt 0..CtbLog2SizeY − MinQtLog2Size (깊이 0이면 없음 → 0)
    r.maxTt = mtt === 0 ? [1 << qtL] : pow2(qtL, Math.min(6, ctbL)); // 0..Min(6, CtbLog2SizeY) − MinQtLog2Size
    var step = Math.max(8, clampTo(p.minCb, r.minCb));      // 그림 너비·높이는 Max(8, MinCbSizeY)의 배수
    r.pic = []; for (var v = step; v <= p.ctb; v += step) { r.pic.push(v); }
    return r;
  }

  function normalize(p) {
    var q = {};
    Object.keys(p).forEach(function (k) { q[k] = p[k]; });
    q.ctb = clampTo(q.ctb, [32, 64, 128]);
    ['minCb', 'minQt', 'maxMtt', 'maxBt', 'maxTt'].forEach(function (k) { q[k] = clampTo(q[k], ranges(q)[k]); });
    var r = ranges(q);
    q.picW = clampTo(q.picW, r.pic);
    q.picH = clampTo(q.picH, r.pic);
    return q;
  }

  function opts(list, fn) { return list.map(function (v) { return { value: v, label: fn ? fn(v) : String(v) }; }); }

  function controls(p) {
    var r = ranges(p);
    return [
      { key: 'ctb', label: '`CtbSizeY` (CTU 한 변)', value: p.ctb, options: opts(r.ctb, function (v) { return v + ' (sps_log2_ctu_size_minus5 = ' + (lg(v) - 5) + ')'; }) },
      { key: 'minCb', label: '`MinCbSizeY` = `MinBtSizeY` = `MinTtSizeY`', value: p.minCb, options: opts(r.minCb) },
      { key: 'minQt', label: '`MinQtSizeY` (QT 잎 최소)', value: p.minQt, options: opts(r.minQt) },
      { key: 'maxMtt', label: '`MaxMttDepthY` (MTT 최대 깊이)', value: p.maxMtt, options: opts(r.maxMtt) },
      { key: 'maxBt', label: '`MaxBtSizeY` (BT 가능한 최대 변)', value: p.maxBt, options: opts(r.maxBt), note: p.maxMtt === 0 ? '깊이 0이면 차이 값이 없어 `MinQtSizeY`와 같다.' : '' },
      { key: 'maxTt', label: '`MaxTtSizeY` (TT 가능한 최대 변)', value: p.maxTt, options: opts(r.maxTt) },
      { key: 'picW', label: 'CTU 안에 남은 그림 너비', value: p.picW, options: opts(r.pic, function (v) { return v === p.ctb ? v + ' (경계 없음)' : String(v); }), note: '그림 너비는 Max(8, `MinCbSizeY`)의 배수다.' },
      { key: 'picH', label: 'CTU 안에 남은 그림 높이', value: p.picH, options: opts(r.pic, function (v) { return v === p.ctb ? v + ' (경계 없음)' : String(v); }) }
    ];
  }

  function root(p) {
    return { x: 0, y: 0, w: p.ctb, h: p.ctb, cqt: 0, mtt: 0, dOff: 0, part: 0, parentMode: null };
  }

  /* ---------- 6.4.1~6.4.3 허용 판정 (거절 이유를 함께 돌려준다) ---------- */

  function allowQt(n, p) {
    if (n.w <= p.minQt) { return 'cbSize(' + n.w + ') ≤ `MinQtSizeY`(' + p.minQt + ')'; }
    if (n.mtt !== 0) { return 'mttDepth ≠ 0 — MTT 아래에서는 QT를 다시 쓸 수 없음'; }
    return '';
  }

  function allowBt(n, p, ver) {
    var cbSize = ver ? n.w : n.h;
    var maxMtt = p.maxMtt + n.dOff;
    var xOut = n.x + n.w > p.picW, yOut = n.y + n.h > p.picH;
    if (cbSize <= p.minCb) { return 'cbSize(' + cbSize + ') ≤ `MinBtSizeY`(' + p.minCb + ')'; }
    if (n.w > p.maxBt || n.h > p.maxBt) { return '변이 `MaxBtSizeY`(' + p.maxBt + ')보다 큼'; }
    if (n.mtt >= maxMtt) { return 'mttDepth(' + n.mtt + ') ≥ maxMttDepth(' + maxMtt + ')'; }
    if (ver && yOut) { return '아래 그림 경계를 넘는 블록은 수직 BT 불가'; }
    if (ver && n.h > 64 && xOut) { return '높이 > 64이고 오른쪽 경계를 넘음'; }
    if (!ver && n.w > 64 && yOut) { return '너비 > 64이고 아래 경계를 넘음'; }
    if (xOut && yOut && n.w > p.minQt) { return '오른쪽·아래 경계를 함께 넘고 너비 > `MinQtSizeY`'; }
    if (!ver && xOut && !yOut) { return '오른쪽 경계만 넘는 블록은 수평 BT 불가'; }
    if (n.mtt > 0 && n.part === 1 && n.parentMode === (ver ? 'SPLIT_TT_VER' : 'SPLIT_TT_HOR')) { return '같은 방향 TT의 가운데 조각(partIdx 1)'; }
    if (ver && n.w <= 64 && n.h > 64) { return '너비 ≤ 64, 높이 > 64 블록의 수직 BT'; }
    if (!ver && n.w > 64 && n.h <= 64) { return '너비 > 64, 높이 ≤ 64 블록의 수평 BT'; }
    return '';
  }

  function allowTt(n, p, ver) {
    var cbSize = ver ? n.w : n.h;
    var maxMtt = p.maxMtt + n.dOff;
    var lim = Math.min(64, p.maxTt);
    if (cbSize <= 2 * p.minCb) { return 'cbSize(' + cbSize + ') ≤ 2 × `MinTtSizeY`(' + 2 * p.minCb + ')'; }
    if (n.w > lim || n.h > lim) { return '변이 Min(64, `MaxTtSizeY`) = ' + lim + '보다 큼'; }
    if (n.mtt >= maxMtt) { return 'mttDepth(' + n.mtt + ') ≥ maxMttDepth(' + maxMtt + ')'; }
    if (n.x + n.w > p.picW || n.y + n.h > p.picH) { return '그림 경계를 넘는 블록은 TT 불가'; }
    return '';
  }

  function allowedAll(n, p) {
    return {
      QT: allowQt(n, p),
      SPLIT_BT_VER: allowBt(n, p, true),
      SPLIT_BT_HOR: allowBt(n, p, false),
      SPLIT_TT_VER: allowTt(n, p, true),
      SPLIT_TT_HOR: allowTt(n, p, false)
    };
  }

  /* ---------- 7.3.11.4 구문 조건 + 7.4.12.4 추론 ---------- */

  function options(n, p) {
    var why = allowedAll(n, p);
    var ok = {};
    Object.keys(why).forEach(function (k) { ok[k] = !why[k]; });
    var anyMtt = ok.SPLIT_BT_VER || ok.SPLIT_BT_HOR || ok.SPLIT_TT_VER || ok.SPLIT_TT_HOR;
    var any = anyMtt || ok.QT;
    var inside = n.x + n.w <= p.picW && n.y + n.h <= p.picH;
    var cuSig = any && inside;
    var cuInf = inside ? 0 : 1;
    var qtSig = anyMtt && ok.QT;
    var qtInf = (!any || ok.QT) ? 1 : 0; // split_cu_flag가 1일 때의 추론
    var note = '';
    if (!cuSig) {
      note = cuInf ? '블록이 그림 경계를 넘어 `split_cu_flag`가 없고 1로 추론된다 — 반드시 나뉜다.' :
        '허용되는 분할이 없어 `split_cu_flag`가 없고 0으로 추론된다 — CU가 된다.';
    }
    if (!any && !inside) { note += ' 허용 분할이 하나도 없으므로 `split_qt_flag`는 1로 추론된다(강제 QT).'; }

    var items = [];
    // 분할 안 함
    var leafOk = cuSig || cuInf === 0;
    items.push({ id: 'LEAF', label: MODE_LABEL.LEAF, leaf: true, allowed: leafOk,
      reason: leafOk ? null : { text: '`split_cu_flag`가 1로 추론되어 잎으로 둘 수 없음' },
      syms: [{ n: 'split_cu_flag', v: 0, how: cuSig ? '신호' : '추론' }] });
    var canSplit = cuSig || cuInf === 1;
    var cuSym = { n: 'split_cu_flag', v: 1, how: cuSig ? '신호' : '추론' };
    // QT
    var qtOk = canSplit && (qtSig || qtInf === 1);
    items.push({ id: 'QT', label: MODE_LABEL.QT, allowed: qtOk,
      reason: qtOk ? null : { text: !canSplit ? '`split_cu_flag`가 0으로 추론됨' : 'allowSplitQt = FALSE: ' + why.QT },
      syms: [cuSym, { n: 'split_qt_flag', v: 1, how: qtSig ? '신호' : '추론' }] });
    // MTT 네 가지
    ['SPLIT_BT_VER', 'SPLIT_BT_HOR', 'SPLIT_TT_VER', 'SPLIT_TT_HOR'].forEach(function (m) {
      var reach = canSplit && (qtSig || qtInf === 0);
      var good = reach && ok[m];
      var it = { id: m, label: MODE_LABEL[m], allowed: good, syms: null, reason: null };
      if (!good) {
        var flag = { SPLIT_BT_VER: 'allowSplitBtVer', SPLIT_BT_HOR: 'allowSplitBtHor', SPLIT_TT_VER: 'allowSplitTtVer', SPLIT_TT_HOR: 'allowSplitTtHor' }[m];
        it.reason = { text: !canSplit ? '`split_cu_flag`가 0으로 추론됨' :
          (!ok[m] ? flag + ' = FALSE: ' + why[m] : '`split_qt_flag`가 1로 추론되어 MTT로 갈 수 없음') };
      } else {
        it.syms = mttSyms(m, ok, cuSym, qtSig);
      }
      items.push(it);
    });
    return { note: note, items: items };
  }

  // 고른 MTT 분할에 대해 mtt_split_cu_vertical_flag·mtt_split_cu_binary_flag가 신호되는지 추론되는지 정한다.
  function mttSyms(m, ok, cuSym, qtSig) {
    var vert = (m === 'SPLIT_BT_VER' || m === 'SPLIT_TT_VER') ? 1 : 0;
    var bin = (m === 'SPLIT_BT_VER' || m === 'SPLIT_BT_HOR') ? 1 : 0;
    var vSig = (ok.SPLIT_BT_HOR || ok.SPLIT_TT_HOR) && (ok.SPLIT_BT_VER || ok.SPLIT_TT_VER);
    var vInf = (ok.SPLIT_BT_HOR || ok.SPLIT_TT_HOR) ? 0 : 1;
    if (!vSig && vInf !== vert) { throw new Error('vertical 추론 모순: ' + m); }
    var bSig = (ok.SPLIT_BT_VER && ok.SPLIT_TT_VER && vert === 1) || (ok.SPLIT_BT_HOR && ok.SPLIT_TT_HOR && vert === 0);
    var bInf;
    if (!ok.SPLIT_BT_VER && !ok.SPLIT_BT_HOR) { bInf = 0; }
    else if (!ok.SPLIT_TT_VER && !ok.SPLIT_TT_HOR) { bInf = 1; }
    else if (ok.SPLIT_BT_HOR && ok.SPLIT_TT_VER) { bInf = 1 - vert; }
    else { bInf = vert; }
    if (!bSig && bInf !== bin) { throw new Error('binary 추론 모순: ' + m); }
    return [cuSym, { n: 'split_qt_flag', v: 0, how: qtSig ? '신호' : '추론' },
      { n: 'mtt_split_cu_vertical_flag', v: vert, how: vSig ? '신호' : '추론' },
      { n: 'mtt_split_cu_binary_flag', v: bin, how: bSig ? '신호' : '추론' }];
  }

  /* ---------- 7.3.11.4 자식 coding_tree 호출 ---------- */

  function child(n, x, y, w, h, part, mode, p, dOff) {
    return { x: x, y: y, w: w, h: h, cqt: n.cqt, mtt: n.mtt + 1, dOff: dOff, part: part, parentMode: mode };
  }

  function split(n, id, p) {
    var x0 = n.x, y0 = n.y, w = n.w, h = n.h, kids = [], x1, y1, x2, y2, c;
    if (id === 'QT') {
      x1 = x0 + w / 2; y1 = y0 + h / 2;
      var q = [[x0, y0, true], [x1, y0, x1 < p.picW], [x0, y1, y1 < p.picH], [x1, y1, x1 < p.picW && y1 < p.picH]];
      q.forEach(function (e, i) {
        kids.push({ x: e[0], y: e[1], w: w / 2, h: h / 2, cqt: n.cqt + 1, mtt: 0, dOff: 0, part: i, parentMode: null, outside: !e[2] });
      });
    } else if (id === 'SPLIT_BT_VER') {
      var dv = n.dOff + (x0 + w > p.picW ? 1 : 0);
      x1 = x0 + w / 2;
      kids.push(child(n, x0, y0, w / 2, h, 0, id, p, dv));
      c = child(n, x1, y0, w / 2, h, 1, id, p, dv); c.outside = !(x1 < p.picW); kids.push(c);
    } else if (id === 'SPLIT_BT_HOR') {
      var dh = n.dOff + (y0 + h > p.picH ? 1 : 0);
      y1 = y0 + h / 2;
      kids.push(child(n, x0, y0, w, h / 2, 0, id, p, dh));
      c = child(n, x0, y1, w, h / 2, 1, id, p, dh); c.outside = !(y1 < p.picH); kids.push(c);
    } else if (id === 'SPLIT_TT_VER') {
      x1 = x0 + w / 4; x2 = x0 + 3 * w / 4;
      kids.push(child(n, x0, y0, w / 4, h, 0, id, p, n.dOff));
      kids.push(child(n, x1, y0, w / 2, h, 1, id, p, n.dOff));
      kids.push(child(n, x2, y0, w / 4, h, 2, id, p, n.dOff));
    } else if (id === 'SPLIT_TT_HOR') {
      y1 = y0 + h / 4; y2 = y0 + 3 * h / 4;
      kids.push(child(n, x0, y0, w, h / 4, 0, id, p, n.dOff));
      kids.push(child(n, x0, y1, w, h / 2, 1, id, p, n.dOff));
      kids.push(child(n, x0, y2, w, h / 4, 2, id, p, n.dOff));
    }
    return kids;
  }

  function describe(n) {
    return '위치 (' + n.x + ', ' + n.y + ') · cqtDepth ' + n.cqt + ' · mttDepth ' + n.mtt +
      (n.dOff ? ' · depthOffset ' + n.dOff : '') + (n.parentMode ? ' · 부모 ' + n.parentMode + ' 의 partIdx ' + n.part : '');
  }

  function frame(p) { return { w: p.picW, h: p.picH, size: p.ctb }; }

  var engine = {
    defaults: defaults, normalize: normalize, controls: controls, root: root, options: options,
    split: split, describe: describe, frame: frame, allowedAll: allowedAll, labels: MODE_LABEL, order: ORDER,
    presets: [
      { label: '예시 1: QT 뒤 TT·BT', params: { ctb: 128, minCb: 4, minQt: 16, maxMtt: 3, maxBt: 128, maxTt: 64, picW: 128, picH: 128 },
        ops: ['QT', 'SPLIT_TT_VER', '-', 'SPLIT_BT_HOR', '-', '-', '-', 'QT', '-', '-', '-', '-', 'SPLIT_BT_VER'] },
      { label: '예시 2: 오른쪽 그림 경계', params: { ctb: 128, minCb: 4, minQt: 16, maxMtt: 3, maxBt: 128, maxTt: 64, picW: 72, picH: 128 },
        ops: ['QT', '-', 'SPLIT_BT_VER', 'SPLIT_BT_VER', 'SPLIT_BT_VER'] }
    ]
  };

  if (typeof window !== 'undefined') { window.CARD_FIG = engine; }
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; }
})();
