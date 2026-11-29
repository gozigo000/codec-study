/* AV2 참조 프레임 그림 엔진 — 순서 값(5.18.2 get_disp_order_hint · 5.18.3.1 get_relative_dist), 슬롯 갱신과 출력(5.18.2 · 7.23 · 7.21),
   참조 목록(7.7 · 7.8)과 primary 참조(5.18.2 choose_primary_secondary_ref_frame), 참조 크기 조건(6.17.2 · 7.7 · 7.13.3.17 · 5.18.4),
   BRU 영역 검사(7.2 bru_region_valid), MaxLevelRefFrames(A.4).
   표·상수는 refs.tables.js(규격서에서 스크립트로 옮긴 값)를 쓴다. 계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다.
   그리기는 assets/interfig.js가 맡는다. 시뮬레이터는 한 extended layer·embedded layer 0·temporal layer 0만 다룬다. */
(function () {
  'use strict';

  var T = window.AV2_REFS_TABLES;
  function K(n) { return T.CONST[n][0]; }
  var NUM_REF_FRAMES = K('NUM_REF_FRAMES'), REFS_PER_FRAME = K('REFS_PER_FRAME'), RESTRICTED_OH = K('RESTRICTED_OH');
  var PRIMARY_REF_NONE = K('PRIMARY_REF_NONE'), PRIMARY_REF_CHOOSE = K('PRIMARY_REF_CHOOSE'), DISPLAY_ORDER_HINT_BITS = K('DISPLAY_ORDER_HINT_BITS');
  var DIST_WEIGHT_BITS = K('DIST_WEIGHT_BITS'), DECAY_DIST_CAP = K('DECAY_DIST_CAP'), REF_SCALE_SHIFT = K('REF_SCALE_SHIFT'), SCALE_SUBPEL_BITS = K('SCALE_SUBPEL_BITS');
  var DSL = T.Dist_Score_Lookup;
  var KEY_FRAME = 0, INTER_FRAME = 1, INTRA_ONLY_FRAME = 2, SWITCH_FRAME = 3;
  var FT_NAME = {}; T.FRAME_TYPE.forEach(function (r) { FT_NAME[r[0]] = r[1]; });

  /* ---------- 산술 (4.2 · 4.8) ---------- */

  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function tdiv(a, b) { var q = a / b; return q < 0 ? Math.ceil(q) : Math.floor(q); }          // "/" 0 쪽 버림
  function floorLog2(x) { var s = 0; while (x >= 2) { x = Math.floor(x / 2); s++; } return s; }
  function int(v, lo, hi) { v = Math.round(Number(v)); if (!isFinite(v)) { v = lo; } return clip3(lo, hi, v); }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  function pow2(n) { return Math.pow(2, n); }

  /* ---------- 1. 순서 값 (5.18.2 · 5.18.3.1) ---------- */

  // get_relative_dist( a, b ) — RESTRICTED_OH는 ±127, 그 밖은 Clip3( −127, 127, a − b ).
  function relDist(a, b) {
    if (a === RESTRICTED_OH && b === RESTRICTED_OH) { return 0; }
    if (a === RESTRICTED_OH) { return 127; }
    if (b === RESTRICTED_OH) { return -127; }
    return clip3(-127, 127, a - b);
  }
  // get_max_disp_order_hint( onlyShowable ) — 유효 슬롯 가운데(층 의존 맵은 한 층이라 늘 1) 출력 플래그가 있는 것의 최대 RefOrderHint.
  // slots: [{valid, oh, imp, imm}]
  function maxDisp(slots, onlyShowable) {
    var m = 0, used = [];
    slots.forEach(function (s, i) {
      if (s.valid && (!onlyShowable || s.imp || s.imm)) { m = Math.max(m, s.oh); used.push(i); }
    });
    return { maxDisp: m, used: used };
  }
  // get_disp_order_hint — o: {bits, lsb, clk(obu_type이 CLK), sw(제한 스위치·RAS), maxDisp}
  function dispOrderHint(o) {
    var r = { lsb: o.lsb, bits: o.bits, half: pow2(o.bits) / 2, maxDisp: o.maxDisp };
    if (o.clk || o.sw) {
      r.oh = o.lsb; r.direct = true;
      r.why = o.clk ? 'obu_type이 OBU_CLOSED_LOOP_KEY → OrderHintLsbs 그대로' : '스위치 프레임이고 `restricted_prediction_switch` = 1 → OrderHintLsbs 그대로';
      return r;
    }
    r.offset = o.maxDisp - r.half - o.lsb;
    r.oh = o.lsb;
    if (r.offset >= 0) { r.oh += (Math.floor(r.offset / pow2(o.bits)) + 1) * pow2(o.bits); }
    r.why = 'offset = maxDisp ' + o.maxDisp + ' − ' + r.half + ' − LSB ' + o.lsb + ' = ' + r.offset +
      (r.offset >= 0 ? ' ≥ 0 → LSB + ( ( offset >> ' + o.bits + ' ) + 1 ) << ' + o.bits + ' = ' + r.oh : ' < 0 → LSB 그대로');
    r.over = r.oh >= pow2(DISPLAY_ORDER_HINT_BITS - 1);
    return r;
  }
  // "LSB:i|m|n" 또는 "R" 목록 — fig-oh가 쓰는 슬롯 RefOrderHint 목록.
  function parseHints(text) {
    var out = [], errs = [];
    String(text).split(/[,;\s]+/).filter(Boolean).forEach(function (t) {
      var m = /^(\d+|R)([imn]?)$/i.exec(t);
      if (!m) { errs.push('"' + t + '" — 모르는 꼴이라 건너뜀(예: 12m, 8i, 4n, R)'); return; }
      var r = m[1].toUpperCase() === 'R';
      var f = (m[2] || 'm').toLowerCase();
      out.push({ valid: 1, oh: r ? RESTRICTED_OH : Number(m[1]), imp: f === 'm' ? 1 : 0, imm: f === 'i' ? 1 : 0, flag: f });
    });
    return { slots: out.slice(0, NUM_REF_FRAMES), errs: errs };
  }

  /* ---------- 2. 참조 목록 (7.7 · 7.8)과 primary 참조 (5.18.2) ---------- */

  function firstSlotWithRef(slots, i) {
    if (!slots[i].valid) { return 0; }
    for (var j = 0; j < i; j++) { if (slots[j].valid && slots[j].counter === slots[i].counter) { return 0; } }
    return 1;
  }
  function validRefFrameSize(checkRes, W, H, s) {
    if (!checkRes) { return 1; }
    return (2 * W >= s.w && 2 * H >= s.h && W <= 16 * s.w && H <= 16 * s.h) ? 1 : 0;
  }
  // o: {slots:[{valid, oh, q, w, h, ml, tl, counter, type}], N, oh(현재 OrderHint), W, H, ml, tl, allowed(비트 마스크, −1 = 모두),
  //     checkRes, isBridge, brSlot, mlDep(cur, ref), tlDep(cur, ref)}
  function getRefFrames(o) {
    var N = o.N, slots = o.slots, cand = [], maxD = 0;
    var mlDep = o.mlDep || function (c, r) { return r <= c ? 1 : 0; };
    var tlDep = o.tlDep || function (c, r) { return r <= c ? 1 : 0; };
    var allowed = o.allowed === undefined ? -1 : o.allowed;
    var mapOH = [], mapQ = [];
    for (var i = 0; i < N; i++) {
      var s = slots[i], c = { i: i, s: s };
      mapOH[i] = -1;
      if (!s.valid) { c.why = 'RefValid 0'; }
      else if (!firstSlotWithRef(slots, i)) { c.why = '같은 프레임이 앞 슬롯에 있음(RefCounter 같음)'; }
      else if (s.oh === RESTRICTED_OH) { c.why = 'RESTRICTED_OH — 뒤에 따로 붙임'; }
      else if (o.isBridge && i !== o.brSlot) { c.why = 'bridge 프레임 — `bridge_frame_ref_idx` 슬롯만'; }
      else if (!(allowed & (1 << i))) { c.why = 'AllowedFrames에 없음(OLK TU 안)'; }
      else if (!tlDep(o.tl || 0, s.tl || 0)) { c.why = 'TLayerDependencyMap 0'; }
      else if (!mlDep(o.ml || 0, s.ml || 0)) { c.why = 'MLayerDependencyMap 0'; }
      else {
        if (validRefFrameSize(o.checkRes, o.W, o.H, s)) { mapOH[i] = s.oh; } else { c.why = 'valid_ref_frame_size 0 (크기 비가 2배·16배 밖)'; c.sizeOut = true; }
        mapQ[i] = s.q;
        maxD = Math.max(maxD, s.oh);
        c.inMax = true;
      }
      cand.push(c);
    }
    var ranked = [], minQ = 0, maxQ = 0, futureMode = maxD > o.oh;
    for (i = 0; i < N; i++) {
      var d = mapOH[i];
      if (d === -1) { continue; }
      var q = mapQ[i], disp = relDist(o.oh, d), tDist = Math.abs(disp) + (o.ml || 0) - (slots[i].ml || 0), score, how;
      if (futureMode) { score = tDist * pow2(DIST_WEIGHT_BITS) + q; how = '( tDist << ' + DIST_WEIGHT_BITS + ' ) + q'; }
      else { score = DSL[Math.min(tDist, DECAY_DIST_CAP)] + Math.max(tDist - DECAY_DIST_CAP, 0) + q; how = 'Dist_Score_Lookup[ Min( tDist, ' + DECAY_DIST_CAP + ' ) ] + Max( tDist − ' + DECAY_DIST_CAP + ', 0 ) + q'; }
      var refRatio = floorLog2(slots[i].w * slots[i].h);
      var base = score;
      score -= refRatio * 32;
      cand[i].disp = disp; cand[i].tDist = tDist; cand[i].base = base; cand[i].how = how; cand[i].refRatio = refRatio; cand[i].score = score;
      var dup = false;
      for (var k = 0; k < ranked.length; k++) { if (ranked[k].oh === d && ranked[k].score === score && ranked[k].ml === (slots[i].ml || 0)) { dup = true; } }
      if (dup) { cand[i].why = '같은 순서 값·점수·층이 이미 있음(new_score_or_dist 0)'; continue; }
      ranked.push({ idx: i, score: score, oh: d, dist: disp, q: q, ml: slots[i].ml || 0 });
      if (ranked.length === 1) { minQ = q; maxQ = q; } else { minQ = Math.min(q, minQ); maxQ = Math.max(q, maxQ); }
      cand[i].ranked = true;
    }
    var res = { cand: cand, maxDisp: maxD, futureMode: futureMode, NRanked: ranked.length, dropped: -1 };
    if (ranked.length > REFS_PER_FRAME) {
      var qThresh = tdiv(maxQ + minQ + 1, 2);
      res.qThresh = qThresh;
      var nPast = 0, nFuture = 0, maxPast = 0, maxFuture = 0, pastIdx = 0, futureIdx = 0, un = -1;
      ranked.forEach(function (r, j) {
        if (r.q >= qThresh) {
          if (r.dist > 0) { if (r.dist > maxPast) { maxPast = r.dist; pastIdx = j; } nPast++; }
          else if (r.dist < 0) { if (-r.dist > maxFuture) { maxFuture = -r.dist; futureIdx = j; } nFuture++; }
        }
      });
      if (nPast > nFuture) { un = pastIdx; } else if (nPast < nFuture) { un = futureIdx; } else if (nPast > 0) { un = maxPast >= maxFuture ? pastIdx : futureIdx; }
      res.nPast = nPast; res.nFuture = nFuture;
      if (un >= 0) { res.dropped = ranked[un].idx; ranked[un].score = 0x7fffffff; }
    }
    // bubble_sort_ref_scores — 점수가 엄격히 클 때만 바꾸므로 같은 점수는 슬롯 순서를 지킨다.
    for (i = ranked.length - 1; i > 0; i--) {
      for (var j2 = 0; j2 < i; j2++) {
        if (ranked[j2].score > ranked[j2 + 1].score) { var t = ranked[j2]; ranked[j2] = ranked[j2 + 1]; ranked[j2 + 1] = t; }
      }
    }
    var active = Math.min(REFS_PER_FRAME, N);
    res.active = active;
    res.sorted = ranked;
    res.NumTotalRefs = Math.min(ranked.length, active);
    res.ref = ranked.slice(0, res.NumTotalRefs).map(function (r) { return r.idx; });
    res.dist = ranked.slice(0, res.NumTotalRefs).map(function (r) { return r.dist; });
    res.appended = [];
    if (o.checkRes && !o.isBridge) {
      for (i = 0; i < N; i++) {
        var sl = slots[i];
        if (sl.valid && sl.oh === RESTRICTED_OH && tlDep(o.tl || 0, sl.tl || 0) && mlDep(o.ml || 0, sl.ml || 0) && (allowed & (1 << i)) && res.NumTotalRefs < active) {
          res.ref.push(i); res.appended.push(i); res.NumTotalRefs++;
        }
      }
    }
    return res;
  }
  // 7.8 — ref: ref_frame_idx, dist: ScoresDistance(정렬 뒤), ohOf(slot) → RefOrderHint
  function pastFuture(ref, dist, ohOf) {
    var r = { NumPastRefs: 0, NumFutureRefs: 0, ClosestPast: -1, ClosestFuture: -1, FurthestFuture: -1, cur: [] };
    for (var i = 0; i < ref.length; i++) {
      var oh = ohOf(ref[i]);
      if (oh === RESTRICTED_OH) { continue; }
      if (dist[i] > 0) {
        r.NumPastRefs++;
        if (r.ClosestPast < 0 || dist[i] < dist[r.ClosestPast]) { r.ClosestPast = i; }
      } else if (dist[i] < 0) {
        r.NumFutureRefs++;
        if (r.FurthestFuture < 0 || ohOf(ref[r.FurthestFuture]) < oh) { r.FurthestFuture = i; }
        if (r.ClosestFuture < 0 || oh < ohOf(ref[r.ClosestFuture])) { r.ClosestFuture = i; }
      } else { r.cur.push(i); }
    }
    r.SkipSegFrame = r.cur.length ? r.cur[0] : r.ClosestPast;
    if (r.SkipSegFrame < 0) { r.SkipSegFrame = 0; }
    return r;
  }
  // choose_primary_secondary_ref_frame + set_primary_ref_frame_and_ctx 앞부분.
  // o: {slots, ref, oh, q(base_q_idx), intraOrSwitch, signal(signal_primary_ref_frame), prf(primary_ref_frame — 신호했을 때), blend(enable_avg_cdf && !avg_cdf_type)}
  function choosePrimary(o) {
    var r = { rows: [] };
    if (o.intraOrSwitch) { r.primary = PRIMARY_REF_NONE; r.secondary = PRIMARY_REF_NONE; r.why = 'FrameIsIntra 또는 SWITCH_FRAME'; }
    else {
      var primary = PRIMARY_REF_NONE, pq = 512, secondary = PRIMARY_REF_NONE, sq = 512, pD = 0, sD = 0, pR = 0, sR = 0;
      var better = function (refDisp, bestDisp, refRatio, bestRatio) {
        var d0 = Math.abs(relDist(o.oh, refDisp)) - refRatio * 2, d1 = Math.abs(relDist(o.oh, bestDisp)) - bestRatio * 2;
        if (d0 < d1) { return 1; }
        if (d0 === d1 && relDist(refDisp, bestDisp) > 0) { return 1; }
        return 0;
      };
      o.ref.forEach(function (idx, i) {
        var s = o.slots[idx], row = { i: i, idx: idx };
        if (s.type !== INTER_FRAME) { row.why = 'RefFrameType이 INTER_FRAME 아님'; }
        else if (!firstSlotWithRef(o.slots, idx)) { row.why = '같은 프레임의 첫 슬롯이 아님'; }
        else if (s.oh === RESTRICTED_OH) { row.why = 'RESTRICTED_OH'; }
        else {
          var q = s.q, d = s.oh, dRatio = floorLog2(s.w * s.h), qpDiff = Math.abs(q - o.q);
          row.qpDiff = qpDiff; row.dRatio = dRatio;
          if (qpDiff < pq || (qpDiff === pq && better(d, pD, dRatio, pR))) {
            secondary = primary; sq = pq; sD = pD; sR = pR; primary = i; pq = qpDiff; pD = d; pR = dRatio; row.got = 'primary';
          } else if (qpDiff < sq || (qpDiff === sq && better(d, sD, dRatio, sR))) {
            secondary = i; sq = qpDiff; sD = d; sR = dRatio; row.got = 'secondary';
          } else { row.got = '—'; }
        }
        r.rows.push(row);
      });
      r.auto = [primary, secondary];
      if (o.signal) {
        if (o.prf === PRIMARY_REF_NONE) { primary = PRIMARY_REF_NONE; secondary = PRIMARY_REF_NONE; }
        else if (o.prf !== primary) { if (secondary === PRIMARY_REF_NONE || secondary === o.prf) { secondary = primary; } primary = o.prf; }
      }
      r.primary = primary; r.secondary = secondary;
    }
    // set_primary_ref_frame_and_ctx
    var prf = o.signal ? o.prf : PRIMARY_REF_CHOOSE, derived = r.primary, dis = o.disable ? 1 : 0;
    if (o.intraOrSwitch) { prf = PRIMARY_REF_NONE; }
    if (prf === PRIMARY_REF_CHOOSE) { prf = derived; }
    if (derived === PRIMARY_REF_NONE || prf === PRIMARY_REF_NONE) { prf = PRIMARY_REF_NONE; derived = PRIMARY_REF_NONE; dis = 1; }
    r.primary_ref_frame = prf; r.DerivedPrimaryRefFrame = derived; r.disable = dis;
    if (prf === PRIMARY_REF_NONE || dis) { r.cdf = 'init_non_coeff_cdfs( ) — 기본 CDF'; }
    else {
      r.cdf = 'load_cdfs( ref_frame_idx[ ' + prf + ' ] = 슬롯 ' + (o.ref[prf] === undefined ? '없음' : o.ref[prf]) + ' )';
      var blendFrame = prf === derived ? r.secondary : derived;
      if (o.blend && blendFrame !== PRIMARY_REF_NONE) { r.cdf += ' → blend_cdfs( 슬롯 ' + o.ref[blendFrame] + ' )'; r.blendFrame = blendFrame; }
    }
    r.prev = derived === PRIMARY_REF_NONE ? 'setup_past_independence( )' : 'load_previous( ) — 슬롯 ' + (o.ref[derived] === undefined ? '없음' : o.ref[derived]) + '의 SavedGmParams';
    return r;
  }
  // "OH/q[@WxH][~m][K][=j]" 목록 — fig-reflist 슬롯. "-"는 빈 슬롯, OH 자리에 "R"이면 제한 슬롯.
  function parseSlots(text) {
    var out = [], errs = [];
    String(text).split(/[,;\n]+/).forEach(function (raw, n) {
      var t = raw.trim();
      if (!t) { return; }
      if (out.length >= NUM_REF_FRAMES) { errs.push('슬롯은 NUM_REF_FRAMES = ' + NUM_REF_FRAMES + '개까지 — 뒤는 버림'); return; }
      if (t === '-') { out.push({ valid: 0, oh: 0, q: 0, w: 1, h: 1, ml: 0, tl: 0, counter: 100 + out.length, type: INTER_FRAME, empty: true }); return; }
      var m = /^(\d+|R)\/(\d+)(?:@(\d+)x(\d+))?(?:~(\d))?(K)?(?:=(\d+))?$/i.exec(t.replace(/\s+/g, ''));
      if (!m) { errs.push('"' + t + '" — 꼴이 맞지 않아 빈 슬롯으로(예: 8/100, R/90, 4/110@960x540, 0/80K, =2)'); out.push({ valid: 0, oh: 0, q: 0, w: 1, h: 1, ml: 0, tl: 0, counter: 100 + out.length, type: INTER_FRAME, empty: true }); return; }
      var s = { valid: 1, oh: m[1].toUpperCase() === 'R' ? RESTRICTED_OH : Number(m[1]), q: clip3(0, 255, Number(m[2])), w: m[3] ? Math.max(1, Number(m[3])) : 1920, h: m[4] ? Math.max(1, Number(m[4])) : 1080,
        ml: m[5] ? Number(m[5]) : 0, tl: 0, type: m[6] ? KEY_FRAME : INTER_FRAME, counter: out.length };
      if (m[7] !== undefined) {
        var j = Number(m[7]);
        if (j < out.length && out[j].valid) { var src = out[j]; s = { valid: 1, oh: src.oh, q: src.q, w: src.w, h: src.h, ml: src.ml, tl: 0, type: src.type, counter: src.counter, dupOf: j }; }
        else { errs.push('"=' + j + '" — 앞쪽 유효 슬롯을 가리켜야 함, 무시'); }
      }
      out.push(s);
    });
    return { slots: out, errs: errs };
  }

  /* ---------- 3. 슬롯·출력 시뮬레이터 (5.18.2 · 7.23 · 7.21) ---------- */

  var OBU = {};
  T.OBU.forEach(function (r) { OBU[r[1]] = r[0]; });
  // 입력 유형 → obu_type 이름 (Table 6.1). inter는 `frame_is_inter`.
  var KIND = {
    CLK: { obu: 'OBU_CLOSED_LOOP_KEY' }, OLK: { obu: 'OBU_OPEN_LOOP_KEY' },
    F: { obu: 'OBU_REGULAR_TILE_GROUP', inter: 1 }, I: { obu: 'OBU_REGULAR_TILE_GROUP', inter: 0 },
    LF: { obu: 'OBU_LEADING_TILE_GROUP', inter: 1 }, LI: { obu: 'OBU_LEADING_TILE_GROUP', inter: 0 },
    TIP: { obu: 'OBU_REGULAR_TIP' }, LTIP: { obu: 'OBU_LEADING_TIP' }, SEF: { obu: 'OBU_REGULAR_SEF' }, LSEF: { obu: 'OBU_LEADING_SEF' },
    SW: { obu: 'OBU_SWITCH' }, RAS: { obu: 'OBU_RAS_FRAME' }, BR: { obu: 'OBU_BRIDGE_FRAME' }
  };
  // 5.18.2의 IsRegular 목록.
  var REGULAR = ['OBU_OPEN_LOOP_KEY', 'OBU_REGULAR_TILE_GROUP', 'OBU_REGULAR_TIP', 'OBU_REGULAR_SEF', 'OBU_SWITCH', 'OBU_RAS_FRAME', 'OBU_BRIDGE_FRAME'];

  function nums(s) { return s.split('.').filter(function (x) { return x !== ''; }).map(Number); }
  // "CLK 0 rfall, F 8 m rf1, …" — 한 프레임 = [+]유형 [LSB] [sN] [rf…] [i|m|n] [ltN] [kA.B] [x] [rA.B] [qN]
  function parseFrames(text) {
    var frames = [], errs = [];
    String(text).split(/[,;\n]+/).forEach(function (raw) {
      var w = raw.trim().split(/\s+/).filter(Boolean);
      if (!w.length) { return; }
      var same = false, ty = w[0].toUpperCase();
      if (ty.charAt(0) === '+') { same = true; ty = ty.slice(1); }
      var kind = KIND[ty];
      if (!kind) { errs.push('알 수 없는 유형 "' + w[0] + '" — 건너뜀'); return; }
      var f = { raw: raw.trim(), type: ty, obu: kind.obu, inter: kind.inter, sameTU: same, lsb: null, slot: null, refresh: null, out: null, lt: -1, k: [], x: 0, refs: null, q: 100 };
      w.slice(1).forEach(function (t0) {
        var t = t0.toLowerCase(), m;
        if (/^\d+$/.test(t)) { f.lsb = Number(t); }
        else if ((m = /^s(\d+)$/.exec(t))) { f.slot = Number(m[1]); }
        else if (t === 'rfall') { f.refresh = 'all'; }
        else if (t === 'rf-') { f.refresh = []; }
        else if ((m = /^rf([\d.]+)$/.exec(t))) { f.refresh = nums(m[1]); }
        else if (t === 'i' || t === 'm' || t === 'n') { f.out = t; }
        else if ((m = /^lt(\d+)$/.exec(t))) { f.lt = Number(m[1]); }
        else if ((m = /^k([\d.]+)$/.exec(t))) { f.k = nums(m[1]); }
        else if (t === 'x') { f.x = 1; }
        else if ((m = /^r([\d.]+)$/.exec(t))) { f.refs = nums(m[1]); }
        else if ((m = /^q(\d+)$/.exec(t))) { f.q = clip3(0, 255, Number(m[1])); }
        else { errs.push('"' + t0 + '" — 모르는 표지라 무시'); }
      });
      if (f.out === null) { f.out = ty === 'OLK' ? 'm' : 'i'; }
      if ((ty === 'SEF' || ty === 'LSEF' || ty === 'BR') && f.slot === null) { errs.push('"' + f.raw + '" — sN(슬롯)이 없어 슬롯 0으로'); f.slot = 0; }
      if (ty !== 'SEF' && ty !== 'LSEF' && ty !== 'BR' && f.lsb === null) { errs.push('"' + f.raw + '" — order_hint가 없어 0으로'); f.lsb = 0; }
      frames.push(f);
    });
    return { frames: frames, errs: errs };
  }

  // o: {N(NumRefFrames), bits(OrderHintBits), mono, ltBits, explicitMap, shortRefresh, frames}
  function simulate(o) {
    var N = o.N, allMask = pow2(N) - 1, bits = o.bits, ltBits = o.ltBits;
    var S = [];
    function empty() { return { written: false, valid: 0, oh: 0, lsbs: 0, type: -1, lt: -1, imp: 0, imm: 0, counter: -1, frame: -1, q: 0, outOrd: 0 }; }
    for (var i = 0; i < NUM_REF_FRAMES; i++) { S.push(empty()); }
    var done = {}, FC = -1, olkEnc = 0, olkRef = 0, olkTU = 0, outOrder = [], steps = [], cur = null, step = null;

    function eligible(i) { var s = S[i]; return s.written && s.imp === 1 && s.valid === 1 && !done[s.counter] && s.oh !== RESTRICTED_OH; }
    function ord(i) { return i < 0 ? cur.oh : S[i].oh; }
    function emit(idx, why) {
      var e;
      if (idx < 0) {
        if (cur.sef) { var sl = S[cur.fts]; e = { oh: cur.oh, content: sl.oh, frame: sl.frame, slot: cur.fts, sef: true, why: why }; }
        else { done[cur.counter] = true; e = { oh: cur.oh, frame: cur.n, why: why }; }
      } else { var s = S[idx]; done[s.counter] = true; e = { oh: s.oh, frame: s.frame, slot: idx, why: why }; }
      e.at = cur ? cur.n : -1;
      step.outs.push(e); outOrder.push(e);
    }
    function implicitOut(target) {
      var made = 0;
      for (var i = 0; i < N; i++) { if (ord(i) === target && eligible(i)) { emit(i, '7.21.3 — 연이은 순서 ' + target); made = 1; } }
      return made;
    }
    function successive(h) { for (var k = 1; k <= N; k++) { if (!implicitOut(h + k)) { break; } } }
    function outputFrameBuffers(refIdx, why) {
      var hint, outIdx;
      while (true) {
        hint = ord(refIdx); outIdx = refIdx;
        for (var i = 0; i < N; i++) { if (eligible(i) && ord(i) < hint) { outIdx = i; hint = ord(i); } }
        if (outIdx === refIdx) { break; }
        emit(outIdx, '7.21.6 — 순서가 더 낮은 implicit 프레임 먼저');
      }
      emit(refIdx, why);
      successive(hint);
    }
    function flush(lim, why) {
      while (true) {
        var oi = -1, oo = -1;
        for (var i = 0; i < NUM_REF_FRAMES; i++) {
          if (eligible(i) && (oi === -1 || S[i].outOrd <= oo) && !(lim && S[i].oh >= olkTU)) { oi = i; oo = S[i].outOrd; }
        }
        if (oi < 0) { break; }
        emit(oi, why);
      }
    }
    function inUse(lt, klist) { for (var j = 0; j < klist.length; j++) { if (lt === klist[j]) { return 1; } } return 0; }
    function mask(list) { var m = 0; (list || []).forEach(function (v) { if (v >= 0 && v < N) { m |= (1 << v); } }); return m; }
    function maskList(m) { var a = []; for (var i = 0; i < N; i++) { if ((m >> i) & 1) { a.push(i); } } return a; }

    o.frames.forEach(function (f, n) {
      step = { n: n, f: f, outs: [], bad: [], notes: [], inval: [] };
      cur = { n: n, sef: false, oh: 0 };
      var first = n === 0 || !f.sameTU;
      var obu = f.obu, clk = obu === 'OBU_CLOSED_LOOP_KEY', olk = obu === 'OBU_OPEN_LOOP_KEY', key = clk || olk;
      var isReg = REGULAR.indexOf(obu) >= 0, isBr = obu === 'OBU_BRIDGE_FRAME', isSef = f.type === 'SEF' || f.type === 'LSEF';
      var leading = ['LF', 'LI', 'LTIP', 'LSEF'].indexOf(f.type) >= 0, sw = obu === 'OBU_SWITCH', ras = obu === 'OBU_RAS_FRAME';
      step.first = first; step.isReg = isReg;
      if (n === 0 && !clk) { step.bad.push('첫 프레임이 CLK가 아님 — coded video sequence는 CLK가 든 temporal unit에서 시작한다(7.3.6)'); }
      if (clk && first) { olkEnc = 0; olkRef = 0; flush(0, 'CLK(TU 첫 프레임) — 새 CVS 앞 flush( 0 )'); }
      if (olkEnc && isReg && first) {
        flush(1, 'OLK 뒤 첫 regular TU — OlkTUOrderHint 앞 프레임 flush( 1 )');
        olkEnc = 0;
        var allowedF = olkRef; olkRef = 0;
        for (i = 0; i < NUM_REF_FRAMES; i++) {
          if (!((allowedF >> i) & 1) && S[i].lt === -1) { if (S[i].valid) { step.inval.push(i); } S[i].valid = 0; }
        }
        if (step.inval.length) { step.notes.push('OLK TU가 갱신하지 않은 short-term 슬롯 ' + step.inval.join(', ') + ' → RefValid 0'); }
      }
      if (isSef) {
        var s = f.slot;
        cur.sef = true; cur.fts = s;
        var derive = f.lsb === null;
        if (s >= N) { step.bad.push('`frame_to_show_map_idx` ' + s + ' ≥ NumRefFrames'); }
        var sl = S[Math.min(s, NUM_REF_FRAMES - 1)];
        if (!sl.written || !sl.valid) { step.bad.push('슬롯 ' + s + '이 비었거나 RefValid 0 — 디코더 모델이 DECODE_EXISTING_FRAME_BUF_EMPTY를 낸다(E.6.2)'); }
        if (derive) {
          cur.oh = sl.oh; step.ohWhy = '`derive_sef_order_hint` = 1 → 슬롯 ' + s + '의 RefOrderHint';
          if (done[sl.counter]) { step.bad.push('derive 1인데 슬롯 ' + s + '의 프레임은 이미 출력됨(6.17.2)'); }
          if (sl.imp || sl.imm) { step.bad.push('derive 1인데 슬롯 ' + s + '의 RefImplicitOutputFrame·RefImmediateOutputFrame이 0이 아님(6.17.2)'); }
        } else {
          var dm = maxDisp(S.slice(0, N), 1), dd = dispOrderHint({ bits: bits, lsb: f.lsb, clk: false, sw: false, maxDisp: dm.maxDisp });
          cur.oh = dd.oh; step.ohWhy = '`sef_order_hint` ' + f.lsb + ' → ' + dd.why; step.disp = dd;
        }
        if (isReg && olkEnc && !first) { olkTU = derive ? sl.oh : cur.oh; }
        step.oh = cur.oh; step.ft = sl.type; step.imm = 1; step.imp = 0; step.rf = 0; step.rfWhy = 'SEF → 0';
        FC++; cur.counter = FC;
        outputFrameBuffers(derive ? s : -1, derive ? 'SEF(derive 1) — 슬롯 ' + s + ' 출력' : 'SEF — 슬롯 ' + s + '의 프레임을 OrderHint ' + cur.oh + '로 다시 출력');
      } else {
        var restricted = (sw || ras) ? f.x : 0, ft;
        if (isBr) { ft = INTER_FRAME; } else if (sw || ras) { ft = SWITCH_FRAME; } else if (f.type === 'TIP' || f.type === 'LTIP') { ft = INTER_FRAME; }
        else if (key) { ft = KEY_FRAME; } else { ft = f.inter ? INTER_FRAME : INTRA_ONLY_FRAME; }
        if (f.x && !(sw || ras)) { step.notes.push('x(제한)는 SW·RAS에만 — 무시'); }
        var lt = -1;
        if (ft === KEY_FRAME && f.lt >= 0) {
          if (!ltBits) { step.notes.push('`long_term_frame_id_bits` = 0이라 long-term id를 붙일 수 없음 — 무시'); }
          else if (f.lt + 1 > pow2(ltBits) - 1) { step.bad.push('`long_term_id_plus_1` ' + (f.lt + 1) + '이 ' + ltBits + '비트에 들지 않음'); }
          else { lt = f.lt; }
        } else if (f.lt >= 0) { step.notes.push('long-term id는 키 프레임에만(5.18.2) — 무시'); }
        var klist = ((ras || olk) && ltBits) ? f.k.slice(0, 7) : [];
        if (f.k.length && !((ras || olk) && ltBits)) { step.notes.push('`ref_long_term_id`는 RAS·OLK이고 `long_term_frame_id_bits` > 0일 때만 — 무시'); }
        klist.forEach(function (v) { if (v === pow2(ltBits) - 1) { step.bad.push('`ref_long_term_id` ' + v + ' = ( 1 << ' + ltBits + ' ) − 1 금지(6.17.2)'); } });
        if (ft === SWITCH_FRAME && restricted) {
          for (i = 0; i < NUM_REF_FRAMES; i++) {
            if (eligible(i)) { outputFrameBuffers(i, '제한 스위치 — 대기 중이던 implicit 프레임 출력'); }
            S[i].oh = RESTRICTED_OH;
          }
          step.notes.push('`restricted_prediction_switch` = 1 → 모든 슬롯의 RefOrderHint = RESTRICTED_OH');
        }
        var intra = ft === KEY_FRAME || ft === INTRA_ONLY_FRAME;
        var imm = (isBr || olk) ? 0 : (f.out === 'i' ? 1 : 0);
        var imp = (isBr || imm || o.mono) ? 0 : (f.out === 'm' ? 1 : 0);
        if (olk && f.out === 'i') { step.notes.push('OLK는 `immediate_output_frame`을 읽지 않고 0'); }
        if (f.out === 'm' && o.mono && !isBr) { step.notes.push('`monotonic_output_order_flag` = 1이면 `implicit_output_frame`을 읽지 않고 0'); }
        var lsbs, oh;
        if (isBr) {
          var bs = S[f.slot];
          if (!bs.written || !bs.valid) { step.bad.push('bridge 슬롯 ' + f.slot + '이 비었거나 RefValid 0'); }
          lsbs = bs.lsbs; oh = bs.oh; step.ohWhy = 'bridge — 슬롯 ' + f.slot + '의 RefOrderHint를 물려받음';
        } else {
          var lsb = f.lsb;
          if (lsb > pow2(bits) - 1) { step.notes.push('order_hint ' + lsb + '이 ' + bits + '비트 밖 — ' + (lsb % pow2(bits)) + '로'); lsb = lsb % pow2(bits); }
          lsbs = lsb;
          var md = maxDisp(S.slice(0, N), 1), d2 = dispOrderHint({ bits: bits, lsb: lsb, clk: clk, sw: ft === SWITCH_FRAME && restricted, maxDisp: md.maxDisp });
          oh = d2.oh; step.disp = d2; step.ohWhy = d2.why;
          if (d2.over) { step.bad.push('OrderHint ≥ 2^' + (DISPLAY_ORDER_HINT_BITS - 1) + '(5.18.2)'); }
        }
        if (ltBits > 0 && (olk || (ras && !restricted)) && oh >= pow2(bits)) { step.bad.push('long-term을 쓰는 시퀀스에서 ' + f.type + '의 OrderHint ' + oh + ' ≥ 2^' + bits + '(7.4.4 · 7.4.5)'); }
        cur.oh = oh;
        var rf, rfWhy;
        if (ft === KEY_FRAME) {
          if (clk) { rf = allMask; rfWhy = 'CLK · `max_mlayer_id` 0 → allFrames'; if (f.refresh && f.refresh !== 'all') { step.notes.push('CLK(한 층)는 refresh를 읽지 않음 — 모든 슬롯'); } }
          else if (o.shortRefresh) { var one = (f.refresh && f.refresh !== 'all' && f.refresh.length) ? f.refresh[0] : 0; rf = mask([one]); rfWhy = '`frame_to_refresh` ' + one; }
          else { rf = f.refresh === 'all' ? allMask : mask(f.refresh); rfWhy = '`refresh_frame_flags` 읽음'; }
          if (clk && first) {
            for (i = 0; i < N; i++) { if (S[i].valid) { step.inval.push(i); } S[i].valid = 0; }
            step.notes.push('CLK(TU 첫 프레임) → 모든 슬롯 RefValid 0');
          }
          if (clk) { olkEnc = 0; olkRef = 0; }
          if (olk) { olkEnc = 1; olkRef = rf; if (imp) { olkTU = oh; } }
        } else if (isBr && f.refresh === null) { rf = mask([f.slot]); rfWhy = '`bridge_frame_overwrite_flag` 0 → 1 << ' + f.slot; }
        else if (ras) {
          rf = 0;
          for (i = 0; i < N; i++) { if (!S[i].valid || !inUse(S[i].lt, klist)) { rf |= (1 << i); } }
          rfWhy = 'RAS(한 층) — RefValid 0이거나 `ref_long_term_id`에 없는 슬롯 모두';
          if (f.refresh !== null) { step.notes.push('RAS(한 층)는 refresh를 읽지 않음 — 입력 무시'); }
        } else if (ft === SWITCH_FRAME) { rf = f.refresh === 'all' ? allMask : mask(f.refresh); rfWhy = '스위치 — `refresh_frame_flags` 읽음'; }
        else if (o.shortRefresh) {
          var list0 = f.refresh === 'all' ? range(0, N - 1) : (f.refresh || []);
          if (list0.length > 1) { step.notes.push('짧은 형식은 슬롯 하나만 — ' + list0[0] + '만 씀'); }
          rf = list0.length ? mask([list0[0]]) : 0; rfWhy = list0.length ? '`has_refresh_frame_flags` 1 → `frame_to_refresh` ' + list0[0] : '`has_refresh_frame_flags` 0 → 0';
        } else { rf = f.refresh === 'all' ? allMask : mask(f.refresh); rfWhy = '`refresh_frame_flags` 읽음'; }
        var allowed = -1;
        if (isReg && olkEnc && !first) { allowed = olkRef; olkRef |= rf; if (imm || imp) { olkTU = oh; } step.notes.push('OLK와 같은 TU — AllowedFrames = 슬롯 ' + (maskList(allowed).join(', ') || '없음')); }
        if (ft === INTRA_ONLY_FRAME && N > 1 && rf === allMask) { step.bad.push('INTRA_ONLY_FRAME이 모든 슬롯을 refresh(6.17.2)'); }
        if (leading && (rf & olkRef)) { step.bad.push('leading 프레임이 OLK TU가 갱신한 슬롯을 덮음(6.17.2)'); }
        if (!imm && rf === 0) { step.bad.push('`immediate_output_frame` 0인데 `refresh_frame_flags` 0(6.17.2)'); }
        step.oh = oh; step.lsbs = lsbs; step.ft = ft; step.imm = imm; step.imp = imp; step.rf = rf; step.rfWhy = rfWhy; step.lt = lt;
        if (!intra) {
          var explicit = (ft === SWITCH_FRAME || isBr) ? 1 : ((o.explicitMap && f.refs) ? 1 : 0), ref = [], dist = [];
          if (f.refs && !o.explicitMap && !(ft === SWITCH_FRAME || isBr)) { step.notes.push('`explicit_ref_frame_map` 0 — r 목록 무시, 7.7로 고름'); }
          if (isBr) { ref = [f.slot]; step.refHow = 'bridge — NumTotalRefs 1'; }
          else if (explicit) {
            ref = (f.refs || []).slice(0, Math.min(REFS_PER_FRAME, N));
            if ((f.refs || []).length > Math.min(REFS_PER_FRAME, N)) { step.bad.push('`num_total_refs` > ActiveNumRefFrames(6.17.2)'); }
            if (!f.refs) { step.notes.push('스위치·RAS는 명시 목록 — r 표지가 없어 참조 0개'); }
            step.refHow = '명시 — `ref_frame_idx`';
          } else {
            var g = getRefFrames({ slots: S.map(function (x) { return { valid: x.valid, oh: x.oh, q: x.q, w: 64, h: 64, ml: 0, tl: 0, counter: x.counter, type: x.type }; }),
              N: N, oh: oh, W: 64, H: 64, ml: 0, tl: 0, allowed: allowed, checkRes: 1, isBridge: false });
            ref = g.ref; step.g = g; step.refHow = '7.7 — 점수 순';
          }
          ref.forEach(function (idx) {
            if (idx >= N || !S[idx].written || !S[idx].valid) { step.bad.push('`ref_frame_idx`가 RefValid 0인 슬롯 ' + idx + '을 가리킴(6.17.2)'); }
            else if (ras && !inUse(S[idx].lt, klist)) { step.bad.push('RAS가 `ref_long_term_id`에 없는 슬롯 ' + idx + '을 참조(6.17.2)'); }
          });
          dist = step.g ? step.g.dist.concat(step.g.appended.map(function () { return 0; })) : ref.map(function (idx) { return relDist(oh, S[Math.min(idx, NUM_REF_FRAMES - 1)].oh); });
          step.ref = ref.map(function (idx, k) { var x = S[Math.min(idx, NUM_REF_FRAMES - 1)]; return { slot: idx, oh: x.oh, dist: dist[k] }; });
          step.pf = pastFuture(ref, dist, function (idx) { return S[Math.min(idx, NUM_REF_FRAMES - 1)].oh; });
          if ((f.type === 'TIP' || f.type === 'LTIP') && ref.length < 2) { step.bad.push('TIP 프레임은 NumTotalRefs ≥ 2가 있어야 TIP_FRAME_AS_OUTPUT이 된다(5.18.2 · 6.17.2)'); }
        }
        // 7.2 → 7.23
        FC++; cur.counter = FC;
        var firstW = 1, wrote = [];
        for (i = 0; i < NUM_REF_FRAMES; i++) {
          if ((rf >> i) & 1) {
            if (eligible(i)) { outputFrameBuffers(i, '7.23 — 슬롯 ' + i + '을 덮기 전에 대기 프레임 출력'); }
            S[i] = { written: true, valid: (ft === KEY_FRAME || ft === SWITCH_FRAME) ? firstW : 1, oh: oh, lsbs: lsbs, type: ft, lt: lt, imp: imp, imm: imm, counter: FC, frame: n, q: f.q, outOrd: oh };
            wrote.push(i);
            firstW = 0;
          }
        }
        step.wrote = wrote;
        if ((ft === KEY_FRAME || ft === SWITCH_FRAME) && wrote.length > 1) { step.notes.push(FT_NAME[ft] + '는 처음 갱신한 슬롯 ' + wrote[0] + '만 RefValid 1(7.23)'); }
        if (imm && !done[FC]) { outputFrameBuffers(-1, '복호 즉시 출력(immediate)'); }
      }
      step.slots = S.slice(0, N).map(function (x, k) { return { written: x.written, valid: x.valid, oh: x.oh, frame: x.frame, pend: eligible(k), lt: x.lt, isNew: step.wrote && step.wrote.indexOf(k) >= 0 }; });
      steps.push(step);
    });
    step = { n: o.frames.length, end: true, outs: [], bad: [], notes: [], inval: [] };
    cur = { n: o.frames.length, sef: false, oh: 0 };
    flush(0, '끝 — 모든 OBU를 복호한 뒤 flush( 0 )(7.1)');
    return { steps: steps, end: step, outOrder: outOrder };
  }

  /* ---------- 4. 참조 크기 (6.17.2 · 7.7 · 7.13.3.17 · 5.18.4.2) ---------- */

  function scaleOf(W, H, rw, rh) {
    var xScale = tdiv(rw * pow2(REF_SCALE_SHIFT) + tdiv(W, 2), W), yScale = tdiv(rh * pow2(REF_SCALE_SHIFT) + tdiv(H, 2), H);
    var sh = REF_SCALE_SHIFT - SCALE_SUBPEL_BITS;
    var r2 = function (x, n) { return x >= 0 ? Math.floor((x + pow2(n - 1)) / pow2(n)) : -Math.floor((-x + pow2(n - 1)) / pow2(n)); };
    return { xScale: xScale, yScale: yScale, stepX: r2(xScale, sh), stepY: r2(yScale, sh), scaled: xScale !== pow2(REF_SCALE_SHIFT) || yScale !== pow2(REF_SCALE_SHIFT) };
  }
  // o: {W, H, refs:[{w,h}], mode: 'size'|'found'|'bridge', found(1차 목록 순번), bw, bh(bridge 목표), br(bridge가 가리키는 참조 순번)}
  function sizeCheck(o) {
    var r = { W: o.W, H: o.H, how: '`frame_width_minus_1`·`frame_height_minus_1`(또는 MFH 크기)' };
    if (o.mode === 'found' && o.refs.length) {
      var k = clip3(0, o.refs.length - 1, o.found);
      r.W = o.refs[k].w; r.H = o.refs[k].h; r.how = '`found_ref` = 1인 참조 ' + k + '의 RefFrameWidth·RefFrameHeight';
    } else if (o.mode === 'bridge' && o.refs.length) {
      var b = clip3(0, o.refs.length - 1, o.br);
      r.W = Math.min(o.refs[b].w, o.bw); r.H = Math.min(o.refs[b].h, o.bh);
      r.how = 'bridge — Min( RefFrameWidth, ' + o.bw + ' ) × Min( RefFrameHeight, ' + o.bh + ' )'; r.refs = [b];
    }
    r.rows = o.refs.map(function (s, i) {
      var ok = 2 * r.W >= s.w && 2 * r.H >= s.h && r.W <= 16 * s.w && r.H <= 16 * s.h;
      var sc = scaleOf(r.W, r.H, s.w, s.h);
      return { i: i, w: s.w, h: s.h, ok: ok, sc: sc, conds: [2 * r.W >= s.w, 2 * r.H >= s.h, r.W <= 16 * s.w, r.H <= 16 * s.h] };
    });
    r.allOk = r.rows.every(function (x) { return x.ok; });
    return r;
  }
  function parseSizes(text) {
    var out = [], errs = [];
    String(text).split(/[,;\s]+/).filter(Boolean).forEach(function (t) {
      var m = /^(\d+)x(\d+)$/i.exec(t);
      if (!m) { errs.push('"' + t + '" — 폭x높이 꼴이 아님'); return; }
      out.push({ w: clip3(16, 65536, Number(m[1])), h: clip3(16, 65536, Number(m[2])) });
    });
    if (out.length > REFS_PER_FRAME) { errs.push('참조는 REFS_PER_FRAME = ' + REFS_PER_FRAME + '개까지'); out = out.slice(0, REFS_PER_FRAME); }
    return { refs: out, errs: errs };
  }

  /* ---------- 5. BRU 영역 검사 (7.2 bru_region_valid) ---------- */

  var BRU_CH = { '.': 0, 's': 1, 'a': 2 };
  function parseBru(text) {
    var rows = String(text).split(/[\/\n|]+/).map(function (r) { return r.replace(/\s+/g, '').toLowerCase(); }).filter(Boolean);
    var w = 0;
    rows.forEach(function (r) { w = Math.max(w, r.length); });
    w = Math.min(w, 16);
    var g = rows.slice(0, 12).map(function (r) {
      var a = [];
      for (var c = 0; c < w; c++) { a.push(BRU_CH[r.charAt(c)] !== undefined ? BRU_CH[r.charAt(c)] : 0); }
      return a;
    });
    if (!g.length) { g = [[0]]; }
    return g;
  }
  function bruText(g) { return g.map(function (r) { return r.map(function (v) { return '.sA'.charAt(v); }).join(''); }).join(' / '); }
  // g[r][c] = bru_mode(0 INACTIVE · 1 SUPPORT · 2 ACTIVE), 슈퍼블록 단위.
  function bruValid(g) {
    var sbRows = g.length, sbCols = g[0].length, R = [], num = 0;
    for (var r = 0; r < sbRows; r++) {
      for (var c = 0; c < sbCols; c++) {
        if (g[r][c] === 2) { R.push({ left: c - 1, right: c + 1, top: r - 1, bottom: r + 1, active: 1, seeds: [[r, c]] }); num++; }
      }
    }
    var changed = 1, merges = 0;
    while (changed) {
      changed = 0;
      for (var a = 0; a < num; a++) {
        for (var b = a + 1; b < num; b++) {
          var A = R[a], B = R[b];
          if (A.active && B.active && !(A.right < B.left || B.right < A.left || A.bottom < B.top || B.bottom < A.top)) {
            A.left = Math.min(A.left, B.left); A.right = Math.max(A.right, B.right); A.top = Math.min(A.top, B.top); A.bottom = Math.max(A.bottom, B.bottom);
            A.seeds = A.seeds.concat(B.seeds); B.active = 0; changed = 1; merges++;
          }
        }
      }
    }
    var res = { rects: R.filter(function (x) { return x.active; }), ok: 1, fail: null, merges: merges };
    outer:
    for (a = 0; a < num; a++) {
      if (!R[a].active) { continue; }
      for (r = R[a].top; r <= R[a].bottom; r++) {
        for (c = R[a].left; c <= R[a].right; c++) {
          if (r >= 0 && r < sbRows && c >= 0 && c < sbCols) {
            if (g[r][c] === 0) { res.ok = 0; res.fail = { r: r, c: c, why: '사각형 안에 BRU_INACTIVE' }; break outer; }
            if ((r === R[a].top || r === R[a].bottom || c === R[a].left || c === R[a].right) && g[r][c] !== 1) {
              res.ok = 0; res.fail = { r: r, c: c, why: '사각형 테두리가 BRU_SUPPORT가 아님' }; break outer;
            }
          }
        }
      }
    }
    res.count = [0, 0, 0];
    g.forEach(function (row) { row.forEach(function (v) { res.count[v]++; }); });
    return res;
  }

  /* ---------- 6. MaxLevelRefFrames (A.4) ---------- */

  function levelRow(idx) { for (var i = 0; i < T.LEVELS.length; i++) { if (T.LEVELS[i][0] === idx) { return T.LEVELS[i]; } } return null; }
  // o: {level(LevelIdx, 31 = 최대 파라미터), w, h(max_frame_*), explicit(explicit_num_ref_frames), nrf(num_ref_frames_minus_1 + 1), dc2(0 없음 · 1 CLK·한 층에서만 · 2 그 밖)}
  function maxLevelRef(o) {
    var r = { NumRefFrames: o.explicit ? o.nrf : 8 };
    r.pool = r.NumRefFrames + 2; r.initDelay = (r.NumRefFrames + 1) + 1;
    if (o.level === 31) { r.na = true; return r; }
    var row = levelRow(o.level);
    r.row = row; r.MaxPicSize = row[2]; r.MaxHV = row[3];
    var area = o.w * o.h, cap = 8 * pow2(o.explicit ? 1 : 0);
    var base = tdiv(8 * row[2], area);
    r.lower = o.dc2 === 2;
    r.value = Math.min(r.lower ? base - 1 : base, cap);
    r.base = base; r.cap = cap; r.area = area;
    r.checks = [
      ['NumRefFrames ≤ MaxLevelRefFrames', r.NumRefFrames + ' ≤ ' + r.value, r.NumRefFrames <= r.value],
      ['FrameWidth × FrameHeight ≤ MaxPicSize (최대 크기로)', area + ' ≤ ' + row[2], area <= row[2]],
      ['FrameWidth ≤ MaxHSize', o.w + ' ≤ ' + row[3], o.w <= row[3]],
      ['FrameHeight ≤ MaxVSize', o.h + ' ≤ ' + row[3], o.h <= row[3]],
      ['FrameWidth · FrameHeight ≥ 16', o.w + ' · ' + o.h, o.w >= 16 && o.h >= 16]
    ];
    return r;
  }

  var calc = {
    relDist: relDist, maxDisp: maxDisp, dispOrderHint: dispOrderHint, parseHints: parseHints, getRefFrames: getRefFrames, pastFuture: pastFuture,
    choosePrimary: choosePrimary, parseSlots: parseSlots, parseFrames: parseFrames, simulate: simulate, scaleOf: scaleOf, sizeCheck: sizeCheck,
    parseSizes: parseSizes, parseBru: parseBru, bruText: bruText, bruValid: bruValid, maxLevelRef: maxLevelRef, floorLog2: floorLog2, T: T
  };

  /* ---------- 근거 칩 ---------- */

  var FH = 'Frame header info syntax', FHS = 'Frame header info semantics', GRD = 'Get relative distance function', GRF = 'Get ref frames process';
  var PF = 'Get past future cur ref lists process', RFU = 'Reference frame update process', OUT = 'Output process', OSF = 'Output successive frames process';
  var OIF = 'Output implicit output frame process', FLU = 'Flush implicit output frames process', OFB = 'Output frame buffers process', WR = 'Decode frame wrapup process';
  var SINC = 'Sequence inter config syntax', SINCS = 'Sequence inter config semantics', FSR = 'Frame size with refs syntax', FSRS = 'Frame size with refs semantics';
  var FSB = 'Frame size with bridge syntax', MVS = 'Motion vector scaling process', RMM = 'Read motion mode syntax', LV = 'Levels', DMF = 'Decoder model functions';
  var DMD = 'Decoder model definitions', SYM = 'Symbols', GOBU = 'General OBU syntax', GFH = 'General frame header syntax', ORA = 'Open Random Access', RAS = 'Random Access Switch';
  var TGO = 'Tile group OBU syntax', DT = 'Decode tile syntax', MI = 'Mode info syntax', BRUM = 'BRU mode info syntax', DTS = 'Decode tile semantics', IIP = 'Intermediate output preparation process';
  var R = {
    oh: [['5.18.2', FH, 3438, 'order_hint'], ['5.18.2', FH, 3440, 'get_disp_order_hint'], ['5.18.2', FH, 3930, 'OBU_CLOSED_LOOP_KEY'], ['5.18.2', FH, 3935, 'get_max_disp_order_hint'],
      ['5.18.2', FH, 3937, 'offset'], ['5.18.2', FH, 3939, 'dispOrderHint'], ['5.18.2', FH, 3954, 'RefImplicitOutputFrame'], ['5.18.2', FH, 3963, 'DISPLAY_ORDER_HINT_BITS'],
      ['5.18.3.1', GRD, 4099, 'RESTRICTED_OH'], ['5.18.3.1', GRD, 4106, 'Clip3'], ['5.4.6', SINC, 1777, 'OrderHintBits']],
    slots: [['5.18.2', FH, 3272, 'startCVS'], ['5.18.2', FH, 3280, 'OlkEncountered'], ['5.18.2', FH, 3289, 'RefLongTermId'], ['5.18.2', FH, 3392, 'RESTRICTED_OH'],
      ['5.18.2', FH, 3469, 'allFrames'], ['5.18.2', FH, 3479, 'RefValid'], ['5.18.2', FH, 3490, 'OlkRefresh'], ['5.18.2', FH, 3496, 'bridge_frame_ref_idx'],
      ['5.18.2', FH, 3500, 'long_term_id_in_use'], ['5.18.2', FH, 3509, 'has_refresh_frame_flags'], ['5.18.2', FH, 3524, 'AllowedFrames'],
      ['7.23', RFU, 26391, 'is_frame_eligible_for_output'], ['7.23', RFU, 26392, 'RefValid'], ['6.17.2', FHS, 13236, 'OlkRefresh'], ['6.17.2', FHS, 13242, 'refresh_frame_flags']],
    out: [['7.2', WR, 15415, 'derive_sef_order_hint'], ['7.2', WR, 15416, 'immediate_output_frame'], ['7.21.6', OFB, 25641, 'output_ordering'], ['7.21.3', OSF, 25560, 'madeOutput'],
      ['7.21.4', OIF, 25585, 'RefImplicitOutputFrame'], ['7.21.4', OIF, 25588, 'ShowExistingFrame'], ['7.21.4', OIF, 25594, 'only eligible to be output once'],
      ['7.21.5', FLU, 25614, 'OlkTUOrderHint'], ['7.21.1', OUT, 25481, 'mixedOutput'], ['7.1', 'General decoding process', 15366, 'flush implicit output frames']],
    reflist: [['7.7', GRF, 16049, 'first_slot_with_ref'], ['7.7', GRF, 16051, 'AllowedFrames'], ['7.7', GRF, 16054, 'valid_ref_frame_size'], ['7.7', GRF, 16103, 'tDist'],
      ['7.7', GRF, 16105, 'DIST_WEIGHT_BITS'], ['7.7', GRF, 16107, 'Dist_Score_Lookup'], ['7.7', GRF, 16111, 'refRatio'], ['7.7', GRF, 16112, 'new_score_or_dist'],
      ['7.7', GRF, 16159, 'qThresh'], ['7.7', GRF, 16162, '0x7fffffff'], ['7.7', GRF, 16212, 'NumTotalRefs'], ['7.7', GRF, 16258, 'ref_frame_idx'],
      ['7.8', PF, 16283, 'ClosestPast'], ['7.8', PF, 16293, 'ClosestFuture'], ['7.8', PF, 16304, 'SkipSegFrame'], ['5.18.2', FH, 3552, 'get_ref_frames( 0 )'], ['5.18.2', FH, 3570, 'get_ref_frames( 1 )']],
    primary: [['5.18.2', FH, 3444, 'signal_primary_ref_frame'], ['5.18.2', FH, 3451, 'PRIMARY_REF_CHOOSE'], ['5.18.2', FH, 3972, 'DerivedPrimaryRefFrame'], ['5.18.2', FH, 3978, 'disable_cross_frame_cdf_init'],
      ['5.18.2', FH, 3987, 'load_cdfs'], ['5.18.2', FH, 3994, 'blend_cdfs'], ['5.18.2', FH, 4001, 'load_previous'], ['5.18.2', FH, 4023, 'INTER_FRAME'],
      ['5.18.2', FH, 4028, 'qpDiff'], ['5.18.2', FH, 4050, 'signal_primary_ref_frame'], ['5.18.2', FH, 4066, 'd0']],
    scale: [['6.17.2', FHS, 13290, 'FrameWidth'], ['6.17.2', FHS, 13293, 'FrameHeight'], ['7.7', GRF, 16085, 'FrameWidth'], ['5.18.4.3', FSR, 4228, 'RefFrameWidth'],
      ['6.17.4.3', FSRS, 13683, 'RESTRICTED_OH'], ['5.18.4.2', FSB, 4213, 'Min'], ['7.13.3.17', MVS, 21099, 'xScale'], ['7.13.3.17', MVS, 21140, 'stepX'],
      ['5.20.7.14', RMM, 8711, 'noScale']],
    bru: [['5.18.2', FH, 3575, 'use_bru'], ['5.18.2', FH, 3579, 'bru_inactive'], ['5.19', TGO, 5586, 'bru_tile_active'], ['5.20.2.1', DT, 5685, 'bru_mode'],
      ['5.20.2.1', DT, 5687, 'BRU_INACTIVE'], ['5.20.5.1', MI, 6875, 'bru_mode_info'], ['5.20.5.2', BRUM, 6894, 'bru_ref'], ['7.2', WR, 15407, 'bru_region_valid'],
      ['7.2', WR, 15430, 'BRU_ACTIVE'], ['7.2', WR, 15474, 'BRU_SUPPORT'], ['7.2', WR, 15487, 'merges rectangles'], ['6.17.2', FHS, 13262, 'RefOrderHint'], ['6.17.2', FHS, 13268, 'refresh_frame_flags']],
    maxref: [['A.4', LV, 28948, 'MaxLevelRefFrames'], ['A.4', LV, 28950, 'max_mlayer_id'], ['A.4', LV, 28951, 'OBU_CLOSED_LOOP_KEY'], ['A.4', LV, 28953, 'MaxLevelRefFrames'],
      ['A.4', LV, 28909, 'DecodeCount'], ['A.4', LV, 28974, 'MaxLevelRefFrames'], ['A.4', LV, 28959, 'MaxPicSize'], ['5.4.6', SINC, 1793, 'NumRefFrames = 8'],
      ['E.3', DMD, 29388, 'BufferPool'], ['E.6.2', DMF, 29706, 'NumRefFrames + 2'], ['6.4.1', 'General sequence header OBU semantics', 11325, 'NumRefFrames + 1'],
      ['E.5.7', 'Frame presentation timing', 29627, 'InitialDisplayDelay']],
    flow: [['5.2.1', GOBU, 1343, 'FirstPictureInTU'], ['5.18.2', FH, 3278, 'flush_implicit_output_frames'], ['5.18.2', FH, 3440, 'get_disp_order_hint'], ['5.18.2', FH, 3475, 'refresh_frame_flags'],
      ['5.18.2', FH, 3552, 'get_ref_frames'], ['5.18.2', FH, 3588, 'get_past_future_cur_ref_lists'], ['5.18.2', FH, 3828, 'set_primary_ref_frame_and_ctx'], ['5.18.2', FH, 3837, 'load_previous_segment_ids'],
      ['5.18.1', GFH, 3234, 'decode_frame_wrapup'], ['7.2', WR, 15411, 'reference frame update'], ['7.2', WR, 15415, 'output frame buffers'], ['7.21.6', OFB, 25669, 'output successive frames']],
    sef: [['5.18.2', FH, 3335, 'frame_to_show_map_idx'], ['5.18.2', FH, 3336, 'derive_sef_order_hint'], ['5.18.2', FH, 3342, 'RefOrderHint'], ['6.17.2', FHS, 13147, 'derive_sef_order_hint'], ['7.21.1', OUT, 25483, 'frame_to_show_map_idx']],
    ra: [['7.4.4', ORA, 15872, 'leading frames are discarded'], ['7.4.5', RAS, 15932, 'first refreshed reference frame buffer'], ['5.18.2', FH, 3381, 'num_key_ref_frames'], ['5.18.2', FH, 3375, 'long_term_id_plus_1']],
    grain: [['7.21.2', IIP, 25530, 'load_grain_params'], ['7.2', WR, 15409, 'save_grain_params']]
  };

  /* ---------- 그리기 도우미 ---------- */

  function F() { return window.InterFig; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function opts(list) { return list.map(function (v) { return { value: v, label: String(v) }; }); }
  function pick1(v, list) { v = Number(v); return list.indexOf(v) >= 0 ? v : list[0]; }
  var YN = [{ value: 1, label: '1' }, { value: 0, label: '0' }];
  function chips(kit, a) { return '<div class="if-chips">' + kit.chipsHTML(a) + '</div>'; }
  function note(kit, s) { return '<p class="if-note">' + kit.fmt(s) + '</p>'; }
  function copyP(p) { var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); return q; }
  function withDefaults(eng) { eng.presets.forEach(function (ps) { var d = eng.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; }); }
  function legend(items) {
    return '<p class="bt-legend">' + items.map(function (it) { return '<span class="bt-lg">' + (it[0] ? '<span class="bt-key ' + it[0] + '"></span>' : '') + it[1] + '</span>'; }).join('') + '</p>';
  }
  function list(kit, title, items, cls) {
    if (!items.length) { return ''; }
    return '<div class="rf-msgs' + (cls ? ' ' + cls : '') + '"><p class="rf-mh">' + kit.fmt(title) + '</p><ul>' + items.map(function (s) { return '<li>' + kit.fmt(s) + '</li>'; }).join('') + '</ul></div>';
  }
  function wrap(h) { return h.replace('<table class="xf-grid', '<table class="xf-grid rf-wrap'); }
  function verdict(ok) { return ok ? '✓ 만족' : '✗ 어김'; }
  function ohText(v) { return v === RESTRICTED_OH ? 'R' : String(v); }
  function sp(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

  /* ---------- 그림 1. OrderHint 계산기 ---------- */

  var ohEngine = {
    side: true,
    defaults: function () { return { bits: 4, kind: 'other', hints: '8m, 4m, 12m, 6i', lsb: 2, ra: '14', rb: 'R' }; },
    normalize: function (p) {
      var q = copyP(p);
      q.bits = pick1(p.bits, range(1, 16));
      q.kind = ['other', 'clk', 'sw'].indexOf(p.kind) >= 0 ? p.kind : 'other';
      var h = parseHints(p.hints);
      q.S = h.slots; q.errs = h.errs;
      q.lsb = int(p.lsb, 0, pow2(q.bits) - 1);
      q.ra = String(p.ra).trim().toUpperCase() === 'R' ? 'R' : String(int(p.ra, 0, pow2(DISPLAY_ORDER_HINT_BITS) - 1));
      q.rb = String(p.rb).trim().toUpperCase() === 'R' ? 'R' : String(int(p.rb, 0, pow2(DISPLAY_ORDER_HINT_BITS) - 1));
      return q;
    },
    controls: function (p) {
      return [
        { key: 'bits', label: 'OrderHintBits (`order_hint_bits_minus_1` + 1)', value: p.bits, options: opts(range(1, 16)), note: 'LSB는 0..' + (pow2(p.bits) - 1) },
        { key: 'kind', label: '현재 프레임', value: p.kind, options: [{ value: 'other', label: '그 밖(일반·OLK·RAS 등)' }, { value: 'clk', label: 'CLK' }, { value: 'sw', label: '스위치·RAS + `restricted_prediction_switch` 1' }] },
        { key: 'hints', label: '유효 슬롯의 RefOrderHint — 값 뒤 m(implicit)·i(immediate)·n(출력 없음), R(제한)', type: 'text', value: p.hints, note: 'n 슬롯은 maxDisp에서 빠지고, R(−1)은 최대값을 바꾸지 못한다' },
        { key: 'lsb', label: '`order_hint` (OrderHintLsbs)', type: 'number', value: p.lsb, min: 0, max: pow2(p.bits) - 1 },
        { key: 'ra', label: 'get_relative_dist의 a (R = 제한)', type: 'text', value: p.ra, group: '거리 함수' },
        { key: 'rb', label: 'get_relative_dist의 b', type: 'text', value: p.rb }
      ];
    },
    render: function (p, kit, ctx) {
      var md = maxDisp(p.S, 1), d = dispOrderHint({ bits: p.bits, lsb: p.lsb, clk: p.kind === 'clk', sw: p.kind === 'sw', maxDisp: md.maxDisp });
      var a = p.ra === 'R' ? RESTRICTED_OH : Number(p.ra), b = p.rb === 'R' ? RESTRICTED_OH : Number(p.rb), rd = relDist(a, b);
      var h = this.line(p, d, ctx);
      h += F().kvTable([
        ['maxDisp (get_max_disp_order_hint( 1 ))', md.maxDisp + (md.used.length ? ' — 쓴 값 ' + md.used.map(function (i) { return ohText(p.S[i].oh); }).join(', ') : ' — 쓸 슬롯 없음(0)')],
        ['2^OrderHintBits / 2', String(d.half)],
        ['OrderHint', d.oh + ' — ' + d.why],
        ['다시 말해', d.direct ? 'LSB 값 그대로 쓴다(펼치지 않음)' : 'maxDisp − ' + d.half + ' = ' + (md.maxDisp - d.half) + '보다 큰 0 이상의 값 가운데 LSB가 ' + p.lsb + '인 가장 작은 값'],
        ['get_relative_dist( ' + p.ra + ', ' + p.rb + ' )', rd + (a === RESTRICTED_OH || b === RESTRICTED_OH ? ' — RESTRICTED_OH 규칙' : (Math.abs(a - b) > 127 ? ' — 차 ' + (a - b) + '를 ±127로 자름' : ' — 차 그대로'))]
      ], kit);
      h += list(kit, '입력', p.errs, 'warn');
      if (d.over) { h += list(kit, '규격 제약', ['OrderHint가 2^' + (DISPLAY_ORDER_HINT_BITS - 1) + ' 이상 — 5.18.2가 금한다'], 'bad'); }
      h += note(kit, 'OrderHint는 LSB가 아니라 펼친 값이다. 슬롯에는 이 값(RefOrderHint)과 LSB(RefOrderHintLsbs)가 함께 저장되고, 참조 거리·점수·출력 순서는 모두 펼친 값으로 계산한다.');
      return h + chips(kit, R.oh);
    },
    line: function (p, d, ctx) {
      var P = pow2(p.bits), lo = Math.max(0, d.maxDisp - d.half - P / 2), hi = Math.max(d.maxDisp + d.half + P / 2, d.oh + P / 4, P);
      var span = hi - lo, it = [], y0 = 1.2;
      it.push({ t: 'line', x1: lo, y1: y0, x2: hi, y2: y0, cls: 'rf-axis' });
      if (!d.direct && d.maxDisp - d.half >= 0) {
        it.push({ t: 'rect', x: Math.max(lo, d.maxDisp - d.half), y: y0 - 0.45, w: Math.min(hi, d.maxDisp + d.half) - Math.max(lo, d.maxDisp - d.half), h: 0.9, cls: 'ar-win', op: 0.6 });
      }
      var k0 = Math.ceil((lo - p.lsb) / P);
      for (var k = Math.max(0, k0); p.lsb + k * P <= hi; k++) {
        var v = p.lsb + k * P, on = v === d.oh;
        it.push({ t: 'dot', x: v, y: y0, r: on ? 7 : 4, cls: on ? 'ar-dot-on' : 'ar-dot' });
        it.push({ t: 'text', x: v, y: y0 + 0.75, text: String(v), cls: on ? 'xf-lab' : 'xf-lab xf-lab-dim', s: on ? 1 : 0.95 });
      }
      if (!d.direct) {
        it.push({ t: 'line', x1: d.maxDisp, y1: y0 - 0.7, x2: d.maxDisp, y2: y0 + 0.3, cls: 'ar-mark' });
        it.push({ t: 'text', x: d.maxDisp, y: y0 - 0.95, text: 'maxDisp ' + d.maxDisp, cls: 'xf-lab', s: 0.95 });
      }
      var px = F().fitWidth(ctx, 600);
      return '<div class="xf-fig">' + F().svg({ xMin: lo - span * 0.03, yMin: -0.1, xMax: hi + span * 0.03, yMax: 2.4, px: px, font: 13, label: 'LSB가 같은 후보 값과 고른 OrderHint', items: it }) +
        legend([['ar-k-on', '고른 OrderHint'], ['ar-k-dot', 'LSB가 같은 다른 값'], ['ar-k-win', '창 ( maxDisp − 2^(bits−1), maxDisp + 2^(bits−1) ] — 아래 끝이 0보다 작으면 창 없이 LSB 그대로']]) + '</div>';
    },
    presets: [
      { label: '4비트 — 16을 넘어감', params: {} },
      { label: '감김 없음', params: { hints: '0i, 8m, 4m', lsb: 2 } },
      { label: '출력 안 하는 슬롯은 기준에서 빠짐', params: { hints: '8m, 30n', lsb: 1 } },
      { label: 'CLK — LSB 그대로', params: { kind: 'clk', hints: '40m, 36i', lsb: 2 } },
      { label: '거리 자름 ±127', params: { bits: 8, hints: '300m', lsb: 50, ra: '400', rb: '100' } },
      { label: '제한 슬롯과의 거리', params: { ra: '9', rb: 'R' } }
    ]
  };
  withDefaults(ohEngine);

  /* ---------- 그림 2. 슬롯·출력 시뮬레이터 ---------- */

  function slotChips(st, N) {
    return st.slots.map(function (s, k) {
      var c = 'rf-chip', t;
      if (!s.written) { return '<span class="rf-chip ar-c-none" title="슬롯 ' + k + ': 빔">' + k + ':·</span>'; }
      if (s.oh === RESTRICTED_OH) { c += ' ar-c-r'; }
      if (!s.valid) { c += ' ar-c-inv'; } else if (s.oh !== RESTRICTED_OH) { c += ' rf-c-ref'; }
      if (s.pend) { c += ' rf-c-need'; }
      if (s.isNew) { c += ' rf-c-cur'; }
      t = '슬롯 ' + k + ': 프레임 #' + s.frame + ', RefOrderHint ' + ohText(s.oh) + (s.valid ? '' : ', RefValid 0') + (s.lt >= 0 ? ', LongTermId ' + s.lt : '') + (s.pend ? ', implicit 출력 대기' : '');
      return '<span class="' + c + '" title="' + esc(t) + '">' + k + ':' + ohText(s.oh) + (s.lt >= 0 ? '<sup>L' + s.lt + '</sup>' : '') + '</span>';
    }).join('');
  }
  function outText(kit, outs) {
    if (!outs.length) { return '—'; }
    return outs.map(function (e) {
      return '<b>' + e.oh + '</b>' + (e.sef ? ' <span class="rf-dim">(슬롯 ' + e.slot + ' 내용 = 프레임 #' + e.frame + ')</span>' : ' <span class="rf-dim">#' + e.frame + '</span>') +
        ' <span class="rf-dim">' + kit.fmt(e.why) + '</span>';
    }).join('<br>');
  }

  var slotEngine = {
    side: false,
    defaults: function () {
      return { N: 8, bits: 7, mono: 0, ltBits: 0, explicitMap: 0, shortRefresh: 0,
        seq: 'CLK 0 rfall, F 8 m rf1, F 4 m rf2, F 2 m rf3, F 1 i rf-, F 3 i rf-, F 6 m rf3, F 5 i rf-, F 7 i rf-, F 16 m rf0, F 12 m rf2, F 10 m rf3, F 9 i rf-, F 11 i rf-, F 14 m rf3, F 13 i rf-, F 15 i rf-' };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.N = pick1(p.N, range(1, 16)); q.bits = pick1(p.bits, range(1, 16)); q.mono = Number(p.mono) ? 1 : 0;
      q.ltBits = pick1(p.ltBits, range(0, 7)); q.explicitMap = Number(p.explicitMap) ? 1 : 0; q.shortRefresh = Number(p.shortRefresh) ? 1 : 0;
      var r = parseFrames(p.seq);
      q.frames = r.frames.slice(0, 40); q.errs = r.errs;
      if (r.frames.length > 40) { q.errs.push('프레임은 40개까지만 계산'); }
      return q;
    },
    controls: function (p) {
      return [
        { key: 'N', label: 'NumRefFrames', value: p.N, options: opts(range(1, 16)), note: '`explicit_num_ref_frames` 0이면 8 · ActiveNumRefFrames = ' + Math.min(REFS_PER_FRAME, p.N) },
        { key: 'bits', label: 'OrderHintBits', value: p.bits, options: opts(range(1, 16)) },
        { key: 'mono', label: '`monotonic_output_order_flag`', value: p.mono, options: YN, note: '1이면 implicit 출력 없음' },
        { key: 'ltBits', label: '`long_term_frame_id_bits`', value: p.ltBits, options: opts(range(0, 7)) },
        { key: 'explicitMap', label: '`explicit_ref_frame_map`', value: p.explicitMap, options: YN, note: '1이면 r 표지가 명시 목록' },
        { key: 'shortRefresh', label: '`enable_short_refresh_frame_flags`', value: p.shortRefresh, options: YN },
        { key: 'seq', label: '복호 순서 — [+]유형 LSB [rf…] [i|m|n] [sN] [ltN] [kA.B] [x] [rA.B] [qN], 쉼표로', type: 'text', value: p.seq,
          note: '유형 CLK·OLK·F(인터)·I(인트라)·LF·LI(leading)·TIP·LTIP·SEF·LSEF·SW·RAS·BR. + = 앞과 같은 TU, rf1.3 / rfall / rf- = refresh 슬롯, i·m·n = immediate·implicit·출력 없음, SEF sN [LSB] = 슬롯 N 출력(LSB가 있으면 `sef_order_hint`), BR sN = bridge 슬롯, ltN = long-term id, kA.B = `ref_long_term_id`, x = `restricted_prediction_switch`, rA.B = 명시 참조 슬롯, qN = `base_q_idx`' }
      ];
    },
    render: function (p, kit) {
      var r = simulate({ N: p.N, bits: p.bits, mono: p.mono, ltBits: p.ltBits, explicitMap: p.explicitMap, shortRefresh: p.shortRefresh, frames: p.frames });
      if (!r.steps.length) { return note(kit, '프레임을 하나 이상 넣으세요.') + list(kit, '입력', p.errs, 'warn'); }
      var h = '<p class="rf-outline"><b>출력 순서</b> ' + (r.outOrder.length ? r.outOrder.map(function (e) { return e.oh + (e.sef ? '<sup>SEF</sup>' : ''); }).join(' → ') : '없음') + '</p>';
      h += '<div class="xf-tw" tabindex="0" role="region" aria-label="슬롯 단계표"><table class="xf-grid rf-dpb ar-sim"><thead><tr><th scope="col">#</th><th scope="col">프레임</th><th scope="col">OrderHint</th>' +
        '<th scope="col">참조 (슬롯:OrderHint 거리)</th><th scope="col">refresh · RefValid</th><th scope="col">출력</th><th scope="col">슬롯 (갱신 뒤)</th></tr></thead><tbody>';
      var bad = [];
      r.steps.forEach(function (s) {
        var f = s.f, a = [];
        var fr = '<b>' + esc(f.type) + '</b>' + (f.sameTU ? ' <span class="rf-dim">같은 TU</span>' : '') + '<br><span class="rf-dim">' + esc(FT_NAME[s.ft] || '') + (s.imm ? ' · immediate' : '') + (s.imp ? ' · implicit' : '') + (s.lt >= 0 ? ' · LT ' + s.lt : '') + '</span>';
        var ohc = '<b>' + s.oh + '</b><br><span class="rf-dim">' + kit.fmt(s.ohWhy || '') + '</span>';
        var refc = '—';
        if (s.ref) {
          refc = s.ref.length ? s.ref.map(function (x, k) { return k + '→' + x.slot + ':' + ohText(x.oh) + ' <span class="rf-dim">(' + x.dist + ')</span>'; }).join('<br>') : '없음';
          refc += '<br><span class="rf-dim">' + kit.fmt(s.refHow || '') + (s.pf ? ' · ClosestPast ' + (s.pf.ClosestPast < 0 ? 'NONE' : s.pf.ClosestPast) + ' · ClosestFuture ' + (s.pf.ClosestFuture < 0 ? 'NONE' : s.pf.ClosestFuture) : '') + '</span>';
        }
        if (s.wrote && s.wrote.length) { a.push('갱신 ' + s.wrote.join(', ')); } else { a.push('갱신 없음'); }
        if (s.inval.length) { a.push('RefValid 0: ' + s.inval.join(', ')); }
        s.notes.forEach(function (t) { a.push(t); });
        h += '<tr><th scope="row">' + s.n + '</th><td>' + fr + '</td><td>' + ohc + '</td><td>' + refc + '</td><td>' + kit.fmt(s.rfWhy || '') + '<br>' + kit.fmt(a.join(' · ')) + '</td><td>' + outText(kit, s.outs) + '</td>' +
          '<td class="rf-cell">' + slotChips(s, p.N) + '</td></tr>';
        s.bad.forEach(function (t) { bad.push('#' + s.n + ' ' + f.type + ' — ' + t); });
      });
      if (r.end.outs.length) { h += '<tr><th scope="row">끝</th><td colspan="4">' + kit.fmt('flush( 0 ) — 남은 implicit 프레임을 RefOutputOrder 순으로') + '</td><td>' + outText(kit, r.end.outs) + '</td><td></td></tr>'; }
      h += '</tbody></table></div>';
      h += legend([['rf-k-ref', 'RefValid 1'], ['ar-k-inv', 'RefValid 0'], ['ar-k-r', 'RESTRICTED_OH'], ['rf-k-need', 'implicit 출력 대기'], ['rf-k-curc', '이 프레임이 갱신'], ['', 'L = LongTermId']]);
      h += list(kit, '규격 제약에 걸린 것', bad, 'bad') + list(kit, '입력', p.errs, 'warn');
      h += note(kit, '한 층(`max_mlayer_id`·`max_tlayer_id` 0)만 다룬다. 각 프레임은 새 TU로 보고(+는 앞 프레임과 같은 TU), 프레임 크기·`base_q_idx` 밖의 상태(CDF·움직임 등)는 저장 대상으로만 친다. 7.7은 모든 슬롯 크기가 같다고 계산한다. film grain·TIP 생성·BRU 블록 복호는 넣지 않았다.');
      return h + chips(kit, R.slots.concat(R.out, R.sef));
    },
    presets: [
      { label: '계층 GOP 8 — implicit 출력', params: {} },
      { label: 'SEF로 다시 출력', params: { bits: 7, seq: 'CLK 0 rfall, F 4 n rf1, F 2 i rf2, SEF s1 3, SEF s1, F 5 i rf3' } },
      { label: '제한 스위치', params: { bits: 7, seq: 'CLK 0 rfall, F 8 m rf1, F 4 i rf2, SW 0 x rf0.4 r1.2, F 2 i rf3' } },
      { label: 'OLK와 leading 프레임', params: { bits: 7, seq: 'CLK 0 rfall, F 16 i rf1, OLK 32 m rf0, LF 24 i rf5, LF 28 i rf-, F 40 m rf1, F 36 i rf-' } },
      { label: 'long-term과 RAS', params: { bits: 6, ltBits: 2, seq: 'CLK 0 rfall lt0, F 1 i rf1, F 2 i rf2, F 3 i rf3, RAS 4 i k0 r0, F 5 i rf1' } },
      { label: '짧은 refresh 형식', params: { bits: 7, shortRefresh: 1, seq: 'CLK 0 rfall, F 1 i rf1, I 2 i rf2, F 3 i rf1.2, F 4 i rf-' } },
      { label: 'bridge 프레임', params: { bits: 7, seq: 'CLK 0 rfall, F 4 i rf1, BR s1, F 8 i rf2' } },
      { label: '감김 — 5비트', params: { bits: 5, seq: 'CLK 0 rfall, F 8 i rf1, F 16 i rf2, F 24 i rf3, F 0 i rf1, F 8 i rf2, F 16 i rf3' } }
    ]
  };
  withDefaults(slotEngine);

  /* ---------- 그림 3. 참조 목록 구성기 ---------- */

  var PRF_OPTS = [{ value: 8, label: 'PRIMARY_REF_CHOOSE (신호 안 함)' }, { value: 7, label: 'PRIMARY_REF_NONE' }].concat(range(0, 6).map(function (i) { return { value: i, label: String(i) }; }));
  var listEngine = {
    side: true,
    defaults: function () { return { oh: 6, q: 120, W: 1920, H: 1080, ml: 0, slots: '0/80K, 8/100, 4/110, 2/120, 16/90, 12/115, -, R/100', prf: 8, blend: 1, dis: 0 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.oh = int(p.oh, 0, pow2(DISPLAY_ORDER_HINT_BITS - 1) - 1); q.q = int(p.q, 0, 255); q.W = int(p.W, 16, 65536); q.H = int(p.H, 16, 65536); q.ml = pick1(p.ml, range(0, 7));
      var r = parseSlots(p.slots); q.S = r.slots; q.errs = r.errs;
      q.prf = pick1(p.prf, [8, 7, 0, 1, 2, 3, 4, 5, 6]); q.blend = Number(p.blend) ? 1 : 0; q.dis = Number(p.dis) ? 1 : 0;
      return q;
    },
    controls: function (p) {
      return [
        { key: 'oh', label: '현재 OrderHint', type: 'number', value: p.oh, min: 0, group: '현재 프레임' },
        { key: 'q', label: '현재 `base_q_idx`', type: 'number', value: p.q, min: 0, max: 255 },
        { key: 'W', label: 'FrameWidth', type: 'number', value: p.W, min: 16 },
        { key: 'H', label: 'FrameHeight', type: 'number', value: p.H, min: 16 },
        { key: 'ml', label: '`obu_mlayer_id`', value: p.ml, options: opts(range(0, 7)), note: '참조 층은 기본 의존 맵(자기 이하)' },
        { key: 'slots', label: '슬롯 0, 1, … — OrderHint/q [@폭x높이] [~층] [K] [=j], - = 빈 슬롯, R = 제한', type: 'text', value: p.slots, group: '참조 슬롯',
          note: 'K = 키·인트라 프레임(primary 후보 아님), =j = 슬롯 j와 같은 프레임(RefCounter 같음), 크기를 안 쓰면 1920x1080' },
        { key: 'prf', label: '`primary_ref_frame`', value: p.prf, options: PRF_OPTS, group: 'primary 참조', note: '숫자를 고르면 `signal_primary_ref_frame` 1' },
        { key: 'dis', label: '`disable_cross_frame_cdf_init`', value: p.dis, options: YN },
        { key: 'blend', label: '`enable_avg_cdf` 1 · `avg_cdf_type` 0', value: p.blend, options: YN, note: '1이면 두 번째 참조 CDF를 섞음' }
      ];
    },
    run: function (p) {
      var mx = p.ml;
      p.S.forEach(function (s) { mx = Math.max(mx, s.ml); });
      var mk = function (checkRes) {
        return { slots: p.S, N: p.S.length, oh: p.oh, W: p.W, H: p.H, ml: p.ml, tl: 0, allowed: -1, isBridge: false, checkRes: checkRes,
          mlDep: function (c, r) { return r <= c && c <= mx ? 1 : 0; } };
      };
      var g0 = getRefFrames(mk(0)), g = getRefFrames(mk(1));
      var dist = g.dist.concat(g.appended.map(function () { return 0; }));
      var pf = pastFuture(g.ref, dist, function (i) { return p.S[i].oh; });
      var signal = p.prf !== PRIMARY_REF_CHOOSE;
      var pr = choosePrimary({ slots: p.S, ref: g.ref, oh: p.oh, q: p.q, intraOrSwitch: false, signal: signal, prf: p.prf, blend: p.blend, disable: p.dis });
      return { g0: g0, g: g, pf: pf, pr: pr, signal: signal };
    },
    render: function (p, kit) {
      if (!p.S.length) { return note(kit, '슬롯을 하나 이상 넣으세요.') + list(kit, '입력', p.errs, 'warn'); }
      var x = this.run(p), g = x.g, h = '';
      var nm = function (i) { return i < 0 ? 'NONE' : String(i); };
      h += '<p class="rf-outline"><b>ref_frame_idx</b> ' + (g.ref.length ? g.ref.map(function (s, k) { return k + '→슬롯 ' + s + ' (' + ohText(p.S[s].oh) + ')'; }).join(' · ') : '없음') + ' — NumTotalRefs ' + g.NumTotalRefs + '</p>';
      var rows = g.cand.map(function (c) {
        var s = c.s;
        return { cells: [String(c.i), s.empty ? '—' : ohText(s.oh) + (s.dupOf !== undefined ? ' (=' + s.dupOf + ')' : ''), s.empty ? '—' : String(s.q), s.empty ? '—' : s.w + '×' + s.h + (s.ml ? ' · 층 ' + s.ml : '') + (s.type === KEY_FRAME ? ' · 키' : ''),
          c.disp === undefined ? '—' : c.disp + ' / ' + c.tDist, c.score === undefined ? '—' : c.base + ' − ' + c.refRatio + '×32 = ' + c.score + (g.dropped === c.i ? ' → 0x7fffffff' : ''),
          c.ranked ? (g.ref.indexOf(c.i) >= 0 ? '순위 ' + g.ref.indexOf(c.i) : (g.dropped === c.i ? 'get_unmapped_ref로 뺌' : '순위 밖')) : (g.appended.indexOf(c.i) >= 0 ? '맨 뒤 ' + g.ref.indexOf(c.i) + ' (제한)' : (c.why || '—'))],
          cls: g.ref.indexOf(c.i) >= 0 ? '' : 'dim' };
      });
      h += wrap(F().gridTable(['슬롯', 'RefOrderHint', 'q', '크기·층', 'dispDiff / tDist', '점수 (score − refRatio << 5)', '결과'], rows, kit,
        'maxDisp ' + g.maxDisp + (g.futureMode ? ' > 현재 ' + p.oh + ' → score = ( tDist << 6 ) + q' : ' ≤ 현재 ' + p.oh + ' → score = Dist_Score_Lookup[ Min( tDist, 6 ) ] + Max( tDist − 6, 0 ) + q') + '. 흐린 줄은 목록에 들지 못한 슬롯.'));
      var kv = [
        ['NRanked · ActiveNumRefFrames', g.NRanked + ' · ' + g.active + (g.NRanked > REFS_PER_FRAME ? ' — ' + REFS_PER_FRAME + '개 넘음: qThresh ' + g.qThresh + ', q ≥ qThresh인 과거 ' + g.nPast + '·미래 ' + g.nFuture + (g.dropped >= 0 ? ' → 슬롯 ' + g.dropped + ' 뺌' : ' → 뺄 것 없음') : '')],
        ['1차 호출 get_ref_frames( 0 )', x.g0.ref.map(function (s) { return s; }).join(', ') + ' — 크기를 보지 않음(`found_ref`는 이 목록 순서로 읽는다)'],
        ['7.8 ClosestPast · ClosestFuture · FurthestFuture (움직임 필드 추정이 다시 정할 수 있음)', nm(x.pf.ClosestPast) + ' · ' + nm(x.pf.ClosestFuture) + ' · ' + nm(x.pf.FurthestFuture) + ' (참조 번호)'],
        ['NumPastRefs · NumFutureRefs · SkipSegFrame', x.pf.NumPastRefs + ' · ' + x.pf.NumFutureRefs + ' · ' + x.pf.SkipSegFrame],
        ['primary 후보 (자동)', x.pr.auto ? 'primary ' + (x.pr.auto[0] === PRIMARY_REF_NONE ? 'NONE' : x.pr.auto[0]) + ' · secondary ' + (x.pr.auto[1] === PRIMARY_REF_NONE ? 'NONE' : x.pr.auto[1]) : '—'],
        ['primary_ref_frame · DerivedPrimaryRefFrame', (x.pr.primary_ref_frame === PRIMARY_REF_NONE ? 'PRIMARY_REF_NONE' : x.pr.primary_ref_frame) + ' · ' + (x.pr.DerivedPrimaryRefFrame === PRIMARY_REF_NONE ? 'PRIMARY_REF_NONE' : x.pr.DerivedPrimaryRefFrame) + (x.pr.disable ? ' — `disable_cross_frame_cdf_init` 1' : '')],
        ['CDF', x.pr.cdf],
        ['그 밖 상태', x.pr.prev + (x.pr.DerivedPrimaryRefFrame === PRIMARY_REF_NONE ? '' : ' · load_previous_segment_ids( )')]
      ];
      h += F().kvTable(kv, kit);
      if (x.pr.rows.length) {
        h += F().gridTable(['참조', '슬롯', 'qpDiff', 'FloorLog2( 넓이 )', 'primary 고르기'], x.pr.rows.map(function (rw) {
          return { cells: [String(rw.i), String(rw.idx), rw.qpDiff === undefined ? '—' : String(rw.qpDiff), rw.dRatio === undefined ? '—' : String(rw.dRatio), rw.got || rw.why] };
        }), kit, 'choose_primary_secondary_ref_frame — qpDiff = |RefBaseQIdx − base_q_idx|가 작은 쪽, 같으면 is_ref_better(거리 − 2 × FloorLog2(넓이))');
      }
      var bad = [];
      if (x.signal && p.prf !== PRIMARY_REF_NONE && p.prf >= g.ref.length) { bad.push('`primary_ref_frame` ' + p.prf + ' ≥ NumTotalRefs ' + g.ref.length + ' — 6.17.2 위반'); }
      else if (x.signal && p.prf !== PRIMARY_REF_NONE && p.S[g.ref[p.prf]].oh === RESTRICTED_OH) { bad.push('`primary_ref_frame`이 제한 슬롯 — 6.17.2 위반'); }
      h += list(kit, '규격 제약에 걸린 것', bad, 'bad') + list(kit, '입력', p.errs, 'warn');
      h += note(kit, 'AllowedFrames(OLK TU 안)와 시간 계층 맵은 모두 허용으로 두었다. 7.7의 정렬은 점수가 엄격히 클 때만 자리를 바꾸므로, 점수가 같으면 슬롯 번호가 작은 쪽이 앞선다.');
      return h + '<p class="ov-links"><a href="inter.html#t-refs">인터 카드 — 순위로 블록이 참조를 고르는 쪽 →</a></p>' + chips(kit, R.reflist.concat(R.primary));
    },
    presets: [
      { label: '계층 GOP 가운데 — 미래 참조 있음', params: {} },
      { label: '미래 참조 없음 — 감쇠 표', params: { oh: 9, slots: '8/100, 7/110, 6/120, 4/100, 0/80K' } },
      { label: '8개 넘음 — 하나 뺌', params: { oh: 10, q: 100, slots: '9/100, 8/110, 6/120, 4/130, 2/140, 0/90K, 12/120, 16/140, 20/150' } },
      { label: '같은 프레임 두 슬롯', params: { oh: 5, slots: '4/100, =0, 2/110, 8/100' } },
      { label: '제한 슬롯은 맨 뒤', params: { oh: 3, slots: 'R/90, 2/100, R/120, 1/110' } },
      { label: '크기 다른 참조', params: { oh: 6, W: 960, H: 540, slots: '4/100@1920x1080, 2/110@3840x2160, 8/100@960x540, 0/80@480x270K' } },
      { label: 'primary 직접 지정', params: { prf: 2 } }
    ]
  };
  withDefaults(listEngine);

  /* ---------- 그림 4. 참조 크기 조건 ---------- */

  var scaleEngine = {
    side: true,
    defaults: function () { return { mode: 'size', W: 1280, H: 720, refs: '1920x1080, 1280x720, 640x360, 3840x2160', found: 0, bw: 960, bh: 540, br: 0 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.mode = ['size', 'found', 'bridge'].indexOf(p.mode) >= 0 ? p.mode : 'size';
      q.W = int(p.W, 16, 65536); q.H = int(p.H, 16, 65536); q.bw = int(p.bw, 1, 65536); q.bh = int(p.bh, 1, 65536);
      var r = parseSizes(p.refs); q.R = r.refs; q.errs = r.errs;
      q.found = int(p.found, 0, Math.max(0, q.R.length - 1)); q.br = int(p.br, 0, Math.max(0, q.R.length - 1));
      return q;
    },
    controls: function (p) {
      return [
        { key: 'mode', label: '현재 프레임 크기를 정하는 길', value: p.mode, options: [{ value: 'size', label: '직접(frame_size)' }, { value: 'found', label: '`found_ref`로 참조 크기' }, { value: 'bridge', label: 'bridge 프레임' }] },
        { key: 'W', label: 'FrameWidth (직접)', type: 'number', value: p.W, min: 16 },
        { key: 'H', label: 'FrameHeight (직접)', type: 'number', value: p.H, min: 16 },
        { key: 'refs', label: '참조 크기 — 폭x높이, 쉼표로 (최대 7)', type: 'text', value: p.refs },
        { key: 'found', label: '`found_ref` = 1인 참조 순번', value: p.found, options: opts(range(0, Math.max(0, p.R.length - 1))) },
        { key: 'bw', label: '`bridge_frame_width_minus_1` + 1', type: 'number', value: p.bw, min: 1, group: 'bridge' },
        { key: 'bh', label: '`bridge_frame_height_minus_1` + 1', type: 'number', value: p.bh, min: 1 },
        { key: 'br', label: 'bridge가 복사할 참조 순번', value: p.br, options: opts(range(0, Math.max(0, p.R.length - 1))) }
      ];
    },
    render: function (p, kit, ctx) {
      if (!p.R.length) { return note(kit, '참조 크기를 하나 이상 넣으세요.') + list(kit, '입력', p.errs, 'warn'); }
      var r = sizeCheck({ W: p.W, H: p.H, refs: p.R, mode: p.mode, found: p.found, bw: p.bw, bh: p.bh, br: p.br });
      var h = this.boxes(r, p.R, ctx);
      h += F().kvTable([
        ['FrameWidth × FrameHeight', r.W + ' × ' + r.H + ' — ' + r.how],
        ['6.17.2 조건 (모든 참조)', r.allOk ? '✓ 모두 만족' : '✗ 어기는 참조가 있음 — 그 프레임은 적합하지 않다']
      ], kit);
      h += F().gridTable(['참조', '크기', '2W ≥ w · 2H ≥ h', 'W ≤ 16w · H ≤ 16h', 'valid_ref_frame_size', 'xScale · yScale', 'stepX · stepY', 'is_scaled'], r.rows.map(function (x) {
        return { cells: [String(x.i), x.w + '×' + x.h, (x.conds[0] ? '✓' : '✗') + ' · ' + (x.conds[1] ? '✓' : '✗'), (x.conds[2] ? '✓' : '✗') + ' · ' + (x.conds[3] ? '✓' : '✗'),
          x.ok ? '1 — 7.7 목록에 듦' : '0 — 2차 get_ref_frames에서 빠짐', x.sc.xScale + ' · ' + x.sc.yScale, x.sc.stepX + ' · ' + x.sc.stepY, x.sc.scaled ? '1' : '0'], cls: x.ok ? '' : 'rf-ng' };
      }), kit, 'xScale = ( ( RefFrameWidth << 14 ) + FrameWidth / 2 ) / FrameWidth — 16384가 같은 크기. stepX = Round2Signed( xScale, 4 )는 현재 한 샘플이 참조에서 몇 1/1024 샘플인지.');
      h += list(kit, '입력', p.errs, 'warn');
      h += note(kit, '참조가 현재보다 2배 넘게 크거나 1/16보다 작으면 안 된다(블록이 모두 인트라여도). 스케일된 참조로 움직임 보상하는 쪽(필터 위상)은 인터 카드에 있다. `is_scaled`( ref, 1 )은 제한 슬롯도 스케일된 것으로 친다.');
      return h + '<p class="ov-links"><a href="inter.html#t-scale">인터 카드 — 참조 스케일링 →</a></p>' + chips(kit, R.scale);
    },
    boxes: function (r, refs, ctx) {
      var all = [{ w: r.W, h: r.H, cur: true }].concat(refs), W = 0, H = 0, it = [], x = 0, gap;
      all.forEach(function (b) { W += b.w; H = Math.max(H, b.h); });
      gap = W * 0.04;
      all.forEach(function (b, k) {
        var ok = b.cur || r.rows[k - 1].ok;
        it.push({ t: 'rect', x: x, y: H - b.h, w: b.w, h: b.h, cls: 'rf-win ' + (b.cur ? 'rf-wcur' : (ok ? 'rf-wref' : 'ar-wbad')) });
        it.push({ t: 'text', x: x + b.w / 2, y: H + H * 0.08, text: b.cur ? '현재' : '참조 ' + (k - 1), cls: 'xf-lab', s: 0.95 });
        x += b.w + gap;
      });
      var px = F().fitWidth(ctx, 600);
      return '<div class="xf-fig">' + F().svg({ xMin: -gap * 0.3, yMin: -H * 0.03, xMax: x, yMax: H * 1.2, px: px, font: 13, label: '현재와 참조 프레임 크기(같은 축척)', items: it }) +
        legend([['rf-k-cur', '현재'], ['ar-k-ref', '조건 만족 참조'], ['ar-k-bad', '조건 어김']]) + '</div>';
    },
    presets: [
      { label: '여러 크기 — 4K는 2배 넘음', params: {} },
      { label: '참조 크기 물려받기', params: { mode: 'found', found: 1 } },
      { label: '1/16 경계', params: { W: 1920, H: 1088, refs: '120x68, 119x68, 1920x1088' } },
      { label: 'bridge — 작게 복사', params: { mode: 'bridge', refs: '1920x1080, 1280x720', bw: 960, bh: 540, br: 0 } },
      { label: 'bridge — 목표가 더 큼', params: { mode: 'bridge', refs: '640x360', bw: 960, bh: 540, br: 0 } }
    ]
  };
  withDefaults(scaleEngine);

  /* ---------- 그림 5. BRU 영역 검사기 ---------- */

  var bruEngine = {
    side: true,
    defaults: function () { return { grid: '...... / .sss.. / .sAs.. / .sAs.. / .sss.. / ......' }; },
    normalize: function (p) { var q = copyP(p); q.G = parseBru(p.grid); q.grid = bruText(q.G); return q; },
    controls: function (p) {
      return [{ key: 'grid', label: '슈퍼블록 bru_mode — 줄마다 . (INACTIVE) · s (SUPPORT) · A (ACTIVE), 줄은 / 로', type: 'text', value: p.grid,
        note: '그림의 칸을 누르면 INACTIVE → SUPPORT → ACTIVE로 바뀐다. 최대 16 × 12' }];
    },
    pickAt: function (p, x, y) {
      var c = Math.floor(x), r = Math.floor(y);
      if (r < 0 || c < 0 || r >= p.G.length || c >= p.G[0].length) { return null; }
      var G = p.G.map(function (row) { return row.slice(); });
      G[r][c] = (G[r][c] + 1) % 3;
      var q = copyP(p); q.grid = bruText(G); return q;
    },
    render: function (p, kit, ctx) {
      var v = bruValid(p.G), G = p.G, it = [], rows = G.length, cols = G[0].length;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          it.push({ t: 'rect', x: c + 0.04, y: r + 0.04, w: 0.92, h: 0.92, cls: 'ar-bru' + G[r][c] });
          it.push({ t: 'text', x: c + 0.5, y: r + 0.5, text: ['·', 'S', 'A'][G[r][c]], cls: G[r][c] ? 'xf-lab' : 'xf-lab xf-lab-dim', s: 0.95 });
        }
      }
      v.rects.forEach(function (rc) {
        var l = Math.max(rc.left, 0), t = Math.max(rc.top, 0), rr = Math.min(rc.right, cols - 1), b = Math.min(rc.bottom, rows - 1);
        it.push({ t: 'rect', x: l, y: t, w: rr - l + 1, h: b - t + 1, cls: 'ar-brurect' });
      });
      if (v.fail) { it.push({ t: 'rect', x: v.fail.c + 0.08, y: v.fail.r + 0.08, w: 0.84, h: 0.84, cls: 'ar-brufail' }); }
      var px = Math.min(F().fitWidth(ctx, 460), Math.max(220, cols * 52));
      var h = '<div class="xf-fig">' + F().svg({ xMin: -0.05, yMin: -0.05, xMax: cols + 0.05, yMax: rows + 0.05, px: px, font: 13, label: '슈퍼블록 bru_mode 격자 — 칸을 누르면 바뀐다', items: it, click: true, mk: 'arbru' }) +
        legend([['ar-k-bru2', 'BRU_ACTIVE'], ['ar-k-bru1', 'BRU_SUPPORT'], ['ar-k-bru0', 'BRU_INACTIVE'], ['ar-k-rect', '합친 사각형(한 칸 둘레 포함)']]) + '</div>';
      h += '<p class="rf-outline"><b>bru_region_valid( )</b> ' + (v.ok ? '1 — 적합' : '0 — ' + v.fail.why + ' (행 ' + v.fail.r + ', 열 ' + v.fail.c + ')') + '</p>';
      h += F().kvTable([
        ['ACTIVE · SUPPORT · INACTIVE 수', v.count[2] + ' · ' + v.count[1] + ' · ' + v.count[0]],
        ['합친 사각형', v.rects.length ? v.rects.map(function (x) { return '열 ' + x.left + '..' + x.right + ' × 행 ' + x.top + '..' + x.bottom; }).join(' · ') + ' (합침 ' + v.merges + '번)' : '없음 — ACTIVE 칸이 없으면 늘 1'],
        ['ACTIVE가 아닌 슈퍼블록', '`bru_mode_info( )` — skip, 영 MV NEWMV로 참조 `bru_ref`를 그대로 가져옴. 디블로킹·CCSO·루프 복원도 걸지 않음'],
        ['프레임 전체가 비활성이면', '`bru_inactive` 1 — 타일 데이터 없이 7.2가 `bru_ref` 슬롯 프레임을 LrFrame으로 복사']
      ], kit);
      return h + chips(kit, R.bru);
    },
    presets: [
      { label: '가운데 활성 영역 — 적합', params: {} },
      { label: '테두리 칸이 INACTIVE', params: { grid: '...... / .sss.. / .sAs.. / .sA... / .sss.. / ......' } },
      { label: '두 영역이 겹쳐 합쳐짐', params: { grid: 'sssss. / sAsAs. / sssss. / ...... ' } },
      { label: '합친 사각형 안에 INACTIVE', params: { grid: 'ssss.. / sAs... / ssss.. / ..sAs. / ..sss.' } },
      { label: '그림 가장자리 — 밖은 검사 안 함', params: { grid: 'Ass... / sss... / ...... ' } }
    ]
  };
  withDefaults(bruEngine);

  /* ---------- 그림 6. MaxLevelRefFrames ---------- */

  var maxEngine = {
    defaults: function () { return { level: 8, w: 3840, h: 2160, explicit: 0, nrf: 8, dc2: 0 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.level = pick1(p.level, T.LEVELS.map(function (l) { return l[0]; }).concat([31]));
      q.w = int(p.w, 1, 65536); q.h = int(p.h, 1, 65536); q.explicit = Number(p.explicit) ? 1 : 0; q.nrf = int(p.nrf, 1, 16); q.dc2 = pick1(p.dc2, [0, 1, 2]);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'level', label: '`seq_level_idx` (Table A.7)', value: p.level, options: T.LEVELS.map(function (l) { return { value: l[0], label: l[0] + ' — level ' + l[1] }; }).concat([{ value: 31, label: '31 — 최대 파라미터' }]) },
        { key: 'w', label: '`max_frame_width_minus_1` + 1', type: 'number', value: p.w, min: 1 },
        { key: 'h', label: '`max_frame_height_minus_1` + 1', type: 'number', value: p.h, min: 1 },
        { key: 'explicit', label: '`explicit_num_ref_frames`', value: p.explicit, options: YN },
        { key: 'nrf', label: '`num_ref_frames_minus_1` + 1', value: p.nrf, options: opts(range(1, 16)), note: p.explicit ? '' : '읽지 않음 — NumRefFrames 8' },
        { key: 'dc2', label: 'DecodeCount 2인 프레임 (`allow_global_intrabc` + 루프 필터)', value: p.dc2, options: [{ value: 0, label: '없음' }, { value: 1, label: '있음 — 모두 CLK이고 `max_mlayer_id` 0' }, { value: 2, label: '있음 — 그 밖' }] }
      ];
    },
    render: function (p, kit) {
      var r = maxLevelRef(p);
      if (r.na) { return note(kit, '`seq_level_idx` 31(최대 파라미터)이면 level에 따른 제약이 없다(A.4).') + F().kvTable([['NumRefFrames', String(r.NumRefFrames)], ['디코더 모델 BufferPool', r.pool + '칸 (NumRefFrames + 2)']], kit) + chips(kit, R.maxref); }
      var h = F().kvTable([
        ['MaxPicSize · MaxHSize/MaxVSize (Table A.8)', sp(r.MaxPicSize) + ' · ' + r.MaxHV],
        ['( 8 × MaxPicSize ) / ( 최대 폭 × 높이 )', '( 8 × ' + sp(r.MaxPicSize) + ' ) / ' + sp(r.area) + ' = ' + r.base],
        ['MaxLevelRefFrames', 'Min( ' + r.base + (r.lower ? ' − 1' : '') + ', 8 << ' + p.explicit + ' = ' + r.cap + ' ) = ' + r.value + (r.lower ? ' — DecodeCount 2 프레임 때문에 1 줄임' : '')],
        ['NumRefFrames', r.NumRefFrames + (p.explicit ? '' : ' (`explicit_num_ref_frames` 0)')],
        ['디코더 모델 BufferPool · 기본 InitialDisplayDelay', r.pool + '칸 (NumRefFrames + 2) · ' + r.initDelay + ' (`seq_initial_display_delay_minus_1`이 없으면 NumRefFrames + 1로 보고, InitialDisplayDelay는 그 값 + 1)']
      ], kit);
      h += F().gridTable(['조건 (A.4)', '값', '판정'], r.checks.map(function (x) { return { cells: [x[0], x[1], verdict(x[2])], cls: x[2] ? '' : 'rf-ng' }; }), kit, null);
      h += note(kit, '`explicit_num_ref_frames` 0이면 뒤 항이 8이라 MaxLevelRefFrames가 8을 넘지 않고, 16까지 쓰려면 1이어야 한다. 앞 항(DecodeCount 2면 − 1)이 8보다 작으면 NumRefFrames 8(기본값)도 어길 수 있다. 이 조건은 video 비트스트림(`still_picture` 0)에 걸린다. 크기 조건은 최대 크기로 대어 본 것이다(실제 조건은 프레임마다의 FrameWidth·FrameHeight).');
      return h + chips(kit, R.maxref);
    },
    presets: [
      { label: '4K · level 5.2', params: {} },
      { label: '1080p · level 5.2 — 16장', params: { w: 1920, h: 1080, explicit: 1, nrf: 16 } },
      { label: '1080p · level 4.1', params: { level: 5, w: 1920, h: 1080 } },
      { label: '8K · level 6.0 — DecodeCount 2', params: { level: 10, w: 7680, h: 4320, explicit: 1, nrf: 8, dc2: 2 } },
      { label: 'level에 큰 그림', params: { level: 4, w: 3840, h: 2160 } }
    ]
  };
  withDefaults(maxEngine);

  /* ---------- 한눈에 — 한 프레임의 참조 관리 차례 ---------- */

  function flowHTML(kit) {
    var f = kit.fmt;
    function step(no, name, cond, io) {
      return '<li class="lf-step"><div class="lf-sh"><span class="ov-no" aria-hidden="true">' + no + '</span><span class="lf-sn">' + f(name) + '</span>' +
        (cond ? '<span class="lf-cond">' + f(cond) + '</span>' : '') + '</div><div class="lf-io">' + f(io) + '</div></li>';
    }
    return '<div class="lf-chain" id="fig-flow"><h3 class="subhead">한 프레임을 복호할 때 — 참조 관리의 차례 (5.18.2 · 7.2 · 7.23 · 7.21)</h3>' +
      '<p class="sub-lead">' + f('참조 관리는 따로 된 절 하나가 아니라 프레임 헤더 구문(5.18.2) 안의 계산과 프레임 끝 과정에 흩어져 있다. 규격이 부르는 차례대로 늘어놓았다.') + '</p>' +
      '<ol class="lf-steps-flow">' +
      step('1', 'TU 첫머리 (5.2.1 · 5.18.2)', 'temporal delimiter가 FirstPictureInTU = 1', 'CLK가 TU 첫 프레임이면 flush( 0 )로 남은 implicit 프레임을 내보내고 새 CVS. OLK를 만난 뒤 첫 regular TU면 flush( 1 ) 뒤 OLK TU가 갱신하지 않은 short-term 슬롯을 RefValid 0으로') +
      step('2', '프레임 유형과 출력 플래그 (5.18.2)', 'SEF면 여기서 끝', 'obu_type으로 FrameType(KEY·INTER·INTRA_ONLY·SWITCH), 키 프레임은 `long_term_id_plus_1`, 제한 스위치면 모든 슬롯 RefOrderHint = RESTRICTED_OH, 그다음 `immediate_output_frame`·`implicit_output_frame`') +
      step('3', 'OrderHint (5.18.2)', 'bridge는 참조 것을 물려받음', '`order_hint`(LSB)를 슬롯들의 maxDisp 근처로 펼침 — CLK·제한 스위치는 LSB 그대로') +
      step('4', 'refresh_frame_flags (5.18.2)', '유형마다 규칙이 다름', 'CLK(한 층)는 모든 슬롯·RAS(한 층)는 RefValid 0이거나 `ref_long_term_id`에 없는 슬롯 모두·bridge는 자기 슬롯, 그 밖은 비트 마스크나 짧은 형식 `frame_to_refresh`. CLK(TU 첫 프레임)면 RefValid 모두 0') +
      step('5', '참조 목록 (7.7 · 7.8)', '인터 프레임', '명시(`ref_frame_idx`) 또는 get_ref_frames 점수 순으로 최대 7개 → 크기 결정 → 2차 get_ref_frames → 과거·미래·가장 가까운 참조') +
      step('6', '상태 불러오기 (5.18.2)', 'set_primary_ref_frame_and_ctx', 'primary 참조 슬롯에서 CDF(load_cdfs, 섞기 blend_cdfs)와 전역 움직임 기준값(load_previous), 세그먼트 지도(load_previous_segment_ids). 없으면 기본값·setup_past_independence') +
      step('7', '프레임 복호 → 7.2', '타일 · TIP · BRU · SEF', '루프 필터까지 끝낸 LrFrame(TIP 출력 프레임은 TIP 디블로킹 결과, `bru_inactive`면 `bru_ref` 복사)') +
      step('8', '참조 갱신 (7.23)', 'refresh 비트마다', '그 슬롯에 implicit 출력을 기다리는 프레임이 있으면 먼저 출력한 뒤, 샘플·크기·순서 값·q·CDF·MV·세그먼트·CCSO·film grain 파라미터를 저장. KEY·SWITCH는 첫 슬롯만 RefValid 1') +
      step('9', '출력 (7.2 · 7.21)', 'SEF · immediate', 'SEF는 슬롯 프레임을, immediate 프레임은 자신을 내보내는데 그 앞에 순서가 더 낮은 implicit 프레임을 먼저, 뒤에 연이은 순서의 implicit 프레임을 이어서 내보낸다. 출력 배열에만 film grain') +
      '</ol>' + chips(kit, R.flow) + '</div>';
  }

  /* ---------- 마운트 ---------- */

  function section(id, title, lead) {
    return '<section class="if-sec xf-sec" id="' + id + '" aria-labelledby="' + id + '-h"><h3 id="' + id + '-h">' + title + '</h3>' +
      (lead ? '<p class="sub-lead">' + lead + '</p>' : '') + '<div class="xf-mount"></div></section>';
  }

  window.CARD_FIG = {
    calc: calc,
    refs: R,
    engines: { oh: ohEngine, slot: slotEngine, list: listEngine, scale: scaleEngine, bru: bruEngine, max: maxEngine },
    mount: function (host, kit) {
      var f = kit.fmt;
      var ov = document.getElementById('overview-body');
      if (ov) {
        var box = document.createElement('div');
        box.innerHTML = flowHTML(kit);
        var lead = ov.querySelector('.part-lead');
        ov.insertBefore(box.firstChild, lead ? lead.nextSibling : ov.firstChild);
      }
      host.innerHTML =
        section('fig-oh', 'OrderHint 계산기', f('`order_hint`(LSB)를 유효 슬롯의 최대 순서 값 maxDisp 근처로 펼치는 get_disp_order_hint와, 참조 거리 get_relative_dist를 계산합니다. VVC POC 계산기의 LSB·MSB 유도와 견주어 보세요.')) +
        section('fig-slots', '슬롯·출력 시뮬레이터', f('복호 순서로 프레임 유형·LSB·refresh·출력 플래그를 넣으면 5.18.2의 무효화·OrderHint·refresh 규칙, 7.7 참조 목록, 7.23 저장, 7.21 출력을 프레임마다 따라가 슬롯 내용과 출력 순서를 보입니다. 기본값은 VVC DPB 시뮬레이터와 같은 계층 GOP 8입니다.')) +
        section('fig-reflist', '참조 목록 구성기 — get_ref_frames와 primary 참조', f('슬롯마다 순서 값·`base_q_idx`·크기를 넣으면 7.7의 후보 거르기·점수·정렬·뺄 참조·제한 슬롯 덧붙이기, 7.8의 과거·미래, primary 참조 고르기와 불러올 상태를 계산합니다.')) +
        section('fig-scale', '참조 크기 조건', f('현재·참조 프레임 크기로 6.17.2의 크기 비 조건과 7.7의 valid_ref_frame_size, 움직임 보상의 xScale·stepX(7.13.3.17), `found_ref`·bridge 프레임의 크기 결정을 봅니다.')) +
        section('fig-bru', 'BRU 영역 검사기', f('슈퍼블록마다 `bru_mode`를 칠하면 7.2의 bru_region_valid가 활성 영역을 사각형으로 합치고, 그 안에 INACTIVE가 없는지·테두리가 SUPPORT인지 검사합니다.')) +
        section('fig-maxref', 'MaxLevelRefFrames 계산기', f('level과 최대 프레임 크기로 A.4의 MaxLevelRefFrames를 구하고 NumRefFrames가 그 안인지 봅니다. VVC MaxDpbSize 계산기와 견주어 보세요.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return { oh: P(m[0], ohEngine, kit), slots: P(m[1], slotEngine, kit), list: P(m[2], listEngine, kit), scale: P(m[3], scaleEngine, kit), bru: P(m[4], bruEngine, kit), max: P(m[5], maxEngine, kit) };
    }
  };
})();
