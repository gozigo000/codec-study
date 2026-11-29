/* VVC 루프 필터 그림 엔진 — 필터 체인(8.8.1), LMCS(7.4.3.19·8.7.5·8.8.2), 디블로킹 bS(8.8.3.5)·결정·필터(8.8.3.6),
   SAO(7.4.12.3·8.8.4), ALF 분류(8.8.5.3)·가상 경계 표(8.8.5.2·8.8.5.4·8.8.5.7), CC-ALF(7.4.3.18·8.8.5.7).
   표 값은 loopfilter.tables.js(규격 표·식에서 스크립트로 옮긴 값)를 쓴다. 계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다.
   그리기는 assets/interfig.js가 맡는다. */
(function () {
  'use strict';

  var T = window.VVC_LF_TABLES;

  /* ---------- 산술 (5.7·5.8) ---------- */

  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function shr(v, n) { return Math.floor(v / Math.pow(2, n)); }        // ">>" 산술 시프트
  function shl(v, n) { return v * Math.pow(2, n); }                    // "<<"
  function tdiv(a, b) { var q = a / b; return q < 0 ? Math.ceil(q) : Math.floor(q); }   // "/" 0 쪽 버림
  function log2(n) { var k = 0; while ((1 << (k + 1)) <= n) { k++; } return k; }
  function sign(v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); }
  function abs(v) { return Math.abs(v); }

  /* ---------- 1. LMCS (7.4.3.19 식 93~100, 8.7.5.2 식 1214, 8.8.2 식 1223~1225, 8.7.5.3 식 1219~1221) ---------- */

  // o: { bd, minBin, deltaMax, dcw[16](lmcsDeltaCW, min..max 칸만 씀), crs(lmcsDeltaCrs) }
  function lmcsModel(o) {
    var r = { bd: o.bd }, i;
    r.orgCW = (1 << o.bd) / 16;                                                 // 식 93
    r.l2 = log2(r.orgCW);
    r.maxBin = 15 - o.deltaMax;
    r.minBin = o.minBin;
    r.cw = []; r.inPivot = []; r.pivot = [0]; r.scale = []; r.inv = []; r.cscale = [];
    for (i = 0; i < 16; i++) {
      r.cw[i] = (i >= o.minBin && i <= r.maxBin) ? r.orgCW + o.dcw[i] : 0;      // 식 95
      r.inPivot[i] = i * r.orgCW;                                               // 식 97
    }
    for (i = 0; i < 16; i++) {                                                  // 식 98
      r.pivot[i + 1] = r.pivot[i] + r.cw[i];
      r.scale[i] = shr(r.cw[i] * 2048 + (1 << (r.l2 - 1)), r.l2);
      r.inv[i] = r.cw[i] === 0 ? 0 : tdiv(r.orgCW * 2048, r.cw[i]);
      r.cscale[i] = r.cw[i] === 0 ? 2048 : tdiv(r.orgCW * 2048, r.cw[i] + o.crs);   // 식 100
    }
    // 적합성 조건(7.4.3.19) — 어기면 목록에 남긴다.
    r.bad = [];
    if (r.maxBin < o.minBin) { r.bad.push('LmcsMaxBinIdx(' + r.maxBin + ') < `lmcs_min_bin_idx`(' + o.minBin + ')'); }
    var sum = 0, lo = r.orgCW >> 3, hi = (r.orgCW << 3) - 1, g = 1 << (o.bd - 5);
    for (i = 0; i < 16; i++) { sum += r.cw[i]; }
    r.sum = sum;
    for (i = o.minBin; i <= r.maxBin; i++) {
      if (r.cw[i] < lo || r.cw[i] > hi) { r.bad.push('lmcsCW[ ' + i + ' ] = ' + r.cw[i] + ' — ' + lo + '..' + hi + ' 밖'); }
      if (r.pivot[i] % g !== 0 && (r.pivot[i] >> (o.bd - 5)) === (r.pivot[i + 1] >> (o.bd - 5))) {
        r.bad.push('LmcsPivot[ ' + i + ' ]·[ ' + (i + 1) + ' ] >> ' + (o.bd - 5) + ' 이 같음(LmcsPivot[ ' + i + ' ]가 ' + g + '의 배수 아님)');
      }
      if (r.cw[i] + o.crs < lo || r.cw[i] + o.crs > hi) { r.bad.push('lmcsCW[ ' + i + ' ] + lmcsDeltaCrs = ' + (r.cw[i] + o.crs) + ' — ' + lo + '..' + hi + ' 밖'); }
    }
    if (sum > (1 << o.bd) - 1) { r.bad.push('Σ lmcsCW = ' + sum + ' > ' + ((1 << o.bd) - 1)); }
    return r;
  }
  // 순방향 매핑(식 1214) — 인터 예측 루마 샘플. 결과에 Clip1을 걸지 않는다(복원 식 1215에서 Clip1).
  function lmcsFwd(m, v) {
    var idx = v >> m.l2;
    return { idx: idx, out: m.pivot[idx] + shr(m.scale[idx] * (v - m.inPivot[idx]) + (1 << 10), 11) };
  }
  // 구간 번호 찾기(8.8.2.3 식 1225).
  function lmcsIdxInv(m, v) {
    var idx;
    for (idx = m.minBin; idx <= m.maxBin; idx++) { if (v < m.pivot[idx + 1]) { break; } }
    return Math.min(idx, 15);
  }
  // 역매핑(8.8.2.2 식 1223·1224).
  function lmcsInv(m, v) {
    var idx = lmcsIdxInv(m, v);
    var s = m.inPivot[idx] + shr(m.inv[idx] * (v - m.pivot[idx]) + (1 << 10), 11);
    return { idx: idx, raw: s, out: clip3(0, (1 << m.bd) - 1, s) };
  }
  // 크로마 잔차 스케일링(8.7.5.3 식 1219~1221) — avg는 invAvgLuma.
  function lmcsChroma(m, avg, res) {
    var idx = lmcsIdxInv(m, avg), vs = m.cscale[idx];
    var rc = clip3(-(1 << m.bd), (1 << m.bd) - 1, res);
    return { idx: idx, varScale: vs, res: rc, scaled: sign(rc) * shr(abs(rc) * vs + (1 << 10), 11) };
  }

  /* ---------- 2. bS (8.8.3.5) ---------- */

  // p: comp('Y'|'Cb'|'Cr'), edge('cb'|'tb'|'sb'|'sbtb'), blocked, vb, bdpcm, modeP/Q('INTRA'|'INTER'|'IBC'|'PLT'), ciipP/Q, cbfP/Q,
  //    nP/nQ(1|2), rP0,rP1,rQ0,rQ1(그림 이름), mvP0..(x,y 1/16 단위), bvP/bvQ
  function edgeIdcOf(p) {
    var luma = p.comp === 'Y';
    if (p.edge === 'cb') { return p.blocked ? 0 : (luma ? 2 : 1); }   // x = 0: filterEdgeFlag, 루마는 8.8.3.4가 2로 바꾼다
    if (p.edge === 'tb') { return 1; }
    if (p.edge === 'sbtb') { return luma ? 2 : 1; }                      // 크로마는 8.8.3.4를 거치지 않아 변환 모서리 값 1
    return luma ? 2 : 0;                                                  // 크로마는 변환 모서리가 아닌 서브블록 모서리를 거르지 않는다
  }
  function mvDiff(a, b) { return abs(a[0] - b[0]) >= 8 || abs(a[1] - b[1]) >= 8; }
  function bS(p) {
    var steps = [], luma = p.comp === 'Y', e = edgeIdcOf(p), tbEdge = p.edge !== 'sb';
    function done(v, why) { steps.push({ hit: true, text: why }); return { bs: v, steps: steps, edgeIdc: e }; }
    function miss(why) { steps.push({ hit: false, text: why }); }
    if (e === 0) { return done(0, 'edgeIdc = 0' + (p.edge === 'cb' ? ' (filterEdgeFlag = 0 — 그림·서브픽처·타일·슬라이스 경계 차단)' : ' (크로마의 서브블록 모서리는 변환 모서리가 아니면 대상 아님)')); }
    miss('edgeIdc = ' + e + ' (0 아님)');
    if (p.vb) { return done(0, '가상 경계 위(VirtualBoundariesPresentFlag = 1)'); }
    miss('가상 경계 아님');
    if (p.bdpcm) { return done(0, luma ? '양쪽 모두 `intra_bdpcm_luma_flag` = 1' : '양쪽 모두 `intra_bdpcm_chroma_flag` = 1'); }
    miss('양쪽 모두 BDPCM은 아님');
    if (p.modeP === 'INTRA' || p.modeQ === 'INTRA') { return done(2, 'p0 또는 q0 쪽 부호화 블록이 MODE_INTRA'); }
    miss('어느 쪽도 MODE_INTRA 아님');
    if ((p.modeP === 'INTER' && p.ciipP) || (p.modeQ === 'INTER' && p.ciipQ)) { return done(2, 'p0 또는 q0 쪽이 `ciip_flag` = 1'); }
    miss('CIIP 아님');
    if (tbEdge && (p.cbfP || p.cbfQ)) {
      return done(1, '변환 블록 모서리이고 ' + (luma ? '`tu_y_coded_flag`' : (p.comp === 'Cb' ? '`tu_cb_coded_flag`·`tu_joint_cbcr_residual_flag`' : '`tu_cr_coded_flag`·`tu_joint_cbcr_residual_flag`')) + ' 합 > 0');
    }
    miss(tbEdge ? '변환 블록 모서리지만 양쪽 계수 없음' : '변환 블록 모서리 아님');
    if (!(luma && e === 2)) { return done(0, luma ? 'edgeIdc ≠ 2 — 움직임 조건을 보지 않음' : '크로마 — 움직임 조건은 루마(cIdx 0)만'); }
    if (p.modeP !== p.modeQ) { return done(1, 'p0·q0 쪽 CuPredMode가 다름(' + p.modeP + ' · ' + p.modeQ + ')'); }
    miss('CuPredMode 같음(' + p.modeP + ')');
    if (p.modeP === 'IBC') {
      if (mvDiff(p.bvP, p.bvQ)) { return done(1, '둘 다 IBC이고 블록 벡터 가로·세로 성분 차 ≥ 8 (1/16 루마 샘플)'); }
      return done(0, '둘 다 IBC, 블록 벡터 차 < 8');
    }
    if (p.modeP !== 'INTER') { return done(0, '그 밖 (MODE_PLT 양쪽)'); }
    var rp = p.nP === 2 ? [p.rP0, p.rP1] : [p.rP0], rq = p.nQ === 2 ? [p.rQ0, p.rQ1] : [p.rQ0];
    var sp = rp.slice().sort().join(','), sq = rq.slice().sort().join(',');
    if (rp.length !== rq.length || sp !== sq) { return done(1, '참조 그림이 다르거나 움직임 벡터 수가 다름(' + rp.join('·') + ' / ' + rq.join('·') + ')'); }
    miss('참조 그림·움직임 벡터 수 같음(' + rp.join('·') + ')');
    if (rp.length === 1) {
      if (mvDiff(p.mvP0, p.mvQ0)) { return done(1, '움직임 벡터 하나씩, 가로 또는 세로 성분 차 ≥ 8'); }
      return done(0, '움직임 벡터 하나씩, 성분 차 < 8');
    }
    if (p.rP0 !== p.rP1) {
      // 같은 그림을 가리키는 벡터끼리 비교한다(목록 0·1 구분 없이).
      var qa = p.rQ0 === p.rP0 ? p.mvQ0 : p.mvQ1, qb = p.rQ0 === p.rP0 ? p.mvQ1 : p.mvQ0;
      if (mvDiff(p.mvP0, qa) || mvDiff(p.mvP1, qb)) { return done(1, '두 벡터·서로 다른 두 그림 — 같은 그림의 벡터 성분 차 ≥ 8'); }
      return done(0, '두 벡터·서로 다른 두 그림 — 같은 그림의 벡터 성분 차 < 8');
    }
    var c1 = mvDiff(p.mvP0, p.mvQ0) || mvDiff(p.mvP1, p.mvQ1), c2 = mvDiff(p.mvP0, p.mvQ1) || mvDiff(p.mvP1, p.mvQ0);
    if (c1 && c2) { return done(1, '두 벡터 모두 같은 그림 — 목록끼리(L0–L0 또는 L1–L1) 차 ≥ 8 이고 엇갈려(L0–L1 또는 L1–L0) 차 ≥ 8'); }
    return done(0, '두 벡터 모두 같은 그림 — 두 조건 중 ' + (c1 ? '엇갈린 비교' : '목록끼리 비교') + '가 < 8');
  }

  /* ---------- 3. 디블로킹 (8.8.3.3 길이, 8.8.3.6.2~8.8.3.6.10) ---------- */

  // 변환 블록 크기(모서리에 수직 방향)로 최대 필터 길이 — 8.8.3.3. sub는 서브블록 규칙을 쓰지 않는다.
  function maxLenLuma(sP, sQ) {
    if (sP <= 4 || sQ <= 4) { return [1, 1]; }
    return [sP >= 32 ? 7 : 3, sQ >= 32 ? 7 : 3];
  }
  function maxLenChroma(sP, sQ, ctbTop) {
    if (sP >= 8 && sQ >= 8) { return ctbTop ? [1, 3] : [3, 3]; }
    return [1, 1];
  }
  function betaTc(qpIdx, bS, betaOff, tcOff, bd) {
    var r = {};
    r.qB = clip3(0, 63, qpIdx + shl(betaOff, 1));                                 // 식 1276·1345
    r.betaP = T.BETA[r.qB];
    r.beta = r.betaP * (1 << (bd - 8));                                         // 식 1277·1346
    r.qT = clip3(0, 65, qpIdx + 2 * (bS - 1) + shl(tcOff, 1));                     // 식 1278·1347
    r.tcP = T.TC[r.qT];
    r.tc = bd < 10 ? shr(r.tcP + (1 << (9 - bd)), 10 - bd) : r.tcP * (1 << (bd - 10));   // 식 1279·1280
    return r;
  }
  // 8.8.3.6.6
  function dSamLuma(p0, p3, q0, q3, dpq, sp, sq, spq, sideP, sideQ, beta, tc) {
    if (sideP) { sp = shr(sp + abs(p3 - p0) + 1, 1); }
    if (sideQ) { sq = shr(sq + abs(q3 - q0) + 1, 1); }
    var big = sideP || sideQ, t1 = big ? shr(3 * beta, 5) : shr(beta, 3), t2 = big ? shr(beta, 4) : shr(beta, 2);
    return { v: (dpq < t2 && sp + sq < t1 && spq < shr(5 * tc + 1, 1)) ? 1 : 0, sp: sp, sq: sq, t1: t1, t2: t2, dpq: dpq, spq: spq };
  }
  // P·Q: [줄 0, 줄 3] 각 p0..p7 — 8.8.3.6.2.
  function dbfLumaDecide(o) {
    var r = { lenP: o.lenP, lenQ: o.lenQ }, P = o.P, Q = o.Q, k;
    r.qP = shr(o.qpQ + o.qpP + 1, 1) + o.qpOffset;                              // 식 1275
    var bt = betaTc(r.qP, o.bS, o.betaOff, o.tcOff, o.bd);
    Object.keys(bt).forEach(function (kk) { r[kk] = bt[kk]; });
    var beta = r.beta, tc = r.tc;
    function d2(a) { return abs(a[2] - 2 * a[1] + a[0]); }
    r.dp0 = d2(P[0]); r.dp3 = d2(P[1]); r.dq0 = d2(Q[0]); r.dq3 = d2(Q[1]);        // 식 1281~1284
    var s3 = r.lenP >= 3 && r.lenQ >= 3;
    if (s3) {                                                                   // 식 1285~1290
      r.sp0 = abs(P[0][3] - P[0][0]); r.sq0 = abs(Q[0][0] - Q[0][3]); r.spq0 = abs(P[0][0] - Q[0][0]);
      r.sp3 = abs(P[1][3] - P[1][0]); r.sq3 = abs(Q[1][0] - Q[1][3]); r.spq3 = abs(P[1][0] - Q[1][0]);
    }
    var sideP = r.lenP > 3 ? 1 : 0, sideQ = r.lenQ > 3 ? 1 : 0;
    if (o.horCtb) { sideP = 0; }
    r.sideP = sideP; r.sideQ = sideQ;
    r.dSam0 = 0; r.dSam3 = 0; r.long = null;
    if (sideP || sideQ) {
      var L = {};
      if (sideP) { L.dp0L = shr(r.dp0 + abs(P[0][5] - 2 * P[0][4] + P[0][3]) + 1, 1); L.dp3L = shr(r.dp3 + abs(P[1][5] - 2 * P[1][4] + P[1][3]) + 1, 1); }
      else { L.dp0L = r.dp0; L.dp3L = r.dp3; r.lenP = 3; }                         // 식 1295
      if (sideQ) { L.dq0L = shr(r.dq0 + abs(Q[0][5] - 2 * Q[0][4] + Q[0][3]) + 1, 1); L.dq3L = shr(r.dq3 + abs(Q[1][5] - 2 * Q[1][4] + Q[1][3]) + 1, 1); }
      else { L.dq0L = r.dq0; L.dq3L = r.dq3; }
      L.sp0L = r.lenP === 7 ? r.sp0 + abs(P[0][7] - P[0][6] - P[0][5] + P[0][4]) : r.sp0;
      L.sp3L = r.lenP === 7 ? r.sp3 + abs(P[1][7] - P[1][6] - P[1][5] + P[1][4]) : r.sp3;
      L.sq0L = r.lenQ === 7 ? r.sq0 + abs(Q[0][4] - Q[0][5] - Q[0][6] + Q[0][7]) : r.sq0;
      L.sq3L = r.lenQ === 7 ? r.sq3 + abs(Q[1][4] - Q[1][5] - Q[1][6] + Q[1][7]) : r.sq3;
      L.dpq0L = L.dp0L + L.dq0L; L.dpq3L = L.dp3L + L.dq3L; L.dL = L.dpq0L + L.dpq3L;   // 식 1308~1310
      if (L.dL < beta) {
        var a0 = dSamLuma(sideP ? P[0][r.lenP] : 0, sideP ? P[0][3] : 0, sideQ ? Q[0][r.lenQ] : 0, sideQ ? Q[0][3] : 0,
          2 * L.dpq0L, L.sp0L, L.sq0L, r.spq0, sideP, sideQ, beta, tc);
        var a3 = dSamLuma(sideP ? P[1][r.lenP] : 0, sideP ? P[1][3] : 0, sideQ ? Q[1][r.lenQ] : 0, sideQ ? Q[1][3] : 0,
          2 * L.dpq3L, L.sp3L, L.sq3L, r.spq3, sideP, sideQ, beta, tc);
        r.dSam0 = a0.v; r.dSam3 = a3.v; L.s0 = a0; L.s3 = a3;
      }
      r.long = L;
    }
    if (r.dSam0 === 1 && r.dSam3 === 1) {
      r.dE = 3; r.dEp = 1; r.dEq = 1; r.path = 'long';
    } else {
      r.path = 'short';
      r.dpq0 = r.dp0 + r.dq0; r.dpq3 = r.dp3 + r.dq3; r.dp = r.dp0 + r.dp3; r.dq = r.dq0 + r.dq3; r.d = r.dpq0 + r.dpq3;   // 식 1319~1323
      r.dE = 0; r.dEp = 0; r.dEq = 0; r.sideP = 0; r.sideQ = 0;
      if (r.d < beta && r.lenP > 2 && r.lenQ > 2) {
        var b0 = dSamLuma(0, 0, 0, 0, 2 * r.dpq0, r.sp0, r.sq0, r.spq0, 0, 0, beta, tc);
        var b3 = dSamLuma(0, 0, 0, 0, 2 * r.dpq3, r.sp3, r.sq3, r.spq3, 0, 0, beta, tc);
        r.dSam0 = b0.v; r.dSam3 = b3.v; r.s0 = b0; r.s3 = b3;
      }
      if (r.d < beta) {
        r.dE = 1;
        if (r.dSam0 === 1 && r.dSam3 === 1) { r.dE = 2; r.lenP = 3; r.lenQ = 3; }
        r.side = shr(beta + shr(beta, 1), 3);
        if (r.lenP > 1 && r.lenQ > 1 && r.dp < r.side) { r.dEp = 1; }
        if (r.lenP > 1 && r.lenQ > 1 && r.dq < r.side) { r.dEq = 1; }
        if (r.dE === 1) { r.lenP = 1 + r.dEp; r.lenQ = 1 + r.dEq; }
      }
    }
    return r;
  }
  // 8.8.3.6.7 — p·q: 한 줄의 p0..·q0... 돌려주는 값은 바뀐 뒤의 전체 줄.
  function dbfShort(p, q, dE, dEp, dEq, tc, bd, pltP, pltQ) {
    var c1 = function (v) { return clip3(0, (1 << bd) - 1, v); };
    var P = p.slice(), Q = q.slice(), r = { nDp: 0, nDq: 0 };
    if (dE === 2) {
      r.nDp = 3; r.nDq = 3; r.kind = 'strong';
      P[0] = clip3(p[0] - 3 * tc, p[0] + 3 * tc, shr(p[2] + 2 * p[1] + 2 * p[0] + 2 * q[0] + q[1] + 4, 3));   // 식 1376
      P[1] = clip3(p[1] - 2 * tc, p[1] + 2 * tc, shr(p[2] + p[1] + p[0] + q[0] + 2, 2));                    // 식 1377
      P[2] = clip3(p[2] - tc, p[2] + tc, shr(2 * p[3] + 3 * p[2] + p[1] + p[0] + q[0] + 4, 3));               // 식 1378
      Q[0] = clip3(q[0] - 3 * tc, q[0] + 3 * tc, shr(p[1] + 2 * p[0] + 2 * q[0] + 2 * q[1] + q[2] + 4, 3));   // 식 1379
      Q[1] = clip3(q[1] - 2 * tc, q[1] + 2 * tc, shr(p[0] + q[0] + q[1] + q[2] + 2, 2));                    // 식 1380
      Q[2] = clip3(q[2] - tc, q[2] + tc, shr(p[0] + q[0] + q[1] + 3 * q[2] + 2 * q[3] + 4, 3));               // 식 1381
    } else {
      r.kind = 'weak';
      var dl = shr(9 * (q[0] - p[0]) - 3 * (q[1] - p[1]) + 8, 4);                 // 식 1382
      r.delta0 = dl;
      if (abs(dl) < tc * 10) {
        dl = clip3(-tc, tc, dl); r.delta = dl;                                  // 식 1383
        P[0] = c1(p[0] + dl); Q[0] = c1(q[0] - dl);
        if (dEp === 1) { r.dp = clip3(-(tc >> 1), tc >> 1, shr(shr(p[2] + p[0] + 1, 1) - p[1] + dl, 1)); P[1] = c1(p[1] + r.dp); }   // 식 1386
        if (dEq === 1) { r.dq = clip3(-(tc >> 1), tc >> 1, shr(shr(q[2] + q[0] + 1, 1) - q[1] - dl, 1)); Q[1] = c1(q[1] + r.dq); }   // 식 1388
        r.nDp = dEp + 1; r.nDq = dEq + 1;
      } else { r.skip = true; }
    }
    if (r.nDp > 0 && pltP) { r.nDp = 0; }
    if (r.nDq > 0 && pltQ) { r.nDq = 0; }
    var outP = p.slice(), outQ = q.slice(), i;
    for (i = 0; i < r.nDp; i++) { outP[i] = P[i]; }
    for (i = 0; i < r.nDq; i++) { outQ[i] = Q[i]; }
    r.p = outP; r.q = outQ;
    return r;
  }
  // 8.8.3.6.8
  function dbfLong(p, q, lP, lQ, tc, pltP, pltQ) {
    var r = { kind: 'long' }, rm;
    if (lP === lQ && lP === 5) { rm = shr(p[4] + p[3] + 2 * (p[2] + p[1] + p[0] + q[0] + q[1] + q[2]) + q[3] + q[4] + 8, 4); r.case = '1390'; }
    else if (lP === lQ) { rm = shr(p[6] + p[5] + p[4] + p[3] + p[2] + p[1] + 2 * (p[0] + q[0]) + q[1] + q[2] + q[3] + q[4] + q[5] + q[6] + 8, 4); r.case = '1391'; }
    else if ((lQ === 7 && lP === 5) || (lQ === 5 && lP === 7)) { rm = shr(p[5] + p[4] + p[3] + p[2] + 2 * (p[1] + p[0] + q[0] + q[1]) + q[2] + q[3] + q[4] + q[5] + 8, 4); r.case = '1392'; }
    else if ((lQ === 5 && lP === 3) || (lQ === 3 && lP === 5)) { rm = shr(p[3] + p[2] + p[1] + p[0] + q[0] + q[1] + q[2] + q[3] + 4, 3); r.case = '1393'; }
    else if (lQ === 7 && lP === 3) { rm = shr(2 * (p[2] + p[1] + p[0] + q[0]) + p[0] + p[1] + q[1] + q[2] + q[3] + q[4] + q[5] + q[6] + 8, 4); r.case = '1394'; }
    else { rm = shr(p[6] + p[5] + p[4] + p[3] + p[2] + p[1] + 2 * (q[2] + q[1] + q[0] + p[0]) + q[0] + q[1] + 8, 4); r.case = '1395'; }
    r.refMiddle = rm;
    r.refP = shr(p[lP] + p[lP - 1] + 1, 1); r.refQ = shr(q[lQ] + q[lQ - 1] + 1, 1);   // 식 1396·1397
    var f = T.LONG_F[lP], tp = T.LONG_TCPD[lP], g = T.LONG_F[lQ], tq = T.LONG_TCPD[lQ], i;
    r.f = f; r.g = g; r.tp = tp; r.tq = tq;
    var P = p.slice(), Q = q.slice();
    for (i = 0; i < lP; i++) { var a = shr(tc * tp[i], 1); P[i] = pltP ? p[i] : clip3(p[i] - a, p[i] + a, shr(rm * f[i] + r.refP * (64 - f[i]) + 32, 6)); }   // 식 1410
    for (i = 0; i < lQ; i++) { var b = shr(tc * tq[i], 1); Q[i] = pltQ ? q[i] : clip3(q[i] - b, q[i] + b, shr(rm * g[i] + r.refQ * (64 - g[i]) + 32, 6)); }   // 식 1411
    r.p = P; r.q = Q; r.nDp = lP; r.nDq = lQ;
    return r;
  }
  // 크로마 — 8.8.3.6.4 결정 + 8.8.3.6.10 필터. P·Q: [줄 0, 줄 n1] 각 p0..p3.
  function dbfChroma(o) {
    var r = { lenP: o.lenP, lenQ: o.lenQ }, off = 6 * (o.bd - 8);
    r.qpC = shr(o.qpQ - off + o.qpP - off + 1, 1);                               // 식 1344
    var bt = betaTc(r.qpC, o.bS, o.betaOff, o.tcOff, o.bd);
    Object.keys(bt).forEach(function (k) { r[k] = bt[k]; });
    if (r.lenP === 1 && r.lenQ === 1 && o.bS !== 2) { r.lenP = 0; r.lenQ = 0; r.zero = true; }
    var P = [o.P[0].slice(), o.P[1].slice()], Q = o.Q;
    if (r.lenQ === 3) {
      r.n1 = o.subC === 2 ? 1 : 3;                                              // 식 1350
      if (r.lenP === 1) { P[0][3] = P[0][2] = P[0][1]; P[1][3] = P[1][2] = P[1][1]; r.padP = true; }
      var d2 = function (a) { return abs(a[2] - 2 * a[1] + a[0]); };
      r.dp0 = d2(P[0]); r.dp1 = d2(P[1]); r.dq0 = d2(Q[0]); r.dq1 = d2(Q[1]);
      r.dpq0 = r.dp0 + r.dq0; r.dpq1 = r.dp1 + r.dq1; r.d = r.dpq0 + r.dpq1;     // 식 1351~1359
      r.dSam0 = 0; r.dSam1 = 0;
      var dc = function (a, b, dpq) {                                            // 8.8.3.6.9
        return (dpq < shr(r.beta, 2) && abs(a[3] - a[0]) + abs(b[0] - b[3]) < shr(r.beta, 3) && abs(a[0] - b[0]) < shr(5 * r.tc + 1, 1)) ? 1 : 0;
      };
      if (r.d < r.beta) { r.dSam0 = dc(P[0], Q[0], 2 * r.dpq0); r.dSam1 = dc(P[1], Q[1], 2 * r.dpq1); }
      if (r.dSam0 === 0 || r.dSam1 === 0) { r.lenP = 1; r.lenQ = 1; r.demote = true; }
    }
    r.lines = [0, 1].map(function (k) {
      if (r.lenQ === 0) { return { p: o.P[k].slice(), q: o.Q[k].slice(), kind: 'none' }; }
      return dbfChromaFilter(o.P[k], o.Q[k], r.lenP, r.lenQ, r.tc, o.bd, o.pltP, o.pltQ);
    });
    return r;
  }
  function dbfChromaFilter(p, q, lP, lQ, tc, bd, pltP, pltQ) {
    var P = p.slice(), Q = q.slice(), kind;
    if (lP === 3 && lQ === 3) {
      kind = 'strong';
      P[0] = clip3(p[0] - tc, p[0] + tc, shr(p[3] + p[2] + p[1] + 2 * p[0] + q[0] + q[1] + q[2] + 4, 3));     // 식 1412
      P[1] = clip3(p[1] - tc, p[1] + tc, shr(2 * p[3] + p[2] + 2 * p[1] + p[0] + q[0] + q[1] + 4, 3));         // 식 1413
      P[2] = clip3(p[2] - tc, p[2] + tc, shr(3 * p[3] + 2 * p[2] + p[1] + p[0] + q[0] + 4, 3));                // 식 1414
      Q[0] = clip3(q[0] - tc, q[0] + tc, shr(p[2] + p[1] + p[0] + 2 * q[0] + q[1] + q[2] + q[3] + 4, 3));     // 식 1415
      Q[1] = clip3(q[1] - tc, q[1] + tc, shr(p[1] + p[0] + q[0] + 2 * q[1] + q[2] + 2 * q[3] + 4, 3));         // 식 1416
      Q[2] = clip3(q[2] - tc, q[2] + tc, shr(p[0] + q[0] + q[1] + 2 * q[2] + 3 * q[3] + 4, 3));                // 식 1417
    } else if (lP === 1 && lQ === 3) {
      kind = 'p1q3';
      P[0] = clip3(p[0] - tc, p[0] + tc, shr(3 * p[1] + 2 * p[0] + q[0] + q[1] + q[2] + 4, 3));                // 식 1418
      Q[0] = clip3(q[0] - tc, q[0] + tc, shr(2 * p[1] + p[0] + 2 * q[0] + q[1] + q[2] + q[3] + 4, 3));         // 식 1419
      Q[1] = clip3(q[1] - tc, q[1] + tc, shr(p[1] + p[0] + q[0] + 2 * q[1] + q[2] + 2 * q[3] + 4, 3));         // 식 1420
      Q[2] = clip3(q[2] - tc, q[2] + tc, shr(p[0] + q[0] + q[1] + 2 * q[2] + 3 * q[3] + 4, 3));                // 식 1421
    } else {
      kind = 'weak';
      var dl = clip3(-tc, tc, shr(shl(q[0] - p[0], 2) + p[1] - q[1] + 4, 3));    // 식 1422
      P[0] = clip3(0, (1 << bd) - 1, p[0] + dl); Q[0] = clip3(0, (1 << bd) - 1, q[0] - dl);
    }
    var i;
    if (pltP) { for (i = 0; i < lP; i++) { P[i] = p[i]; } }
    if (pltQ) { for (i = 0; i < lQ; i++) { Q[i] = q[i]; } }
    for (i = lP; i < P.length; i++) { P[i] = p[i]; }
    for (i = lQ; i < Q.length; i++) { Q[i] = q[i]; }
    return { p: P, q: Q, kind: kind, nDp: lP, nDq: lQ };
  }

  /* ---------- 4. SAO (7.4.12.3 식 153, 8.8.4.2 식 1432~1436) ---------- */

  function saoOffsets(abs4, signs4, bd) {
    var v = [0];
    for (var i = 0; i < 4; i++) { v.push((1 - 2 * signs4[i]) * shl(abs4[i], bd - Math.min(10, bd))); }
    return v;
  }
  // n: 3×3 [위 줄, 가운데 줄, 아래 줄], 각 [왼, 가운데, 오른]. 가로 x·세로 y로 hPos·vPos를 읽는다.
  function saoEdge(n, cls, offs, bd) {
    var c = n[1][1], a = n[1 + T.SAO_VPOS[0][cls]][1 + T.SAO_HPOS[0][cls]], b = n[1 + T.SAO_VPOS[1][cls]][1 + T.SAO_HPOS[1][cls]];
    var raw = 2 + sign(c - a) + sign(c - b), e = raw;
    if (e === 0 || e === 1 || e === 2) { e = e === 2 ? 0 : e + 1; }              // 식 1433
    return { a: a, b: b, raw: raw, edgeIdx: e, off: offs[e], out: clip3(0, (1 << bd) - 1, c + offs[e]) };
  }
  function saoBand(v, pos, offs, bd) {
    var shift = bd - 5, table = [], k;
    for (k = 0; k < 32; k++) { table.push(0); }
    for (k = 0; k < 4; k++) { table[(k + pos) & 31] = k + 1; }                    // 식 1435
    var band = v >> shift, idx = table[band];
    return { shift: shift, band: band, table: table, bandIdx: idx, off: offs[idx], out: clip3(0, (1 << bd) - 1, v + offs[idx]) };
  }

  /* ---------- 5. ALF 분류 (8.8.5.3) ---------- */

  // patch[ j + 3 ][ i + 3 ] = 샘플( x4 + i, y4 + j ), i·j = −3..6. pos: 'normal'|'vb8'(y4 = CtbSizeY − 8)|'vb4'(y4 = CtbSizeY − 4).
  // 그림 아래 경계·타일·슬라이스·서브픽처 경계가 없다고 보고, CTB 안 가상 경계(vbOffset 4)의 채움만 따진다(8.8.5.5·8.8.5.6).
  function alfClassify(patch, pos, bd) {
    var r = { pos: pos }, i, j;
    if (pos === 'vb8') { r.minY = -2; r.maxY = 3; r.ac = 3; r.rowLo = -3; r.rowHi = 3; }
    else if (pos === 'vb4') { r.minY = 0; r.maxY = 5; r.ac = 3; r.rowLo = 0; r.rowHi = 6; }
    else { r.minY = -2; r.maxY = 5; r.ac = 2; r.rowLo = -3; r.rowHi = 6; }
    function s(ii, jj) { return patch[clip3(r.rowLo, r.rowHi, jj) + 3][ii + 3]; }
    r.sumH = 0; r.sumV = 0; r.sumD0 = 0; r.sumD1 = 0; r.used = [];
    for (j = r.minY; j <= r.maxY; j++) {
      for (i = -2; i <= 5; i++) {
        if ((i & 1) !== (j & 1)) { continue; }
        var c2 = 2 * s(i, j);
        r.sumH += abs(c2 - s(i - 1, j) - s(i + 1, j));                            // 식 1455
        r.sumV += abs(c2 - s(i, j - 1) - s(i, j + 1));                            // 식 1456
        r.sumD0 += abs(c2 - s(i - 1, j - 1) - s(i + 1, j + 1));                   // 식 1457
        r.sumD1 += abs(c2 - s(i + 1, j - 1) - s(i - 1, j + 1));                   // 식 1458
        r.used.push([i, j]);
      }
    }
    r.sumOfHV = r.sumH + r.sumV;
    if (r.sumV > r.sumH) { r.hv1 = r.sumV; r.hv0 = r.sumH; r.dirHV = 1; } else { r.hv1 = r.sumH; r.hv0 = r.sumV; r.dirHV = 3; }
    if (r.sumD0 > r.sumD1) { r.d1 = r.sumD0; r.d0 = r.sumD1; r.dirD = 0; } else { r.d1 = r.sumD1; r.d0 = r.sumD0; r.dirD = 2; }
    r.diag = r.d1 * r.hv0 > r.hv1 * r.d0;
    r.hvd1 = r.diag ? r.d1 : r.hv1; r.hvd0 = r.diag ? r.d0 : r.hv0;
    r.dir1 = r.diag ? r.dirD : r.dirHV; r.dir2 = r.diag ? r.dirHV : r.dirD;
    r.dirS = (r.hvd1 * 2 > 9 * r.hvd0) ? 2 : ((r.hvd1 > 2 * r.hvd0) ? 1 : 0);    // 식 1480
    r.actIn = shr(r.sumOfHV * r.ac, bd - 1);
    r.avgVar = T.VARTAB[clip3(0, 15, r.actIn)];                                   // 식 1482
    r.transposeIdx = T.TRANSPOSE_TABLE[r.dir1 * 2 + (r.dir2 >> 1)];
    r.filtIdx = r.avgVar + (r.dirS !== 0 ? (((r.dir1 & 1) << 1) + r.dirS) * 5 : 0);   // 식 1483
    return r;
  }
  // 7×7 마름모의 자리 — 식 1450에서 계수 번호 k가 곱해지는 두 자리(가로 dx·세로 dy, 아래가 +). 가운데는 curr.
  var ALF_POS = [[[0, 3], [0, -3]], [[1, 2], [-1, -2]], [[0, 2], [0, -2]], [[-1, 2], [1, -2]], [[2, 1], [-2, -1]], [[1, 1], [-1, -1]],
    [[0, 1], [0, -1]], [[-1, 1], [1, -1]], [[-2, 1], [2, -1]], [[3, 0], [-3, 0]], [[2, 0], [-2, 0]], [[1, 0], [-1, 0]]];
  // 5×5 크로마 마름모 — 식 1491.
  var ALF_POS_C = [[[0, 2], [0, -2]], [[1, 1], [-1, -1]], [[0, 1], [0, -1]], [[-1, 1], [1, -1]], [[2, 0], [-2, 0]], [[1, 0], [-1, 0]]];
  // CC-ALF 계수 자리 — 식 1516(yP1 = 1, yP2 = 2일 때).
  var CC_POS = [[0, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 2]];

  function alfFixed(set, filtIdx) { var n = T.ALF_MAP[set][filtIdx]; return { filt: n, f: T.ALF_FIX[n] }; }

  /* ---------- 6. ALF 가상 경계 (Table 45·46·47, 8.8.5.3) ---------- */

  function vbLuma(ctb, y, apply) {
    var t = T.T45, row;
    if (apply && (y === ctb - 5 || y === ctb - 4)) { row = 0; }
    else if (apply && (y === ctb - 6 || y === ctb - 3)) { row = 1; }
    else if (apply && (y === ctb - 7 || y === ctb - 2)) { row = 2; }
    else { row = 3; }
    return { row: row, shift: t[row][1], y1: t[row][2], y2: t[row][3], y3: t[row][4] };
  }
  function vbChroma(ctbC, y, apply) {
    var t = T.T46, row;
    if (apply && (y === ctbC - 2 || y === ctbC - 3)) { row = 0; }
    else if (apply && (y === ctbC - 1 || y === ctbC - 4)) { row = 1; }
    else { row = 2; }
    return { row: row, shift: t[row][1], y1: t[row][2], y2: t[row][3] };
  }
  function vbCc(ctb, ys, apply) {     // ys = y * SubHeightC
    var t = T.T47, row;
    if (apply && (ys === ctb - 5 || ys === ctb - 4)) { row = 0; }
    else if (apply && (ys === ctb - 6 || ys === ctb - 3)) { row = 1; }
    else { row = 2; }
    return { row: row, yP1: t[row][1], yP2: t[row][2] };
  }
  // 4×4 분류 블록 줄 y4의 minY·maxY·ac (8.8.5.3) — apply는 applyAlfLineBufBoundary와 같은 조건(그림 아래 경계에 걸려 남은 높이가 CtbSizeY − 4 이하면 0)이다.
  function vbClass(ctb, y4, apply) {
    if (!apply) { return { minY: -2, maxY: 5, ac: 2 }; }   // 그림 아래 경계에 걸려 남은 높이 ≤ CtbSizeY − 4
    if (y4 === ctb - 8) { return { minY: -2, maxY: 3, ac: 3 }; }
    if (y4 === ctb - 4) { return { minY: 0, maxY: 5, ac: 3 }; }
    return { minY: -2, maxY: 5, ac: 2 };
  }

  /* ---------- 7. CC-ALF (7.4.3.18, 8.8.5.7 식 1516~1519) ---------- */

  function ccCoeff(code) { var a = abs(code); return a === 0 ? 0 : sign(code) * Math.pow(2, a - 1); }
  // lum: [가운데, 자리 0..6의 루마 샘플], curr: ALF 뒤 크로마 샘플.
  function ccalf(codes, lum, curr, bd, skipAdd) {
    var f = codes.map(ccCoeff), sum = 0, terms = [];
    for (var j = 0; j < 7; j++) { terms.push(f[j] * (lum[j + 1] - lum[0])); sum += terms[j]; }
    var scaled = clip3(-(1 << (bd - 1)), (1 << (bd - 1)) - 1, shr(sum + 64, 7));   // 식 1517
    var s = skipAdd ? curr : curr + scaled;                                     // 식 1518
    return { f: f, terms: terms, sum: sum, scaled: scaled, out: clip3(0, (1 << bd) - 1, s) };
  }

  var calc = {
    clip3: clip3, shr: shr, tdiv: tdiv, lmcsModel: lmcsModel, lmcsFwd: lmcsFwd, lmcsInv: lmcsInv, lmcsIdxInv: lmcsIdxInv, lmcsChroma: lmcsChroma,
    bS: bS, edgeIdcOf: edgeIdcOf, maxLenLuma: maxLenLuma, maxLenChroma: maxLenChroma, betaTc: betaTc, dbfLumaDecide: dbfLumaDecide, dbfShort: dbfShort,
    dbfLong: dbfLong, dbfChroma: dbfChroma, dbfChromaFilter: dbfChromaFilter, saoOffsets: saoOffsets, saoEdge: saoEdge, saoBand: saoBand,
    alfClassify: alfClassify, alfFixed: alfFixed, vbLuma: vbLuma, vbChroma: vbChroma, vbCc: vbCc, vbClass: vbClass, ccCoeff: ccCoeff, ccalf: ccalf,
    ALF_POS: ALF_POS, ALF_POS_C: ALF_POS_C, CC_POS: CC_POS, T: T
  };

  /* ---------- 근거 칩 ---------- */

  var LMS = 'Luma mapping with chroma scaling data semantics', REC1 = 'General', REC2 = 'Picture reconstruction with mapping process for luma samples';
  var REC3 = 'Picture reconstruction with luma dependent chroma residual scaling process for chroma samples', INV2 = 'Inverse mapping process for a luma sample';
  var INV3 = 'Identification of piecewise function index process for a luma sample', BSD = 'Derivation process of boundary filtering strength';
  var TBB = 'Derivation process of transform block boundary', DLE = 'Decision process for luma block edges', DLS = 'Decision process for a luma sample';
  var FSH = 'Filtering process for a luma sample using short filters', FLO = 'Filtering process for a luma sample using long filters';
  var DCE = 'Decision process for chroma block edges', DCS = 'Decision process for a chroma sample', FCS = 'Filtering process for a chroma sample';
  var SAOS = 'Sample adaptive offset semantics', CTBM = 'CTB modification process', ALFT = 'Derivation process for ALF transpose and filter index for luma samples';
  var ALFL = 'Coding tree block filtering process for luma samples', ALFC = 'Coding tree block filtering process for chroma samples', CCF = 'Cross-component filtering process';
  var ALFS = 'Adaptive loop filter data semantics', BPD = 'ALF boundary position derivation process', PAD = 'ALF sample padding process', BIN = 'General';
  var R = {
    lmcs: [['7.4.3.19', LMS, 12737, 'OrgCW'], ['7.4.3.19', LMS, 12749, 'lmcsCW'], ['7.4.3.19', LMS, 12761, 'InputPivot'], ['7.4.3.19', LMS, 12768, 'ScaleCoeff'],
      ['7.4.3.19', LMS, 12772, 'InvScaleCoeff'], ['7.4.3.19', LMS, 12792, 'ChromaScaleCoeff'], ['7.4.3.19', LMS, 12757, 'lmcsCW'], ['7.4.3.19', LMS, 12775, 'LmcsPivot']],
    lmcsMap: [['8.7.5.2', REC2, 28310, 'idxY'], ['8.7.5.2', REC2, 28312, 'ScaleCoeff'], ['8.8.2.3', INV3, 28483, 'LmcsPivot'], ['8.8.2.2', INV2, 28465, 'InvScaleCoeff'],
      ['8.8.2.2', INV2, 28470, 'Clip1'], ['8.7.5.3', REC3, 28396, 'ChromaScaleCoeff'], ['8.7.5.3', REC3, 28405, 'varScale']],
    bs: [['8.8.3.5', BSD, 28964, 'edgeIdc'], ['8.8.3.5', BSD, 28966, 'VirtualBoundaryPosX'], ['8.8.3.5', BSD, 28986, 'intra_bdpcm_luma_flag'], ['8.8.3.5', BSD, 28990, 'MODE_INTRA'],
      ['8.8.3.5', BSD, 28992, 'ciip_flag'], ['8.8.3.5', BSD, 28996, 'tu_y_coded_flag'], ['8.8.3.5', BSD, 29002, 'edgeIdc'], ['8.8.3.5', BSD, 29006, 'IBC'],
      ['8.8.3.5', BSD, 29008, 'reference pictures'], ['8.8.3.5', BSD, 29016, 'motion vector'], ['8.8.3.5', BSD, 29018, 'Two motion vectors'], ['8.8.3.5', BSD, 29020, 'same reference picture']],
    len: [['8.8.3.3', TBB, 28674, 'maxFilterLengthQs'], ['8.8.3.3', TBB, 28676, 'maxFilterLengthQs'], ['8.8.3.3', TBB, 28690, 'maxFilterLengthPs'], ['8.8.3.3', TBB, 28738, 'maxFilterLengthPs']],
    dbfL: [['8.8.3.6.2', DLE, 29159, 'qP'], ['8.8.3.6.2', DLE, 29163, 'sh_luma_beta_offset_div2'], ['8.8.3.6.2', DLE, 29169, 'β'], ['8.8.3.6.2', DLE, 29173, 'sh_luma_tc_offset_div2'],
      ['8.8.3.6.2', DLE, 29181, 'BitDepth'], ['8.8.3.6.2', DLE, 29219, 'CtbSizeY'], ['8.8.3.6.2', DLE, 29291, 'dL'], ['8.8.3.6.2', DLE, 29339, 'dE'], ['8.8.3.6.2', DLE, 29381, 'dE'],
      ['8.8.3.6.2', DLE, 29383, 'dEp'], ['8.8.3.6.6', DLS, 29749, 'sThr1'], ['8.8.3.6.6', DLS, 29767, 'spq']],
    dbfF: [['8.8.3.6.7', FSH, 29795, 'Clip3'], ['8.8.3.6.7', FSH, 29811, '∆'], ['8.8.3.6.7', FSH, 29813, 'Abs'], ['8.8.3.6.7', FSH, 29839, 'pred_mode_plt_flag'],
      ['8.8.3.6.8', FLO, 29861, 'refMiddle'], ['8.8.3.6.8', FLO, 29897, 'refP'], ['8.8.3.6.8', FLO, 29943, 'refMiddle']],
    dbfC: [['8.8.3.6.4', DCE, 29577, 'QpC'], ['8.8.3.6.4', DCE, 29582, 'Clip3'], ['8.8.3.6.4', DCE, 29607, 'maxFilterLengthP'], ['8.8.3.6.4', DCE, 29613, 'n1'],
      ['8.8.3.6.4', DCE, 29655, 'dSam0'], ['8.8.3.6.9', DCS, 29969, 'β'], ['8.8.3.6.10', FCS, 29993, 'Clip3'], ['8.8.3.6.10', FCS, 30005, 'maxFilterLengthP'], ['8.8.3.6.10', FCS, 30017, '∆']],
    sao: [['7.4.12.3', SAOS, 13922, 'SaoOffsetVal'], ['7.4.12.3', SAOS, 13912, 'sao_offset_sign_flag'], ['8.8.4.2', CTBM, 30115, 'edgeIdx'], ['8.8.4.2', CTBM, 30120, 'edgeIdx'],
      ['8.8.4.2', CTBM, 30125, 'SaoOffsetVal'], ['8.8.4.2', CTBM, 30129, 'bandShift'], ['8.8.4.2', CTBM, 30136, 'bandTable'], ['8.8.4.2', CTBM, 30138, 'bandIdx'],
      ['8.8.4.2', CTBM, 30150, 'hPos'], ['9.3.3.1', BIN, 37937, 'cMax']],
    alf: [['8.8.5.3', ALFT, 30365, 'minY'], ['8.8.5.3', ALFT, 30393, 'filtH'], ['8.8.5.3', ALFT, 30413, 'sumH'], ['8.8.5.3', ALFT, 30465, 'hvd1'], ['8.8.5.3', ALFT, 30475, 'dirS'],
      ['8.8.5.3', ALFT, 30481, 'avgVar'], ['8.8.5.3', ALFT, 30488, 'transposeIdx'], ['8.8.5.3', ALFT, 30494, 'filtIdx'], ['8.8.5.2', ALFL, 30205, 'AlfFixFiltCoeff'],
      ['8.8.5.2', ALFL, 30222, 'idx'], ['8.8.5.2', ALFL, 30260, 'sum'], ['8.8.5.5', BPD, 30656, 'clipBottomPos'], ['8.8.5.6', PAD, 30758, 'botBryPos']],
    vb: [['8.8.5.2', ALFL, 30248, 'applyAlfLineBufBoundary'], ['8.8.5.2', ALFL, 30252, 'alfShiftY'], ['8.8.5.2', ALFL, 30285, 'alfShiftY'], ['8.8.5.4', ALFC, 30530, 'applyAlfLineBufBoundary'],
      ['8.8.5.4', ALFC, 30534, 'alfShiftC'], ['8.8.5.7', CCF, 30818, 'applyAlfLineBufBoundary'], ['8.8.5.7', CCF, 30822, 'Table 47'], ['8.8.5.7', CCF, 30844, 'SubHeightC'],
      ['8.8.5.3', ALFT, 30365, 'minY'], ['8.8.5.3', ALFT, 30371, 'minY']],
    cc: [['7.4.3.18', ALFS, 12697, 'CcAlfApsCoeff'], ['8.8.5.7', CCF, 30834, 'sum'], ['8.8.5.7', CCF, 30842, 'scaledSum'], ['8.8.5.7', CCF, 30845, 'curr'], ['8.8.5.7', CCF, 30849, 'ccAlfPicture']],
    chain: [['8.8.1', REC1, 28417, 'sps_lmcs_enabled_flag'], ['8.8.1', REC1, 28425, 'deblocking'], ['8.8.1', REC1, 28429, 'sps_sao_enabled_flag'], ['8.8.1', REC1, 28435, 'sps_alf_enabled_flag'],
      ['8.8.4.1', 'General', 30035, 'deblocking'], ['8.8.5.1', 'General', 30161, 'ccAlfPicture'], ['8.8.5.1', 'General', 30175, 'ccAlfPicture'], ['8.8.5.1', 'General', 30179, 'recPicture']]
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
  // 모자라면 마지막 값을 되풀이해 n개로 채운다.
  function fillTo(a, n, dflt) { var o = a.slice(0, n); while (o.length < n) { o.push(o.length ? o[o.length - 1] : dflt); } return o; }
  function pm(v) { return v < 0 ? '− ' + (-v) : '+ ' + v; }
  function sg(v) { return v < 0 ? '−' + (-v) : String(v); }
  function withDefaults(eng) { eng.presets.forEach(function (ps) { var d = eng.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; }); }
  function legend(items) {
    return '<p class="bt-legend">' + items.map(function (it) { return '<span class="bt-lg">' + (it[0] ? '<span class="bt-key ' + it[0] + '"></span>' : '') + it[1] + '</span>'; }).join('') + '</p>';
  }

  /* ---------- 그림 1. LMCS 곡선 ---------- */

  var lmcsEngine = {
    side: true,
    defaults: function () { return { bd: 10, minBin: 1, deltaMax: 1, cw: '0, 8, 12, 16, 8, 4, 0, -4, -8, -12, -8, -4, 0, 4, 0, 0', crs: 0, pred: 300, rec: 400, avg: 512, res: -40 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.bd = pick1(p.bd, [8, 10, 12]);
      q.minBin = int(p.minBin, 0, 15); q.deltaMax = int(p.deltaMax, 0, 15);
      q.dcw = fillTo(parseList(p.cw, 16, -((1 << q.bd) / 16), 7 * (1 << q.bd) / 16), 16, 0);
      q.cw = q.dcw.join(', ');
      q.crs = int(p.crs, -7, 7);
      var mx = (1 << q.bd) - 1;
      q.pred = int(p.pred, 0, mx); q.rec = int(p.rec, 0, mx); q.avg = int(p.avg, 0, mx); q.res = int(p.res, -(1 << q.bd), (1 << q.bd) - 1);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([8, 10, 12]), group: 'LMCS APS — `lmcs_data( )`' },
        { key: 'minBin', label: '`lmcs_min_bin_idx`', value: p.minBin, options: opts(range(0, 15)) },
        { key: 'deltaMax', label: '`lmcs_delta_max_bin_idx`', value: p.deltaMax, options: opts(range(0, 15)), note: 'LmcsMaxBinIdx = 15 − 값' },
        { key: 'cw', label: 'lmcsDeltaCW[ 0..15 ] (구간마다, 쉼표)', type: 'text', value: p.cw, note: '( 1 − 2 × `lmcs_delta_sign_cw_flag` ) × `lmcs_delta_abs_cw` — min..max 밖 칸은 쓰지 않음' },
        { key: 'crs', label: 'lmcsDeltaCrs', type: 'number', value: p.crs, min: -7, max: 7, note: '`lmcs_delta_abs_crs`(u(3))와 부호' },
        { key: 'pred', label: '순방향에 넣을 인터 예측 샘플', type: 'number', value: p.pred, min: 0, max: (1 << p.bd) - 1, group: '샘플 하나' },
        { key: 'rec', label: '역매핑에 넣을 복원 샘플', type: 'number', value: p.rec, min: 0, max: (1 << p.bd) - 1 },
        { key: 'avg', label: 'invAvgLuma (이웃 루마 평균)', type: 'number', value: p.avg, min: 0, max: (1 << p.bd) - 1 },
        { key: 'res', label: '크로마 잔차 샘플', type: 'number', value: p.res, min: -(1 << p.bd), max: (1 << p.bd) - 1 }
      ];
    },
    render: function (p, kit, ctx) {
      var m = lmcsModel(p), h = '', f = lmcsFwd(m, p.pred), iv = lmcsInv(m, p.rec), ch = lmcsChroma(m, p.avg, p.res);
      h += '<h4>① 모델 (식 93~100)</h4>' + F().kvTable([
        ['OrgCW (식 93)', '( 1 << ' + p.bd + ' ) / 16 = ' + m.orgCW],
        ['쓰는 구간', '`lmcs_min_bin_idx` ' + m.minBin + ' .. LmcsMaxBinIdx ' + m.maxBin + ' (밖은 lmcsCW = 0)'],
        ['Σ lmcsCW (식 96)', m.sum + ' ≤ ' + ((1 << p.bd) - 1) + (m.sum <= (1 << p.bd) - 1 ? ' — 만족' : ' — 어김')],
        ['ScaleCoeff (식 98)', '( lmcsCW × 2048 + ( 1 << ( Log2( OrgCW ) − 1 ) ) ) >> Log2( OrgCW ), Log2( OrgCW ) = ' + m.l2],
        ['InvScaleCoeff · ChromaScaleCoeff', 'OrgCW × 2048 / lmcsCW · OrgCW × 2048 / ( lmcsCW + ' + p.crs + ' ) (lmcsCW = 0이면 0 · 2048)']
      ], kit);
      if (m.bad.length) { h += note(kit, '적합성 조건을 어기는 설정: ' + m.bad.join(' · ')); }
      h += this.curve(m, p, f, iv, kit, ctx);
      h += F().gridTable(['i', 'lmcsCW', 'InputPivot', 'LmcsPivot[ i ]', 'ScaleCoeff', 'InvScaleCoeff', 'ChromaScaleCoeff'], range(0, 15).map(function (i) {
        return { cells: [i, m.cw[i], m.inPivot[i], m.pivot[i], m.scale[i], m.inv[i], m.cscale[i]], on: i === f.idx || i === iv.idx };
      }), kit, '구간 16개 — 굵은 줄은 지금 샘플이 든 구간(LmcsPivot[ 16 ] = ' + m.pivot[16] + ')', true);
      h += '<h4>② 순방향 매핑 (8.7.5.2 식 1214)</h4>' + F().kvTable([
        ['idxY', p.pred + ' >> ' + m.l2 + ' = ' + f.idx],
        ['predMapSamples', 'LmcsPivot[ ' + f.idx + ' ] + ( ( ScaleCoeff[ ' + f.idx + ' ] × ( ' + p.pred + ' − ' + m.inPivot[f.idx] + ' ) + 1024 ) >> 11 ) = ' + m.pivot[f.idx] + ' + ( ( ' + m.scale[f.idx] + ' × ' + (p.pred - m.inPivot[f.idx]) + ' + 1024 ) >> 11 ) = ' + f.out]
      ], kit);
      h += '<h4>③ 역매핑 (8.8.2.3 식 1225 → 8.8.2.2 식 1223·1224)</h4>' + F().kvTable([
        ['idxYInv', '`lmcs_min_bin_idx`부터 ' + p.rec + ' < LmcsPivot[ idxYInv + 1 ]인 첫 구간, 많아야 15 → ' + iv.idx],
        ['invSample', 'InputPivot[ ' + iv.idx + ' ] + ( ( InvScaleCoeff[ ' + iv.idx + ' ] × ( ' + p.rec + ' − ' + m.pivot[iv.idx] + ' ) + 1024 ) >> 11 ) = ' + iv.raw],
        ['invLumaSample', 'Clip1( ' + iv.raw + ' ) = ' + iv.out]
      ], kit);
      h += '<h4>④ 크로마 잔차 스케일링 (8.7.5.3 식 1219~1221)</h4>' + F().kvTable([
        ['idxYInv (invAvgLuma ' + p.avg + ')', String(ch.idx)],
        ['varScale = ChromaScaleCoeff[ ' + ch.idx + ' ]', String(ch.varScale)],
        ['스케일된 잔차', 'Sign( ' + ch.res + ' ) × ( ( ' + abs(ch.res) + ' × ' + ch.varScale + ' + 1024 ) >> 11 ) = ' + ch.scaled + ' → recSamples = Clip1( predSamples + ' + ch.scaled + ' )']
      ], kit);
      h += note(kit, '크로마 스케일링을 건너뛰는 조건(8.7.5.3): `ph_chroma_residual_scale_flag` = 0, `sh_lmcs_used_flag` = 0, nCurrSw × nCurrSh ≤ 4, 크로마가 MODE_PLT, 또는 Cb·Cr 계수가 모두 없고 `cu_act_enabled_flag` = 0. invAvgLuma는 루마 자리 ( xCurrY / sizeY × sizeY, yCurrY / sizeY × sizeY )(sizeY = Min( CtbSizeY, 64 ))를 품은 CU의 왼쪽 열·위 행 복원 루마(가용한 쪽, 각 sizeY개) 평균이고, 둘 다 없으면 1 << ( BitDepth − 1 )이다.');
      return h + chips(kit, R.lmcs.concat(R.lmcsMap));
    },
    curve: function (m, p, f, iv, kit, ctx) {
      var N = 1 << p.bd, px = F().fitWidth(ctx, 440), it = [{ t: 'rect', x: 0, y: 0, w: N, h: N, cls: 'tf-plot' }], k;
      for (k = 1; k < 4; k++) { it.push({ t: 'line', x1: k * N / 4, y1: 0, x2: k * N / 4, y2: N, cls: 'tf-grid' }); it.push({ t: 'line', x1: 0, y1: k * N / 4, x2: N, y2: k * N / 4, cls: 'tf-grid' }); }
      it.push({ t: 'line', x1: 0, y1: N, x2: N, y2: 0, cls: 'qf-diag' });
      var step = N / 128, prevF = null, prevI = null;
      for (var v = 0; v <= N - 1 + step; v += step) {
        var x = Math.min(v, N - 1), yf = lmcsFwd(m, x).out, yi = lmcsInv(m, x).out;
        if (prevF) { it.push({ t: 'line', x1: prevF[0], y1: N - prevF[1], x2: x, y2: N - yf, cls: 'tf-curve' }); it.push({ t: 'line', x1: prevI[0], y1: N - prevI[1], x2: x, y2: N - yi, cls: 'qf-curve2' }); }
        prevF = [x, yf]; prevI = [x, yi];
        if (x === N - 1) { break; }
      }
      for (k = m.minBin; k <= m.maxBin + 1 && k <= 16; k++) { it.push({ t: 'dot', x: Math.min(k * m.orgCW, N), y: N - m.pivot[k], r: 3.5, cls: 'qf-pivot' }); }
      it.push({ t: 'dot', x: p.pred, y: N - f.out, r: 6, cls: 'qf-cur' });
      it.push({ t: 'dot', x: p.rec, y: N - iv.out, r: 6, cls: 'lf-cur2' });
      var u = N / px;
      it.push({ t: 'text', x: N - 4 * u, y: N - 10 * u, text: '입력 ' + (N - 1), anchor: 'end', cls: 'xf-lab xf-lab-dim' });
      it.push({ t: 'text', x: 4 * u, y: 12 * u, text: '출력 ' + (N - 1), anchor: 'start', cls: 'xf-lab xf-lab-dim' });
      var svg = F().svg({ xMin: -2 * u, yMin: -2 * u, xMax: N + 2 * u, yMax: N + 2 * u, px: px, label: 'LMCS 순방향(실선)·역방향(점선) 매핑 곡선', items: it, mk: ctx.uid + 'lc' });
      return '<div class="xf-fig">' + svg + legend([['qf-k-path0', '순방향(식 1214)'], ['qf-k-c2', '역방향(식 1223)'], ['qf-k-pivot', '( i × OrgCW, LmcsPivot[ i ] )'], ['qf-k-cur', '예측 샘플 → 매핑'], ['lf-k-cur2', '복원 샘플 → 역매핑']]) + '</div>';
    },
    presets: [
      { label: '델타 0 (구간 1..14)', params: { minBin: 1, deltaMax: 1, cw: '0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0', crs: 0 } },
      { label: '예 — 가운데 늘림', params: { minBin: 1, deltaMax: 1, cw: '0, 8, 12, 16, 8, 4, 0, -4, -8, -12, -8, -4, 0, 4, 0, 0', crs: 0 } },
      { label: '예 — 어두운 쪽 늘림', params: { minBin: 2, deltaMax: 2, cw: '0, 0, 24, 20, 16, 8, 0, -8, -12, -16, -16, -16, -16, -16, 0, 0', crs: 2 } },
      { label: '8비트', params: { bd: 8, minBin: 0, deltaMax: 0, cw: '0, 2, 4, 2, 0, -2, -2, -2, -2, -1, 0, 0, 0, 0, 0, 0', pred: 100, rec: 120, avg: 128, res: 20 } }
    ]
  };
  withDefaults(lmcsEngine);

  /* ---------- 그림 2. bS 판정기 ---------- */

  var MODES = [{ value: 'INTER', label: 'MODE_INTER' }, { value: 'INTRA', label: 'MODE_INTRA' }, { value: 'IBC', label: 'MODE_IBC' }, { value: 'PLT', label: 'MODE_PLT' }];
  var PICS = opts(['A', 'B', 'C']);
  function vec(s) { var a = fillTo(parseList(s, 2, -32768, 32767), 2, 0); return a; }
  var bsEngine = {
    side: true,
    defaults: function () {
      return { comp: 'Y', edge: 'cb', blocked: 0, vb: 0, bdpcm: 0, modeP: 'INTER', modeQ: 'INTER', ciipP: 0, ciipQ: 0, cbfP: 0, cbfQ: 0,
        nP: 1, rP0: 'A', rP1: 'B', mvP0: '16, 0', mvP1: '0, 0', nQ: 1, rQ0: 'A', rQ1: 'B', mvQ0: '24, 4', mvQ1: '0, 0', bvP: '-64, 0', bvQ: '-64, -8' };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.comp = pickS(p.comp, ['Y', 'Cb', 'Cr']); q.edge = pickS(p.edge, ['cb', 'tb', 'sb', 'sbtb']);
      ['blocked', 'vb', 'bdpcm', 'ciipP', 'ciipQ', 'cbfP', 'cbfQ'].forEach(function (k) { q[k] = yn(p[k]); });
      q.modeP = pickS(p.modeP, ['INTER', 'INTRA', 'IBC', 'PLT']); q.modeQ = pickS(p.modeQ, ['INTER', 'INTRA', 'IBC', 'PLT']);
      q.nP = pick1(p.nP, [1, 2]); q.nQ = pick1(p.nQ, [1, 2]);
      ['rP0', 'rP1', 'rQ0', 'rQ1'].forEach(function (k) { q[k] = pickS(p[k], ['A', 'B', 'C']); });
      ['mvP0', 'mvP1', 'mvQ0', 'mvQ1', 'bvP', 'bvQ'].forEach(function (k) { q[k] = vec(p[k]).join(', '); });
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'comp', label: '성분', value: p.comp, options: [{ value: 'Y', label: '루마 (cIdx 0)' }, { value: 'Cb', label: 'Cb (cIdx 1)' }, { value: 'Cr', label: 'Cr (cIdx 2)' }], group: '모서리' },
        { key: 'edge', label: '모서리 종류', value: p.edge, options: [{ value: 'cb', label: '부호화 블록 모서리' }, { value: 'tb', label: 'CU 안 변환 블록 모서리' }, { value: 'sb', label: 'CU 안 서브블록 모서리 (변환 경계 아님)' }, { value: 'sbtb', label: 'CU 안 서브블록이자 변환 모서리' }] }
      ];
      if (p.edge === 'cb') { c.push({ key: 'blocked', label: '차단 경계 (filterEdgeFlag = 0)', value: p.blocked, options: YN }); }
      c.push({ key: 'vb', label: '가상 경계 위', value: p.vb, options: YN });
      c.push({ key: 'bdpcm', label: '양쪽 모두 BDPCM', value: p.bdpcm, options: YN });
      c.push({ key: 'modeP', label: 'P쪽 CuPredMode', value: p.modeP, options: MODES, group: '양쪽 블록' });
      c.push({ key: 'modeQ', label: 'Q쪽 CuPredMode', value: p.modeQ, options: MODES });
      if (p.modeP === 'INTER') { c.push({ key: 'ciipP', label: 'P `ciip_flag`', value: p.ciipP, options: YN }); }
      if (p.modeQ === 'INTER') { c.push({ key: 'ciipQ', label: 'Q `ciip_flag`', value: p.ciipQ, options: YN }); }
      var cn = p.comp === 'Y' ? '`tu_y_coded_flag`' : (p.comp === 'Cb' ? 'cb 계수 또는 JCCR' : 'cr 계수 또는 JCCR');
      c.push({ key: 'cbfP', label: 'P ' + cn, value: p.cbfP, options: YN });
      c.push({ key: 'cbfQ', label: 'Q ' + cn, value: p.cbfQ, options: YN });
      if (p.modeP === 'INTER' && p.modeQ === 'INTER') {
        c.push({ key: 'nP', label: 'P 움직임 벡터 수', value: p.nP, options: opts([1, 2]), group: '움직임 (1/16 루마 샘플 단위, "x, y")' });
        c.push({ key: 'rP0', label: 'P 첫 벡터의 참조 그림', value: p.rP0, options: PICS });
        c.push({ key: 'mvP0', label: 'P 첫 벡터', type: 'text', value: p.mvP0 });
        if (p.nP === 2) { c.push({ key: 'rP1', label: 'P 둘째 참조 그림', value: p.rP1, options: PICS }); c.push({ key: 'mvP1', label: 'P 둘째 벡터', type: 'text', value: p.mvP1 }); }
        c.push({ key: 'nQ', label: 'Q 움직임 벡터 수', value: p.nQ, options: opts([1, 2]) });
        c.push({ key: 'rQ0', label: 'Q 첫 벡터의 참조 그림', value: p.rQ0, options: PICS });
        c.push({ key: 'mvQ0', label: 'Q 첫 벡터', type: 'text', value: p.mvQ0 });
        if (p.nQ === 2) { c.push({ key: 'rQ1', label: 'Q 둘째 참조 그림', value: p.rQ1, options: PICS }); c.push({ key: 'mvQ1', label: 'Q 둘째 벡터', type: 'text', value: p.mvQ1 }); }
      }
      if (p.modeP === 'IBC' && p.modeQ === 'IBC') {
        c.push({ key: 'bvP', label: 'P 블록 벡터', type: 'text', value: p.bvP, group: '블록 벡터 (1/16 루마 샘플 단위)' });
        c.push({ key: 'bvQ', label: 'Q 블록 벡터', type: 'text', value: p.bvQ });
      }
      return c;
    },
    run: function (p) {
      var q = copyP(p);
      ['mvP0', 'mvP1', 'mvQ0', 'mvQ1', 'bvP', 'bvQ'].forEach(function (k) { q[k] = vec(p[k]); });
      return bS(q);
    },
    render: function (p, kit) {
      var r = this.run(p);
      var h = '<div class="xf-judge on lf-verdict"><h4>bS = ' + r.bs + '</h4><p class="xf-verdict">' + kit.fmt(r.steps[r.steps.length - 1].text) + '</p></div>';
      h += '<h4>규격 차례대로 본 조건</h4><ol class="xf-conds lf-steps">' + r.steps.map(function (s) {
        return '<li class="' + (s.hit ? 'ng' : '') + '"><span class="xf-mark" aria-hidden="true">' + (s.hit ? '▶' : '–') + '</span><span>' + kit.fmt(s.text) + (s.hit ? ' <b>→ 여기서 정해짐</b>' : '') + '</span></li>';
      }).join('') + '</ol>';
      h += note(kit, 'bS는 루마 모서리 4샘플(크로마 2샘플)마다 한 값이다(식 1259·1260). 참조 그림이 같은지는 RPL 0·1 어느 쪽 색인인지와 상관없이 가리키는 그림으로만 본다(NOTE 1). 크로마 bS가 1·2여도 필터는 8.8.3.6.4가 다시 거른다(두 쪽 길이가 1이면 bS = 2일 때만).');
      return h + chips(kit, R.bs);
    },
    presets: [
      { label: '인트라 쪽 → 2', params: { modeP: 'INTRA', modeQ: 'INTER' } },
      { label: '변환 모서리 + 계수 → 1', params: { edge: 'tb', cbfQ: 1 } },
      { label: 'MV 차 ≥ 8 → 1', params: { edge: 'cb', nP: 1, nQ: 1, mvP0: '16, 0', mvQ0: '24, 4' } },
      { label: '양방향 같은 그림', params: { edge: 'cb', nP: 2, nQ: 2, rP0: 'A', rP1: 'A', rQ0: 'A', rQ1: 'A', mvP0: '0, 0', mvP1: '32, 0', mvQ0: '32, 0', mvQ1: '0, 0' } },
      { label: 'IBC 블록 벡터', params: { modeP: 'IBC', modeQ: 'IBC', bvP: '-64, 0', bvQ: '-64, -8' } },
      { label: '크로마 · CU 안 서브블록', params: { comp: 'Cb', edge: 'sb' } }
    ]
  };
  withDefaults(bsEngine);

  /* ---------- 그림 3. 디블로킹 계산기 ---------- */

  var SIZES = [4, 8, 16, 32];
  var dbfEngine = {
    side: true,
    defaults: function () {
      return { comp: 'Y', bd: 10, qpP: 32, qpQ: 32, qpOffset: 0, betaOff: 0, tcOff: 0, bS: 2, sizeP: 16, sizeQ: 16, horCtb: 0, subC: 2, pltP: 0, pltQ: 0,
        p0: '400, 401, 402, 402, 403, 403, 404, 404', q0: '440, 440, 441, 441, 442, 442, 443, 443', p3: '', q3: '' };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.comp = pickS(p.comp, ['Y', 'C']); q.bd = pick1(p.bd, [8, 10, 12]);
      var off = 6 * (q.bd - 8), mx = (1 << q.bd) - 1;
      if (q.comp === 'Y') { q.qpP = int(p.qpP, -off, 63); q.qpQ = int(p.qpQ, -off, 63); } else { q.qpP = int(p.qpP, 0, 63 + off); q.qpQ = int(p.qpQ, 0, 63 + off); }
      q.qpOffset = int(p.qpOffset, -63, 63); q.betaOff = int(p.betaOff, -12, 12); q.tcOff = int(p.tcOff, -12, 12);
      q.bS = pick1(p.bS, [2, 1]); q.sizeP = pick1(p.sizeP, SIZES); q.sizeQ = pick1(p.sizeQ, SIZES);
      q.horCtb = yn(p.horCtb); q.subC = pick1(p.subC, [2, 1]); q.pltP = yn(p.pltP); q.pltQ = yn(p.pltQ);
      var n = q.comp === 'Y' ? 8 : 4;
      q.P0 = fillTo(parseList(p.p0, n, 0, mx), n, 512); q.Q0 = fillTo(parseList(p.q0, n, 0, mx), n, 512);
      var p3 = parseList(p.p3, n, 0, mx), q3 = parseList(p.q3, n, 0, mx);
      q.P3 = p3.length ? fillTo(p3, n, 512) : q.P0.slice(); q.Q3 = q3.length ? fillTo(q3, n, 512) : q.Q0.slice();
      q.p0 = q.P0.join(', '); q.q0 = q.Q0.join(', ');
      q.p3 = p3.length ? q.P3.join(', ') : ''; q.q3 = q3.length ? q.Q3.join(', ') : '';
      return q;
    },
    controls: function (p) {
      var L = p.comp === 'Y', ln = L ? '줄 3' : '줄 n1';
      var c = [
        { key: 'comp', label: '성분', value: p.comp, options: [{ value: 'Y', label: '루마' }, { value: 'C', label: '크로마 (Cb·Cr)' }], group: '블록과 QP' },
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([8, 10, 12]) },
        { key: 'qpP', label: L ? 'P쪽 QpY' : 'P쪽 Qp′Cb (또는 Qp′Cr·Qp′CbCr)', type: 'number', value: p.qpP },
        { key: 'qpQ', label: L ? 'Q쪽 QpY' : 'Q쪽 Qp′', type: 'number', value: p.qpQ }
      ];
      if (L) { c.push({ key: 'qpOffset', label: 'qpOffset (LADF, 끄면 0)', type: 'number', value: p.qpOffset, min: -63, max: 63 }); }
      c.push({ key: 'betaOff', label: L ? '`sh_luma_beta_offset_div2`' : '`sh_cb_beta_offset_div2`', type: 'number', value: p.betaOff, min: -12, max: 12 });
      c.push({ key: 'tcOff', label: L ? '`sh_luma_tc_offset_div2`' : '`sh_cb_tc_offset_div2`', type: 'number', value: p.tcOff, min: -12, max: 12 });
      c.push({ key: 'bS', label: 'bS', value: p.bS, options: opts([2, 1]) });
      c.push({ key: 'sizeP', label: 'P쪽 변환 블록 ' + (L ? '' : '(크로마 샘플) ') + '크기 — 모서리에 수직', value: p.sizeP, options: SIZES.map(function (v) { return { value: v, label: v === 32 ? '32 이상' : String(v) }; }) });
      c.push({ key: 'sizeQ', label: 'Q쪽 변환 블록 크기', value: p.sizeQ, options: SIZES.map(function (v) { return { value: v, label: v === 32 ? '32 이상' : String(v) }; }) });
      c.push({ key: 'horCtb', label: '수평 모서리가 CTB 위 경계', value: p.horCtb, options: YN });
      if (!L) { c.push({ key: 'subC', label: 'subSampleC (모서리 방향 부표본비)', value: p.subC, options: [{ value: 2, label: '2 (4:2:0)' }, { value: 1, label: '1 (4:4:4 등)' }] }); }
      c.push({ key: 'pltP', label: 'P쪽 `pred_mode_plt_flag`', value: p.pltP, options: YN });
      c.push({ key: 'pltQ', label: 'Q쪽 `pred_mode_plt_flag`', value: p.pltQ, options: YN });
      c.push({ key: 'p0', label: '줄 0 — p0, p1, … (모서리에서 멀어지는 차례)', type: 'text', value: p.p0, group: '샘플 (' + (L ? 'p·q 각 8개' : 'p·q 각 4개') + ')' });
      c.push({ key: 'q0', label: '줄 0 — q0, q1, …', type: 'text', value: p.q0 });
      c.push({ key: 'p3', label: ln + ' — p (비우면 줄 0과 같음)', type: 'text', value: p.p3 });
      c.push({ key: 'q3', label: ln + ' — q (비우면 줄 0과 같음)', type: 'text', value: p.q3 });
      return c;
    },
    render: function (p, kit, ctx) {
      return p.comp === 'Y' ? this.luma(p, kit, ctx) : this.chroma(p, kit, ctx);
    },
    luma: function (p, kit, ctx) {
      var ml = maxLenLuma(p.sizeP, p.sizeQ);
      var r = dbfLumaDecide({ bd: p.bd, qpP: p.qpP, qpQ: p.qpQ, qpOffset: p.qpOffset, betaOff: p.betaOff, tcOff: p.tcOff, bS: p.bS, lenP: ml[0], lenQ: ml[1], horCtb: p.horCtb, P: [p.P0, p.P3], Q: [p.Q0, p.Q3] });
      var h = '<h4>① β · tC (식 1275~1280)</h4>' + F().kvTable([
        ['maxFilterLengthP · Q (8.8.3.3)', ml[0] + ' · ' + ml[1] + ' (변환 블록 ' + (p.sizeP === 32 ? '≥ 32' : p.sizeP) + ' · ' + (p.sizeQ === 32 ? '≥ 32' : p.sizeQ) + ')'],
        ['qP', '( ( ' + p.qpQ + ' + ' + p.qpP + ' + 1 ) >> 1 ) ' + pm(p.qpOffset) + ' = ' + r.qP],
        ['β', 'Q = Clip3( 0, 63, ' + r.qP + ' ' + pm(2 * p.betaOff) + ' ) = ' + r.qB + ' → β′ ' + r.betaP + ' × ' + (1 << (p.bd - 8)) + ' = ' + r.beta],
        ['tC', 'Q = Clip3( 0, 65, ' + r.qP + ' + 2 × ( ' + p.bS + ' − 1 ) ' + pm(2 * p.tcOff) + ' ) = ' + r.qT + ' → tC′ ' + r.tcP + ' → ' + r.tc + (p.bd < 10 ? ' (식 1279)' : ' (식 1280)')]
      ], kit);
      var rows = [['dp0 · dp3 · dq0 · dq3 (식 1281~1284)', r.dp0 + ' · ' + r.dp3 + ' · ' + r.dq0 + ' · ' + r.dq3]];
      if (r.sp0 !== undefined) { rows.push(['sp0 · sq0 · spq0 / sp3 · sq3 · spq3', r.sp0 + ' · ' + r.sq0 + ' · ' + r.spq0 + ' / ' + r.sp3 + ' · ' + r.sq3 + ' · ' + r.spq3]); }
      var Lg = r.long;
      rows.push(['sidePisLargeBlk · sideQisLargeBlk', (Lg ? (ml[0] > 3 && !p.horCtb ? 1 : 0) + ' · ' + (ml[1] > 3 ? 1 : 0) : '0 · 0') + (p.horCtb && ml[0] > 3 ? ' (CTB 위 경계라 P는 0)' : '')]);
      if (Lg) {
        rows.push(['dL (긴 필터 판정, 식 1310)', Lg.dpq0L + ' + ' + Lg.dpq3L + ' = ' + Lg.dL + (Lg.dL < r.beta ? ' < β' : ' ≥ β — 긴 필터 아님')]);
        if (Lg.s0) {
          rows.push(['dSam0 (줄 0, 8.8.3.6.6)', 'dpq ' + Lg.s0.dpq + ' < ' + Lg.s0.t2 + ' · sp + sq ' + (Lg.s0.sp + Lg.s0.sq) + ' < ' + Lg.s0.t1 + ' · spq ' + Lg.s0.spq + ' < ' + shr(5 * r.tc + 1, 1) + ' → ' + Lg.s0.v]);
          rows.push(['dSam3 (줄 3)', 'dpq ' + Lg.s3.dpq + ' < ' + Lg.s3.t2 + ' · sp + sq ' + (Lg.s3.sp + Lg.s3.sq) + ' < ' + Lg.s3.t1 + ' · spq ' + Lg.s3.spq + ' < ' + shr(5 * r.tc + 1, 1) + ' → ' + Lg.s3.v]);
        }
      }
      if (r.path === 'short') {
        rows.push(['d (식 1323)', r.dpq0 + ' + ' + r.dpq3 + ' = ' + r.d + (r.d < r.beta ? ' < β ' + r.beta : ' ≥ β ' + r.beta + ' — 거르지 않음')]);
        if (r.s0) {
          rows.push(['dSam0 · dSam3 (강 필터 판정)', 'dpq ' + r.s0.dpq + ' < ' + r.s0.t2 + ', sp + sq ' + (r.s0.sp + r.s0.sq) + ' < ' + r.s0.t1 + ', spq ' + r.s0.spq + ' < ' + shr(5 * r.tc + 1, 1) + ' → ' + r.s0.v + ' · ' + r.s3.v]);
        }
        if (r.side !== undefined) { rows.push(['dp · dq vs ( β + ( β >> 1 ) ) >> 3', r.dp + ' · ' + r.dq + ' vs ' + r.side + ' → dEp ' + r.dEp + ' · dEq ' + r.dEq]); }
      }
      rows.push(['dE · dEp · dEq', r.dE + ' · ' + r.dEp + ' · ' + r.dEq + ' → 길이 P ' + r.lenP + ' · Q ' + r.lenQ]);
      var h2 = '<h4>② 결정 (8.8.3.6.2)</h4>' + F().kvTable(rows, kit);
      var lines = [p.P0, p.P3].map(function (pp, k) {
        var qq = k ? p.Q3 : p.Q0;
        if (r.dE === 0) { return { p: pp, q: qq, kind: 'none', nDp: 0, nDq: 0 }; }
        if (r.dE === 3) { return dbfLong(pp, qq, r.lenP, r.lenQ, r.tc, p.pltP, p.pltQ); }
        return dbfShort(pp, qq, r.dE, r.dEp, r.dEq, r.tc, p.bd, p.pltP, p.pltQ);
      });
      var name = { none: '거르지 않음 (dE = 0)', strong: '짧은 강 필터 (dE = 2, 식 1376~1381)', weak: '약 필터 (dE = 1, 식 1382~1389)', long: '긴 필터 (dE = 3, 식 ' + (lines[0].case || '') + ' · 1410 · 1411)' }[lines[0].kind];
      var h3 = '<h4>③ 필터 — ' + name + '</h4>';
      if (lines[0].kind === 'weak') { h3 += F().kvTable([['∆ (식 1382)', lines[0].delta0 + (lines[0].skip ? ' — Abs( ∆ ) ≥ tC × 10 = ' + (10 * r.tc) + ', 바꾸지 않음' : ' → Clip3( −tC, tC ) = ' + lines[0].delta)]], kit); }
      if (lines[0].kind === 'long') { h3 += F().kvTable([['refMiddle · refP · refQ', lines[0].refMiddle + ' · ' + lines[0].refP + ' · ' + lines[0].refQ]], kit); }
      h3 += this.table(lines, [p.P0, p.P3], [p.Q0, p.Q3], 8, kit, ['줄 0', '줄 3']);
      h3 += this.plot(p.P0, p.Q0, lines[0], p.bd, kit, ctx);
      if (p.pltP || p.pltQ) { h3 += note(kit, '팔레트(`pred_mode_plt_flag` = 1) 쪽 샘플은 거른 값 대신 입력 값을 둔다(8.8.3.6.7·8.8.3.6.8).'); }
      h3 += note(kit, '이 계산기는 변환 블록 모서리 규칙(8.8.3.3)으로 길이를 정한다. 서브블록 모서리(8.8.3.4)는 길이를 5·3·2·1로 줄이는 규칙이 따로 있다. 거르는 차례는 그림 전체의 수직 모서리를 먼저, 그 결과로 수평 모서리를 거른다.');
      return h + h2 + h3 + chips(kit, R.len.concat(R.dbfL).concat(R.dbfF));
    },
    chroma: function (p, kit, ctx) {
      var ml = maxLenChroma(p.sizeP, p.sizeQ, p.horCtb);
      var r = dbfChroma({ bd: p.bd, qpP: p.qpP, qpQ: p.qpQ, betaOff: p.betaOff, tcOff: p.tcOff, bS: p.bS, lenP: ml[0], lenQ: ml[1], subC: p.subC, P: [p.P0, p.P3], Q: [p.Q0, p.Q3], pltP: p.pltP, pltQ: p.pltQ });
      var off = 6 * (p.bd - 8);
      var h = '<h4>① β · tC (식 1344~1349)</h4>' + F().kvTable([
        ['maxFilterLengthP · Q (8.8.3.3)', ml[0] + ' · ' + ml[1] + (p.horCtb && ml[1] === 3 ? ' (CTB 위 경계라 P = 1)' : '')],
        ['QpC', '( ' + p.qpQ + ' − ' + off + ' + ' + p.qpP + ' − ' + off + ' + 1 ) >> 1 = ' + r.qpC],
        ['β', 'Q = ' + r.qB + ' → β′ ' + r.betaP + ' → ' + r.beta],
        ['tC', 'Q = ' + r.qT + ' → tC′ ' + r.tcP + ' → ' + r.tc]
      ], kit);
      var rows = [];
      if (r.zero) { rows.push(['길이', '둘 다 1이고 bS ≠ 2 → 둘 다 0, 거르지 않음']); }
      if (r.n1 !== undefined) {
        rows.push(['n1 (식 1350)', r.n1 + (r.padP ? ' · P 길이 1이라 p3·p2를 p1로 채워 판정' : '')]);
        rows.push(['dp0 · dp1 · dq0 · dq1', r.dp0 + ' · ' + r.dp1 + ' · ' + r.dq0 + ' · ' + r.dq1]);
        rows.push(['d (식 1359)', r.d + (r.d < r.beta ? ' < β' : ' ≥ β')]);
        rows.push(['dSam0 · dSam1 (8.8.3.6.9)', r.dSam0 + ' · ' + r.dSam1 + (r.demote ? ' → 길이를 1 · 1로' : '')]);
      }
      rows.push(['최종 길이 P · Q', r.lenP + ' · ' + r.lenQ]);
      var h2 = '<h4>② 결정 (8.8.3.6.4)</h4>' + F().kvTable(rows, kit);
      var nm = { none: '거르지 않음', strong: '강 필터 (식 1412~1417)', p1q3: 'P 1 · Q 3 필터 (식 1418~1421)', weak: '약 필터 (식 1422~1424)' }[r.lines[0].kind];
      var h3 = '<h4>③ 필터 — ' + nm + '</h4>' + this.table(r.lines, [p.P0, p.P3], [p.Q0, p.Q3], 4, kit, ['줄 0', '줄 ' + (r.n1 !== undefined ? r.n1 : 'n1')]);
      h3 += this.plot(p.P0, p.Q0, r.lines[0], p.bd, kit, ctx);
      return h + h2 + h3 + chips(kit, R.len.concat(R.dbfC));
    },
    table: function (lines, Ps, Qs, n, kit, names) {
      var head = ['줄'], i, rows = [];
      for (i = n - 1; i >= 0; i--) { head.push('p' + i); }
      for (i = 0; i < n; i++) { head.push('q' + i); }
      lines.forEach(function (ln, k) {
        var a = [names[k] + ' 전'], b = [names[k] + ' 뒤'];
        for (i = n - 1; i >= 0; i--) { a.push(Ps[k][i]); b.push(ln.p[i] !== Ps[k][i] ? '★' + ln.p[i] : ln.p[i]); }
        for (i = 0; i < n; i++) { a.push(Qs[k][i]); b.push(ln.q[i] !== Qs[k][i] ? '★' + ln.q[i] : ln.q[i]); }
        rows.push({ cells: a }); rows.push({ cells: b, on: true });
      });
      return F().gridTable(head, rows, kit, '모서리 양쪽 샘플 — 바뀐 값은 ★', true);
    },
    plot: function (P, Q, ln, bd, kit, ctx) {
      var n = P.length, px = F().fitWidth(ctx, 460), all = P.concat(Q).concat(ln.p).concat(ln.q);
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
      it.push({ t: 'text', x: n - 6 * u, y: H - 10 * u, text: 'P', anchor: 'end', cls: 'xf-lab xf-lab-dim' });
      it.push({ t: 'text', x: n + 6 * u, y: H - 10 * u, text: 'Q', anchor: 'start', cls: 'xf-lab xf-lab-dim' });
      var svg = F().svg({ xMin: 0, yMin: -u * 2, xMax: W, yMax: H + u * 2, px: px, label: '줄 0 샘플 — 거르기 전(회색)과 뒤(파랑)', items: it });
      return '<div class="xf-fig">' + svg + legend([['lf-k-before', '거르기 전'], ['qf-k-path0', '거른 뒤'], ['', '세로선 = 모서리']]) + '</div>';
    },
    presets: [
      { label: '계단 — 강 필터', params: { comp: 'Y', bS: 2, sizeP: 16, sizeQ: 16, qpP: 37, qpQ: 37, p0: '400, 401, 402, 402, 403, 403, 404, 404', q0: '440, 440, 441, 441, 442, 442, 443, 443', p3: '', q3: '' } },
      { label: '약 필터', params: { comp: 'Y', bS: 1, sizeP: 8, sizeQ: 8, qpP: 32, qpQ: 30, p0: '500, 506, 503, 509, 502, 508, 504, 507', q0: '520, 517, 523, 516, 522, 518, 521, 519', p3: '', q3: '' } },
      { label: '긴 필터 (32 · 32)', params: { comp: 'Y', bS: 2, sizeP: 32, sizeQ: 32, qpP: 37, qpQ: 37, p0: '600, 600, 601, 601, 602, 602, 603, 603', q0: '640, 640, 641, 641, 642, 642, 643, 643', p3: '', q3: '' } },
      { label: '질감 — 거르지 않음', params: { comp: 'Y', bS: 2, sizeP: 16, sizeQ: 16, qpP: 27, qpQ: 27, p0: '500, 560, 480, 590, 470, 600, 460, 610', q0: '520, 450, 580, 440, 600, 430, 610, 420', p3: '', q3: '' } },
      { label: '4×4 변환 — 길이 1', params: { comp: 'Y', bS: 2, sizeP: 4, sizeQ: 8, qpP: 37, qpQ: 37, p0: '400, 402, 404, 406, 408, 410, 412, 414', q0: '430, 431, 432, 433, 434, 435, 436, 437', p3: '', q3: '' } },
      { label: '크로마 강 필터', params: { comp: 'C', bS: 2, sizeP: 8, sizeQ: 8, qpP: 45, qpQ: 45, p0: '510, 511, 511, 512', q0: '540, 540, 541, 541', p3: '', q3: '' } },
      { label: '크로마 CTB 위 경계', params: { comp: 'C', bS: 2, sizeP: 8, sizeQ: 16, horCtb: 1, qpP: 45, qpQ: 45, p0: '510, 511, 511, 512', q0: '540, 540, 541, 541', p3: '', q3: '' } }
    ]
  };
  withDefaults(dbfEngine);

  /* ---------- 그림 4. SAO 계산기 ---------- */

  var saoEngine = {
    side: true,
    defaults: function () { return { mode: 'edge', bd: 10, nb: '512, 515, 520; 508, 500, 507; 511, 514, 519', cls: 0, eabs: '3, 2, 2, 3', v: 600, pos: 18, boff: '4, -2, 0, 6' }; },
    normalize: function (p) {
      var q = copyP(p);
      q.mode = pickS(p.mode, ['edge', 'band']); q.bd = pick1(p.bd, [8, 10, 12]);
      var mx = (1 << q.bd) - 1, cmax = (1 << (Math.min(q.bd, 10) - 5)) - 1;
      q.cmax = cmax;
      q.N = fillTo(parseList(p.nb, 9, 0, mx), 9, 512); q.nb = q.N.slice(0, 3).join(', ') + '; ' + q.N.slice(3, 6).join(', ') + '; ' + q.N.slice(6).join(', ');
      q.cls = pick1(p.cls, [0, 1, 2, 3]);
      q.E = fillTo(parseList(p.eabs, 4, 0, cmax), 4, 0); q.eabs = q.E.join(', ');
      q.v = int(p.v, 0, mx); q.pos = int(p.pos, 0, 31);
      q.B = fillTo(parseList(p.boff, 4, -cmax, cmax), 4, 0); q.boff = q.B.join(', ');
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'mode', label: '`sao_type_idx_luma`', value: p.mode, options: [{ value: 'edge', label: '2 — 에지 오프셋' }, { value: 'band', label: '1 — 밴드 오프셋' }] },
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([8, 10, 12]) }
      ];
      if (p.mode === 'edge') {
        c.push({ key: 'nb', label: '3×3 이웃 (위 줄; 가운데 줄; 아래 줄)', type: 'text', value: p.nb });
        c.push({ key: 'cls', label: '`sao_eo_class_luma`', value: p.cls, options: [{ value: 0, label: '0 — 가로(0°)' }, { value: 1, label: '1 — 세로(90°)' }, { value: 2, label: '2 — 135°' }, { value: 3, label: '3 — 45°' }] });
        c.push({ key: 'eabs', label: '`sao_offset_abs`[ 0..3 ]', type: 'text', value: p.eabs, note: '부호는 정해짐: 0·1 +, 2·3 −. 최대 ' + p.cmax });
      } else {
        c.push({ key: 'v', label: '샘플 값', type: 'number', value: p.v, min: 0, max: (1 << p.bd) - 1 });
        c.push({ key: 'pos', label: '`sao_band_position`', type: 'number', value: p.pos, min: 0, max: 31 });
        c.push({ key: 'boff', label: '오프셋 4개 (부호 포함)', type: 'text', value: p.boff, note: '`sao_offset_abs` 최대 ' + p.cmax + ', 부호는 `sao_offset_sign_flag`' });
      }
      return c;
    },
    render: function (p, kit, ctx) {
      var h = '', offs;
      if (p.mode === 'edge') {
        offs = saoOffsets(p.E, [0, 0, 1, 1], p.bd);
        var n = [p.N.slice(0, 3), p.N.slice(3, 6), p.N.slice(6)];
        var r = saoEdge(n, p.cls, offs, p.bd);
        h += this.grid(n, p.cls, ctx);
        var cat = { 1: '1 — 두 이웃보다 작음', 2: '2 — 한 이웃과 같고 다른 이웃보다 작음', 3: '3 — 한 이웃과 같고 다른 이웃보다 큼', 4: '4 — 두 이웃보다 큼' };
        h += F().kvTable([
          ['이웃 두 개 (Table 44)', 'hPos·vPos = ( ' + T.SAO_HPOS[0][p.cls] + ', ' + T.SAO_VPOS[0][p.cls] + ' ) · ( ' + T.SAO_HPOS[1][p.cls] + ', ' + T.SAO_VPOS[1][p.cls] + ' ) → ' + r.a + ' · ' + r.b],
          ['edgeIdx (식 1432)', '2 + Sign( ' + n[1][1] + ' − ' + r.a + ' ) + Sign( ' + n[1][1] + ' − ' + r.b + ' ) = ' + r.raw],
          ['edgeIdx (식 1433)', r.raw <= 2 ? (r.raw === 2 ? '2 → 0' : r.raw + ' → ' + (r.raw + 1)) + ' = ' + r.edgeIdx : r.raw + ' (3·4는 그대로)'],
          ['SaoOffsetVal[ 0..4 ] (식 153)', offs.join(', ') + ' — ' + p.E.join(', ') + ' << ' + (p.bd - Math.min(10, p.bd))],
          ['saoPicture (식 1434)', 'Clip3( 0, ' + ((1 << p.bd) - 1) + ', ' + n[1][1] + ' ' + pm(r.off) + ' ) = ' + r.out]
        ], kit);
        h += note(kit, 'edgeIdx 1..4가 뜻하는 부호 조합(식 1432·1433을 풀어 쓴 것 — 규격에 범주 이름은 없다): ' + [1, 2, 3, 4].map(function (k) { return cat[k]; }).join(' · ') + '. 이웃이 그림 밖·다른 슬라이스(차단 시)·다른 타일(차단 시)·다른 서브픽처(차단 시)에 있거나, 가상 경계 양옆 샘플이면(수직 경계는 클래스 1, 수평 경계는 클래스 0 제외) edgeIdx = 0이다.');
      } else {
        offs = saoOffsets(p.B.map(abs), p.B.map(function (v) { return v < 0 ? 1 : 0; }), p.bd);
        var b = saoBand(p.v, p.pos, offs, p.bd);
        h += this.bands(b, p.pos, ctx);
        h += F().kvTable([
          ['bandShift', 'BitDepth − 5 = ' + b.shift],
          ['bandTable (식 1435)', '( k + ' + p.pos + ' ) & 31 칸에 k + 1 → 밴드 ' + [0, 1, 2, 3].map(function (k) { return ((k + p.pos) & 31) + '=' + (k + 1); }).join(' · ')],
          ['bandIdx', 'bandTable[ ' + p.v + ' >> ' + b.shift + ' = ' + b.band + ' ] = ' + b.bandIdx],
          ['SaoOffsetVal[ 0..4 ]', offs.join(', ')],
          ['saoPicture (식 1436)', 'Clip3( 0, ' + ((1 << p.bd) - 1) + ', ' + p.v + ' ' + pm(b.off) + ' ) = ' + b.out]
        ], kit);
      }
      return h + chips(kit, R.sao);
    },
    grid: function (n, cls, ctx) {
      var px = Math.min(220, F().fitWidth(ctx, 220)), it = [], x, y;
      for (y = 0; y < 3; y++) {
        for (x = 0; x < 3; x++) {
          var isN = (x - 1 === T.SAO_HPOS[0][cls] && y - 1 === T.SAO_VPOS[0][cls]) || (x - 1 === T.SAO_HPOS[1][cls] && y - 1 === T.SAO_VPOS[1][cls]);
          it.push({ t: 'rect', x: x, y: y, w: 1, h: 1, cls: 'qf-cell' + (x === 1 && y === 1 ? ' on' : (isN ? ' lf-nb' : '')) });
          it.push({ t: 'text', x: x + 0.5, y: y + 0.5, text: String(n[y][x]), cls: 'xf-lab' });
        }
      }
      return '<div class="xf-fig">' + F().svg({ xMin: -0.05, yMin: -0.05, xMax: 3.05, yMax: 3.05, px: px, label: '3×3 이웃 — 가운데와 비교하는 두 이웃', items: it }) +
        legend([['qf-k-nz', '현재 샘플'], ['lf-k-nb', '비교하는 이웃 (Table 44)']]) + '</div>';
    },
    bands: function (b, pos, ctx) {
      var px = F().fitWidth(ctx, 520), it = [], k;
      for (k = 0; k < 32; k++) {
        it.push({ t: 'rect', x: k, y: 0, w: 1, h: 2, cls: 'qf-cell' + (b.table[k] ? ' on' : '') });
        if (b.table[k]) { it.push({ t: 'text', x: k + 0.5, y: 1, text: String(b.table[k]), cls: 'xf-lab', s: 0.96 }); }
      }
      it.push({ t: 'rect', x: b.band, y: 0, w: 1, h: 2, cls: 'tf-sb' });
      it.push({ t: 'text', x: b.band + 0.5, y: 2.9, text: '▲', cls: 'xf-lab' });
      return '<div class="xf-fig">' + F().svg({ xMin: -0.2, yMin: -0.2, xMax: 32.2, yMax: 3.6, px: px, label: '32밴드 — 오프셋이 걸린 연속 4밴드와 샘플이 든 밴드', items: it }) +
        legend([['qf-k-nz', 'bandTable ≠ 0 (숫자 = bandIdx)'], ['', '▲ = 샘플이 든 밴드']]) + '</div>';
    },
    presets: [
      { label: '두 이웃보다 작음 (가로)', params: { mode: 'edge', nb: '512, 515, 520; 508, 500, 507; 511, 514, 519', cls: 0 } },
      { label: '두 이웃보다 큼 (세로)', params: { mode: 'edge', nb: '500, 490, 500; 505, 530, 505; 500, 495, 500', cls: 1 } },
      { label: '평탄 → 0', params: { mode: 'edge', nb: '500, 500, 500; 500, 500, 500; 500, 500, 500', cls: 2 } },
      { label: '밴드 안', params: { mode: 'band', v: 600, pos: 18, boff: '4, -2, 0, 6' } },
      { label: '밴드 감김 (30 → 1)', params: { mode: 'band', v: 20, pos: 30, boff: '1, 2, 3, -4' } },
      { label: '12비트 오프셋 << 2', params: { mode: 'edge', bd: 12, nb: '2048, 2060, 2080; 2032, 2000, 2028; 2044, 2056, 2076', cls: 0, eabs: '31, 8, 8, 31' } }
    ]
  };
  withDefaults(saoEngine);

  /* ---------- 그림 5. ALF 분류기 ---------- */

  var PATTERNS = [
    { value: 'hstripe', label: '가로 줄무늬' }, { value: 'vstripe', label: '세로 줄무늬' }, { value: 'd135', label: '대각 에지 ↘' }, { value: 'd45', label: '대각 에지 ↗' },
    { value: 'flat', label: '평탄' }, { value: 'checker', label: '체커' }, { value: 'ramp', label: '완만한 경사' }, { value: 'blob', label: '점 하나' }
  ];
  function makePatch(kind, base, amp) {
    var P = [], i, j;
    for (j = -3; j <= 6; j++) {
      var row = [];
      for (i = -3; i <= 6; i++) {
        var v = base;
        if (kind === 'hstripe') { v += ((j & 1) ? amp : 0); }
        else if (kind === 'vstripe') { v += ((i & 1) ? amp : 0); }
        else if (kind === 'd135') { v += (i - j > 0 ? amp : 0); }
        else if (kind === 'd45') { v += (i + j > 3 ? amp : 0); }
        else if (kind === 'checker') { v += (((i + j) & 1) ? amp : 0); }
        else if (kind === 'ramp') { v += Math.round(amp * (i + j) / 12); }
        else if (kind === 'blob') { v += (i === 1 && j === 2 ? amp : 0); }
        row.push(v);
      }
      P.push(row);
    }
    return P;
  }
  var alfEngine = {
    side: true,
    defaults: function () { return { pattern: 'd135', base: 500, amp: 40, bd: 10, pos: 'normal', set: 0 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.pattern = pickS(p.pattern, PATTERNS.map(function (o) { return o.value; }));
      q.bd = pick1(p.bd, [8, 10, 12]);
      q.base = int(p.base, 0, (1 << q.bd) - 1); q.amp = int(p.amp, -(1 << q.bd) + 1, (1 << q.bd) - 1);
      q.pos = pickS(p.pos, ['normal', 'vb8', 'vb4']); q.set = int(p.set, 0, 15);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'pattern', label: '패치 무늬', value: p.pattern, options: PATTERNS },
        { key: 'base', label: '바탕 값', type: 'number', value: p.base, min: 0, max: (1 << p.bd) - 1 },
        { key: 'amp', label: '세기', type: 'number', value: p.amp },
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([8, 10, 12]) },
        { key: 'pos', label: '4×4 블록의 y4', value: p.pos, options: [{ value: 'normal', label: '보통 (가상 경계에서 먼 줄)' }, { value: 'vb8', label: 'CtbSizeY − 8' }, { value: 'vb4', label: 'CtbSizeY − 4' }] },
        { key: 'set', label: '`alf_luma_fixed_filter_idx` (고정 필터 세트)', value: p.set, options: opts(range(0, 15)) }
      ];
    },
    render: function (p, kit, ctx) {
      var patch = makePatch(p.pattern, p.base, p.amp), r = alfClassify(patch, p.pos, p.bd), fx = alfFixed(p.set, r.filtIdx), idx = T.ALF_IDX[r.transposeIdx];
      var h = this.patchFig(patch, r, ctx);
      h += '<h4>① 그래디언트 합 (식 1455~1463)</h4>' + F().kvTable([
        ['합하는 줄 j', r.minY + '..' + r.maxY + ', ac = ' + r.ac + (p.pos !== 'normal' ? ' (가상 경계 — ' + (p.pos === 'vb8' ? '아래 줄은 CtbSizeY − 5까지로 채움' : '위 줄은 CtbSizeY − 4부터로 채움') + ')' : '')],
        ['sumH · sumV', r.sumH + ' · ' + r.sumV],
        ['sumD0 · sumD1', r.sumD0 + ' · ' + r.sumD1],
        ['sumOfHV', String(r.sumOfHV)]
      ], kit);
      h += '<h4>② 방향 (식 1464~1480)</h4>' + F().kvTable([
        ['hv1 · hv0 · dirHV', r.hv1 + ' · ' + r.hv0 + ' · ' + r.dirHV + (r.dirHV === 1 ? ' (sumV > sumH)' : '')],
        ['d1 · d0 · dirD', r.d1 + ' · ' + r.d0 + ' · ' + r.dirD + (r.dirD === 0 ? ' (sumD0 > sumD1)' : '')],
        ['d1 × hv0 > hv1 × d0 ?', (r.d1 * r.hv0) + ' > ' + (r.hv1 * r.d0) + ' → ' + (r.diag ? '참 — 대각이 주 방향' : '거짓 — 가로·세로가 주 방향')],
        ['dir1 · dir2', r.dir1 + ' · ' + r.dir2],
        ['dirS', 'hvd1 ' + r.hvd1 + ', hvd0 ' + r.hvd0 + ' → ' + (r.hvd1 * 2) + ' > ' + (9 * r.hvd0) + ' ? 2 : ' + r.hvd1 + ' > ' + (2 * r.hvd0) + ' ? 1 : 0 = ' + r.dirS]
      ], kit);
      h += '<h4>③ 클래스와 전치 (식 1481~1483)</h4>' + F().kvTable([
        ['avgVar', 'varTab[ Clip3( 0, 15, ( ' + r.sumOfHV + ' × ' + r.ac + ' ) >> ' + (p.bd - 1) + ' = ' + r.actIn + ' ) ] = ' + r.avgVar],
        ['filtIdx', r.avgVar + (r.dirS ? ' + ( ( ( ' + r.dir1 + ' & 1 ) << 1 ) + ' + r.dirS + ' ) × 5' : ' (dirS = 0)') + ' = ' + r.filtIdx],
        ['transposeIdx', 'transposeTable[ ' + r.dir1 + ' × 2 + ( ' + r.dir2 + ' >> 1 ) ] = ' + r.transposeIdx],
        ['고정 필터 (식 1438)', 'AlfClassToFiltMap[ ' + p.set + ' ][ ' + r.filtIdx + ' ] = ' + fx.filt + ' → AlfFixFiltCoeff[ ' + fx.filt + ' ][ 0..11 ] = ' + fx.f.map(sg).join(', ')]
      ], kit);
      h += this.diamond(idx, fx.f, r.transposeIdx, ctx);
      h += note(kit, '고정 필터 세트(AlfCtbFiltSetIdxY < 16)의 클리핑 값은 c[ j ] = 2^BitDepth(식 1439)라 사실상 자르지 않는다. 필터 결과는 curr + ( ( sum + ( 1 << ( alfShiftY − 1 ) ) ) >> alfShiftY )를 Clip3( 0, ( 1 << BitDepth ) − 1 )로 자른 값이다(식 1451·1452). 가상 경계 채움은 CTB 안 가상 경계만 따졌다(그림·타일·슬라이스 경계 없음).');
      return h + chips(kit, R.alf);
    },
    patchFig: function (patch, r, ctx) {
      var px = Math.min(300, F().fitWidth(ctx, 300)), it = [], i, j, lo = Infinity, hi = -Infinity;
      patch.forEach(function (row) { row.forEach(function (v) { lo = Math.min(lo, v); hi = Math.max(hi, v); }); });
      for (j = -3; j <= 6; j++) {
        for (i = -3; i <= 6; i++) {
          var v = patch[j + 3][i + 3], t = hi > lo ? Math.round((v - lo) / (hi - lo) * 4) : 0;
          var padded = j < r.rowLo || j > r.rowHi;
          it.push({ t: 'rect', x: i + 3, y: j + 3, w: 1, h: 1, cls: padded ? 'lf-padded' : 'qf-h' + t });
        }
      }
      for (j = 0; j <= 10; j++) { it.push({ t: 'line', x1: 0, y1: j, x2: 10, y2: j, cls: 'qf-edge' }); it.push({ t: 'line', x1: j, y1: 0, x2: j, y2: 10, cls: 'qf-edge' }); }
      r.used.forEach(function (u) { it.push({ t: 'dot', x: u[0] + 3.5, y: u[1] + 3.5, r: 3, cls: 'lf-used' }); });
      it.push({ t: 'rect', x: 3, y: 3, w: 4, h: 4, cls: 'tf-sb' });
      if (r.pos === 'vb8') { it.push({ t: 'line', x1: 0, y1: 7, x2: 10, y2: 7, cls: 'lf-vb' }); }
      if (r.pos === 'vb4') { it.push({ t: 'line', x1: 0, y1: 3, x2: 10, y2: 3, cls: 'lf-vb' }); }
      return '<div class="xf-fig">' + F().svg({ xMin: -0.1, yMin: -0.1, xMax: 10.1, yMax: 10.1, px: px, label: '10×10 패치 — 굵은 칸이 분류하는 4×4 블록, 점은 라플라시안을 계산하는 자리', items: it }) +
        legend([['qf-k-h0', '어두움'], ['qf-k-h4', '밝음'], ['lf-k-used', '1D 라플라시안 자리 (i·j 홀짝 같음)'], ['lf-k-padded', '가상 경계 너머 — 채움'], ['lf-k-vb', '가상 경계']]) + '</div>';
    },
    diamond: function (idx, f, tIdx, ctx) {
      var px = Math.min(300, F().fitWidth(ctx, 300)), it = [];
      for (var y = -3; y <= 3; y++) {
        for (var x = -3; x <= 3; x++) {
          if (abs(x) + abs(y) > 3) { continue; }
          it.push({ t: 'rect', x: x + 3, y: y + 3, w: 1, h: 1, cls: 'qf-cell' + (x === 0 && y === 0 ? ' on' : '') });
        }
      }
      ALF_POS.forEach(function (pair, k) {
        pair.forEach(function (d) {
          it.push({ t: 'text', x: d[0] + 3.5, y: d[1] + 3.32, text: 'j' + idx[k], cls: 'xf-lab', s: 0.96 });
          it.push({ t: 'text', x: d[0] + 3.5, y: d[1] + 3.72, text: sg(f[idx[k]]), cls: 'xf-lab xf-lab-dim', s: 0.96 });
        });
      });
      it.push({ t: 'text', x: 3.5, y: 3.5, text: 'curr', cls: 'xf-lab', s: 0.96 });
      return '<h4>④ 7×7 마름모 — transposeIdx ' + tIdx + '의 계수 배치 (식 1443~1446·1450)</h4><div class="xf-fig">' +
        F().svg({ xMin: -0.1, yMin: -0.1, xMax: 7.1, yMax: 7.1, px: px, label: '7×7 마름모의 칸마다 곱하는 계수 번호 j와 고정 필터 값', items: it }) +
        legend([['', '칸 위 = f[ idx[ k ] ]의 번호 j, 칸 아래 = 고정 필터 값'], ['qf-k-nz', 'curr (계수 없음 — 차분의 기준)']]) + '</div>';
    },
    presets: [
      { label: '가로 줄무늬', params: { pattern: 'hstripe', amp: 40 } },
      { label: '세로 줄무늬', params: { pattern: 'vstripe', amp: 40 } },
      { label: '대각 ↘', params: { pattern: 'd135', amp: 40 } },
      { label: '대각 ↗', params: { pattern: 'd45', amp: 40 } },
      { label: '평탄', params: { pattern: 'flat' } },
      { label: '가상 경계 CtbSizeY − 4', params: { pattern: 'hstripe', amp: 40, pos: 'vb4' } }
    ]
  };
  withDefaults(alfEngine);

  /* ---------- 그림 6. ALF 가상 경계 보기 ---------- */

  var vbEngine = {
    side: true,
    defaults: function () { return { ctb: 128, comp: 'luma', y: 124, apply: 1 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.ctb = pick1(p.ctb, [128, 64, 32]); q.comp = pickS(p.comp, ['luma', 'c2', 'c1', 'cc2', 'cc1']); q.apply = yn(p.apply);
      var h = (q.comp === 'c2' || q.comp === 'cc2') ? q.ctb / 2 : q.ctb;
      q.y = int(p.y, 0, h - 1);
      return q;
    },
    controls: function (p) {
      var hgt = (p.comp === 'c2' || p.comp === 'cc2') ? p.ctb / 2 : p.ctb;
      return [
        { key: 'ctb', label: 'CtbSizeY', value: p.ctb, options: opts([128, 64, 32]) },
        { key: 'comp', label: '필터', value: p.comp, options: [{ value: 'luma', label: '루마 ALF (Table 45)' }, { value: 'c2', label: '크로마 ALF · SubHeightC 2 (Table 46)' }, { value: 'c1', label: '크로마 ALF · SubHeightC 1' }, { value: 'cc2', label: 'CC-ALF · SubHeightC 2 (Table 47)' }, { value: 'cc1', label: 'CC-ALF · SubHeightC 1' }] },
        { key: 'y', label: 'CTB 안 y (' + ((p.comp === 'luma') ? '루마' : '크로마') + ' 샘플, 0..' + (hgt - 1) + ')', type: 'number', value: p.y, min: 0, max: hgt - 1 },
        { key: 'apply', label: 'applyAlfLineBufBoundary', value: p.apply, options: YN, note: '0은 그림 아래 경계에 걸친 CTB' }
      ];
    },
    render: function (p, kit, ctx) {
      var h = '', rows = [], refs = [], vbRow, cur = p.y, unit = '루마', H;
      if (p.comp === 'luma') {
        var v = vbLuma(p.ctb, p.y, p.apply), y4 = p.y - (p.y & 3), c = vbClass(p.ctb, y4, p.apply);
        H = p.ctb; vbRow = p.ctb - 4;
        rows.push(['Table 45 줄', T.T45[v.row][0]]);
        rows.push(['alfShiftY · y1 · y2 · y3', v.shift + ' · ' + v.y1 + ' · ' + v.y2 + ' · ' + v.y3]);
        rows.push(['읽는 행 (식 1450)', '세로 거리 0 · ±' + v.y1 + ' · ±' + v.y2 + ' · ±' + v.y3 + ' — 원래 마름모는 0 · ±1 · ±2 · ±3']);
        rows.push(['이 줄의 분류 블록 (y4 = ' + y4 + ', 8.8.5.3)', 'minY ' + c.minY + ' · maxY ' + c.maxY + ' · ac ' + c.ac]);
        refs = [0, v.y1, -v.y1, v.y2, -v.y2, v.y3, -v.y3];
      } else if (p.comp === 'c2' || p.comp === 'c1') {
        var sub = p.comp === 'c2' ? 2 : 1, hc = p.ctb / sub, w = vbChroma(hc, p.y, p.apply);
        H = hc; vbRow = hc - 2; unit = '크로마';
        rows.push(['ctbHeightC', String(hc)]);
        rows.push(['Table 46 줄', T.T46[w.row][0]]);
        rows.push(['alfShiftC · y1 · y2', w.shift + ' · ' + w.y1 + ' · ' + w.y2]);
        rows.push(['vbOffset (8.8.5.4)', '2 × SubHeightC = ' + (2 * sub) + ' (루마 좌표) → 경계 위치를 SubHeightC로 나눈 크로마 행 ' + vbRow]);
        refs = [0, w.y1, -w.y1, w.y2, -w.y2];
      } else {
        var s2 = p.comp === 'cc2' ? 2 : 1, ys = p.y * s2, z = vbCc(p.ctb, ys, p.apply);
        H = p.ctb / s2; vbRow = (p.ctb - 4) / s2; unit = '크로마';
        rows.push(['y × SubHeightC', String(ys)]);
        rows.push(['Table 47 줄', T.T47[z.row][0]]);
        rows.push(['yP1 · yP2', z.yP1 + ' · ' + z.yP2 + ' (루마 행 거리 −yP1 · 0 · +yP1 · +yP2)']);
        var skip = s2 === 1 && (p.y === p.ctb - 3 || p.y === p.ctb - 4);
        rows.push(['식 1518', skip ? 'SubHeightC = 1이고 y가 CtbSizeY − 3 또는 − 4 → sum = curr (더하지 않음)' : 'sum = curr + scaledSum']);
        refs = null;
        h += this.ccRows(p, ys, z, ctx);
      }
      h = F().kvTable(rows, kit) + h;
      if (refs) { h = this.column(H, vbRow, cur, refs, unit, ctx) + h; }
      h += note(kit, 'applyAlfLineBufBoundary는 CTB 아래 경계가 그림 아래 경계이고 남은 높이가 작을 때 0이다 — 루마(8.8.5.2)·CC-ALF(8.8.5.7)는 "pps_pic_height_in_luma_samples − yCtb ≤ CtbSizeY − 4", 크로마 ALF(8.8.5.4)는 "< CtbSizeY − 4"로 적혀 있다(규격 문장 그대로). 이 표 밖에서도 8.8.5.5·8.8.5.6이 가상 경계 너머 행을 경계 쪽 행으로 채운다.');
      return h + chips(kit, R.vb);
    },
    column: function (H, vbRow, cur, refs, unit, ctx) {
      var lo = Math.max(0, cur - 4), hi = Math.min(H + 3, cur + 4), px = Math.min(360, F().fitWidth(ctx, 360)), it = [], y;
      var W = 7, n = hi - lo + 1;
      for (y = lo; y <= hi; y++) {
        var yy = y - lo, on = refs.indexOf(y - cur) >= 0;
        it.push({ t: 'rect', x: 2, y: yy, w: 3, h: 1, cls: 'qf-cell' + (y === cur ? ' on' : (on ? ' lf-nb' : '')) + (y >= H ? ' lf-next' : '') });
        it.push({ t: 'text', x: 1.85, y: yy + 0.5, text: y < H ? (y >= H - 8 ? 'C−' + (H - y) : String(y)) : '다음 CTB', anchor: 'end', cls: 'xf-lab xf-lab-dim', s: 0.96 });
        if (on && y !== cur) { it.push({ t: 'text', x: 3.5, y: yy + 0.5, text: (y - cur > 0 ? '+' : '') + (y - cur), cls: 'xf-lab', s: 0.96 }); }
      }
      if (vbRow > lo && vbRow <= hi) { it.push({ t: 'line', x1: 1.9, y1: vbRow - lo, x2: 5.6, y2: vbRow - lo, cls: 'lf-vb' }); it.push({ t: 'text', x: 5.7, y: vbRow - lo, text: '가상 경계', anchor: 'start', cls: 'xf-lab', s: 0.96 }); }
      if (H > lo && H <= hi) { it.push({ t: 'line', x1: 1.9, y1: H - lo, x2: 5.2, y2: H - lo, cls: 'xf-frame' }); }
      return '<div class="xf-fig">' + F().svg({ xMin: -0.4, yMin: -0.1, xMax: W + 1.4, yMax: n + 0.1, px: px, label: 'CTB 아래쪽 ' + unit + ' 행과 필터가 읽는 행', items: it }) +
        legend([['qf-k-nz', '거르는 행'], ['lf-k-nb', '읽는 행 (숫자 = 거리)'], ['lf-k-vb', '가상 경계 (CtbSizeY − 4 루마 행)'], ['', 'C−k = CtbSizeY − k (크로마는 높이 − k)']]) + '</div>';
    },
    ccRows: function (p, ys, z, ctx) {
      var px = Math.min(260, F().fitWidth(ctx, 260)), it = [];
      var pos = [[0, -z.yP1, 'f0'], [-1, 0, 'f1'], [1, 0, 'f2'], [-1, z.yP1, 'f3'], [0, z.yP1, 'f4'], [1, z.yP1, 'f5'], [0, z.yP2, 'f6']];
      for (var y = -2; y <= 3; y++) { for (var x = -1; x <= 1; x++) { it.push({ t: 'rect', x: x + 1, y: y + 2, w: 1, h: 1, cls: 'qf-cell' + (x === 0 && y === 0 ? ' on' : '') }); } }
      var seen = {};
      pos.forEach(function (q) {
        var key = q[0] + ',' + q[1]; seen[key] = (seen[key] || []).concat(q[2]);
      });
      Object.keys(seen).forEach(function (k) { var xy = k.split(',').map(Number); it.push({ t: 'text', x: xy[0] + 1.5, y: xy[1] + 2.5, text: seen[k].join('·'), cls: 'xf-lab', s: 0.96 }); });
      return '<div class="xf-fig">' + F().svg({ xMin: -0.1, yMin: -0.1, xMax: 3.1, yMax: 6.1, px: px, label: 'CC-ALF가 읽는 루마 자리 (가운데 칸 = 크로마 샘플에 대응하는 루마)', items: it }) +
        legend([['qf-k-nz', '( xL, yL ) — 루마 기준'], ['', '같은 칸에 여러 계수 = 행 거리가 0으로 줄어 겹침']]) + '</div>';
    },
    presets: [
      { label: '루마 CtbSizeY − 4', params: { comp: 'luma', y: 124 } },
      { label: '루마 CtbSizeY − 5', params: { comp: 'luma', y: 123 } },
      { label: '루마 CtbSizeY − 7', params: { comp: 'luma', y: 121 } },
      { label: '크로마 4:2:0 끝 − 2', params: { comp: 'c2', y: 62 } },
      { label: 'CC-ALF 4:2:0', params: { comp: 'cc2', y: 62 } },
      { label: '그림 아래 (apply 0)', params: { comp: 'luma', y: 124, apply: 0 } }
    ]
  };
  withDefaults(vbEngine);

  /* ---------- 그림 7. CC-ALF 모양과 계산 ---------- */

  var ccEngine = {
    side: true,
    defaults: function () { return { bd: 10, codes: '2, -1, -1, 0, 4, 0, -2', lum: '500, 492, 496, 510, 488, 530, 512, 560', curr: 520 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.bd = pick1(p.bd, [8, 10, 12]);
      q.C = fillTo(parseList(p.codes, 7, -7, 7), 7, 0); q.codes = q.C.join(', ');
      q.L = fillTo(parseList(p.lum, 8, 0, (1 << q.bd) - 1), 8, 512); q.lum = q.L.join(', ');
      q.curr = int(p.curr, 0, (1 << q.bd) - 1);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'bd', label: 'BitDepth', value: p.bd, options: opts([8, 10, 12]) },
        { key: 'codes', label: '계수 7개 — 부호 × `alf_cc_cb_mapped_coeff_abs`(0..7)', type: 'text', value: p.codes, note: '음수는 `alf_cc_cb_coeff_sign` = 1' },
        { key: 'lum', label: '루마 8개 — 가운데, f0..f6 자리', type: 'text', value: p.lum, note: 'ALF 과정의 입력(루마 ALF 전) recPicture_L' },
        { key: 'curr', label: 'curr — 크로마 ALF 뒤 샘플', type: 'number', value: p.curr, min: 0, max: (1 << p.bd) - 1 }
      ];
    },
    render: function (p, kit, ctx) {
      var r = ccalf(p.C, p.L, p.curr, p.bd, false);
      var h = this.shape(ctx);
      h += F().kvTable([
        ['허용 계수 (7.4.3.18)', '0, ±1, ±2, ±4, ±8, ±16, ±32, ±64 — 0이 아니면 ( 1 − 2 × sign ) × 2^( abs − 1 )'],
        ['CcAlfCoeff[ 0..6 ]', r.f.map(sg).join(', ')],
        ['sum (식 1516)', r.terms.map(function (t, j) { return r.f[j] + ' × ( ' + p.L[j + 1] + ' − ' + p.L[0] + ' )'; }).join(' + ') + ' = ' + r.sum],
        ['scaledSum (식 1517)', 'Clip3( −' + (1 << (p.bd - 1)) + ', ' + ((1 << (p.bd - 1)) - 1) + ', ( ' + r.sum + ' + 64 ) >> 7 ) = ' + r.scaled],
        ['ccAlfPicture (식 1518·1519)', 'Clip3( 0, ' + ((1 << p.bd) - 1) + ', ' + p.curr + ' ' + pm(r.scaled) + ' ) = ' + r.out]
      ], kit);
      h += note(kit, '루마 자리는 크로마 샘플에 대응하는 루마 ( xL, yL ) = ( x × SubWidthC, y × SubHeightC ) 둘레다. 가상 경계 둘레에서는 Table 47이 yP1·yP2를 줄인다(가상 경계 보기에서 CC-ALF를 고르면 보인다). CTB마다 `alf_ctb_cc_cb_idc` − 1이 그 슬라이스 APS의 필터 번호이고, 0이면 걸지 않는다.');
      return h + chips(kit, R.cc);
    },
    shape: function (ctx) {
      var px = Math.min(260, F().fitWidth(ctx, 260)), it = [], x, y;
      for (y = -1; y <= 2; y++) { for (x = -1; x <= 1; x++) { it.push({ t: 'rect', x: x + 1, y: y + 1, w: 1, h: 1, cls: 'qf-cell' + (x === 0 && y === 0 ? ' on' : '') }); } }
      CC_POS.forEach(function (d, j) { it.push({ t: 'text', x: d[0] + 1.5, y: d[1] + 1.5, text: 'f' + j, cls: 'xf-lab' }); });
      it.push({ t: 'text', x: 1.5, y: 1.82, text: '가운데', cls: 'xf-lab xf-lab-dim', s: 0.96 });
      return '<div class="xf-fig">' + F().svg({ xMin: -0.1, yMin: -0.1, xMax: 3.1, yMax: 4.1, px: px, label: 'CC-ALF 계수 7개의 루마 자리(yP1 = 1, yP2 = 2)', items: it }) +
        legend([['qf-k-nz', '가운데 루마 — 차분의 기준'], ['', '칸 = 루마 샘플, 위가 −y']]) + '</div>';
    },
    presets: [
      { label: '예 — 위아래 에지', params: { codes: '2, -1, -1, 0, 4, 0, -2', lum: '500, 492, 496, 510, 488, 530, 512, 560', curr: 520 } },
      { label: '평탄 루마 → 0', params: { codes: '3, 3, 3, 3, 3, 3, 3', lum: '500, 500, 500, 500, 500, 500, 500, 500', curr: 520 } },
      { label: '최대 계수 ±64', params: { codes: '7, -7, 7, -7, 7, -7, 7', lum: '500, 520, 480, 540, 460, 560, 440, 580', curr: 520 } },
      { label: 'scaledSum 자름', params: { bd: 8, codes: '7, 7, 7, 7, 7, 7, 7', lum: '0, 255, 255, 255, 255, 255, 255, 255', curr: 100 } }
    ]
  };
  withDefaults(ccEngine);

  /* ---------- 한눈에 — 체인 그림 ---------- */

  function chainHTML(kit) {
    var f = kit.fmt;
    function step(no, name, cond, inp, out, extra) {
      return '<li class="lf-step"><div class="lf-sh"><span class="ov-no" aria-hidden="true">' + no + '</span><span class="lf-sn">' + f(name) + '</span>' +
        (cond ? '<span class="lf-cond">' + f(cond) + '</span>' : '') + '</div><div class="lf-io"><span class="ov-k">입력</span>' + f(inp) + '</div>' +
        '<div class="lf-io"><span class="ov-k">출력</span>' + f(out) + '</div>' + (extra || '') + '</li>';
    }
    return '<div class="lf-chain" id="fig-chain"><h3 class="subhead">필터 체인 — 차례와 각 단계의 입력·출력 (8.8.1)</h3>' +
      '<p class="sub-lead">' + f('8.8.1은 네 단계를 차례로 부르고, 단계마다 출력 배열 S′을 다시 S(복호 그림)에 넣는다. 그래서 다음 단계의 입력은 늘 앞 단계의 출력이다. 복원(8.7.5)은 이 체인 앞에서 블록마다 일어난다.') + '</p>' +
      '<ol class="lf-steps-flow">' +
      step('0', '복원 (8.7.5)', '블록마다', '예측 + 잔차 (LMCS 슬라이스의 인터 루마 예측은 `predMapSamples`로 매핑)', 'S_L · S_Cb · S_Cr') +
      step('1', 'LMCS 역매핑 (8.8.2)', '`sps_lmcs_enabled_flag` = 1일 때', 'S_L (루마만)', 'S′_L → S_L — 샘플이 든 슬라이스가 `sh_lmcs_used_flag` = 0이면 그대로') +
      step('2', '디블로킹 (8.8.3)', '단계는 늘 부름 — 슬라이스 `sh_deblocking_filter_disabled_flag`로 끔', 'recPicture_L · _Cb · _Cr = 1단계 뒤 S', '수직 모서리 → 수평 모서리 차례로 거른 S′ → S') +
      step('3', 'SAO (8.8.4)', '`sps_sao_enabled_flag` = 1일 때', 'recPicture = 디블로킹이 끝난 S ("after the completion of the deblocking filter process")', 'saoPicture → S') +
      step('4', 'ALF · CC-ALF (8.8.5)', '`sps_alf_enabled_flag` = 1일 때', 'recPicture_L · _Cb · _Cr = 3단계 뒤 S (SAO가 꺼졌으면 디블로킹 뒤)', 'alfPicture_L, ccAlfPicture_Cb · _Cr → S',
        '<div class="lf-lanes"><div class="lf-lane"><b>루마</b> recPicture_L → 7×7 ALF → alfPicture_L</div>' +
        '<div class="lf-lane"><b>크로마</b> recPicture_Cb·Cr → 5×5 ALF → alfPicture_Cb·Cr → ccAlfPicture에 복사</div>' +
        '<div class="lf-lane lf-cc"><b>CC-ALF</b> 같은 recPicture_L(루마 ALF 전 — ALF 과정의 입력) → 계수 7개 → ccAlfPicture_Cb·Cr에 더함</div></div>') +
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
        section('fig-lmcs', 'LMCS 곡선', f('LMCS APS 값으로 16구간 모델(식 93~100)을 만들고, 인터 예측 샘플의 순방향 매핑(식 1214), 복원 샘플의 역매핑(식 1223~1225), 크로마 잔차 스케일링(식 1219~1221)을 계산합니다.')) +
        section('fig-bs', 'bS 판정기', f('모서리 양쪽 블록의 조건을 넣으면 8.8.3.5의 차례대로 조건을 따라가 `bS`와 그것을 정한 조건을 보입니다.')) +
        section('fig-dbf', '디블로킹 계산기', f('모서리 양쪽 샘플 줄과 QP·오프셋·`bS`·블록 크기로 `β`·`tC`, 결정 값(`dE`·`dEp`·`dEq`), 고른 필터와 거른 뒤 샘플을 8.8.3.6 식 그대로 계산합니다. 루마는 줄 0·줄 3, 크로마는 줄 0·줄 n1로 판정합니다.')) +
        section('fig-sao', 'SAO 계산기', f('에지 오프셋은 3×3 이웃과 클래스로 `edgeIdx`를, 밴드 오프셋은 샘플 값과 `sao_band_position`으로 bandIdx를 정하고 오프셋을 더합니다(8.8.4.2).')) +
        section('fig-alf', 'ALF 분류기', f('4×4 블록 둘레 10×10 패치에서 1D 라플라시안 합(식 1455~1463)으로 방향 `dirS`·활동도 `avgVar`를 구해 `filtIdx`(25클래스)·`transposeIdx`를 정하고, 고정 필터 세트의 계수를 7×7 마름모에 놓습니다.')) +
        section('fig-alfvb', 'ALF 가상 경계 보기', f('CTB 안 y 위치를 고르면 루마 ALF(Table 45)·크로마 ALF(Table 46)·CC-ALF(Table 47)가 읽는 행 거리와 시프트가 어떻게 바뀌는지 보입니다.')) +
        section('fig-ccalf', 'CC-ALF 모양과 계산', f('계수 7개의 루마 자리와 허용 값(0과 ±2의 거듭제곱), 그리고 루마 차분 합을 크로마 ALF 결과에 더하는 식(식 1516~1519)을 계산합니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return {
        lmcs: P(m[0], lmcsEngine, kit), bs: P(m[1], bsEngine, kit), dbf: P(m[2], dbfEngine, kit), sao: P(m[3], saoEngine, kit),
        alf: P(m[4], alfEngine, kit), vb: P(m[5], vbEngine, kit), cc: P(m[6], ccEngine, kit)
      };
    }
  };
})();
