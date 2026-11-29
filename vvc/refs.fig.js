/* VVC 참조 그림 그림 엔진 — POC(8.3.1)와 출력 여부(8.1.1·8.1.2), RPL 구문 → 목록 구성(7.4.10·7.4.11·8.3.2)·marking(8.3.3)·
   없는 참조 생성(8.3.4), 출력 순서 DPB(C.5.2.2~C.5.2.4·C.3.4), 참조 크기 조건(7.4.3.5·8.3.2), MaxDpbSize(A.4.1·A.4.2).
   표 값은 refs.tables.js(규격 표에서 스크립트로 옮긴 값)를 쓴다. 계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다.
   그리기는 assets/interfig.js가 맡는다. */
(function () {
  'use strict';

  var T = window.VVC_REFS_TABLES;

  /* ---------- 공통 ---------- */

  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function tdiv(a, b) { var q = a / b; return q < 0 ? Math.ceil(q) : Math.floor(q); }   // "/" 0 쪽 버림 (5.7)
  function int(v, lo, hi) { v = Math.round(Number(v)); if (!isFinite(v)) { v = lo; } return clip3(lo, hi, v); }
  function yn(v) { return Number(v) ? 1 : 0; }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }

  /* ---------- 1. POC (8.3.1)와 출력 여부 (8.1.1·8.1.2) ---------- */

  // 그림 유형 이름 → nal_unit_type 이름(Table 5).
  var NUT_ALIAS = {
    IDR: 'IDR_W_RADL', IDR_W_RADL: 'IDR_W_RADL', IDR_N_LP: 'IDR_N_LP', CRA: 'CRA_NUT', CRA_NUT: 'CRA_NUT', GDR: 'GDR_NUT', GDR_NUT: 'GDR_NUT',
    TRAIL: 'TRAIL_NUT', TRAIL_NUT: 'TRAIL_NUT', STSA: 'STSA_NUT', STSA_NUT: 'STSA_NUT', RADL: 'RADL_NUT', RADL_NUT: 'RADL_NUT', RASL: 'RASL_NUT', RASL_NUT: 'RASL_NUT'
  };
  function nutValue(name) {
    for (var i = 0; i < T.NUT.length; i++) { if (T.NUT[i][1] === name) { return Number(T.NUT[i][0]); } }
    return -1;
  }
  function isIdr(n) { return n === 'IDR_W_RADL' || n === 'IDR_N_LP'; }
  function isIrap(n) { var v = nutValue(n); return v >= nutValue('IDR_W_RADL') && v <= nutValue('CRA_NUT'); }   // 3절 정의 76
  function isLeadingType(n) { return n === 'RASL_NUT' || n === 'RADL_NUT'; }
  function shortNut(n) { return n.replace(/_NUT$/, ''); }

  // "CRA 0, TRAIL 8 t0, RASL 4 t1, …" — 한 그림 = 유형 LSB [tN] [nr] [mN] [rcN] [o0] [eos]
  function parsePics(text) {
    var pics = [], errs = [];
    String(text).split(/[,;\n]+/).forEach(function (raw) {
      var w = raw.trim().split(/\s+/).filter(Boolean);
      if (!w.length) { return; }
      var nut = NUT_ALIAS[w[0].toUpperCase()];
      if (!nut) { errs.push('알 수 없는 유형 "' + w[0] + '" — 건너뜀'); return; }
      var lsb = Number(w[1]);
      if (!isFinite(lsb)) { errs.push('"' + raw.trim() + '"에 LSB 수가 없음 — 건너뜀'); return; }
      var p = { nut: nut, lsb: Math.round(lsb), tid: 0, nonref: 0, msb: null, rc: 0, o0: 0, eos: 0 };
      w.slice(2).forEach(function (t) {
        var m;
        t = t.toLowerCase();
        if ((m = /^t(\d+)$/.exec(t))) { p.tid = Math.min(6, Number(m[1])); }
        else if (t === 'nr') { p.nonref = 1; }
        else if ((m = /^m(\d+)$/.exec(t))) { p.msb = Number(m[1]); }
        else if ((m = /^rc(\d+)$/.exec(t))) { p.rc = Number(m[1]); }
        else if (t === 'o0') { p.o0 = 1; }
        else if (t === 'eos') { p.eos = 1; }
        else { errs.push('"' + t + '" — 모르는 표지라 무시'); }
      });
      pics.push(p);
    });
    return { pics: pics, errs: errs };
  }

  // o: { log2(= sps_log2_max_pic_order_cnt_lsb_minus4 + 4), handle(외부 수단의 HandleCraAsClvsStartFlag·HandleGdrAsClvsStartFlag), pics }
  function poc(o) {
    var max = 1 << o.log2, half = max / 2, out = [], bad = [], cvs = -1;
    var lastIrap = -1, lastGdr = -1;     // 관련 IRAP: 사이에 GDR 없음 · 관련 GDR: 사이에 IRAP 없음 (3절 정의 9·7)
    o.pics.forEach(function (p0, i) {
      var r = { i: i, nut: p0.nut, tid: p0.tid, nonref: p0.nonref, lsb: p0.lsb, msbIn: p0.msb, rc: p0.rc, eos: p0.eos, notes: [] };
      if (r.lsb < 0 || r.lsb > max - 1) { r.notes.push('LSB가 0..' + (max - 1) + ' 밖 — ' + (r.lsb = clip3(0, max - 1, r.lsb)) + '로 자름'); }
      var irap = isIrap(r.nut), gdr = r.nut === 'GDR_NUT';
      // 8.1.1 — NoOutputBeforeRecoveryFlag
      if (irap) {
        if (i === 0 || isIdr(r.nut) || r.eos) { r.nobr = 1; r.nobrWhy = i === 0 ? '비트스트림 첫 그림' : (isIdr(r.nut) ? 'IDR' : 'EOS 뒤 첫 그림'); }
        else { r.nobr = o.handle; r.nobrWhy = 'CRA — HandleCraAsClvsStartFlag = ' + o.handle; }
      } else if (gdr) {
        if (i === 0 || r.eos) { r.nobr = 1; r.nobrWhy = i === 0 ? '비트스트림 첫 그림' : 'EOS 뒤 첫 그림'; }
        else { r.nobr = o.handle; r.nobrWhy = 'GDR — HandleGdrAsClvsStartFlag = ' + o.handle; }
      }
      r.clvss = (irap || gdr) && r.nobr === 1;
      if (r.clvss) { cvs++; }
      r.cvs = cvs < 0 ? 0 : cvs;
      r.assocIrap = irap ? (lastIrap >= 0 && !(lastGdr > lastIrap) ? lastIrap : -1) : (lastIrap > lastGdr ? lastIrap : -1);
      r.assocGdr = gdr ? (lastGdr > lastIrap ? lastGdr : -1) : (lastGdr > lastIrap ? lastGdr : -1);
      // 8.3.1 — PicOrderCntMsb
      r.prev = -1;
      if (!r.clvss) {
        for (var j = i - 1; j >= 0; j--) {
          var q = out[j];
          if (q.tid === 0 && q.nonref === 0 && !isLeadingType(q.nut)) { r.prev = j; break; }
        }
      }
      if (r.msbIn !== null) { r.msb = r.msbIn * max; r.rule = '`ph_poc_msb_cycle_val` × MaxPicOrderCntLsb = ' + r.msbIn + ' × ' + max; }
      else if (r.clvss) { r.msb = 0; r.rule = 'CLVSS 그림 → 0'; }
      else {
        if (r.prev < 0) { r.msb = 0; r.rule = 'prevTid0Pic 없음'; bad.push('#' + i + ': CLVSS가 아닌데 앞에 prevTid0Pic이 없다 — 첫 그림은 IRAP 또는 GDR이어야 한다(C.4)'); }
        else {
          var pl = out[r.prev].lsb, pm = out[r.prev].msb;
          r.prevLsb = pl; r.prevMsb = pm;
          if (r.lsb < pl && (pl - r.lsb) >= half) { r.msb = pm + max; r.rule = 'LSB < prev이고 차 ' + (pl - r.lsb) + ' ≥ ' + half + ' → prevMsb + ' + max; }
          else if (r.lsb > pl && (r.lsb - pl) > half) { r.msb = pm - max; r.rule = 'LSB > prev이고 차 ' + (r.lsb - pl) + ' > ' + half + ' → prevMsb − ' + max; }
          else { r.msb = pm; r.rule = '차가 범위 안 → prevMsb 그대로'; }
        }
      }
      r.poc = r.msb + r.lsb;                                              // 식 206
      if (gdr) { r.rpPoc = r.poc + r.rc; }                                 // 식 76
      // 8.1.2 4 — PictureOutputFlag
      var ai = r.assocIrap >= 0 ? out[r.assocIrap] : null, ag = r.assocGdr >= 0 ? out[r.assocGdr] : null;
      if (r.nut === 'RASL_NUT' && ai && ai.nobr === 1) { r.pof = 0; r.pofWhy = 'RASL이고 관련 IRAP(#' + ai.i + ')의 NoOutputBeforeRecoveryFlag = 1'; }
      else if (gdr && r.nobr === 1) { r.pof = 0; r.pofWhy = 'NoOutputBeforeRecoveryFlag = 1인 GDR'; }
      else if (!gdr && ag && ag.nobr === 1 && r.poc < ag.rpPoc) { r.pof = 0; r.pofWhy = 'GDR #' + ag.i + '의 recovering 그림(POC < recoveryPointPocVal ' + ag.rpPoc + ')'; }
      else if (p0.o0 && !r.nonref) { r.pof = 0; r.pofWhy = '`ph_pic_output_flag` = 0'; }
      else { r.pof = 1; r.pofWhy = '`ph_pic_output_flag`' + (p0.o0 && r.nonref ? ' — `ph_non_ref_pic_flag` = 1이면 읽지 않고 1로 추론' : ' = 1'); }
      // 제약 검사
      if (i === 0 && !irap && !gdr) { bad.push('#0: 첫 그림이 IRAP·GDR이 아님(C.4)'); }
      if ((irap || gdr) && r.tid !== 0) { bad.push('#' + i + ': nal_unit_type이 IDR_W_RADL..RSV_IRAP_11이면 TemporalId = 0이어야 함(7.4.2.2) — GDR_NUT(10)도 이 범위'); }
      if (r.nut === 'STSA_NUT' && r.tid === 0) { bad.push('#' + i + ': 독립 층의 STSA는 TemporalId > 0(7.4.2.2)'); }
      if (r.nut === 'RASL_NUT' && !(ai && ai.nut === 'CRA_NUT')) { bad.push('#' + i + ': RASL의 관련 IRAP이 CRA가 아님 — IDR에는 RASL이 없고(7.4.2.2) RASL은 CRA의 leading 그림(3절 정의 122 NOTE)'); }
      if (r.nut === 'RADL_NUT' && ai && ai.nut === 'IDR_N_LP') { bad.push('#' + i + ': IDR_N_LP에 딸린 RADL은 둘 수 없음(7.4.2.2)'); }
      if (ai && !irap && !gdr && ai.cvs === r.cvs) {
        var lead = r.poc < ai.poc;   // leading = 관련 IRAP보다 출력 순서가 앞(3절 정의 81)
        if (lead && !isLeadingType(r.nut)) { bad.push('#' + i + ': 관련 IRAP #' + ai.i + '보다 POC가 작은 leading 그림은 RADL·RASL이어야 함(7.4.2.2)'); }
        if (!lead && isLeadingType(r.nut)) { bad.push('#' + i + ': leading 그림이 아닌데 ' + shortNut(r.nut) + '임(7.4.2.2)'); }
      }
      for (var k = i - 1; k >= 0 && out[k].cvs === r.cvs; k--) {
        if (out[k].poc === r.poc) { bad.push('#' + i + ': 같은 CVS의 #' + k + '와 POC ' + r.poc + '가 같음(8.3.1)'); break; }
      }
      if (!r.clvss && r.prev >= 0) {
        r.dPrev = Math.abs(r.poc - out[r.prev].poc);
        if (r.dPrev >= half) { bad.push('#' + i + ': prevTid0Pic(#' + r.prev + ')와 POC 차 ' + r.dPrev + ' ≥ MaxPicOrderCntLsb / 2 = ' + half + ' — C.4 8번 조건 위반'); }
      }
      out.push(r);
      if (irap) { lastIrap = i; }
      if (gdr) { lastGdr = i; }
    });
    return { max: max, pics: out, bad: bad };
  }

  /* ---------- 2. RPL 구문 → 목록 구성 (7.4.11·7.4.10·8.3.2), marking (8.3.3), 생성 (8.3.4) ---------- */

  // "S-1, S+2, L5, L13m1" — S±Δ(STRP, 앞 STRP 항목과의 POC 차), L lsb [m 순환](LTRP)
  function parseEntries(text) {
    var es = [], errs = [];
    String(text).split(/[,;\s]+/).forEach(function (t0) {
      var t = t0.trim().replace('−', '-'), m;
      if (!t) { return; }
      if ((m = /^[sS]([+-]?\d+)$/.exec(t))) { es.push({ k: 'S', d: Number(m[1]) }); }
      else if ((m = /^[lL](\d+)(?:[mM](\d+))?$/.exec(t))) { es.push({ k: 'L', lsb: Number(m[1]), m: m[2] === undefined ? null : Number(m[2]) }); }
      else { errs.push('"' + t0 + '" — S±n 또는 Ln·LnmK 꼴이 아니라 건너뜀'); }
    });
    return { es: es, errs: errs };
  }
  // "16, 8, 0l, 12u" — DPB 그림: POC 뒤 s(short-term, 생략 가능)·l(long-term)·u(참조 아님)
  function parseDpb(text) {
    var d = [], errs = [];
    String(text).split(/[,;\s]+/).forEach(function (t0) {
      var t = t0.trim().replace('−', '-'), m;
      if (!t) { return; }
      if ((m = /^(-?\d+)([slu]?)$/i.exec(t))) { d.push({ poc: Number(m[1]), mark: (m[2] || 's').toLowerCase() }); }
      else { errs.push('"' + t0 + '" — POC[s|l|u] 꼴이 아니라 건너뜀'); }
    });
    return { dpb: d, errs: errs };
  }

  // NumRefIdxActive (식 139)
  function numActive(slice, i, override, minus1, defMinus1, nEntries) {
    if (slice === 'B' || (slice === 'P' && i === 0)) {
      if (override) { return minus1 + 1; }
      return nEntries >= defMinus1 + 1 ? defMinus1 + 1 : nEntries;
    }
    return 0;
  }

  var MARK = { s: '"used for short-term reference"', l: '"used for long-term reference"', u: '"unused for reference"' };

  // o: { log2, cur, slice, wp, lth, dpb, lists:[es0, es1], override, act:[m0,m1], def:[d0,d1], cvss('none'|'IDR'|'CRA'|'GDR'), bd }
  function rpl(o) {
    var max = 1 << o.log2, res = { max: max, lists: [], bad: [], info: [], gen: [] };
    var refPics = o.dpb.filter(function (p) { return p.mark !== 'u'; });
    var slice = o.cvss === 'IDR' || o.cvss === 'CRA' ? 'I' : o.slice;
    res.slice = slice;
    [0, 1].forEach(function (i) {
      var es = o.lists[i], L = { i: i, rows: [], n: es.length }, pocBase = o.cur, k = 0, cum = 0;
      var ovIn = slice !== 'I' && (o.lists[0].length > 1 || (slice === 'B' && o.lists[1].length > 1));   // 7.3.7 — 없으면 1로 추론
      var ov = ovIn ? o.override : 1, actIn = ov && es.length > 1, act = actIn && ovIn ? o.act[i] : 0;   // minus1이 없으면 0
      L.active = numActive(slice, i, ov, act, o.def[i], es.length);
      L.activeWhy = slice === 'B' || (slice === 'P' && i === 0) ?
        (ov ? (ovIn ? '' : '`sh_num_ref_idx_active_override_flag` 없음 → 1, ') + (actIn && ovIn ? '`sh_num_ref_idx_active_minus1`[ ' + i + ' ] + 1' : '`sh_num_ref_idx_active_minus1`[ ' + i + ' ] 없음 → 0, + 1') :
          'num_ref_entries ' + es.length + ' ≥ `pps_num_ref_idx_default_active_minus1` + 1 = ' + (o.def[i] + 1) + ' ? 그 값 : num_ref_entries') :
        (slice + ' 슬라이스' + (slice === 'P' ? ', i = 1' : '') + ' → 0');
      es.forEach(function (e, j) {
        var r = { j: j, k: e.k, syn: [], der: [], pic: null, cands: [] };
        if (e.k === 'S') {
          var a = Math.abs(e.d), zeroOk = o.wp && j !== 0;
          var code = zeroOk ? a : a - 1;                                       // 식 150의 역
          if (code < 0) { r.err = 'AbsDeltaPocSt가 0이 될 수 없음(가중 예측 플래그가 모두 0이거나 첫 항목이면 abs_delta_poc_st + 1)'; res.bad.push('L' + i + '[' + j + ']: ' + r.err); code = 0; a = 1; }
          r.syn.push('`st_ref_pic_flag` = 1', '`abs_delta_poc_st` = ' + code);
          if (a > 0) { r.syn.push('`strp_entry_sign_flag` = ' + (e.d < 0 ? 1 : 0)); }
          var dv = (e.d < 0 ? -1 : 1) * a;                                     // 식 151
          r.der.push('AbsDeltaPocSt = ' + a + (zeroOk ? ' (가중 예측·i ≠ 0 → 그대로)' : ' (+ 1)'), 'DeltaPocValSt = ' + dv);
          r.poc = pocBase + dv;                                                 // 식 209
          r.der.push('RefPicPocList = pocBase ' + pocBase + (dv < 0 ? ' − ' + (-dv) : ' + ' + dv) + ' = ' + r.poc);
          r.cands = refPics.filter(function (p) { return p.poc === r.poc; });
          pocBase = r.poc;
          if (r.poc === o.cur) { res.bad.push('L' + i + '[' + j + ']: 현재 그림(POC ' + o.cur + ')을 가리킴 — 항목은 현재 그림이면 안 됨(8.3.2)'); }
        } else {
          var lsb = clip3(0, max - 1, e.lsb), present = e.m !== null ? 1 : 0, dmc = present ? e.m : 0;
          cum = k === 0 ? dmc : dmc + cum;                                      // 식 148
          r.syn.push('`st_ref_pic_flag` = 0', (o.lth ? '`poc_lsb_lt`(ref_pic_lists 안)' : '`rpls_poc_lsb_lt`(구조 안)') + ' = ' + lsb,
            '`delta_poc_msb_cycle_present_flag` = ' + present + (present ? ', `delta_poc_msb_cycle_lt` = ' + dmc : ''));
          r.der.push('PocLsbLt = ' + lsb);
          if (!present) {
            r.poc = null; r.lsb = lsb;
            r.cands = refPics.filter(function (p) { return (p.poc & (max - 1)) === lsb; });
            r.der.push('POC & ' + (max - 1) + ' = ' + lsb + '인 참조 그림을 찾음, RefPicLtPocList = ' + lsb);
            r.ltPoc = lsb;
          } else {
            var full = o.cur - cum * max - (o.cur & (max - 1)) + lsb;               // 식 148
            r.der.push('deltaPocMsbCycleLt = ' + cum + ', FullPocLt = ' + o.cur + ' − ' + cum + ' × ' + max + ' − ' + (o.cur & (max - 1)) + ' + ' + lsb + ' = ' + full);
            r.poc = full; r.ltPoc = full;
            r.cands = refPics.filter(function (p) { return p.poc === full; });
          }
          k++;
          if (!present && r.cands.length > 1) {
            res.info.push('L' + i + '[' + j + ']: LSB ' + lsb + '인 참조 그림이 DPB에 ' + r.cands.length + '개(POC ' + r.cands.map(function (c) { return c.poc; }).join('·') + ') — 어느 그림인지 정해지지 않는다. 규격은 setOfPrevPocVals(7.4.10)에 같은 LSB가 둘 이상이면 `delta_poc_msb_cycle_present_flag` = 1을 요구한다(이 그림은 setOfPrevPocVals를 따로 계산하지 않고 DPB만 본다).');
          }
        }
        r.pic = r.cands.length ? r.cands[0] : null;
        r.act = j < L.active;
        L.rows.push(r);
      });
      L.nLtrp = k;
      if (es.length < L.active) { res.bad.push('L' + i + ': num_ref_entries ' + es.length + ' < NumRefIdxActive ' + L.active + '(8.3.2)'); }
      if (slice === 'P' && i === 0 && L.active === 0) { res.bad.push('P 슬라이스는 NumRefIdxActive[ 0 ] > 0(7.4.8)'); }
      if (slice === 'B' && L.active === 0) { res.bad.push('B 슬라이스는 NumRefIdxActive[ ' + i + ' ] > 0(7.4.8)'); }
      res.lists.push(L);
    });
    // STRP와 LTRP가 같은 그림, LTRP 거리
    var st = [], lt = [];
    res.lists.forEach(function (L) { L.rows.forEach(function (r) { if (r.pic) { (r.k === 'S' ? st : lt).push(r.pic.poc); } }); });
    st.forEach(function (p) { if (lt.indexOf(p) >= 0) { res.bad.push('POC ' + p + ' 그림을 STRP 항목과 LTRP 항목이 함께 가리킴(8.3.2)'); } });
    lt.forEach(function (p) { if (o.cur - p >= (1 << 24)) { res.bad.push('LTRP POC ' + p + '와 현재의 차가 2^24 이상(8.3.2)'); } });
    // 8.3.3 marking
    var gen = o.cvss === 'IDR' || o.cvss === 'CRA' || o.cvss === 'GDR';
    res.mark = o.dpb.map(function (p) {
      var m = { poc: p.poc, before: p.mark, after: p.mark, why: '' };
      if (p.mark === 'u') { m.why = '참조 그림이 아님 — 목록 구성·marking 대상 밖'; return m; }
      if (gen) { m.after = 'u'; m.why = '현재가 CLVSS 그림 → 같은 층의 참조 그림 모두'; return m; }
      var ltRef = false, anyRef = false;
      res.lists.forEach(function (L) { L.rows.forEach(function (r) { if (r.pic === p) { anyRef = true; if (r.k === 'L') { ltRef = true; } } }); });
      if (ltRef && p.mark === 's') { m.after = 'l'; m.why = 'LTRP 항목이 가리킴 → long-term으로'; }
      else if (!anyRef) { m.after = 'u'; m.why = '어느 항목도 가리키지 않음'; }
      else { m.why = (ltRef ? 'LTRP' : 'STRP') + ' 항목이 가리킴 — 그대로'; }
      return m;
    });
    // 8.3.4 생성 / "no reference picture"
    res.lists.forEach(function (L) {
      L.rows.forEach(function (r) {
        if (r.pic) { return; }
        if (gen) {
          var g = { list: L.i, j: r.j, poc: r.k === 'S' ? r.poc : r.ltPoc, mark: r.k === 'S' ? 's' : 'l', sample: 1 << (o.bd - 1) };
          if (r.k === 'L') { g.lsb = g.poc & (max - 1); }
          r.genPic = g;
          res.gen.push(g);
        } else if (r.act) {
          res.bad.push('L' + L.i + '[' + r.j + ']: 활성 항목이 "no reference picture" — 활성 항목의 그림은 DPB에 있어야 함(8.3.2 · NOTE 4: 뜻하지 않은 손실로 추론)');
        } else {
          res.info.push('L' + L.i + '[' + r.j + ']: 비활성 항목이 "no reference picture" — 무시하면 된다(8.3.2 NOTE 4)');
        }
      });
    });
    return res;
  }

  /* ---------- 3. 출력 순서 DPB (C.5.2.2 · C.3.4 · C.5.2.3 · C.5.2.4) ---------- */

  // "*0, 16:0, 8:0 16, …" — [*|*n]POC[x][:참조하는 POC들]. *는 CVSS AU의 첫 그림(CLVSS), *n은 그중 sh_no_output_of_prior_pics_flag = 1, x는 PictureOutputFlag = 0.
  function parseSeq(text) {
    var seq = [], errs = [];
    String(text).split(/[,;\n]+/).forEach(function (raw) {
      var t = raw.trim().replace(/−/g, '-'), m;
      if (!t) { return; }
      if (!(m = /^(\*n?)?\s*(-?\d+)\s*(x?)\s*(?::\s*([-\d\s]*))?$/i.exec(t))) { errs.push('"' + raw.trim() + '" — [*|*n]POC[x][:참조 POC …] 꼴이 아니라 건너뜀'); return; }
      seq.push({ cvss: m[1] ? 1 : 0, noOut: m[1] && m[1].length === 2 ? 1 : 0, poc: Number(m[2]), out: m[3] ? 0 : 1,
        refs: (m[4] || '').trim() ? m[4].trim().split(/\s+/).map(Number) : [] });
    });
    return { seq: seq, errs: errs };
  }

  // o: { maxDec(dpb_max_dec_pic_buffering_minus1), reorder, lat(dpb_max_latency_increase_plus1), seq }
  function dpbSim(o) {
    var dpb = [], steps = [], outOrder = [], bad = [];
    var maxLat = o.lat !== 0 ? o.reorder + o.lat - 1 : null;             // 식 107
    function snap() { return dpb.map(function (d) { return { poc: d.poc, ref: d.ref, need: d.need, lat: d.lat }; }); }
    function bump(tag, st) {                                              // C.5.2.4
      var c = dpb.filter(function (d) { return d.need; });
      if (!c.length) { return false; }
      var m = c.reduce(function (a, b) { return b.poc < a.poc ? b : a; });
      m.need = false;
      outOrder.push(m.poc);
      st.out.push({ poc: m.poc, why: tag, freed: m.ref === 'u' });
      if (m.ref === 'u') { dpb.splice(dpb.indexOf(m), 1); }
      return true;
    }
    o.seq.forEach(function (p, n) {
      var st = { n: n, poc: p.poc, cvss: p.cvss, out: [], dropped: [], emptied: [], missing: [], unmarked: [], notes: [] };
      // C.5.2.2 — 8.3.2·8.3.3 (참조 POC 목록으로 marking)
      dpb.forEach(function (d) {
        if (d.ref === 'u') { return; }
        if (p.cvss || p.refs.indexOf(d.poc) < 0) { d.ref = 'u'; st.unmarked.push(d.poc); }
      });
      if (!p.cvss) {
        p.refs.forEach(function (r) { if (!dpb.some(function (d) { return d.poc === r && d.ref !== 'u'; })) { st.missing.push(r); } });
      }
      if (n === 0) { st.notes.push('AU 0의 첫 그림 — 넣기 전 출력·제거 없음'); }
      else if (p.cvss) {
        if (p.noOut) {
          dpb.forEach(function (d) { st.dropped.push(d.poc); });
          dpb = [];
          st.notes.push('CVSS AU · NoOutputOfPriorPicsFlag = 1 → 모든 버퍼를 출력 없이 비움');
        } else {
          dpb = dpb.filter(function (d) { if (!d.need && d.ref === 'u') { st.emptied.push(d.poc); return false; } return true; });
          while (bump('C.5.2.2 — CVSS AU, 모두 내보냄', st)) { /* 되풀이 */ }
          dpb.forEach(function (d) { st.emptied.push(d.poc); });
          dpb = [];
          st.notes.push('CVSS AU · NoOutputOfPriorPicsFlag = 0 → 출력 대기 그림을 bumping으로 모두 내보내고 DPB fullness = 0');
        }
      } else {
        dpb = dpb.filter(function (d) { if (!d.need && d.ref === 'u') { st.emptied.push(d.poc); return false; } return true; });
        while (dpb.length >= o.maxDec + 1) {
          if (!bump('C.5.2.2 — DPB ' + dpb.length + '장 ≥ 크기 ' + (o.maxDec + 1), st)) {
            bad.push('#' + n + ' (POC ' + p.poc + '): DPB에 ' + dpb.length + '장 — 출력할 그림이 없어 bumping으로 비울 수 없음(모두 참조 그림). 참조 그림 수가 DPB 크기를 넘는 입력');
            break;
          }
        }
      }
      st.before = snap();
      // C.3.4 — 저장, short-term
      var cur = { poc: p.poc, ref: 's', need: false, lat: 0 };
      dpb.push(cur);
      // C.5.2.3 — PicLatencyCount, 출력 대기 표시, 추가 bumping
      if (p.out) { dpb.forEach(function (d) { if (d !== cur && d.need && d.poc > p.poc) { d.lat++; } }); }
      cur.need = !!p.out;
      for (;;) {
        var nNeed = dpb.filter(function (d) { return d.need; }).length;
        var c1 = nNeed > o.reorder;
        var c2 = maxLat !== null && dpb.some(function (d) { return d.need && d.lat >= maxLat; });
        if (!c1 && !c2) { break; }
        bump(c1 ? 'C.5.2.3 — 출력 대기 ' + nNeed + '장 > 재정렬 한도 ' + o.reorder : 'C.5.2.3 — PicLatencyCount ≥ MaxLatencyPictures ' + maxLat, st);
      }
      st.after = snap();
      steps.push(st);
    });
    // 7.4.5의 뜻 — 같은 CVS 안에서 복호 순서로 앞이고 출력 순서(POC)로 뒤인 그림 수 ≤ dpb_max_num_reorder_pics,
    // 출력 순서로 앞이고 복호 순서로 뒤인 그림 수 ≤ MaxLatencyPictures.
    var cv = 0;
    o.seq.forEach(function (p, n) {
      if (p.cvss && n > 0) { cv++; }
      p.cv = cv;
    });
    o.seq.forEach(function (p, n) {
      var before = 0, after = 0;
      o.seq.forEach(function (q, m) {
        if (q.cv !== p.cv) { return; }
        if (m < n && q.poc > p.poc) { before++; }
        if (m > n && q.poc < p.poc) { after++; }
      });
      if (before > o.reorder) { bad.push('#' + n + ' (POC ' + p.poc + '): 복호 순서로 앞이고 출력 순서로 뒤인 그림이 ' + before + '장 > `dpb_max_num_reorder_pics` ' + o.reorder + '(7.4.5)'); }
      if (maxLat !== null && after > maxLat) { bad.push('#' + n + ' (POC ' + p.poc + '): 출력 순서로 앞이고 복호 순서로 뒤인 그림이 ' + after + '장 > MaxLatencyPictures ' + maxLat + '(7.4.5)'); }
    });
    return { steps: steps, outOrder: outOrder, bad: bad, maxLat: maxLat, left: dpb.filter(function (d) { return d.need; }).map(function (d) { return d.poc; }).sort(function (a, b) { return a - b; }) };
  }

  /* ---------- 4. 참조 크기 조건 (7.4.3.5 식 73·74, 8.3.2) ---------- */

  function chromaOf(idc) { for (var i = 0; i < T.CHROMA.length; i++) { if (T.CHROMA[i][0] === idc) { return T.CHROMA[i]; } } return T.CHROMA[1]; }
  // c·r: { w, h, l, rr, t, b(스케일링 창 offset), sub(sps_num_subpics_minus1), ctu(sps_log2_ctu_size_minus5) } · o: { cf, wMax, hMax, minCb }
  function scalWin(p, sw, sh) { return { w: p.w - sw * (p.rr + p.l), h: p.h - sh * (p.b + p.t) }; }
  function rpr(o, c, r) {
    var ch = chromaOf(o.cf), sw = ch[2], sh = ch[3], cw = scalWin(c, sw, sh), rw = scalWin(r, sw, sh), res = { sw: sw, sh: sh, cur: cw, ref: rw, conds: [], offs: [] };
    res.scaleX = tdiv(rw.w * 16384 + (cw.w >> 1), cw.w);                  // 8.3.2 RefPicScale[ 0 ]
    res.scaleY = tdiv(rw.h * 16384 + (cw.h >> 1), cw.h);
    var diffs = [];
    [['pps_pic_width_in_luma_samples', c.w, r.w], ['pps_pic_height_in_luma_samples', c.h, r.h], ['pps_scaling_win_left_offset', c.l, r.l],
      ['pps_scaling_win_right_offset', c.rr, r.rr], ['pps_scaling_win_top_offset', c.t, r.t], ['pps_scaling_win_bottom_offset', c.b, r.b], ['sps_num_subpics_minus1', c.sub, r.sub]]
      .forEach(function (x) { if (x[1] !== x[2]) { diffs.push(x[0]); } });
    res.diffs = diffs;
    res.rpca = diffs.length ? 1 : 0;                                      // RprConstraintsActiveFlag
    var m = Math.max(8, o.minCb);
    res.conds = [
      ['CurrPicScalWinWidthL × 2 ≥ refPicScalWinWidthL', cw.w * 2 + ' ≥ ' + rw.w, cw.w * 2 >= rw.w],
      ['CurrPicScalWinHeightL × 2 ≥ refPicScalWinHeightL', cw.h * 2 + ' ≥ ' + rw.h, cw.h * 2 >= rw.h],
      ['CurrPicScalWinWidthL ≤ refPicScalWinWidthL × 8', cw.w + ' ≤ ' + rw.w * 8, cw.w <= rw.w * 8],
      ['CurrPicScalWinHeightL ≤ refPicScalWinHeightL × 8', cw.h + ' ≤ ' + rw.h * 8, cw.h <= rw.h * 8],
      ['CurrPicScalWinWidthL × `sps_pic_width_max_in_luma_samples` ≥ refPicScalWinWidthL × ( `pps_pic_width_in_luma_samples` − Max( 8, MinCbSizeY ) )',
        cw.w * o.wMax + ' ≥ ' + rw.w * (c.w - m), cw.w * o.wMax >= rw.w * (c.w - m)],
      ['CurrPicScalWinHeightL × `sps_pic_height_max_in_luma_samples` ≥ refPicScalWinHeightL × ( `pps_pic_height_in_luma_samples` − Max( 8, MinCbSizeY ) )',
        cw.h * o.hMax + ' ≥ ' + rw.h * (c.h - m), cw.h * o.hMax >= rw.h * (c.h - m)]
    ];
    [['현재', c], ['참조', r]].forEach(function (x) {
      var p = x[1], okW = function (v) { return v >= -p.w * 15 && v < p.w; }, okH = function (v) { return v >= -p.h * 15 && v < p.h; };
      var ok = okW(sw * p.l) && okW(sw * p.rr) && okH(sh * p.t) && okH(sh * p.b) && okW(sw * (p.l + p.rr)) && okH(sh * (p.t + p.b));
      res.offs.push([x[0], ok]);
    });
    res.col = res.rpca === 0 && c.ctu === r.ctu;
    res.colWhy = res.rpca ? 'RprConstraintsActiveFlag = 1' : (c.ctu !== r.ctu ? '`sps_log2_ctu_size_minus5`가 다름' : '두 조건 모두 만족');
    return res;
  }

  /* ---------- 5. MaxDpbSize (A.4.1·A.4.2 식 1596) ---------- */

  function levelRow(lv) { for (var i = 0; i < T.LEVELS.length; i++) { if (T.LEVELS[i][0] === lv) { return T.LEVELS[i]; } } return T.LEVELS[0]; }
  // o: { level, w, h(sps_pic_*_max_in_luma_samples), maxDec, nEntries }
  function maxDpb(o) {
    var row = levelRow(o.level), ps = o.w * o.h, mlp = row[2], r = { row: row, ps: ps, mlp: mlp, maxDpbPicBuf: 8 };
    if (mlp === null) { r.na = true; return r; }
    if (2 * ps <= mlp) { r.mds = 2 * 8; r.branch = '2 × PicSizeMaxInSamplesY ≤ MaxLumaPs → 2 × maxDpbPicBuf'; }
    else if (3 * ps <= 2 * mlp) { r.mds = tdiv(3 * 8, 2); r.branch = '3 × PicSizeMaxInSamplesY ≤ 2 × MaxLumaPs → 3 × maxDpbPicBuf / 2'; }
    else { r.mds = 8; r.branch = '그 밖 → maxDpbPicBuf'; }
    r.lim = Math.floor(Math.sqrt(mlp * 8));
    r.checks = [
      ['PicSizeMaxInSamplesY ≤ MaxLumaPs (A.4.1 1)', ps + ' ≤ ' + mlp, ps <= mlp],
      ['폭 ≤ Sqrt( MaxLumaPs × 8 ) (A.4.1 2)', o.w + ' ≤ ' + Math.sqrt(mlp * 8).toFixed(1), o.w <= Math.sqrt(mlp * 8)],
      ['높이 ≤ Sqrt( MaxLumaPs × 8 ) (A.4.1 3)', o.h + ' ≤ ' + Math.sqrt(mlp * 8).toFixed(1), o.h <= Math.sqrt(mlp * 8)],
      ['`dpb_max_dec_pic_buffering_minus1` + 1 ≤ MaxDpbSize (A.4.2)', (o.maxDec + 1) + ' ≤ ' + r.mds, o.maxDec + 1 <= r.mds],
      ['`num_ref_entries` ≤ MaxDpbSize + 13 (7.4.11)', o.nEntries + ' ≤ ' + (r.mds + 13), o.nEntries <= r.mds + 13]
    ];
    return r;
  }

  var calc = {
    clip3: clip3, tdiv: tdiv, nutValue: nutValue, isIrap: isIrap, parsePics: parsePics, poc: poc, parseEntries: parseEntries, parseDpb: parseDpb,
    numActive: numActive, rpl: rpl, parseSeq: parseSeq, dpbSim: dpbSim, chromaOf: chromaOf, rpr: rpr, maxDpb: maxDpb, T: T
  };

  /* ---------- 근거 칩 ---------- */

  var POC = 'Decoding process for picture order count', RPLC = 'Decoding process for reference picture lists construction', MRK = 'Decoding process for reference picture marking';
  var GEN1 = 'General decoding process for generating unavailable reference pictures', GEN2 = 'Generation of one unavailable picture', GDP = 'General', DPC = 'Decoding process for a coded picture';
  var RPLS = 'Reference picture lists semantics', RPSS = 'Reference picture list structure semantics', SHS = 'Slice header semantics', PHS = 'Picture header structure semantics';
  var SPSS = 'Sequence parameter set RBSP semantics', PPSS = 'Picture parameter set RBSP semantics', DPBS = 'DPB parameters semantics', NUH = 'NAL unit header semantics';
  var C522 = 'Output and removal of pictures from the DPB', C523 = 'Additional bumping', C524 = '"Bumping" process', C34 = 'Current decoded picture marking and storage';
  var A41 = 'General tier and level limits', A42 = 'Profile-specific level limits', C4 = 'Bitstream conformance', SRC = 'Source, decoded and output picture formats';
  var R = {
    poc: [['8.3.1', POC, 15243, 'prevTid0Pic'], ['8.3.1', POC, 15255, 'ph_poc_msb_cycle_val'], ['8.3.1', POC, 15257, 'CLVSS'], ['8.3.1', POC, 15263, '(205)'],
      ['8.3.1', POC, 15272, '(206)'], ['7.4.3.4', SPSS, 11300, 'MaxPicOrderCntLsb'], ['8.3.1', POC, 15278, 'shall not be the same'], ['C.4', C4, 42388, 'MaxPicOrderCntLsb / 2']],
    out: [['8.1.1', GDP, 15105, 'NoOutputBeforeRecoveryFlag'], ['8.1.1', GDP, 15109, 'HandleCraAsClvsStartFlag'], ['8.1.1', GDP, 15115, 'NoOutputBeforeRecoveryFlag'],
      ['8.1.2', DPC, 15209, 'RASL'], ['8.1.2', DPC, 15211, 'recovering picture'], ['8.1.2', DPC, 15213, 'ph_pic_output_flag'], ['7.4.3.8', PHS, 12005, 'recoveryPointPocVal'], ['7.4.3.8', PHS, 12007, 'recovering pictures']],
    types: [['7.4.2.2', NUH, 10566, 'RADL or RASL'], ['7.4.2.2', NUH, 10570, 'shall not be a RADL or RASL'], ['7.4.2.2', NUH, 10574, 'IDR picture'], ['7.4.2.2', NUH, 10578, 'IDR_N_LP'],
      ['7.4.2.2', NUH, 10612, 'TemporalId'], ['7.4.2.2', NUH, 10614, 'STSA_NUT'], ['C.4', C4, 42338, 'GDR picture']],
    rpls: [['7.4.11', RPSS, 13789, 'sps_weighted_pred_flag'], ['7.4.11', RPSS, 13802, 'strp_entry_sign_flag'], ['7.4.10', RPLS, 13739, 'PocLsbLt'], ['7.4.10', RPLS, 13757, 'deltaPocMsbCycleLt'],
      ['7.4.10', RPLS, 13760, 'FullPocLt'], ['7.4.10', RPLS, 13752, 'delta_poc_msb_cycle_present_flag'], ['7.4.8', SHS, 13503, '(139)']],
    build: [['8.3.2', RPLC, 15318, 'DeltaPocValSt'], ['8.3.2', RPLC, 15324, 'pocBase'], ['8.3.2', RPLC, 15328, 'PocLsbLt'], ['8.3.2', RPLC, 15335, 'FullPocLt'],
      ['8.3.2', RPLC, 15376, 'active entries'], ['8.3.2', RPLC, 15382, 'no reference picture'], ['8.3.2', RPLC, 15388, 'NumRefIdxActive'], ['8.3.2', RPLC, 15390, 'present in the DPB'],
      ['8.3.2', RPLC, 15392, 'current picture'], ['8.3.2', RPLC, 15394, 'LTRP entry'], ['8.3.2', RPLC, 15396, 'LTRP entry']],
    mark: [['8.3.3', MRK, 15524, 'CLVSS'], ['8.3.3', MRK, 15526, 'used for long-term reference'], ['8.3.3', MRK, 15528, 'unused for reference'],
      ['8.3.4.1', GEN1, 15536, 'NoOutputBeforeRecoveryFlag'], ['8.3.4.1', GEN1, 15544, 'used for short-term reference'], ['8.3.4.1', GEN1, 15546, 'used for long-term reference'],
      ['8.3.4.1', GEN1, 15548, 'PictureOutputFlag'], ['8.3.4.2', GEN2, 15562, 'BitDepth'], ['8.3.4.2', GEN2, 15566, 'MODE_INTRA'], ['7.4.3.8', PHS, 11989, 'ph_inter_slice_allowed_flag']],
    dpb: [['C.5.2.2', C522, 42471, '8.3.3'], ['C.5.2.2', C522, 42485, 'NoOutputOfPriorPicsFlag'], ['C.5.2.2', C522, 42487, 'bumping'], ['C.5.2.2', C522, 42489, 'dpb_max_dec_pic_buffering_minus1'],
      ['C.3.4', C34, 42328, 'used for short-term reference'], ['C.5.2.3', C523, 42495, 'PicLatencyCount'], ['C.5.2.3', C523, 42499, 'needed for output'],
      ['C.5.2.3', C523, 42505, 'dpb_max_num_reorder_pics'], ['C.5.2.3', C523, 42507, 'MaxLatencyPictures'], ['C.5.2.4', C524, 42513, 'PicOrderCntVal'],
      ['C.5.2.4', C524, 42517, 'unused for reference'], ['7.4.5', DPBS, 13081, 'MaxLatencyPictures']],
    rpr: [['7.4.3.5', PPSS, 11753, 'CurrPicScalWinWidthL'], ['7.4.3.5', PPSS, 11756, 'CurrPicScalWinHeightL'], ['7.4.3.5', PPSS, 11761, 'refPicScalWinWidthL'],
      ['7.4.3.5', PPSS, 11765, 'refPicScalWinWidthL'], ['7.4.3.5', PPSS, 11769, 'MinCbSizeY'], ['7.4.3.5', PPSS, 11747, 'pps_scaling_win_left_offset'], ['8.3.2', RPLC, 15362, 'RefPicScale'],
      ['8.3.2', RPLC, 15366, 'RprConstraintsActiveFlag'], ['7.4.8', SHS, 13542, 'RprConstraintsActiveFlag'], ['7.4.3.4', SPSS, 11176, 'sps_ref_pic_resampling_enabled_flag'], ['6.2', SRC, 1580, 'SubWidthC']],
    mds: [['A.4.2', A42, 41220, 'MaxDpbSize'], ['A.4.2', A42, 41225, '(1596)'], ['A.4.2', A42, 41229, 'maxDpbPicBuf'], ['A.4.1', A41, 40955, 'PicSizeMaxInSamplesY'],
      ['A.4.1', A41, 40965, 'MaxLumaPs'], ['A.4.1', A41, 40993, 'Table A.2'], ['7.4.11', RPSS, 13773, 'MaxDpbSize'], ['7.4.5', DPBS, 13073, 'MaxDpbSize']],
    flow: [['8.1.2', DPC, 15191, '8.3.1'], ['8.1.2', DPC, 15193, '8.3.2'], ['8.1.2', DPC, 15195, '8.3.3'], ['8.1.2', DPC, 15197, '8.3.4'], ['8.1.2', DPC, 15201, '8.3.6'],
      ['8.1.2', DPC, 15205, 'used for short-term reference'], ['C.5.2.1', GDP, 42459, 'C.5.2.2'], ['C.5.2.2', C522, 42469, 'first DU'], ['C.5.2.3', C523, 42493, 'last DU']]
  };

  /* ---------- 그리기 도우미 ---------- */

  function F() { return window.InterFig; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function opts(list) { return list.map(function (v) { return { value: v, label: String(v) }; }); }
  function pick1(v, list) { v = Number(v); return list.indexOf(v) >= 0 ? v : list[0]; }
  function pickS(v, list) { return list.indexOf(v) >= 0 ? v : list[0]; }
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

  /* ---------- 그림 1. POC 계산기 ---------- */

  function typeCls(n) {
    if (isIrap(n)) { return 'rf-irap'; }
    if (n === 'GDR_NUT') { return 'rf-gdr'; }
    if (n === 'RASL_NUT') { return 'rf-rasl'; }
    if (n === 'RADL_NUT') { return 'rf-radl'; }
    return 'rf-trail';
  }

  var pocEngine = {
    side: true,
    defaults: function () { return { log2m4: 0, handle: 0, pics: 'CRA 0, TRAIL 8, TRAIL 4 t1, RASL 14 t2, TRAIL 12 t2, TRAIL 0 t0, TRAIL 4 t1' }; },
    normalize: function (p) {
      var q = copyP(p);
      q.log2m4 = pick1(p.log2m4, range(0, 12));
      q.handle = yn(p.handle);
      var r = parsePics(p.pics);
      q.list = r.pics.slice(0, 40); q.errs = r.errs;
      if (r.pics.length > 40) { q.errs.push('그림은 40장까지만 계산'); }
      return q;
    },
    controls: function (p) {
      return [
        { key: 'log2m4', label: '`sps_log2_max_pic_order_cnt_lsb_minus4`', value: p.log2m4, options: opts(range(0, 12)), note: 'MaxPicOrderCntLsb = 2^( 값 + 4 ) = ' + (1 << (p.log2m4 + 4)) },
        { key: 'handle', label: '나중 CRA·GDR을 CLVS 시작으로 다룸(외부 수단)', value: p.handle, options: YN, note: 'HandleCraAsClvsStartFlag · HandleGdrAsClvsStartFlag' },
        { key: 'pics', label: '복호 순서의 그림 — 유형 LSB [tN] [nr] [mN] [rcN] [o0] [eos], 쉼표로', type: 'text', value: p.pics,
          note: '유형 IDR·IDR_N_LP·CRA·GDR·TRAIL·STSA·RADL·RASL. t = TemporalId, nr = `ph_non_ref_pic_flag` 1, m = `ph_poc_msb_cycle_val`, rc = `ph_recovery_poc_cnt`, o0 = `ph_pic_output_flag` 0, eos = 앞에 EOS' }
      ];
    },
    render: function (p, kit, ctx) {
      var r = poc({ log2: p.log2m4 + 4, handle: p.handle, pics: p.list }), h = '';
      if (!r.pics.length) { return note(kit, '그림을 하나 이상 넣으세요.') + list(kit, '입력', p.errs, 'warn'); }
      h += this.strip(r, ctx);
      var rows = r.pics.map(function (x) {
        return { cells: [
          '#' + x.i, shortNut(x.nut) + (x.clvss ? ' (CLVSS)' : ''), String(x.tid) + (x.nonref ? ' · nr' : ''), String(x.lsb),
          x.prev >= 0 ? '#' + x.prev + ' (LSB ' + r.pics[x.prev].lsb + ', MSB ' + r.pics[x.prev].msb + ')' : '—', x.rule, String(x.msb), String(x.poc),
          (x.nobr !== undefined ? 'NoOutputBeforeRecoveryFlag ' + x.nobr + ' — ' + x.nobrWhy + (x.rpPoc !== undefined ? '; recoveryPointPocVal ' + x.rpPoc : '') + '. ' : '') + x.pof + ' — ' + x.pofWhy
        ], cls: x.pof ? '' : 'dim' };
      });
      h += wrap(F().gridTable(['순서', '유형', 'TemporalId', 'LSB', 'prevTid0Pic', 'PicOrderCntMsb (식 205)', 'MSB', 'POC (식 206)', '출력 (PictureOutputFlag)'], rows, kit,
        'MaxPicOrderCntLsb = ' + r.max + '. 흐린 줄은 PictureOutputFlag = 0. prevTid0Pic은 앞 그림 가운데 TemporalId 0, `ph_non_ref_pic_flag` 0, RASL·RADL이 아닌 마지막 그림.'));
      h += list(kit, '규격 제약에 걸린 것', r.bad, 'bad') + list(kit, '입력', p.errs, 'warn');
      if (!r.bad.length) { h += note(kit, '검사한 제약에는 걸리지 않음 — C.4 8번 조건은 현재·prevTid0Pic만 비교했다(규격은 RPL의 STRP와 출력 대기 그림도 넣음).'); }
      return h + chips(kit, R.poc.concat(R.out, R.types));
    },
    strip: function (r, ctx) {
      // 출력 순서 띠 — CVS마다 POC 순으로 늘어놓는다.
      var groups = {}, order = [];
      r.pics.forEach(function (x) { if (!groups[x.cvs]) { groups[x.cvs] = []; order.push(x.cvs); } groups[x.cvs].push(x); });
      var it = [], x0 = 0;
      order.forEach(function (c, gi) {
        var g = groups[c].slice().sort(function (a, b) { return a.poc - b.poc; });
        it.push({ t: 'text', x: x0, y: -0.55, text: 'CVS ' + (gi + 1), anchor: 'start', cls: 'xf-lab xf-lab-dim', s: 0.9 });
        g.forEach(function (x, k) {
          it.push({ t: 'rect', x: x0 + k + 0.05, y: 0, w: 0.9, h: 1.3, cls: 'rf-box ' + typeCls(x.nut) + (x.pof ? '' : ' rf-off') });
          it.push({ t: 'text', x: x0 + k + 0.5, y: 0.38, text: String(x.poc), cls: 'xf-lab' });
          it.push({ t: 'text', x: x0 + k + 0.5, y: 0.92, text: '#' + x.i, cls: 'xf-lab xf-lab-dim', s: 0.88 });
        });
        x0 += g.length + 0.6;
      });
      var w = Math.max(4, x0 - 0.6), px = Math.min(F().fitWidth(ctx, 620), Math.max(260, w * 46));
      return '<div class="xf-fig">' + F().svg({ xMin: -0.1, yMin: -1.0, xMax: w + 0.1, yMax: 1.45, px: px, font: 14, label: '출력 순서 띠 — 칸 위는 POC, 아래는 복호 순서', items: it }) +
        legend([['rf-k-irap', 'IRAP'], ['rf-k-gdr', 'GDR'], ['rf-k-rasl', 'RASL'], ['rf-k-radl', 'RADL'], ['rf-k-trail', 'TRAIL·STSA'], ['rf-k-off', '출력 안 함']]) + '</div>';
    },
    presets: [
      { label: 'LSB 감김 (Max 16)', params: { log2m4: 0, handle: 0, pics: 'IDR 0, TRAIL 4, TRAIL 2 t1, TRAIL 8, TRAIL 6 t1, TRAIL 12, TRAIL 10 t1, TRAIL 0, TRAIL 14 t1, TRAIL 4, TRAIL 2 t1' } },
      { label: 'CRA에서 시작 — RASL 출력 안 함', params: { log2m4: 4, handle: 0, pics: 'CRA 32, RASL 28 t1, RADL 30 t1, TRAIL 40, TRAIL 36 t1' } },
      { label: '중간 CRA를 CLVS 시작으로', params: { log2m4: 4, handle: 1, pics: 'IDR 0, TRAIL 8, TRAIL 4 t1, CRA 16, RASL 12 t1, TRAIL 24, TRAIL 20 t1' } },
      { label: 'GDR과 recovering 그림', params: { log2m4: 4, handle: 0, pics: 'GDR 0 rc3, TRAIL 1, TRAIL 2, TRAIL 3, TRAIL 4' } },
      { label: 'prevTid0Pic 건너뛰기', params: { log2m4: 0, handle: 0, pics: 'IDR 0, TRAIL 6, TRAIL 3 t1, TRAIL 13 nr, TRAIL 2 t1' } },
      { label: 'MSB 순환 값을 직접', params: { log2m4: 0, handle: 0, pics: 'IDR 4 m2, TRAIL 8, TRAIL 6 t1' } },
      { label: 'C.4 8번 위반 — 차가 Max/2', params: { log2m4: 0, handle: 0, pics: 'IDR 0, TRAIL 8' } }
    ]
  };
  withDefaults(pocEngine);

  /* ---------- 그림 2. RPL 구성기 ---------- */

  var rplEngine = {
    side: true,
    defaults: function () {
      return { log2m4: 4, cur: 24, slice: 'B', wp: 0, lth: 0, dpb: '16, 8, 32, 4, 0l, 20u', l0: 'S-8, S-8, L0', l1: 'S+8, S-24', override: 0, act0: 1, act1: 0, def0: 1, def1: 0, cvss: 'none', bd: 10 };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.log2m4 = pick1(p.log2m4, range(0, 12));
      q.cur = Math.round(Number(p.cur)) || 0;
      q.slice = pickS(p.slice, ['B', 'P', 'I']);
      q.wp = yn(p.wp); q.lth = yn(p.lth); q.override = yn(p.override);
      q.act0 = pick1(p.act0, range(0, 14)); q.act1 = pick1(p.act1, range(0, 14)); q.def0 = pick1(p.def0, range(0, 14)); q.def1 = pick1(p.def1, range(0, 14));
      q.cvss = pickS(p.cvss, ['none', 'IDR', 'CRA', 'GDR']);
      q.bd = pick1(p.bd, [8, 10, 12]);
      var d = parseDpb(p.dpb), a = parseEntries(p.l0), b = parseEntries(p.l1);
      q.D = d.dpb.slice(0, 16); q.E0 = a.es.slice(0, 16); q.E1 = b.es.slice(0, 16);
      q.errs = d.errs.concat(a.errs, b.errs);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'log2m4', label: '`sps_log2_max_pic_order_cnt_lsb_minus4`', value: p.log2m4, options: opts(range(0, 12)), group: '그림과 DPB', note: 'MaxPicOrderCntLsb = ' + (1 << (p.log2m4 + 4)) },
        { key: 'cur', label: '현재 그림 POC', type: 'number', value: p.cur },
        { key: 'cvss', label: '현재 그림', value: p.cvss, options: [{ value: 'none', label: '보통 그림' }, { value: 'IDR', label: 'IDR (RPL 있음)' }, { value: 'CRA', label: 'CRA · NoOutputBeforeRecoveryFlag 1' }, { value: 'GDR', label: 'GDR · NoOutputBeforeRecoveryFlag 1' }],
          note: 'IDR·CRA·GDR을 고르면 8.3.4가 돈다' },
        { key: 'dpb', label: 'DPB의 그림 — POC[s|l|u] (s 생략 가능), 쉼표로', type: 'text', value: p.dpb, note: 's = short-term, l = long-term, u = 참조 아님(출력 대기 등)' },
        { key: 'slice', label: '`sh_slice_type`', value: p.slice, options: opts(['B', 'P', 'I']), group: '슬라이스' },
        { key: 'wp', label: '`sps_weighted_pred_flag` | | `sps_weighted_bipred_flag`', value: p.wp, options: YN, note: '1이면 i ≠ 0 STRP의 차가 0일 수 있다' },
        { key: 'lth', label: '`ltrp_in_header_flag`', value: p.lth, options: YN, note: 'LTRP의 LSB를 어디서 읽나' },
        { key: 'override', label: '`sh_num_ref_idx_active_override_flag`', value: p.override, options: YN },
        { key: 'act0', label: '`sh_num_ref_idx_active_minus1`[ 0 ]', value: p.act0, options: opts(range(0, 14)) },
        { key: 'act1', label: '`sh_num_ref_idx_active_minus1`[ 1 ]', value: p.act1, options: opts(range(0, 14)) },
        { key: 'def0', label: '`pps_num_ref_idx_default_active_minus1`[ 0 ]', value: p.def0, options: opts(range(0, 14)) },
        { key: 'def1', label: '`pps_num_ref_idx_default_active_minus1`[ 1 ]', value: p.def1, options: opts(range(0, 14)) },
        { key: 'bd', label: 'BitDepth (생성 그림의 샘플 값)', value: p.bd, options: opts([8, 10, 12]) },
        { key: 'l0', label: 'RPL 0 항목 — S±Δ, Ln, LnmK', type: 'text', value: p.l0, group: '`ref_pic_list_struct`( 0, · )', note: 'S±Δ = STRP(앞 STRP 항목에서의 POC 차, 첫 항목은 현재에서), Ln = LTRP LSB n, LnmK = 거기에 `delta_poc_msb_cycle_lt` K' },
        { key: 'l1', label: 'RPL 1 항목', type: 'text', value: p.l1, group: '`ref_pic_list_struct`( 1, · )' }
      ];
    },
    render: function (p, kit, ctx) {
      var r = rpl({ log2: p.log2m4 + 4, cur: p.cur, slice: p.slice, wp: p.wp, lth: p.lth, dpb: p.D, lists: [p.E0, p.E1], override: p.override,
        act: [p.act0, p.act1], def: [p.def0, p.def1], cvss: p.cvss, bd: p.bd });
      var h = this.axis(p, r, ctx);
      if (p.cvss !== 'none' && p.D.some(function (d) { return d.mark !== 'u'; })) { h += note(kit, '규격 차례는 목록 구성(8.3.2) → marking(8.3.3) → 생성(8.3.4)이다. CLVSS 그림이면 marking이 DPB의 참조 그림을 모두 "unused for reference"로 하므로, 목록 구성에서 그 그림을 가리킨 항목은 그대로 남고 생성은 "no reference picture" 항목에만 일어난다.'); }
      if (r.slice !== p.slice) { h += note(kit, 'IRAP 그림(독립 층)은 `ph_inter_slice_allowed_flag` = 0이라 모든 슬라이스가 I다 — 그래서 NumRefIdxActive = 0이고 항목은 모두 비활성(뒤 그림을 위해 남기는 목록).'); }
      r.lists.forEach(function (L) {
        h += '<h4>RefPicList[ ' + L.i + ' ] — num_ref_entries ' + L.n + ', NumRefIdxActive ' + L.active + ' (' + kit.fmt(L.activeWhy) + ')</h4>';
        if (!L.rows.length) { h += note(kit, '항목 없음'); return; }
        h += wrap(F().gridTable(['j', '구문 값 (7.3.10)', '유도 (7.4.11·7.4.10·식 209)', '가리키는 그림', '활성'], L.rows.map(function (x) {
          var pic = x.pic ? 'POC ' + x.pic.poc + ' (' + x.pic.mark + ')' : (x.genPic ? '"no reference picture" → 생성 (POC ' + x.genPic.poc + ')' : '"no reference picture"');
          return { cells: [String(x.j) + ' ' + (x.k === 'S' ? 'STRP' : 'LTRP'), x.syn.join(', '), x.der.join('; '), pic, x.act ? '활성' : '비활성'], cls: x.act ? '' : 'dim' };
        }), kit, null));
      });
      h += '<h4>marking (8.3.3) — 이 그림의 첫 슬라이스</h4>';
      h += r.mark.length ? F().gridTable(['POC', '전', '후', '까닭'], r.mark.map(function (m) {
        return { cells: [String(m.poc), MARK[m.before], MARK[m.after], m.why], on: m.before !== m.after };
      }), kit, null) : note(kit, 'DPB가 비어 있음');
      if (r.gen.length) {
        h += '<h4>없는 참조 생성 (8.3.4)</h4>' + F().gridTable(['항목', 'PicOrderCntVal', 'marking', '샘플 · 모드', 'PictureOutputFlag'], r.gen.map(function (g) {
          return { cells: ['RefPicList[ ' + g.list + ' ][ ' + g.j + ' ]', String(g.poc) + (g.lsb !== undefined ? ' (`ph_pic_order_cnt_lsb` ' + g.lsb + ')' : ''), MARK[g.mark], 'S_L = S_Cb = S_Cr = ' + g.sample + ', CuPredMode MODE_INTRA', '0'] };
        }), kit, null);
      }
      h += list(kit, '규격 제약에 걸린 것', r.bad, 'bad') + list(kit, '참고', r.info, '') + list(kit, '입력', p.errs, 'warn');
      return h + chips(kit, R.rpls.concat(R.build, R.mark));
    },
    axis: function (p, r, ctx) {
      // POC 수직선 — 가운데 줄에 DPB 그림과 현재 그림, 위에 RPL 0 항목, 아래에 RPL 1 항목.
      var pocs = [p.cur];
      p.D.forEach(function (d) { pocs.push(d.poc); });
      r.lists.forEach(function (L) { L.rows.forEach(function (x) { if (x.poc !== null && x.poc !== undefined) { pocs.push(x.poc); } }); });
      var uniq = pocs.filter(function (v, i) { return pocs.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
      var X = {}; uniq.forEach(function (v, i) { X[v] = i * 1.6; });      // 고른 POC만 같은 간격으로 늘어놓는다
      var n = uniq.length, it = [];
      it.push({ t: 'line', x1: -0.5, y1: 2, x2: (n - 1) * 1.6 + 0.5, y2: 2, cls: 'rf-axis' });
      uniq.forEach(function (v) { it.push({ t: 'text', x: X[v], y: 2.55, text: String(v), cls: 'xf-lab xf-lab-dim', s: 0.9 }); });
      p.D.forEach(function (d) { it.push({ t: 'rect', x: X[d.poc] - 0.38, y: 1.62, w: 0.76, h: 0.76, cls: 'rf-pic rf-m' + d.mark }); });
      it.push({ t: 'rect', x: X[p.cur] - 0.42, y: 1.58, w: 0.84, h: 0.84, cls: 'rf-pic rf-cur' });
      it.push({ t: 'text', x: X[p.cur], y: 2, text: '현재', cls: 'xf-lab', s: 0.86 });
      r.lists.forEach(function (L) {
        var y = L.i === 0 ? 0.55 : 3.45, used = {};
        L.rows.forEach(function (x) {
          // LSB만 가진 LTRP는 찾은 그림 자리에, 못 찾았으면 그리지 않는다.
          var at = x.poc !== null && x.poc !== undefined ? x.poc : (x.pic ? x.pic.poc : null);
          if (at === null || X[at] === undefined) { return; }
          var k = used[at] || 0; used[at] = k + 1;
          var yy = L.i === 0 ? y - k * 0.5 : y + k * 0.5;
          it.push({ t: 'text', x: X[at], y: yy, text: 'L' + L.i + '[' + x.j + ']', cls: 'xf-lab ' + (x.act ? 'rf-act' : 'xf-lab-dim'), s: 0.88 });
          if (k === 0) { it.push({ t: 'line', x1: X[at], y1: L.i === 0 ? y + 0.25 : y - 0.25, x2: X[at], y2: L.i === 0 ? 1.6 : 2.4, cls: x.pic || x.genPic ? 'rf-link' : 'rf-miss' }); }
        });
      });
      var px = Math.min(F().fitWidth(ctx, 620), Math.max(300, n * 90));
      return '<div class="xf-fig">' + F().svg({ xMin: -0.9, yMin: -0.9, xMax: (n - 1) * 1.6 + 0.9, yMax: 4.4, px: px, font: 14, label: 'POC 수직선 위의 DPB 그림과 RPL 항목', items: it }) +
        legend([['rf-k-cur', '현재 그림'], ['rf-k-ms', 'short-term'], ['rf-k-ml', 'long-term'], ['rf-k-mu', '참조 아님'], ['rf-k-miss', '가리킬 그림 없음']]) + '</div>';
    },
    presets: [
      { label: 'B 슬라이스 기본', params: {} },
      { label: 'STRP 차는 앞 항목 기준', params: { cur: 8, dpb: '0, 4, 16', l0: 'S-4, S-4, S+16', l1: 'S+8, S-12, S-4', slice: 'B', override: 1, act0: 1, act1: 0 } },
      { label: 'LTRP — LSB만 / MSB까지', params: { log2m4: 0, cur: 40, dpb: '36, 32, 3l, 24l', l0: 'S-4, L3, L8m1', l1: 'S-8', slice: 'P', override: 0, def0: 2 } },
      { label: 'LSB가 겹치는 LTRP', params: { log2m4: 0, cur: 40, dpb: '36, 3, 19', l0: 'S-4, L3', l1: '', slice: 'P', override: 0, def0: 0 } },
      { label: '가중 예측 — 같은 그림 두 번', params: { cur: 16, wp: 1, dpb: '8, 0', l0: 'S-8, S0, S-8', l1: 'S-8', slice: 'P', override: 1, act0: 2 } },
      { label: '활성 항목이 비었음', params: { cur: 24, dpb: '16', l0: 'S-8, S-4', l1: 'S-8', slice: 'P', override: 1, act0: 1 } },
      { label: 'CRA에서 시작 — 생성', params: { cur: 32, cvss: 'CRA', dpb: '', l0: 'S-8, S-16', l1: 'S-8', slice: 'I' } }
    ]
  };
  withDefaults(rplEngine);

  /* ---------- 그림 3. DPB 시뮬레이터 ---------- */

  function picSpans(list0, cur) {
    if (!list0.length) { return '<span class="rf-empty">비어 있음</span>'; }
    return list0.slice().sort(function (a, b) { return a.poc - b.poc; }).map(function (d) {
      var c = 'rf-chip' + (d.ref !== 'u' ? ' rf-c-ref' : '') + (d.need ? ' rf-c-need' : '') + (d.poc === cur ? ' rf-c-cur' : '');
      var t = (d.ref !== 'u' ? '참조' : '참조 아님') + ' · ' + (d.need ? '출력 대기, PicLatencyCount ' + d.lat : '출력 대기 아님');
      return '<span class="' + c + '" title="' + esc(t) + '">' + d.poc + (d.need ? '<sup>' + d.lat + '</sup>' : '') + '</span>';
    }).join('');
  }

  var dpbEngine = {
    side: true,
    defaults: function () {
      return { maxDec: 4, reorder: 3, lat: 0, seq: '*0, 8:0, 4:0 8, 2:0 4 8, 1:2 4 8, 3:2 4 8, 6:4 8, 5:4 6 8, 7:6 8, 16:8, 12:8 16, 10:8 12 16, 9:8 10 12 16, 11:10 12 16, 14:12 16, 13:12 14 16, 15:14 16' };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.maxDec = pick1(p.maxDec, range(0, 15));
      q.reorder = clip3(0, q.maxDec, pick1(p.reorder, range(0, 15)));
      q.lat = pick1(p.lat, range(0, 8));
      var s = parseSeq(p.seq);
      q.S = s.seq.slice(0, 40); q.errs = s.errs;
      return q;
    },
    controls: function (p) {
      return [
        { key: 'maxDec', label: '`dpb_max_dec_pic_buffering_minus1`', value: p.maxDec, options: opts(range(0, 15)), note: 'DPB 크기 = 값 + 1 = ' + (p.maxDec + 1) },
        { key: 'reorder', label: '`dpb_max_num_reorder_pics`', value: p.reorder, options: opts(range(0, p.maxDec)), note: '0..`dpb_max_dec_pic_buffering_minus1`' },
        { key: 'lat', label: '`dpb_max_latency_increase_plus1`', value: p.lat, options: opts(range(0, 8)), note: p.lat ? 'MaxLatencyPictures = ' + (p.reorder + p.lat - 1) : '0이면 지연 한도 없음' },
        { key: 'seq', label: '복호 순서 — [*|*n]POC[x][:참조 POC …], 쉼표로', type: 'text', value: p.seq,
          note: '* = CVSS AU의 첫 그림, *n = 그중 `sh_no_output_of_prior_pics_flag` 1, x = PictureOutputFlag 0, : 뒤 = 이 그림의 RPL 항목이 가리키는 POC(나머지는 marking에서 "unused for reference")' }
      ];
    },
    render: function (p, kit) {
      var r = dpbSim({ maxDec: p.maxDec, reorder: p.reorder, lat: p.lat, seq: p.S });
      if (!r.steps.length) { return note(kit, '그림을 하나 이상 넣으세요.') + list(kit, '입력', p.errs, 'warn'); }
      var h = '<p class="rf-outline"><b>출력 순서</b> ' + (r.outOrder.length ? r.outOrder.join(' → ') : '아직 없음') +
        (r.left.length ? ' <span class="rf-dim">(마지막 그림까지 넣은 뒤에도 출력 대기: ' + r.left.join(', ') + ')</span>' : '') + '</p>';
      h += '<div class="xf-tw" tabindex="0" role="region" aria-label="DPB 단계표"><table class="xf-grid rf-dpb"><thead><tr><th scope="col">#</th><th scope="col">현재</th><th scope="col">① marking · 제거 (C.5.2.2)</th>' +
        '<th scope="col">넣기 전 DPB</th><th scope="col">출력 (bumping)</th><th scope="col">② 넣고 추가 bumping 뒤 (C.3.4·C.5.2.3)</th></tr></thead><tbody>';
      r.steps.forEach(function (s) {
        var a = [];
        if (s.unmarked.length) { a.push('"unused for reference": ' + s.unmarked.join(', ')); }
        if (s.missing.length) { a.push('DPB에 없는 참조: ' + s.missing.join(', ')); }
        if (s.emptied.length) { a.push('비움: ' + s.emptied.join(', ')); }
        if (s.dropped.length) { a.push('출력 없이 버림: ' + s.dropped.join(', ')); }
        s.notes.forEach(function (t) { a.push(t); });
        h += '<tr><th scope="row">' + s.n + '</th><td>' + (s.cvss ? '<b>' + s.poc + '</b> (CVSS)' : String(s.poc)) + '</td><td>' + (a.length ? kit.fmt(a.join(' · ')) : '—') + '</td>' +
          '<td class="rf-cell">' + picSpans(s.before, null) + '</td><td>' +
          (s.out.length ? s.out.map(function (o) { return '<b>' + o.poc + '</b> <span class="rf-dim">' + kit.fmt(o.why) + (o.freed ? ' · 버퍼 비움' : '') + '</span>'; }).join('<br>') : '—') + '</td>' +
          '<td class="rf-cell">' + picSpans(s.after, s.poc) + '</td></tr>';
      });
      h += '</tbody></table></div>';
      h += legend([['rf-k-ref', '참조 그림'], ['rf-k-need', '출력 대기 (위 첨자 = PicLatencyCount)'], ['rf-k-plain', '참조 아님 · 출력 대기 아님'], ['rf-k-curc', '방금 넣은 그림']]);
      h += list(kit, '규격 제약에 걸린 것', r.bad, 'bad') + list(kit, '입력', p.errs, 'warn');
      h += note(kit, 'C.5.2(출력 순서 DPB)를 따랐다. 참조 POC 목록은 RPL 항목을 대신한다 — STRP·LTRP 구분과 층은 넣지 않았다. 같은 AU의 여러 층, 출력 시각(C.3)은 다루지 않는다.');
      return h + chips(kit, R.dpb);
    },
    presets: [
      { label: '계층 GOP 8 — 재정렬 3', params: {} },
      { label: '재정렬 0 — 바로 출력', params: { reorder: 0, seq: '*0, 1:0, 2:1, 3:2, 4:3' } },
      { label: '지연 한도로 꺼냄', params: { maxDec: 6, reorder: 5, lat: 1, seq: '*0, 8:0, 4:0 8, 2:0 4 8, 1:0 2 4 8, 3:2 4 8, 6:4 8' } },
      { label: 'DPB가 차서 꺼냄', params: { maxDec: 2, reorder: 2, seq: '*0, 8:0, 4:0 8, 2:4 8, 6:4 8' } },
      { label: '새 CVS · 앞 그림 출력', params: { maxDec: 4, reorder: 2, seq: '*0, 8:0, 4:0 8, *0, 4:0' } },
      { label: '새 CVS · 앞 그림 출력 안 함', params: { maxDec: 4, reorder: 2, seq: '*0, 8:0, 4:0 8, *n0, 4:0' } },
      { label: 'PictureOutputFlag 0', params: { maxDec: 4, reorder: 1, seq: '*0, 4:0, 2x:0 4, 1:0 2 4, 3:2 4' } }
    ]
  };
  withDefaults(dpbEngine);

  /* ---------- 그림 4. 참조 크기 조건 ---------- */

  var rprEngine = {
    side: true,
    defaults: function () {
      return { cf: 1, wMax: 1920, hMax: 1080, minCb: 8, cw: 1920, chh: 1080, cl: 0, cr: 0, ct: 0, cb: 0, csub: 0, cctu: 2, rw: 960, rh: 540, rl: 0, rr: 0, rt: 0, rb: 0, rsub: 0, rctu: 2 };
    },
    normalize: function (p) {
      var q = copyP(p), big = 65535;
      q.cf = pick1(p.cf, [0, 1, 2, 3]);
      ['wMax', 'hMax', 'cw', 'chh', 'rw', 'rh'].forEach(function (k) { q[k] = int(p[k], 8, big); });
      q.minCb = pick1(p.minCb, [4, 8, 16, 32, 64]);
      ['cl', 'cr', 'ct', 'cb', 'rl', 'rr', 'rt', 'rb'].forEach(function (k) { q[k] = int(p[k], -big, big); });
      q.csub = int(p.csub, 0, 599); q.rsub = int(p.rsub, 0, 599);
      q.cctu = pick1(p.cctu, [0, 1, 2]); q.rctu = pick1(p.rctu, [0, 1, 2]);
      return q;
    },
    controls: function (p) {
      var ctu = [{ value: 0, label: '0 (32)' }, { value: 1, label: '1 (64)' }, { value: 2, label: '2 (128)' }];
      return [
        { key: 'cf', label: '`sps_chroma_format_idc`', value: p.cf, options: T.CHROMA.map(function (c) { return { value: c[0], label: c[0] + ' — ' + c[1] }; }), group: 'SPS (현재 그림)', note: 'SubWidthC · SubHeightC (Table 2)' },
        { key: 'wMax', label: '`sps_pic_width_max_in_luma_samples`', type: 'number', value: p.wMax, min: 8 },
        { key: 'hMax', label: '`sps_pic_height_max_in_luma_samples`', type: 'number', value: p.hMax, min: 8 },
        { key: 'minCb', label: 'MinCbSizeY', value: p.minCb, options: opts([4, 8, 16, 32, 64]) },
        { key: 'cw', label: '`pps_pic_width_in_luma_samples`', type: 'number', value: p.cw, group: '현재 그림 (PPS)' },
        { key: 'chh', label: '`pps_pic_height_in_luma_samples`', type: 'number', value: p.chh },
        { key: 'cl', label: '`pps_scaling_win_left_offset`', type: 'number', value: p.cl },
        { key: 'cr', label: '`pps_scaling_win_right_offset`', type: 'number', value: p.cr },
        { key: 'ct', label: '`pps_scaling_win_top_offset`', type: 'number', value: p.ct },
        { key: 'cb', label: '`pps_scaling_win_bottom_offset`', type: 'number', value: p.cb },
        { key: 'csub', label: '`sps_num_subpics_minus1`', type: 'number', value: p.csub, min: 0 },
        { key: 'cctu', label: '`sps_log2_ctu_size_minus5`', value: p.cctu, options: ctu },
        { key: 'rw', label: '참조 `pps_pic_width_in_luma_samples`', type: 'number', value: p.rw, group: '참조 그림' },
        { key: 'rh', label: '참조 `pps_pic_height_in_luma_samples`', type: 'number', value: p.rh },
        { key: 'rl', label: '참조 left offset', type: 'number', value: p.rl },
        { key: 'rr', label: '참조 right offset', type: 'number', value: p.rr },
        { key: 'rt', label: '참조 top offset', type: 'number', value: p.rt },
        { key: 'rb', label: '참조 bottom offset', type: 'number', value: p.rb },
        { key: 'rsub', label: '참조 `sps_num_subpics_minus1`', type: 'number', value: p.rsub, min: 0 },
        { key: 'rctu', label: '참조 `sps_log2_ctu_size_minus5`', value: p.rctu, options: ctu }
      ];
    },
    render: function (p, kit, ctx) {
      var c = { w: p.cw, h: p.chh, l: p.cl, rr: p.cr, t: p.ct, b: p.cb, sub: p.csub, ctu: p.cctu }, rf = { w: p.rw, h: p.rh, l: p.rl, rr: p.rr, t: p.rt, b: p.rb, sub: p.rsub, ctu: p.rctu };
      var r = rpr({ cf: p.cf, wMax: p.wMax, hMax: p.hMax, minCb: p.minCb }, c, rf), h = this.boxes(r, ctx);
      h += F().kvTable([
        ['SubWidthC · SubHeightC (Table 2)', r.sw + ' · ' + r.sh],
        ['CurrPicScalWinWidthL × HeightL (식 73·74)', r.cur.w + ' × ' + r.cur.h + ' — 현재'],
        ['refPicScalWinWidthL × HeightL', r.ref.w + ' × ' + r.ref.h + ' — 참조(그 그림의 CurrPicScalWin 값)'],
        ['RefPicScale[ 0 ] · [ 1 ] (8.3.2)', r.scaleX + ' · ' + r.scaleY + ' (16384 = 1배; ' + (r.scaleX / 16384).toFixed(4) + ' · ' + (r.scaleY / 16384).toFixed(4) + ')'],
        ['RprConstraintsActiveFlag (8.3.2)', r.rpca + (r.diffs.length ? ' — 다른 값: `' + r.diffs.join('`, `') + '`' : ' — 일곱 값이 모두 같음')],
        ['활성 항목으로 쓰려면', r.rpca ? '`sps_ref_pic_resampling_enabled_flag` = 1이어야 함(7.4.3.4)' : '제약 없음'],
        ['collocated 그림이 될 수 있나 (7.4.8)', (r.col ? '예' : '아니오') + ' — ' + r.colWhy]
      ], kit);
      h += F().gridTable(['7.4.3.5 조건 (참조 그림마다)', '값', '판정'], r.conds.map(function (x) { return { cells: [x[0], x[1], verdict(x[2])], cls: x[2] ? '' : 'rf-ng' }; }), kit, null);
      h += F().gridTable(['스케일링 창 offset 범위 (7.4.3.5)', '판정'], r.offs.map(function (x) { return { cells: [x[0] + ' — 각 offset × SubWidthC(SubHeightC)와 두 offset 합이 −폭 × 15 이상 폭 미만', verdict(x[1])], cls: x[1] ? '' : 'rf-ng' }; }), kit, null);
      h += note(kit, 'RefPicScale로 위치를 옮기고 필터를 고르는 움직임 보상 쪽은 인터 카드에서 다룬다.');
      return h + '<p class="ov-links"><a href="inter.html#t-rpr">인터 카드 — RPR 보간 →</a></p>' + chips(kit, R.rpr);
    },
    boxes: function (r, ctx) {
      var W = Math.max(r.cur.w, r.ref.w, 1), H = Math.max(r.cur.h, r.ref.h, 1), it = [], gap = W * 0.12;
      it.push({ t: 'rect', x: 0, y: 0, w: r.cur.w, h: r.cur.h, cls: 'rf-win rf-wcur' });
      it.push({ t: 'text', x: r.cur.w / 2, y: r.cur.h / 2, text: '현재 ' + r.cur.w + '×' + r.cur.h, cls: 'xf-lab', s: 0.95 });
      it.push({ t: 'rect', x: W + gap, y: 0, w: r.ref.w, h: r.ref.h, cls: 'rf-win rf-wref' });
      it.push({ t: 'text', x: W + gap + r.ref.w / 2, y: r.ref.h / 2, text: '참조 ' + r.ref.w + '×' + r.ref.h, cls: 'xf-lab', s: 0.95 });
      var px = Math.min(F().fitWidth(ctx, 520), 520);
      return '<div class="xf-fig">' + F().svg({ xMin: -W * 0.02, yMin: -H * 0.04, xMax: 2 * W + gap + W * 0.02, yMax: H * 1.04, px: px, font: 14, label: '현재와 참조의 스케일링 창 크기(같은 축척)', items: it }) + '</div>';
    },
    presets: [
      { label: '참조가 절반 크기', params: {} },
      { label: '같은 크기', params: { rw: 1920, rh: 1080 } },
      { label: '참조가 2배보다 큼 — 어김', params: { cw: 960, chh: 540, rw: 1928, rh: 1080 } },
      { label: '참조가 1/8보다 작음 — 어김', params: { rw: 232, rh: 128 } },
      { label: '크기 같고 창만 다름', params: { rw: 1920, rh: 1080, rl: 8 } },
      { label: 'CTU 크기가 다름', params: { rw: 1920, rh: 1080, rctu: 1 } }
    ]
  };
  withDefaults(rprEngine);

  /* ---------- 그림 5. MaxDpbSize ---------- */

  var mdsEngine = {
    defaults: function () { return { level: '5.1', w: 3840, h: 2160, maxDec: 7, nEntries: 8 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.level = pickS(p.level, T.LEVELS.map(function (l) { return l[0]; }));
      q.w = int(p.w, 8, 65535); q.h = int(p.h, 8, 65535);
      q.maxDec = int(p.maxDec, 0, 63); q.nEntries = int(p.nEntries, 0, 99);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'level', label: 'Level (Table A.2)', value: p.level, options: T.LEVELS.map(function (l) { return { value: l[0], label: l[0] + ' (general_level_idc ' + l[1] + ')' }; }) },
        { key: 'w', label: '`sps_pic_width_max_in_luma_samples`', type: 'number', value: p.w, min: 8 },
        { key: 'h', label: '`sps_pic_height_max_in_luma_samples`', type: 'number', value: p.h, min: 8 },
        { key: 'maxDec', label: '`dpb_max_dec_pic_buffering_minus1`', type: 'number', value: p.maxDec, min: 0 },
        { key: 'nEntries', label: '`num_ref_entries`', type: 'number', value: p.nEntries, min: 0 }
      ];
    },
    render: function (p, kit) {
      var r = maxDpb(p), h;
      if (r.na) { return note(kit, 'level 15.5는 Table A.2에 MaxLumaPs가 없고(\'-\'), A.4.2의 MaxDpbSize 조건은 "level 15.5가 아닐 때" 적용된다.') + chips(kit, R.mds); }
      h = F().kvTable([
        ['MaxLumaPs (Table A.2)', r.mlp.toLocaleString('en-US').replace(/,/g, ' ')],
        ['PicSizeMaxInSamplesY (단일 층 OLS)', p.w + ' × ' + p.h + ' = ' + r.ps.toLocaleString('en-US').replace(/,/g, ' ')],
        ['MaxDpbSize (식 1596, maxDpbPicBuf = 8)', r.mds + ' — ' + r.branch]
      ], kit);
      h += F().gridTable(['조건', '값', '판정'], r.checks.map(function (x) { return { cells: [x[0], x[1], verdict(x[2])], cls: x[2] ? '' : 'rf-ng' }; }), kit, null);
      h += note(kit, '다층 OLS는 PicSizeMaxInSamplesY를 VPS의 `vps_ols_dpb_pic_width`·`_height`로 정한다(A.4.1). A.4.2의 이 제약은 still picture 프로파일에는 적용되지 않는다(A.4.2 NOTE). RPL 구성의 setOfRefPics(같은 층의 서로 다른 참조 그림)는 MaxDpbSize − 1 = ' + (r.mds - 1) + ' 이하여야 한다(8.3.2).');
      return h + chips(kit, R.mds.concat([['8.3.2', RPLC, 15398, 'setOfRefPics']]));
    },
    presets: [
      { label: '4K · level 5.1', params: {} },
      { label: '1080p · level 5.1', params: { w: 1920, h: 1080 } },
      { label: '1080p · level 4.1', params: { level: '4.1', w: 1920, h: 1080 } },
      { label: '8K · level 6.1 — DPB 10장은 넘침', params: { level: '6.1', w: 7680, h: 4320, maxDec: 9 } },
      { label: '그림이 level에 큼', params: { level: '4.0', w: 3840, h: 2160 } }
    ]
  };
  withDefaults(mdsEngine);

  /* ---------- 한눈에 — 한 그림의 참조 관리 차례 ---------- */

  function flowHTML(kit) {
    var f = kit.fmt;
    function step(no, name, cond, io) {
      return '<li class="lf-step"><div class="lf-sh"><span class="ov-no" aria-hidden="true">' + no + '</span><span class="lf-sn">' + f(name) + '</span>' +
        (cond ? '<span class="lf-cond">' + f(cond) + '</span>' : '') + '</div><div class="lf-io">' + f(io) + '</div></li>';
    }
    return '<div class="lf-chain" id="fig-flow"><h3 class="subhead">한 그림을 복호할 때 — 참조 관리의 차례 (8.1.2 · C.5.2)</h3>' +
      '<p class="sub-lead">' + f('8.1.2는 복호 과정의 차례를, C.5.2는 출력 순서 DPB의 차례를 적는다. 두 절이 적은 단계를 한 줄로 늘어놓았다 — C.5.2.2는 8.3.2·8.3.3을 스스로 부른 뒤 출력·제거를 한다.') + '</p>' +
      '<ol class="lf-steps-flow">' +
      step('1', 'POC (8.3.1)', '첫 슬라이스에서 한 번', 'PicOrderCntVal — LSB는 PH, MSB는 prevTid0Pic에서 유도(또는 `ph_poc_msb_cycle_val`, CLVSS면 0)') +
      step('2', 'RPL 구성 (8.3.2)', '슬라이스마다', '`ref_pic_list_struct`의 항목으로 RefPicList[ 0 ]·[ 1 ] — STRP는 POC, LTRP는 POC LSB(또는 전체 POC), ILRP는 같은 AU의 아래 층') +
      step('3', 'marking (8.3.3)', '첫 슬라이스에서 한 번', 'LTRP 항목의 short-term 그림 → long-term, 어느 항목도 가리키지 않는 그림 → "unused for reference" (CLVSS면 모두)') +
      step('4', '없는 참조 생성 (8.3.4)', 'IDR(RPL 있음)·CRA·GDR이 NoOutputBeforeRecoveryFlag 1일 때', '"no reference picture" 항목마다 회색 그림(1 << ( BitDepth − 1 ))을 만들어 채움') +
      step('5', 'DPB 출력·제거 (C.5.2.2)', '첫 DU가 CPB에서 나갈 때', 'CVSS AU면 NoOutputOfPriorPicsFlag에 따라 비우거나 모두 bumping, 아니면 "출력 대기 아님 + 참조 아님" 버퍼를 비우고 DPB가 차 있으면 bumping') +
      step('6', '슬라이스 복호 (8.3.5·8.3.6, 8.4~8.8)', 'P·B 슬라이스', 'SMVD 참조 인덱스, ColPic·NoBackwardPredFlag를 정하고 예측·복원·루프 필터') +
      step('7', '저장 (8.1.2 4 · C.3.4)', '그림 복호가 끝난 뒤', '현재 그림을 "used for short-term reference"로 저장, ILRP 항목의 그림도 short-term으로, PictureOutputFlag 유도') +
      step('8', '추가 bumping (C.5.2.3)', '마지막 DU가 CPB에서 나갈 때', 'PicLatencyCount를 올리고, 출력 대기 수가 `dpb_max_num_reorder_pics`를 넘거나 지연 한도에 닿으면 bumping') +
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
        section('fig-poc', 'POC 계산기', f('복호 순서로 그림 유형과 `ph_pic_order_cnt_lsb`를 넣으면 NoOutputBeforeRecoveryFlag(8.1.1), prevTid0Pic과 PicOrderCntMsb(식 205), PicOrderCntVal(식 206), PictureOutputFlag(8.1.2)를 차례로 구하고 출력 순서 띠에 놓습니다.')) +
        section('fig-rpl', 'RPL 구성기 — 구문에서 목록·marking까지', f('`ref_pic_list_struct`의 항목을 넣으면 구문 값(7.3.10)과 유도 변수(7.4.11·7.4.10), 목록 구성(식 209)으로 각 항목이 가리키는 DPB 그림, NumRefIdxActive(식 139)로 활성 여부, marking(8.3.3)과 없는 참조 생성(8.3.4) 결과를 보입니다.')) +
        section('fig-dpb', 'DPB 시뮬레이터 — 출력 순서 DPB', f('복호 순서와 각 그림이 참조로 남기는 POC를 넣으면 C.5.2의 차례(marking → 비우기·bumping → 저장 → 추가 bumping)를 그림마다 따라가 DPB 내용과 출력 순서를 보입니다.')) +
        section('fig-rpr', '참조 크기 조건 — RPR의 참조 쪽', f('현재·참조 그림의 크기와 스케일링 창으로 CurrPicScalWinWidthL·HeightL(식 73·74), RefPicScale·RprConstraintsActiveFlag(8.3.2), 7.4.3.5의 크기 비 조건, collocated 자격(7.4.8)을 판정합니다.')) +
        section('fig-maxdpb', 'MaxDpbSize 계산기', f('level과 최대 그림 크기로 MaxDpbSize(식 1596)를 구하고, `dpb_max_dec_pic_buffering_minus1`·`num_ref_entries`가 그 한도 안인지 봅니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return { poc: P(m[0], pocEngine, kit), rpl: P(m[1], rplEngine, kit), dpb: P(m[2], dpbEngine, kit), rpr: P(m[3], rprEngine, kit), mds: P(m[4], mdsEngine, kit) };
    }
  };
})();
