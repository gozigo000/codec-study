/* AV2 루프 필터 그림 엔진 — 필터 체인(7.2), 디블로킹(7.16·7.17), CDEF(7.18), CCSO(7.19), 루프 복원(7.20.1~7.20.4), GDF(7.20.5).
   표 값은 loopfilter.tables.js(규격서 본문 표와 첨부 all_tables.h에서 스크립트로 옮긴 값)를 쓴다.
   계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다. 그리기는 assets/interfig.js가 맡는다. */
(function () {
  'use strict';

  var T = window.AV2_LF_TABLES;

  /* ---------- 산술 (4.8) ---------- */

  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function shr(v, n) { return Math.floor(v / Math.pow(2, n)); }                 // ">>" 산술 시프트
  function round2(x, n) { return n === 0 ? x : Math.floor((x + Math.pow(2, n - 1)) / Math.pow(2, n)); }
  function round2s(x, n) { return x >= 0 ? round2(x, n) : -round2(-x, n); }
  function tdiv(a, b) { var q = a / b; return q < 0 ? Math.ceil(q) : Math.floor(q); }   // "/" 0 쪽 버림
  function floorLog2(x) { var s = 0; while (x >= 2) { x = Math.floor(x / 2); s++; } return s; }
  function abs(v) { return Math.abs(v); }

  /* ---------- 양자화 스텝 (7.14.2) ---------- */

  function maxQ(bd) { return bd === 8 ? 255 : 303; }                               // MAXQ_8_BITS · MAXQ_10_BITS
  function qlookup(q) { return q < 25 ? T.Ac_Qlookup[q] : T.Ac_Qlookup[((q - 1) % 24) + 1] * Math.pow(2, tdiv(q - 1, 24)); }
  function getQ(qindex, delta, bd) {
    if (qindex === 0 && delta <= 0) { return T.Ac_Qlookup[0]; }
    return qlookup(clip3(1, maxQ(bd), qindex + delta));
  }

  /* ---------- 1. 디블로킹 (7.17.3~7.17.7, 7.16) ---------- */

  // 7.17.6 — get_qindex( 0, segment ) 결과(블록 CurrentQIndex에 세그먼트 ALT_Q)와 평면 델타로 lvlSeg. DfDeltaQ는 df_delta_q에서 온 값.
  function dfLevel(qindex, plane, deltaUV, dfDelta, bd) {
    var delta = plane ? deltaUV : 0;
    var qc = (qindex === 0 && delta <= 0) ? 0 : clip3(1, maxQ(bd), qindex + delta);
    return { qc: qc, lvl: qc + 8 * dfDelta };                                   // DF_DELTA_SCALE = 8
  }
  // 7.17.5 — lvl에서 qThr·side.
  function dfThr(lvl, bd) {
    var q = getQ(lvl, 0, bd);
    var qInd = clip3(0, 295, lvl - 24 * (bd - 8));                               // MAX_SIDE_TABLE − 1
    var st = T.Side_Thresholds[qInd];
    return { q: q, qThr: shr(round2(q, 3), 6), qInd: qInd, st: st, side: shr(Math.max(st + Math.pow(2, 12 - bd), 0), 13 - bd) };
  }
  // 7.17.2 — 양쪽 값을 합친다. 서브블록 모서리이면서 변환 모서리가 아니면 >> 3.
  function dfCombine(cq, cs, pq, ps, subOnly) {
    var qThr = (cq && pq) ? shr(cq + pq + 1, 1) : Math.max(cq, pq);
    var side = (cs && ps) ? shr(cs + ps + 1, 1) : Math.max(cs, ps);
    if (subOnly) { qThr = shr(qThr, 3); side = shr(side, 3); }
    return { qThr: qThr, side: side };
  }
  // 7.17.4 · 7.17.3
  function dfMaxWidth(plane, filterSize, sbEdge) {
    var pos;
    if (filterSize <= 4) { pos = 1; } else if (filterSize === 8) { pos = 3; } else if (filterSize === 16) { pos = plane ? 4 : 6; } else { pos = plane ? 4 : 8; }
    return { pos: pos, neg: sbEdge ? Math.min(pos, plane ? 2 : 6) : pos };
  }
  // s·t 색인 d(−8..7)를 P(p0..p7)·Q(q0..q7)로 — d ≥ 0이면 q_d, 아니면 p_(−d−1).
  function at(P, Q, d) { return d >= 0 ? Q[d] : P[-d - 1]; }
  // 7.17.7.2 — 줄 s(첫 줄)와 t(마지막 줄)로 필터 너비를 고른다. steps는 판정을 차례로 적은 것.
  function dfChoice(S, Tt, qThr, side, wNeg, wPos) {
    var steps = [];
    function ret(w, why) { steps.push({ hit: true, text: why }); return { width: w, steps: steps, sd: sd }; }
    var sd = {};
    if (qThr === 0 || side === 0) { return ret(0, 'qThr 또는 sideThr가 0'); }
    var d, s = function (k) { return at(S.P, S.Q, k); }, t = function (k) { return at(Tt.P, Tt.Q, k); };
    for (d = -2; d < 2; d++) {
      var dS = abs(s(d - 1) - 2 * s(d) + s(d + 1)), dT = abs(t(d - 1) - 2 * t(d) + t(d + 1));
      sd[d] = shr(dS + dT + 1, 1);
    }
    if (sd[-2] > side || sd[1] > side) { return ret(0, 'secondDeriv[ −2 ] ' + sd[-2] + ' 또는 [ 1 ] ' + sd[1] + ' > sideThr ' + side); }
    steps.push({ hit: false, text: 'secondDeriv[ −2 ] ' + sd[-2] + ' · [ 1 ] ' + sd[1] + ' ≤ sideThr ' + side });
    if (wPos === 1) { return ret(1, 'maxWidthPos = 1'); }
    var s2 = shr(side, 2);
    if (sd[-2] > s2 || sd[1] > s2) { return ret(1, 'secondDeriv[ −2 ]·[ 1 ] 중 하나 > sideThr >> 2 = ' + s2); }
    if (sd[-1] + sd[0] > qThr * 4) { return ret(1, 'secondDeriv[ −1 ] + [ 0 ] = ' + (sd[-1] + sd[0]) + ' > qThr × 4 = ' + (qThr * 4)); }
    steps.push({ hit: false, text: '너비 1 조건 통과 (sideThr >> 2 = ' + s2 + ', qThr × 4 = ' + (qThr * 4) + ')' });
    var s3 = shr(side, 3);
    if (sd[-2] > s3 || sd[1] > s3) { return ret(2, 'secondDeriv[ −2 ]·[ 1 ] 중 하나 > sideThr >> 3 = ' + s3); }
    if (sd[-1] + sd[0] > qThr * 3) { return ret(2, 'secondDeriv[ −1 ] + [ 0 ] = ' + (sd[-1] + sd[0]) + ' > qThr × 3 = ' + (qThr * 3)); }
    var endThr = shr(side * 3, 4), v;
    if (wNeg > 2) {
      v = shr(abs(s(-1) - s(-4) - 3 * (s(-1) - s(-2))) + abs(t(-1) - t(-4) - 3 * (t(-1) - t(-2))) + 1, 1);
      if (v > endThr) { return ret(2, 'P쪽 끝 편차 ' + v + ' > endThr ( sideThr × 3 ) >> 4 = ' + endThr); }
    }
    v = shr(abs(s(0) - s(3) - 3 * (s(0) - s(1))) + abs(t(0) - t(3) - 3 * (t(0) - t(1))) + 1, 1);
    if (v > endThr) { return ret(2, 'Q쪽 끝 편차 ' + v + ' > endThr ' + endThr); }
    steps.push({ hit: false, text: '너비 2 조건 통과 (sideThr >> 3 = ' + s3 + ', qThr × 3 = ' + (qThr * 3) + ', endThr = ' + endThr + ')' });
    if (wPos === 3) { return ret(3, 'maxWidthPos = 3'); }
    var transition = (sd[-1] + sd[0]) * 16, prev = 3, dist;
    for (dist = 4; dist <= wPos; dist += 2) {
      var q4 = qThr * T.Q_First[dist - 4], e4 = shr(side * dist, 4), d2 = Math.min(7, dist);
      if (transition > q4) { return ret(prev, 'dist ' + dist + ': transition ' + transition + ' > qThr × Q_First[ ' + (dist - 4) + ' ] = ' + q4); }
      if (wNeg >= d2) {
        v = shr(abs(s(-1) - s(-d2 - 1) - d2 * (s(-1) - s(-2))) + abs(t(-1) - t(-d2 - 1) - d2 * (t(-1) - t(-2))) + 1, 1);
        if (v > e4) { return ret(prev, 'dist ' + dist + ': P쪽 끝 편차 ' + v + ' > ( sideThr × ' + dist + ' ) >> 4 = ' + e4); }
      }
      v = shr(abs(s(0) - s(d2) - d2 * (s(0) - s(1))) + abs(t(0) - t(d2) - d2 * (t(0) - t(1))) + 1, 1);
      if (v > e4) { return ret(prev, 'dist ' + dist + ': Q쪽 끝 편차 ' + v + ' > ( sideThr × ' + dist + ' ) >> 4 = ' + e4); }
      steps.push({ hit: false, text: 'dist ' + dist + ' 통과 (transition ' + transition + ' ≤ ' + q4 + ', 끝 편차 한계 ' + e4 + ')' });
      prev = dist;
    }
    return ret(wPos, '모든 dist 통과 → maxWidthPos');
  }
  // 7.17.7.1 — 한 줄. wNeg·wPos는 Min( width, maxWidthNeg·Pos ).
  function dfSample(P, Q, qThr, wNeg, wPos, bd, prevLossless, currLossless) {
    var width = Math.max(wNeg, wPos), mx = Math.pow(2, bd) - 1;
    var qClamp = qThr * T.Q_Thresh_Mults[width - 1];
    var raw = (P[1] - Q[1] + 3 * (Q[0] - P[0])) * 4;
    var d = clip3(-qClamp, qClamp, raw);
    var dNeg = d * T.W_Mult[wNeg - 1], dPos = d * T.W_Mult[wPos - 1];
    var p = P.slice(), q = Q.slice(), diffs = [], i;
    for (i = 0; i < width; i++) {
      var diffNeg = round2(dNeg * (wNeg - i), 11), diffPos = round2(dPos * (wPos - i), 11);   // 3 + DF_SHIFT
      if (!currLossless) { q[i] = clip3(0, mx, Q[i] - diffPos); }
      if (i < wNeg && !prevLossless) { p[i] = clip3(0, mx, P[i] + diffNeg); }
      diffs.push({ i: i, diffNeg: i < wNeg ? diffNeg : null, diffPos: diffPos });
    }
    return { p: p, q: q, width: width, qThrClamp: qClamp, raw: raw, deltaM2: d, dNeg: dNeg, dPos: dPos, diffs: diffs };
  }
  // 7.17.2 전체 — 일반 프레임의 모서리 하나.
  function dfEdge(o) {
    var r = { lossBoth: o.lossP && o.lossQ };
    var lq = dfLevel(o.qQ, o.plane, o.deltaUV, o.dfDelta, o.bd), lp = dfLevel(o.qP, o.plane, o.deltaUV, o.dfDelta, o.bd);
    r.lvlQ = lq; r.lvlP = lp; r.thQ = dfThr(lq.lvl, o.bd); r.thP = dfThr(lp.lvl, o.bd);
    var isTx = o.kind !== 'sub', isBlock = o.kind === 'block', isSub = o.kind === 'sub';
    var any = (r.thQ.qThr && r.thQ.side) || (r.thP.qThr && r.thP.side);
    r.apply = !(!isTx && !isSub) && !!any && (isBlock || !o.skip || isSub);
    r.applyWhy = !any ? '양쪽 모두 qThr·side 중 하나가 0' : (!(isBlock || !o.skip || isSub) ? '블록 안 변환 모서리이고 skip = 1' : '');
    r.comb = dfCombine(r.thQ.qThr, r.thQ.side, r.thP.qThr, r.thP.side, isSub && !isTx);
    r.filterSize = Math.min(o.txP, o.txQ);
    r.mw = dfMaxWidth(o.plane, r.filterSize, o.sbEdge);
    if (!r.apply || r.lossBoth) { r.width = 0; return r; }
    r.choice = dfChoice({ P: o.P0, Q: o.Q0 }, { P: o.P3, Q: o.Q3 }, r.comb.qThr, r.comb.side, r.mw.neg, r.mw.pos);
    r.width = r.choice.width;
    if (r.width > 0) {
      var wn = Math.min(r.width, r.mw.neg), wp = Math.min(r.width, r.mw.pos);
      r.wn = wn; r.wp = wp;
      r.lines = [dfSample(o.P0, o.Q0, r.comb.qThr, wn, wp, o.bd, o.lossP, o.lossQ), dfSample(o.P3, o.Q3, r.comb.qThr, wn, wp, o.bd, o.lossP, o.lossQ)];
    }
    return r;
  }
  // 7.16 — TIP 출력 프레임. 양쪽이 같은 프레임 수준 값을 쓰고 모서리 간격이 TIP 블록 크기다.
  function dfTip(o) {
    var r = {}, base = o.baseQ + (o.plane ? o.deltaUV : 0);
    r.base = base;
    var q = getQ(base, 0, o.bd);
    r.q = q; r.qThr = shr(round2(q, 3), 6);
    r.qInd = clip3(0, 295, base - 24 * (o.bd - 8)); r.st = T.Side_Thresholds[r.qInd];
    r.side = shr(Math.max(r.st + Math.pow(2, 12 - o.bd), 0), 13 - o.bd);
    var sub = o.plane ? 1 : 0;                                                    // 4:2:0 가정
    r.filterSize = o.tipSize >> sub;
    r.mw = dfMaxWidth(o.plane, r.filterSize, o.sbEdge);
    r.choice = dfChoice({ P: o.P0, Q: o.Q0 }, { P: o.P3, Q: o.Q3 }, r.qThr, r.side, r.mw.neg, r.mw.pos);
    r.width = r.choice.width;
    if (r.width > 0) {
      r.wn = Math.min(r.width, r.mw.neg); r.wp = Math.min(r.width, r.mw.pos);
      r.lines = [dfSample(o.P0, o.Q0, r.qThr, r.wn, r.wp, o.bd, 0, 0), dfSample(o.P3, o.Q3, r.qThr, r.wn, r.wp, o.bd, 0, 0)];
    }
    return r;
  }

  /* ---------- 2. CDEF (7.18.1~7.18.3) ---------- */

  // B: 8×8 루마 샘플 [i][j]
  function cdefDir(B, bd) {
    var cost = [0, 0, 0, 0, 0, 0, 0, 0], partial = [], i, j, k;
    for (i = 0; i < 8; i++) { partial.push([]); for (j = 0; j < 15; j++) { partial[i].push(0); } }
    for (i = 0; i < 8; i++) {
      for (j = 0; j < 8; j++) {
        var x = shr(B[i][j], bd - 8) - 128;
        partial[0][i + j] += x;
        partial[1][i + tdiv(j, 2)] += x;
        partial[2][i] += x;
        partial[3][3 + i - tdiv(j, 2)] += x;
        partial[4][7 + i - j] += x;
        partial[5][3 - tdiv(i, 2) + j] += x;
        partial[6][j] += x;
        partial[7][tdiv(i, 2) + j] += x;
      }
    }
    var D = T.Div_Table;
    for (i = 0; i < 8; i++) { cost[2] += partial[2][i] * partial[2][i]; cost[6] += partial[6][i] * partial[6][i]; }
    cost[2] *= D[8]; cost[6] *= D[8];
    for (i = 0; i < 7; i++) {
      cost[0] += (partial[0][i] * partial[0][i] + partial[0][14 - i] * partial[0][14 - i]) * D[i + 1];
      cost[4] += (partial[4][i] * partial[4][i] + partial[4][14 - i] * partial[4][14 - i]) * D[i + 1];
    }
    cost[0] += partial[0][7] * partial[0][7] * D[8];
    cost[4] += partial[4][7] * partial[4][7] * D[8];
    for (i = 1; i < 8; i += 2) {
      for (j = 0; j < 5; j++) { cost[i] += partial[i][3 + j] * partial[i][3 + j]; }
      cost[i] *= D[8];
      for (j = 0; j < 3; j++) { cost[i] += (partial[i][j] * partial[i][j] + partial[i][10 - j] * partial[i][10 - j]) * D[2 * j + 2]; }
    }
    var best = 0, yDir = 0;
    for (k = 0; k < 8; k++) { if (cost[k] > best) { best = cost[k]; yDir = k; } }
    return { cost: cost, partial: partial, yDir: yDir, bestCost: best, opp: cost[(yDir + 4) & 7], v: shr(best - cost[(yDir + 4) & 7], 10) };
  }
  function constrain(diff, thr, damping) {
    if (!thr) { return 0; }
    var adj = Math.max(0, damping - floorLog2(thr));
    var sgn = diff < 0 ? -1 : 1;
    return sgn * clip3(0, abs(diff), thr - shr(abs(diff), adj));
  }
  // 7.18.1 루마 세기 — 원래 priStr로 dir를 정한 뒤 var로 priStr를 조정한다.
  function cdefLumaStr(yPri, ySec, v, yDir, bd, dampingMinus3) {
    var cs = bd - 8, pri0 = yPri * Math.pow(2, cs), sec = ySec * Math.pow(2, cs);
    var dir = pri0 === 0 ? 0 : yDir;
    var varStr = shr(v, 6) ? Math.min(floorLog2(shr(v, 6)), 12) : 0;
    var pri = v ? shr(pri0 * (4 + varStr) + 8, 4) : 0;
    return { pri0: pri0, sec: sec, dir: dir, varStr: varStr, pri: pri, damping: dampingMinus3 + 3 + cs };
  }
  // 7.18.3 — patch는 블록 둘레 2샘플을 더한 12×12(블록 왼쪽 위가 [2][2]), (i, j)는 블록 안 자리.
  function cdefFilterAt(patch, i, j, pri, sec, damping, dir, bd) {
    var cs = bd - 8, x = patch[i + 2][j + 2], sum = 0, mx = x, mn = x, taps = [], k, sgn, off;
    var tsel = shr(pri, cs) & 1;
    for (k = 0; k < 2; k++) {
      for (sgn = -1; sgn <= 1; sgn += 2) {
        var d = T.Cdef_Directions[dir][k], yy = i + sgn * d[0], xx = j + sgn * d[1], p = patch[yy + 2][xx + 2];
        var cp = constrain(p - x, pri, damping), wp = T.Cdef_Pri_Taps[tsel][k];
        sum += wp * cp; mx = Math.max(p, mx); mn = Math.min(p, mn);
        taps.push({ kind: 'pri', k: k, sign: sgn, dy: sgn * d[0], dx: sgn * d[1], v: p, c: cp, w: wp });
        for (off = -2; off <= 2; off += 4) {
          var dd = (dir + off) & 7, e = T.Cdef_Directions[dd][k], y2 = i + sgn * e[0], x2 = j + sgn * e[1], s = patch[y2 + 2][x2 + 2];
          var cS = constrain(s - x, sec, damping), ws = T.Cdef_Sec_Taps[tsel][k];
          sum += ws * cS; mx = Math.max(s, mx); mn = Math.min(s, mn);
          taps.push({ kind: 'sec', k: k, sign: sgn, dir2: dd, dy: sgn * e[0], dx: sgn * e[1], v: s, c: cS, w: ws });
        }
      }
    }
    var out = clip3(mn, mx, x + shr(8 + sum - (sum < 0 ? 1 : 0), 4));
    return { x: x, sum: sum, min: mn, max: mx, out: out, taps: taps, tsel: tsel };
  }

  /* ---------- 3. CCSO (7.19.1) ---------- */

  function ccsoScore(diff, qs, clf) {
    if (diff > qs && clf === 0) { return 2; }
    if (diff < -qs) { return 0; }
    return 1;
  }
  // o: { bd, c, a(+Ccso_Pos 자리), b(−자리), maxBandLog2, boOnly, scaleIdx, quantIdx, ext, clf, offIdx, cur }
  function ccso(o) {
    var qs = o.boOnly ? T.CCSO_Quant_Sz[o.scaleIdx][0] : T.CCSO_Quant_Sz[o.scaleIdx][o.quantIdx];
    var clf = o.boOnly || qs === 0 ? 0 : o.clf;
    var shift = o.bd - o.maxBandLog2, band = shr(o.c, shift), c0 = 0, c1 = 0;
    if (!o.boOnly) { c0 = ccsoScore(o.a - o.c, qs, clf); c1 = ccsoScore(o.b - o.c, qs, clf); }
    var off = T.Ccso_Offset[o.offIdx] * (o.scaleIdx + 1);
    return { qs: qs, clf: clf, shift: shift, band: band, cls0: c0, cls1: c1, off: off, out: clip3(0, Math.pow(2, o.bd) - 1, o.cur + off),
      nEdge: o.boOnly ? 1 : 3 - clf, nBand: Math.pow(2, o.maxBandLog2) };
  }

  /* ---------- 4. 루프 복원 — 화소 분류 Wiener (7.20.4) ---------- */

  function filterSetIndex(q) { return q < 130 ? 0 : (q < 190 ? 1 : (q < 220 ? 2 : 3)); }
  function qvalGivenTskip(qindex, tskip, i, bd) {
    var qstep = getQ(qindex, 0, bd), qs = 13;                                        // QUANT_TABLE_BITS + 10
    qstep = round2(qstep, bd - 8);
    var prod = round2(tskip * qstep, 8), W = T.Mode_Weights[i];
    var qv = W[0] * (tskip * 32) + W[1] * qstep + W[2] * prod;                     // diffShift = 5
    return { qstep: qstep, prod: prod, qval: qv, out: 255 * (T.Mode_Offsets[i] + round2s(qv, qs)) };
  }
  // patch: 10×10, 블록 왼쪽 위 (x, y)가 [3][3]. s: 상자 36자리 중 LrTxSkip = 1인 자리 수.
  function pcFeatures(patch, bd) {
    var f = [0, 0, 0, 0], dy, dx;
    function g(y, x) { return patch[y + 3][x + 3]; }
    for (dy = -1; dy <= 4; dy++) {
      for (dx = -1; dx <= 4; dx++) {
        var m = g(dy, dx);
        f[1] += abs(g(dy - 1, dx) - 2 * m + g(dy + 1, dx));
        f[2] += abs(g(dy - 1, dx + 1) - 2 * m + g(dy + 1, dx - 1));
        f[3] += abs(g(dy - 1, dx - 1) - 2 * m + g(dy + 1, dx + 1));
      }
    }
    var nf = f.map(function (v, i) { return round2(v * T.Pc_Wiener_Normalizer[i], bd - 8); });
    return { f: f, nf: nf };
  }
  function pcClassify(patch, bd, qindex, s) {
    var F0 = pcFeatures(patch, bd), ns = s * T.Pc_Wiener_Normalizer[4], lut = 0, rows = [];
    for (var i = 0; i < 4; i++) {
      var qv = qvalGivenTskip(qindex, ns, i, bd);
      var raw = round2s(F0.nf[i] + qv.out, 14), q3 = clip3(0, 255, raw) >> 5;      // PC_WIENER_PREC_FEATURE
      lut += q3 * Math.pow(2, 3 * (3 - i));
      rows.push({ i: i, nf: F0.nf[i], add: qv.out, raw: raw, q3: q3, qv: qv });
    }
    var cls = T.Pc_Wiener_Lut_To_Class[lut], index = filterSetIndex(qindex), filt = T.Pc_Wiener_Sub_Classify[index][cls];
    return { feat: F0, ns: ns, rows: rows, lut: lut, cls: cls, index: index, filt: filt, coeff: T.Pc_Wiener_Filters[index][filt] };
  }
  function pcFilterAt(patch, r2, c2, coeff, bd) {
    var m = patch[r2 + 3][c2 + 3], s = m * 128, terms = [];
    for (var i = 0; i < 25; i++) {
      var d = T.Pc_Wiener_Config[i], v = patch[r2 + 3 + d[0]][c2 + 3 + d[1]], c = coeff[i >> 1];
      s += v * c; terms.push({ dy: d[0], dx: d[1], v: v, c: c });
    }
    return { m: m, s: s, out: clip3(0, Math.pow(2, bd) - 1, round2(s, 7)), terms: terms };
  }

  /* ---------- 5. GDF (7.20.1 끝 · 7.20.5) ---------- */

  function gdfQpIdx(baseQ, bd, intra, qc) {
    var qpBase = intra ? 85 : 110, qpDiff = baseQ - qpBase - 24 * (bd - 8);
    return { qpBase: qpBase, qpDiff: qpDiff, qpIdx: clip3(0, 2, tdiv(qpDiff - 37, 25)) + qc };
  }
  function gdfRefDst(intra, maxDist) {
    if (intra) { return 0; }
    if (maxDist === 0) { return 5; }
    if (maxDist < 2) { return 1; }
    if (maxDist < 3) { return 2; }
    if (maxDist < 6) { return 3; }
    if (maxDist < 11) { return 4; }
    return 5;
  }
  // patch: 16×16, GDF 단위(4×4) 왼쪽 위가 [6][6]. 결과는 4×4 각 샘플의 보정 과정.
  function gdfUnit(patch, bd, qpIdx, refDst, pixScale) {
    var O = 6, w = 4, h = 4, grad = [[], [], [], []], i, j, d;
    function g(y, x) { return patch[y + O][x + O]; }
    var DIR = [[0, 1], [1, 0], [1, 1], [1, -1]];                                 // GDF_VER·HOR·DIAG0·DIAG1 → (dx, dy)
    for (d = 0; d < 4; d++) {
      for (i = 0; i < h + 2; i++) {
        grad[d].push([]);
        for (j = 0; j < w + 2; j++) {
          var dx = DIR[d][0], dy = DIR[d][1], y0 = -1 + i, x0 = -1 + j;
          grad[d][i].push(abs(g(y0, x0) * 2 - g(y0 - dy, x0 - dx) - g(y0 + dy, x0 + dx)));
        }
      }
    }
    function gsum(G, a, b) { var t = 0, p, q; for (p = 0; p < 4; p++) { for (q = 0; q < 4; q++) { t += G[a + p][b + q]; } } return t; }
    var cls = [[0, 0], [0, 0]], strs = [[0, 0], [0, 0]];
    for (i = 1; i >= 0; i--) {
      for (j = 0; j < 2; j++) {
        var st = [0, 1, 2, 3].map(function (dd) { return gsum(grad[dd], i * 2, j * 2); });
        var c = st[0] > st[1] ? 0 : 1;
        c |= st[2] > st[3] ? 0 : 2;
        cls[i][j] = c; strs[i][j] = st;
      }
    }
    var scale = refDst === 0 ? 8 : 5, out = [], mx = Math.pow(2, bd) - 1, sh = 10 - Math.min(10, bd);
    for (i = 0; i < h; i++) {
      out.push([]);
      for (j = 0; j < w; j++) {
        var c2 = cls[i >> 1][j >> 1], idxSum = [0, 0, 0], feats = [], k;
        for (k = 0; k < 22; k++) {
          var alpha = T.Gdf_Alpha[refDst][qpIdx][k][c2], comb;
          if (k < 18) {
            var cd = T.Gdf_Coords[k], s2 = g(i, j), s3 = g(i - cd[0], j - cd[1]), s4 = g(i + cd[0], j + cd[1]);
            var above = clip3(-alpha, alpha, (s3 - s2) * Math.pow(2, sh)), below = clip3(-alpha, alpha, (s4 - s2) * Math.pow(2, sh));
            comb = clip3(-512, 511, above + below);
            feats.push({ k: k, alpha: alpha, dy: cd[0], dx: cd[1], above: above, below: below, comb: comb });
          } else {
            var v = gsum(grad[k - 18], (i >> 1) << 1, (j >> 1) << 1);
            var vs = bd === 8 ? v >> 2 : v >> 4;
            comb = Math.min(vs, alpha);
            feats.push({ k: k, alpha: alpha, grad: v, vs: vs, comb: comb });
          }
          for (var x = 0; x < 3; x++) { idxSum[x] += comb * T.Gdf_Weight[refDst][qpIdx][x][k][c2]; }
        }
        var pos = 0, qv = [];
        for (x = 0; x < 3; x++) {
          var bias = T.Gdf_Bias[refDst][qpIdx][x], vv = round2s((idxSum[x] + bias) * scale, 15), cq = clip3(-scale, scale - 1, vv);
          qv.push({ sum: idxSum[x], bias: bias, v: vv, cq: cq });
          pos = pos * scale * 2 + cq + scale;
        }
        var err = refDst === 0 ? T.Gdf_Intra_Error[qpIdx][pos] : T.Gdf_Inter_Error[refDst - 1][qpIdx][pos];
        var add = round2s(err * pixScale, 12 - bd), base = g(i, j);
        out[i].push({ cls: c2, feats: feats, qv: qv, pos: pos, err: err, add: add, base: base, res: clip3(0, mx, base + add) });
      }
    }
    return { grad: grad, cls: cls, strs: strs, scale: scale, out: out };
  }

  var calc = {
    clip3: clip3, shr: shr, round2: round2, round2s: round2s, tdiv: tdiv, floorLog2: floorLog2, maxQ: maxQ, qlookup: qlookup, getQ: getQ,
    dfLevel: dfLevel, dfThr: dfThr, dfCombine: dfCombine, dfMaxWidth: dfMaxWidth, dfChoice: dfChoice, dfSample: dfSample, dfEdge: dfEdge, dfTip: dfTip,
    cdefDir: cdefDir, constrain: constrain, cdefLumaStr: cdefLumaStr, cdefFilterAt: cdefFilterAt,
    ccsoScore: ccsoScore, ccso: ccso, filterSetIndex: filterSetIndex, qvalGivenTskip: qvalGivenTskip, pcFeatures: pcFeatures, pcClassify: pcClassify, pcFilterAt: pcFilterAt,
    gdfQpIdx: gdfQpIdx, gdfRefDst: gdfRefDst, gdfUnit: gdfUnit, T: T
  };

  /* ---------- 근거 칩 ---------- */

  var WR = 'Decode frame wrapup process', TIPD = 'Deblocking filter for TIP process', DG = 'General', DE = 'Edge deblocking filter process';
  var DMW = 'Filter maximum width process', DFS = 'Filter size process', DAS = 'Adaptive filter strength process', DSS = 'Adaptive filter strength selection process';
  var DSF = 'General', DFC = 'Filter choice process', CP = 'CDEF process', CB = 'CDEF block process', CD = 'CDEF direction process', CF = 'CDEF filter process';
  var CCP = 'CCSO process', CCA = 'Apply CCSO filter process', CCPS = 'CCSO params syntax', LRP = 'Loop restoration process', LRB = 'Loop restore block process';
  var GSS = 'Get source sample process', WNS = 'Non-separable Wiener filter process', PCW = 'Pixel classified Wiener filter process', GDF = 'Apply GDF filter process';
  var RWN = 'Read Wiener NS syntax', LRS = 'Loop restoration params syntax', GDFS = 'GDF params syntax', DT = 'Decode tile syntax', CDS = 'CDEF params syntax';
  var R = {
    chain: [['7.2', WR, 15391, 'TipFrameMode'], ['7.2', WR, 15402, 'apply_deblocking_filter'], ['7.2', WR, 15403, 'CdefFrame'], ['7.2', WR, 15404, 'CdefFrame'],
      ['7.2', WR, 15405, 'LrFrame'], ['7.19', CCP, 24629, 'CdefFrame'], ['7.20', LRP, 24798, 'CurrFrame'], ['7.20.5', GDF, 25452, 'LrFrame']],
    dbfStr: [['7.17.6', DSS, 24137, 'qindex2'], ['7.17.6', DSS, 24145, 'q_clamped'], ['7.17.6', DSS, 24146, 'DfDeltaQ'], ['7.17.6', DSS, 24153, 'qindex'],
      ['7.17.5', DAS, 24113, 'qThr'], ['7.17.5', DAS, 24114, 'qInd'], ['7.17.5', DAS, 24115, 'Side_Thresholds'], ['9.2', 'side_thresholds.h', 34930, 'Side_Thresholds', 'av2tables'],
      ['7.17.2', DE, 24017, 'qThr'], ['7.17.2', DE, 24027, 'qThr']],
    dbfLen: [['7.17.2', DE, 23988, 'isSubPuEdge'], ['7.17.2', DE, 23990, 'isBlockEdge'], ['7.17.4', DFS, 24085, 'Tx_Width'], ['7.17.3', DMW, 24060, 'maxWidthPos'],
      ['7.17.3', DMW, 24065, 'maxWidthNeg'], ['7.17.2', DE, 24032, 'prevLossless']],
    dbfChoice: [['7.17.7.2', DFC, 24225, 'qThr'], ['7.17.7.2', DFC, 24262, 'secondDeriv'], ['7.17.7.2', DFC, 24269, 'sideThr'], ['7.17.7.2', DFC, 24274, 'qThr'],
      ['7.17.7.2', DFC, 24280, 'endThr'], ['7.17.7.2', DFC, 24294, 'Q_First'], ['9.2', 'q_first.h', 27973, 'Q_First', 'av2tables']],
    dbfSample: [['7.17.7.1', DSF, 24186, 'Q_Thresh_Mults'], ['7.17.7.1', DSF, 24187, 'deltaM2'], ['7.17.7.1', DSF, 24190, 'W_Mult'], ['7.17.7.1', DSF, 24193, 'DF_SHIFT'],
      ['7.17.7.1', DSF, 24197, 'currLossless'], ['9.2', 'w_mult.h', 35372, 'W_Mult', 'av2tables'], ['9.2', 'q_thresh_mults.h', 27980, 'Q_Thresh_Mults', 'av2tables']],
    tip: [['7.16', TIPD, 23668, 'tipSize'], ['7.16', TIPD, 23671, 'base_q_idx'], ['7.16', TIPD, 23677, 'qThr'], ['7.16', TIPD, 23679, 'Side_Thresholds'], ['7.16', TIPD, 23713, 'horz64Edge']],
    cdefDir: [['7.18.2', CD, 24454, 'BitDepth'], ['7.18.2', CD, 24469, 'Div_Table'], ['7.18.2', CD, 24493, 'bestCost'], ['7.18.2', CD, 24498, 'var'], ['7.18.2', CD, 24504, 'Div_Table']],
    cdefStr: [['7.18.1', CB, 24403, 'cdef_y_pri_strength'], ['7.18.1', CB, 24405, 'yDir'], ['7.18.1', CB, 24406, 'varStr'], ['7.18.1', CB, 24407, 'priStr'], ['7.18.1', CB, 24408, 'CdefDamping'],
      ['5.18.7.10', CDS, 4851, 'cdef_y_sec_strength']],
    cdefFilt: [['7.18.3', CF, 24547, 'Cdef_Pri_Taps'], ['7.18.3', CF, 24556, 'Cdef_Sec_Taps'], ['7.18.3', CF, 24565, 'Clip3'], ['7.18.3', CF, 24590, 'threshold'], ['7.18.3', CF, 24615, 'Cdef_Directions']],
    ccso: [['7.19.1', CCA, 24673, 'CCSO_Quant_Sz'], ['7.19.1', CCA, 24688, 'maxBandLog2'], ['7.19.1', CCA, 24715, 'band'], ['7.19.1', CCA, 24720, 'ccso_score'], ['7.19.1', CCA, 24731, 'CcsoFilterOffset'],
      ['7.19.1', CCA, 24756, 'edgeClassifier'], ['7.19.1', CCA, 24781, 'Ccso_Pos'], ['5.18.7.12', CCPS, 5122, 'Ccso_Offset']],
    wiener: [['7.20.3', WNS, 25038, 'WIENER_NS_PREC_BITS'], ['7.20.3', WNS, 25055, 'coeff'], ['7.20.3', WNS, 25061, 'FrameLrWienerNs'], ['7.20.3', WNS, 25084, 'Wiener_Ns_Config_Y'],
      ['7.20.3', WNS, 25094, 'Wiener_Ns_Config_Uv'], ['5.20.10.6', RWN, 10866, 'Wiener_Ns_Taps_Present'], ['5.20.10.6', RWN, 10880, 'wiener_ns_uv_sym'], ['5.20.2.1', DT, 5704, 'Wiener_Ns_Taps_Min']],
    pc: [['7.20.4', PCW, 25171, 'get_filter_set_index'], ['7.20.4', PCW, 25179, 'get_qval_given_tskip'], ['7.20.4', PCW, 25181, 'qval'], ['7.20.4', PCW, 25184, 'Pc_Wiener_Lut_To_Class'],
      ['7.20.4', PCW, 25192, 'Pc_Wiener_Sub_Classify'], ['7.20.4', PCW, 25198, 'Pc_Wiener_Filters'], ['7.20.4', PCW, 25243, 'Pc_Wiener_Normalizer'], ['7.20.4', PCW, 25303, 'Mode_Offsets'],
      ['9.8', 'pc_wiener_lut_to_class.h', 26559, 'Pc_Wiener_Lut_To_Class', 'av2tables'], ['9.8', 'pc_wiener_sub_classify.h', 26842, 'Pc_Wiener_Sub_Classify', 'av2tables'],
      ['9.8', 'pc_wiener_filters.h', 26030, 'Pc_Wiener_Filters', 'av2tables'], ['5.18.7.11', LRS, 4955, 'Pc_Wiener_Sub_Classify2']],
    gdf: [['7.20.1', LRB, 24948, 'qpIdx'], ['7.20.1', LRB, 24959, 'refDstIdx'], ['7.20.5', GDF, 25340, 'grad'], ['7.20.5', GDF, 25362, 'cls'], ['7.20.5', GDF, 25407, 'Gdf_Alpha'],
      ['7.20.5', GDF, 25424, 'comb'], ['7.20.5', GDF, 25437, 'Gdf_Weight'], ['7.20.5', GDF, 25445, 'pos'], ['7.20.5', GDF, 25448, 'Gdf_Intra_Error'], ['7.20.5', GDF, 25453, 'GdfPixScale'],
      ['9.8', 'gdf_alpha.h', 10233, 'Gdf_Alpha', 'av2tables'], ['9.8', 'gdf_weight.h', 18025, 'Gdf_Weight', 'av2tables'], ['9.8', 'gdf_bias.h', 11118, 'Gdf_Bias', 'av2tables'],
      ['9.8', 'gdf_intra_error.h', 14944, 'Gdf_Intra_Error', 'av2tables'], ['9.8', 'gdf_inter_error.h', 11175, 'Gdf_Inter_Error', 'av2tables'], ['5.18.7.9', GDFS, 4809, 'GdfPixScale']]
  };

  /* ---------- 공통 그리기 도우미 ---------- */

  function F() { return window.InterFig; }
  function opts(list) { return list.map(function (v) { return { value: v, label: String(v) }; }); }
  function pick1(v, list) { v = Number(v); return list.indexOf(v) >= 0 ? v : list[0]; }
  function pickS(v, list) { return list.indexOf(v) >= 0 ? v : list[0]; }
  function int(v, lo, hi) { v = Math.round(Number(v)); if (!isFinite(v)) { v = 0; } return clip3(lo, hi, v); }
  function yn(v) { return Number(v) ? 1 : 0; }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  var YN = [{ value: 1, label: '1' }, { value: 0, label: '0' }];
  function chips(kit, a) { return '<div class="if-chips">' + kit.chipsHTML(a) + '</div>'; }
  function note(kit, s) { return '<p class="if-note">' + kit.fmt(s) + '</p>'; }
  function copyP(p) { var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); return q; }
  function parseList(s, maxN, lo, hi) {
    var out = [];
    String(s).split(/[\s,;]+/).forEach(function (t) {
      if (t === '' || out.length >= maxN) { return; }
      var v = Number(t.replace('−', '-'));
      if (isFinite(v)) { out.push(clip3(lo, hi, Math.round(v))); }
    });
    return out;
  }
  function fillTo(a, n, dflt) { var o = a.slice(0, n); while (o.length < n) { o.push(o.length ? o[o.length - 1] : dflt); } return o; }
  function pm(v) { return v < 0 ? '− ' + (-v) : '+ ' + v; }
  function sg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function withDefaults(eng) { eng.presets.forEach(function (ps) { var d = eng.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; }); }
  function legend(items) {
    return '<p class="bt-legend">' + items.map(function (it) { return '<span class="bt-lg">' + (it[0] ? '<span class="bt-key ' + it[0] + '"></span>' : '') + it[1] + '</span>'; }).join('') + '</p>';
  }
  function steps(list, kit) {
    return '<ol class="xf-conds lf-steps">' + list.map(function (s) {
      return '<li class="' + (s.hit ? 'ng' : '') + '"><span class="xf-mark" aria-hidden="true">' + (s.hit ? '▶' : '–') + '</span><span>' + kit.fmt(s.text) + (s.hit ? ' <b>→ 여기서 정해짐</b>' : '') + '</span></li>';
    }).join('') + '</ol>';
  }

  // 무늬 패치 — n×n, 블록 왼쪽 위가 [o][o]. 무늬 값은 8비트 단위이고 BitDepth만큼 늘린다. 잡음은 고정 씨앗의 의사난수다.
  var PATTERNS = [
    { value: 'hedge', label: '가로 에지 ─' }, { value: 'vedge', label: '세로 에지 │' }, { value: 'd45', label: '대각 에지 ／' }, { value: 'd135', label: '대각 에지 ＼' },
    { value: 'hstripe', label: '가로 줄무늬' }, { value: 'flat', label: '평탄' }, { value: 'checker', label: '체커' }, { value: 'dot', label: '점 하나' }
  ];
  function makePatch(kind, n, o, base8, amp8, noise8, bd) {
    var k = Math.pow(2, bd - 8), seed = 12345, P = [], y, x;
    function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    for (y = 0; y < n; y++) {
      var row = [];
      for (x = 0; x < n; x++) {
        var i = y - o, j = x - o, v = base8;
        if (kind === 'hedge') { v += i >= 4 ? amp8 : 0; }
        else if (kind === 'vedge') { v += j >= 4 ? amp8 : 0; }
        else if (kind === 'd45') { v += i + j >= 7 ? amp8 : 0; }
        else if (kind === 'd135') { v += j - i > 0 ? amp8 : 0; }
        else if (kind === 'hstripe') { v += (i >> 1) & 1 ? amp8 : 0; }
        else if (kind === 'checker') { v += ((i + j) & 1) ? amp8 : 0; }
        else if (kind === 'dot') { v += (i === 1 && j === 2) ? amp8 : 0; }
        var nz = noise8 ? Math.round((rnd() * 2 - 1) * noise8) : 0;
        row.push(clip3(0, Math.pow(2, bd) - 1, Math.round((v + nz) * k)));
      }
      P.push(row);
    }
    return P;
  }
  function heat(v, lo, hi) { return hi > lo ? Math.round((v - lo) / (hi - lo) * 4) : 0; }
  function patchItems(P, cell) {
    var lo = Infinity, hi = -Infinity, it = [];
    P.forEach(function (r) { r.forEach(function (v) { lo = Math.min(lo, v); hi = Math.max(hi, v); }); });
    P.forEach(function (r, y) { r.forEach(function (v, x) { it.push({ t: 'rect', x: x, y: y, w: 1, h: 1, cls: (cell && cell(y, x)) || ('qf-h' + heat(v, lo, hi)) }); }); });
    for (var k = 0; k <= P.length; k++) {
      it.push({ t: 'line', x1: 0, y1: k, x2: P.length, y2: k, cls: 'qf-edge' }); it.push({ t: 'line', x1: k, y1: 0, x2: k, y2: P.length, cls: 'qf-edge' });
    }
    return it;
  }
  var PATTERN_CTL = function (p, bdList) {
    return [
      { key: 'pattern', label: '패치 무늬', value: p.pattern, options: PATTERNS, group: '패치' },
      { key: 'base', label: '바탕 값 (8비트 단위)', type: 'number', value: p.base, min: 0, max: 255 },
      { key: 'amp', label: '무늬 세기 (8비트 단위)', type: 'number', value: p.amp, min: -255, max: 255 },
      { key: 'noise', label: '잡음 폭 (8비트 단위, 고정 씨앗)', type: 'number', value: p.noise, min: 0, max: 64 },
      { key: 'bd', label: 'BitDepth', value: p.bd, options: opts(bdList || [8, 10]) }
    ];
  };
  function normPattern(q, p) {
    q.pattern = pickS(p.pattern, PATTERNS.map(function (o) { return o.value; }));
    q.base = int(p.base, 0, 255); q.amp = int(p.amp, -255, 255); q.noise = int(p.noise, 0, 64); q.bd = pick1(p.bd, [10, 8]);
  }

  /* ---------- 그림 1. 디블로킹 계산기 ---------- */

  var TXS = [4, 8, 16, 32, 64];
  var dbfEngine = {
    side: true,
    defaults: function () {
      return { mode: 'frame', plane: 0, bd: 10, pass: 0, qP: 200, qQ: 200, duv: 0, dfd: 0, base: 200, tip: 16, kind: 'block', skip: 0, txP: 16, txQ: 16, sb: 0, lossP: 0, lossQ: 0,
        p0: '400, 401, 402, 402, 403, 403, 404, 404', q0: '440, 440, 441, 441, 442, 442, 443, 443', p3: '', q3: '' };
    },
    normalize: function (p) {
      var q = copyP(p), mx;
      q.mode = pickS(p.mode, ['frame', 'tip']); q.plane = pick1(p.plane, [0, 1, 2]); q.bd = pick1(p.bd, [10, 8]); q.pass = pick1(p.pass, [0, 1]);
      mx = maxQ(q.bd);
      q.qP = int(p.qP, 0, mx); q.qQ = int(p.qQ, 0, mx); q.base = int(p.base, 0, mx); q.duv = int(p.duv, -87, 71); q.dfd = int(p.dfd, -16, 15);
      q.tip = pick1(p.tip, [16, 8]); q.kind = pickS(p.kind, ['block', 'tx', 'sub']); q.skip = yn(p.skip);
      q.txP = pick1(p.txP, TXS); q.txQ = pick1(p.txQ, TXS); q.sb = yn(p.sb); q.lossP = yn(p.lossP); q.lossQ = yn(p.lossQ);
      var smx = Math.pow(2, q.bd) - 1;
      q.P0 = fillTo(parseList(p.p0, 8, 0, smx), 8, 512); q.Q0 = fillTo(parseList(p.q0, 8, 0, smx), 8, 512);
      var p3 = parseList(p.p3, 8, 0, smx), q3 = parseList(p.q3, 8, 0, smx);
      q.P3 = p3.length ? fillTo(p3, 8, 512) : q.P0.slice(); q.Q3 = q3.length ? fillTo(q3, 8, 512) : q.Q0.slice();
      q.p0 = q.P0.join(', '); q.q0 = q.Q0.join(', '); q.p3 = p3.length ? q.P3.join(', ') : ''; q.q3 = q3.length ? q.Q3.join(', ') : '';
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'mode', label: '프레임', value: p.mode, options: [{ value: 'frame', label: '일반 프레임 (7.17)' }, { value: 'tip', label: 'TIP 출력 프레임 (7.16)' }], group: '모서리' },
        { key: 'plane', label: '평면', value: p.plane, options: [{ value: 0, label: 'Y (plane 0)' }, { value: 1, label: 'U (plane 1)' }, { value: 2, label: 'V (plane 2)' }] },
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([10, 8]) },
        { key: 'pass', label: 'pass', value: p.pass, options: [{ value: 0, label: '0 — 수직 모서리 (가로로 거름)' }, { value: 1, label: '1 — 수평 모서리 (세로로 거름)' }] }
      ];
      var sbLabel = p.mode === 'tip' ? (p.pass ? 'horz64Edge (64 루마 줄 격자 위)' : 'vertTileEdge (타일 세로 경계)') : (p.pass ? 'sbEdge — 64 루마 줄 격자 위 수평 모서리' : 'sbEdge — 타일 세로 경계');
      if (p.mode === 'frame') {
        var i = p.plane === 0 ? p.pass : p.plane + 1;
        c.push({ key: 'qQ', label: 'Q쪽(현재 블록) qindex', type: 'number', value: p.qQ, min: 0, max: maxQ(p.bd), note: 'get_qindex( 0, segment ) 결과 — 블록 CurrentQIndex(delta q 반영)에 세그먼트 ALT_Q', group: '세기' });
        c.push({ key: 'qP', label: 'P쪽(모서리 너머 블록) qindex', type: 'number', value: p.qP, min: 0, max: maxQ(p.bd) });
        if (p.plane) { c.push({ key: 'duv', label: p.plane === 1 ? 'DeltaQUAc + BaseUVAcDeltaQ' : 'DeltaQVAc + BaseUVAcDeltaQ', type: 'number', value: p.duv, min: -87, max: 71 }); }
        c.push({ key: 'dfd', label: 'DfDeltaQ[ ' + i + ' ]', type: 'number', value: p.dfd, min: -16, max: 15, note: '`df_delta_q`[ ' + i + ' ] − ( 1 << ( dfParBits − 1 ) )' });
        c.push({ key: 'kind', label: '모서리 종류', value: p.kind, options: [{ value: 'block', label: '예측 블록 모서리 (isBlockEdge = 1)' }, { value: 'tx', label: '블록 안 변환 블록 모서리' }, { value: 'sub', label: '서브블록 모서리 — 변환 모서리 아님' }], group: '모서리 양쪽' });
        if (p.kind === 'tx') { c.push({ key: 'skip', label: 'Q쪽 블록 skip', value: p.skip, options: YN }); }
        c.push({ key: 'txQ', label: 'Q쪽 ' + (p.kind === 'sub' ? 'filt_max_size 뒤 ' : '') + '변환 크기 (모서리에 수직)', value: p.txQ, options: opts(TXS) });
        c.push({ key: 'txP', label: 'P쪽 크기', value: p.txP, options: opts(TXS) });
        c.push({ key: 'sb', label: sbLabel, value: p.sb, options: YN });
        c.push({ key: 'lossQ', label: 'Q쪽 무손실 세그먼트', value: p.lossQ, options: YN });
        c.push({ key: 'lossP', label: 'P쪽 무손실 세그먼트', value: p.lossP, options: YN });
      } else {
        c.push({ key: 'base', label: '`base_q_idx`', type: 'number', value: p.base, min: 0, max: maxQ(p.bd), group: '세기' });
        if (p.plane) { c.push({ key: 'duv', label: p.plane === 1 ? 'DeltaQUAc + BaseUVAcDeltaQ' : 'DeltaQVAc + BaseUVAcDeltaQ', type: 'number', value: p.duv, min: -87, max: 71 }); }
        c.push({ key: 'tip', label: 'tipSize', value: p.tip, options: [{ value: 16, label: 'BLOCK_16X16' }, { value: 8, label: 'BLOCK_8X8 (`enable_tip_refinemv`·EIGHTTAP_SHARP)' }] });
        c.push({ key: 'sb', label: sbLabel, value: p.sb, options: YN });
      }
      c.push({ key: 'p0', label: '첫 줄 — p0, p1, … p7 (모서리에서 멀어지는 차례)', type: 'text', value: p.p0, group: '샘플 (s = 첫 줄, t = 넷째 줄)' });
      c.push({ key: 'q0', label: '첫 줄 — q0, q1, … q7', type: 'text', value: p.q0 });
      c.push({ key: 'p3', label: '넷째 줄 — p (비우면 첫 줄과 같음)', type: 'text', value: p.p3 });
      c.push({ key: 'q3', label: '넷째 줄 — q (비우면 첫 줄과 같음)', type: 'text', value: p.q3 });
      return c;
    },
    render: function (p, kit, ctx) {
      var h = '', r, f = kit.fmt;
      if (p.mode === 'tip') {
        r = dfTip({ plane: p.plane, bd: p.bd, baseQ: p.base, deltaUV: p.duv, tipSize: p.tip, sbEdge: p.sb, P0: p.P0, Q0: p.Q0, P3: p.P3, Q3: p.Q3 });
        h += '<h4>① 세기 — 프레임 하나의 값 (7.16)</h4>' + F().kvTable([
          ['baseFilterLevel', '`base_q_idx` ' + p.base + (p.plane ? ' ' + pm(p.duv) : '') + ' = ' + r.base + ' (세그먼트·DfDeltaQ 없음)'],
          ['qThr', 'Round2( get_q( ' + r.base + ', 0 ) = ' + r.q + ', 3 ) >> 6 = ' + r.qThr],
          ['side', 'Max( Side_Thresholds[ ' + r.qInd + ' ] ' + pm(r.st) + ' + ' + Math.pow(2, 12 - p.bd) + ', 0 ) >> ' + (13 - p.bd) + ' = ' + r.side],
          ['filterSize · 최대 너비', (p.plane ? 'tipSize >> 1 = ' : 'tipSize = ') + r.filterSize + ' → maxWidthPos ' + r.mw.pos + ' · maxWidthNeg ' + r.mw.neg]
        ], kit);
        h += '<h4>② 너비 고르기 (7.17.7.2)</h4>' + this.sdRow(r.choice, kit) + steps(r.choice.steps, kit);
        h += this.filtered(r, p, kit, ctx, r.qThr);
        h += note(kit, '7.16은 모서리를 tipSize 간격(크로마는 서브샘플링만큼 줄임)으로만 보고, 양쪽 블록 값·무손실·skip·서브블록 판정 없이 같은 qThr·side를 쓴다. 타일 경계는 `disable_loopfilters_across_tiles`면 건너뛴다. 크로마 크기는 4:2:0으로 셈했다.');
        return h + chips(kit, R.tip.concat(R.dbfChoice).concat(R.dbfSample));
      }
      var o = { plane: p.plane, bd: p.bd, qP: p.qP, qQ: p.qQ, deltaUV: p.duv, dfDelta: p.dfd, kind: p.kind, skip: p.skip, txP: p.txP, txQ: p.txQ, sbEdge: p.sb, lossP: p.lossP, lossQ: p.lossQ, P0: p.P0, Q0: p.Q0, P3: p.P3, Q3: p.Q3 };
      r = dfEdge(o);
      var dl = p.plane ? ' ' + pm(p.duv) : '', pre = dfCombine(r.thQ.qThr, r.thQ.side, r.thP.qThr, r.thP.side, false);
      function side(nm, q, L, th) {
        return [nm, 'q_clamped( ' + q + dl + ' ) = ' + L.qc + ', lvl = ' + L.qc + ' + 8 × ' + p.dfd + ' = ' + L.lvl + ' → qThr = Round2( get_q( ' + L.lvl + ', 0 ) = ' + th.q + ', 3 ) >> 6 = ' + th.qThr +
          ', side = Max( Side_Thresholds[ ' + th.qInd + ' ] ' + pm(th.st) + ' + ' + Math.pow(2, 12 - p.bd) + ', 0 ) >> ' + (13 - p.bd) + ' = ' + th.side];
      }
      h += '<h4>① 세기 (7.17.6 → 7.17.5 → 7.17.2)</h4>' + F().kvTable([
        side('Q쪽 (currQ · currSide)', p.qQ, r.lvlQ, r.thQ), side('P쪽 (prevQ · prevSide)', p.qP, r.lvlP, r.thP),
        ['합친 qThr · side', (r.thQ.qThr && r.thP.qThr ? '( ' + r.thQ.qThr + ' + ' + r.thP.qThr + ' + 1 ) >> 1' : 'Max( ' + r.thQ.qThr + ', ' + r.thP.qThr + ' )') + ' = ' + pre.qThr + ' · ' +
          (r.thQ.side && r.thP.side ? '( ' + r.thQ.side + ' + ' + r.thP.side + ' + 1 ) >> 1' : 'Max( ' + r.thQ.side + ', ' + r.thP.side + ' )') + ' = ' + pre.side +
          (p.kind === 'sub' ? ' → 서브블록 모서리(변환 모서리 아님)라 둘 다 >> 3 = ' + r.comb.qThr + ' · ' + r.comb.side : '')]
      ], kit);
      var rows = [['applyFilter', r.apply ? '1 (' + (p.kind === 'sub' ? 'isSubPuEdge' : (p.kind === 'block' ? 'isBlockEdge' : 'skip = 0')) + ')' : '0 — ' + r.applyWhy],
        ['filterSize (7.17.4)', 'Min( ' + p.txP + ', ' + p.txQ + ' ) = ' + r.filterSize],
        ['최대 너비 (7.17.3)', 'maxWidthPos ' + r.mw.pos + ' (Q쪽) · maxWidthNeg ' + r.mw.neg + ' (P쪽)' + (p.sb ? ' — sbEdge라 P쪽을 ' + (p.plane ? 2 : 6) + ' 이하로' : '')]];
      if (r.lossBoth) { rows.push(['무손실', '양쪽 모두 무손실 세그먼트 → 거르지 않음']); }
      h += '<h4>② 거를지와 최대 너비</h4>' + F().kvTable(rows, kit);
      if (r.choice) { h += '<h4>③ 너비 고르기 (7.17.7.2)</h4>' + this.sdRow(r.choice, kit) + steps(r.choice.steps, kit); }
      h += this.filtered(r, p, kit, ctx, r.comb.qThr);
      h += note(kit, '이 계산기는 모서리 한 토막(4샘플 길이)의 첫 줄 s와 넷째 줄 t만 다룬다 — 규격도 너비 판정에 이 두 줄만 쓰고, 고른 너비로 네 줄을 모두 거른다. 그림 끝에 걸친 모서리의 filterSize 자르기(루마 16·크로마 8)와 서브블록 크기 조정 filt_max_size는 입력 크기에 반영됐다고 본다.');
      return h + chips(kit, R.dbfStr.concat(R.dbfLen).concat(R.dbfChoice).concat(R.dbfSample));
    },
    sdRow: function (ch, kit) {
      if (ch.sd[-2] === undefined) { return ''; }
      return F().kvTable([['secondDeriv[ −2 .. 1 ]', [-2, -1, 0, 1].map(function (d) { return ch.sd[d]; }).join(' · ') + ' — 두 줄 2차 차분의 평균 ( |s| + |t| + 1 ) >> 1']], kit);
    },
    filtered: function (r, p, kit, ctx, qThr) {
      if (!r.width) { return '<div class="xf-judge on lf-verdict"><h4>width = 0</h4><p class="xf-verdict">이 모서리는 거르지 않는다.</p></div>'; }
      var L = r.lines[0];
      var h = '<div class="xf-judge on lf-verdict"><h4>width = ' + r.width + '</h4><p class="xf-verdict">' + kit.fmt('P쪽 ' + r.wn + '샘플 · Q쪽 ' + r.wp + '샘플을 고친다 (Min( width, maxWidthNeg·Pos )).') + '</p></div>';
      h += '<h4>④ 샘플 거르기 (7.17.7.1) — 첫 줄</h4>' + F().kvTable([
        ['qThrClamp', 'qThr ' + qThr + ' × Q_Thresh_Mults[ ' + (L.width - 1) + ' ] = ' + L.qThrClamp],
        ['deltaM2', '( p1 − q1 + 3 × ( q0 − p0 ) ) × 4 = ' + L.raw + ' → Clip3( ±' + L.qThrClamp + ' ) = ' + L.deltaM2],
        ['deltaM2Neg · deltaM2Pos', L.deltaM2 + ' × W_Mult[ ' + (r.wn - 1) + ' ] = ' + L.dNeg + ' · ' + L.deltaM2 + ' × W_Mult[ ' + (r.wp - 1) + ' ] = ' + L.dPos],
        ['diff (i = 0..' + (L.width - 1) + ')', L.diffs.map(function (d) { return 'i' + d.i + ': ' + (d.diffNeg === null ? '–' : '+' + d.diffNeg) + ' / −' + d.diffPos; }).join(' · ') + ' — Round2( delta × ( 너비 − i ), 11 ), p는 더하고 q는 뺀다']
      ], kit);
      h += this.table(r.lines, [p.P0, p.P3], [p.Q0, p.Q3], kit);
      h += this.plot(p.P0, p.Q0, L, kit, ctx);
      return h;
    },
    table: function (lines, Ps, Qs, kit) {
      var head = ['줄'], i, rows = [], names = ['첫 줄', '넷째 줄'];
      for (i = 7; i >= 0; i--) { head.push('p' + i); }
      for (i = 0; i < 8; i++) { head.push('q' + i); }
      lines.forEach(function (ln, k) {
        var a = [names[k] + ' 전'], b = [names[k] + ' 뒤'];
        for (i = 7; i >= 0; i--) { a.push(Ps[k][i]); b.push(ln.p[i] !== Ps[k][i] ? '★' + ln.p[i] : ln.p[i]); }
        for (i = 0; i < 8; i++) { a.push(Qs[k][i]); b.push(ln.q[i] !== Qs[k][i] ? '★' + ln.q[i] : ln.q[i]); }
        rows.push({ cells: a }); rows.push({ cells: b, on: true });
      });
      return F().gridTable(head, rows, kit, '모서리 양쪽 샘플 — 바뀐 값은 ★ (둘째·셋째 줄도 같은 너비로 거른다)', true);
    },
    plot: function (P, Q, ln, kit, ctx) {
      var n = 8, px = F().fitWidth(ctx, 460), all = P.concat(Q).concat(ln.p).concat(ln.q);
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
      if (hi - lo < 8) { hi = lo + 8; }
      var pad = (hi - lo) * 0.15, y0 = lo - pad, y1 = hi + pad, W = 2 * n, H = W * 0.5;
      function X(i) { return i + 0.5; }
      function Y(v) { return H - (v - y0) / (y1 - y0) * H; }
      var it = [{ t: 'rect', x: 0, y: 0, w: W, h: H, cls: 'tf-plot' }, { t: 'line', x1: n, y1: 0, x2: n, y2: H, cls: 'lf-edge' }];
      var before = [], after = [], i;
      for (i = n - 1; i >= 0; i--) { before.push(P[i]); after.push(ln.p[i]); }
      for (i = 0; i < n; i++) { before.push(Q[i]); after.push(ln.q[i]); }
      for (i = 0; i < W - 1; i++) {
        it.push({ t: 'line', x1: X(i), y1: Y(before[i]), x2: X(i + 1), y2: Y(before[i + 1]), cls: 'lf-before' });
        it.push({ t: 'line', x1: X(i), y1: Y(after[i]), x2: X(i + 1), y2: Y(after[i + 1]), cls: 'tf-curve' });
      }
      for (i = 0; i < W; i++) { it.push({ t: 'dot', x: X(i), y: Y(before[i]), r: 3, cls: 'lf-bdot' }); it.push({ t: 'dot', x: X(i), y: Y(after[i]), r: 4, cls: 'tf-dot' }); }
      var u = W / px;
      it.push({ t: 'text', x: n - 6 * u, y: H - 10 * u, text: 'P (prev)', anchor: 'end', cls: 'xf-lab xf-lab-dim' });
      it.push({ t: 'text', x: n + 6 * u, y: H - 10 * u, text: 'Q (curr)', anchor: 'start', cls: 'xf-lab xf-lab-dim' });
      var svg = F().svg({ xMin: 0, yMin: -u * 2, xMax: W, yMax: H + u * 2, px: px, label: '첫 줄 샘플 — 거르기 전과 뒤', items: it });
      return '<div class="xf-fig">' + svg + legend([['lf-k-before', '거르기 전'], ['qf-k-path0', '거른 뒤'], ['', '세로선 = 모서리']]) + '</div>';
    },
    presets: [
      { label: '계단 — 너비 2', params: { mode: 'frame', plane: 0, qP: 200, qQ: 200, txP: 16, txQ: 16, p0: '400, 400, 400, 400, 400, 400, 400, 400', q0: '440, 440, 440, 440, 440, 440, 440, 440', p3: '', q3: '' } },
      { label: '완만한 계단 — 긴 너비', params: { mode: 'frame', plane: 0, qP: 240, qQ: 240, txP: 32, txQ: 32, p0: '400, 401, 402, 402, 403, 403, 404, 404', q0: '416, 416, 417, 417, 418, 418, 419, 419', p3: '', q3: '' } },
      { label: '낮은 qindex — 거르지 않음', params: { mode: 'frame', plane: 0, qP: 100, qQ: 100, p0: '400, 401, 402, 402, 403, 403, 404, 404', q0: '440, 440, 441, 441, 442, 442, 443, 443' } },
      { label: '질감 — 0', params: { mode: 'frame', plane: 0, qP: 220, qQ: 220, p0: '500, 560, 480, 590, 470, 600, 460, 610', q0: '520, 450, 580, 440, 600, 430, 610, 420', p3: '', q3: '' } },
      { label: '64 격자 위 수평 모서리', params: { mode: 'frame', plane: 0, pass: 1, sb: 1, qP: 240, qQ: 240, txP: 32, txQ: 32, p0: '400, 401, 402, 402, 403, 403, 404, 404', q0: '416, 416, 417, 417, 418, 418, 419, 419' } },
      { label: '서브블록 모서리 (>> 3)', params: { mode: 'frame', plane: 0, kind: 'sub', qP: 260, qQ: 260, txP: 8, txQ: 8, p0: '400, 400, 400, 400, 400, 400, 400, 400', q0: '412, 412, 412, 412, 412, 412, 412, 412' } },
      { label: '크로마 U', params: { mode: 'frame', plane: 1, qP: 200, qQ: 200, duv: -10, txP: 16, txQ: 16, p0: '510, 511, 511, 512, 512, 512, 512, 512', q0: '540, 540, 541, 541, 541, 541, 541, 541' } },
      { label: 'TIP 출력 프레임', params: { mode: 'tip', plane: 0, base: 200, tip: 16, p0: '400, 400, 400, 400, 400, 400, 400, 400', q0: '440, 440, 440, 440, 440, 440, 440, 440' } }
    ]
  };
  withDefaults(dbfEngine);

  /* ---------- 그림 2. CDEF 방향 탐색기 ---------- */

  var cdefEngine = {
    side: true,
    defaults: function () { return { pattern: 'hedge', base: 120, amp: 40, noise: 6, bd: 8, pri: 6, sec: 2, damp: 3, si: 3, sj: 3 }; },
    normalize: function (p) {
      var q = copyP(p); normPattern(q, p);
      q.pri = int(p.pri, 0, 15); q.sec = pick1(p.sec, [0, 1, 2, 3]); q.damp = pick1(p.damp, [0, 1, 2, 3]); q.si = int(p.si, 0, 7); q.sj = int(p.sj, 0, 7);
      return q;
    },
    controls: function (p) {
      return PATTERN_CTL(p).concat([
        { key: 'pri', label: '`cdef_y_pri_strength`', value: p.pri, options: opts(range(0, 15)), group: 'CDEF 세기 (`cdef_params( )`)' },
        { key: 'sec', label: '`cdef_y_sec_strength` 읽은 값', value: p.sec, options: [0, 1, 2, 3].map(function (v) { return { value: v, label: v === 3 ? '3 → 4' : String(v) }; }) },
        { key: 'damp', label: '`cdef_damping_minus_3`', value: p.damp, options: opts([0, 1, 2, 3]) },
        { key: 'si', label: '거를 샘플 행 i', value: p.si, options: opts(range(0, 7)), group: '샘플 하나 (그림을 눌러도 고름)' },
        { key: 'sj', label: '거를 샘플 열 j', value: p.sj, options: opts(range(0, 7)) }
      ]);
    },
    pickAt: function (p, x, y) {
      var j = Math.floor(x) - 2, i = Math.floor(y) - 2;
      if (i < 0 || i > 7 || j < 0 || j > 7) { return null; }
      var q = copyP(p); q.si = i; q.sj = j; return q;
    },
    render: function (p, kit, ctx) {
      var P = makePatch(p.pattern, 12, 2, p.base, p.amp, p.noise, p.bd), B = [], i;
      for (i = 0; i < 8; i++) { B.push(P[i + 2].slice(2, 10)); }
      var d = cdefDir(B, p.bd), secv = p.sec === 3 ? 4 : p.sec, s = cdefLumaStr(p.pri, secv, d.v, d.yDir, p.bd, p.damp);
      var fr = cdefFilterAt(P, p.si, p.sj, s.pri, s.sec, s.damping, s.dir, p.bd);
      var h = this.fig(P, p, s.dir, fr, ctx);
      h += '<h4>① 방향 비용 (7.18.2)</h4>' + F().gridTable(['방향', 'Cdef_Directions (k = 0 · 1, ( dy, dx ))', 'cost'], range(0, 7).map(function (k) {
        var t = T.Cdef_Directions[k];
        return { cells: [k, '( ' + t[0][0] + ', ' + t[0][1] + ' ) · ( ' + t[1][0] + ', ' + t[1][1] + ' )', d.cost[k]], on: k === d.yDir };
      }), kit, '8방향의 비용 — 굵은 줄이 yDir (값이 같으면 앞 번호)', true);
      h += F().kvTable([
        ['yDir', d.yDir + (d.bestCost ? '' : ' (모든 cost = 0 — 처음 값 그대로)')],
        ['var', '( bestCost ' + d.bestCost + ' − cost[ ( yDir + 4 ) & 7 ] ' + d.opp + ' ) >> 10 = ' + d.v]
      ], kit);
      h += '<h4>② 루마 세기 (7.18.1)</h4>' + F().kvTable([
        ['priStr · secStr', p.pri + ' << ' + (p.bd - 8) + ' = ' + s.pri0 + ' · ' + secv + ' << ' + (p.bd - 8) + ' = ' + s.sec],
        ['dir', s.pri0 === 0 ? 'priStr = 0 → 0' : 'yDir = ' + s.dir],
        ['varStr', '( var >> 6 = ' + shr(d.v, 6) + ' ) ? Min( FloorLog2( · ), 12 ) : 0 = ' + s.varStr],
        ['조정한 priStr', d.v ? '( ' + s.pri0 + ' × ( 4 + ' + s.varStr + ' ) + 8 ) >> 4 = ' + s.pri : 'var = 0 → 0'],
        ['damping', 'CdefDamping ' + (p.damp + 3) + ' + ' + (p.bd - 8) + ' = ' + s.damping]
      ], kit);
      h += '<h4>③ 샘플 ( ' + p.si + ', ' + p.sj + ' ) 거르기 (7.18.3)</h4>' + F().gridTable(['탭', '( dy, dx )', '샘플', 'constrain', '가중', '곱'], fr.taps.map(function (t) {
        return { cells: [(t.kind === 'pri' ? 'primary' : 'secondary 방향 ' + t.dir2) + ' k' + t.k, '( ' + t.dy + ', ' + t.dx + ' )', t.v, sg(t.c), t.w, sg(t.c * t.w)], cls: t.kind === 'pri' ? '' : 'dim' };
      }), kit, 'constrain( 이웃 − x, 세기, damping ) — 세기가 0이면 0, 클수록 차이가 크면 0으로 줄어든다', true);
      h += F().kvTable([
        ['탭 가중', 'Cdef_Pri_Taps[ ( priStr >> ' + (p.bd - 8) + ' ) & 1 = ' + fr.tsel + ' ] = ' + T.Cdef_Pri_Taps[fr.tsel].join(', ') + ' · Cdef_Sec_Taps = ' + T.Cdef_Sec_Taps[fr.tsel].join(', ')],
        ['sum', String(fr.sum)],
        ['CdefFrame', 'Clip3( min ' + fr.min + ', max ' + fr.max + ', ' + fr.x + ' + ( ( 8 + ' + fr.sum + (fr.sum < 0 ? ' − 1' : '') + ' ) >> 4 ) ) = ' + fr.out]
      ], kit);
      h += note(kit, '이 그림은 루마만 계산한다. 크로마는 같은 yDir를 Cdef_Uv_Dir[ SubsamplingX ][ SubsamplingY ]로 바꿔 쓰고, `cdef_uv_pri_strength`·`cdef_uv_sec_strength`를 var 조정 없이 쓰며, damping은 하나 작다. 패치 밖으로 나가는 탭이 없게 블록 둘레 2샘플을 함께 만들었다 — 규격은 필터 영역 밖 샘플을 쓰지 않는다(CdefAvailable = 0이면 합·min·max에서 뺌).');
      return h + chips(kit, R.cdefDir.concat(R.cdefStr).concat(R.cdefFilt));
    },
    fig: function (P, p, dir, fr, ctx) {
      var px = Math.min(320, F().fitWidth(ctx, 320));
      var it = patchItems(P);
      it.push({ t: 'rect', x: 2, y: 2, w: 8, h: 8, cls: 'tf-sb' });
      var cx = p.sj + 2.5, cy = p.si + 2.5;
      fr.taps.forEach(function (t) { it.push({ t: 'dot', x: cx + t.dx, y: cy + t.dy, r: t.kind === 'pri' ? 5 : 3.5, cls: t.kind === 'pri' ? 'qf-cur' : 'lf-used' }); });
      it.push({ t: 'rect', x: p.sj + 2, y: p.si + 2, w: 1, h: 1, cls: 'lf-vbox' });
      var dd = T.Cdef_Directions[dir][1];
      it.push({ t: 'arrow', x1: cx - dd[1], y1: cy - dd[0], x2: cx + dd[1], y2: cy + dd[0], cls: 'qf-path0' });
      return '<div class="xf-fig">' + F().svg({ xMin: -0.1, yMin: -0.1, xMax: 12.1, yMax: 12.1, px: px, click: true, label: '12×12 패치 — 굵은 테두리가 8×8 CDEF 블록, 점은 고른 샘플의 탭', items: it, mk: 'cdefmk' }) +
        legend([['qf-k-h0', '작은 값'], ['qf-k-h4', '큰 값'], ['qf-k-cur', 'primary 탭'], ['lf-k-used', 'secondary 탭'], ['qf-k-path0', '고른 방향']]) + '</div>';
    },
    presets: [
      { label: '가로 에지 → 2', params: { pattern: 'hedge', noise: 6 } },
      { label: '세로 에지 → 6', params: { pattern: 'vedge', noise: 6 } },
      { label: '／ 에지 → 0', params: { pattern: 'd45', noise: 6 } },
      { label: '＼ 에지 → 4', params: { pattern: 'd135', noise: 6 } },
      { label: '평탄 — var 0', params: { pattern: 'flat', noise: 0 } },
      { label: '10비트', params: { pattern: 'hedge', noise: 6, bd: 10 } }
    ]
  };
  withDefaults(cdefEngine);

  /* ---------- 그림 3. CCSO 분류기 ---------- */

  var ccsoEngine = {
    side: true,
    defaults: function () { return { plane: 1, bd: 10, c: 500, a: 530, b: 480, ext: 0, bo: 0, scale: 0, quant: 0, clf: 0, band: 2, off: 3, cur: 600 }; },
    normalize: function (p) {
      var q = copyP(p), mx;
      q.plane = pick1(p.plane, [1, 2, 0]); q.bd = pick1(p.bd, [10, 8]); mx = Math.pow(2, q.bd) - 1;
      q.c = int(p.c, 0, mx); q.a = int(p.a, 0, mx); q.b = int(p.b, 0, mx); q.cur = int(p.cur, 0, mx);
      q.ext = int(p.ext, 0, 6); q.bo = yn(p.bo); q.scale = int(p.scale, 0, 3); q.quant = int(p.quant, 0, 3); q.clf = yn(p.clf);
      q.band = int(p.band, 0, q.bo ? 6 : 3); q.off = int(p.off, 0, 7);
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'plane', label: '고치는 평면', value: p.plane, options: [{ value: 1, label: 'U (plane 1)' }, { value: 2, label: 'V (plane 2)' }, { value: 0, label: 'Y (plane 0)' }], group: '평면과 루마 (deblocking 뒤 CurrFrame)' },
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([10, 8]) },
        { key: 'c', label: 'c — 같은 자리 루마', type: 'number', value: p.c },
        { key: 'bo', label: '`ccso_bo_only`', value: p.bo, options: YN, group: '프레임 구문 `ccso_params( )`' },
        { key: 'scale', label: '`ccso_scale_idx`', value: p.scale, options: opts([0, 1, 2, 3]) },
        { key: 'band', label: '`ccso_max_band_log2`', value: p.band, options: opts(range(0, p.bo ? 6 : 3)), note: p.bo ? '3비트 — 1 << 값 ≤ CCSO_BAND_NUM(64)' : '2비트' }
      ];
      if (!p.bo) {
        c.splice(3, 0, { key: 'a', label: '+자리 루마 ( xLuma + dx, yLuma + dy )', type: 'number', value: p.a }, { key: 'b', label: '−자리 루마 ( xLuma − dx, yLuma − dy )', type: 'number', value: p.b });
        c.push({ key: 'quant', label: '`ccso_quant_idx`', value: p.quant, options: opts([0, 1, 2, 3]) });
        c.push({ key: 'ext', label: '`ccso_ext_filter`', value: p.ext, options: opts(range(0, 6)), note: '7은 쓰면 안 됨' });
        c.push({ key: 'clf', label: '`ccso_edge_clf`', value: p.clf, options: YN, note: 'quantStep = 0이면 읽지 않고 0' });
      }
      c.push({ key: 'off', label: '그 칸의 `ccso_offset_idx`', value: p.off, options: [0, 1, 2, 3, 4, 5, 6, 7].map(function (v) { return { value: v, label: v + ' → Ccso_Offset ' + sg(T.Ccso_Offset[v]) }; }), group: '오프셋과 고칠 샘플' });
      c.push({ key: 'cur', label: 'CdefFrame 샘플 (CDEF 뒤)', type: 'number', value: p.cur });
      return c;
    },
    render: function (p, kit, ctx) {
      var r = ccso({ bd: p.bd, c: p.c, a: p.a, b: p.b, maxBandLog2: p.band, boOnly: p.bo, scaleIdx: p.scale, quantIdx: p.quant, ext: p.ext, clf: p.clf, offIdx: p.off, cur: p.cur });
      var pos = T.Ccso_Pos[p.bo ? 0 : p.ext], h = '';
      if (!p.bo) { h += this.fig(pos, p, ctx); }
      var rows = [['band', 'c >> ( BitDepth − `ccso_max_band_log2` ) = ' + p.c + ' >> ' + r.shift + ' = ' + r.band + ' (밴드 ' + r.nBand + '개)']];
      if (!p.bo) {
        rows.push(['quantStep', 'CCSO_Quant_Sz[ ' + p.scale + ' ][ ' + p.quant + ' ] = ' + r.qs + (r.qs === 0 ? ' (edgeClassifier 0으로)' : '')]);
        rows.push(['( dy, dx )', 'Ccso_Pos[ ' + p.ext + ' ] = ( ' + pos[0] + ', ' + pos[1] + ' )']);
        rows.push(['cls0', 'ccso_score( ' + p.a + ' − ' + p.c + ' = ' + (p.a - p.c) + ' ) = ' + r.cls0]);
        rows.push(['cls1', 'ccso_score( ' + p.b + ' − ' + p.c + ' = ' + (p.b - p.c) + ' ) = ' + r.cls1]);
      } else {
        rows.push(['cls0 · cls1', '`ccso_bo_only` = 1 → 0 · 0 (밴드만)']);
      }
      rows.push(['오프셋 표 크기', r.nBand + ' 밴드 × ' + r.nEdge + ' × ' + r.nEdge + ' = ' + (r.nBand * r.nEdge * r.nEdge) + '칸 (`ccso_offset_idx` tu(7)마다 하나)']);
      rows.push(['CcsoFilterOffset[ ' + p.plane + ' ][ ' + r.band + ' ][ ' + r.cls0 + ' ][ ' + r.cls1 + ' ]', 'Ccso_Offset[ ' + p.off + ' ] × ( ' + p.scale + ' + 1 ) = ' + sg(T.Ccso_Offset[p.off]) + ' × ' + (p.scale + 1) + ' = ' + sg(r.off)]);
      rows.push(['CdefFrame', 'Clip1( ' + p.cur + ' ' + pm(r.off) + ' ) = ' + r.out]);
      h += '<h4>분류와 오프셋 (7.19.1)</h4>' + F().kvTable(rows, kit);
      if (!p.bo) {
        h += F().gridTable(['diff = 이웃 − c', 'edgeClassifier 0', 'edgeClassifier 1'], [
          { cells: ['diff > quantStep', '2', '1'] }, { cells: ['diff < −quantStep', '0', '0'] }, { cells: ['그 밖', '1', '1'] }
        ], kit, 'ccso_score — 1은 차이가 작음(이웃과 비슷)', false);
      }
      h += note(kit, '루마 자리는 크로마 샘플 자리를 서브샘플링만큼 늘린 ( x3 << subX, y3 << subY )이다. 이웃 루마 좌표는 `disable_loopfilters_across_tiles`면 타일 안, 아니면 프레임 안으로 Clip3한다(get_ccso_luma). 무손실 세그먼트 샘플과 `ccso_blk` = 0인 블록은 고치지 않는다.');
      return h + chips(kit, R.ccso);
    },
    fig: function (pos, p, ctx) {
      var px = Math.min(260, F().fitWidth(ctx, 260)), it = [], x, y;
      for (y = -2; y <= 2; y++) {
        for (x = -2; x <= 2; x++) {
          var isA = y === pos[0] && x === pos[1], isB = y === -pos[0] && x === -pos[1];
          it.push({ t: 'rect', x: x + 2, y: y + 2, w: 1, h: 1, cls: 'qf-cell' + (x === 0 && y === 0 ? ' on' : (isA || isB ? ' lf-nb' : '')) });
          if (x === 0 && y === 0) { it.push({ t: 'text', x: 2.5, y: 2.5, text: 'c', cls: 'xf-lab' }); }
          if (isA) { it.push({ t: 'text', x: x + 2.5, y: y + 2.5, text: '+', cls: 'xf-lab' }); }
          if (isB) { it.push({ t: 'text', x: x + 2.5, y: y + 2.5, text: '−', cls: 'xf-lab' }); }
        }
      }
      return '<div class="xf-fig">' + F().svg({ xMin: -0.05, yMin: -0.05, xMax: 5.05, yMax: 5.05, px: px, label: 'CCSO 이웃 루마 두 자리 — Ccso_Pos', items: it }) +
        legend([['qf-k-nz', 'c — 같은 자리 루마'], ['lf-k-nb', '+자리 ( dx, dy ) · −자리'], ['', '칸 = 루마 샘플, 위가 −y']]) + '</div>';
    },
    presets: [
      { label: '에지 클래스 ( 2, 0 )', params: { bo: 0, c: 500, a: 530, b: 480, scale: 0, quant: 0, clf: 0 } },
      { label: 'edgeClassifier 1', params: { bo: 0, c: 500, a: 530, b: 480, clf: 1 } },
      { label: '밴드만 (bo_only)', params: { bo: 1, c: 700, band: 4, scale: 1, off: 5 } },
      { label: 'quantStep 0', params: { bo: 0, scale: 0, quant: 3, c: 500, a: 501, b: 500 } },
      { label: '루마 평면 · 8비트', params: { plane: 0, bd: 8, bo: 0, c: 120, a: 160, b: 118, scale: 2, quant: 1, ext: 4, cur: 125 } }
    ]
  };
  withDefaults(ccsoEngine);

  /* ---------- 그림 4. 루프 복원 보기 ---------- */

  var wienerEngine = {
    side: true,
    defaults: function () { return { plane: 'y', subset: 3, sym: 1 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.plane = pickS(p.plane, ['y', 'uv']); q.subset = int(p.subset, 0, q.plane === 'y' ? 3 : 2); q.sym = yn(p.sym);
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'plane', label: '평면', value: p.plane, options: [{ value: 'y', label: '루마 — 32탭, 계수 16개' }, { value: 'uv', label: '크로마 — 크로마 12탭 + 루마 12탭, 계수 18개' }] },
        { key: 'subset', label: '`wiener_ns_length`로 정한 subset', value: p.subset, options: opts(range(0, p.plane === 'y' ? 3 : 2)), note: 'subset마다 Wiener_Ns_Taps_Present의 한 줄' }
      ];
      if (p.plane === 'uv' && p.subset > 0) { c.push({ key: 'sym', label: '`wiener_ns_uv_sym`', value: p.sym, options: YN }); }
      return c;
    },
    render: function (p, kit, ctx) {
      var Y = p.plane === 'y', pres = T.Wiener_Ns_Taps_Present[Y ? 0 : 1][p.subset], h = '';
      if (Y) {
        h += this.grid(T.Wiener_Ns_Config_Y, 4, pres, 0, null, ctx, '루마 탭 32개 — 칸의 숫자는 계수 번호 idx (대칭 두 자리가 같은 계수)');
      } else {
        h += '<div class="qf-pair">' + this.grid(T.Wiener_Ns_Config_Uv, 2, pres, 0, null, ctx, '크로마 탭 12개 — 계수 0..5', true) +
          this.grid(T.Wiener_Ns_Config_Uv, 2, pres, 6, p.subset > 0 && p.sym, ctx, '같은 자리 루마 12탭 — 계수 6..17', true) + '</div>';
      }
      var n = Y ? 16 : 18, rows = [], j;
      for (j = 0; j < n; j++) {
        var mn = T.Wiener_Ns_Taps_Min[Y ? 0 : 1][j], k = T.Wiener_Ns_Taps_K[Y ? 0 : 1][j];
        rows.push({ cells: [j, pres[j] ? '보냄' : '0', mn + ' .. ' + (mn + Math.pow(2, k) - 1), k], on: !!pres[j] });
      }
      h += F().gridTable(['계수 j', 'subset ' + p.subset, '범위 (Min .. Min + 2^K − 1)', 'K'], rows, kit, '계수별 범위 — Wiener_Ns_Taps_Min·Wiener_Ns_Taps_K', true);
      h += note(kit, Y ? '루마: s = m << 7 + Σ ( 이웃 − m ) × coeff[ idx ], 결과 Clip1( Round2( s, 7 ) ). 차분을 곱하므로 가운데 탭 계수가 따로 없다. 대칭 두 자리(( dy, dx )와 ( −dy, −dx ))가 계수 하나를 나눠 쓴다.' :
        '크로마: 크로마 12탭(계수 0..5, 대칭 쌍)에 더해, 같은 배치의 루마 12탭이 계수 6..17을 하나씩 쓴다(루마 차분 = get_luma_sample( 자리 ) − get_luma_sample( 가운데 ), 계수 0이면 건너뜀). `wiener_ns_uv_sym` = 1이면 계수 j ≥ WIENER_NS_SHORT_COEFFS(6)를 둘씩 묶어 한 값만 읽는다 — 6·7, 8·9, … 가 같은 값. 4:2:0 루마는 `cfl_ds_filter_index`가 0·3이면 2×2 평균, 1이면 왼쪽 두 샘플 평균(Wiener_Filters_420), 2면 내리지 않고 한 샘플을 쓴다.');
      return h + chips(kit, R.wiener);
    },
    grid: function (cfg, rad, pres, base, sym, ctx, cap, half) {
      var N = 2 * rad + 1, px = Math.min(half ? 220 : 320, F().fitWidth(ctx, half ? 220 : 320)), it = [], x, y;
      for (y = -rad; y <= rad; y++) { for (x = -rad; x <= rad; x++) { it.push({ t: 'rect', x: x + rad, y: y + rad, w: 1, h: 1, cls: 'qf-cell' + (x === 0 && y === 0 ? ' on' : '') }); } }
      cfg.forEach(function (c, i) {
        var idx = base ? i + base : c[2], on = pres[idx];
        if (sym && base && idx >= 6) { idx = idx - ((idx - 6) & 1); }
        it.push({ t: 'rect', x: c[1] + rad, y: c[0] + rad, w: 1, h: 1, cls: on ? 'lf-nb-cell' : 'lf-off-cell' });
        it.push({ t: 'text', x: c[1] + rad + 0.5, y: c[0] + rad + 0.5, text: String(idx), cls: on ? 'xf-lab' : 'xf-lab xf-lab-dim', s: N > 5 ? 0.92 : 1 });
      });
      it.push({ t: 'text', x: rad + 0.5, y: rad + 0.5, text: 'm', cls: 'xf-lab' });
      return '<figure class="tf-fig"><figcaption>' + cap + '</figcaption><div class="xf-fig">' +
        F().svg({ xMin: -0.05, yMin: -0.05, xMax: N + 0.05, yMax: N + 0.05, px: px, label: cap, items: it }) + '</div></figure>';
    },
    presets: [
      { label: '루마 전체 (subset 3)', params: { plane: 'y', subset: 3 } },
      { label: '루마 subset 0', params: { plane: 'y', subset: 0 } },
      { label: '루마 subset 1', params: { plane: 'y', subset: 1 } },
      { label: '크로마 subset 1', params: { plane: 'uv', subset: 1, sym: 0 } },
      { label: '크로마 전체 + 대칭', params: { plane: 'uv', subset: 2, sym: 1 } }
    ]
  };
  withDefaults(wienerEngine);

  var pcEngine = {
    side: true,
    defaults: function () { return { pattern: 'd135', base: 120, amp: 30, noise: 4, bd: 10, q: 160, s: 0, nfc: 3, r2: 0, c2: 0 }; },
    normalize: function (p) {
      var q = copyP(p); normPattern(q, p);
      q.q = int(p.q, 0, maxQ(q.bd)); q.s = int(p.s, 0, 36); q.nfc = int(p.nfc, 0, 7); q.r2 = int(p.r2, 0, 3); q.c2 = int(p.c2, 0, 3);
      return q;
    },
    controls: function (p) {
      return PATTERN_CTL(p).concat([
        { key: 'q', label: '`base_q_idx`', type: 'number', value: p.q, min: 0, max: maxQ(p.bd), group: '프레임 값' },
        { key: 's', label: 'skip 자리 수 s (상자 36자리 중 LrTxSkip = 1)', type: 'number', value: p.s, min: 0, max: 36 },
        { key: 'nfc', label: '`num_filter_classes_idx` (Wiener NS 클래스 보기)', value: p.nfc, options: range(0, 7).map(function (v) { return { value: v, label: v + ' → ' + T.Decode_Num_Filter_Classes[v] + '클래스' }; }) },
        { key: 'r2', label: '거를 샘플 행', value: p.r2, options: opts(range(0, 3)), group: '4×4 블록 안 샘플 (그림을 눌러도 고름)' },
        { key: 'c2', label: '거를 샘플 열', value: p.c2, options: opts(range(0, 3)) }
      ]);
    },
    pickAt: function (p, x, y) {
      var c = Math.floor(x) - 3, r = Math.floor(y) - 3;
      if (r < 0 || r > 3 || c < 0 || c > 3) { return null; }
      var q = copyP(p); q.r2 = r; q.c2 = c; return q;
    },
    render: function (p, kit, ctx) {
      var P = makePatch(p.pattern, 10, 3, p.base, p.amp, p.noise, p.bd), r = pcClassify(P, p.bd, p.q, p.s), out = [], i, j;
      for (i = 0; i < 4; i++) { out.push([]); for (j = 0; j < 4; j++) { out[i].push(pcFilterAt(P, i, j, r.coeff, p.bd)); } }
      var one = out[p.r2][p.c2], h = this.fig(P, p, ctx);
      h += '<h4>① 특징 (get_box_features — 상자 dy, dx = −1..4)</h4>' + F().gridTable(['i', '특징', 'f[ i ] 합', 'Pc_Wiener_Normalizer', 'nf[ i ]'], [0, 1, 2, 3].map(function (k) {
        return { cells: [k, ['0 (늘 0)', '세로 |위 − 2m + 아래|', '반대각 |오른위 − 2m + 왼아래|', '대각 |왼위 − 2m + 오른아래|'][k], r.feat.f[k], T.Pc_Wiener_Normalizer[k], r.feat.nf[k]] };
      }), kit, 'nf = Round2( f × Normalizer, BitDepth − 8 ) · ns = s × ' + T.Pc_Wiener_Normalizer[4] + ' = ' + r.ns, true);
      h += '<h4>② 양자화와 LUT</h4>' + F().gridTable(['i', 'get_qval_given_tskip', 'Round2Signed( nf + 그 값, 14 )', 'Clip3( 0, 255 ) >> 5'], r.rows.map(function (x) {
        return { cells: [x.i, x.add, x.raw, x.q3] };
      }), kit, 'qstep = Round2( get_q( ' + p.q + ', 0 ), ' + (p.bd - 8) + ' ) = ' + r.rows[0].qv.qstep + ' · prod = ' + r.rows[0].qv.prod, true);
      h += F().kvTable([
        ['lutInput', r.rows.map(function (x) { return x.q3 + ' << ' + (3 * (3 - x.i)); }).join(' + ') + ' = ' + r.lut],
        ['cls', 'Pc_Wiener_Lut_To_Class[ ' + r.lut + ' ] = ' + r.cls],
        ['index', 'get_filter_set_index( ' + p.q + ' ) = ' + r.index],
        ['filt', 'Pc_Wiener_Sub_Classify[ ' + r.index + ' ][ ' + r.cls + ' ] = ' + r.filt],
        ['계수 13개', 'Pc_Wiener_Filters[ ' + r.index + ' ][ ' + r.filt + ' ] = ' + r.coeff.map(sg).join(', ')],
        ['Wiener NS 하위 클래스', 'SubclassLookup = Pc_Wiener_Sub_Classify2[ ' + r.index + ' ][ ' + p.nfc + ' ] → [ ' + r.cls + ' ] = ' + T.Pc_Wiener_Sub_Classify2[r.index][p.nfc][r.cls] + ' (클래스 ' + T.Decode_Num_Filter_Classes[p.nfc] + '개일 때)']
      ], kit);
      h += this.diamond(r.coeff, ctx);
      h += '<h4>③ 거르기 — 샘플 ( ' + p.r2 + ', ' + p.c2 + ' )</h4>' + F().kvTable([
        ['s', 'm << 7 + Σ 샘플 × 계수 = ' + one.m + ' × 128 ' + pm(one.s - one.m * 128) + ' = ' + one.s],
        ['LrFrame', 'Clip1( Round2( ' + one.s + ', 7 ) ) = ' + one.out]
      ], kit);
      h += F().gridTable(['', 'c 0', 'c 1', 'c 2', 'c 3'], [0, 1, 2, 3].map(function (i2) {
        return { cells: ['r ' + i2].concat([0, 1, 2, 3].map(function (j2) { return P[i2 + 3][j2 + 3] + ' → ' + out[i2][j2].out; })), on: i2 === p.r2 };
      }), kit, '4×4 블록 — 전 → 뒤 (이 블록 전체가 같은 필터)', false);
      h += note(kit, '탭 25개는 차분이 아니라 샘플 값 그대로 곱한다(가운데 ( 0, 0 ) 탭 포함). 첨부 표의 필터 256개(4세트 × 64)는 모두 25탭 계수 합이 0이라 평탄한 곳은 그대로 남는다 — 이 합은 계산기가 표에서 센 값이다. 특징 상자의 x는 64×64 블록 끝 + 2를 넘지 않게 자르고, LrTxSkip은 블록·stripe·타일 안으로 자른 자리에서 읽는다(여기서는 패치 안이라 자르지 않음).');
      return h + chips(kit, R.pc);
    },
    fig: function (P, p, ctx) {
      var px = Math.min(300, F().fitWidth(ctx, 300)), it = patchItems(P);
      it.push({ t: 'rect', x: 2, y: 2, w: 6, h: 6, cls: 'lf-box' });
      it.push({ t: 'rect', x: 3, y: 3, w: 4, h: 4, cls: 'tf-sb' });
      T.Pc_Wiener_Config.forEach(function (d) { it.push({ t: 'dot', x: p.c2 + 3.5 + d[1], y: p.r2 + 3.5 + d[0], r: 3, cls: 'lf-used' }); });
      it.push({ t: 'rect', x: p.c2 + 3, y: p.r2 + 3, w: 1, h: 1, cls: 'lf-vbox' });
      return '<div class="xf-fig">' + F().svg({ xMin: -0.1, yMin: -0.1, xMax: 10.1, yMax: 10.1, px: px, click: true, label: '10×10 패치 — 굵은 칸이 4×4 블록, 점선이 특징 상자, 점은 고른 샘플의 25탭', items: it }) +
        legend([['qf-k-h0', '작은 값'], ['qf-k-h4', '큰 값'], ['lf-k-box', '특징 상자 6×6'], ['lf-k-used', '필터 탭']]) + '</div>';
    },
    diamond: function (coeff, ctx) {
      var px = Math.min(300, F().fitWidth(ctx, 300)), it = [], y, x;
      for (y = -3; y <= 3; y++) { for (x = -3; x <= 3; x++) { if (abs(x) + abs(y) <= 3 || (abs(x) === 2 && abs(y) === 1) || (abs(x) === 1 && abs(y) === 2)) { it.push({ t: 'rect', x: x + 3, y: y + 3, w: 1, h: 1, cls: 'lf-off-cell' }); } } }
      T.Pc_Wiener_Config.forEach(function (d, i) {
        it.push({ t: 'rect', x: d[1] + 3, y: d[0] + 3, w: 1, h: 1, cls: 'qf-cell' + (d[0] === 0 && d[1] === 0 ? ' on' : '') });
        it.push({ t: 'text', x: d[1] + 3.5, y: d[0] + 3.5, text: sg(coeff[i >> 1]), cls: 'xf-lab', s: 0.92 });
      });
      return '<div class="xf-fig">' + F().svg({ xMin: -0.05, yMin: -0.05, xMax: 7.05, yMax: 7.05, px: px, label: 'Pc_Wiener_Config 25자리의 계수', items: it }) +
        legend([['qf-k-nz', '가운데 ( 0, 0 ) — 계수 12'], ['', '대칭 두 자리가 계수 i >> 1을 같이 씀']]) + '</div>';
    },
    presets: [
      { label: '＼ 에지', params: { pattern: 'd135', noise: 4 } },
      { label: '가로 에지', params: { pattern: 'hedge', noise: 4 } },
      { label: '평탄', params: { pattern: 'flat', noise: 0 } },
      { label: '거친 잡음', params: { pattern: 'flat', noise: 24 } },
      { label: '전부 skip', params: { pattern: 'd135', noise: 4, s: 36 } },
      { label: '높은 qindex', params: { pattern: 'd135', noise: 4, q: 250 } }
    ]
  };
  withDefaults(pcEngine);

  /* ---------- 그림 5. GDF 흐름 ---------- */

  var gdfEngine = {
    side: true,
    defaults: function () { return { pattern: 'vedge', base: 120, amp: 24, noise: 6, bd: 10, q: 255, intra: 1, dist: 2, qc: 3, ps: 0, gi: 0, gj: 0 }; },
    normalize: function (p) {
      var q = copyP(p); normPattern(q, p);
      q.q = int(p.q, 0, maxQ(q.bd)); q.intra = yn(p.intra); q.dist = int(p.dist, 0, 16); q.qc = int(p.qc, 0, 3); q.ps = int(p.ps, 0, 3); q.gi = int(p.gi, 0, 3); q.gj = int(p.gj, 0, 3);
      return q;
    },
    controls: function (p) {
      var c = PATTERN_CTL(p).concat([
        { key: 'q', label: '`base_q_idx`', type: 'number', value: p.q, min: 0, max: maxQ(p.bd), group: '프레임 값' },
        { key: 'intra', label: 'FrameIsIntra', value: p.intra, options: YN }
      ]);
      if (!p.intra) { c.push({ key: 'dist', label: 'maxDist — 참조 둘까지의 |FrameDistance| 최대', type: 'number', value: p.dist, min: 0, max: 16 }); }
      c.push({ key: 'qc', label: '`gdf_pic_qc_idx`', value: p.qc, options: opts([0, 1, 2, 3]) });
      c.push({ key: 'ps', label: '`gdf_pic_scale_idx`', value: p.ps, options: opts([0, 1, 2, 3]), note: 'GdfPixScale = 1 + 값' });
      c.push({ key: 'gi', label: '볼 샘플 행', value: p.gi, options: opts(range(0, 3)), group: 'GDF 단위 4×4 안 샘플 (그림을 눌러도 고름)' });
      c.push({ key: 'gj', label: '볼 샘플 열', value: p.gj, options: opts(range(0, 3)) });
      return c;
    },
    pickAt: function (p, x, y) {
      var j = Math.floor(x) - 6, i = Math.floor(y) - 6;
      if (i < 0 || i > 3 || j < 0 || j > 3) { return null; }
      var q = copyP(p); q.gi = i; q.gj = j; return q;
    },
    render: function (p, kit, ctx) {
      var P = makePatch(p.pattern, 16, 6, p.base, p.amp, p.noise, p.bd), qi = gdfQpIdx(p.q, p.bd, p.intra, p.qc), rd = gdfRefDst(p.intra, p.dist);
      var u = gdfUnit(P, p.bd, qi.qpIdx, rd, 1 + p.ps), s = u.out[p.gi][p.gj], h = this.flow(kit) + this.fig(P, p, s, ctx);
      h += '<h4>① 표 고르기 (7.20.1)</h4>' + F().kvTable([
        ['qpIdx', 'qpDiff = ' + p.q + ' − ' + qi.qpBase + ' − ' + (24 * (p.bd - 8)) + ' = ' + qi.qpDiff + ' → Clip3( 0, 2, ( qpDiff − 37 ) / 25 ) + ' + p.qc + ' = ' + qi.qpIdx],
        ['refDstIdx', p.intra ? 'FrameIsIntra → 0' : 'maxDist ' + p.dist + ' → ' + rd],
        ['scale', rd === 0 ? '8 (refDstIdx 0)' : '5']
      ], kit);
      var nm = ['VER', 'HOR', 'DIAG0', 'DIAG1'];
      h += '<h4>② 곡률과 분류 — 2×2마다</h4>' + F().gridTable(['2×2', 'str VER · HOR · DIAG0 · DIAG1', 'cls'], [0, 1].reduce(function (a, i) {
        return a.concat([0, 1].map(function (j) { return { cells: ['( ' + i + ', ' + j + ' )', u.strs[i][j].join(' · '), u.cls[i][j] + ' = ' + (u.cls[i][j] & 1 ? 'HOR ≥ VER' : 'VER > HOR') + ', ' + (u.cls[i][j] & 2 ? 'DIAG1 ≥ DIAG0' : 'DIAG0 > DIAG1')], on: i === p.gi >> 1 && j === p.gj >> 1 }; }));
      }, []), kit, 'str = grad_sum( 4×4 ) — grad = | 2b − a − c | (' + nm.join('·') + ')', true);
      h += '<h4>③ 특징 22개 — 샘플 ( ' + p.gi + ', ' + p.gj + ' ), cls ' + s.cls + '</h4>' + F().gridTable(['k', '자리 / 방향', 'alpha', 'comb', 'Weight 0 · 1 · 2'], s.feats.map(function (f) {
        var W = [0, 1, 2].map(function (x) { return T.Gdf_Weight[rd][qi.qpIdx][x][f.k][s.cls]; });
        return { cells: [f.k, f.k < 18 ? '±( ' + f.dy + ', ' + f.dx + ' )' : 'grad ' + nm[f.k - 18] + ' ' + f.grad + ' >> ' + (p.bd === 8 ? 2 : 4), f.alpha, f.comb, W.join(' · ')] };
      }), kit, 'k < 18: Clip3( ±alpha, 위 차 ) + Clip3( ±alpha, 아래 차 )를 ±512 안으로 · k ≥ 18: Min( 곡률 합, alpha )', true);
      h += '<h4>④ 가중합 → 표 자리 → 보정</h4>' + F().kvTable(s.qv.map(function (q, x) {
        return ['gdfIdx[ ' + x + ' ]', q.sum + ' + Gdf_Bias ' + sg(q.bias) + ' → Round2Signed( × ' + u.scale + ', 15 ) = ' + q.v + ' → Clip3( ' + (-u.scale) + ', ' + (u.scale - 1) + ' ) = ' + q.cq];
      }).concat([
        ['pos', '( ( ' + s.qv[0].cq + ' + ' + u.scale + ' ) × ' + (2 * u.scale) + ' + ' + s.qv[1].cq + ' + ' + u.scale + ' ) × ' + (2 * u.scale) + ' + ' + s.qv[2].cq + ' + ' + u.scale + ' = ' + s.pos],
        ['err', (rd === 0 ? 'Gdf_Intra_Error[ ' + qi.qpIdx + ' ]' : 'Gdf_Inter_Error[ ' + (rd - 1) + ' ][ ' + qi.qpIdx + ' ]') + '[ ' + s.pos + ' ] = ' + s.err],
        ['LrFrame', 'Clip1( ' + s.base + ' + Round2Signed( ' + s.err + ' × ' + (1 + p.ps) + ', ' + (12 - p.bd) + ' ) = ' + sg(s.add) + ' ) = ' + s.res]
      ]), kit);
      h += F().gridTable(['', 'c 0', 'c 1', 'c 2', 'c 3'], [0, 1, 2, 3].map(function (i) {
        return { cells: ['r ' + i].concat([0, 1, 2, 3].map(function (j) { var o = u.out[i][j]; return o.base + ' ' + (o.add < 0 ? '−' + (-o.add) : '+' + o.add); })), on: i === p.gi };
      }), kit, 'GDF 단위 4×4 — 바탕 값과 더하는 보정', false);
      h += note(kit, '이 그림은 Wiener를 쓰지 않은 블록(LrFrame = CdefFrame)으로 셈한다. 실제 보정은 Wiener가 이미 쓴 LrFrame 값에 더하지만, 특징과 곡률은 LrFrame이 아니라 get_source_sample로 읽은 CdefFrame(stripe 밖은 CurrFrame) 샘플에서 얻는다. 패치는 stripe 안이라 자르지 않았다.');
      return h + chips(kit, R.gdf);
    },
    flow: function (kit) {
      var f = kit.fmt;
      function b(t, s) { return '<li class="lf-step"><div class="lf-sh"><span class="lf-sn">' + f(t) + '</span></div><div class="lf-io">' + f(s) + '</div></li>'; }
      return '<ol class="lf-steps-flow lf-mini">' + b('입력', 'get_luma_source_sample — stripe 안은 CdefFrame(CDEF·CCSO 뒤), 밖은 CurrFrame') +
        b('곡률 grad[ 4 ][ 6 ][ 6 ]', '네 방향 | 2b − a − c | → 2×2마다 4×4 합 str로 클래스 0..3') +
        b('특징 22개', '18자리 쌍의 잘린 차 합 + 곡률 합 4개 (alpha로 자름)') + b('가중합 3개', 'Gdf_Weight·Gdf_Bias → 양자화 → pos') +
        b('오차 표', 'Gdf_Intra_Error · Gdf_Inter_Error[ pos ] = err') + b('보정', 'LrFrame 루마 += Round2Signed( err × GdfPixScale, 12 − BitDepth )') + '</ol>';
    },
    fig: function (P, p, s, ctx) {
      var px = Math.min(320, F().fitWidth(ctx, 320)), it = patchItems(P);
      it.push({ t: 'rect', x: 6, y: 6, w: 4, h: 4, cls: 'tf-sb' });
      var cx = p.gj + 6.5, cy = p.gi + 6.5;
      T.Gdf_Coords.forEach(function (d) { it.push({ t: 'dot', x: cx + d[1], y: cy + d[0], r: 2.5, cls: 'lf-used' }); it.push({ t: 'dot', x: cx - d[1], y: cy - d[0], r: 2.5, cls: 'lf-used' }); });
      it.push({ t: 'rect', x: p.gj + 6, y: p.gi + 6, w: 1, h: 1, cls: 'lf-vbox' });
      return '<div class="xf-fig">' + F().svg({ xMin: -0.1, yMin: -0.1, xMax: 16.1, yMax: 16.1, px: px, click: true, label: '16×16 패치 — 굵은 칸이 GDF 단위 4×4, 점은 고른 샘플의 Gdf_Coords 36자리', items: it }) +
        legend([['qf-k-h0', '작은 값'], ['qf-k-h4', '큰 값'], ['lf-k-used', 'Gdf_Coords ±자리']]) + '</div>';
    },
    presets: [
      { label: '세로 에지 · 인트라 (qpIdx 5)', params: { pattern: 'vedge', intra: 1, q: 255, qc: 3 } },
      { label: '가로 에지 · 인터 maxDist 1', params: { pattern: 'hedge', intra: 0, dist: 1, q: 255, qc: 3 } },
      { label: '평탄 → 보정 0', params: { pattern: 'flat', noise: 0, intra: 1, q: 255, qc: 3 } },
      { label: '잡음 · 인터 maxDist 8', params: { pattern: 'flat', noise: 16, intra: 0, dist: 8, q: 255, qc: 3 } },
      { label: '8비트 · GdfPixScale 4', params: { pattern: 'd45', bd: 8, ps: 3, q: 200, qc: 3 } },
      { label: '낮은 qindex → 0', params: { pattern: 'vedge', q: 180, qc: 0 } }
    ]
  };
  withDefaults(gdfEngine);

  /* ---------- 한눈에 — 체인 그림 ---------- */

  function chainHTML(kit) {
    var f = kit.fmt;
    function step(no, name, cond, inp, out, extra) {
      return '<li class="lf-step"><div class="lf-sh"><span class="ov-no" aria-hidden="true">' + no + '</span><span class="lf-sn">' + f(name) + '</span>' +
        (cond ? '<span class="lf-cond">' + f(cond) + '</span>' : '') + '</div><div class="lf-io"><span class="ov-k">입력</span>' + f(inp) + '</div>' +
        '<div class="lf-io"><span class="ov-k">출력</span>' + f(out) + '</div>' + (extra || '') + '</li>';
    }
    return '<div class="lf-chain" id="fig-chain"><h3 class="subhead">필터 체인 — 차례와 각 단계의 입력·출력 (7.2)</h3>' +
      '<p class="sub-lead">' + f('7.2가 부르는 네 과정이다(TIP 출력 프레임·BRU 비활성 프레임·ShowExistingFrame은 따로). VVC처럼 앞 단계 출력을 다음 단계가 그대로 받는 사슬이 아니라, deblocking이 끝난 CurrFrame을 뒤 과정들이 계속 다시 읽는다. 배열은 CurrFrame → CdefFrame → LrFrame 셋이다.') + '</p>' +
      '<ol class="lf-steps-flow">' +
      step('1', 'Deblocking (7.17)', '`apply_deblocking_filter`[ 0 ] 또는 [ 1 ] ≠ 0일 때', 'CurrFrame (복원 샘플)', 'CurrFrame을 그 자리에서 고침 — 평면마다 수직 모서리 전부 → 수평 모서리') +
      step('2', 'CDEF (7.18)', '늘 부름 — `cdef_idx` = −1인 64×64는 복사만', 'CurrFrame (deblocking 뒤)', 'CdefFrame (새 배열)') +
      step('3', 'CCSO (7.19)', '`ccso_planes`[ plane ]인 평면', 'CurrFrame 루마 (deblocking 뒤, CDEF 전)로 분류', 'CdefFrame에 오프셋을 더함 — CDEF 결과 위에 덧붙는 병렬 갈래') +
      step('4', 'Loop restoration (7.20)', 'UsesLr 또는 `gdf_frame_enable`일 때 (아니면 복사만)', 'stripe 안 CdefFrame(CDEF·CCSO 뒤), stripe 밖 CurrFrame(deblocking 뒤)', 'LrFrame (= CdefFrame 복사에서 시작) → 참조 저장·출력',
        '<div class="lf-lanes"><div class="lf-lane"><b>Wiener NS · PC Wiener</b> 4×4 블록마다 복원 단위의 유형대로 → LrFrame에 씀</div>' +
        '<div class="lf-lane lf-cc"><b>GDF (루마)</b> 같은 블록 처리 안에서 Wiener 다음 — 입력은 Wiener 결과가 아니라 같은 get_source_sample 샘플, 보정값을 LrFrame에 더함</div>' +
        '<div class="lf-lane"><b>film grain</b> 루프 밖 — 출력 과정(7.21)이 OutY·U·V에만 더함</div></div>') +
      '</ol>' + chips(kit, R.chain) + '</div>';
  }

  /* ---------- 마운트 ---------- */

  function section(id, title, lead) {
    return '<section class="if-sec xf-sec" id="' + id + '" aria-labelledby="' + id + '-h"><h3 id="' + id + '-h">' + title + '</h3>' +
      (lead ? '<p class="sub-lead">' + lead + '</p>' : '') + '<div class="xf-mount"></div></section>';
  }

  window.CARD_FIG = {
    calc: calc,
    refs: R,
    patch: makePatch,
    mount: function (host, kit) {
      var f = kit.fmt;
      // 체인 그림은 한눈에 부분의 맨 앞에 둔다(묶음·구문 나무보다 먼저 흐름을 보이게).
      var ov = document.getElementById('overview-body');
      if (ov) {
        var box = document.createElement('div');
        box.innerHTML = chainHTML(kit);
        var lead = ov.querySelector('.part-lead');
        ov.insertBefore(box.firstChild, lead ? lead.nextSibling : ov.firstChild);
      }
      host.innerHTML =
        section('fig-dbf', 'Deblocking 계산기', f('모서리 양쪽 qindex와 `DfDeltaQ`로 qThr·side를, 양쪽 변환 크기로 최대 너비를 정한 뒤, 첫 줄·넷째 줄로 너비를 고르고(7.17.7.2) 첫 줄을 거릅니다(7.17.7.1). VVC 디블로킹 계산기와 같은 샘플 열을 넣어 비교할 수 있습니다. TIP 출력 프레임(7.16)도 고를 수 있습니다.')) +
        section('fig-cdef', 'CDEF 방향 탐색기', f('8×8 블록의 8방향 비용(7.18.2)으로 yDir·var를 구하고, 세기 조정(7.18.1)과 고른 샘플 하나의 primary·secondary 탭·constrain 값(7.18.3)을 계산합니다.')) +
        section('fig-ccso', 'CCSO 분류기', f('deblocking 뒤 루마 c와 Ccso_Pos가 고른 이웃 둘로 밴드·에지 클래스를 정하고, 그 칸의 오프셋을 CDEF 결과에 더합니다(7.19.1).')) +
        section('fig-wiener', 'Non-separable Wiener 탭 배치', f('루마 32탭·크로마 12탭(+ 루마 12탭)의 자리와 계수 번호, `wiener_ns_length`가 고른 subset에서 보내는 계수, 계수 범위를 봅니다(7.20.3).')) +
        section('fig-pcw', 'Pixel classified Wiener 분류기', f('패치의 세 방향 2차 차분과 skip 수로 특징을 양자화해 클래스(Pc_Wiener_Lut_To_Class)와 고정 필터(Pc_Wiener_Sub_Classify → Pc_Wiener_Filters)를 정하고 4×4 블록을 거릅니다(7.20.4).')) +
        section('fig-gdf', 'GDF 흐름과 계산', f('GDF 단위 4×4의 곡률·클래스, 샘플마다 특징 22개와 가중합, 오차 표 조회, 보정까지 7.20.5를 그대로 따라갑니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return { dbf: P(m[0], dbfEngine, kit), cdef: P(m[1], cdefEngine, kit), ccso: P(m[2], ccsoEngine, kit), wiener: P(m[3], wienerEngine, kit), pc: P(m[4], pcEngine, kit), gdf: P(m[5], gdfEngine, kit) };
    }
  };
})();
