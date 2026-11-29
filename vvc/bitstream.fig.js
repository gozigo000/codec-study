/* VVC 비트스트림 카드 그림 — 바이트열·NAL 풀이기, 에뮬레이션 방지 넣기, NAL 열 묶기(PU·AU·CVS), 파라미터 집합 참조 사슬, OLS와 부분 비트스트림 추출.
   계산은 규격서(JVET-AN2001-v2)의 구문 표와 과정 문장을 그대로 따른다: 부록 B.3(바이트열 가르기), 7.3.1.1(에뮬레이션 방지 바이트 빼기), 7.4.2.3(넣기),
   7.4.2.1(금지 바이트 패턴), 7.4.2.4(NAL unit 순서와 AU·PU·CVS 소속), 7.4.3.3(층·OLS 유도 식 28~33), C.6(부분 비트스트림 추출).
   표 값은 bitstream.tables.js(규격 표에서 스크립트로 옮긴 값)를 쓴다. 계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다. */
(function () {
  'use strict';

  var T = window.VVC_BS_TABLES;

  /* ---------- 공통 ---------- */

  function hex2(b) { return (b < 16 ? '0' : '') + b.toString(16).toUpperCase(); }
  function hexs(a) { return a.map(hex2).join(' '); }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }

  // 16진 글을 바이트 열로 — 공백·쉼표·0x 접두는 무시하고 두 자리씩 읽는다.
  function parseHex(text) {
    var s = String(text || '').replace(/0x/gi, ' ').replace(/[\s,;:_-]+/g, '');
    var errs = [];
    if (/[^0-9a-fA-F]/.test(s)) { errs.push('16진 숫자가 아닌 글자는 뺐다'); s = s.replace(/[^0-9a-fA-F]/g, ''); }
    if (s.length % 2) { errs.push('홀수 자리 — 마지막 반 바이트는 뺐다'); s = s.slice(0, -1); }
    var out = [];
    for (var i = 0; i < s.length; i += 2) { out.push(parseInt(s.substr(i, 2), 16)); }
    return { bytes: out, errs: errs };
  }

  /* ---------- NAL unit 유형 (Table 5) ---------- */

  var NUT = {};
  T.NUT.forEach(function (r) { if (r[0] === r[1]) { NUT[r[2]] = r[0]; } });

  function nutInfo(v) {
    for (var k = 0; k < T.NUT.length; k++) {
      var r = T.NUT[k];
      if (v >= r[0] && v <= r[1]) {
        var name = r[0] === r[1] ? r[2] : r[2].split('..')[0].replace(/\d+$/, '') + v;
        return { v: v, name: name, desc: r[3], rbsp: r[4], cls: r[5], star: r[6], reserved: /^RSV_/.test(name), unspec: /^UNSPEC_/.test(name) };
      }
    }
    return null;
  }
  function isVcl(v) { return v >= 0 && v <= 11; }
  function isIrapNut(v) { return v >= NUT.IDR_W_RADL && v <= NUT.CRA_NUT; }   // 3절 IRAP 그림: IDR_W_RADL..CRA_NUT
  function tid0Nut(v) { return v >= NUT.IDR_W_RADL && v <= NUT.RSV_IRAP_11; }  // 7.4.2.2: 이 범위면 TemporalId 0

  /* ---------- NAL unit 헤더 (7.3.1.2) ---------- */

  function header(b0, b1) {
    return { f: b0 >> 7, r: (b0 >> 6) & 1, layer: b0 & 63, nut: b1 >> 3, tid1: b1 & 7, tid: (b1 & 7) - 1 };
  }
  function packHeader(h) {
    return [((h.f & 1) << 7) | ((h.r & 1) << 6) | (h.layer & 63), ((h.nut & 31) << 3) | (h.tid1 & 7)];
  }

  // 헤더 한 개만 보고 정해지는 7.4.2.2의 조건. lvl: bad = 규격 위반, skip = 복호기가 무시, info = 참고.
  function headerChecks(h) {
    var c = [], ni = nutInfo(h.nut);
    if (h.f) { c.push({ lvl: 'bad', msg: '`forbidden_zero_bit`은 0이어야 한다' }); }
    if (h.r) { c.push({ lvl: 'skip', msg: '`nuh_reserved_zero_bit` = 1 — 복호기는 이 NAL unit을 지우고 버린다' }); }
    if (h.layer > 55) { c.push({ lvl: 'skip', msg: '`nuh_layer_id` > 55 — 복호기는 이 NAL unit을 지우고 버린다' }); }
    if (h.tid1 === 0) { c.push({ lvl: 'bad', msg: '`nuh_temporal_id_plus1`은 0이 아니어야 한다' }); }
    if (ni.reserved) { c.push({ lvl: 'skip', msg: '예약 유형 ' + ni.name + ' — 복호기는 내용을 무시한다(부록 C의 DU 데이터 양 계산은 예외)' }); }
    if (ni.unspec) { c.push({ lvl: 'info', msg: '미지정 유형 ' + ni.name + ' — 복호 과정에 영향을 주지 않아야 한다(쓰임은 응용이 정함)' }); }
    if (h.tid1 > 0) {
      if (tid0Nut(h.nut) && h.tid !== 0) { c.push({ lvl: 'bad', msg: 'IDR_W_RADL..RSV_IRAP_11 범위는 TemporalId = 0이어야 한다' }); }
      if ((h.nut === NUT.DCI_NUT || h.nut === NUT.OPI_NUT || h.nut === NUT.VPS_NUT || h.nut === NUT.SPS_NUT) && h.tid !== 0) { c.push({ lvl: 'bad', msg: ni.name + '는 TemporalId = 0이어야 한다(그 AU의 TemporalId도 0)' }); }
      if ((h.nut === NUT.EOS_NUT || h.nut === NUT.EOB_NUT) && h.tid !== 0) { c.push({ lvl: 'bad', msg: ni.name + '는 TemporalId = 0이어야 한다' }); }
      if (h.nut === NUT.STSA_NUT && h.tid === 0) { c.push({ lvl: 'info', msg: 'STSA — 그 층이 독립 층이면 TemporalId > 0이어야 한다' }); }
    }
    return c;
  }

  /* ---------- 7.3.1.1 — NAL unit에서 RBSP 꺼내기 ---------- */

  // 구문 표 그대로: i = 2부터, i + 2 < NumBytesInNalUnit이고 다음 세 바이트가 0x000003이면 rbsp_byte 둘을 읽고 i += 2, 0x03은 버린다.
  function nalToRbsp(nal) {
    var N = nal.length, rbsp = [], epb = [];
    for (var i = 2; i < N; i++) {
      if (i + 2 < N && nal[i] === 0 && nal[i + 1] === 0 && nal[i + 2] === 3) {
        rbsp.push(nal[i]); rbsp.push(nal[i + 1]);
        i += 2;
        epb.push(i);                       // emulation_prevention_three_byte의 NAL 안 자리
      } else {
        rbsp.push(nal[i]);
      }
    }
    return { rbsp: rbsp, epb: epb };
  }

  /* ---------- 7.4.2.3 — RBSP를 NAL unit 내용으로 (부호화기 쪽, 참고 절) ---------- */

  // 바이트 경계의 '00000000 00000000 000000xx'를 찾아 0x03을 끼우고, RBSP가 0x00으로 끝나면 0x03을 덧붙인다.
  // 0x000000을 0x00000300으로 바꾼 뒤 그 마지막 0x00은 다음 패턴 찾기에 센다.
  function rbspToPayload(rbsp) {
    var out = [], ins = [], z = 0;
    for (var i = 0; i < rbsp.length; i++) {
      var b = rbsp[i];
      if (z === 2 && b <= 3) { ins.push(out.length); out.push(3); z = 0; }
      out.push(b);
      z = b === 0 ? z + 1 : 0;
    }
    var appended = false;
    if (rbsp.length && rbsp[rbsp.length - 1] === 0) { ins.push(out.length); out.push(3); appended = true; }
    return { payload: out, ins: ins, appended: appended };
  }

  /* ---------- 7.4.2.1 — NAL unit 안에서 나오면 안 되는 바이트 ---------- */

  function nalPatternCheck(nal) {
    var bad = [], N = nal.length;
    if (N && nal[N - 1] === 0) { bad.push({ at: N - 1, len: 1, msg: 'NAL unit의 마지막 바이트가 0x00' }); }
    for (var i = 0; i + 2 < N; i++) {
      if (nal[i] === 0 && nal[i + 1] === 0 && nal[i + 2] <= 2) { bad.push({ at: i, len: 3, msg: '바이트 ' + i + '에서 0x0000' + hex2(nal[i + 2]) }); }
      if (i + 3 < N && nal[i] === 0 && nal[i + 1] === 0 && nal[i + 2] === 3 && nal[i + 3] > 3) { bad.push({ at: i, len: 4, msg: '바이트 ' + i + '에서 0x000003' + hex2(nal[i + 3]) + ' (0x000003 뒤는 00..03만)' }); }
    }
    return bad;
  }

  /* ---------- RBSP 끝 — rbsp_stop_one_bit, rbsp_cabac_zero_word ---------- */

  function sodbInfo(rbsp, vcl) {
    var r = { empty: rbsp.length === 0, errs: [] };
    if (r.empty) { r.sodbBits = 0; return r; }
    var s = rbsp.length - 1;
    while (s >= 0 && rbsp[s] === 0) { s--; }
    if (s < 0) { r.errs.push('RBSP에 1인 bit가 없다 — `rbsp_stop_one_bit`를 찾지 못함'); r.sodbBits = null; return r; }
    var b = rbsp[s], tz = 0;
    while (!((b >> tz) & 1)) { tz++; }
    r.stopByte = s; r.stopBitInByte = 7 - tz; r.sodbBits = s * 8 + (7 - tz);
    r.zeroBytes = rbsp.length - 1 - s;
    if (r.zeroBytes) {
      if (!vcl) { r.errs.push('`rbsp_trailing_bits( )` 뒤에 0x00 ' + r.zeroBytes + '바이트 — `rbsp_cabac_zero_word`는 슬라이스 RBSP(`rbsp_slice_trailing_bits( )`)에만 있다'); }
      else if (r.zeroBytes % 2) { r.errs.push('끝의 0x00이 ' + r.zeroBytes + '바이트 — `rbsp_cabac_zero_word`는 0x0000 두 바이트씩이다'); }
      else { r.cabacZeroWords = r.zeroBytes / 2; }
    }
    return r;
  }

  /* ---------- 부록 B.3 — 바이트열에서 NAL unit 꺼내기 ---------- */

  function splitByteStream(bytes) {
    var n = bytes.length, pos = 0, nals = [], errs = [], notes = [];
    function is3(p) { return p + 2 < n && bytes[p] === 0 && bytes[p + 1] === 0 && bytes[p + 2] === 1; }
    function is4(p) { return p + 3 < n && bytes[p] === 0 && is3(p + 1); }
    var lead = 0;
    while (pos < n && !is4(pos) && bytes[pos] === 0 && !is3(pos)) { pos++; lead++; }
    if (pos < n && !is4(pos)) {
      if (is3(pos)) { errs.push('첫 NAL unit 앞에 4바이트 0x00000001이 없다 — 첫 NAL unit은 AU의 첫 NAL unit이라 `zero_byte`가 있어야 한다(B.2.2). 3바이트 start code로 읽음'); }
      else { errs.push('바이트 ' + pos + '에서 start code를 찾지 못함 — 처음은 0x00(`leading_zero_8bits`)과 0x00000001이어야 한다'); return { nals: nals, errs: errs, notes: notes, lead: lead }; }
    }
    while (pos < n) {
      var zb = false, at = pos;
      if (is4(pos)) { zb = true; pos += 1; }                       // 1. zero_byte 버림
      if (!is3(pos)) { errs.push('바이트 ' + pos + '에 start code(0x000001)가 와야 한다'); break; }
      pos += 3;                                                     // 2. start_code_prefix_one_3bytes 버림
      var st = pos;
      while (pos < n && !(pos + 2 < n && bytes[pos] === 0 && bytes[pos + 1] === 0 && (bytes[pos + 2] === 0 || bytes[pos + 2] === 1))) { pos++; }
      var end = pos;                                                // 3. NumBytesInNalUnit = 다음 0x000000·0x000001 또는 끝 앞까지
      var tailZeros = 0;
      if (end === n) {
        while (end > st && bytes[end - 1] === 0) { end--; tailZeros++; }
        if (tailZeros) { notes.push('바이트열 끝의 0x00 ' + tailZeros + '개는 `trailing_zero_8bits`로 봄 — NAL unit의 마지막 바이트는 0x00일 수 없다(7.4.2.1)'); }
      }
      var nal = bytes.slice(st, end);
      var u = { at: at, scAt: zb ? at + 1 : at, start: st, len: nal.length, zeroByte: zb, trailing: tailZeros, bytes: nal };
      nals.push(u);
      if (!nal.length) { errs.push('바이트 ' + st + ': 빈 NAL unit (start code 바로 뒤에 0x000000 또는 0x000001)'); }
      if (pos < n && !is3(pos) && !is4(pos)) {                      // 5. trailing_zero_8bits 버림
        while (pos < n && !is4(pos)) {
          if (bytes[pos] !== 0) { errs.push('바이트 ' + pos + ': NAL unit 뒤 0x00 다음에 start code가 아닌 바이트 0x' + hex2(bytes[pos])); pos = n; break; }
          pos++; u.trailing++;
        }
      }
    }
    return { nals: nals, errs: errs, notes: notes, lead: lead };
  }

  function zeroByteRequired(nut, firstInAu) {
    return !!firstInAu || nut === NUT.DCI_NUT || nut === NUT.OPI_NUT || nut === NUT.VPS_NUT || nut === NUT.SPS_NUT ||
      nut === NUT.PPS_NUT || nut === NUT.PREFIX_APS_NUT || nut === NUT.SUFFIX_APS_NUT;
  }

  function buildByteStream(units) {
    var out = [];
    units.forEach(function (u) { if (u.zeroByte) { out.push(0); } out.push(0, 0, 1); u.nal.forEach(function (b) { out.push(b); }); });
    return out;
  }

  /* ---------- RBSP 앞부분 읽기 (7.2 기술자, 9.2 Exp-Golomb) ---------- */

  function Reader(rbsp) {
    this.b = rbsp; this.p = 0;
    var s = rbsp.length - 1;
    while (s >= 0 && rbsp[s] === 0) { s--; }
    if (s < 0) { this.stop = -1; } else { var tz = 0; while (!((rbsp[s] >> tz) & 1)) { tz++; } this.stop = s * 8 + 7 - tz; }
  }
  Reader.prototype.bit = function () {
    if (this.p >= this.b.length * 8) { throw new Error('RBSP 끝을 넘어 읽음'); }
    var v = (this.b[this.p >> 3] >> (7 - (this.p & 7))) & 1; this.p++; return v;
  };
  Reader.prototype.u = function (n) { var v = 0; for (var i = 0; i < n; i++) { v = v * 2 + this.bit(); } return v; };
  Reader.prototype.ue = function () {
    var lz = -1;
    for (var b = 0; !b; lz++) { b = this.bit(); if (lz > 31) { throw new Error('ue(v)의 앞 0이 32개를 넘음'); } }
    return Math.pow(2, lz) - 1 + this.u(lz);
  };
  Reader.prototype.more = function () { return this.p < this.stop; };   // more_rbsp_data( )
  Reader.prototype.aligned = function () { return (this.p & 7) === 0; };
  Reader.prototype.trailing = function () {
    // rbsp_trailing_bits( ): 1 하나, 바이트 경계까지 0.
    if (this.p !== this.stop) { return '`rbsp_trailing_bits( )` 자리가 맞지 않다 — 구문 끝 bit ' + this.p + ', `rbsp_stop_one_bit` bit ' + this.stop; }
    return '';
  };

  function profileName(idc) {
    for (var i = 0; i < T.PROFILES.length; i++) { if (T.PROFILES[i][1] === idc) { return T.PROFILES[i][0]; } }
    return null;
  }
  function seiRow(pt) { for (var i = 0; i < T.SEI.length; i++) { if (T.SEI[i][0] === pt) { return T.SEI[i]; } } return null; }

  function phHead(R, rows) {
    var gi = R.u(1); rows.push(['ph_gdr_or_irap_pic_flag', gi, gi ? 'GDR 또는 IRAP 그림' : 'GDR 아님(IRAP일 수도 있음)']);
    rows.push(['ph_non_ref_pic_flag', R.u(1), '']);
    var g = 0;
    if (gi) { g = R.u(1); rows.push(['ph_gdr_pic_flag', g, g ? 'GDR 그림' : 'IRAP 그림']); }
    var inter = R.u(1); rows.push(['ph_inter_slice_allowed_flag', inter, '']);
    if (inter) { rows.push(['ph_intra_slice_allowed_flag', R.u(1), '']); }
    var pp = R.ue(); rows.push(['ph_pic_parameter_set_id', pp, pp > 63 ? '범위 0..63을 넘음' : 'PPS id']);
    rows.push(['…', '', '`ph_pic_order_cnt_lsb`의 길이는 SPS에 있어 여기서 멈춤']);
  }

  // NAL unit 유형별로 RBSP의 앞 구문 요소를 읽는다. rows: [이름, 값, 풀이].
  function parseHead(nut, rbsp) {
    var R = new Reader(rbsp), rows = [], errs = [];
    try {
      if (nut === NUT.VPS_NUT) {
        var vid = R.u(4); rows.push(['vps_video_parameter_set_id', vid, vid > 0 ? '' : '0보다 커야 한다']);
        rows.push(['vps_max_layers_minus1', R.u(6), '층 수 − 1']);
        var vs = R.u(3); rows.push(['vps_max_sublayers_minus1', vs, vs > 6 ? '범위 0..6을 넘음' : 'sublayer 수 − 1']);
      } else if (nut === NUT.SPS_NUT) {
        rows.push(['sps_seq_parameter_set_id', R.u(4), '']);
        var sv = R.u(4); rows.push(['sps_video_parameter_set_id', sv, sv ? 'VPS id' : '0 — VPS를 참조하지 않음(층 하나)']);
        var ss = R.u(3); rows.push(['sps_max_sublayers_minus1', ss, ss > 6 ? '범위를 넘음' : '']);
        rows.push(['sps_chroma_format_idc', R.u(2), '']);
        var ctu = R.u(2); rows.push(['sps_log2_ctu_size_minus5', ctu, ctu === 3 ? '예약 값' : 'CTU ' + (1 << (ctu + 5))]);
        var pf = R.u(1); rows.push(['sps_ptl_dpb_hrd_params_present_flag', pf, '']);
        if (pf) {
          var pi = R.u(7), pn = profileName(pi); rows.push(['general_profile_idc', pi, pn ? pn + ' 프로필' : '부록 A에 없는 값']);
          rows.push(['general_tier_flag', R.u(1), '']);
          rows.push(['general_level_idc', R.u(8), '']);
        }
      } else if (nut === NUT.PPS_NUT) {
        var ppid = R.u(6); rows.push(['pps_pic_parameter_set_id', ppid, '']);
        var psid = R.u(4); rows.push(['pps_seq_parameter_set_id', psid, '']);
        rows.push(['pps_mixed_nalu_types_in_pic_flag', R.u(1), '']);
        rows.push(['pps_pic_width_in_luma_samples', R.ue(), '']);
        rows.push(['pps_pic_height_in_luma_samples', R.ue(), '']);
      } else if (nut === NUT.PREFIX_APS_NUT || nut === NUT.SUFFIX_APS_NUT) {
        var at = R.u(3), an = null;
        T.APS.forEach(function (a) { if (a[0] === at) { an = a[1]; } });
        rows.push(['aps_params_type', at, an || '예약 값 — 복호기는 이 APS를 무시']);
        var aid = R.u(5), amax = an === 'LMCS_APS' ? 3 : 7;
        rows.push(['aps_adaptation_parameter_set_id', aid, an && aid > amax ? '범위 0..' + amax + '를 넘음' : '']);
        rows.push(['aps_chroma_present_flag', R.u(1), '']);
      } else if (nut === NUT.PH_NUT) {
        phHead(R, rows);
      } else if (isVcl(nut) && !nutInfo(nut).reserved) {
        var shf = R.u(1); rows.push(['sh_picture_header_in_slice_header_flag', shf, shf ? 'PH 구문 구조가 슬라이스 헤더 안에 있음' : 'PH는 PH NAL unit에']);
        if (shf) { phHead(R, rows); }
      } else if (nut === NUT.AUD_NUT) {
        var ag = R.u(1); rows.push(['aud_irap_or_gdr_flag', ag, ag ? 'IRAP 또는 GDR AU' : 'IRAP·GDR AU 아님']);
        var ap = R.u(3), aa = null;
        T.AUD.forEach(function (a) { if (a[0] === ap) { aa = a[1]; } });
        rows.push(['aud_pic_type', ap, aa ? 'sh_slice_type ∈ { ' + aa.join(', ') + ' }' : '예약 값 — 복호기는 무시']);
        var t1 = R.trailing(); if (t1) { errs.push(t1); }
      } else if (nut === NUT.OPI_NUT) {
        var oo = R.u(1), oh = R.u(1);
        rows.push(['opi_ols_info_present_flag', oo, '']); rows.push(['opi_htid_info_present_flag', oh, '']);
        if (oo) { rows.push(['opi_ols_idx', R.ue(), 'TargetOlsIdx 후보 (8.1.1)']); }
        if (oh) { var hp = R.u(3); rows.push(['opi_htid_plus1', hp, hp ? 'Htid = ' + (hp - 1) : '그림이 모두 IRAP 또는 `ph_recovery_poc_cnt` 0인 GDR — Htid = 0']); }
        var oe = R.u(1); rows.push(['opi_extension_flag', oe, '']);
        if (!oo && !oh && !oe) { errs.push('`opi_htid_info_present_flag`·`opi_ols_info_present_flag`·`opi_extension_flag` 가운데 하나 이상이 1이어야 한다'); }
        if (!oe) { var t2 = R.trailing(); if (t2) { errs.push(t2); } }
      } else if (nut === NUT.DCI_NUT) {
        rows.push(['dci_reserved_zero_4bits', R.u(4), '']);
        var dn = R.u(4); rows.push(['dci_num_ptls_minus1', dn, dn === 15 ? '예약 값' : 'PTL 구조 ' + (dn + 1) + '개']);
        var dp = R.u(7), dpn = profileName(dp); rows.push(['general_profile_idc', dp, (dpn ? dpn + ' 프로필' : '부록 A에 없는 값') + ' — 첫 `profile_tier_level( 1, 0 )`']);
        rows.push(['general_tier_flag', R.u(1), '']);
        rows.push(['general_level_idc', R.u(8), '']);
      } else if (nut === NUT.EOS_NUT || nut === NUT.EOB_NUT) {
        if (rbsp.length) { errs.push('EOS·EOB RBSP는 비어 있어야 한다'); } else { rows.push(['(빈 RBSP)', '', 'SODB와 RBSP의 구문 내용이 비어 있다']); }
      } else if (nut === NUT.FD_NUT) {
        var k = 0;
        while (k < rbsp.length && rbsp[k] === 0xFF) { k++; }
        rows.push(['fd_ff_byte', k + '개', '0xFF']);
        if (!(k === rbsp.length - 1 && rbsp[k] === 0x80)) { errs.push('0xFF 다음은 `rbsp_trailing_bits( )` 한 바이트(0x80)여야 한다'); }
      } else if (nut === NUT.PREFIX_SEI_NUT || nut === NUT.SUFFIX_SEI_NUT) {
        var pre = nut === NUT.PREFIX_SEI_NUT, m = 0;
        do {
          if (!R.aligned()) { throw new Error('SEI 메시지가 바이트 경계에서 시작하지 않음'); }
          var pt = 0, pb, ps = 0, sb;
          do { pb = R.u(8); pt += pb; } while (pb === 0xFF);
          do { sb = R.u(8); ps += sb; } while (sb === 0xFF);
          var sr = seiRow(pt), side = pre ? 2 : 3;
          var where = !sr ? '`reserved_message( )` (H.274)' : '`' + sr[1] + '( )` — ' + (sr[4] === 'Annex D' ? '이 규격 부록 D' : sr[4]) + (sr[side] ? '' : ' · ' + (pre ? '접두' : '접미') + ' SEI NAL unit의 갈래에 없음 — `reserved_message( )`로 읽힘');
          rows.push(['sei_message ' + (++m), 'payloadType ' + pt + ', payloadSize ' + ps, where]);
          if (R.p + ps * 8 > rbsp.length * 8) { throw new Error('payloadSize가 RBSP 끝을 넘음'); }
          R.p += ps * 8;
        } while (R.more());
        var t3 = R.trailing(); if (t3) { errs.push(t3); }
      } else {
        rows.push(['—', '', '이 유형은 구문을 풀지 않음']);
      }
    } catch (e) { errs.push(e.message); }
    return { rows: rows, errs: errs };
  }

  function analyzeNal(nal) {
    var r = { bytes: nal, errs: [] };
    if (nal.length < 2) { r.errs.push('NAL unit은 헤더 2바이트보다 길어야 한다'); return r; }
    r.h = header(nal[0], nal[1]);
    r.ni = nutInfo(r.h.nut);
    r.checks = headerChecks(r.h);
    var x = nalToRbsp(nal);
    r.rbsp = x.rbsp; r.epb = x.epb;
    r.pattern = nalPatternCheck(nal);
    r.sodb = sodbInfo(r.rbsp, isVcl(r.h.nut));
    r.head = parseHead(r.h.nut, r.rbsp);
    return r;
  }

  /* ---------- NAL 열 — 글로 적은 차례 읽기 ---------- */

  var TOK = {
    AUD: 'AUD_NUT', OPI: 'OPI_NUT', DCI: 'DCI_NUT', VPS: 'VPS_NUT', SPS: 'SPS_NUT', PPS: 'PPS_NUT', PH: 'PH_NUT', SEI: 'PREFIX_SEI_NUT', SSEI: 'SUFFIX_SEI_NUT',
    FD: 'FD_NUT', EOS: 'EOS_NUT', EOB: 'EOB_NUT', TRAIL: 'TRAIL_NUT', STSA: 'STSA_NUT', RADL: 'RADL_NUT', RASL: 'RASL_NUT', IDR: 'IDR_W_RADL', IDRN: 'IDR_N_LP',
    CRA: 'CRA_NUT', GDR: 'GDR_NUT', ALF: 'PREFIX_APS_NUT', LMCS: 'PREFIX_APS_NUT', SCAL: 'PREFIX_APS_NUT', SALF: 'SUFFIX_APS_NUT', SLMCS: 'SUFFIX_APS_NUT', SSCAL: 'SUFFIX_APS_NUT'
  };
  var APS_OF = { ALF: 'ALF_APS', LMCS: 'LMCS_APS', SCAL: 'SCALING_APS', SALF: 'ALF_APS', SLMCS: 'LMCS_APS', SSCAL: 'SCALING_APS' };
  var SHORT = { TRAIL_NUT: 'TRAIL', STSA_NUT: 'STSA', RADL_NUT: 'RADL', RASL_NUT: 'RASL', IDR_W_RADL: 'IDR', IDR_N_LP: 'IDR_N', CRA_NUT: 'CRA', GDR_NUT: 'GDR',
    PREFIX_SEI_NUT: 'SEI', SUFFIX_SEI_NUT: 'sSEI', PREFIX_APS_NUT: 'APS', SUFFIX_APS_NUT: 'sAPS' };

  function parseTokens(text) {
    var items = [], errs = [];
    String(text || '').split(',').forEach(function (raw, k) {
      var t = raw.replace(/([@>#])/g, ' $1').trim();
      if (!t) { return; }
      var w = t.split(/\s+/), m = /^([A-Za-z]+?)(\d*)$/.exec(w[0]);
      var key = m ? m[1].toUpperCase() : '';
      if (!m || !TOK[key]) { errs.push('"' + raw.trim() + '": 알 수 없는 유형'); return; }
      var it = { k: items.length, key: key, nut: NUT[TOK[key]], layer: 0, tid: 0, poc: null, ref: null, sh: false, tag: '', aps: {}, id: null };
      if (APS_OF[key]) { it.apsType = APS_OF[key]; }
      if (m[2] !== '') {
        if (/^(VPS|SPS|PPS)$/.test(key) || APS_OF[key]) { it.id = Number(m[2]); } else { errs.push('"' + raw.trim() + '": ' + key + '에는 id를 붙이지 않음'); }
      }
      for (var i = 1; i < w.length; i++) {
        var a = w[i], mm;
        if ((mm = /^@(\d+)$/.exec(a))) { it.layer = Number(mm[1]); }
        else if ((mm = /^t(\d)$/i.exec(a))) { it.tid = Number(mm[1]); }
        else if ((mm = /^p(-?\d+)$/i.exec(a))) { it.poc = Number(mm[1]); }
        else if ((mm = /^>(\d+)$/.exec(a))) { it.ref = Number(mm[1]); }
        else if (/^sh$/i.test(a)) { it.sh = true; }
        else if ((mm = /^#(\w+)$/.exec(a))) { it.tag = mm[1]; }
        else if ((mm = /^(alf|lmcs|scal)=(\d+(?:\+\d+)*)$/i.exec(a))) { it.aps[{ alf: 'ALF_APS', lmcs: 'LMCS_APS', scal: 'SCALING_APS' }[mm[1].toLowerCase()]] = mm[2].split('+').map(Number); }
        else { errs.push('"' + raw.trim() + '": 모르는 속성 ' + a); }
      }
      if (it.sh && !isVcl(it.nut)) { errs.push('"' + raw.trim() + '": sh는 VCL NAL unit에만'); it.sh = false; }
      it.name = SHORT[TOK[key]] || key;
      if (it.id !== null) { it.name = (APS_OF[key] ? (key.charAt(0) === 'S' && key !== 'SCAL' ? 's' : '') + APS_OF[key].replace('_APS', '').replace('SCALING', 'SCAL') : key) + it.id; }
      items.push(it);
    });
    return { items: items, errs: errs };
  }

  /* ---------- 7.4.2.4 — PU·AU·CVS로 묶기 ---------- */

  // 3절 associated VCL NAL unit: 이 유형이면 앞 VCL, 아니면 뒤 VCL.
  function assocBack(nut) {
    return nut === NUT.EOS_NUT || nut === NUT.EOB_NUT || nut === NUT.SUFFIX_APS_NUT || nut === NUT.SUFFIX_SEI_NUT || nut === NUT.FD_NUT ||
      nut === NUT.RSV_NVCL_27 || nut === 30 || nut === 31;
  }
  // 7.4.2.4.3: firstVclNalUnitInAu 앞, 그 앞 마지막 VCL 뒤에서 이 유형 가운데 처음 것이 새 AU의 시작.
  function auStarter(nut) {
    return nut === NUT.AUD_NUT || nut === NUT.OPI_NUT || nut === NUT.DCI_NUT || nut === NUT.VPS_NUT || nut === NUT.SPS_NUT || nut === NUT.PPS_NUT ||
      nut === NUT.PREFIX_APS_NUT || nut === NUT.PH_NUT || nut === NUT.PREFIX_SEI_NUT || nut === NUT.RSV_NVCL_26 || nut === 28 || nut === 29;
  }

  function groupUnits(items, o) {
    var n = items.length, maxLsb = 1 << (o.log2 || 8), bad = [], info = [];
    var r = { items: items, pics: [], aus: [], cvss: [], bad: bad, info: info, maxLsb: maxLsb };
    function B(i, s) { bad.push((i === null ? '' : '#' + i + ' ') + s); }
    // 1. 그림 — sh 1인 VCL, 또는 PH 뒤 첫 VCL이 그림의 첫 VCL(7.4.2.4.4).
    var phSince = false, cur = null, lastPoc = null, phPoc = null;
    items.forEach(function (it, i) {
      it.pic = -1; it.pu = -1; it.au = -1; it.cvs = -1;
      if (it.nut === NUT.PH_NUT) { phSince = true; phPoc = it.poc; return; }
      if (!isVcl(it.nut)) { return; }
      var first = it.sh || phSince || !cur;
      if (!it.sh && !phSince && !cur) { B(i, '첫 VCL인데 앞에 PH NAL unit이 없고 sh도 0 — 그림의 첫 VCL로 다룸'); }
      if (first) {
        var poc = it.poc !== null ? it.poc : (phSince && phPoc !== null ? phPoc : null);
        if (poc === null) { poc = lastPoc === null ? 0 : lastPoc; if (o.multi) { info.push('#' + i + ': POC를 적지 않아 앞 그림의 값 ' + poc + '으로 봄'); } }
        cur = { idx: r.pics.length, vcl: [i], first: i, layer: it.layer, nut: it.nut, poc: poc, lsb: poc & (maxLsb - 1), sh: it.sh, tid: it.tid, ph: -1, nalus: [] };
        r.pics.push(cur);
        lastPoc = poc;
      } else {
        cur.vcl.push(i);
        if (it.layer !== cur.layer) { B(i, '한 그림의 VCL NAL unit은 `nuh_layer_id`가 같아야 한다'); }
        if (it.poc !== null && it.poc !== cur.poc) { B(i, '같은 그림인데 POC가 다르게 적혔다'); }
        if (it.nut !== cur.nut) { info.push('#' + i + ': 한 그림 안에서 VCL 유형이 다름 — `pps_mixed_nalu_types_in_pic_flag` = 1일 때만 허용'); }
        if (it.tid !== cur.tid) { B(i, '한 AU의 VCL NAL unit은 TemporalId가 같아야 한다'); }
      }
      it.pic = cur.idx;
      phSince = false;
    });
    if (!r.pics.length) { B(null, 'VCL NAL unit이 없다'); return r; }
    // 2. AU의 첫 VCL(7.4.2.4.3) — 앞 그림보다 층 id가 크지 않거나, POC LSB·POC가 다르면.
    r.pics.forEach(function (p, k) {
      var q = r.pics[k - 1];
      p.why = [];
      if (!q) { p.auFirst = true; p.why.push('비트스트림의 첫 그림'); return; }
      if (p.layer <= q.layer) { p.why.push('`nuh_layer_id` ' + p.layer + ' ≤ 앞 그림 ' + q.layer); }
      if (p.lsb !== q.lsb) { p.why.push('`ph_pic_order_cnt_lsb` ' + p.lsb + ' ≠ ' + q.lsb); }
      if (p.poc !== q.poc) { p.why.push('PicOrderCntVal ' + p.poc + ' ≠ ' + q.poc); }
      p.auFirst = p.why.length > 0;
    });
    // 3. AU 시작 — firstVclNalUnitInAu 앞, 앞 마지막 VCL 뒤에서 AU를 여는 유형의 처음 것.
    var starts = [];
    r.pics.forEach(function (p) {
      if (!p.auFirst) { return; }
      var f = p.first, j = f - 1;
      while (j >= 0 && !isVcl(items[j].nut)) { j--; }
      var s = f;
      for (var x = j + 1; x < f; x++) { if (auStarter(items[x].nut)) { s = x; break; } }
      starts.push({ start: s, pic: p.idx, by: s === f ? 'VCL' : items[s].name });
    });
    starts.forEach(function (s, k) {
      var end = k + 1 < starts.length ? starts[k + 1].start - 1 : n - 1;
      r.aus.push({ idx: k, start: s.start, end: end, by: s.by, pics: [] });
    });
    if (starts[0].start > 0) { for (var x0 = 0; x0 < starts[0].start; x0++) { B(x0, '첫 AU 앞에 놓임 — AU를 여는 유형(AUD·OPI·DCI·VPS·SPS·PPS·접두 APS·PH·접두 SEI 등)이 아니다'); } }
    items.forEach(function (it, i) { for (var k = 0; k < r.aus.length; k++) { if (i >= r.aus[k].start && i <= r.aus[k].end) { it.au = k; } } });
    r.pics.forEach(function (p) { p.au = items[p.first].au; r.aus[p.au].pics.push(p.idx); });
    // 4. PU — non-VCL은 3절 associated VCL NAL unit의 그림에 딸린다.
    items.forEach(function (it, i) {
      if (isVcl(it.nut)) { it.pu = it.pic; return; }
      var j = i;
      if (assocBack(it.nut)) { do { j--; } while (j >= 0 && !isVcl(items[j].nut)); }
      else { do { j++; } while (j < n && !isVcl(items[j].nut)); }
      if (j < 0 || j >= n) { B(i, (assocBack(it.nut) ? '앞' : '뒤') + '에 VCL NAL unit이 없어 딸릴 그림이 없다'); return; }
      it.pu = items[j].pic;
      if (items[j].au !== it.au) { B(i, '위치로는 AU ' + it.au + '에 있으나 딸린 VCL(#' + j + ')은 AU ' + items[j].au + ' — 순서 제약 위반'); }
    });
    items.forEach(function (it, i) { if (it.pu >= 0) { r.pics[it.pu].nalus.push(i); } });
    // 5. PU 안 순서(7.4.2.4.4)와 AU 안 순서(7.4.2.4.3).
    r.pics.forEach(function (p) {
      var phs = p.nalus.filter(function (i) { return items[i].nut === NUT.PH_NUT; });
      if (phs.length > 1) { B(phs[1], 'PU에 PH NAL unit이 둘 — 0개 또는 1개'); }
      p.ph = phs.length ? phs[0] : -1;
      if (p.vcl.length > 1 && p.ph < 0) { B(p.first, '그림의 VCL NAL unit이 둘 이상인데 PU에 PH NAL unit이 없다'); }
      if (!p.sh && p.ph < 0) { B(p.first, '`sh_picture_header_in_slice_header_flag` = 0인데 PU에 PH NAL unit이 없다'); }
      p.nalus.forEach(function (i) {
        var it = items[i], nut = it.nut;
        if ((nut === NUT.DCI_NUT || nut === NUT.VPS_NUT || nut === NUT.SPS_NUT || nut === NUT.PPS_NUT) && p.ph >= 0 && i > p.ph) { B(i, it.name + '는 PU의 PH NAL unit보다 앞이어야 한다'); }
        if ((nut === NUT.DCI_NUT || nut === NUT.VPS_NUT || nut === NUT.SPS_NUT || nut === NUT.PPS_NUT || nut === NUT.PREFIX_APS_NUT) && i > p.first) { B(i, it.name + '는 PU의 첫 VCL NAL unit보다 앞이어야 한다'); }
        if (nut === NUT.PH_NUT && it.layer !== p.layer) { B(i, 'PH의 `nuh_layer_id`는 딸린 VCL과 같아야 한다'); }
        if (nut === NUT.FD_NUT && it.layer !== p.layer) { B(i, 'FD의 `nuh_layer_id`는 딸린 VCL과 같아야 한다'); }
        if (nut === NUT.PH_NUT && it.tid !== p.tid) { B(i, 'PH의 TemporalId는 PU의 TemporalId와 같아야 한다'); }
        if ((nut === NUT.PPS_NUT || nut === NUT.PREFIX_APS_NUT || nut === NUT.SUFFIX_APS_NUT) && it.tid < p.tid) { B(i, it.name + '의 TemporalId는 PU의 TemporalId 이상이어야 한다'); }
        if (nut === NUT.EOS_NUT) {
          var later = p.nalus.filter(function (k) { return k > i && items[k].nut !== NUT.EOS_NUT && items[k].nut !== NUT.EOB_NUT; });
          if (later.length) { B(i, 'EOS는 PU의 마지막 NAL unit이어야 한다(다른 EOS·EOB 제외)'); }
        }
      });
    });
    r.aus.forEach(function (a) {
      var idx = range(a.start, a.end), vt = null;
      a.pics.forEach(function (pi) { var p = r.pics[pi]; if (vt === null) { vt = p.tid; } else if (p.tid !== vt) { B(p.first, '한 AU의 VCL NAL unit은 TemporalId가 같아야 한다'); } });
      a.tid = vt === null ? 0 : vt;
      var auds = idx.filter(function (i) { return items[i].nut === NUT.AUD_NUT; });
      if (auds.length > 1) { B(auds[1], 'AU에 AUD는 하나까지'); }
      if (auds.length && auds[0] !== a.start) { B(auds[0], 'AUD는 AU의 첫 NAL unit이어야 한다'); }
      var opis = idx.filter(function (i) { return items[i].nut === NUT.OPI_NUT; });
      if (opis.length > 1) { B(opis[1], 'AU에 OPI는 하나까지'); }
      if (opis.length && opis[0] !== (auds.length ? auds[0] + 1 : a.start)) { B(opis[0], 'OPI는 AUD 바로 뒤(AUD가 없으면 AU의 처음)여야 한다'); }
      var eobs = idx.filter(function (i) { return items[i].nut === NUT.EOB_NUT; });
      if (eobs.length > 1) { B(eobs[1], 'AU에 EOB는 하나까지'); }
      if (eobs.length && eobs[0] !== a.end) { B(eobs[0], 'EOB는 AU의 마지막 NAL unit이어야 한다'); }
      for (var k = 1; k < a.pics.length; k++) {
        if (r.pics[a.pics[k]].layer <= r.pics[a.pics[k - 1]].layer) { B(r.pics[a.pics[k]].first, 'AU 안 PU는 `nuh_layer_id` 오름차순'); }
      }
      idx.forEach(function (i) {
        var it = items[i], nut = it.nut;
        if ((nut === NUT.AUD_NUT || nut === NUT.FD_NUT || nut === NUT.PREFIX_SEI_NUT || nut === NUT.SUFFIX_SEI_NUT) && it.tid !== a.tid) { B(i, it.name + '의 TemporalId는 AU의 TemporalId(' + a.tid + ')와 같아야 한다'); }
        if ((nut === NUT.DCI_NUT || nut === NUT.OPI_NUT || nut === NUT.VPS_NUT || nut === NUT.SPS_NUT) && (it.tid !== 0 || a.tid !== 0)) { B(i, it.name + '는 TemporalId 0이고 TemporalId 0인 AU에 있어야 한다'); }
        if ((nut === NUT.EOS_NUT || nut === NUT.EOB_NUT) && it.tid !== 0) { B(i, it.name + '는 TemporalId 0'); }
        if (isVcl(nut) && tid0Nut(nut) && it.tid !== 0) { B(i, 'IDR_W_RADL..RSV_IRAP_11 범위의 VCL은 TemporalId 0'); }
      });
    });
    // 6. NoOutputBeforeRecoveryFlag(8.1.1) → CLVSS 그림 → CVSS AU → CVS·CLVS.
    var seen = {}, eosPending = {};
    items.forEach(function (it, i) {
      if (it.nut === NUT.EOS_NUT) { eosPending[it.layer] = true; return; }
      if (!isVcl(it.nut) || r.pics[it.pic].first !== i) { return; }
      var p = r.pics[it.pic], L = p.layer, firstOfLayer = !seen[L], afterEos = !!eosPending[L];
      if (afterEos && !(isIrapNut(p.nut) || p.nut === NUT.GDR_NUT)) { B(i, 'EOS 다음 같은 층의 PU는 IRAP 또는 GDR PU여야 한다'); }
      p.irap = isIrapNut(p.nut); p.gdr = p.nut === NUT.GDR_NUT;
      if (p.irap) {
        if (firstOfLayer || p.nut === NUT.IDR_W_RADL || p.nut === NUT.IDR_N_LP || afterEos) { p.nobr = 1; p.nobrWhy = firstOfLayer ? '층의 첫 그림' : (afterEos ? 'EOS 다음 첫 그림' : 'IDR'); }
        else { p.nobr = o.handleCra ? 1 : 0; p.nobrWhy = 'CRA — HandleCraAsClvsStartFlag ' + (o.handleCra ? 1 : 0); }
      } else if (p.gdr) {
        if (firstOfLayer || afterEos) { p.nobr = 1; p.nobrWhy = firstOfLayer ? '층의 첫 그림' : 'EOS 다음 첫 그림'; }
        else { p.nobr = o.handleGdr ? 1 : 0; p.nobrWhy = 'GDR — HandleGdrAsClvsStartFlag ' + (o.handleGdr ? 1 : 0); }
      }
      p.clvss = (p.irap || p.gdr) && p.nobr === 1;
      if (firstOfLayer && !p.clvss) { B(i, '층의 첫 그림이 IRAP·GDR이 아니다 — CLVS가 CLVSS PU로 시작하지 않음'); }
      seen[L] = true; eosPending[L] = false;
    });
    var cvs = -1, cvsLayers = null;
    r.aus.forEach(function (a) {
      var ps = a.pics.map(function (k) { return r.pics[k]; });
      var allIrap = ps.every(function (p) { return p.irap; }), allGdr = ps.every(function (p) { return p.gdr; });
      a.irapAu = allIrap; a.gdrAu = allGdr;
      a.cvss = ps.length > 0 && ps.every(function (p) { return p.clvss; }) && (allIrap || allGdr);
      if (a.cvss && cvsLayers && cvsLayers.some(function (l) { return !ps.some(function (p) { return p.layer === l; }); })) {
        a.cvss = false; a.irapAu = false; a.gdrAu = false;
        info.push('AU ' + a.idx + ': PU가 모두 CLVSS이지만 앞 CVS의 층(' + cvsLayers.join(', ') + ') 가운데 빠진 층이 있어 IRAP·GDR AU(층마다 PU가 있음)로 보지 않았다 — 뒤 AU들이 이 AU의 층만 가지면 새 CVS의 시작으로 읽을 수도 있다');
      }
      if (allIrap && ps.some(function (p) { return p.nut !== ps[0].nut; })) { B(ps[1].first, 'IRAP·GDR AU의 그림은 `nal_unit_type`이 모두 같아야 한다'); }
      if (a.cvss) { cvs++; cvsLayers = ps.map(function (p) { return p.layer; }); r.cvss.push({ idx: cvs, aus: [] }); }
      else if (cvs < 0) { B(items[a.start].k, '첫 AU가 CVSS AU가 아니다 — 비트스트림은 CVS들로 이루어지고 CVS는 CVSS AU로 시작한다'); cvs = 0; cvsLayers = ps.map(function (p) { return p.layer; }); r.cvss.push({ idx: 0, aus: [], broken: true }); }
      else { ps.forEach(function (p) { if (cvsLayers.indexOf(p.layer) < 0) { B(p.first, '층 ' + p.layer + '는 이 CVS의 첫 AU에 없다 — CVS의 그림은 첫 AU에 있는 층이어야 한다'); } }); }
      a.cvs = cvs; r.cvss[cvs].aus.push(a.idx);
      if (o.multi && (a.irapAu || a.gdrAu)) {
        var na = range(a.start, a.end).filter(function (i) { return items[i].nut === NUT.AUD_NUT; }).length;
        if (na !== 1) { B(items[a.start].k, 'AU ' + a.idx + ': `vps_max_layers_minus1` > 0이면 IRAP·GDR AU마다 AUD가 꼭 하나'); }
      }
    });
    items.forEach(function (it) { if (it.au >= 0) { it.cvs = r.aus[it.au].cvs; } });
    // 7. sh 플래그는 CLVS 안에서 같고, 1이면 그 CLVS에 PH NAL unit이 없다(7.4.8). EOS의 층은 CVS에 있는 층.
    var clvsSh = {};
    r.pics.forEach(function (p) {
      if (p.clvss || clvsSh[p.layer] === undefined) { clvsSh[p.layer] = { sh: p.sh, start: p.idx }; }
      p.clvs = clvsSh[p.layer].start;
      if (clvsSh[p.layer].sh !== p.sh) { B(p.first, '`sh_picture_header_in_slice_header_flag`는 CLVS의 모든 슬라이스에서 같아야 한다'); }
      if (p.sh && p.ph >= 0) { B(p.ph, '`sh_picture_header_in_slice_header_flag` = 1인 CLVS에 PH NAL unit이 있으면 안 된다'); }
    });
    items.forEach(function (it, i) {
      if (it.nut !== NUT.EOS_NUT || it.cvs < 0) { return; }
      var layers = {};
      r.cvss[it.cvs].aus.forEach(function (ai) { r.aus[ai].pics.forEach(function (k) { layers[r.pics[k].layer] = 1; }); });
      if (!layers[it.layer]) { B(i, 'EOS의 `nuh_layer_id`는 CVS에 있는 층이어야 한다'); }
    });
    return r;
  }

  /* ---------- 파라미터 집합 참조 사슬 ---------- */

  function chain(items, o) {
    var g = groupUnits(items, o), bad = [], info = [], pics = [];
    function last(before, pred) { for (var i = before - 1; i >= 0; i--) { if (pred(items[i])) { return i; } } return -1; }
    g.pics.forEach(function (p) {
      var src = p.ph >= 0 ? p.ph : p.first, s = items[src], c = { pic: p.idx, src: src, aps: [], issues: [] };
      function I(m) { c.issues.push(m); }
      c.ppsId = s.ref;
      if (c.ppsId === null) { I('PPS id(>N)를 적지 않음'); pics.push(c); return; }
      if (c.ppsId > 63) { I('`ph_pic_parameter_set_id`는 0..63'); }
      c.pps = last(src, function (x) { return x.nut === NUT.PPS_NUT && x.id === c.ppsId; });
      if (c.pps < 0) { I('앞에 `pps_pic_parameter_set_id` = ' + c.ppsId + '인 PPS가 없다(외부 수단으로 줄 수는 있음)'); pics.push(c); return; }
      var P = items[c.pps];
      c.spsId = P.ref;
      if (P.layer > p.layer) { I('PPS의 `nuh_layer_id`(' + P.layer + ')가 VCL(' + p.layer + ')보다 크다'); }
      if (c.spsId === null) { I('PPS의 SPS id(>N)를 적지 않음'); pics.push(c); return; }
      if (c.spsId > 15) { I('`pps_seq_parameter_set_id`는 0..15'); }
      c.sps = last(src, function (x) { return x.nut === NUT.SPS_NUT && x.id === c.spsId; });
      if (c.sps < 0) { I('앞에 `sps_seq_parameter_set_id` = ' + c.spsId + '인 SPS가 없다'); pics.push(c); return; }
      var S = items[c.sps];
      if (S.layer > p.layer) { I('SPS의 `nuh_layer_id`(' + S.layer + ')가 VCL(' + p.layer + ')보다 크다'); }
      else if (o.indep && S.layer !== p.layer) { I('독립 층이면 CLVS가 참조하는 SPS의 `nuh_layer_id`는 그 층과 같아야 한다'); }
      if (g.aus[S.au] && g.aus[S.au].tid !== 0) { info.push('#' + c.sps + ' SPS가 TemporalId 0이 아닌 AU에 있다 — SPS는 TemporalId 0인 AU에 들어 있거나 외부 수단으로 주어져야 한다'); }
      c.vpsId = S.ref === null ? 0 : S.ref;
      if (c.vpsId > 0) {
        c.vps = last(src, function (x) { return x.nut === NUT.VPS_NUT && x.id === c.vpsId; });
        if (c.vps < 0) { I('앞에 `vps_video_parameter_set_id` = ' + c.vpsId + '인 VPS가 없다'); }
      } else { c.vps = -1; }
      // APS — 슬라이스마다, 그 슬라이스 앞의 같은 종류·id APS.
      var want = {};
      [s].concat(p.vcl.map(function (i) { return items[i]; })).forEach(function (x) { Object.keys(x.aps).forEach(function (t) { x.aps[t].forEach(function (id) { want[t + ':' + id] = [t, id]; }); }); });
      p.vcl.forEach(function (vi) {
        Object.keys(want).forEach(function (key) {
          var t = want[key][0], id = want[key][1], max = t === 'LMCS_APS' ? 3 : 7;
          var a = last(vi, function (x) { return x.apsType === t && x.id === id; });
          c.aps.push({ slice: vi, type: t, id: id, at: a });
          if (id > max) { I(t + ' id는 0..' + max); }
          if (a < 0) { I('#' + vi + ' 슬라이스 앞에 ' + t + ' id ' + id + '가 없다'); return; }
          var A = items[a];
          if (A.layer > p.layer) { I('APS #' + a + '의 `nuh_layer_id`가 VCL보다 크다'); }
          if (g.aus[A.au] && g.aus[A.au].tid > items[vi].tid) { info.push('#' + a + ' APS가 든 AU의 TemporalId(' + g.aus[A.au].tid + ')가 참조하는 슬라이스(' + items[vi].tid + ')보다 크다 — APS는 그 슬라이스 이하 TemporalId인 AU에 들어 있거나 외부 수단으로 주어져야 한다'); }
        });
      });
      pics.push(c);
    });
    // 같은 id의 내용(#꼬리표)이 바뀌면 안 되는 범위: VPS·SPS는 CVS, PPS·APS는 PU.
    function sameContent(pred, scope, label) {
      var seenBy = {};
      items.forEach(function (x, i) {
        if (!pred(x)) { return; }
        var sc = scope === 'cvs' ? x.cvs : x.pu, key = sc + '|' + (x.apsType || '') + '|' + x.nut + '|' + x.id;
        if (sc < 0) { return; }
        if (seenBy[key] !== undefined && items[seenBy[key]].tag !== x.tag) { bad.push('#' + i + ' ' + label + ' — 같은 id인데 내용(#' + (items[seenBy[key]].tag || '-') + ' → #' + (x.tag || '-') + ')이 다르다'); }
        seenBy[key] = i;
      });
    }
    sameContent(function (x) { return x.nut === NUT.VPS_NUT; }, 'cvs', 'VPS: 한 CVS 안 같은 `vps_video_parameter_set_id`');
    sameContent(function (x) { return x.nut === NUT.SPS_NUT; }, 'cvs', 'SPS: 한 CVS 안 같은 `sps_seq_parameter_set_id`');
    sameContent(function (x) { return x.nut === NUT.PPS_NUT; }, 'pu', 'PPS: 한 PU 안 같은 `pps_pic_parameter_set_id`');
    sameContent(function (x) { return !!x.apsType; }, 'pu', 'APS: 한 PU 안 같은 유형·`aps_params_type`·id');
    // CLVS 안에서 PPS가 가리키는 SPS id는 하나, CVS 안에서 SPS가 가리키는 VPS id는 하나.
    var clvsSps = {}, cvsVps = {};
    pics.forEach(function (c) {
      var p = g.pics[c.pic];
      if (c.spsId !== undefined && c.spsId !== null) {
        var k1 = p.layer + '|' + p.clvs;
        if (clvsSps[k1] !== undefined && clvsSps[k1] !== c.spsId) { bad.push('그림 ' + c.pic + ': 한 CLVS의 그림이 참조하는 PPS는 `pps_seq_parameter_set_id`가 같아야 한다'); }
        clvsSps[k1] = c.spsId;
      }
      if (c.sps >= 0 && c.sps !== undefined) {
        var k2 = items[p.first].cvs;
        if (k2 < 0) { return; }
        if (cvsVps[k2] !== undefined && cvsVps[k2] !== c.vpsId) { bad.push('그림 ' + c.pic + ': 한 CVS의 CLVS가 참조하는 SPS는 `sps_video_parameter_set_id`가 같아야 한다'); }
        cvsVps[k2] = c.vpsId;
        if (c.vpsId === 0) {
          var ls = {};
          g.cvss[k2].aus.forEach(function (ai) { g.aus[ai].pics.forEach(function (k) { ls[g.pics[k].layer] = 1; }); });
          if (Object.keys(ls).length > 1) { bad.push('그림 ' + c.pic + ': `sps_video_parameter_set_id` = 0이면 CVS에 층이 하나뿐이어야 한다'); }
        }
      }
    });
    items.forEach(function (x, i) { if (x.nut === NUT.VPS_NUT && x.id === 0) { bad.push('#' + i + ' `vps_video_parameter_set_id`는 0보다 커야 한다'); } });
    return { g: g, pics: pics, bad: bad, info: info };
  }

  /* ---------- 7.4.3.3 — 층·OLS 유도 (식 28~33) ---------- */

  function vpsDerive(o) {
    var L = o.L, M = L - 1, r = { bad: [], info: [] };
    var allIndep = L === 1 ? 1 : o.allIndep;
    var indep = range(0, M).map(function (i) { return i === 0 || allIndep ? 1 : o.indep[i]; });
    var direct = range(0, M).map(function (i) { return range(0, M).map(function (j) { return !indep[i] && j < i && o.direct[i] && o.direct[i][j] ? 1 : 0; }); });
    var maxTidIl = range(0, M).map(function (i) { return range(0, M).map(function (j) {
      var v = o.maxTidIl && o.maxTidIl[i] && o.maxTidIl[i][j] !== undefined && o.maxTidRef && o.maxTidRef[i] && direct[i][j] ? o.maxTidIl[i][j] : o.maxSub + 1;
      return v; }); });
    var each = L === 1 ? 1 : (allIndep ? o.each : 0);
    var mode = each ? null : (allIndep ? 2 : o.mode);
    var olsModeIdc = each ? 4 : mode;                                                   // (30)
    if (mode === 3) { r.bad.push('`vps_ols_mode_idc` 3은 예약 값 — 복호기는 이 OLS들을 무시'); }
    var Total = (olsModeIdc === 4 || olsModeIdc === 0 || olsModeIdc === 1) ? L : (olsModeIdc === 2 ? o.numOlsM2 + 2 : 0);   // (31)
    var ptlN = o.ptlPerOls && L > 1 ? Total : 1;
    var ptlMaxTid = range(0, ptlN - 1).map(function (k) { return o.defTid || L === 1 || o.maxSub === 0 ? o.maxSub : clip3(0, o.maxSub, o.ptlTid[k] === undefined ? o.maxSub : o.ptlTid[k]); });
    var olsPtl = function (i) { return ptlN === 1 ? 0 : i; };
    // (28)
    var dep = range(0, M).map(function () { return range(0, M).map(function () { return 0; }); });
    var usedAsRef = range(0, M).map(function () { return 0; });
    var DirectRefLayerIdx = [], NumDirectRefLayers = [], ReferenceLayerIdx = [], NumRefLayers = [];
    for (var i = 0; i <= M; i++) {
      for (var j = 0; j <= M; j++) {
        dep[i][j] = direct[i][j];
        for (var k = 0; k < i; k++) { if (direct[i][k] && dep[k][j]) { dep[i][j] = 1; } }
      }
    }
    for (i = 0; i <= M; i++) {
      DirectRefLayerIdx[i] = []; ReferenceLayerIdx[i] = [];
      for (j = 0; j <= M; j++) {
        if (direct[i][j]) { DirectRefLayerIdx[i].push(j); usedAsRef[j] = 1; }
        if (dep[i][j]) { ReferenceLayerIdx[i].push(j); }
      }
      NumDirectRefLayers[i] = DirectRefLayerIdx[i].length; NumRefLayers[i] = ReferenceLayerIdx[i].length;
    }
    var layerId = o.layerIds.slice(0, L), GeneralLayerIdx = {};
    for (i = 0; i <= M; i++) { GeneralLayerIdx[layerId[i]] = i; }                       // (29)
    // (32)
    var NumOut = [], OutId = [], OutIdx = [], NumSub = [], usedAsOut = [], incl = [];
    NumOut[0] = 1; OutId[0] = [layerId[0]]; OutIdx[0] = [0];
    NumSub[0] = range(0, M).map(function () { return 0; }); NumSub[0][0] = ptlMaxTid[olsPtl(0)] + 1;
    usedAsOut[0] = 1;
    for (i = 1; i <= M; i++) { usedAsOut[i] = (olsModeIdc === 4 || olsModeIdc < 2) ? 1 : 0; }
    incl[0] = range(0, M).map(function (j) { return j === 0 ? 1 : 0; });
    for (i = 1; i < Total; i++) {
      NumSub[i] = range(0, M).map(function () { return 0; }); OutId[i] = []; OutIdx[i] = [];
      incl[i] = range(0, M).map(function () { return 0; });
      var pt = ptlMaxTid[olsPtl(i)] + 1;
      if (olsModeIdc === 4 || olsModeIdc === 0) {
        NumOut[i] = 1; OutId[i][0] = layerId[i]; OutIdx[i][0] = i;
        if (each) { NumSub[i][0] = pt; }       // 식 32 그대로 [ i ][ 0 ] — numSubAt 설명 참고
        else {
          NumSub[i][i] = pt;
          for (k = i - 1; k >= 0; k--) {
            NumSub[i][k] = 0;
            for (var m = k + 1; m <= i; m++) {
              var need = Math.min(NumSub[i][m], maxTidIl[m][k]);
              if (direct[m][k] && NumSub[i][k] < need) { NumSub[i][k] = need; }
            }
          }
        }
      } else if (mode === 1) {
        NumOut[i] = i + 1;
        for (j = 0; j < NumOut[i]; j++) { OutId[i][j] = layerId[j]; OutIdx[i][j] = j; NumSub[i][j] = pt; }
      } else if (mode === 2) {
        var high = 0, jj = 0;
        for (k = 0; k <= M; k++) {
          if (o.outFlags[i] && o.outFlags[i][k]) {
            incl[i][k] = 1; high = k; usedAsOut[k] = 1; OutIdx[i][jj] = k; OutId[i][jj++] = layerId[k]; NumSub[i][k] = pt;
          }
        }
        NumOut[i] = jj;
        for (j = 0; j < NumOut[i]; j++) {
          var idx = OutIdx[i][j];
          for (k = 0; k < NumRefLayers[idx]; k++) { incl[i][ReferenceLayerIdx[idx][k]] = 1; }
        }
        for (k = high - 1; k >= 0; k--) {
          if (incl[i][k] && !(o.outFlags[i] && o.outFlags[i][k])) {
            for (m = k + 1; m <= high; m++) {
              var nd = Math.min(NumSub[i][m], maxTidIl[m][k]);
              if (direct[m][k] && incl[i][m] && NumSub[i][k] < nd) { NumSub[i][k] = nd; }
            }
          }
        }
      }
    }
    // (33)
    var NumLayers = [1], LayerIds = [[layerId[0]]], NumMulti = 0, MultiIdx = {};
    for (i = 1; i < Total; i++) {
      LayerIds[i] = [];
      if (each) { LayerIds[i] = [layerId[i]]; }
      else if (mode === 0 || mode === 1) { for (j = 0; j <= i; j++) { LayerIds[i].push(layerId[j]); } }
      else if (mode === 2) { for (k = 0; k <= M; k++) { if (incl[i][k]) { LayerIds[i].push(layerId[k]); } } }
      NumLayers[i] = LayerIds[i].length;
      if (NumLayers[i] > 1) { MultiIdx[i] = NumMulti++; }
    }
    // 제약
    for (i = 1; i <= M; i++) { if (layerId[i] <= layerId[i - 1]) { r.bad.push('`vps_layer_id`는 i가 클수록 커야 한다'); break; } }
    for (i = 0; i <= M; i++) { if (layerId[i] > 55) { r.bad.push('`nuh_layer_id`는 0..55'); break; } }
    for (i = 1; i <= M; i++) { if (!indep[i] && !NumDirectRefLayers[i]) { r.bad.push('층 ' + i + ': `vps_independent_layer_flag` = 0이면 직접 참조 층이 하나 이상'); } }
    for (i = 0; i <= M; i++) { if (!usedAsRef[i] && !usedAsOut[i]) { r.bad.push('층 ' + i + ': 어느 OLS의 출력 층도, 어느 층의 직접 참조 층도 아니다'); } }
    for (i = 0; i < Total; i++) {
      if (!(NumOut[i] >= 1)) { r.bad.push('OLS ' + i + ': 출력 층이 하나 이상이어야 한다'); }
      if (LayerIds[i] && LayerIds[i].length && !indep[GeneralLayerIdx[LayerIds[i][0]]]) { r.bad.push('OLS ' + i + ': 가장 낮은 층이 독립 층이어야 한다'); }
    }
    for (k = 0; k <= M; k++) {
      var any = false;
      for (i = 0; i < Total; i++) { if (LayerIds[i] && LayerIds[i].indexOf(layerId[k]) >= 0) { any = true; } }
      if (!any) { r.bad.push('층 ' + k + '가 어느 OLS에도 들지 않는다'); }
    }
    if (ptlN > 1 && ptlN - 1 >= Total) { r.bad.push('`vps_num_ptls_minus1`은 TotalNumOlss보다 작아야 한다'); }
    // 8.1.1 기본 TargetOlsIdx — 층 수가 가장 많은 OLS들 가운데 출력 층이 가장 많은 것의 가장 낮은 번호.
    var best = 0;
    for (i = 1; i < Total; i++) {
      if (NumLayers[i] > NumLayers[best] || (NumLayers[i] === NumLayers[best] && NumOut[i] > NumOut[best])) { best = i; }
    }
    Object.assign(r, { L: L, allIndep: allIndep, indep: indep, direct: direct, maxTidIl: maxTidIl, each: each, mode: mode, olsModeIdc: olsModeIdc, TotalNumOlss: Total,
      dependencyFlag: dep, DirectRefLayerIdx: DirectRefLayerIdx, NumDirectRefLayers: NumDirectRefLayers, ReferenceLayerIdx: ReferenceLayerIdx, NumRefLayers: NumRefLayers,
      LayerUsedAsRefLayerFlag: usedAsRef, LayerUsedAsOutputLayerFlag: usedAsOut, layerId: layerId, GeneralLayerIdx: GeneralLayerIdx,
      NumOutputLayersInOls: NumOut, OutputLayerIdInOls: OutId, NumSubLayersInLayerInOLS: NumSub, NumLayersInOls: NumLayers, LayerIdInOls: LayerIds,
      NumMultiLayerOlss: NumMulti, MultiLayerOlsIdx: MultiIdx, ptlMaxTid: ptlMaxTid, olsPtlIdx: range(0, Math.max(0, Total - 1)).map(olsPtl), defaultTarget: best });
    return r;
  }

  // 식 32는 vps_each_layer_is_an_ols_flag = 1인 OLS i(층 i 하나)의 값을 NumSubLayersInLayerInOLS[ i ][ 0 ](OLS 안 첫째 층)에 두지만,
  // C.6 4단계는 [ targetOlsIdx ][ GeneralLayerIdx[ nuh_layer_id ] ] = [ i ][ i ]를 읽어, 글자 그대로면 i > 0에서 값이 유도되지 않는다.
  // 그림은 이 경우 [ i ][ 0 ]을 그 층의 값으로 읽고, 결과에 그 사실을 적는다(eachGap).
  function numSubAt(v, ols, generalIdx) {
    if (v.each && ols > 0) { return generalIdx === ols ? v.NumSubLayersInLayerInOLS[ols][0] : undefined; }
    return v.NumSubLayersInLayerInOLS[ols][generalIdx];
  }

  /* ---------- C.6 — 부분 비트스트림 추출 ---------- */

  // 모형 비트스트림: AU마다 [AUD] [BP SEI(IRAP AU, 층 0)] 층마다 [SPS·PPS(AU 0)] PH [APS] VCL. VPS는 AU 0의 앞.
  function modelStream(v, o) {
    var nal = [], N = o.tids.length;
    for (var a = 0; a < N; a++) {
      var irapL = range(0, v.L - 1).map(function (l) { return o.irap[Math.min(l, o.irap.length - 1)].indexOf(a) >= 0; });
      var anyIrap = irapL.some(function (x) { return x; }), allIrap = irapL.every(function (x) { return x; });
      var tid = anyIrap ? 0 : o.tids[a];
      if (o.aud === 2 || (o.aud === 1 && allIrap)) { nal.push({ au: a, nut: NUT.AUD_NUT, layer: 0, tid: tid, name: 'AUD' }); }
      if (a === 0) { nal.push({ au: a, nut: NUT.VPS_NUT, layer: 0, tid: 0, name: 'VPS' }); }
      if (o.bp && allIrap) { nal.push({ au: a, nut: NUT.PREFIX_SEI_NUT, layer: 0, tid: tid, name: 'SEI(BP)', pt: 0 }); }
      for (var l = 0; l < v.L; l++) {
        var lid = v.layerId[l];
        if (a === 0) { nal.push({ au: a, nut: NUT.SPS_NUT, layer: lid, tid: 0, name: 'SPS' }); nal.push({ au: a, nut: NUT.PPS_NUT, layer: lid, tid: 0, name: 'PPS' }); }
        var ph = { au: a, nut: NUT.PH_NUT, layer: lid, tid: tid, name: 'PH', li: l };
        nal.push(ph);
        if (o.aps) { nal.push({ au: a, nut: NUT.PREFIX_APS_NUT, layer: lid, tid: tid, name: 'APS', li: l }); }
        var vcl = { au: a, nut: irapL[l] ? NUT.IDR_N_LP : NUT.TRAIL_NUT, layer: lid, tid: tid, name: irapL[l] ? 'IDR' : 'TRAIL', li: l, vcl: true };
        nal.push(vcl);
        ph.of = vcl;
      }
    }
    return nal;
  }

  function extract(v, nal, target, tIdTarget) {
    var inOls = v.LayerIdInOls[target] || [], steps = { 2: 0, 3: 0, 4: 0, 5: 0, 9: 0 };
    nal.forEach(function (x) { x.gone = 0; });
    nal.forEach(function (x) { if (x.tid > tIdTarget) { x.gone = 2; } });                                   // 2
    nal.forEach(function (x) {                                                                              // 3
      if (x.gone || inOls.indexOf(x.layer) >= 0) { return; }
      var keepType = x.nut === NUT.DCI_NUT || x.nut === NUT.OPI_NUT || x.nut === NUT.VPS_NUT || x.nut === NUT.AUD_NUT || x.nut === NUT.EOB_NUT;
      var keepSei = (x.nut === NUT.PREFIX_SEI_NUT || x.nut === NUT.SUFFIX_SEI_NUT) && [0, 1, 130, 203].indexOf(x.pt) >= 0;
      if (!keepType && !keepSei) { x.gone = 3; }
    });
    nal.forEach(function (x) {                                                                              // 4
      if (x.gone) { return; }
      var t4 = x.nut === NUT.PREFIX_APS_NUT || x.nut === NUT.SUFFIX_APS_NUT || x.nut === NUT.TRAIL_NUT || x.nut === NUT.STSA_NUT || x.nut === NUT.RADL_NUT || x.nut === NUT.RASL_NUT ||
        (x.nut === NUT.GDR_NUT && x.rc > 0);
      if (!t4) { return; }
      var gi = v.GeneralLayerIdx[x.layer];
      if (x.tid >= numSubAt(v, target, gi)) { x.gone = 4; x.n4 = numSubAt(v, target, gi); }
    });
    nal.forEach(function (x) { if (!x.gone && x.nut === NUT.PH_NUT && x.of && x.of.gone === 4) { x.gone = 4; } });  // 4의 딸린 PH
    var byAu = {};
    nal.forEach(function (x) { (byAu[x.au] = byAu[x.au] || []).push(x); });
    Object.keys(byAu).forEach(function (a) {                                                               // 5
      var g = byAu[a];
      if (g.some(function (x) { return x.vcl; }) && g.filter(function (x) { return x.vcl; }).every(function (x) { return x.gone; })) {
        g.forEach(function (x) { if (!x.gone && (x.nut === NUT.AUD_NUT || x.nut === NUT.OPI_NUT)) { x.gone = 5; } });
      }
    });
    var allLayers = v.layerId.every(function (l) { return inOls.indexOf(l) >= 0; });                     // 9
    if (!allLayers) { nal.forEach(function (x) { if (!x.gone && (x.nut === NUT.PREFIX_SEI_NUT || x.nut === NUT.SUFFIX_SEI_NUT) && [0, 130, 203].indexOf(x.pt) >= 0) { x.gone = 9; } }); }
    nal.forEach(function (x) { if (x.gone) { steps[x.gone]++; } });
    // 7: AUD가 남은 AU가 IRAP·GDR AU가 되면 aud_irap_or_gdr_flag = 1.
    var becameIrap = [];
    Object.keys(byAu).forEach(function (a) {
      var g = byAu[a], left = g.filter(function (x) { return x.vcl && !x.gone; });
      var aud = g.filter(function (x) { return x.nut === NUT.AUD_NUT && !x.gone; })[0];
      var wasIrap = g.filter(function (x) { return x.vcl; }).every(function (x) { return x.nut === NUT.IDR_N_LP; });
      if (aud && left.length && left.every(function (x) { return x.nut === NUT.IDR_N_LP; }) && left.length === inOls.length && !wasIrap) { becameIrap.push(Number(a)); }
    });
    var kept = nal.filter(function (x) { return !x.gone; });
    var hasLayer = inOls.map(function (l) { return kept.some(function (x) { return x.vcl && x.layer === l; }); });
    var conf = { layers: hasLayer.every(function (x) { return x; }), tid: kept.some(function (x) { return x.vcl && x.tid === tIdTarget; }) };
    return { steps: steps, becameIrap: becameIrap, conf: conf, kept: kept.length, total: nal.length };
  }

  var calc = {
    T: T, NUT: NUT, nutInfo: nutInfo, header: header, packHeader: packHeader, headerChecks: headerChecks, parseHex: parseHex, hexs: hexs,
    nalToRbsp: nalToRbsp, rbspToPayload: rbspToPayload, nalPatternCheck: nalPatternCheck, sodbInfo: sodbInfo, splitByteStream: splitByteStream,
    zeroByteRequired: zeroByteRequired, buildByteStream: buildByteStream, Reader: Reader, parseHead: parseHead, analyzeNal: analyzeNal,
    parseTokens: parseTokens, groupUnits: groupUnits, chain: chain, vpsDerive: vpsDerive, numSubAt: numSubAt, modelStream: modelStream, extract: extract
  };

  /* ---------- 근거 칩 ---------- */

  var NUS = 'General NAL unit semantics', NUH = 'NAL unit header semantics', NSX = 'General NAL unit syntax', NHX = 'NAL unit header syntax', ENC = 'Encapsulation of an SODB within an RBSP (informative)';
  var B21 = 'Byte stream NAL unit syntax', B22 = 'Byte stream NAL unit semantics', B3 = 'Byte stream NAL unit decoding process';
  var AUC = 'Order of AUs and their association to CVSs', AUO = 'Order of PUs and their association to AUs', PUO = 'Order of NAL units and coded pictures and their association to PUs';
  var DEF = 'Definitions', GDP = 'General', DPC = 'Decoding process for a coded picture', NUD = 'NAL unit decoding process';
  var VPSS = 'Video parameter set RBSP semantics', SPSS = 'Sequence parameter set RBSP semantics', PPSS = 'Picture parameter set RBSP semantics', APSS = 'Adaptation parameter set semantics';
  var SHS = 'Slice header semantics', C6 = 'General sub-bitstream extraction process', RTB = 'RBSP trailing bits syntax', TRL = 'RBSP slice trailing bits syntax', SEIX = 'Supplemental enhancement information message syntax';
  var R = {
    nal: [['B.3', B3, 41841, 'zero_byte'], ['B.3', B3, 41845, 'NumBytesInNalUnit'], ['B.3', B3, 41855, 'trailing_zero_8bits'], ['B.2.2', B22, 41823, 'DCI_NUT'], ['B.2.2', B22, 41825, 'first NAL unit of an AU'],
      ['7.3.1.1', NSX, 2382, '0x000003'], ['7.3.1.2', NHX, 2398, 'nuh_layer_id'], ['7.4.2.2', NUH, 10325, 'nuh_reserved_zero_bit'], ['7.4.2.2', NUH, 10327, 'greater than 55'],
      ['7.4.2.2', NUH, 10343, 'reserved values of nal_unit_type'], ['7.4.2.2', NUH, 10610, '(27)'], ['7.4.2.2', NUH, 10612, 'RSV_IRAP_11'], ['7.4.2.2', NUH, 10620, 'SPS_NUT'],
      ['7.4.2.1', NUS, 10297, 'rbsp_stop_one_bit'], ['7.4.2.1', NUS, 10301, 'last byte'], ['7.4.2.1', NUS, 10303, 'three-byte sequences'], ['7.4.2.1', NUS, 10311, 'four-byte sequence'],
      ['7.3.2.15', TRL, 5180, 'rbsp_cabac_zero_word'], ['7.3.6', SEIX, 5728, 'payload_type_byte']],
    epb: [['7.4.2.3', ENC, 10646, 'binary patterns'], ['7.4.2.3', ENC, 10652, '000000xx'], ['7.4.2.3', ENC, 10654, 'final byte equal to 0x03'], ['7.3.1.1', NSX, 2386, 'emulation_prevention_three_byte'],
      ['7.4.2.1', NUS, 10299, 'discarded'], ['7.4.2.1', NUS, 10303, 'three-byte sequences'], ['7.4.2.1', NUS, 10311, 'four-byte sequence'], ['B.2.1', B21, 41784, 'zero_byte'], ['B.2.2', B22, 41823, 'PREFIX_APS_NUT'],
      ['7.3.2.16', RTB, 5188, 'rbsp_stop_one_bit']],
    units: [['7.4.2.4.4', PUO, 10742, 'sh_picture_header_in_slice_header_flag'], ['7.4.2.4.3', AUO, 10700, 'first VCL NAL unit of an AU'], ['7.4.2.4.3', AUO, 10708, 'firstVclNalUnitInAu'],
      ['3', DEF, 705, 'associated VCL NAL unit'], ['7.4.2.4.4', PUO, 10738, 'zero or one PH NAL unit'], ['7.4.2.4.4', PUO, 10750, 'shall precede the PH NAL unit'], ['7.4.2.4.3', AUO, 10690, 'AUD NAL unit'],
      ['7.4.2.4.3', AUO, 10694, 'OPI NAL unit'], ['7.4.2.4.3', AUO, 10698, 'EOB NAL unit'], ['7.4.2.4.2', AUC, 10682, 'CVSS AU'], ['8.1.1', GDP, 15105, 'NoOutputBeforeRecoveryFlag'],
      ['3', DEF, 765, 'CVSS'], ['7.4.2.2', NUH, 10616, 'same for all VCL NAL units of an AU'], ['7.4.2.2', NUH, 10626, 'AUD_NUT'], ['7.4.8', SHS, 13275, 'PH_NUT']],
    chain: [['7.4.3.5', PPSS, 11673, 'previous PPS RBSP'], ['7.4.3.4', SPSS, 11110, 'previous SPS RBSP'], ['7.4.3.3', VPSS, 10822, 'previous VPS RBSP'], ['7.4.3.6', APSS, 11933, 'previous APS RBSP'],
      ['7.4.3.4', SPSS, 11112, 'same content'], ['7.4.3.5', PPSS, 11675, 'within a PU'], ['7.4.3.6', APSS, 11935, 'within a PU'], ['7.4.3.5', PPSS, 11685, 'pps_seq_parameter_set_id'],
      ['7.4.3.4', SPSS, 11142, 'sps_video_parameter_set_id'], ['7.4.3.4', SPSS, 11118, 'spsLayerId'], ['7.4.3.4', SPSS, 11140, 'vps_independent_layer_flag'], ['7.4.3.4', SPSS, 11104, 'TemporalId equal to 0'],
      ['7.4.3.6', APSS, 11917, 'TemporalId less than or equal'], ['7.4.3.6', APSS, 11953, '0 to 7'], ['7.4.3.6', APSS, 11955, '0 to 3']],
    ols: [['7.4.3.3', VPSS, 10858, '(28)'], ['7.4.3.3', VPSS, 10872, '(29)'], ['7.4.3.3', VPSS, 10896, '(30)'], ['7.4.3.3', VPSS, 10903, '(31)'], ['7.4.3.3', VPSS, 10952, '(32)'], ['7.4.3.3', VPSS, 10992, '(33)'],
      ['7.4.3.3', VPSS, 10980, 'LayerUsedAsRefLayerFlag'], ['7.4.3.3', VPSS, 11011, 'independent layer'], ['8.1.1', GDP, 15133, 'largest number of layers'], ['8.1.1', GDP, 15151, 'vps_ptl_max_tid'],
      ['C.6', C6, 42547, 'tIdTarget'], ['C.6', C6, 42549, 'LayerIdInOls'], ['C.6', C6, 42555, 'NumSubLayersInLayerInOLS'], ['C.6', C6, 42557, 'AUD or OPI'], ['C.6', C6, 42561, 'aud_irap_or_gdr_flag'], ['C.6', C6, 42569, '0 (BP)']],
    flow: [['B.3', B3, 41845, 'NumBytesInNalUnit'], ['8.2', NUD, 15223, 'extracts the RBSP'], ['7.4.2.2', NUH, 10325, 'ignore'], ['8.1.1', GDP, 15125, 'TargetOlsIdx'], ['8.1.1', GDP, 15161, 'BitstreamToDecode'],
      ['7.4.2.4.3', AUO, 10700, 'first VCL NAL unit of an AU'], ['7.4.3.5', PPSS, 11673, 'previous PPS RBSP'], ['8.1.2', DPC, 15203, 'deferred']]
  };

  /* ---------- 그리기 도우미 ---------- */

  function F() { return window.InterFig; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function opts(list) { return list.map(function (v) { return { value: v, label: String(v) }; }); }
  function pick1(v, list) { v = Number(v); return list.indexOf(v) >= 0 ? v : list[0]; }
  var YN = [{ value: 1, label: '1' }, { value: 0, label: '0' }];
  function yn(v) { return Number(v) ? 1 : 0; }
  function chips(kit, a) { return '<div class="if-chips">' + kit.chipsHTML(a) + '</div>'; }
  function note(kit, s) { return '<p class="if-note">' + kit.fmt(s) + '</p>'; }
  function copyP(p) { var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); return q; }
  function withDefaults(eng) { eng.presets.forEach(function (ps) { var d = eng.defaults(); Object.keys(ps.params).forEach(function (k) { d[k] = ps.params[k]; }); ps.params = d; }); }
  function list(kit, title, items, cls) {
    if (!items.length) { return ''; }
    return '<div class="rf-msgs' + (cls ? ' ' + cls : '') + '"><p class="rf-mh">' + kit.fmt(title) + '</p><ul>' + items.map(function (s) { return '<li>' + kit.fmt(s) + '</li>'; }).join('') + '</ul></div>';
  }
  function legend(items) {
    return '<p class="bt-legend">' + items.map(function (it) { return '<span class="bt-lg">' + (it[0] ? '<span class="bt-key ' + it[0] + '"></span>' : '') + it[1] + '</span>'; }).join('') + '</p>';
  }
  // 바이트 칩 줄 — cls(i)가 바이트마다 붙일 class를 돌려준다.
  function bytesHTML(bytes, cls, label) {
    return '<div class="bs-bytes" role="group" aria-label="' + esc(label) + '">' + bytes.map(function (b, i) {
      var c = cls ? cls(i) : '';
      return '<span class="bs-b' + (c ? ' ' + c : '') + '" title="' + i + '">' + hex2(b) + '</span>';
    }).join('') + '</div>';
  }
  function kindCls(nut) {
    if (isVcl(nut)) {
      if (isIrapNut(nut) || nut === NUT.RSV_IRAP_11) { return 'bs-k-irap'; }
      if (nut === NUT.GDR_NUT) { return 'bs-k-gdr'; }
      return 'bs-k-vcl';
    }
    if (nut >= NUT.OPI_NUT && nut <= NUT.SUFFIX_APS_NUT) { return nut === NUT.OPI_NUT || nut === NUT.DCI_NUT ? 'bs-k-delim' : 'bs-k-ps'; }
    if (nut === NUT.PH_NUT) { return 'bs-k-ph'; }
    if (nut === NUT.PREFIX_SEI_NUT || nut === NUT.SUFFIX_SEI_NUT) { return 'bs-k-sei'; }
    if (nut === NUT.FD_NUT) { return 'bs-k-fd'; }
    if (nut === NUT.AUD_NUT || nut === NUT.EOS_NUT || nut === NUT.EOB_NUT) { return 'bs-k-delim'; }
    return 'bs-k-rsv';
  }
  var KIND_LEGEND = [['bs-k-irap', 'IRAP VCL'], ['bs-k-gdr', 'GDR VCL'], ['bs-k-vcl', '그 밖 VCL'], ['bs-k-ph', 'PH'], ['bs-k-ps', 'VPS·SPS·PPS·APS'], ['bs-k-sei', 'SEI'], ['bs-k-delim', 'AUD·OPI·DCI·EOS·EOB'], ['bs-k-fd', 'FD']];

  /* ---------- 그림 1. 바이트열·NAL unit 풀이기 ---------- */

  function bitsHTML(nal, kit) {
    var b = (nal[0] << 8) | nal[1], cells = '', heads = [[1, 'F', '`forbidden_zero_bit`'], [1, 'R', '`nuh_reserved_zero_bit`'], [6, 'nuh_layer_id', ''], [5, 'nal_unit_type', ''], [3, 'tid+1', '`nuh_temporal_id_plus1`']];
    var h = header(nal[0], nal[1]), vals = [h.f, h.r, h.layer, h.nut, h.tid1], col = 1, top = '';
    heads.forEach(function (x, k) {
      top += '<span class="bs-bitlab" style="grid-column:' + col + ' / span ' + x[0] + '">' + esc(x[1]) + (x[0] > 1 ? ' = ' + vals[k] : '') + '</span>';
      col += x[0];
    });
    for (var i = 15; i >= 0; i--) {
      var pos = 15 - i, grp = pos < 1 ? 0 : pos < 2 ? 1 : pos < 8 ? 2 : pos < 13 ? 3 : 4;
      cells += '<span class="bs-bit bs-g' + grp + (pos === 8 ? ' bs-byte2' : '') + '">' + ((b >> i) & 1) + '</span>';
    }
    return '<div class="bs-bits" role="img" aria-label="헤더 16 bit: ' + vals.join(', ') + '">' + top + cells + '</div>' +
      '<p class="xf-cap">' + kit.fmt('위 줄은 7.3.1.2 순서의 필드(F = `forbidden_zero_bit` f(1), R = `nuh_reserved_zero_bit` u(1), tid+1 = `nuh_temporal_id_plus1` u(3)), 아래 줄은 헤더 두 바이트 ' + hex2(nal[0]) + ' ' + hex2(nal[1]) + '의 bit.') + '</p>';
  }

  var nalEngine = {
    side: true,
    defaults: function () {
      return { hex: '00 00 00 01 00 A1 88 00 00 00 01 00 79 00 0D 02 53 80 00 00 03 01 24 80 00 00 00 01 00 81 00 00 07 81 00 21 C8 00 00 03 02 80 00 00 01 00 41 C5 6A', pick: 1 };
    },
    normalize: function (p) {
      var q = copyP(p), x = parseHex(p.hex);
      q.bytes = x.bytes.slice(0, 4096); q.herrs = x.errs;
      if (x.bytes.length > 4096) { q.herrs.push('4096바이트까지만 풀이'); }
      var sc = q.bytes.length >= 3 && (q.bytes[0] === 0 && q.bytes[1] === 0 && (q.bytes[2] === 1 || q.bytes[2] === 0));
      q.mode = sc ? 'stream' : 'nal';
      q.split = sc ? splitByteStream(q.bytes) : { nals: [{ start: 0, len: q.bytes.length, bytes: q.bytes, zeroByte: false, trailing: 0 }], errs: [], notes: [] };
      q.pick = clip3(0, Math.max(0, q.split.nals.length - 1), Math.round(Number(p.pick)) || 0);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'hex', label: '바이트 (16진) — 0x000001로 시작하면 바이트열(부록 B), 아니면 NAL unit 하나', type: 'text', value: p.hex },
        { key: 'pick', label: '자세히 볼 NAL unit', value: p.pick, options: p.split.nals.map(function (u, k) {
          var nm = u.len >= 2 ? nutInfo(u.bytes[1] >> 3).name : '헤더 없음';
          return { value: k, label: '#' + k + ' — ' + nm + ' (' + u.len + '바이트)' };
        }), note: '바이트열에서 찾은 NAL unit ' + p.split.nals.length + '개' }
      ];
    },
    render: function (p, kit) {
      var h = '', S = p.split;
      if (!p.bytes.length) { return note(kit, '바이트를 넣으세요.'); }
      if (p.mode === 'stream') {
        h += '<h4>바이트열 가르기 (B.3)</h4>';
        var mark = {};
        S.nals.forEach(function (u, k) {
          if (u.zeroByte) { mark[u.at] = 'bs-b-zb'; }
          for (var i = 0; i < 3; i++) { mark[u.scAt + i] = 'bs-b-sc'; }
          for (i = 0; i < u.len; i++) { mark[u.start + i] = 'bs-b-n' + (k % 2) + (k === p.pick ? ' bs-b-pick' : ''); }
          for (i = 0; i < u.trailing; i++) { mark[u.start + u.len + i] = 'bs-b-tz'; }
        });
        for (var i0 = 0; i0 < S.lead; i0++) { mark[i0] = 'bs-b-tz'; }
        h += bytesHTML(p.bytes, function (i) { return mark[i] || ''; }, '바이트열');
        h += legend([['bs-k-zb', '`zero_byte`'], ['bs-k-sc', 'start code 0x000001'], ['bs-k-n0', 'NAL unit (번갈아 칠함)'], ['bs-k-tz', '`leading_zero_8bits`·`trailing_zero_8bits`'], ['bs-k-pick', '고른 NAL unit']].map(function (x) { return [x[0], kit.fmt(x[1])]; }));
        h += F().gridTable(['#', '시작', 'NumBytesInNalUnit', '유형', '`zero_byte`', '판정'], S.nals.map(function (u, k) {
          var nut = u.len >= 2 ? u.bytes[1] >> 3 : -1, need = nut >= 0 && zeroByteRequired(nut, false);
          var v = nut < 0 ? '헤더 없음' : (need && !u.zeroByte ? '`zero_byte`가 있어야 함(파라미터 집합·APS)' : (u.zeroByte ? '있음' : '없음 — AU의 첫 NAL unit이면 있어야 함'));
          return { cells: ['#' + k, String(u.start), String(u.len), nut >= 0 ? nutInfo(nut).name : '—', u.zeroByte ? '1' : '0', v], on: k === p.pick };
        }), kit, '찾은 NAL unit — 시작은 바이트열 안 첫 헤더 바이트의 자리');
        h += list(kit, '바이트열 오류', S.errs, 'bad') + list(kit, '참고', S.notes, '');
      }
      var u = S.nals[p.pick];
      if (!u) { return h + list(kit, '입력', p.herrs, 'warn') + chips(kit, R.nal); }
      var a = analyzeNal(u.bytes);
      h += '<h4>NAL unit #' + p.pick + ' — 헤더 (7.3.1.2)</h4>';
      if (a.errs.length) { return h + list(kit, '오류', a.errs, 'bad') + chips(kit, R.nal); }
      h += bitsHTML(u.bytes, kit);
      h += F().kvTable([
        ['`nal_unit_type`', a.h.nut + ' — ' + a.ni.name + ' (' + a.ni.cls + ')'],
        ['내용 · RBSP 구조 (Table 5)', a.ni.desc + (a.ni.rbsp ? ' · `' + a.ni.rbsp + '`' : '')],
        ['`nuh_layer_id`', String(a.h.layer)],
        ['TemporalId (식 27)', a.h.tid1 ? String(a.h.tid) : '— (`nuh_temporal_id_plus1` = 0)']
      ], kit);
      h += list(kit, '헤더 판정 (7.4.2.2)', a.checks.map(function (c) { return (c.lvl === 'bad' ? '✗ ' : c.lvl === 'skip' ? '무시 — ' : '') + c.msg; }), a.checks.some(function (c) { return c.lvl === 'bad'; }) ? 'bad' : '');
      h += '<h4>에뮬레이션 방지 바이트 빼기 (7.3.1.1)</h4>';
      var epb = {}; a.epb.forEach(function (i) { epb[i] = 1; });
      var badAt = {}; a.pattern.forEach(function (x) { for (var j = 0; j < x.len; j++) { badAt[x.at + j] = 1; } });
      h += bytesHTML(u.bytes, function (i) { return (i < 2 ? 'bs-b-hdr' : '') + (epb[i] ? ' bs-b-epb' : '') + (badAt[i] ? ' bs-b-bad' : ''); }, 'NAL unit 바이트');
      var sb = a.sodb;
      h += bytesHTML(a.rbsp.length ? a.rbsp : [], function (i) { return i === sb.stopByte ? 'bs-b-stop' : (sb.stopByte !== undefined && i > sb.stopByte ? 'bs-b-czw' : ''); }, 'RBSP 바이트');
      h += legend([['bs-k-hdr', '헤더'], ['bs-k-epb', '`emulation_prevention_three_byte` (버림)'], ['bs-k-bad', '7.4.2.1이 금하는 바이트'], ['bs-k-stop', '`rbsp_stop_one_bit`가 든 바이트'], ['bs-k-czw', '`rbsp_cabac_zero_word`']].map(function (x) { return [x[0], kit.fmt(x[1])]; }));
      h += F().kvTable([
        ['NumBytesInNalUnit → NumBytesInRbsp', u.bytes.length + ' → ' + a.rbsp.length + ' (헤더 2, 버린 0x03 ' + a.epb.length + ')'],
        ['SODB 길이', sb.empty ? '0 — RBSP가 비어 있음' : (sb.sodbBits === null ? '—' : sb.sodbBits + ' bit (`rbsp_stop_one_bit`는 RBSP 바이트 ' + sb.stopByte + '의 bit ' + sb.stopBitInByte + ', 왼쪽이 0)')],
        ['`rbsp_cabac_zero_word`', sb.cabacZeroWords ? sb.cabacZeroWords + '개' : '없음']
      ], kit);
      h += list(kit, 'NAL unit 바이트 제약 (7.4.2.1)', a.pattern.map(function (x) { return x.msg; }), 'bad') + list(kit, 'RBSP 끝', sb.errs, 'bad');
      if (!a.pattern.length && !sb.errs.length) { h += note(kit, '7.4.2.1의 금지 패턴(0x000000·0x000001·0x000002, 0x000003 다음 04 이상, 마지막 0x00)이 없다.'); }
      h += '<h4>RBSP 앞부분 (' + kit.fmt(a.ni.rbsp ? '`' + a.ni.rbsp + '`' : a.ni.name) + ')</h4>';
      h += a.head.rows.length ? F().gridTable(['구문 요소', '값', '풀이'], a.head.rows.map(function (x) { return { cells: [x[0] === '…' || x[0].charAt(0) === '(' || x[0].indexOf(' ') > 0 || x[0] === '—' ? x[0] : '`' + x[0] + '`', String(x[1]), x[2]] }; }), kit, null) : '';
      h += list(kit, '구문 오류', a.head.errs, 'bad') + list(kit, '입력', p.herrs, 'warn');
      return h + chips(kit, R.nal);
    },
    presets: [
      { label: '바이트열 — AUD·SPS·PPS·IDR', params: {} },
      { label: 'NAL unit 하나 — PPS', params: { hex: '00 81 00 00 07 81 00 21 C8 00 00 03 02 80', pick: 0 } },
      { label: 'SEI — 접미에 PT', params: { hex: '00 00 00 01 00 C1 01 02 AA BB 80', pick: 0 } },
      { label: '금지 패턴 — 0x000001이 NAL 안에', params: { hex: '00 81 00 00 01 80', pick: 0 } },
      { label: '예약 비트·층 id 56', params: { hex: '78 81 00 00 07 81 00 21 C8 00 00 03 02 80', pick: 0 } },
      { label: 'IRAP인데 TemporalId 1', params: { hex: '00 3A 40', pick: 0 } },
      { label: '슬라이스 끝 cabac_zero_word', params: { hex: '00 41 40 00 00 03 00 00 03', pick: 0 } },
      { label: 'EOS·EOB와 trailing zero', params: { hex: '00 00 00 01 00 A9 00 00 01 00 B1 00 00 00 00', pick: 1 } }
    ]
  };
  withDefaults(nalEngine);

  /* ---------- 그림 2. 에뮬레이션 방지 넣기 ---------- */

  var epbEngine = {
    side: true,
    defaults: function () { return { nut: NUT.PPS_NUT, layer: 0, tid1: 1, rbsp: '00 00 00 00 01 00 00 02 FF 00 00 03 80', first: 0 }; },
    normalize: function (p) {
      var q = copyP(p), x = parseHex(p.rbsp);
      q.nut = pick1(p.nut, range(0, 31)); q.layer = pick1(p.layer, range(0, 63)); q.tid1 = pick1(p.tid1, range(0, 7)); q.first = yn(p.first);
      q.r = x.bytes.slice(0, 2048); q.errs = x.errs;
      return q;
    },
    controls: function (p) {
      return [
        { key: 'nut', label: '`nal_unit_type`', value: p.nut, options: range(0, 31).map(function (v) { return { value: v, label: v + ' — ' + nutInfo(v).name }; }) },
        { key: 'layer', label: '`nuh_layer_id`', value: p.layer, options: opts(range(0, 63)) },
        { key: 'tid1', label: '`nuh_temporal_id_plus1`', value: p.tid1, options: opts(range(0, 7)) },
        { key: 'first', label: 'AU의 첫 NAL unit인가', value: p.first, options: YN, note: '부록 B의 `zero_byte` 조건' },
        { key: 'rbsp', label: 'RBSP 바이트 (16진)', type: 'text', value: p.rbsp, note: 'RBSP는 마지막 1 bit(`rbsp_stop_one_bit`)로 끝나고, 슬라이스면 뒤에 0x0000이 붙을 수 있다' }
      ];
    },
    render: function (p, kit) {
      var hdr = packHeader({ f: 0, r: 0, layer: p.layer, nut: p.nut, tid1: p.tid1 }), e = rbspToPayload(p.r), nal = hdr.concat(e.payload);
      var back = nalToRbsp(nal), ok = back.rbsp.length === p.r.length && back.rbsp.every(function (b, i) { return b === p.r[i]; });
      var pat = nalPatternCheck(nal), zb = zeroByteRequired(p.nut, p.first), bs = buildByteStream([{ nal: nal, zeroByte: zb }]);
      var sb = sodbInfo(p.r, isVcl(p.nut)), h = '';
      var insAt = {}; e.ins.forEach(function (i) { insAt[i + 2] = 1; });
      h += '<h4>RBSP (' + p.r.length + '바이트)</h4>' + bytesHTML(p.r, function (i) { return i === sb.stopByte ? 'bs-b-stop' : ''; }, 'RBSP');
      h += '<h4>NAL unit (' + nal.length + '바이트) — 헤더 + 0x03을 끼운 내용</h4>' + bytesHTML(nal, function (i) { return i < 2 ? 'bs-b-hdr' : (insAt[i] ? 'bs-b-epb' : ''); }, 'NAL unit');
      h += '<h4>바이트열 NAL unit (부록 B.2.1)</h4>' + bytesHTML(bs, function (i) { var o = zb ? 1 : 0; return zb && i === 0 ? 'bs-b-zb' : (i >= o && i < o + 3 ? 'bs-b-sc' : ''); }, '바이트열');
      h += legend([['bs-k-hdr', '헤더'], ['bs-k-epb', '끼운 0x03'], ['bs-k-stop', '`rbsp_stop_one_bit`가 든 바이트'], ['bs-k-zb', '`zero_byte`'], ['bs-k-sc', 'start code']].map(function (x) { return [x[0], kit.fmt(x[1])]; }));
      h += F().gridTable(['끼운 자리 (NAL unit 안)', '앞 RBSP 바이트', '까닭'], e.ins.map(function (i, k) {
        var at = i + 2, isEnd = e.appended && k === e.ins.length - 1;
        return { cells: [String(at), hexs(nal.slice(Math.max(2, at - 2), at)), isEnd ? 'RBSP가 0x00으로 끝남 — 끝에 덧붙임' : '바이트 경계의 00 00 다음 바이트가 ' + hex2(nal[at + 1]) + ' (≤ 0x03)'] };
      }), kit, '0x03을 ' + e.ins.length + '개 끼웠다 (7.4.2.3의 1단계)');
      h += F().kvTable([
        ['7.3.1.1로 다시 빼면', ok ? '✓ 처음 RBSP와 같다 (0x03 ' + back.epb.length + '개 버림)' : '✗ 처음 RBSP와 다르다'],
        ['7.4.2.1 바이트 제약', pat.length ? '✗ ' + pat.map(function (x) { return x.msg; }).join('; ') : '✓ 금지 패턴 없음'],
        ['`zero_byte`', zb ? '넣음 — ' + (p.first ? 'AU의 첫 NAL unit' : nutInfo(p.nut).name + '는 꼭 붙는 유형') : '넣지 않음(선택)']
      ], kit);
      h += list(kit, 'RBSP 끝 (7.4.2.1)', sb.errs, 'bad');
      if (!ok) { h += note(kit, 'RBSP가 0x00 하나로 끝나면(0x0000 짝이 아니면) 덧붙인 0x03이 00 00 03 꼴이 되지 않아 빼는 쪽이 0x03을 RBSP로 남긴다 — 그런 RBSP는 7.4.2.1의 RBSP 꼴(마지막 1 bit 뒤에는 0x0000 단위만)이 아니다.'); }
      return h + list(kit, '입력', p.errs, 'warn') + chips(kit, R.epb);
    },
    presets: [
      { label: '0x000000·0x000001·0x000002·0x000003', params: {} },
      { label: '0이 길게 — 0x00 여섯 개', params: { rbsp: '01 00 00 00 00 00 00 80', nut: NUT.PPS_NUT } },
      { label: '슬라이스 끝 cabac_zero_word 둘', params: { nut: NUT.TRAIL_NUT, tid1: 1, rbsp: 'C4 80 00 00 00 00', first: 1 } },
      { label: '끼울 것 없음', params: { rbsp: '12 34 56 80' } },
      { label: '0x0000 04 — 끼우지 않음', params: { rbsp: '00 00 04 00 00 80' } }
    ]
  };
  withDefaults(epbEngine);

  /* ---------- 그림 3. NAL 열을 PU·AU·CVS로 ---------- */

  function nalChip(it, kit, extra) {
    var t = it.name + (it.layer ? ' @' + it.layer : '') + (it.tid ? ' t' + it.tid : '');
    return '<span class="bs-nal ' + kindCls(it.nut) + (extra ? ' ' + extra : '') + '" title="' + esc('#' + it.k + ' ' + nutInfo(it.nut).name + ', nuh_layer_id ' + it.layer + ', TemporalId ' + it.tid + (it.poc !== null ? ', POC ' + it.poc : '')) + '">' +
      '<span class="bs-nal-i">' + it.k + '</span>' + esc(t) + '</span>';
  }

  function unitsHTML(g, kit, mark) {
    var items = g.items, h = '<div class="bs-units">';
    g.cvss.forEach(function (c) {
      h += '<div class="bs-cvs"><p class="bs-gh">CVS ' + c.idx + (c.broken ? ' (CVSS AU로 시작하지 않음)' : '') + '</p>';
      c.aus.forEach(function (ai) {
        var a = g.aus[ai];
        h += '<div class="bs-au"><p class="bs-gh">AU ' + a.idx + ' · TemporalId ' + a.tid + (a.cvss ? ' · CVSS AU' : (a.irapAu ? ' · IRAP AU' : (a.gdrAu ? ' · GDR AU' : ''))) + '</p><div class="bs-row">';
        var open = -1;
        for (var i = a.start; i <= a.end; i++) {
          var it = items[i];
          if (it.pu !== open) {
            if (open >= 0) { h += '</div></div>'; }
            open = it.pu;
            if (open >= 0) {
              var p = g.pics[open];
              h += '<div class="bs-pu' + (p.clvss ? ' bs-clvss' : '') + '"><p class="bs-gh">PU · 층 ' + p.layer + ' · POC ' + p.poc + (p.clvss ? ' · CLVSS' : '') + '</p><div class="bs-row">';
            }
          }
          h += nalChip(it, kit, mark ? mark(i) : '');
        }
        if (open >= 0) { h += '</div></div>'; }
        h += '</div></div>';
      });
      h += '</div>';
    });
    // 어느 AU에도 들지 못한 앞부분
    var orphan = items.filter(function (it) { return it.au < 0; });
    if (orphan.length) { h += '<div class="bs-orphan"><p class="bs-gh">AU 밖</p><div class="bs-row">' + orphan.map(function (it) { return nalChip(it, kit, 'bs-bad'); }).join('') + '</div></div>'; }
    return h + '</div>';
  }

  var unitsEngine = {
    side: true,
    defaults: function () {
      return { seq: 'AUD, VPS1, SPS0 >1, PPS0 >0, SEI, PH >0 p0, IDR p0, IDR p0, SSEI, AUD t2, PH >0 p2 t2, TRAIL t2, AUD t1, PH >0 p1 t1, TRAIL t1, FD t1, EOS, AUD, PH >0 p8, CRA p8, PH >0 p4 t1, RASL t1', log2: 4, handleCra: 0, handleGdr: 0 };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.log2 = pick1(p.log2, range(4, 16)); q.handleCra = yn(p.handleCra); q.handleGdr = yn(p.handleGdr);
      var t = parseTokens(p.seq); q.items = t.items.slice(0, 60); q.errs = t.errs;
      if (t.items.length > 60) { q.errs.push('NAL unit은 60개까지만'); }
      var ls = {}; q.items.forEach(function (it) { ls[it.layer] = 1; }); q.multi = Object.keys(ls).length > 1;
      return q;
    },
    controls: function (p) {
      return [
        { key: 'seq', label: '복호 순서의 NAL unit — 유형[id] [@층] [tN] [pPOC] [>id] [sh], 쉼표로', type: 'text', value: p.seq,
          note: '유형 AUD·OPI·DCI·VPS·SPS·PPS·ALF·LMCS·SCAL(접두 APS)·sALF(접미 APS)·PH·SEI·sSEI·FD·EOS·EOB·TRAIL·STSA·RADL·RASL·IDR·IDRN·CRA·GDR. p = PicOrderCntVal, sh = `sh_picture_header_in_slice_header_flag` 1' },
        { key: 'log2', label: 'log2( MaxPicOrderCntLsb )', value: p.log2, options: opts(range(4, 16)), note: 'POC LSB 비교(7.4.2.4.3)에 씀' },
        { key: 'handleCra', label: 'HandleCraAsClvsStartFlag (외부 수단)', value: p.handleCra, options: YN, note: '첫 그림·EOS 뒤가 아닌 CRA' },
        { key: 'handleGdr', label: 'HandleGdrAsClvsStartFlag (외부 수단)', value: p.handleGdr, options: YN }
      ];
    },
    render: function (p, kit) {
      if (!p.items.length) { return note(kit, 'NAL unit을 하나 이상 넣으세요.') + list(kit, '입력', p.errs, 'warn'); }
      var g = groupUnits(p.items, { log2: p.log2, handleCra: p.handleCra, handleGdr: p.handleGdr, multi: p.multi }), h = '';
      h += unitsHTML(g, kit) + legend(KIND_LEGEND.concat([['bs-k-clvss', 'CLVSS PU (굵은 테)']]));
      h += F().gridTable(['그림', 'PU 첫 VCL', '층 · POC (LSB)', 'AU', 'AU의 첫 VCL인가 (7.4.2.4.3)', 'NoOutputBeforeRecoveryFlag (8.1.1)'], g.pics.map(function (q) {
        return { cells: [String(q.idx), '#' + q.first + ' ' + nutInfo(q.nut).name, q.layer + ' · ' + q.poc + ' (' + q.lsb + ')', String(q.au), q.auFirst ? '예 — ' + q.why.join('; ') : '아니오 — 층 id가 앞보다 크고 POC가 같다',
          q.nobr === undefined ? '—' : q.nobr + ' (' + q.nobrWhy + ')' + (q.clvss ? ' → CLVSS' : '')] };
      }), kit, 'MaxPicOrderCntLsb = ' + g.maxLsb + '. 첫 VCL은 sh = 1이거나 PH NAL unit 뒤 첫 VCL(7.4.2.4.4).');
      h += F().gridTable(['AU', 'NAL unit 범위', '시작 NAL (7.4.2.4.3)', '그림', 'CVSS AU인가'], g.aus.map(function (a) {
        var ps = a.pics.map(function (k) { return g.pics[k]; });
        return { cells: [String(a.idx), '#' + a.start + '..#' + a.end, a.by === 'VCL' ? '첫 VCL 자신 — 앞에 AU를 여는 NAL 없음' : '#' + a.start + ' ' + a.by, ps.map(function (q) { return '층 ' + q.layer; }).join(', '),
          a.cvss ? '예 — 모든 PU가 CLVSS ' + (a.irapAu ? 'IRAP' : 'GDR') : (a.irapAu || a.gdrAu ? '아니오 — CLVSS 아닌 PU가 있음' : '아니오')] };
      }), kit, null);
      h += list(kit, '규격 제약에 걸린 것', g.bad, 'bad') + list(kit, '참고', g.info, '') + list(kit, '입력', p.errs, 'warn');
      if (!g.bad.length) { h += note(kit, '검사한 순서 제약(7.4.2.4.2~4, TemporalId·`nuh_layer_id` 조건)에는 걸리지 않음.'); }
      return h + chips(kit, R.units);
    },
    presets: [
      { label: '한 층 — AUD·IDR·EOS·CRA', params: {} },
      { label: '두 층 — AU 안 PU 둘', params: { seq: 'AUD, VPS1, SPS0 >1, PPS0 >0, PH >0 p0, IDR p0, SPS1 >1 @1, PPS1 >1 @1, PH >1 @1 p0, IDR @1 p0, AUD, PH >0 p1, TRAIL p1, PH >1 @1 p1, TRAIL @1 p1, PH >1 @1 p2, TRAIL @1 p2' } },
      { label: '슬라이스 헤더 안 PH (sh)', params: { seq: 'SPS0, PPS0 >0, IDR sh p0, TRAIL sh p1, TRAIL sh p2' } },
      { label: '중간 CRA를 CLVS 시작으로', params: { seq: 'PH >0 p0, IDR p0, PH >0 p16, CRA p16, PH >0 p8 t1, RASL t1', handleCra: 1 } },
      { label: '순서 위반 — PH 뒤 PPS, AUD 둘', params: { seq: 'AUD, AUD, SPS0, PH >0 p0, PPS0 >0, IDR p0, SSEI, PPS1 >0, SSEI, PH >1 p1, TRAIL p1' } },
      { label: 'EOS 뒤 TRAIL — 위반', params: { seq: 'PH >0 p0, IDR p0, EOS, PH >0 p1, TRAIL p1' } },
      { label: 'GDR로 시작', params: { seq: 'SPS0, PPS0 >0, PH >0 p0, GDR p0, PH >0 p1, TRAIL p1, PH >0 p2, GDR p2', handleGdr: 0 } }
    ]
  };
  withDefaults(unitsEngine);

  /* ---------- 그림 4. 파라미터 집합 참조 사슬 ---------- */

  var chainEngine = {
    side: true,
    defaults: function () {
      return { seq: 'VPS1, SPS0 >1 #a, PPS2 >0 #a, ALF1 #a, PH >2 alf=1 p0, IDR p0, PH >2 alf=1 p4 t1, TRAIL t1, sALF1 #b t1, PPS2 >0 #b t1, PH >2 alf=1 p2 t1, TRAIL t1, PH >2 alf=1 p8, TRAIL', pic: 0, indep: 1, log2: 8 };
    },
    normalize: function (p) {
      var q = copyP(p), t = parseTokens(p.seq);
      q.items = t.items.slice(0, 60); q.errs = t.errs; q.indep = yn(p.indep); q.log2 = pick1(p.log2, range(4, 16));
      var ls = {}; q.items.forEach(function (it) { ls[it.layer] = 1; }); q.multi = Object.keys(ls).length > 1;
      q.res = q.items.length ? chain(q.items, { log2: q.log2, indep: q.indep, multi: q.multi }) : null;
      q.pic = q.res ? clip3(0, Math.max(0, q.res.pics.length - 1), Math.round(Number(p.pic)) || 0) : 0;
      return q;
    },
    controls: function (p) {
      return [
        { key: 'seq', label: 'NAL unit 열 — 그림 3과 같은 꼴, 꼬리표 #x = 내용, alf=·lmcs=·scal= = APS id', type: 'text', value: p.seq,
          note: 'SPS0 >1 = SPS id 0이 VPS 1을, PPS2 >0 = PPS 2가 SPS 0을, PH >2 = PH가 PPS 2를 가리킴. sALF = 접미 APS' },
        { key: 'pic', label: '사슬을 칠할 그림', value: p.pic, options: (p.res ? p.res.pics : []).map(function (c, k) {
          var q = p.res.g.pics[c.pic]; return { value: k, label: '그림 ' + k + ' — #' + q.first + ' ' + nutInfo(q.nut).name + ' POC ' + q.poc };
        }) },
        { key: 'indep', label: '모든 층이 독립 층', value: p.indep, options: YN, note: '1이면 SPS의 층 id = 그 층(7.4.3.4)' }
      ];
    },
    render: function (p, kit) {
      if (!p.res) { return note(kit, 'NAL unit을 넣으세요.') + list(kit, '입력', p.errs, 'warn'); }
      var r = p.res, c = r.pics[p.pic], h = '', mk = {};
      if (c) {
        mk[c.src] = 'bs-sel';
        if (c.pps >= 0) { mk[c.pps] = 'bs-r-pps'; } if (c.sps >= 0) { mk[c.sps] = 'bs-r-sps'; } if (c.vps >= 0) { mk[c.vps] = 'bs-r-vps'; }
        c.aps.forEach(function (a) { if (a.at >= 0) { mk[a.at] = 'bs-r-aps'; } });
        r.g.pics[c.pic].vcl.forEach(function (i) { if (i !== c.src) { mk[i] = 'bs-sel2'; } });
      }
      h += unitsHTML(r.g, kit, function (i) { return mk[i] || ''; });
      h += legend([['bs-k-sel', '고른 그림의 PH(또는 sh 슬라이스)'], ['bs-k-pps', '참조하는 PPS'], ['bs-k-sps', 'SPS'], ['bs-k-vps', 'VPS'], ['bs-k-aps', 'APS']]);
      h += F().gridTable(['그림', '기준 NAL', 'PPS', 'SPS', 'VPS', 'APS (슬라이스마다)', '문제'], r.pics.map(function (x, k) {
        var q = r.g.pics[x.pic];
        function at(i, id) { return i === undefined ? '—' : (i >= 0 ? '#' + i + ' (id ' + id + (p.items[i].tag ? ' #' + p.items[i].tag : '') + ')' : '없음'); }
        return { cells: [String(k) + ' (POC ' + q.poc + ')', '#' + x.src + ' ' + p.items[x.src].name, at(x.pps, x.ppsId), at(x.sps, x.spsId), x.vpsId === 0 ? 'VPS 없음 (id 0)' : at(x.vps, x.vpsId),
          x.aps.length ? x.aps.map(function (a) { return '#' + a.slice + '→' + (a.at >= 0 ? '#' + a.at : '없음'); }).join(', ') : '—', x.issues.length ? x.issues.join('; ') : '—'], on: k === p.pic };
      }), kit, 'PPS·SPS·VPS는 PH(또는 PH를 품은 슬라이스) 자리 앞에서, APS는 슬라이스 자리 앞에서 같은 id의 가장 가까운 것을 찾는다.');
      h += list(kit, '내용·id 일관성 제약에 걸린 것', r.bad, 'bad') + list(kit, '참고 (TemporalId 조건)', r.info, '') + list(kit, '묶기 단계 문제', r.g.bad, 'warn') + list(kit, '입력', p.errs, 'warn');
      return h + chips(kit, R.chain);
    },
    presets: [
      { label: 'PPS 내용 바뀜 · 접미 APS', params: {} },
      { label: 'SPS가 PPS보다 늦게 와도 PH 앞이면 됨', params: { seq: 'VPS1, PPS0 >3, SPS3 >1, PH >0 p0, IDR p0', pic: 0 } },
      { label: '한 CVS 안 SPS 내용 바뀜 — 위반', params: { seq: 'SPS0 #a, PPS0 >0, PH >0 p0, IDR p0, SPS0 #b, PH >0 p1, TRAIL p1', pic: 1 } },
      { label: '접미 APS는 제 PU가 못 씀', params: { seq: 'SPS0, PPS0 >0, PH >0 alf=3 p0, IDR p0, sALF3, PH >0 alf=3 p1, TRAIL p1', pic: 0 } },
      { label: 'LMCS id 5 — 범위 밖', params: { seq: 'SPS0, PPS0 >0, LMCS5, PH >0 lmcs=5 p0, IDR p0', pic: 0 } },
      { label: '두 층 — 독립 층 SPS', params: { seq: 'VPS1, SPS0 >1, PPS0 >0, PH >0 p0, IDR p0, PPS1 >0 @1, PH >1 @1 p0, IDR @1 p0', pic: 1 } }
    ]
  };
  withDefaults(chainEngine);

  /* ---------- 그림 5. 층·OLS와 부분 비트스트림 추출 ---------- */

  function parsePairs(text) {
    // "1:0 2:0,1" → { 1: [0], 2: [0, 1] }; "2:0=1" 꼴은 값까지.
    var o = {}, v = {};
    String(text || '').split(/[;\s]+/).forEach(function (w) {
      var m = /^(\d+):([\d,=]+)$/.exec(w.trim());
      if (!m) { return; }
      var i = Number(m[1]);
      m[2].split(',').forEach(function (x) {
        var mm = /^(\d+)(?:=(\d+))?$/.exec(x);
        if (!mm) { return; }
        (o[i] = o[i] || {})[Number(mm[1])] = 1;
        if (mm[2] !== undefined) { (v[i] = v[i] || {})[Number(mm[1])] = Number(mm[2]); }
      });
    });
    return { flags: o, vals: v };
  }

  var olsEngine = {
    side: true,
    defaults: function () {
      return { L: 3, maxSub: 2, allIndep: 0, each: 0, mode: 2, refs: '1:0 2:1', il: '1:0=1 2:1=2', outs: '1:1 2:2 3:1,2', numOlsM2: 2, defTid: 1, ptlTid: '2', target: -1, tid: -1,
        tids: '0,2,1,2,0,2,1,2', irap: '0,4', aud: 1, bp: 1, aps: 0 };
    },
    normalize: function (p) {
      var q = copyP(p);
      q.L = pick1(p.L, [1, 2, 3, 4]); q.maxSub = pick1(p.maxSub, range(0, 6)); q.allIndep = yn(p.allIndep); q.each = yn(p.each); q.mode = pick1(p.mode, [0, 1, 2]);
      q.numOlsM2 = pick1(p.numOlsM2, range(0, 6)); q.defTid = yn(p.defTid); q.aud = pick1(p.aud, [0, 1, 2]); q.bp = yn(p.bp); q.aps = yn(p.aps);
      var R1 = parsePairs(p.refs), R2 = parsePairs(p.il), R3 = parsePairs(p.outs);
      var indep = range(0, q.L - 1).map(function (i) { return i === 0 || !R1.flags[i] ? 1 : 0; });
      var direct = range(0, q.L - 1).map(function (i) { return range(0, q.L - 1).map(function (j) { return R1.flags[i] && R1.flags[i][j] && j < i ? 1 : 0; }); });
      var maxTidRef = range(0, q.L - 1).map(function (i) { return R2.vals[i] ? 1 : 0; });
      var maxTidIl = range(0, q.L - 1).map(function (i) { return range(0, q.L - 1).map(function (j) { return R2.vals[i] && R2.vals[i][j] !== undefined ? clip3(0, 7, R2.vals[i][j]) : undefined; }); });
      var outFlags = {};
      Object.keys(R3.flags).forEach(function (i) { outFlags[i] = range(0, q.L - 1).map(function (j) { return R3.flags[i][j] ? 1 : 0; }); });
      var ptl = String(p.ptlTid).split(/[,\s]+/).filter(function (s) { return s !== ''; }).map(Number);
      q.vin = { L: q.L, maxSub: q.maxSub, allIndep: q.allIndep, indep: indep, direct: direct, maxTidRef: maxTidRef, maxTidIl: maxTidIl, each: q.each, mode: q.mode,
        numOlsM2: q.numOlsM2, outFlags: outFlags, defTid: q.defTid, ptlPerOls: ptl.length > 1, ptlTid: ptl.length ? ptl : [q.maxSub], layerIds: range(0, q.L - 1) };
      q.v = vpsDerive(q.vin);
      q.target = Math.round(Number(p.target)); if (!(q.target >= -1 && q.target < q.v.TotalNumOlss)) { q.target = -1; }
      q.tid = Math.round(Number(p.tid)); if (!(q.tid >= -1 && q.tid <= q.maxSub)) { q.tid = -1; }
      q.tidsArr = String(p.tids).split(/[,\s]+/).filter(function (s) { return s !== ''; }).map(function (s) { return clip3(0, q.maxSub, Math.round(Number(s)) || 0); }).slice(0, 24);
      if (!q.tidsArr.length) { q.tidsArr = [0]; }
      q.irapArr = String(p.irap).split(';').map(function (s) { return s.split(/[,\s]+/).filter(function (x) { return x !== ''; }).map(Number); });
      return q;
    },
    controls: function (p) {
      var v = p.v;
      return [
        { key: 'L', label: '층 수 (`vps_max_layers_minus1` + 1)', value: p.L, options: opts([1, 2, 3, 4]), group: 'VPS' },
        { key: 'maxSub', label: '`vps_max_sublayers_minus1`', value: p.maxSub, options: opts(range(0, 6)) },
        { key: 'allIndep', label: '`vps_all_independent_layers_flag`', value: p.allIndep, options: YN, note: '1이면 아래 참조 층은 무시' },
        { key: 'refs', label: '직접 참조 층 — i:j,… (`vps_direct_ref_layer_flag`)', type: 'text', value: p.refs, note: '적힌 층 i는 `vps_independent_layer_flag`[ i ] = 0' },
        { key: 'il', label: '`vps_max_tid_il_ref_pics_plus1` — i:j=값', type: 'text', value: p.il, note: '적지 않은 짝은 `vps_max_sublayers_minus1` + 1로 추론' },
        { key: 'each', label: '`vps_each_layer_is_an_ols_flag`', value: p.each, options: YN, note: '모든 층이 독립일 때만 읽음' },
        { key: 'mode', label: '`vps_ols_mode_idc`', value: p.mode, options: opts([0, 1, 2]), note: '독립 층만이면 2로 추론' },
        { key: 'numOlsM2', label: '`vps_num_output_layer_sets_minus2`', value: p.numOlsM2, options: opts(range(0, 6)) },
        { key: 'outs', label: '출력 층 — OLS:층,… (`vps_ols_output_layer_flag`, 모드 2)', type: 'text', value: p.outs, note: 'OLS 0은 층 0 하나로 정해짐' },
        { key: 'defTid', label: '`vps_default_ptl_dpb_hrd_max_tid_flag`', value: p.defTid, options: YN },
        { key: 'ptlTid', label: '`vps_ptl_max_tid` — 하나 또는 OLS마다', type: 'text', value: p.ptlTid, note: '값이 여럿이면 PTL 구조가 OLS마다 하나(`vps_ols_ptl_idx`[ i ] = i)' },
        { key: 'target', label: '목표 OLS', value: p.target, group: '추출 (C.6)', options: [{ value: -1, label: '기본 (8.1.1) — OLS ' + v.defaultTarget }].concat(range(0, v.TotalNumOlss - 1).map(function (i) { return { value: i, label: 'OLS ' + i }; })) },
        { key: 'tid', label: 'tIdTarget (Htid)', value: p.tid, options: [{ value: -1, label: '기본 — vps_ptl_max_tid' }].concat(opts(range(0, p.maxSub))) },
        { key: 'tids', label: 'AU마다 TemporalId', type: 'text', value: p.tids, group: '모형 비트스트림' },
        { key: 'irap', label: 'IRAP AU 자리 (층마다 ;로 — 없으면 앞 층과 같음)', type: 'text', value: p.irap },
        { key: 'aud', label: 'AUD', value: p.aud, options: [{ value: 0, label: '없음' }, { value: 1, label: 'IRAP AU에만' }, { value: 2, label: 'AU마다' }] },
        { key: 'bp', label: 'IRAP AU에 BP SEI (층 0)', value: p.bp, options: YN },
        { key: 'aps', label: '그림마다 접두 APS', value: p.aps, options: YN }
      ];
    },
    render: function (p, kit) {
      var v = p.v, h = '', M = v.L - 1;
      h += F().gridTable(['층 i', '`vps_layer_id`', '독립', '직접 참조 (DirectRefLayerIdx)', '모든 참조 (ReferenceLayerIdx)', '참조로 쓰임 · 출력으로 쓰임'], range(0, M).map(function (i) {
        return { cells: [String(i), String(v.layerId[i]), v.indep[i] ? '1' : '0', v.DirectRefLayerIdx[i].join(', ') || '—', v.ReferenceLayerIdx[i].join(', ') || '—', v.LayerUsedAsRefLayerFlag[i] + ' · ' + v.LayerUsedAsOutputLayerFlag[i]] };
      }), kit, '식 28·29 — olsModeIdc = ' + v.olsModeIdc + ' (식 30), TotalNumOlss = ' + v.TotalNumOlss + ' (식 31)');
      h += F().gridTable(['OLS', 'LayerIdInOls (식 33)', '출력 층 (식 32)', 'NumSubLayersInLayerInOLS', '`vps_ptl_max_tid`'], range(0, v.TotalNumOlss - 1).map(function (i) {
        var ns = (v.LayerIdInOls[i] || []).map(function (l) { return l + ':' + numSubAt(v, i, v.GeneralLayerIdx[l]); }).join(', ');
        return { cells: [String(i) + (i === v.defaultTarget ? ' (기본)' : ''), (v.LayerIdInOls[i] || []).join(', '), (v.OutputLayerIdInOls[i] || []).join(', '), ns, String(v.ptlMaxTid[v.olsPtlIdx[i]])], on: i === (p.target < 0 ? v.defaultTarget : p.target) };
      }), kit, 'NumSubLayersInLayerInOLS는 "층 id:값" — C.6 4단계는 그 층에서 TemporalId가 값 이상인 TRAIL·STSA·RADL·RASL·(`ph_recovery_poc_cnt` > 0인) GDR 그림과 APS를 지운다(IRAP은 남음).');
      h += list(kit, 'VPS 제약에 걸린 것', v.bad, 'bad');
      if (v.each && v.TotalNumOlss > 1) {
        h += '<p class="if-note">' + kit.fmt('`vps_each_layer_is_an_ols_flag` = 1: 식 32는 OLS i의 NumSubLayersInLayerInOLS를 [ i ][ 0 ]에 두고, C.6 4단계는 [ i ][ GeneralLayerIdx[ `nuh_layer_id` ] ] = [ i ][ i ]를 읽는다 — i > 0이면 글자 그대로는 값이 유도되지 않는다. 표와 추출은 [ i ][ 0 ]을 그 층의 값으로 읽었다.') +
          kit.badgeHTML('식 32(7.4.3.3)가 쓰는 첨자(OLS 안 층 번호 0)와 C.6이 읽는 첨자(GeneralLayerIdx)가 맞지 않음') + '</p>';
      }
      var target = p.target < 0 ? v.defaultTarget : p.target, tIdT = p.tid < 0 ? v.ptlMaxTid[v.olsPtlIdx[target]] : p.tid;
      var nal = modelStream(v, { tids: p.tidsArr, irap: p.irapArr, aud: p.aud, bp: p.bp, aps: p.aps });
      var x = extract(v, nal, target, tIdT);
      h += '<h4>추출 — 목표 OLS ' + target + ', tIdTarget ' + tIdT + '</h4>';
      var N = p.tidsArr.length, th = '<th scope="col">층 / AU</th>';
      for (var a = 0; a < N; a++) { th += '<th scope="col">' + a + '</th>'; }
      var rows = '';
      function cell(list0) {
        if (!list0.length) { return '<td></td>'; }
        return '<td>' + list0.map(function (y) {
          return '<span class="bs-x ' + kindCls(y.nut) + (y.gone ? ' bs-gone' : '') + '" title="' + esc(y.name + ' TemporalId ' + y.tid + (y.gone ? ' — ' + y.gone + '단계에서 지움' + (y.gone === 4 ? ' (NumSubLayersInLayerInOLS ' + y.n4 + ')' : '') : ' — 남음')) + '">' +
            esc(y.name === 'TRAIL' || y.name === 'IDR' ? (y.name === 'IDR' ? 'I' : 'T') + y.tid : y.name) + (y.gone ? '<sub>' + y.gone + '</sub>' : '') + '</span>';
        }).join('') + '</td>';
      }
      var au0 = {}; nal.forEach(function (y) { (au0[y.au] = au0[y.au] || []).push(y); });
      for (var l = M; l >= 0; l--) {
        var lid = v.layerId[l], out = (v.OutputLayerIdInOls[target] || []).indexOf(lid) >= 0, inn = (v.LayerIdInOls[target] || []).indexOf(lid) >= 0;
        rows += '<tr><th scope="row">층 ' + lid + (out ? ' · 출력' : (inn ? ' · 참조' : ' · 밖')) + '</th>';
        for (a = 0; a < N; a++) { rows += cell((au0[a] || []).filter(function (y) { return y.layer === lid && (y.vcl || y.nut === NUT.PREFIX_APS_NUT); })); }
        rows += '</tr>';
      }
      rows += '<tr><th scope="row">그 밖 NAL</th>';
      for (a = 0; a < N; a++) { rows += cell((au0[a] || []).filter(function (y) { return !y.vcl && y.nut !== NUT.PREFIX_APS_NUT && y.nut !== NUT.PH_NUT && y.nut !== NUT.SPS_NUT && y.nut !== NUT.PPS_NUT; })); }
      rows += '</tr>';
      h += '<div class="xf-tw" tabindex="0" role="region" aria-label="추출 격자"><table class="xf-grid bs-grid"><thead><tr>' + th + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
      h += legend([['bs-k-irap', 'IRAP 그림 (I = IDR_N_LP)'], ['bs-k-vcl', 'TRAIL (T)'], ['bs-k-gone', '지움 — 아래 숫자는 C.6 단계'], ['bs-k-sei', 'SEI(BP)'], ['bs-k-delim', 'AUD·VPS']]);
      h += F().kvTable([
        ['지운 NAL unit (단계별)', '2단계 ' + x.steps[2] + ' · 3단계 ' + x.steps[3] + ' · 4단계 ' + x.steps[4] + ' · 5단계 ' + x.steps[5] + ' · 9단계 ' + x.steps[9] + ' — 남은 것 ' + x.kept + ' / ' + x.total],
        ['적합 조건 (C.6)', (x.conf.layers ? '✓' : '✗') + ' LayerIdInOls의 층마다 VCL이 있다 · ' + (x.conf.tid ? '✓' : '✗') + ' TemporalId = tIdTarget인 VCL이 있다'],
        ['tIdTarget 범위', tIdT <= v.ptlMaxTid[v.olsPtlIdx[target]] ? '0..' + v.ptlMaxTid[v.olsPtlIdx[target]] + ' 안' : '✗ 0..`vps_ptl_max_tid`[ `vps_ols_ptl_idx`[ targetOlsIdx ] ]를 넘음'],
        ['7단계 (`aud_irap_or_gdr_flag`)', x.becameIrap.length ? 'AU ' + x.becameIrap.join(', ') + '이 IRAP AU가 되어 AUD의 값을 1로' : '해당 없음']
      ], kit);
      h += note(kit, '모형 비트스트림의 PH·SPS·PPS는 격자에 그리지 않았다 — PH는 딸린 VCL과 함께 지워지고(4단계), SPS·PPS는 목표 OLS 밖 층이면 3단계에서 지워진다. scalable nesting SEI(8단계)와 OPI(6단계)는 모형에 없다.');
      return h + chips(kit, R.ols);
    },
    presets: [
      { label: '세 층 · 모드 2 · 기본 목표', params: {} },
      { label: '층 1만 출력 — 층 0은 IRAP만 남음', params: { L: 2, refs: '1:0', il: '1:0=0', mode: 0, outs: '', target: 1, irap: '0,4' } },
      { label: '두 독립 층 · 층마다 OLS', params: { L: 2, allIndep: 1, each: 1, refs: '', il: '', target: 1, irap: '0,4;0,2,4,6', aud: 2 } },
      { label: 'tIdTarget 0 — 시간 계층 깎기', params: { tid: 0 } },
      { label: '모드 1 — 모두 출력', params: { mode: 1, outs: '' } },
      { label: '층이 어느 OLS에도 없음 — 위반', params: { L: 3, allIndep: 1, each: 0, refs: '', il: '', numOlsM2: 0, outs: '1:1' } }
    ]
  };
  withDefaults(olsEngine);

  /* ---------- 한눈에 — 복호기가 바이트열에서 그림 단위로 가기까지 ---------- */

  function flowHTML(kit) {
    var f = kit.fmt;
    function step(no, name, cond, io) {
      return '<li class="lf-step"><div class="lf-sh"><span class="ov-no" aria-hidden="true">' + no + '</span><span class="lf-sn">' + f(name) + '</span>' +
        (cond ? '<span class="lf-cond">' + f(cond) + '</span>' : '') + '</div><div class="lf-io">' + f(io) + '</div></li>';
    }
    return '<div class="lf-chain" id="fig-flow"><h3 class="subhead">바이트열에서 그림까지 — 복호기가 비트스트림을 읽는 차례</h3>' +
      '<p class="sub-lead">' + f('부록 B, 7.3.1·7.4.2, 8.1·8.2가 적은 단계를 한 줄로 늘어놓았다. NAL unit 열(부록 B 없이 다른 방법으로 경계를 아는 꼴)이면 1단계가 없다.') + '</p>' +
      '<ol class="lf-steps-flow">' +
      step('1', '바이트열 가르기 (B.3)', '바이트열 꼴일 때', '`leading_zero_8bits`·`zero_byte`·start code 0x000001을 버리고, 다음 0x000000·0x000001 앞까지를 NAL unit 하나(NumBytesInNalUnit)로 떼고, `trailing_zero_8bits`를 버림') +
      step('2', 'RBSP 꺼내기 (7.3.1.1 · 8.2)', 'NAL unit마다', '헤더 2바이트를 읽고, 00 00 03의 03(`emulation_prevention_three_byte`)을 버려 RBSP를 얻고 그 구문을 읽음') +
      step('3', '헤더로 거르기 (7.4.2.2)', 'NAL unit마다', '`nuh_reserved_zero_bit` 1, `nuh_layer_id` > 55, 예약 `nal_unit_type`인 NAL unit은 무시') +
      step('4', '동작점 정하기 (8.1.1)', '비트스트림·CVS의 첫 AU', 'TargetOlsIdx·Htid를 외부 수단, OPI, 기본값 차례로 정함 — 복호하는 BitstreamToDecode에는 목표 OLS 밖 층과 Htid보다 큰 TemporalId가 없다(만드는 방법은 C.6 추출)') +
      step('5', '경계 찾기 (7.4.2.4 · 8.1.1)', 'VCL NAL unit마다', '그림의 첫 VCL(sh 1 또는 PH 뒤), AU의 첫 VCL(층 id·POC 비교)과 AU 시작, NoOutputBeforeRecoveryFlag로 CLVSS 그림·CVSS AU') +
      step('6', '참조 사슬 (7.4.3.3~6)', '그림·슬라이스마다', 'PH의 `ph_pic_parameter_set_id` → PPS → `pps_seq_parameter_set_id` → SPS → `sps_video_parameter_set_id` → VPS(0이면 없음), 슬라이스마다 APS id') +
      step('7', '그림 복호 (8.1.2)', '부호화 그림마다', '8.3(POC·RPL·marking) → 8.4~8.8. PU 안 마지막 VCL 뒤의 NAL unit(접미 SEI·접미 APS 등)은 그림 복호와 루프 필터가 끝난 뒤로 미룸') +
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
        section('fig-nal', '바이트열·NAL unit 풀이기', f('16진 바이트를 넣으면 부록 B.3대로 NAL unit을 떼고, 고른 NAL unit의 헤더 16 bit를 필드로 나누고(7.3.1.2), 에뮬레이션 방지 바이트를 빼서(7.3.1.1) RBSP·SODB 끝을 찾고, 7.4.2.1·7.4.2.2의 조건과 RBSP 앞 구문 요소를 봅니다.')) +
        section('fig-epb', '에뮬레이션 방지 넣기', f('RBSP 바이트와 헤더 값을 넣으면 7.4.2.3의 절차로 0x03을 끼워 NAL unit을 만들고, 부록 B의 `zero_byte` 규칙으로 바이트열 NAL unit을 감싸고, 7.3.1.1로 다시 빼서 처음과 같은지 봅니다.')) +
        section('fig-units', 'NAL 열을 PU·AU·CVS로 묶기', f('복호 순서의 NAL unit을 적으면 7.4.2.4.4로 그림의 첫 VCL을, 7.4.2.4.3으로 AU의 첫 VCL과 AU 시작을, 3절의 associated VCL NAL unit으로 PU를, 8.1.1의 NoOutputBeforeRecoveryFlag로 CLVSS·CVSS를 정해 상자로 묶고 순서 제약을 검사합니다.')) +
        section('fig-chain', '파라미터 집합 참조 사슬', f('같은 꼴로 적은 NAL unit 열에서 그림마다 PH → PPS → SPS → VPS와 슬라이스의 APS를 "그 자리 앞의 같은 id"로 따라가고, 같은 id의 내용이 바뀌면 안 되는 범위(CVS·PU)와 id·층·TemporalId 조건을 검사합니다.')) +
        section('fig-ols', '층·OLS와 부분 비트스트림 추출', f('VPS의 층 의존과 OLS 모드를 고르면 식 28~33으로 OLS마다 층·출력 층·NumSubLayersInLayerInOLS를 구하고, 모형 비트스트림에 C.6 추출을 걸어 층 × AU 격자에서 어느 NAL unit이 몇 단계에서 지워지는지 보입니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return { nal: P(m[0], nalEngine, kit), epb: P(m[1], epbEngine, kit), units: P(m[2], unitsEngine, kit), chain: P(m[3], chainEngine, kit), ols: P(m[4], olsEngine, kit) };
    }
  };
})();
