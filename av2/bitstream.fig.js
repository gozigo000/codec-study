/* AV2 비트스트림 카드 그림 — 길이 구분 바이트열·OBU 풀이기, OBU 싸기(헤더·leb128), OBU 열 묶기(TU·extended layer unit·frame unit),
   헤더 참조 사슬과 활성화, 층 의존 맵과 동작점 추출.
   계산은 규격서(AV2 v1.0.0)의 구문 표와 과정 문장을 그대로 따른다: 부록 B(길이 구분 꼴), 4.11(서술자), 5.2·6.2(OBU 구문·헤더 제약),
   5.5~5.17(OBU별 구문), 7.3(OBU 순서), 7.4.1(임의 접근점), 5.4.1(층 의존 맵), 5.18.2·6.17.2(시퀀스 헤더 불러오기·LCR 활성화), F.3(동작점 추출).
   표 값은 bitstream.tables.js(규격 표에서 스크립트로 옮긴 값)를 쓴다. 계산부(calc)는 DOM을 쓰지 않아 node에서도 돈다. */
(function () {
  'use strict';

  var T = window.AV2_BS_TABLES;
  var C = {};
  Object.keys(T.CONST).forEach(function (k) { C[k] = T.CONST[k][0]; });
  var GX = C.GLOBAL_XLAYER_ID;

  /* ---------- 공통 ---------- */

  function hex2(b) { return (b < 16 ? '0' : '') + b.toString(16).toUpperCase(); }
  function hexs(a) { return a.map(hex2).join(' '); }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  function clip3(a, b, v) { return v < a ? a : (v > b ? b : v); }
  function bin(v, n) { var s = ''; for (var i = n - 1; i >= 0; i--) { s += Math.floor(v / Math.pow(2, i)) % 2; } return s; }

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

  /* ---------- OBU 유형 (Table 6.1) ---------- */

  var OBU = {};
  T.OBU.forEach(function (r) { if (/^OBU_/.test(r[1])) { OBU[r[1]] = Number(r[0]); } });
  function obuRow(v) {
    for (var k = 0; k < T.OBU.length; k++) {
      var r = T.OBU[k], a = r[0].split('-').map(Number), lo = a[0], hi = a.length > 1 ? a[1] : a[0];
      if (v >= lo && v <= hi) { return r; }
    }
    return null;
  }
  function obuName(v) { var r = obuRow(v); return r ? r[1] : '?'; }
  function isReserved(v) { var r = obuRow(v); return !r || !/^OBU_/.test(r[1]); }
  function inFn(fn, v) { return T.FN[fn][0].indexOf(obuName(v)) >= 0; }
  function isTileGroup(v) { return inFn('is_tile_group', v); }
  function isSef(v) { return inFn('is_sef', v); }
  function isTip(v) { return inFn('is_tip_frame', v); }
  function isExtensible(v) { return inFn('is_extensible_obu', v); }
  function isFrameObu(v) { return isTileGroup(v) || isSef(v) || isTip(v) || v === OBU.OBU_BRIDGE_FRAME; }
  function metaName(v) {
    for (var k = 0; k < T.META.length; k++) {
      var c = T.META[k][0];
      if (String(v) === c) { return T.META[k][1]; }
      if (/and greater/.test(c) && v >= parseInt(c, 10)) { return T.META[k][1]; }
    }
    return '?';
  }

  /* ---------- OBU 헤더 (5.2.2) ---------- */

  // 첫 바이트(와 확장이면 둘째 바이트)에서 필드를 꺼낸다. 확장이 없으면 5.2.2의 추론을 쓴다.
  function header(b0, b1) {
    var h = { ext: b0 >> 7, type: (b0 >> 2) & 31, t: b0 & 3 };
    if (h.ext) { h.m = b1 >> 5; h.x = b1 & 31; h.inferred = false; }
    else { h.m = 0; h.x = (h.type === OBU.OBU_MSDO || h.type === OBU.OBU_TEMPORAL_DELIMITER) ? GX : 0; h.inferred = true; }
    return h;
  }
  function packHeader(h) {
    var a = [((h.ext & 1) << 7) | ((h.type & 31) << 2) | (h.t & 3)];
    if (h.ext) { a.push(((h.m & 7) << 5) | (h.x & 31)); }
    return a;
  }

  // 헤더만 보고 정해지는 6.2.2(와 6.6)의 조건. lvl: bad = 적합성 위반, skip = 복호기가 무시, info = 참고.
  function headerChecks(h) {
    var c = [], nm = obuName(h.type);
    if (isReserved(h.type)) { c.push({ lvl: 'skip', msg: '예약 `obu_type` ' + h.type + ' — 복호기는 이 OBU를 무시한다' }); }
    if (h.x === GX && (h.m !== 0 || h.t !== 0)) { c.push({ lvl: 'bad', msg: '`obu_xlayer_id` = GLOBAL_XLAYER_ID(31)이면 `obu_mlayer_id`·`obu_tlayer_id`가 0이어야 한다' }); }
    if ((nm === 'OBU_MSDO' || nm === 'OBU_TEMPORAL_DELIMITER') && h.x !== GX) { c.push({ lvl: 'bad', msg: nm + '는 `obu_xlayer_id`가 31이어야 한다' }); }
    if (h.x === GX && !isReserved(h.type) && T.GLOBAL_OK[0].indexOf(nm) < 0) { c.push({ lvl: 'bad', msg: '`obu_xlayer_id` 31에 올 수 없는 유형 — TD·BRT·메타데이터 둘·LCR·atlas·OPS·MSDO·padding만 된다' }); }
    if (T.ZERO_TM[0].indexOf(nm) >= 0 && (h.t !== 0 || h.m !== 0)) { c.push({ lvl: 'bad', msg: nm + '는 `obu_tlayer_id`·`obu_mlayer_id`가 0이어야 한다' }); }
    if (T.ZERO_T[0].indexOf(nm) >= 0 && h.t !== 0) { c.push({ lvl: 'bad', msg: nm + '는 `obu_tlayer_id`가 0이어야 한다' }); }
    return c;
  }

  /* ---------- 비트 읽기 (4.11) ---------- */

  // bytes[ from .. from + nBytes − 1 ]을 MSB부터 읽는다. 넘어 읽으면 OVER를 던진다.
  var OVER = { over: true };
  function Reader(bytes, from, nBytes) { this.b = bytes; this.o = from; this.n = nBytes * 8; this.p = 0; }
  Reader.prototype.bit = function () {
    if (this.p >= this.n) { throw OVER; }
    var v = (this.b[this.o + (this.p >> 3)] >> (7 - (this.p & 7))) & 1; this.p++; return v;
  };
  Reader.prototype.f = function (n) { var v = 0; for (var i = 0; i < n; i++) { v = v * 2 + this.bit(); } return v; };
  Reader.prototype.uvlc = function () {                    // 4.11.3
    var lz = 0;
    while (!this.bit()) { lz++; if (lz > 64) { throw OVER; } }
    if (lz >= 32) { this.uvlcBad = true; return Math.pow(2, 32) - 1; }
    return this.f(lz) + Math.pow(2, lz) - 1;
  };
  Reader.prototype.rg = function (n) {                     // 4.11.10
    for (var q = 0; q < 32; q++) { if (!this.bit()) { return q * Math.pow(2, n) + this.f(n); } }
    this.rgBad = true; return -1;
  };
  Reader.prototype.leb = function () {                     // 4.11.6 — 바이트 경계에서만 온다
    var r = leb128(this.b, this.o + (this.p >> 3), this.o + (this.n >> 3));
    if (r.trunc) { throw OVER; }
    this.p += r.bytes * 8; this.lebBad = this.lebBad || r.errs.length > 0; return r;
  };
  Reader.prototype.aligned = function () { return (this.p & 7) === 0; };

  // leb128( ) — 4.11.6 그대로: 최대 8바이트, 바이트마다 아래 7 bit를 i × 7만큼 올려 OR, MSB 0이면 끝.
  function leb128(bytes, at, end) {
    var big = BigInt(0), n = 0, errs = [], i;
    for (i = 0; i < 8; i++) {
      if (at + i >= end) { return { trunc: true, bytes: i, errs: ['leb128을 읽다가 바이트가 끝남'] }; }
      var b = bytes[at + i];
      big = big | (BigInt(b & 0x7f) << BigInt(i * 7));
      n += 1;
      if (!(b & 0x80)) { break; }
    }
    if (i === 8) { errs.push('여덟째 `leb128_byte`의 MSB가 1 — i = 7이면 MSB는 0이어야 한다'); }
    if (big > BigInt(4294967295)) { errs.push('값이 (1 << 32) − 1보다 크다 — leb128 값은 그 이하여야 한다'); }
    return { value: Number(big), big: big, bytes: n, errs: errs, at: at, minimal: n === lebMinBytes(Number(big)) };
  }
  function lebMinBytes(v) { var n = 1; while (v >= Math.pow(2, 7 * n)) { n++; } return n; }
  // v를 n바이트 leb128로 — 앞 n − 1바이트에 이음 bit. n이 모자라면 null.
  function lebEncode(v, n) {
    if (v < 0 || n < 1 || n > 8 || v >= Math.pow(2, 7 * n)) { return null; }
    var out = [];
    for (var i = 0; i < n; i++) { var g = Math.floor(v / Math.pow(2, 7 * i)) % 128; out.push(g | (i < n - 1 ? 0x80 : 0)); }
    return out;
  }

  /* ---------- 부록 B — 길이 구분 꼴 ---------- */

  function splitAnnexB(bytes) {
    var units = [], errs = [], pos = 0;
    while (pos < bytes.length) {                            // more_data_in_bitstream( )
      var l = leb128(bytes, pos, bytes.length);
      if (l.trunc) { errs.push('바이트 ' + pos + ': `num_bytes_in_obu`(leb128)를 읽다가 끝남'); break; }
      var start = pos + l.bytes, sz = l.value;
      var u = { at: pos, lebLen: l.bytes, lebErrs: l.errs, minimal: l.minimal, start: start, sz: sz, bytes: bytes.slice(start, start + sz) };
      if (start + sz > bytes.length) { u.trunc = true; errs.push('OBU #' + units.length + ': `num_bytes_in_obu` = ' + sz + '인데 남은 바이트는 ' + (bytes.length - start)); }
      units.push(u);
      pos = start + sz;
    }
    return { units: units, errs: errs };
  }
  function buildAnnexB(obus, lebLens) {
    var out = [];
    obus.forEach(function (o, k) {
      var n = lebLens && lebLens[k] ? lebLens[k] : lebMinBytes(o.length);
      lebEncode(o.length, n).forEach(function (b) { out.push(b); });
      o.forEach(function (b) { out.push(b); });
    });
    return out;
  }

  /* ---------- OBU 페이로드 앞부분 ---------- */

  function rowsPush(rows, name, v, note) { rows.push([name, v, note || '']); return v; }

  function parseOps(R, rows, x, issues) {
    var reset = rowsPush(rows, 'ops_reset_flag', R.f(1));
    var id = rowsPush(rows, 'ops_id', R.f(4));
    var cnt = rowsPush(rows, 'ops_cnt', R.f(3), '0이면 지움(6.10.1) — 1..7이면 동작점 수');
    var ops = { reset: reset, id: id, cnt: cnt, ops: [], x: x };
    var how = reset ? (cnt ? '모든 OPS를 지우고 OPS ' + id + '를 ' + cnt + '개로 정함' : '이 층의 모든 OPS를 지움') : (cnt ? 'OPS ' + id + '만 정하거나 고침' : 'OPS ' + id + '만 지움');
    rows.push(['(6.10.1)', '—', how]);
    if (!cnt) { return ops; }
    rowsPush(rows, 'ops_priority', R.f(4));
    var intent = rowsPush(rows, 'ops_intent', R.f(7), intentName(0));
    rows[rows.length - 1][2] = intentName(intent);
    var ip = rowsPush(rows, 'ops_intent_present_flag', R.f(1));
    var ptl = rowsPush(rows, 'ops_ptl_present_flag', R.f(1));
    var col = rowsPush(rows, 'ops_color_info_present_flag', R.f(1));
    var idc = 0;
    if (x === GX) { idc = rowsPush(rows, 'ops_mlayer_info_idc', R.f(2)); if (idc === 3) { issues.push('`ops_mlayer_info_idc`는 3이면 안 된다'); } }
    else { rowsPush(rows, 'ops_reserved_2bits', R.f(2)); }
    for (var i = 0; i < cnt; i++) {
      var size = R.leb().value;
      rows.push(['ops_data_size[ ' + i + ' ]', size, '동작점 페이로드 바이트 수']);
      var start = R.p, op = { i: i, size: size, maps: [] };
      if (ip) { op.intent = R.f(7); }
      if (ptl) {
        if (x === GX) { R.f(6); R.f(5); R.f(1); R.f(4); }
        else { op.ptl = readPtl(R); }
      }
      if (col) { var cd = R.rg(2); if (cd === 0) { R.f(8); R.f(8); R.f(8); } R.f(1); }
      if (R.f(1)) { R.uvlc(); R.uvlc(); R.f(1); }
      if (R.f(1)) { op.idd = R.f(4) + 1; }
      if (x === GX) {
        op.xmap = R.f(31);
        for (var j = 0; j < 31; j++) {
          if (op.xmap & (1 << j)) {   // eslint-disable-line no-bitwise
            if (ptl) { readPtl(R); }
            if (idc === 1) { op.maps.push({ x: j, m: readMl(R) }); }
            else if (idc === 2) { if (R.f(1)) { op.maps.push({ x: j, m: readMl(R) }); } else { op.maps.push({ x: j, inherit: [R.f(4), R.f(3)] }); } }
          }
        }
      } else {
        op.maps.push({ x: x, m: readMl(R) });
      }
      while (!R.aligned()) { if (R.bit()) { issues.push('동작점 ' + i + ': `byte_alignment( )`의 `zero_bit`가 0이 아니다'); } }
      op.opsBytes = (R.p - start) >> 3;
      if (op.opsBytes !== size) { issues.push('동작점 ' + i + ': 읽은 opsBytes = ' + op.opsBytes + '인데 `ops_data_size` = ' + size + ' — 같아야 한다(6.10.2)'); }
      rows.push(['  동작점 ' + i, '—', opText(op)]);
      ops.ops.push(op);
    }
    return ops;
  }
  function readPtl(R) { return { profile: R.f(5), level: R.f(5), tier: R.f(1), mlayers: R.f(3), rsv: R.f(2) }; }
  function readMl(R) {
    var mm = R.f(8), t = {};
    for (var j = 0; j < 8; j++) { if (mm & (1 << j)) { t[j] = R.f(4); } }  // eslint-disable-line no-bitwise
    return { mmap: mm, tmap: t };
  }
  function opText(op) {
    var s = [];
    if (op.ptl) { s.push('프로필 ' + op.ptl.profile + ' · level 첨자 ' + op.ptl.level + ' · tier ' + op.ptl.tier + ' · embedded 층 ' + op.ptl.mlayers); }
    if (op.xmap !== undefined) { s.push('extended 층 {' + bitsOf(op.xmap, 31).join(', ') + '}'); }
    op.maps.forEach(function (mp) {
      if (mp.inherit) { s.push('x' + mp.x + ': OPS ' + mp.inherit[0] + '의 동작점 ' + mp.inherit[1] + '에서 물려받음'); return; }
      s.push('x' + mp.x + ': ' + bitsOf(mp.m.mmap, 8).map(function (j) { return 'm' + j + '(t ' + bitsOf(mp.m.tmap[j], 4).join('·') + ')'; }).join(' '));
    });
    return s.join(' — ');
  }
  function bitsOf(v, n) { var o = []; for (var j = 0; j < n; j++) { if (Math.floor(v / Math.pow(2, j)) % 2) { o.push(j); } } return o; }
  function intentName(v) { for (var k = 0; k < T.OPS_INTENT.length; k++) { var c = T.OPS_INTENT[k][0]; if (String(v) === c || (/-/.test(c) && v >= parseInt(c, 10))) { return T.OPS_INTENT[k][1]; } } return '?'; }

  // 유형마다 페이로드 앞부분을 구문 표대로 읽는다. complete = 그 유형의 구문을 끝까지 읽었음(그러면 끝 비트 자리를 검사할 수 있다).
  function parsePayload(h, R, payloadSize, info) {
    var rows = [], issues = [], nm = obuName(h.type), complete = false, stop = '', x = h.x;
    if (nm === 'OBU_TEMPORAL_DELIMITER') { complete = true; rows.push(['(5.5)', '—', '페이로드 구문 없음 — SeenFrameHeader = 0, QmProtected[ 0..14 ] = 0, FirstPictureInTU = 1']); }
    else if (nm === 'OBU_MSDO') {
      var ns = rowsPush(rows, 'num_streams_minus_2', R.f(3), '스트림 수 − 2');
      if (ns > 2) { issues.push('`num_streams_minus_2`는 2보다 크면 안 된다(6.6)'); }
      var mp = rowsPush(rows, 'multistream_profile_idc', R.f(5)); rowsPush(rows, 'multistream_level_idx', R.f(5)); rowsPush(rows, 'multistream_tier', R.f(1));
      var even = rowsPush(rows, 'multistream_even_allocation_flag', R.f(1));
      if (!even) { rowsPush(rows, 'multistream_large_picture_idc', R.f(3)); }
      var subs = [];
      for (var i = 0; i < ns + 2; i++) {
        var sx = R.f(5), spf = R.f(5), slv = R.f(5), str = R.f(1);
        subs.push(sx); rows.push(['sub_xlayer_id[ ' + i + ' ] …', sx, 'max profile ' + spf + ' · level ' + slv + ' · tier ' + str]);
        if (mp < spf) { issues.push('`multistream_profile_idc`는 모든 `sub_stream_max_profile`[ i ] 이상이어야 한다(6.6)'); }
      }
      info.subs = subs;
      info.doh = rowsPush(rows, 'multistream_doh_constraint_flag', R.f(1));
      complete = true;
    } else if (nm === 'OBU_SEQUENCE_HEADER') {
      var sid = rowsPush(rows, 'seq_header_id', R.uvlc(), 'uvlc()');
      if (sid >= C.MAX_SEQ_NUM) { issues.push('`seq_header_id`는 MAX_SEQ_NUM(' + C.MAX_SEQ_NUM + ')보다 작아야 한다(6.4.1)'); }
      rowsPush(rows, 'seq_profile_idc', R.f(5));
      var sph = rowsPush(rows, 'single_picture_header_flag', R.f(1));
      var lv = rowsPush(rows, 'seq_level_idx', R.f(5), levelName(0));
      rows[rows.length - 1][2] = 'Level ' + levelName(lv);
      if (lv > 3 && !sph) { rowsPush(rows, 'seq_tier', R.f(1)); } else { rows.push(['seq_tier', 0, '읽지 않음(level 첨자 ≤ 3 또는 단일 그림 헤더) — 0']); }
      rowsPush(rows, 'chroma_format_idc', R.uvlc()); rowsPush(rows, 'bit_depth_idc', R.uvlc());
      if (!sph) {
        rowsPush(rows, 'seq_lcr_id', R.f(3)); rowsPush(rows, 'still_picture', R.f(1));
        rowsPush(rows, 'max_tlayer_id', R.f(2));
        var mm = rowsPush(rows, 'max_mlayer_id', R.f(3));
        if (mm > 0) { var nb = ceilLog2(mm + 1); rowsPush(rows, 'seq_max_mlayer_cnt_minus_1', R.f(nb), 'f(' + nb + ')'); }
        rowsPush(rows, 'monotonic_output_order_flag', R.f(1));
      } else { rows.push(['(단일 그림 헤더)', '—', '`seq_lcr_id` 0 · `still_picture` 1 · 층 id 최대 0 · `monotonic_output_order_flag` 1로 둠']); }
      var wb = rowsPush(rows, 'frame_width_bits_minus_1', R.f(4)), hb = rowsPush(rows, 'frame_height_bits_minus_1', R.f(4));
      rowsPush(rows, 'max_frame_width_minus_1', R.f(wb + 1)); rowsPush(rows, 'max_frame_height_minus_1', R.f(hb + 1));
      stop = '`seq_cropping_window_present_flag` 앞';
      info.seqId = sid;
    } else if (nm === 'OBU_MULTI_FRAME_HEADER') {
      var ms = rowsPush(rows, 'mfh_seq_header_id', R.uvlc());
      var mid = rowsPush(rows, 'mfh_id_minus_1', R.uvlc(), 'mfhId = ' + 0);
      rows[rows.length - 1][2] = 'mfhId = ' + (mid + 1);
      if (ms >= C.MAX_SEQ_NUM) { issues.push('`mfh_seq_header_id`는 MAX_SEQ_NUM보다 작아야 한다(6.7)'); }
      if (mid + 1 >= C.MAX_MFH_NUM) { issues.push('`mfh_id_minus_1` + 1은 MAX_MFH_NUM(' + C.MAX_MFH_NUM + ')보다 작아야 한다(6.7)'); }
      if (rowsPush(rows, 'mfh_frame_size_present_flag', R.f(1))) {
        var a = R.f(4), b = R.f(4);
        rows.push(['mfh_frame_width_minus_1', R.f(a + 1), 'f(' + (a + 1) + ')']); rows.push(['mfh_frame_height_minus_1', R.f(b + 1), 'f(' + (b + 1) + ')']);
      }
      if (rowsPush(rows, 'mfh_deblocking_filter_update', R.f(1))) { rows.push(['mfh_apply_deblocking_filter[ 0..3 ]', [R.f(1), R.f(1), R.f(1), R.f(1)].join(' '), '']); }
      if (rowsPush(rows, 'mfh_seg_info_present_flag', R.f(1))) { stop = '`seg_info( )`'; } else { complete = true; }
    } else if (isTileGroup(h.type)) {
      var first = rowsPush(rows, 'is_first_tile_group', R.f(1));
      var fhp = first ? 1 : rowsPush(rows, 'frame_header_present_flag', R.f(1));
      if (first) { rows.push(['frame_header_present_flag', 1, '첫 타일 그룹이면 1로 둠']); }
      if (fhp && first) {
        var cm = rowsPush(rows, 'cur_mfh_id', R.uvlc(), 'frame_header_info( )의 첫 구문 요소');
        if (cm === 0) { rowsPush(rows, 'seq_header_id_in_frame_header', R.uvlc(), 'load_sequence_header( 이 값 )'); } else { rows.push(['(load_sequence_header)', '—', 'MfhSeqHeaderId[ ' + cm + ' ]']); }
        stop = '프레임 헤더의 나머지(시퀀스 헤더 값이 있어야 길이가 정해짐)';
      } else if (fhp) { stop = '`frame_header_copy( )` — 첫 타일 그룹의 NumFrameHeaderBits를 알아야 함'; }
      else { stop = '타일 시작·끝(NumTiles는 프레임 헤더에서 정해짐)'; }
      info.first = first;
    } else if (isSef(h.type) || isTip(h.type) || nm === 'OBU_BRIDGE_FRAME') {
      if (nm === 'OBU_BRIDGE_FRAME') { rows.push(['cur_mfh_id', 0, 'bridge 프레임은 읽지 않고 0']); rowsPush(rows, 'seq_header_id_in_frame_header', R.uvlc()); }
      else { var cm2 = rowsPush(rows, 'cur_mfh_id', R.uvlc()); if (cm2 === 0) { rowsPush(rows, 'seq_header_id_in_frame_header', R.uvlc()); } }
      stop = '프레임 헤더의 나머지 — 이 OBU는 `frame_header( 1 )`만 담는다';
    } else if (nm === 'OBU_METADATA_SHORT') {
      info.suffix = rowsPush(rows, 'metadata_is_suffix', R.f(1), '');
      var li = rowsPush(rows, 'muh_layer_idc', R.f(3));
      if (li >= 3) { issues.push('짧은 메타데이터 OBU의 `muh_layer_idc`는 3보다 작아야 한다(6.16.2)'); }
      var cf = rowsPush(rows, 'muh_cancel_flag', R.f(1)); rowsPush(rows, 'muh_persistence_idc', R.f(3));
      var mt = R.leb(); rows.push(['metadata_type', mt.value, metaName(mt.value) + ' · leb128 ' + mt.bytes + '바이트']);
      if (!cf) {
        var mps = payloadSize - 2 - mt.bytes;
        rows.push(['metadataPayloadSize', mps, 'obuPayloadSize − 2 − Leb128Bytes = ' + payloadSize + ' − 2 − ' + mt.bytes]);
        if (mps < 0) { issues.push('metadataPayloadSize가 음수 — 페이로드가 너무 짧다'); }
        else { R.p += mps * 8; if (R.p > R.n) { throw OVER; } rows.push(['metadata_unit( )', mps + '바이트', '유형별 구문 + `metadata_unit_remaining_bit`로 정확히 이만큼 읽음']); }
      }
      complete = true;
    } else if (nm === 'OBU_METADATA_GROUP') {
      info.suffix = rowsPush(rows, 'metadata_is_suffix', R.f(1));
      rowsPush(rows, 'metadata_necessity_idc', R.f(2)); rowsPush(rows, 'metadata_application_id', R.f(5));
      var cnt = R.leb().value; rows.push(['metadata_unit_cnt_minus_1', cnt, '단위 ' + (cnt + 1) + '개']);
      if (cnt >= 16383) { issues.push('`metadata_unit_cnt_minus_1`은 16383보다 작아야 한다(6.16.3)'); }
      for (var u = 0; u <= Math.min(cnt, 63); u++) {
        var ty = R.leb().value, hs = R.f(7), cc = R.f(1), rem = hs, ps = 0, lid = -1;
        if (!cc) {
          var pl = R.leb(); ps = pl.value; rem -= pl.bytes;
          lid = R.f(3); R.f(3); R.f(8); R.f(2); rem -= 2;
          if (lid === 3) {
            if (x === GX) { var xm = R.f(32); rem -= 4; for (var n = 0; n < 31; n++) { if (Math.floor(xm / Math.pow(2, n)) % 2) { R.f(8); rem -= 1; } } }
            else { R.f(8); rem -= 1; }
          }
        }
        if (rem < 0) { issues.push('단위 ' + u + ': `muh_header_size`(' + hs + ')가 읽은 머리 바이트보다 작다 — 구문대로면 확장 바이트 0개로 읽힌다'); }
        for (var j = 0; j < rem; j++) { R.f(8); }
        if (!cc) { R.p += ps * 8; if (R.p > R.n) { throw OVER; } }
        rows.push(['  단위 ' + u, ty, metaName(ty) + (cc ? ' · 취소' : ' · 머리 ' + hs + ' · 페이로드 ' + ps + '바이트 · `muh_layer_idc` ' + lid)]);
      }
      if (cnt > 63) { stop = '단위 64개 이후(그림은 64개까지만 읽음)'; } else { complete = true; }
    } else if (nm === 'OBU_BUFFER_REMOVAL_TIMING') {
      if (rowsPush(rows, 'br_ops_dependent_flag', R.f(1))) {
        rowsPush(rows, 'br_ops_id', R.f(4)); var bc = rowsPush(rows, 'br_ops_cnt[ br_ops_id ]', R.f(3));
        for (var q = 0; q < bc; q++) { if (R.f(1)) { rows.push(['br_time_op[ ' + q + ' ]', R.rg(4), 'rg(4) — DecCT 틱']); } else { rows.push(['br_decoder_model_present_op_flag[ ' + q + ' ]', 0, '']); } }
      } else { rowsPush(rows, 'br_time', R.rg(4), 'rg(4) — DecCT 틱'); }
      if (R.rgBad) { issues.push('rg( ) 값이 음수(−1) — 이 서술자는 음수를 돌려주면 안 된다(4.11.10)'); }
      complete = true;
    } else if (nm === 'OBU_QUANTIZATION_MATRIX') {
      var bm = rowsPush(rows, 'qm_bit_map', R.f(15), ''); rows[rows.length - 1][2] = bm ? '수준 {' + bitsOf(bm, 15).join(', ') + '}' : '0 — 모든 수준을 기본 행렬로 되돌림';
      rowsPush(rows, 'qm_chroma_info_present_flag', R.f(1));
      complete = true;
      for (var lvq = 0; lvq < 15; lvq++) {
        if (bm & (1 << lvq)) {   // eslint-disable-line no-bitwise
          var d = R.f(1); rows.push(['qm_is_default_flag (수준 ' + lvq + ')', d, d ? '기본 행렬' : '`user_defined_qm( )` 뒤따름']);
          if (!d) { complete = false; stop = '`user_defined_qm( )`'; break; }
        }
      }
    } else if (nm === 'OBU_FILM_GRAIN') {
      var fu = rowsPush(rows, 'fgm_update_flags', R.f(8)); rows[rows.length - 1][2] = '모델 슬롯 {' + bitsOf(fu, 8).join(', ') + '}';
      if (fu === 0) { issues.push('`fgm_update_flags`는 0이면 안 된다(6.13)'); }
      var fc = rowsPush(rows, 'fgm_chroma_idc', R.uvlc()); if (fc > 3) { issues.push('`fgm_chroma_idc`는 3 이하여야 한다(6.13)'); }
      stop = '`film_grain_model( )`';
    } else if (nm === 'OBU_CONTENT_INTERPRETATION') {
      var sc = rowsPush(rows, 'ci_scan_type_idc', R.f(2)), cdp = rowsPush(rows, 'ci_color_description_present_flag', R.f(1));
      var csp = rowsPush(rows, 'ci_chroma_sample_position_present_flag', R.f(1)), arp = rowsPush(rows, 'ci_aspect_ratio_info_present_flag', R.f(1));
      var tip = rowsPush(rows, 'ci_timing_info_present_flag', R.f(1)); rowsPush(rows, 'ci_reserved_2bit', R.f(2));
      if (cdp) { var cdi = rowsPush(rows, 'ci_color_description_idc', R.rg(2), 'rg(2)'); if (cdi === 0) { rowsPush(rows, 'ci_color_primaries', R.f(8)); rowsPush(rows, 'ci_transfer_characteristics', R.f(8)); rowsPush(rows, 'ci_matrix_coefficients', R.f(8)); } rowsPush(rows, 'ci_full_range_flag', R.f(1)); }
      if (csp) { var top = rowsPush(rows, 'ci_chroma_sample_position_top', R.uvlc()); if (top > 5) { issues.push('`ci_chroma_sample_position_top`는 5 이하여야 한다(6.14)'); } if (sc !== 1) { var bot = rowsPush(rows, 'ci_chroma_sample_position_bottom', R.uvlc()); if (bot > 5) { issues.push('`ci_chroma_sample_position_bottom`는 5 이하여야 한다(6.14)'); } } }
      if (arp) { var ar = rowsPush(rows, 'ci_aspect_ratio_idc', R.f(8)); if (ar === 255) { rowsPush(rows, 'ci_sar_width', R.uvlc()); rowsPush(rows, 'ci_sar_height', R.uvlc()); } else if (ar > 16) { issues.push('`ci_aspect_ratio_idc`는 255가 아니면 16 이하여야 한다(6.14)'); } }
      if (tip) { rowsPush(rows, 'num_units_in_display_tick', R.f(32)); rowsPush(rows, 'time_scale', R.f(32)); if (rowsPush(rows, 'equal_picture_interval', R.f(1))) { rowsPush(rows, 'num_ticks_per_picture_minus_1', R.uvlc()); } }
      complete = true;
    } else if (nm === 'OBU_OPERATING_POINT_SET') {
      info.ops = parseOps(R, rows, x, issues);
      complete = true;
    } else if (nm === 'OBU_LAYER_CONFIGURATION_RECORD') {
      if (x === GX) {
        var gid = rowsPush(rows, 'lcr_global_config_record_id', R.f(3)); if (gid < 1) { issues.push('`lcr_global_config_record_id`는 1..7이어야 한다(6.8.2)'); }
        var xm2 = rowsPush(rows, 'lcr_xlayer_map', R.f(31)); rows[rows.length - 1][2] = 'extended 층 {' + bitsOf(xm2, 31).join(', ') + '}';
        if (xm2 === 0) { issues.push('`lcr_xlayer_map`은 1..2^31 − 1이어야 한다(6.8.2)'); }
      } else {
        rowsPush(rows, 'lcr_global_id[ x ]', R.f(3), '0이면 연결된 전역 LCR 없음');
        var lid2 = rowsPush(rows, 'lcr_local_id[ x ]', R.f(3)); if (lid2 === 0) { issues.push('`lcr_local_id`는 0이면 안 된다(6.8.3)'); }
      }
      stop = 'LCR의 나머지';
    } else if (nm === 'OBU_ATLAS_SEGMENT') {
      rowsPush(rows, 'atlas_segment_id[ x ]', R.f(3)); rowsPush(rows, 'ats_atlas_segment_mode_idc', R.uvlc()); stop = 'atlas 정보';
    } else if (nm === 'OBU_PADDING') {
      rows.push(['(5.16)', '—', '`obu_padding_length`는 보내지 않는다 — OBU 크기에서 끝 바이트를 뺀 값']);
      stop = 'padding';
    } else {
      rows.push(['(5.3)', '—', '구문 없음 — `reserved_obu( )`']);
      stop = 'reserved';
    }
    if (R.uvlcBad) { issues.push('uvlc의 leadingZeros가 32 이상 — 32보다 작아야 한다(4.11.3)'); }
    if (R.lebBad) { issues.push('페이로드 안 leb128이 4.11.6 조건을 어김'); }
    return { rows: rows, issues: issues, complete: complete, stop: stop };
  }
  function ceilLog2(x) { var i = 0, p = 1; while (p < x) { p *= 2; i++; } return i; }
  function levelName(v) { for (var k = 0; k < T.LEVEL_IDX.length; k++) { var c = T.LEVEL_IDX[k][0]; if (String(v) === c || (/-/.test(c) && v >= parseInt(c, 10) && v <= parseInt(c.split('-')[1], 10))) { return T.LEVEL_IDX[k][1]; } } return '?'; }

  // 바이트 열 안 마지막 1 bit의 자리(MSB 0부터 센 bit 번호) — 없으면 −1.
  function lastOneBit(bytes, from, n) {
    for (var i = n - 1; i >= 0; i--) {
      var b = bytes[from + i];
      if (b) { for (var k = 0; k < 8; k++) { if ((b >> k) & 1) { return i * 8 + (7 - k); } } }
    }
    return -1;
  }

  // OBU 하나(sz 바이트)를 open_bitstream_unit( sz )대로 읽는다.
  function parseObu(bytes) {
    var sz = bytes.length, r = { sz: sz, errs: [], notes: [], info: {} };
    if (sz < 1) { r.errs.push('sz = 0 — `obu_header( )`의 첫 바이트도 없다'); return r; }
    var h = header(bytes[0], bytes[1]);
    if (h.ext && sz < 2) { r.errs.push('`obu_header_extension_flag` = 1인데 둘째 헤더 바이트가 없다'); return r; }
    r.h = h; r.name = obuName(h.type); r.hdrLen = 1 + h.ext;
    r.checks = headerChecks(h);
    var ps = sz - 1 - h.ext;                                  // obuPayloadSize
    r.payloadSize = ps;
    var R = new Reader(bytes, r.hdrLen, ps), p;
    try { p = parsePayload(h, R, ps, r.info); }
    catch (e) {
      if (e !== OVER) { throw e; }
      p = { rows: [], issues: ['페이로드(' + ps + '바이트)를 넘어 읽음 — 구문이 요구하는 길이보다 짧다'], complete: false, stop: '', over: true };
    }
    r.rows = p.rows; r.issues = p.issues; r.complete = p.complete; r.stop = p.stop; r.over = !!p.over;
    r.usedArith = isTileGroup(h.type);
    r.tail = trailing(bytes, r, R);
    return r;
  }

  // 페이로드 끝: 확장 플래그와 trailing_bits( ) (5.2.1 · 5.2.3 · 6.2.1).
  function trailing(bytes, r, R) {
    var ps = r.payloadSize, o = r.hdrLen, t = { errs: [], notes: [] };
    if (ps === 0) { t.kind = 'none'; t.notes.push('obuPayloadSize = 0 — 헤더만 있는 OBU라 trailing bits가 없다(6.2.1)'); return t; }
    if (r.usedArith) { t.kind = 'arith'; t.notes.push('타일 그룹은 usedArith = 1이라 5.2.1이 trailing_bits를 읽지 않는다 — 보통은 exit_symbol이 끝 비트를 건너뛰고(6.2.3 Note), `bru_inactive` 프레임이면 `tile_group_obu( )`가 헤더 뒤에서 직접 읽는다(5.19). 그림은 검사하지 않는다'); return t; }
    if (r.over) { t.kind = 'over'; return t; }
    var nm = r.name;
    if (nm === 'OBU_PADDING' || isReserved(r.h.type)) {
      var lastNz = -1;
      for (var i = ps - 1; i >= 0; i--) { if (bytes[o + i]) { lastNz = i; break; } }
      t.kind = 'scan'; t.lastNz = lastNz;
      if (lastNz < 0) { t.errs.push('페이로드가 모두 0 — 페이로드가 있으면 (끝 비트를 포함해) 0이 아닌 바이트가 하나는 있어야 한다(5.3·5.16 Note)'); return t; }
      if (nm === 'OBU_PADDING') {
        t.padLen = lastNz; t.oneAt = lastNz * 8;
        if (bytes[o + lastNz] !== 0x80) { t.errs.push('마지막 0 아닌 바이트가 0x' + hex2(bytes[o + lastNz]) + ' — padding은 바이트 단위라 끝 비트는 0x80으로 시작해야 한다'); }
        t.notes.push('`obu_padding_length` = ' + lastNz + ' — 마지막 0 아닌 바이트 앞까지(5.16 Note). 복호기는 OBU 전체를 무시해도 된다');
      } else {
        t.notes.push('예약 OBU — 마지막 0 아닌 바이트(#' + lastNz + ')를 유효 내용의 끝으로 본다. 복호기는 OBU 전체를 무시한다(5.3 Note)');
      }
      t.zeroBytes = ps - 1 - lastNz;
      return t;
    }
    var pos;
    if (r.complete) {
      pos = R.p;
      var rem = ps * 8 - pos;
      t.parsedBits = pos;
      if (isExtensible(r.h.type)) {
        if (rem < 1) { t.errs.push('`obu_extension_flag`를 읽을 bit가 남지 않았다'); t.kind = 'exact'; return t; }
        t.extFlag = (bytes[o + (pos >> 3)] >> (7 - (pos & 7))) & 1;
        if (t.extFlag) { t.kind = 'extdata'; t.extBits = rem - 1; t.errs.push('`obu_extension_flag` = 1 — 이 판의 비트스트림에서는 0이어야 한다(6.2.1). 뒤 ' + (rem - 1) + ' bit는 `obu_extension_data`로 읽고 무시한다'); return t; }
        pos += 1; rem -= 1;
      }
      t.kind = 'exact';
      if (rem < 1) { t.errs.push('trailing_bits( ' + rem + ' ) — `trailing_one_bit`를 읽을 때 nbBits는 0보다 커야 한다(6.2.3)'); return t; }
      t.oneAt = pos; t.bits = rem;
      if (((bytes[o + (pos >> 3)] >> (7 - (pos & 7))) & 1) !== 1) { t.errs.push('`trailing_one_bit` 자리(bit ' + pos + ')가 0 — 1이어야 한다(6.2.3)'); }
      for (var b = pos + 1; b < ps * 8; b++) { if ((bytes[o + (b >> 3)] >> (7 - (b & 7))) & 1) { t.errs.push('`trailing_zero_bit` 자리(bit ' + b + ')에 1이 있다 — 0이어야 한다(6.2.3)'); break; } }
    } else {
      t.kind = 'scan';
      var one = lastOneBit(bytes, o, ps);
      if (one < 0) { t.errs.push('페이로드에 1인 bit가 없다 — `trailing_one_bit`를 찾을 수 없다'); return t; }
      t.oneAt = one; t.bits = ps * 8 - one;
      t.notes.push('구문을 끝까지 읽지 않았다(' + r.stop + ') — 6.2.1대로 "마지막 1 bit + 뒤 0"을 trailing bits로 찾았다' + (isExtensible(r.h.type) ? '. 그 바로 앞 bit가 `obu_extension_flag`다' : ''));
    }
    t.zeroBytes = Math.floor((ps * 8 - t.oneAt - 1) / 8);
    if (t.zeroBytes > 0) { t.notes.push('끝 비트 뒤 0 바이트 ' + t.zeroBytes + '개 — trailing bits로 덧붙인 채움(6.2.1·6.2.3)이고 sz에 든다'); }
    return t;
  }

  /* ---------- OBU 싸기 — 그림 2 ---------- */

  function packObu(o) {
    var h = { ext: o.ext, type: o.type, t: o.t, m: o.m, x: o.x };
    var hb = packHeader(h), pay = o.payload.slice();
    if (o.trail && pay.length) { pay.push(isExtensible(o.type) ? 0x40 : 0x80); }
    var obu = hb.concat(pay);
    var n = o.lebLen > 0 ? o.lebLen : lebMinBytes(obu.length);
    var leb = lebEncode(obu.length, n);
    return { h: h, header: hb, payload: pay, obu: obu, lebLen: n, leb: leb, stream: leb ? leb.concat(obu) : null, back: header(hb[0], hb[1]) };
  }

  /* ---------- OBU 열 — 꼬리표 글 ---------- */

  // 유형 줄임말 → obu_type. 끝의 +는 같은 프레임의 다음 타일 그룹(is_first_tile_group = 0).
  var TOK = { TD: 'OBU_TEMPORAL_DELIMITER', MSDO: 'OBU_MSDO', SH: 'OBU_SEQUENCE_HEADER', MFH: 'OBU_MULTI_FRAME_HEADER', LCR: 'OBU_LAYER_CONFIGURATION_RECORD',
    OPS: 'OBU_OPERATING_POINT_SET', AS: 'OBU_ATLAS_SEGMENT', CI: 'OBU_CONTENT_INTERPRETATION', BRT: 'OBU_BUFFER_REMOVAL_TIMING', QM: 'OBU_QUANTIZATION_MATRIX',
    FG: 'OBU_FILM_GRAIN', PAD: 'OBU_PADDING', MD: 'OBU_METADATA_SHORT', MDG: 'OBU_METADATA_GROUP', CLK: 'OBU_CLOSED_LOOP_KEY', OLK: 'OBU_OPEN_LOOP_KEY',
    LTG: 'OBU_LEADING_TILE_GROUP', TG: 'OBU_REGULAR_TILE_GROUP', SW: 'OBU_SWITCH', RAS: 'OBU_RAS_FRAME', LSEF: 'OBU_LEADING_SEF', SEF: 'OBU_REGULAR_SEF',
    LTIP: 'OBU_LEADING_TIP', TIP: 'OBU_REGULAR_TIP', BR: 'OBU_BRIDGE_FRAME' };
  var ABBR = {}; Object.keys(TOK).forEach(function (k) { ABBR[TOK[k]] = k; });

  // "TG+ @1 m1 t2 oh=4 n #a >0 ^1 sfx doh lcr=1 g=1 l=2 xmap=0,1 tl=2 ml=1" 꼴. id는 유형 바로 뒤 숫자(SH0, MFH1).
  function parseTokens(text) {
    var items = [], errs = [];
    String(text || '').split(',').forEach(function (raw) {
      var w = raw.trim().split(/\s+/).filter(function (s) { return s; });
      if (!w.length) { return; }
      var m = /^([A-Za-z]+?)(\d*)(\+?)$/.exec(w[0]);
      var key = m ? m[1].toUpperCase() : '';
      if (!m || !TOK[key]) { errs.push('알 수 없는 꼬리표 "' + raw.trim() + '"'); return; }
      var type = OBU[TOK[key]];
      var it = { k: items.length, key: key, type: type, name: TOK[key], id: m[2] === '' ? null : Number(m[2]), cont: m[3] === '+', x: null, m: 0, t: 0,
        oh: null, out: null, tag: '', ref: null, mfh: null, sfx: false, doh: false, attrs: {} };
      for (var i = 1; i < w.length; i++) {
        var a = w[i], mm;
        if ((mm = /^@(\d+)$/.exec(a))) { it.x = Number(mm[1]); }
        else if ((mm = /^m(\d+)$/.exec(a))) { it.m = Number(mm[1]); }
        else if ((mm = /^t(\d+)$/.exec(a))) { it.t = Number(mm[1]); }
        else if ((mm = /^oh=(\d+)$/.exec(a))) { it.oh = Number(mm[1]); }
        else if (a === 'n') { it.out = 0; }
        else if (a === 'o') { it.out = 1; }
        else if (a === 'sfx') { it.sfx = true; }
        else if (a === 'doh') { it.doh = true; }
        else if ((mm = /^#(\w+)$/.exec(a))) { it.tag = mm[1]; }
        else if ((mm = /^>(\d+)$/.exec(a))) { it.ref = Number(mm[1]); }
        else if ((mm = /^\^(\d+)$/.exec(a))) { it.mfh = Number(mm[1]); }
        else if ((mm = /^(\w+)=([\d,]+)$/.exec(a))) { it.attrs[mm[1]] = mm[2]; }
        else { errs.push('#' + it.k + ' "' + a + '"는 무시함'); }
      }
      if (it.x === null) { it.x = (it.name === 'OBU_MSDO' || it.name === 'OBU_TEMPORAL_DELIMITER') ? GX : 0; }
      it.x = clip3(0, 31, it.x); it.m = clip3(0, 7, it.m); it.t = clip3(0, 3, it.t);
      it.frame = isFrameObu(type);
      it.leading = it.name === 'OBU_LEADING_TILE_GROUP' || it.name === 'OBU_LEADING_SEF' || it.name === 'OBU_LEADING_TIP';
      if (it.frame) {
        if (isSef(type)) { it.out = 1; }                                  // SEF: immediate_output_frame = 1 (5.18.2)
        else if (type === OBU.OBU_BRIDGE_FRAME) { it.out = 0; }           // bridge: 둘 다 0
        else if (it.out === null) { it.out = 1; }
        it.first = !it.cont || !isTileGroup(type);
      }
      items.push(it);
    });
    return { items: items, errs: errs };
  }

  function label(it) { return ABBR[it.name] + (it.id !== null ? it.id : '') + (it.cont ? '+' : ''); }

  /* ---------- 그림 3. TU · extended layer unit · frame unit (7.3) ---------- */

  var PREFIX = ['OBU_CONTENT_INTERPRETATION', 'OBU_MULTI_FRAME_HEADER', 'OBU_BUFFER_REMOVAL_TIMING', 'OBU_QUANTIZATION_MATRIX', 'OBU_FILM_GRAIN'];
  var XHEAD = ['OBU_LAYER_CONFIGURATION_RECORD', 'OBU_OPERATING_POINT_SET', 'OBU_ATLAS_SEGMENT', 'OBU_SEQUENCE_HEADER'];
  function isMeta(it) { return it.name === 'OBU_METADATA_SHORT' || it.name === 'OBU_METADATA_GROUP'; }
  function isPrefixKind(it) { return PREFIX.indexOf(it.name) >= 0 || (isMeta(it) && !it.sfx); }

  function groupUnits(items) {
    var bad = [], info = [], r = { tus: [], bad: bad, info: info };
    function B(i, s) { bad.push((i === null ? '' : '#' + i + ' ') + s); if (i !== null) { items[i].bad = true; } }
    items.forEach(function (it) {
      headerChecks({ type: it.type, t: it.t, m: it.m, x: it.x }).forEach(function (c) { if (c.lvl === 'bad') { B(it.k, c.msg); } });
      if (it.frame && it.oh === null && it.out) { it.ohMissing = true; }
    });
    // 1) TU 가르기 — TD마다 새 TU (3절 Temporal unit · 7.3.7)
    var cur = null;
    items.forEach(function (it) {
      if (it.name === 'OBU_TEMPORAL_DELIMITER') { cur = { idx: r.tus.length, td: it.k, items: [it.k], glob: [], xlus: [], stray: [] }; r.tus.push(cur); return; }
      if (!cur) { B(it.k, 'TU 밖 — 모든 TU는 TD로 시작한다(7.3.7)'); it.tu = -1; return; }
      cur.items.push(it.k);
    });
    var allX = {}, msdoSeen = false, lastDoh = 0, msdm = 0, cvsStarted = {};
    items.forEach(function (it) { if (it.x !== GX) { allX[it.x] = 1; } if (it.name === 'OBU_MSDO') { msdoSeen = true; } });
    r.xlayers = Object.keys(allX).map(Number).sort(function (a, b) { return a - b; });
    r.multistream = r.xlayers.length >= 2;
    r.tus.forEach(function (tu) {
      tu.items.forEach(function (i) { items[i].tu = tu.idx; });
      // 2) 전역 부분과 extended layer unit (7.3.7)
      var order = ['OBU_MSDO', 'OBU_LAYER_CONFIGURATION_RECORD', 'OBU_OPERATING_POINT_SET', 'OBU_ATLAS_SEGMENT', 'META'];
      var gStage = 0, inX = false, curX = null, msdoN = 0;
      tu.items.slice(1).forEach(function (i) {
        var it = items[i];
        if (it.x === GX) {
          if (it.name === 'OBU_PADDING') { tu.glob.push(i); return; }
          if (inX) { B(i, '전역 OBU(@31)가 extended layer unit 뒤에 있다 — TU의 전역 부분은 extended layer unit들 앞이다(7.3.7)'); tu.glob.push(i); return; }
          var key = isMeta(it) ? 'META' : it.name, st = order.indexOf(key);
          if (it.name === 'OBU_TEMPORAL_DELIMITER') { return; }
          if (st < 0) { B(i, label(it) + '@31은 7.3.7의 TU 순서 목록에 자리가 없다(전역 MSDO·LCR·OPS·atlas·앞 메타데이터·padding만)'); }
          else if (isMeta(it) && it.sfx) { B(i, '전역 suffix 메타데이터는 7.3.7의 TU 순서 목록에 자리가 없다(전역 메타데이터는 `metadata_is_suffix` 0)'); }
          else if (st < gStage) { B(i, label(it) + '@31의 자리 — TU 안 전역 OBU 차례는 TD → MSDO → LCR → OPS → atlas → 메타데이터다(7.3.7)'); }
          else { gStage = st; }
          if (it.name === 'OBU_MSDO') { msdoN++; tu.msdo = it; }
          tu.glob.push(i);
          return;
        }
        inX = true;
        if (curX === null || curX.x !== it.x) {
          var prevX = tu.xlus.length ? tu.xlus[tu.xlus.length - 1].x : -1;
          if (it.x <= prevX) { B(i, 'extended layer unit 차례 — TU 안에서 `obu_xlayer_id` 오름차순으로, 한 층은 한 덩어리로 와야 한다(7.3.7)'); }
          curX = { x: it.x, items: [], head: [], fus: [] }; tu.xlus.push(curX);
        }
        curX.items.push(i);
      });
      if (msdoN > 1) { B(tu.td, 'TU에 MSDO가 둘 이상 — 0개 또는 1개다(7.3.7)'); }
      if (!tu.xlus.length) { B(tu.td, 'TU ' + tu.idx + '에 extended layer unit이 없다 — TU는 출력 frame unit을 하나 이상 담는다(7.3.1)'); }
      if (tu.msdo) { lastDoh = tu.msdo.doh ? 1 : 0; }
      // 3) extended layer unit 안 — 머리와 frame unit (7.3.6 · 7.3.3 · 7.3.4)
      tu.xlus.forEach(function (xl) { buildFus(xl, items, B); checkXlu(xl, items, B, info, tu); });
      // 4) 임의 접근점 (7.4.1) · CVS 시작 (7.3.6)
      tu.rap = tu.items.some(function (i) { var n = items[i].name; return n === 'OBU_CLOSED_LOOP_KEY' || n === 'OBU_OPEN_LOOP_KEY' || n === 'OBU_RAS_FRAME'; });
      if (tu.rap) { msdm = tu.msdo ? 1 : 0; }
      tu.msdm = msdm;
      if (tu.rap && msdoSeen && !tu.msdo) { B(tu.td, 'TU ' + tu.idx + '는 임의 접근점인데 MSDO가 없다 — MSDO가 있는 비트스트림이면 임의 접근점 TU마다 있다(7.3.1)'); }
      tu.xlus.forEach(function (xl) {
        var f0 = xl.fus[0], n0 = f0 && f0.frame.length ? items[f0.frame[0]].name : '';
        xl.ra = n0 === 'OBU_CLOSED_LOOP_KEY' ? 'closed' : n0 === 'OBU_OPEN_LOOP_KEY' ? 'open' : xl.items.some(function (i) { return items[i].name === 'OBU_RAS_FRAME'; }) ? 'ras' : '';
        xl.cvs = xl.items.some(function (i) { return items[i].name === 'OBU_CLOSED_LOOP_KEY'; });
        if (xl.cvs) { cvsStarted[xl.x] = 1; }
        else if (!cvsStarted[xl.x]) { B(xl.items[0], 'extended 층 ' + xl.x + '의 CVS가 아직 시작되지 않았다 — CVS는 그 층의 extended layer unit에 CLK가 있는 TU에서 시작한다(7.3.6)'); cvsStarted[xl.x] = 2; }
      });
      // 5) doh 제약 (7.3.7)
      if (lastDoh) {
        var ohs = [];
        tu.xlus.forEach(function (xl) { xl.fus.forEach(function (f) { if (f.out && f.oh !== null) { ohs.push(f.oh); } }); });
        if (ohs.some(function (v) { return v !== ohs[0]; })) { B(tu.td, 'TU ' + tu.idx + ': `multistream_doh_constraint_flag` = 1인데 extended layer unit들의 출력 frame unit OrderHint가 다르다(7.3.7)'); }
      }
    });
    if (r.multistream && !msdoSeen && !items.some(function (it) { return it.name === 'OBU_LAYER_CONFIGURATION_RECORD' && it.x === GX; })) {
      bad.push('extended 층이 ' + r.xlayers.length + '개(multistream)인데 MSDO도 전역 LCR도 없다 — coded multistream video sequence에는 둘 중 하나가 있어야 한다(7.3.1)');
    }
    return r;
  }

  function buildFus(xl, items, B) {
    var fu = null, began = false;
    function close() { if (fu) { xl.fus.push(fu); } fu = null; }
    function open(i) { fu = { pre: [], frame: [], suf: [], pad: [], first: i }; }
    xl.items.forEach(function (i) {
      var it = items[i];
      if (it.name === 'OBU_PADDING') { if (fu) { fu.pad.push(i); } else { xl.head.push(i); } return; }
      if (XHEAD.indexOf(it.name) >= 0) {
        if (began) { B(i, label(it) + '은 extended layer unit의 머리(LCR → OPS → atlas → 시퀀스 헤더)라 frame unit들보다 앞이다(7.3.6)'); }
        else if (xl.head.length && XHEAD.indexOf(items[xl.head[xl.head.length - 1]].name) > XHEAD.indexOf(it.name)) { B(i, '머리 차례 — LCR → OPS → atlas → 시퀀스 헤더다(7.3.6)'); }
        if (!began) { xl.head.push(i); } else { if (!fu) { open(i); } fu.pre.push(i); }
        return;
      }
      began = true;
      if (isPrefixKind(it)) { if (fu && fu.frame.length) { close(); } if (!fu) { open(i); } fu.pre.push(i); return; }
      if (it.frame) {
        if (it.first) { if (fu && fu.frame.length) { close(); } if (!fu) { open(i); } fu.frame.push(i); return; }
        var lastF = fu && fu.frame.length ? items[fu.frame[fu.frame.length - 1]] : null;
        if (lastF && lastF.type === it.type && !fu.suf.length) { fu.frame.push(i); return; }
        B(i, label(it) + ' — 앞에 같은 유형의 첫 타일 그룹이 없다: 프레임의 첫 OBU는 `is_first_tile_group` 1, 나머지는 같은 유형에 0이다(7.3.3·7.3.4)');
        if (fu && fu.frame.length) { close(); } if (!fu) { open(i); } fu.frame.push(i); return;
      }
      if (isMeta(it) && it.sfx) {
        if (fu && fu.frame.length) { fu.suf.push(i); return; }
        B(i, 'suffix 메타데이터가 프레임 앞에 있다 — suffix는 프레임 OBU 뒤다(7.3.3·7.3.4)');
        if (!fu) { open(i); } fu.pre.push(i); return;
      }
      B(i, label(it) + '은 extended layer unit 안에 자리가 없다');
    });
    close();
    xl.fus.forEach(function (f, k) {
      f.idx = k;
      var all = f.pre.concat(f.frame, f.suf, f.pad);
      if (!f.frame.length) { B(f.first, 'frame unit에 프레임이 없다 — 앞 OBU(CI·MFH·BRT·QM·FG·메타데이터)만 있다'); f.m = items[f.first].m; f.t = items[f.first].t; f.out = 0; f.oh = null; return; }
      var fr = items[f.frame[0]];
      f.m = fr.m; f.t = fr.t; f.out = fr.out; f.oh = fr.oh; f.type = fr.type; f.leading = fr.leading;
      all.forEach(function (i) { if (items[i].m !== f.m || items[i].t !== f.t) { B(i, 'frame unit의 OBU는 `obu_xlayer_id`·`obu_mlayer_id`·`obu_tlayer_id`가 모두 같다(7.3.3·7.3.4)'); } });
      if (isSef(fr.type) && f.frame.length > 1) { B(f.frame[1], 'SEF frame unit에는 SEF OBU가 하나다(7.3.3)'); }
      f.frame.forEach(function (i) { if (items[i].out !== f.out) { B(i, '한 프레임의 OBU가 출력·비출력이 섞였다'); } });
      // 앞 OBU의 차례: CI(0·1개) → MFH → {BRT · QM · FG · 앞 메타데이터}
      var stage = 0, ci = 0, brt = 0;
      f.pre.forEach(function (i) {
        var n = items[i].name, s = n === 'OBU_CONTENT_INTERPRETATION' ? 0 : n === 'OBU_MULTI_FRAME_HEADER' ? 1 : 2;
        if (n === 'OBU_CONTENT_INTERPRETATION') { ci++; }
        if (n === 'OBU_BUFFER_REMOVAL_TIMING') { brt++; }
        if (s < stage) { B(i, label(items[i]) + '의 자리 — frame unit 앞부분은 CI → MFH → (BRT · QM · FG · 앞 메타데이터) 차례다(7.3.3·7.3.4)'); }
        stage = Math.max(stage, s);
      });
      if (ci > 1) { B(f.first, 'frame unit에 CI OBU가 둘 이상 — 0개 또는 1개다(7.3.3·7.3.4)'); }
      if (!f.out && brt > 1) { B(f.first, '비출력 frame unit에 BRT OBU가 둘 이상 — 0개 또는 1개다(7.3.4)'); }
    });
  }

  function checkXlu(xl, items, B, info, tu) {
    var fus = xl.fus.filter(function (f) { return f.frame.length; });
    if (!fus.some(function (f) { return f.out; })) { B(xl.items[0], 'extended 층 ' + xl.x + ': 출력 frame unit이 없다 — extended layer unit마다 하나 이상(7.3.6)'); }
    var lastM = -1, seenOut = {}, hasNon = {}, firstOfM = {};
    fus.forEach(function (f) {
      if (f.m < lastM) { B(f.frame[0], 'embedded 층 차례 — extended layer unit 안 frame unit은 `obu_mlayer_id` 오름차순이다(7.3.6)'); }
      lastM = Math.max(lastM, f.m);
      if (firstOfM[f.m] === undefined) { firstOfM[f.m] = f; }
      if (f.out) { if (seenOut[f.m]) { B(f.frame[0], 'embedded 층 ' + f.m + '에 출력 frame unit이 둘 — 층마다 0개 또는 1개다(7.3.6)'); } seenOut[f.m] = 1; }
      else { if (seenOut[f.m]) { B(f.frame[0], '비출력 frame unit이 같은 층의 출력 frame unit 뒤에 있다 — 비출력들 다음에 출력 하나다(7.3.6)'); } hasNon[f.m] = 1; }
    });
    Object.keys(hasNon).forEach(function (m) { if (!seenOut[m]) { B(xl.items[0], 'embedded 층 ' + m + '에 비출력 frame unit만 있다 — 그러면 같은 층에 출력 frame unit도 하나 있어야 한다(7.3.6)'); } });
    var ohs = fus.filter(function (f) { return f.out && f.oh !== null; }).map(function (f) { return f.oh; });
    if (ohs.some(function (v) { return v !== ohs[0]; })) { B(xl.items[0], 'extended 층 ' + xl.x + ': 출력 frame unit들의 OrderHint가 다르다 — 모두 같아야 한다(7.3.6)'); }
    xl.oh = ohs.length ? ohs[0] : null;
    ['OBU_CLOSED_LOOP_KEY', 'OBU_OPEN_LOOP_KEY'].forEach(function (key) {
      var has = fus.filter(function (f) { return items[f.frame[0]].name === key; });
      if (!has.length) { return; }
      has.forEach(function (f) { if (firstOfM[f.m] !== f) { B(f.frame[0], ABBR[key] + '는 각 embedded 층의 첫 frame unit에만 올 수 있다(7.3.6)'); } });
      var low = fus.length ? Math.min.apply(null, fus.map(function (f) { return f.m; })) : 0;
      if (firstOfM[low] && items[firstOfM[low].frame[0]].name !== key) { B(firstOfM[low].frame[0], ABBR[key] + '가 든 extended layer unit이면 가장 낮은 embedded 층(' + low + ')의 첫 frame unit이 ' + ABBR[key] + '여야 한다(7.3.6)'); }
    });
    var clk = fus.some(function (f) { return items[f.frame[0]].name === 'OBU_CLOSED_LOOP_KEY'; }), olk = fus.some(function (f) { return items[f.frame[0]].name === 'OBU_OPEN_LOOP_KEY'; });
    if (clk && olk) { B(xl.items[0], '한 extended layer unit에 CLK와 OLK가 함께 있다 — 둘 다 담을 수 없다(7.3.6)'); }
    if (fus.some(function (f) { return f.leading; }) && fus.some(function (f) { return !f.leading; })) { B(xl.items[0], 'leading 프레임이 있으면 그 extended layer unit의 frame unit이 모두 leading이어야 한다(7.3.6)'); }
    var ciSeen = {};
    xl.fus.forEach(function (f) {
      f.pre.forEach(function (i) {
        if (items[i].name !== 'OBU_CONTENT_INTERPRETATION') { return; }
        if (firstOfM[f.m] !== f) { B(i, 'CI OBU는 각 embedded 층의 첫 frame unit에만 온다(7.3.6·7.3.8.10)'); }
        ciSeen[f.m] = 1;
      });
    });
  }

  /* ---------- 그림 4. 헤더 참조 사슬과 활성화 (5.18.2 · 6.17.2 · 7.3.6 · 7.3.8) ---------- */

  // 한 extended layer(@0)와 전역 LCR만 다룬다. SH: id·#내용·tl=max_tlayer_id·ml=max_mlayer_id·lcr=seq_lcr_id.
  // MFH: id(mfhId)·>시퀀스 헤더 id. LCR@31: g=lcr_global_config_record_id·xmap=0,1. LCR@0: l=lcr_local_id·g=lcr_global_id. 프레임: >id 또는 ^mfhId.
  function chain(items) {
    // LCR: `lcr_global_config_record_id`는 첨자 없는 값, `lcr_local_id`[ x ]는 extended 층 첨자뿐이라 활성화는 가장 최근 것과 비교한다.
    var r = { frames: [], cvss: [], bad: [], warn: [], notes: [] }, sh = {}, mfh = {}, lcrG = null, lcrL = null, gotG = {};
    function B(i, s) { r.bad.push('#' + i + ' ' + s); }
    function W(i, s) { r.warn.push('#' + i + ' ' + s); }
    var firstInTu = 0, tu = -1, tuItems = {}, cvs = null, seen = {};
    // TU마다 첫 프레임이 CLK인가(startCVS) — 그런 TU의 OBU는 새 CVS에 속한다(7.3.6).
    var tuNewCvs = {}, tq = -1, firstSeen = {};
    items.forEach(function (it) {
      if (it.name === 'OBU_TEMPORAL_DELIMITER') { tq++; return; }
      if (it.frame && !it.cont && tq >= 0 && !firstSeen[tq]) { firstSeen[tq] = 1; tuNewCvs[tq] = it.name === 'OBU_CLOSED_LOOP_KEY'; }
    });
    items.forEach(function (it, i) {
      if (it.x !== 0 && it.x !== GX) { B(i, '이 그림은 extended 층 0(@0)과 전역(@31)만 다룬다'); return; }
      if (it.name === 'OBU_TEMPORAL_DELIMITER') { firstInTu = 1; tu++; tuItems[tu] = []; return; }
      if (tu >= 0) { tuItems[tu].push(i); }
      if (it.name === 'OBU_SEQUENCE_HEADER') {
        var id = it.id === null ? 0 : it.id;
        if (id >= C.MAX_SEQ_NUM) { B(i, '`seq_header_id`는 ' + C.MAX_SEQ_NUM + '보다 작아야 한다(6.4.1)'); }
        var rec = { id: id, tag: it.tag, k: i, tl: Number(it.attrs.tl || 0), ml: Number(it.attrs.ml || 0), lcr: Number(it.attrs.lcr || 0), tu: tu };
        if (rec.lcr && !(lcrL && lcrL.l === rec.lcr) && !gotG[rec.lcr]) { B(i, '`seq_lcr_id` = ' + rec.lcr + '인 LCR이 이 시퀀스 헤더 앞에 없다 — 앞에 있어야 이 시퀀스 헤더에 딸린다(6.4.1·7.3.8.3)'); }
        if (cvs && cvs.sh && cvs.sh.id === id && cvs.sh.tag !== rec.tag && !tuNewCvs[tu]) { B(i, '활성 시퀀스 헤더(id ' + id + ')를 이 CVS 안에서 다른 내용으로 보냈다 — 같은 CVS에서 활성 시퀀스 헤더를 다시 보내면 비트까지 같아야 한다(7.3.6)'); }
        sh[id] = rec; seen['sh' + id] = i;
        return;
      }
      if (it.name === 'OBU_MULTI_FRAME_HEADER') {
        var mid = it.id === null ? 1 : it.id, sref = it.ref === null ? 0 : it.ref;
        if (mid < 1 || mid >= C.MAX_MFH_NUM) { B(i, 'mfhId(`mfh_id_minus_1` + 1)는 1..' + (C.MAX_MFH_NUM - 1) + '이다(6.7)'); }
        if (!sh[sref]) { B(i, '`mfh_seq_header_id` = ' + sref + '인 시퀀스 헤더가 앞에 없다 — 참조되기 전에 있어야 한다(7.3.8.6·7.3.8.7)'); }
        mfh[mid] = { id: mid, sid: sref, k: i, m: it.m, t: it.t, tu: tu };
        return;
      }
      if (it.name === 'OBU_LAYER_CONFIGURATION_RECORD') {
        if (it.x === GX) {
          var g = Number(it.attrs.g || 1);
          if (g < 1 || g > 7) { B(i, '`lcr_global_config_record_id`는 1..7이다(6.8.2)'); }
          lcrG = { g: g, k: i, xmap: String(it.attrs.xmap || '0').split(',').map(Number), tu: tu }; gotG[g] = 1;
        } else {
          var l = Number(it.attrs.l || 1), lg = Number(it.attrs.g || 0);
          if (l === 0) { B(i, '`lcr_local_id`는 0이면 안 된다(6.8.3)'); }
          if (lg && !gotG[lg]) { B(i, '`lcr_global_id` = ' + lg + '인 전역 LCR이 앞에 없다 — 지역 LCR이 참조하기 전에 있어야 한다(7.3.8.3)'); }
          lcrL = { l: l, g: lg, k: i, tu: tu };
        }
        return;
      }
      if (!it.frame) { return; }
      // frame_header_info( ) 머리 (5.18.2)
      var f = { k: i, it: it, tu: tu, firstInTu: firstInTu, issues: [] };
      var key = it.name === 'OBU_CLOSED_LOOP_KEY' || it.name === 'OBU_OPEN_LOOP_KEY';
      if (it.cont) { f.copy = true; r.frames.push(f); return; }                 // 첫 타일 그룹이 아니면 frame_header_copy
      f.startCVS = it.name === 'OBU_CLOSED_LOOP_KEY' && firstInTu;
      f.cur = it.name === 'OBU_BRIDGE_FRAME' ? 0 : (it.mfh === null ? 0 : it.mfh);
      if (it.name === 'OBU_BRIDGE_FRAME' && it.mfh) { r.notes.push('#' + i + ' ' + 'bridge 프레임은 `cur_mfh_id`를 읽지 않고 0으로 둔다(5.18.2) — ^' + it.mfh + '는 무시'); }
      if (f.cur === 0) { f.sid = it.ref === null ? 0 : it.ref; }
      else {
        var M = mfh[f.cur];
        if (!M) { B(i, '`cur_mfh_id` = ' + f.cur + '인 MFH가 앞에 없다(6.17.2·7.3.8.7)'); f.sid = null; }
        else { f.mfh = M; f.sid = M.sid; }
      }
      var S = f.sid !== null ? sh[f.sid] : null;
      if (f.sid !== null && !S) { B(i, 'load_sequence_header( ' + f.sid + ' ) — 그 id로 저장된 시퀀스 헤더가 없다(6.17.2)'); }
      f.sh = S;
      if (f.startCVS) { cvs = { start: i, sh: S ? { id: S.id, tag: S.tag, k: S.k } : null, frames: [] }; r.cvss.push(cvs); }
      else if (!cvs) { B(i, '첫 CVS가 아직 시작되지 않았다 — CVS는 TU 첫 프레임인 CLK에서 시작한다(5.18.2 startCVS · 7.3.6)'); }
      if (cvs) {
        cvs.frames.push(i);
        if (S && cvs.sh && (S.id !== cvs.sh.id || S.tag !== cvs.sh.tag)) { B(i, '이 CVS의 활성 시퀀스 헤더는 #' + cvs.sh.k + '(id ' + cvs.sh.id + ')인데 다른 것을 불러온다 — CVS 동안 활성 시퀀스 헤더는 하나다(7.3.6)'); }
      }
      if (S) {
        if (it.t > S.tl) { B(i, '`obu_tlayer_id`(' + it.t + ') > `max_tlayer_id`(' + S.tl + ') — 활성 시퀀스 헤더의 값 이하여야 한다(6.2.2)'); }
        if (it.m > S.ml) { B(i, '`obu_mlayer_id`(' + it.m + ') > `max_mlayer_id`(' + S.ml + ')(6.2.2)'); }
        if (f.mfh) {
          var md = depMaps({ tl: S.tl, ml: S.ml });
          if (!md.M[it.m][f.mfh.m]) { B(i, 'MLayerDependencyMap[ ' + it.m + ' ][ ' + f.mfh.m + ' ] = 0 — MFH의 embedded 층에 기댈 수 없다(6.17.2)'); }
          if (!md.Tm[it.m][it.t][f.mfh.t]) { B(i, 'TLayerDependencyMap[ ' + it.m + ' ][ ' + it.t + ' ][ ' + f.mfh.t + ' ] = 0 — MFH의 시간 층에 기댈 수 없다(6.17.2)'); }
        }
        // 키 프레임이면 seq_lcr_id로 LCR 활성화 (5.18.2 · 6.17.2)
        if (key && S.lcr) {
          if (lcrL && lcrL.l === S.lcr) { f.lcr = { kind: '지역', rec: lcrL }; }
          else if (lcrG && lcrG.g === S.lcr) {
            f.lcr = { kind: '전역', rec: lcrG };
            if (lcrG.xmap.indexOf(0) < 0) { B(i, '활성화한 전역 LCR의 `lcr_xlayer_map`에 이 extended 층(0)이 없다(6.4.1)'); }
          } else { B(i, '`seq_lcr_id` = ' + S.lcr + '인 LCR이 없다 — 0이 아니면 참조하는 LCR이 있어야 한다(7.3.8.6). 활성화는 가장 최근의 지역 `lcr_local_id`[ 0 ], 없으면 전역 `lcr_global_config_record_id`와 맞춘다(6.17.2)'); }
        }
      }
      // 임의 접근점에서 쓰는 HLS는 같은 TU에 있거나 외부 수단으로 (7.3.8.1)
      var rap = key || it.name === 'OBU_RAS_FRAME';
      if (rap && tu >= 0) {
        var inTu = function (k) { return k !== undefined && tuItems[tu].indexOf(k) >= 0; };
        if (S && !inTu(S.k)) { W(i, '임의 접근점인데 불러오는 시퀀스 헤더 #' + S.k + '가 이 TU에 없다 — 여기서 복호를 시작하려면 같은 TU에 다시 보내거나 외부 수단으로 주어야 한다(7.3.8.1)'); }
        if (f.mfh && !inTu(f.mfh.k)) { W(i, '임의 접근점인데 MFH #' + f.mfh.k + '가 이 TU에 없다(7.3.8.1)'); }
        if (f.lcr && !inTu(f.lcr.rec.k)) { W(i, '임의 접근점인데 LCR #' + f.lcr.rec.k + '가 이 TU에 없다(7.3.8.1·7.4.4)'); }
      }
      firstInTu = 0;
      r.frames.push(f);
    });
    return r;
  }

  /* ---------- 그림 5. 층 의존 맵 (5.4.1)과 동작점 추출 (F.3.2) ---------- */

  // o: { ml, tl, mdep: {cur: [refs]} | null, tdep: {cur: [refs]} | null } — null이면 그 present_flag 0.
  function depMaps(o) {
    var MM = C.MAX_NUM_MLAYERS, MT = C.MAX_NUM_TLAYERS, Tm = [], M = [], P = [], m, c, rr;
    for (m = 0; m < MM; m++) { Tm[m] = []; for (c = 0; c < MT; c++) { Tm[m][c] = []; for (rr = 0; rr < MT; rr++) { Tm[m][c][rr] = (rr <= c && c <= o.tl && m <= o.ml) ? 1 : 0; } } }
    for (c = 0; c < MM; c++) { M[c] = []; for (rr = 0; rr < MM; rr++) { M[c][rr] = (rr <= c && c <= o.ml) ? 1 : 0; } }
    if (o.ml > 0 && o.mdep) {
      for (c = 1; c <= o.ml; c++) { for (rr = c; rr >= 0; rr--) { M[c][rr] = o.mdep[c] && o.mdep[c].indexOf(rr) >= 0 ? 1 : 0; } }
    }
    if (o.tl > 0 && o.tdep) {
      var multi = o.ml > 0 && o.tmulti ? 1 : 0;
      for (m = 0; m <= o.ml; m++) {
        for (c = 1; c <= o.tl; c++) {
          for (rr = c; rr >= 0; rr--) {
            if (multi > 0 || m === 0) { var src = multi && o.tdepm && o.tdepm[m] ? o.tdepm[m] : o.tdep; Tm[m][c][rr] = src[c] && src[c].indexOf(rr) >= 0 ? 1 : 0; }
            else { Tm[m][c][rr] = Tm[0][c][rr]; }
          }
        }
      }
    }
    for (m = 0; m < MM; m++) {
      P[m] = [];
      for (rr = 0; rr < MM; rr++) { P[m][rr] = 0; }
    }
    for (m = 0; m < MM; m++) {
      for (rr = 0; rr < MM; rr++) {
        P[m][rr] = 0;
        if (m === rr || M[m][rr]) {
          P[m][rr] = 1;
          for (var d = 0; d < rr; d++) { P[m][d] |= P[rr][d]; }  // eslint-disable-line no-bitwise
        }
      }
    }
    return { M: M, Tm: Tm, P: P };
  }

  // 모형 비트스트림 — TU마다 TD, 첫 TU에 OPS·SH(m0 t0 — 7.3.6의 머리 차례), embedded 층마다 프레임 하나(그 TU의 시간 층), 고른 층에 FG OBU.
  function modelStream(o) {
    var obus = [];
    o.tids.forEach(function (t, a) {
      obus.push({ tu: a, type: OBU.OBU_TEMPORAL_DELIMITER, name: 'TD', x: GX, m: 0, t: 0 });
      if (a === 0) { obus.push({ tu: a, type: OBU.OBU_OPERATING_POINT_SET, name: 'OPS', x: 0, m: 0, t: 0 }); obus.push({ tu: a, type: OBU.OBU_SEQUENCE_HEADER, name: 'SH', x: 0, m: 0, t: 0 }); }
      var key = o.keys.indexOf(a) >= 0;
      for (var m = 0; m <= o.ml; m++) {
        if (o.fg && m === o.ml) { obus.push({ tu: a, type: OBU.OBU_FILM_GRAIN, name: 'FG', x: 0, m: m, t: key ? 0 : t }); }
        var ty = key ? (a === 0 ? OBU.OBU_CLOSED_LOOP_KEY : OBU.OBU_OPEN_LOOP_KEY) : OBU.OBU_REGULAR_TILE_GROUP;
        obus.push({ tu: a, type: ty, name: ABBR[obuName(ty)], x: 0, m: m, t: key ? 0 : t });
      }
    });
    return obus;
  }

  // F.3.2 — retention[ x ][ m ][ t ]로 OBU를 거른다. TD는 늘 남고, m0·t0이면 SH·LCR·atlas·OPS는 남는다.
  function extract(obus, retention) {
    return obus.map(function (b) {
      var step = '';
      if (b.type === OBU.OBU_TEMPORAL_DELIMITER) { step = 'keep-td'; }
      else {
        var sel = false, R = retention[b.x] || [];
        for (var j = 0; j < 8 && !sel; j++) { for (var k = 0; k < 4; k++) { if (R[j] && R[j][k]) { sel = true; break; } } }
        if (!sel) { step = 'drop-x'; }
        else if (!(R[b.m] && R[b.m][b.t])) {
          step = b.m === 0 && b.t === 0 && T.F_KEEP[0].indexOf(obuName(b.type)) >= 0 ? 'keep-hls' : 'drop';
        } else { step = 'keep'; }
      }
      return { b: b, step: step, kept: step.indexOf('keep') === 0 };
    });
  }

  // 지역 동작점 하나(ops_mlayer_map · ops_tlayer_map)로 retention을 만든다 — F.3.1 4단계. sel이 null이면 "모두 남김".
  function retentionFrom(x, sel) {
    var R = [];
    for (var xx = 0; xx < 32; xx++) { R[xx] = []; for (var j = 0; j < 8; j++) { R[xx][j] = [0, 0, 0, 0]; } }
    for (var j2 = 0; j2 < 8; j2++) {
      for (var k = 0; k < 4; k++) {
        R[x][j2][k] = sel === null ? 1 : ((sel.mmap >> j2) & 1 && (sel.tmap[j2] >> k) & 1 ? 1 : 0);  // eslint-disable-line no-bitwise
      }
    }
    return R;
  }

  var calc = {
    T: T, C: C, OBU: OBU, obuName: obuName, obuRow: obuRow, isReserved: isReserved, isTileGroup: isTileGroup, isExtensible: isExtensible, isFrameObu: isFrameObu,
    header: header, packHeader: packHeader, headerChecks: headerChecks, Reader: Reader, leb128: leb128, lebEncode: lebEncode, lebMinBytes: lebMinBytes,
    splitAnnexB: splitAnnexB, buildAnnexB: buildAnnexB, parseObu: parseObu, parseHex: parseHex, hexs: hexs, packObu: packObu, metaName: metaName,
    parseTokens: parseTokens, groupUnits: groupUnits, chain: chain, depMaps: depMaps, modelStream: modelStream, extract: extract, retentionFrom: retentionFrom
  };

  /* ---------- 근거 칩 ---------- */

  var LEB = 'leb128()', UVL = 'uvlc()', GOBU = 'General OBU syntax', OHX = 'OBU header syntax', TRX = 'Trailing bits syntax', RSX = 'Reserved OBU syntax';
  var GOS = 'General OBU semantics', OHS = 'OBU header semantics', TRS = 'Trailing bits semantics', LDB = 'Length delimited bitstream syntax', LDBS = 'Length delimited bitstream semantics';
  var PADX = 'Padding OBU syntax', MSX = 'Metadata short OBU syntax', MSS = 'Metadata short OBU semantics', OPX = 'Operating point set OBU syntax', OPPX = 'Operating point payload syntax';
  var OPS2 = 'Operating point set OBU syntax elements', ORD = 'General', COF = 'Coded output frame unit', CNF = 'Coded non-output frame unit', CEL = 'Coded extended layer unit';
  var TUX = 'Temporal unit', RAG = 'General', SEQ = 'General sequence header OBU syntax', SEQS = 'General sequence header OBU semantics', FH = 'Frame header info syntax';
  var FHS = 'Frame header info semantics', AVG = 'General', AVSH = 'Sequence header availability', AVMF = 'Multi-frame header availability', AVLC = 'LCR availability';
  var MFHS = 'Multi frame header OBU semantics', LCRG = 'LCR global info semantics', LCRL = 'LCR local info semantics', FSX = 'Sub-bitstream extraction process';
  var FSEL = 'Operating point selection and analysis process', FKEEP = 'Preserved OBU types';
  var R = {
    obu: [['B.2', LDB, 29018, 'num_bytes_in_obu'], ['B.3', LDBS, 29028, 'num_bytes_in_obu'], ['4.11.6', LEB, 1199, '(1 << 32) - 1'], ['4.11.6', LEB, 1203, 'leb128_byte'],
      ['5.2.1', GOBU, 1337, 'obuPayloadSize'], ['5.2.1', GOBU, 1380, 'usedArith'], ['5.2.1', GOBU, 1383, 'obu_extension_flag'], ['5.2.2', OHX, 1453, 'GLOBAL_XLAYER_ID'],
      ['6.2.1', GOS, 11079, 'Trailing bits are always present'], ['6.2.1', GOS, 11085, 'obu_extension_flag is equal to 0'], ['6.2.2', OHS, 11147, 'GLOBAL_XLAYER_ID'],
      ['6.2.2', OHS, 11159, 'obu_type is equal to one of'], ['6.2.2', OHS, 11161, 'OBU_SEQUENCE_HEADER'], ['6.2.2', OHS, 11166, 'OBU_CLOSED_LOOP_KEY'],
      ['6.2.3', TRS, 11174, 'nbBits is greater than zero'], ['5.3', RSX, 1488, 'last byte'], ['5.16', PADX, 2921, 'obu_padding_length'], ['5.17.2', MSX, 2986, 'metadataPayloadSize'],
      ['6.16.2', MSS, 12658, 'exactly 8 bits'], ['5.11', OPPX, 2631, 'ops_data_size'], ['6.10.2', OPS2, 12358, 'opsBytes']],
    pack: [['5.2.2', OHX, 1445, 'obu_header_extension_flag'], ['5.2.2', OHX, 1453, 'OBU_MSDO'], ['4.11.6', LEB, 1177, 'most significant bit'], ['4.11.6', LEB, 1189, 'leb128_byte & 0x7f'],
      ['4.11.6', LEB, 1205, 'most compressed representation'], ['4.11.6', LEB, 1207, 'Only 5 bytes'], ['B.2', LDB, 29019, 'open_bitstream_unit'], ['5.2.1', GOBU, 1337, 'obuPayloadSize'],
      ['6.2.1', GOS, 11079, 'unless the OBU consists of only the header'], ['5.16', PADX, 2923, 'obuPayloadSize of 0 is legal']],
    units: [['7.3.7', TUX, 15690, 'OBU_TEMPORAL_DELIMITER'], ['7.3.7', TUX, 15696, 'ascending order of obu_xlayer_id'], ['7.3.7', TUX, 15698, 'OBU_PADDING'],
      ['7.3.6', CEL, 15634, 'same obu_xlayer_id'], ['7.3.6', CEL, 15640, 'ascending order of obu_mlayer_id'], ['7.3.6', CEL, 15649, 'At least one coded output frame unit'],
      ['7.3.6', CEL, 15651, 'same value of OrderHint'], ['7.3.6', CEL, 15654, 'CLK OBUs'], ['7.3.6', CEL, 15659, 'leading frame'], ['7.3.6', CEL, 15678, 'new coded video sequence'],
      ['7.3.3', COF, 15535, 'same obu_xlayer_id, obu_mlayer_id, and obu_tlayer_id'], ['7.3.3', COF, 15569, 'is_first_tile_group equal to 1'], ['7.3.4', CNF, 15592, 'Zero or one OBU'],
      ['7.3.1', ORD, 15495, 'at least one coded output frame unit'], ['7.3.1', ORD, 15501, 'random access point'], ['7.4.1', RAG, 15827, 'random access point'],
      ['7.4.1', RAG, 15834, 'MultiStreamDecoderMode'], ['7.4.1', RAG, 15839, 'closed loop key frame random access process']],
    chain: [['5.18.2', FH, 3272, 'startCVS'], ['5.18.2', FH, 3297, 'cur_mfh_id'], ['5.18.2', FH, 3301, 'load_sequence_header'], ['5.18.2', FH, 3304, 'MfhSeqHeaderId'],
      ['5.18.2', FH, 3308, 'activate_layer_configuration_record'], ['6.17.2', FHS, 13124, 'area of memory that was saved'], ['6.17.2', FHS, 13130, 'MLayerDependencyMap'],
      ['6.17.2', FHS, 13131, 'TLayerDependencyMap'], ['6.17.2', FHS, 13139, 'lcr_local_id[ obu_xlayer_id ]'], ['7.3.6', CEL, 15680, 'bit-identical'], ['7.3.6', CEL, 15682, 'only one sequence header'],
      ['7.3.8.1', AVG, 15713, 'resent in the same temporal unit'], ['7.3.8.6', AVSH, 15747, 'seq_header_id_in_frame_header'], ['7.3.8.7', AVMF, 15755, 'cur_mfh_id'],
      ['7.3.8.3', AVLC, 15727, 'lcr_global_id'], ['6.4.1', SEQS, 11192, 'MAX_SEQ_NUM'], ['6.7', MFHS, 11776, 'MAX_MFH_NUM'], ['6.8.2', LCRG, 11833, 'range of 1 to 7'], ['6.8.3', LCRL, 11914, 'is not equal to 0']],
    layer: [['5.4.1', SEQ, 1566, 'TLayerDependencyMap'], ['5.4.1', SEQ, 1573, 'MLayerDependencyMap'], ['5.4.1', SEQ, 1581, 'refLayer = currLayer'], ['5.4.1', SEQ, 1599, 'multi_tlayer_dependency_map_present_flag'],
      ['5.4.1', SEQ, 1615, 'MLayerPresenceMap'], ['5.4.1', SEQ, 1620, 'depMLayerId'], ['6.4.1', SEQS, 11291, 'number of distinct values of obu_mlayer_id'], ['6.4.1', SEQS, 11293, 'count as two layers'],
      ['F.3.1', FSEL, 30167, 'ops_mlayer_map'], ['F.3.1', FSEL, 30179, 'retain all embedded and temporal layers'], ['F.3.2', FSX, 30239, 'always retained'], ['F.3.2', FSX, 30248, 'OBU_SEQUENCE_HEADER'],
      ['F.3.3', FKEEP, 30263, 'obu_mlayer_id is 0 and obu_tlayer_id is 0'], ['5.11.5', 'Operating point set mlayer info syntax', 2744, 'ops_tlayer_map']],
    flow: [['B.2', LDB, 29018, 'num_bytes_in_obu'], ['5.2.1', GOBU, 1339, 'load_xlayer_context'], ['7.6', 'Extended layer context management', 16001, 'save_context'], ['5.2.1', GOBU, 1343, 'FirstPictureInTU'],
      ['5.18.2', FH, 3301, 'load_sequence_header'], ['5.18.1', 'General frame header syntax', 3234, 'decode_frame_wrapup'], ['7.1', 'General decoding process', 15366, 'flush implicit output frames'],
      ['F.3.2', FSX, 30235, 'obu_xlayer_id equal to xId'], ['7.4.1', RAG, 15827, 'random access point']]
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
  function bytesHTML(bytes, cls, lab) {
    return '<div class="bs-bytes" role="group" aria-label="' + esc(lab) + '">' + bytes.map(function (b, i) {
      var c = cls ? cls(i) : '';
      return '<span class="bs-b' + (c ? ' ' + c : '') + '" title="' + i + '">' + hex2(b) + '</span>';
    }).join('') + '</div>';
  }
  // OBU 종류별 칠 — 프레임(키·leading·그 밖), 시퀀스 헤더·MFH, 층 구성(LCR·OPS·atlas·MSDO), TD, 메타데이터·부가, padding·예약.
  function kindCls(type) {
    var n = obuName(type);
    if (n === 'OBU_CLOSED_LOOP_KEY' || n === 'OBU_OPEN_LOOP_KEY' || n === 'OBU_RAS_FRAME') { return 'bs-k-irap'; }
    if (/LEADING/.test(n)) { return 'bs-k-gdr'; }
    if (isFrameObu(type)) { return 'bs-k-vcl'; }
    if (n === 'OBU_SEQUENCE_HEADER' || n === 'OBU_MULTI_FRAME_HEADER') { return 'bs-k-ps'; }
    if (n === 'OBU_LAYER_CONFIGURATION_RECORD' || n === 'OBU_OPERATING_POINT_SET' || n === 'OBU_ATLAS_SEGMENT' || n === 'OBU_MSDO') { return 'bs-k-ph'; }
    if (n === 'OBU_TEMPORAL_DELIMITER') { return 'bs-k-delim'; }
    if (n === 'OBU_PADDING') { return 'bs-k-fd'; }
    if (isReserved(type)) { return 'bs-k-rsv'; }
    return 'bs-k-sei';
  }
  var KIND_LEGEND = [['bs-k-irap', 'CLK·OLK·RAS'], ['bs-k-gdr', 'leading 프레임'], ['bs-k-vcl', '그 밖 프레임'], ['bs-k-ps', '시퀀스 헤더·MFH'], ['bs-k-ph', 'MSDO·LCR·OPS·atlas'],
    ['bs-k-sei', 'CI·BRT·QM·FG·메타데이터'], ['bs-k-delim', 'TD'], ['bs-k-fd', 'padding']];
  function chipObu(it, extra) {
    return '<span class="bs-nal ' + kindCls(it.type) + (extra || '') + (it.bad ? ' bs-bad' : '') + '" title="' + esc(it.name + ' @' + it.x + ' m' + it.m + ' t' + it.t) + '">' +
      '<span class="bs-nal-i">#' + it.k + '</span>' + esc(label(it)) + (it.x !== 0 && it.x !== GX ? '<sub class="bs2-sub">@' + it.x + '</sub>' : '') +
      (it.m || it.t ? '<sub class="bs2-sub">m' + it.m + 't' + it.t + '</sub>' : '') + (it.frame && it.oh !== null ? '<sub class="bs2-sub">oh' + it.oh + '</sub>' : '') +
      (it.frame && !it.out ? '<sub class="bs2-sub">비출력</sub>' : '') + (it.sfx ? '<sub class="bs2-sub">sfx</sub>' : '') + '</span>';
  }

  // 헤더 bit 칸 — 8 bit(확장 없음) 또는 16 bit.
  function hdrBitsHTML(hb, kit) {
    var h = header(hb[0], hb[1]), heads = [[1, 'E'], [5, 'obu_type'], [2, 'tlayer']], vals = [h.ext, h.type, h.t];
    if (h.ext) { heads.push([3, 'mlayer'], [5, 'xlayer']); vals.push(h.m, h.x); }
    var n = h.ext ? 16 : 8, col = 1, top = '', cells = '', grp = [];
    heads.forEach(function (x, k) { top += '<span class="bs-bitlab" style="grid-column:' + col + ' / span ' + x[0] + '">' + esc(x[1]) + (x[0] > 1 ? ' = ' + vals[k] : '') + '</span>'; for (var j = 0; j < x[0]; j++) { grp.push(k); } col += x[0]; });
    for (var i = 0; i < n; i++) {
      var b = hb[i >> 3], bit = (b >> (7 - (i & 7))) & 1;
      cells += '<span class="bs-bit bs2-g' + grp[i] + (i === 8 ? ' bs-byte2' : '') + '">' + bit + '</span>';
    }
    return '<div class="bs-bits' + (n === 8 ? ' bs2-bits8' : '') + '" role="img" aria-label="헤더 ' + n + ' bit: ' + vals.join(', ') + '">' + top + cells + '</div>' +
      '<p class="xf-cap">' + kit.fmt('위 줄은 5.2.2 순서의 필드(E = `obu_header_extension_flag` f(1), tlayer = `obu_tlayer_id` f(2)' + (h.ext ? ', mlayer = `obu_mlayer_id` f(3), xlayer = `obu_xlayer_id` f(5)' : '') + '), 아래 줄은 헤더 바이트 ' + hexs(hb.slice(0, n / 8)) + '의 bit.') + '</p>';
  }

  function layerSpec(type) { var r = obuRow(type); return r ? (/^See/.test(r[2]) ? 'metadata_type에 따름(Table 6.17)' : r[2] === 'Either' ? '둘 다 될 수 있음' : r[2]) : '—'; }

  function obuDetail(u, kit, prefix) {
    var a = parseObu(u), h = '';
    if (a.errs.length) { return h + list(kit, '오류', a.errs, 'bad'); }
    h += '<h4>' + kit.fmt(prefix + '헤더 (5.2.2)') + '</h4>' + hdrBitsHTML(u, kit);
    h += F().kvTable([
      ['`obu_type`', a.h.type + ' — ' + a.name + (isReserved(a.h.type) ? '' : ' · Layer-specific ' + layerSpec(a.h.type))],
      ['`obu_tlayer_id` · `obu_mlayer_id` · `obu_xlayer_id`', a.h.t + ' · ' + a.h.m + ' · ' + a.h.x + (a.h.inferred ? ' (확장 없음 — m 0, x ' + (a.h.x === GX ? '31: TD·MSDO는 GLOBAL_XLAYER_ID' : '0') + '로 추론)' : '')],
      ['sz → obuPayloadSize', a.sz + ' − 1 − ' + a.h.ext + ' = ' + a.payloadSize]
    ], kit);
    h += list(kit, '헤더 판정 (6.2.2)', a.checks.map(function (c) { return (c.lvl === 'bad' ? '✗ ' : '무시 — ') + c.msg; }), a.checks.some(function (c) { return c.lvl === 'bad'; }) ? 'bad' : '');
    var t = a.tail, o = a.hdrLen;
    h += bytesHTML(u, function (i) {
      if (i < o) { return 'bs-b-hdr'; }
      var bitStart = (i - o) * 8;
      if (t.oneAt !== undefined && bitStart <= t.oneAt && t.oneAt < bitStart + 8) { return 'bs-b-stop'; }
      if (t.oneAt !== undefined && bitStart > t.oneAt) { return 'bs-b-czw'; }
      return '';
    }, 'OBU 바이트');
    h += legend([['bs-k-hdr', 'OBU 헤더'], ['bs-k-stop', '`trailing_one_bit`가 든 바이트'], ['bs-k-czw', '끝 비트 뒤 0 바이트']].map(function (x) { return [x[0], kit.fmt(x[1])]; }));
    h += '<h4>' + kit.fmt('페이로드 (' + a.name + ')') + '</h4>';
    h += a.rows.length ? F().gridTable(['구문 요소', '값', '풀이'], a.rows.map(function (x) { return { cells: [/^[a-z_]/.test(x[0]) && x[0].indexOf(' ') < 0 ? '`' + x[0] + '`' : x[0], String(x[1]), x[2]] }; }), kit, null) : '';
    if (!a.complete && a.stop && !a.over) { h += note(kit, '그림은 ' + a.stop + '에서 멈춘다 — 그 뒤는 끝 비트 패턴으로만 본다.'); }
    var tl = [];
    if (t.kind === 'exact') { tl.push('구문을 끝까지 읽음: 페이로드 ' + t.parsedBits + ' bit' + (t.extFlag === 0 ? ' + `obu_extension_flag` 0' : '') + ' → trailing_bits( ' + t.bits + ' )'); }
    h += list(kit, '페이로드 끝 (5.2.1 · 6.2.1 · 6.2.3)', tl.concat(t.notes), '') + list(kit, '페이로드 판정', a.issues.concat(t.errs), 'bad');
    return h;
  }

  /* ---------- 그림 1. 길이 구분 바이트열·OBU 풀이기 ---------- */

  var obuEngine = {
    side: true,
    defaults: function () { return { hex: '01 08 0A 04 84 82 41 1A AB BF C3 7B 6A 0C A0 20 21 04 11 22 33 44 55 66 77 80 04 10 EA BC DE 01 08', fmt: 'annexb', pick: 1 }; },
    normalize: function (p) {
      var q = copyP(p), x = parseHex(p.hex);
      q.bytes = x.bytes.slice(0, 2048); q.herrs = x.errs;
      if (x.bytes.length > 2048) { q.herrs.push('2048바이트까지만 풀이'); }
      q.fmt = p.fmt === 'obu' ? 'obu' : 'annexb';
      q.split = q.fmt === 'annexb' ? splitAnnexB(q.bytes) : { units: [{ at: 0, lebLen: 0, start: 0, sz: q.bytes.length, bytes: q.bytes, lebErrs: [] }], errs: [] };
      q.pick = clip3(0, Math.max(0, q.split.units.length - 1), Math.round(Number(p.pick)) || 0);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'hex', label: '바이트 (16진)', type: 'text', value: p.hex },
        { key: 'fmt', label: '꼴', value: p.fmt, options: [{ value: 'annexb', label: '부록 B 길이 구분 — leb128 길이 + OBU 되풀이' }, { value: 'obu', label: 'OBU 하나 — 바이트 전체가 sz' }] },
        { key: 'pick', label: '자세히 볼 OBU', value: p.pick, options: p.split.units.map(function (u, k) {
          return { value: k, label: '#' + k + ' — ' + (u.bytes.length ? obuName(header(u.bytes[0], u.bytes[1]).type) : '헤더 없음') + ' (' + u.sz + '바이트)' };
        }), note: '찾은 OBU ' + p.split.units.length + '개' }
      ];
    },
    render: function (p, kit) {
      var h = '', S = p.split;
      if (!p.bytes.length) { return note(kit, '바이트를 넣으세요.'); }
      if (p.fmt === 'annexb') {
        h += '<h4>' + kit.fmt('길이로 OBU 떼기 (부록 B.2 — `num_bytes_in_obu` leb128)') + '</h4>';
        var mark = {};
        S.units.forEach(function (u, k) {
          for (var i = 0; i < u.lebLen; i++) { mark[u.at + i] = 'bs-b-sc'; }
          for (i = 0; i < u.bytes.length; i++) { mark[u.start + i] = 'bs-b-n' + (k % 2) + (k === p.pick ? ' bs-b-pick' : '') + (i < (u.bytes[0] >> 7) + 1 ? ' bs2-b-h' : ''); }
        });
        h += bytesHTML(p.bytes, function (i) { return mark[i] || ''; }, '바이트열');
        h += legend([['bs-k-sc', '`num_bytes_in_obu` (leb128)'], ['bs-k-n0', 'OBU (번갈아 칠함)'], ['bs2-k-h', 'OBU 헤더 바이트'], ['bs-k-pick', '고른 OBU']].map(function (x) { return [x[0], kit.fmt(x[1])]; }));
        h += F().gridTable(['#', '시작', 'leb128', 'sz', '유형', 't · m · x', '판정'], S.units.map(function (u, k) {
          var hd = u.bytes.length ? header(u.bytes[0], u.bytes[1]) : null, v = [];
          if (u.lebErrs.length) { v.push(u.lebErrs.join(' · ')); }
          if (!u.minimal) { v.push('최소 길이 아님(허용)'); }
          if (u.trunc) { v.push('잘림'); }
          return { cells: ['#' + k, String(u.at), u.lebLen + '바이트', String(u.sz), hd ? obuName(hd.type) : '—', hd ? hd.t + ' · ' + hd.m + ' · ' + hd.x : '—', v.join(' · ') || '—'], on: k === p.pick };
        }), kit, '찾은 OBU — 시작은 leb128 첫 바이트의 자리, sz는 `num_bytes_in_obu`');
        h += list(kit, '바이트열 오류', S.errs, 'bad');
      }
      var u = S.units[p.pick];
      if (!u) { return h + list(kit, '입력', p.herrs, 'warn') + chips(kit, R.obu); }
      h += obuDetail(u.bytes, kit, 'OBU #' + p.pick + ' — ');
      return h + list(kit, '입력', p.herrs, 'warn') + chips(kit, R.obu);
    },
    presets: [
      { label: 'TD · 시퀀스 헤더 · 메타데이터 · CLK · TD', params: {} },
      { label: 'OBU 하나 — 짧은 메타데이터(timecode, 끝 0x80)', params: { hex: '20 21 04 11 22 33 44 55 66 77 80', fmt: 'obu', pick: 0 } },
      { label: '짧은 메타데이터 끝에 0x00 하나 더 — 크기 식 때문에 위반', params: { hex: '20 21 04 11 22 33 44 55 66 77 80 00', fmt: 'obu', pick: 0 } },
      { label: '길이를 4바이트 leb128로 — 최소가 아님', params: { hex: '81 80 80 00 08 82 00 64 80', pick: 0 } },
      { label: 'CI — 확장 플래그와 끝 비트', params: { hex: '03 60 60 34', pick: 0 } },
      { label: '타일 그룹 — 프레임 헤더 머리만', params: { hex: '05 9D 00 B5 A5 A5', pick: 0 } },
      { label: 'OPS — ops_data_size와 opsBytes', params: { hex: '0B 48 81 00 28 05 0A 08 00 CC 40 40', pick: 0 } },
      { label: 'OPS — ops_data_size가 1 큼', params: { hex: '0C 48 81 00 28 06 0A 08 00 CC 40 00 40', pick: 0 } },
      { label: 'MSDO — 스트림 둘', params: { hex: '01 08 08 50 01 42 00 A0 10 A1 80', pick: 1 } },
      { label: '위반 — TD에 tlayer 2 · 확장 TD의 x 0', params: { hex: '01 0A 02 88 00', pick: 0 } },
      { label: 'padding — 끝 0x80과 채움', params: { hex: '06 64 AA BB 80 00 00', pick: 0 } },
      { label: '예약 OBU 유형 26', params: { hex: '03 68 12 34', pick: 0 } }
    ]
  };
  withDefaults(obuEngine);

  /* ---------- 그림 2. OBU 싸기 — 헤더와 leb128 길이 ---------- */

  var packEngine = {
    side: true,
    defaults: function () { return { type: OBU.OBU_METADATA_SHORT, ext: 1, t: 0, m: 1, x: 0, payload: '00 04 07 11 22 33 44 55 66 77', trail: 1, lebLen: 0 }; },
    normalize: function (p) {
      var q = copyP(p);
      q.type = pick1(p.type, range(0, 31)); q.ext = yn(p.ext); q.t = pick1(p.t, range(0, 3)); q.m = pick1(p.m, range(0, 7)); q.x = pick1(p.x, range(0, 31));
      q.trail = yn(p.trail); q.lebLen = pick1(p.lebLen, range(0, 8));
      var x = parseHex(p.payload); q.pay = x.bytes.slice(0, 256); q.herrs = x.errs;
      q.res = packObu({ type: q.type, ext: q.ext, t: q.t, m: q.m, x: q.x, payload: q.pay, trail: q.trail, lebLen: q.lebLen });
      return q;
    },
    controls: function (p) {
      var c = [
        { key: 'type', label: '`obu_type`', value: p.type, options: range(0, 31).map(function (v) { return { value: v, label: v + ' — ' + obuName(v) }; }) },
        { key: 'ext', label: '`obu_header_extension_flag`', value: p.ext, options: YN, note: '0이면 둘째 헤더 바이트 없음' },
        { key: 't', label: '`obu_tlayer_id`', value: p.t, options: opts(range(0, 3)) }
      ];
      if (p.ext) { c.push({ key: 'm', label: '`obu_mlayer_id`', value: p.m, options: opts(range(0, 7)) }, { key: 'x', label: '`obu_xlayer_id`', value: p.x, options: opts(range(0, 31)), note: '31 = GLOBAL_XLAYER_ID' }); }
      c.push({ key: 'payload', label: '페이로드 바이트 (16진, 끝 비트 앞까지)', type: 'text', value: p.payload },
        { key: 'trail', label: '끝 바이트 붙이기 — 0x80(`trailing_one_bit` + 0 일곱), 확장 가능 유형은 0x40(`obu_extension_flag` 0을 앞에)', value: p.trail, options: YN, note: '페이로드가 비면 붙이지 않음 — 헤더만 있는 OBU' },
        { key: 'lebLen', label: '`num_bytes_in_obu` leb128 바이트 수', value: p.lebLen, options: [{ value: 0, label: '최소' }].concat(opts(range(1, 8))) });
      return c;
    },
    render: function (p, kit) {
      var r = p.res, h = '<h4>헤더 (5.2.2)</h4>' + hdrBitsHTML(r.header, kit);
      h += F().kvTable([
        ['헤더 바이트', hexs(r.header)],
        ['되읽은 t · m · x', r.back.t + ' · ' + r.back.m + ' · ' + r.back.x + (r.back.inferred ? ' — 확장이 없어 m 0, x는 ' + (r.back.x === GX ? 'TD·MSDO라 31' : '0') + '으로 추론(5.2.2)' : '')],
        ['sz (OBU 바이트 수)', r.obu.length + ' = 헤더 ' + r.header.length + ' + 페이로드 ' + r.payload.length],
        ['obuPayloadSize', r.payload.length + (r.payload.length ? '' : ' — 헤더만 있어 trailing bits 없음(6.2.1)')]
      ], kit);
      if (!p.ext && (p.m || (p.x !== 0))) { h += note(kit, '확장 플래그가 0이라 고른 `obu_mlayer_id`·`obu_xlayer_id`는 실리지 않는다.'); }
      h += '<h4>' + kit.fmt('`num_bytes_in_obu` = ' + r.obu.length + ' → leb128 (4.11.6)') + '</h4>';
      if (!r.leb) { return h + list(kit, 'leb128', [r.lebLen + '바이트로는 ' + r.obu.length + '을 담을 수 없다 — 바이트마다 7 bit'], 'bad') + chips(kit, R.pack); }
      h += F().gridTable(['i', '바이트', '이음 bit (MSB)', '아래 7 bit', '더하는 값'], r.leb.map(function (b, i) {
        return { cells: [String(i), hex2(b), String(b >> 7), bin(b & 0x7f, 7), String((b & 0x7f) * Math.pow(2, 7 * i)) + ' = ' + (b & 0x7f) + ' × 2^' + (7 * i)] };
      }), kit, 'value |= ( leb128_byte & 0x7f ) << ( i × 7 ) — MSB가 0인 바이트에서 끝');
      var ln = [];
      ln.push('최소 바이트 수 ' + lebMinBytes(r.obu.length) + ' — 더 길게 써도 된다(4.11.6 Note: 나중에 채울 자리)');
      ln.push('적합한 값은 (1 << 32) − 1 이하라 5바이트면 충분하다');
      h += list(kit, 'leb128 메모', ln, '');
      h += '<h4>부록 B 바이트열 한 단위</h4>';
      h += bytesHTML(r.stream, function (i) { return i < r.lebLen ? 'bs-b-sc' : i < r.lebLen + r.header.length ? 'bs-b-hdr' : (r.payload.length && i === r.stream.length - 1 && p.trail ? 'bs-b-stop' : ''); }, '부록 B 단위');
      h += legend([['bs-k-sc', '`num_bytes_in_obu`'], ['bs-k-hdr', 'OBU 헤더'], ['bs-k-stop', '끝 바이트(0x80 · 0x40)']].map(function (x) { return [x[0], kit.fmt(x[1])]; }));
      var back = splitAnnexB(r.stream), u = back.units[0], same = u && u.sz === r.obu.length && u.lebLen === r.lebLen && hexs(u.bytes) === hexs(r.obu);
      h += note(kit, '되읽기: 부록 B.2로 다시 떼면 ' + (same ? '같은 OBU(' + u.sz + '바이트, leb128 ' + u.lebLen + '바이트)가 나온다.' : '처음과 다르다 — 확인 필요.'));
      h += obuDetail(r.obu, kit, '되읽은 OBU — ');
      return h + list(kit, '입력', p.herrs, 'warn') + chips(kit, R.pack);
    },
    presets: [
      { label: '짧은 메타데이터 · embedded 층 1', params: {} },
      { label: 'TD — 헤더만, 확장 없이 x 31', params: { type: OBU.OBU_TEMPORAL_DELIMITER, ext: 0, payload: '', trail: 0 } },
      { label: '같은 OBU를 길이 3바이트로', params: { lebLen: 3 } },
      { label: '128바이트 OBU — 길이가 2바이트', params: { type: OBU.OBU_PADDING, ext: 0, payload: range(0, 125).map(function () { return 'AA'; }).join(' '), lebLen: 0 } },
      { label: '전역 OPS — x 31, m 1은 위반', params: { type: OBU.OBU_OPERATING_POINT_SET, ext: 1, m: 1, x: 31, payload: '00' } },
      { label: '1바이트에 담기지 않는 길이', params: { type: OBU.OBU_PADDING, ext: 0, payload: range(0, 200).map(function () { return '11'; }).join(' '), lebLen: 1 } }
    ]
  };
  withDefaults(packEngine);

  /* ---------- 그림 3. OBU 열 묶기 ---------- */

  function unitsHTML(g, items, kit) {
    var h = '<div class="bs-units">';
    g.tus.forEach(function (tu) {
      h += '<div class="bs-cvs bs2-tu"><p class="bs-gh">' + kit.fmt('TU ' + tu.idx + (tu.rap ? ' · 임의 접근점' : '') + (tu.msdm ? ' · MultiStreamDecoderMode 1' : '')) + '</p><div class="bs-row">' +
        chipObu(items[tu.td]) + tu.glob.map(function (i) { return chipObu(items[i]); }).join('') + '</div>';
      tu.xlus.forEach(function (xl) {
        h += '<div class="bs-au"><p class="bs-gh">' + kit.fmt('extended layer unit — x ' + xl.x + (xl.cvs ? ' · 새 CVS' : '') + (xl.ra ? ' · ' + ({ closed: '닫힌', open: '열린', ras: 'RAS' })[xl.ra] + ' 임의 접근' : '') + (xl.oh !== null ? ' · OrderHint ' + xl.oh : '')) + '</p><div class="bs-row">';
        h += xl.head.map(function (i) { return chipObu(items[i]); }).join('');
        xl.fus.forEach(function (f) {
          h += '<div class="bs-pu' + (f.frame.length && /KEY|RAS/.test(items[f.frame[0]].name) ? ' bs-clvss' : '') + '"><p class="bs-gh">' + kit.fmt('m' + f.m + ' t' + f.t + ' · ' + (f.frame.length ? (f.out ? '출력' : '비출력') : '프레임 없음')) + '</p><div class="bs-row">' +
            f.pre.concat(f.frame, f.suf, f.pad).sort(function (a, b) { return a - b; }).map(function (i) { return chipObu(items[i]); }).join('') + '</div></div>';
        });
        h += '</div></div>';
      });
      h += '</div>';
    });
    var stray = items.filter(function (it) { return it.tu === -1; });
    if (stray.length) { h += '<div class="bs-orphan"><p class="bs-gh">TU 밖 (TD 앞)</p><div class="bs-row">' + stray.map(function (it) { return chipObu(it); }).join('') + '</div></div>'; }
    return h + '</div>';
  }

  var unitsEngine = {
    side: true,
    defaults: function () { return { seq: 'TD, SH, MD, CLK oh=0, CLK+ oh=0, MD sfx, TD, TG t2 oh=2, TD, TG t1 oh=1, PAD t1, TD, OLK oh=8, TD, LTG t1 oh=4' }; },
    normalize: function (p) {
      var q = copyP(p), t = parseTokens(p.seq);
      q.items = t.items.slice(0, 60); q.errs = t.errs;
      if (t.items.length > 60) { q.errs.push('OBU는 60개까지만'); }
      q.g = groupUnits(q.items);
      return q;
    },
    controls: function (p) {
      return [{ key: 'seq', label: '복호 순서의 OBU — 유형[+] [@x] [mN] [tN] [oh=N] [n] [sfx] [doh], 쉼표로', type: 'text', value: p.seq,
        note: 'TD SH MFH LCR OPS AS MSDO CI BRT QM FG MD MDG PAD · 프레임 CLK OLK TG LTG SW RAS SEF LSEF TIP LTIP BR. + = 같은 프레임의 다음 타일 그룹, n = 비출력, sfx = suffix 메타데이터, doh = MSDO의 `multistream_doh_constraint_flag` 1' }];
    },
    render: function (p, kit) {
      if (!p.items.length) { return note(kit, 'OBU를 적으세요.') + list(kit, '입력', p.errs, 'warn'); }
      var g = p.g, h = legend(KIND_LEGEND.map(function (x) { return [x[0], esc(x[1])]; }).concat([['bs-k-clvss', '키·RAS 프레임의 frame unit']])) + unitsHTML(g, p.items, kit);
      h += F().gridTable(['TU', '임의 접근점 (7.4.1)', 'extended 층별 과정', 'CVS 시작', 'MultiStreamDecoderMode'], g.tus.map(function (tu) {
        return { cells: [String(tu.idx), tu.rap ? '예' : '—', tu.xlus.map(function (x) { return 'x' + x.x + ': ' + ({ closed: '닫힌(7.4.3)', open: '열린(7.4.4)', ras: 'RAS(7.4.5)', '': '없음' })[x.ra]; }).join(' · ') || '—',
          tu.xlus.filter(function (x) { return x.cvs; }).map(function (x) { return 'x' + x.x; }).join(' · ') || '—', String(tu.msdm)] };
      }), kit, 'TU마다 — 과정은 그 extended layer unit의 첫 frame unit(CLK·OLK)이나 RAS로 정한다');
      h += note(kit, 'extended 층 ' + g.xlayers.join(' · ') + (g.multistream ? ' — 둘 이상이라 multistream' : ' — singlestream'));
      h += list(kit, '순서·구성 위반 (6.2.2 · 7.3)', g.bad, 'bad');
      if (!g.bad.length) { h += note(kit, '7.3의 순서·구성 조건을 모두 지켰다.'); }
      return h + list(kit, '입력', p.errs, 'warn') + chips(kit, R.units);
    },
    presets: [
      { label: 'VVC 카드 그림 3과 같은 흐름 — 키 · 시간 층 · 열린 키', params: {} },
      { label: '비출력 프레임과 SEF', params: { seq: 'TD, SH, CLK oh=0, TD, TG n oh=8, TG oh=4, TD, TG oh=2 t1, TD, SEF oh=8' } },
      { label: 'embedded 층 둘 · CI · FG', params: { seq: 'TD, SH, CI, CLK oh=0, CI m1, FG m1, TG m1 oh=0, TD, TG oh=1, MD m1 t0, TG m1 oh=1' } },
      { label: 'multistream — MSDO와 extended 층 둘', params: { seq: 'TD, MSDO doh, SH @0, CLK @0 oh=0, SH @1, CLK @1 oh=0, TD, TG @0 oh=1, TG @1 oh=1, TD, TG @0 oh=2' } },
      { label: '위반 — 차례가 엉킨 frame unit', params: { seq: 'TD, SH, MFH, CI, CLK oh=0, MD sfx, TG+ oh=0, TD, TG oh=1, CI, TG oh=1' } },
      { label: '위반 — x 내림차순 · 전역 OBU가 뒤에', params: { seq: 'TD, SH @1, CLK @1 oh=0, SH @0, CLK @0 oh=0, LCR @31' } },
      { label: '위반 — leading과 regular 섞임 · TD 없이 시작', params: { seq: 'SH, CLK oh=0, TD, OLK oh=8, LTG oh=8, TG oh=8' } }
    ]
  };
  withDefaults(unitsEngine);

  /* ---------- 그림 4. 헤더 참조 사슬과 활성화 ---------- */

  var chainEngine = {
    side: true,
    defaults: function () { return { seq: 'TD, LCR @31 g=2 xmap=0, SH0 #a tl=1 lcr=2, CLK >0, TD, MFH1 >0 t1, TG ^1 t1, TD, SH3 #c, TG >0, TD, LCR @31 g=2 xmap=0, SH0 #a tl=1 lcr=2, OLK >0, TD, TG ^1 t1', pick: 0 }; },
    normalize: function (p) {
      var q = copyP(p), t = parseTokens(p.seq);
      q.items = t.items.slice(0, 50); q.errs = t.errs;
      q.res = chain(q.items);
      q.pick = clip3(0, Math.max(0, q.res.frames.length - 1), Math.round(Number(p.pick)) || 0);
      return q;
    },
    controls: function (p) {
      return [
        { key: 'seq', label: 'OBU 열 — SHid #내용 tl= ml= lcr=, MFHid >SH, LCR @31 g= xmap=, LCR l= g=, 프레임 >SH 또는 ^MFH, TD', type: 'text', value: p.seq,
          note: '그림 3과 같은 꼴 — `obu_tlayer_id`는 tN, `obu_mlayer_id`는 mN' },
        { key: 'pick', label: '사슬을 칠할 프레임', value: p.pick, options: p.res.frames.map(function (f, k) { return { value: k, label: '프레임 ' + k + ' — #' + f.k + ' ' + label(f.it) }; }) }
      ];
    },
    render: function (p, kit) {
      var res = p.res, items = p.items, f = res.frames[p.pick], h = '';
      if (!items.length) { return note(kit, 'OBU를 적으세요.'); }
      var role = {};
      if (f) { role[f.k] = ' bs-sel'; if (f.mfh) { role[f.mfh.k] = ' bs2-r-mfh'; } if (f.sh) { role[f.sh.k] = ' bs2-r-sh'; } if (f.lcr) { role[f.lcr.rec.k] = ' bs2-r-lcr'; } }
      h += '<div class="bs-row bs2-line">' + items.map(function (it) { return chipObu(it, role[it.k] || ''); }).join('') + '</div>';
      h += legend([['bs-k-sel', '고른 프레임'], ['bs2-k-mfh', 'MFH (`cur_mfh_id`)'], ['bs2-k-sh', '불러온 시퀀스 헤더'], ['bs2-k-lcr', '활성화한 LCR']].map(function (x) { return [x[0], kit.fmt(x[1])]; }));
      h += F().gridTable(['프레임', 'OBU', '`cur_mfh_id`', '시퀀스 헤더', 'LCR 활성화', 'startCVS'], res.frames.map(function (fr, k) {
        if (fr.copy) { return { cells: [String(k), '#' + fr.k + ' ' + label(fr.it), '—', '`frame_header_copy( )` — 첫 타일 그룹의 헤더를 bit 그대로', '—', '—'], on: k === p.pick }; }
        return { cells: [String(k), '#' + fr.k + ' ' + label(fr.it) + (fr.it.t || fr.it.m ? ' m' + fr.it.m + ' t' + fr.it.t : ''), String(fr.cur) + (fr.mfh ? ' → MFH #' + fr.mfh.k : ''),
          fr.sh ? '#' + fr.sh.k + ' id ' + fr.sh.id + (fr.sh.tag ? ' (' + fr.sh.tag + ')' : '') : (fr.sid === null ? '—' : 'id ' + fr.sid + ' 없음'),
          fr.lcr ? fr.lcr.kind + ' #' + fr.lcr.rec.k : (/KEY/.test(fr.it.name) ? (fr.sh && fr.sh.lcr ? '없음' : '`seq_lcr_id` 0') : '키 프레임 아님'), fr.startCVS ? '1' : '0'], on: k === p.pick };
      }), kit, '프레임마다 — 5.18.2의 frame_header_info( ) 머리를 따라감');
      h += list(kit, '위반 (5.18.2 · 6.17.2 · 7.3.6 · 7.3.8)', res.bad, 'bad') + list(kit, '임의 접근 때 (7.3.8.1)', res.warn, 'warn') + list(kit, '참고', res.notes, '');
      if (!res.bad.length) { h += note(kit, '불러오기·활성화 조건을 모두 지켰다.'); }
      return h + list(kit, '입력', p.errs, 'warn') + chips(kit, R.chain);
    },
    presets: [
      { label: '전역 LCR · MFH · 다른 id 시퀀스 헤더', params: {} },
      { label: 'CVS 안에서 활성 시퀀스 헤더 내용 바꿈 — 위반', params: { seq: 'TD, SH0 #a, CLK >0, TD, SH0 #b, TG >0', pick: 1 } },
      { label: 'CVS 안에서 다른 id 불러옴 — 위반', params: { seq: 'TD, SH0 #a, SH1 #b, CLK >0, TD, TG >1', pick: 1 } },
      { label: '새 CLK로 시퀀스 헤더 바꾸기', params: { seq: 'TD, SH0 #a, CLK >0, TD, SH1 #b, CLK >1, TD, TG >1', pick: 2 } },
      { label: '새 CVS의 TU에서 같은 id 내용 바꾸기', params: { seq: 'TD, SH0 #a, CLK >0, TD, SH0 #b, CLK >0, TD, TG >0', pick: 2 } },
      { label: 'LCR이 시퀀스 헤더 뒤 — 위반', params: { seq: 'TD, SH0 lcr=1, LCR @31 g=1 xmap=0, CLK >0', pick: 0 } },
      { label: '지역 LCR이 전역보다 먼저 · MFH 층 의존 위반', params: { seq: 'TD, LCR @31 g=1 xmap=0, LCR l=1 g=1, SH0 tl=1 ml=1 lcr=1, CLK >0, MFH2 >0 m1 t1, TD, TG ^2 m0 t0', pick: 1 } },
      { label: '임의 접근점에 시퀀스 헤더 없음', params: { seq: 'TD, SH0, CLK >0, TD, TG >0, TD, OLK >0, TD, RAS >0', pick: 2 } },
      { label: 'bridge는 cur_mfh_id를 읽지 않음', params: { seq: 'TD, SH0, MFH1 >0, CLK >0, TD, BR ^1 >0, TG ^1', pick: 1 } }
    ]
  };
  withDefaults(chainEngine);

  /* ---------- 그림 5. 층 의존 맵과 동작점 추출 ---------- */

  function parseDep(text) {
    var s = String(text || '').trim();
    if (!s) { return null; }
    var o = {};
    s.split(/[;\s]+/).forEach(function (w) { var m = /^(\d+):([\d,]*)$/.exec(w); if (m) { o[Number(m[1])] = m[2].split(',').filter(function (x) { return x !== ''; }).map(Number); } });
    return o;
  }
  function matHTML(rows, cols, cell, kit, cap, rh, ch) {
    return '<div class="bs2-mat">' + F().gridTable([rh + ' / ' + ch].concat(cols.map(String)), rows.map(function (r) { return { cells: [String(r)].concat(cols.map(function (c) { return cell(r, c) ? '1' : '·'; })) }; }), kit, cap) + '</div>';
  }

  var layerEngine = {
    side: true,
    defaults: function () { return { ml: 2, tl: 2, mdep: '', tdep: '', tids: '0,2,1,2,0,2,1,2', keys: '0,4', fg: 1, keepM: '', keepT: '' }; },
    normalize: function (p) {
      var q = copyP(p);
      q.ml = pick1(p.ml, [0, 1, 2, 3]); q.tl = pick1(p.tl, [0, 1, 2, 3]); q.fg = yn(p.fg);
      q.mdepO = q.ml > 0 ? parseDep(p.mdep) : null; q.tdepO = q.tl > 0 ? parseDep(p.tdep) : null;
      q.tidsArr = String(p.tids).split(/[,\s]+/).filter(function (s) { return s !== ''; }).map(function (s) { return clip3(0, q.tl, Math.round(Number(s)) || 0); }).slice(0, 12);
      if (!q.tidsArr.length) { q.tidsArr = [0]; }
      q.keysArr = String(p.keys).split(/[,\s]+/).filter(function (s) { return s !== ''; }).map(Number);
      if (q.keysArr.indexOf(0) < 0) { q.keysArr.unshift(0); }
      q.d = depMaps({ ml: q.ml, tl: q.tl, mdep: q.mdepO, tdep: q.tdepO });
      var km = String(p.keepM || '').split(/[,\s]+/).filter(function (s) { return s !== ''; }).map(Number).filter(function (v) { return v >= 0 && v <= 7; });
      var kt = parseDep(p.keepT) || {};
      q.sel = km.length ? { mmap: km.reduce(function (a, v) { return a | (1 << v); }, 0), tmap: {} } : null;  // eslint-disable-line no-bitwise
      if (q.sel) { km.forEach(function (m) { var ts = kt[m] || range(0, q.tl); q.sel.tmap[m] = ts.reduce(function (a, v) { return a | (1 << clip3(0, 3, v)); }, 0); }); }  // eslint-disable-line no-bitwise
      q.obus = modelStream({ ml: q.ml, tids: q.tidsArr, keys: q.keysArr, fg: q.fg });
      q.ext = extract(q.obus, retentionFrom(0, q.sel));
      return q;
    },
    controls: function (p) {
      return [
        { key: 'ml', label: '`max_mlayer_id`', value: p.ml, options: opts([0, 1, 2, 3]), group: '시퀀스 헤더 (5.4.1)' },
        { key: 'tl', label: '`max_tlayer_id`', value: p.tl, options: opts([0, 1, 2, 3]) },
        { key: 'mdep', label: '`mlayer_dependency_map` — 층:참조,… (비우면 present_flag 0)', type: 'text', value: p.mdep, note: '층 c마다 c부터 0까지 읽는다 — 적은 참조만 1' },
        { key: 'tdep', label: '`tlayer_dependency_map` — 시간 층:참조,… (embedded 층 0의 값을 모두가 씀)', type: 'text', value: p.tdep },
        { key: 'tids', label: 'TU마다 `obu_tlayer_id`', type: 'text', value: p.tids, group: '모형 비트스트림' },
        { key: 'keys', label: '키 프레임 TU (첫 TU는 CLK, 나머지 OLK)', type: 'text', value: p.keys },
        { key: 'fg', label: '가장 높은 embedded 층에 FG OBU', value: p.fg, options: YN },
        { key: 'keepM', label: '`ops_mlayer_map`의 층 — 쉼표로 (비우면 모두 남김)', type: 'text', value: p.keepM, group: '지역 동작점 (5.11.5 · F.3)' },
        { key: 'keepT', label: '`ops_tlayer_map` — 층:시간 층,… (적지 않은 층은 모두)', type: 'text', value: p.keepT }
      ];
    },
    render: function (p, kit) {
      var d = p.d, ms = range(0, p.ml), ts = range(0, p.tl), h = '<h4>층 의존 맵 (5.4.1)</h4>';
      h += '<div class="bs2-mats">' + matHTML(ms, ms, function (r, c) { return d.M[r][c]; }, kit, 'MLayerDependencyMap[ 층 ][ 참조 층 ]', '층', '참조') +
        matHTML(ms, ms, function (r, c) { return d.P[r][c]; }, kit, 'MLayerPresenceMap[ 층 ][ 층 ] — 의존을 따라간 닫힘', '층', '층') +
        matHTML(ts, ts, function (r, c) { return d.Tm[0][r][c]; }, kit, 'TLayerDependencyMap[ 0 ][ 시간 층 ][ 참조 ]', 't', '참조') + '</div>';
      h += '<h4>' + kit.fmt('동작점 추출 (F.3.2) — ' + (p.sel ? '`ops_mlayer_map` {' + bitsOf(p.sel.mmap, 8).join(', ') + '}' : '모두 남김')) + '</h4>';
      var rows = [['TD·전역', function (b) { return b.type === OBU.OBU_TEMPORAL_DELIMITER; }]].concat(ms.map(function (m) { return ['m' + m, function (b) { return b.type !== OBU.OBU_TEMPORAL_DELIMITER && b.m === m; }]; }));
      h += F().gridTable([''].concat(p.tidsArr.map(function (t, a) { return 'TU ' + a; })), rows.map(function (rw) {
        return { cells: [rw[0]].concat(p.tidsArr.map(function (t, a) {
          return p.ext.filter(function (e) { return e.b.tu === a && rw[1](e.b); }).map(function (e) {
            return '<span class="bs-x ' + kindCls(e.b.type) + (e.kept ? '' : ' bs-gone') + (e.step === 'keep-hls' ? ' bs2-hls' : '') + '">' + esc(e.b.name) + '<sub>t' + e.b.t + '</sub></span>';
          }).join('');
        })) };
      }), { fmt: function (s) { return s; } }, null).replace('<table class="xf-grid', '<table class="xf-grid bs-grid');
      h += legend([['bs-k-gone', '지움'], ['bs2-k-hls', 'm0·t0이라 남긴 SH·OPS (F.3.3)']].map(function (x) { return [x[0], kit.fmt(x[1])]; }));
      var kept = p.ext.filter(function (e) { return e.kept; }), mset = {};
      kept.forEach(function (e) { if (e.b.type !== OBU.OBU_TEMPORAL_DELIMITER) { mset[e.b.m] = 1; } });
      var lines = ['남은 OBU ' + kept.length + ' / ' + p.ext.length + ' — 지운 것: 층 밖 ' + p.ext.filter(function (e) { return e.step === 'drop'; }).length + '개'];
      lines.push('남은 OBU의 서로 다른 `obu_mlayer_id` ' + Object.keys(mset).length + '개 {' + Object.keys(mset).join(', ') + '} — SeqMaxMlayerCnt 셈은 층 종속이 아닌 OBU도 센다(6.4.1 Note)');
      var miss = [];
      if (p.sel) {
        bitsOf(p.sel.mmap, 8).forEach(function (m) {
          if (m > p.ml) { return; }
          ms.forEach(function (k) { if (k !== m && d.M[m][k] && !((p.sel.mmap >> k) & 1)) { miss.push('m' + m + '는 MLayerDependencyMap에서 m' + k + '에 1인데 m' + k + '를 남기지 않았다'); } });  // eslint-disable-line no-bitwise
          ts.forEach(function (t) {
            if (!((p.sel.tmap[m] >> t) & 1)) { return; }  // eslint-disable-line no-bitwise
            ts.forEach(function (r2) { if (r2 !== t && d.Tm[m][t][r2] && !((p.sel.tmap[m] >> r2) & 1)) { miss.push('m' + m + ' t' + t + '는 TLayerDependencyMap에서 t' + r2 + '에 1인데 t' + r2 + '를 남기지 않았다'); } });  // eslint-disable-line no-bitwise
          });
        });
      }
      h += list(kit, '추출 결과', lines, '') + list(kit, '맵을 읽은 관찰 — F.3.2는 이것을 보지 않는다', miss, 'warn');
      return h + chips(kit, R.layer);
    },
    presets: [
      { label: 'embedded 층 셋 · 시간 층 셋 · 모두 남김', params: {} },
      { label: 'VVC 카드 그림 5와 같은 층·시간 구조 — 층 0←1←2, 시간 층 0·2·1·2', params: { mdep: '1:1,0 2:2,1', keepM: '0,1,2' } },
      { label: '층 0·1 · 시간 층 t ≤ 1', params: { mdep: '1:1,0 2:2,1', keepM: '0,1', keepT: '0:0,1 1:0,1' } },
      { label: 'm1만 남김 — SH·OPS는 m0이라 남음', params: { ml: 1, keepM: '1', fg: 0 } },
      { label: '시간 층 t ≤ 0만', params: { keepM: '0,1,2', keepT: '0:0 1:0 2:0' } },
      { label: '시간 층 2는 0만 참조 — 맵을 적어 보냄', params: { tdep: '1:1,0 2:2,0', keepM: '0', keepT: '0:0,2' } },
      { label: '층 2가 0을 건너뜀 — PresenceMap', params: { ml: 3, tl: 1, tids: '0,1,0,1', keys: '0', mdep: '1:1,0 2:2,1 3:3,2', fg: 0 } }
    ]
  };
  withDefaults(layerEngine);

  /* ---------- 한눈에 — 복호기가 OBU 열을 읽는 차례 ---------- */

  function flowHTML(kit) {
    var f = kit.fmt;
    function step(no, name, cond, io) {
      return '<li class="lf-step"><div class="lf-sh"><span class="ov-no" aria-hidden="true">' + no + '</span><span class="lf-sn">' + f(name) + '</span>' +
        (cond ? '<span class="lf-cond">' + f(cond) + '</span>' : '') + '</div><div class="lf-io">' + f(io) + '</div></li>';
    }
    return '<div class="lf-chain" id="fig-flow"><h3 class="subhead">OBU 열에서 프레임까지 — 복호기가 비트스트림을 읽는 차례</h3>' +
      '<p class="sub-lead">' + f('부록 B, 5.2, 7.1·7.3·7.6, 5.18이 적은 단계를 한 줄로 늘어놓았다. 컨테이너가 OBU와 크기를 직접 주면 1단계가 없다.') + '</p>' +
      '<ol class="lf-steps-flow">' +
      step('0', '동작점 고르고 추출 (부록 F, 참고)', '고를 때만', 'OPS로 남길 extended·embedded·시간 층을 정하고 retentionMap 밖 OBU를 지움 — 고르지 않으면 모두 복호') +
      step('1', '길이로 OBU 떼기 (부록 B.2)', '길이 구분 꼴', '`num_bytes_in_obu` leb128을 읽고 그만큼을 `open_bitstream_unit( sz )`에 넘김 — start code도 에뮬레이션 방지도 없다') +
      step('2', '헤더와 층 문맥 (5.2.1 · 7.6)', 'OBU마다', '`obu_header( )`를 읽고 obuPayloadSize = sz − 1 − 확장 플래그, load_xlayer_context로 그 extended 층의 복호기 상태를 불러옴(전역 31 제외)') +
      step('3', '유형별 구문과 끝 비트 (5.3~5.20)', 'OBU마다', '`obu_type`의 구문을 읽고, 산술 복호가 아니면 (확장 가능 유형은 `obu_extension_flag` 뒤) `trailing_bits( )`로 끝냄 — 예약 유형은 무시') +
      step('4', 'TU 경계 (5.5 · 7.3.7)', 'TD마다', 'TD가 SeenFrameHeader·QmProtected를 지우고 FirstPictureInTU = 1 — 그 뒤 첫 프레임 헤더가 TU의 첫 프레임') +
      step('5', '헤더 사슬 (5.18.2)', '프레임 헤더마다', '`cur_mfh_id`(0이면 `seq_header_id_in_frame_header`)로 시퀀스 헤더를 불러오고, 키 프레임이면 `seq_lcr_id`로 LCR 활성화, TU 첫 프레임인 CLK면 새 CVS') +
      step('6', '프레임 복호 (5.19 · 5.20 · 7.2)', '프레임마다', '타일 그룹을 차례로 복호하고 마지막 타일 뒤(헤더만인 OBU는 헤더 직후) decode_frame_wrapup — 슬롯 갱신과 출력은 참조 프레임 카드') +
      step('7', '끝 (7.1)', '모든 OBU 뒤', 'flush_implicit_output_frames( 0 )로 남은 implicit 출력 프레임을 내보냄') +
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
    engines: { obu: obuEngine, pack: packEngine, units: unitsEngine, chain: chainEngine, layer: layerEngine },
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
        section('fig-obu', '길이 구분 바이트열·OBU 풀이기', f('16진 바이트를 넣으면 부록 B.2대로 leb128 길이를 읽어 OBU를 떼고, 고른 OBU의 헤더를 필드로 나누고(5.2.2 — 확장이 없으면 추론), 6.2.2의 층 id 조건을 보고, 유형별 구문을 앞에서부터 읽어 끝 비트(`obu_extension_flag`·`trailing_bits( )`)가 제자리인지 봅니다.')) +
        section('fig-pack', 'OBU 싸기 — 헤더와 leb128 길이', f('유형·층 id·페이로드를 고르면 헤더 1~2바이트를 만들고, OBU 길이를 고른 바이트 수의 leb128로 적어 부록 B 한 단위를 만든 뒤, 그림 1의 풀이기로 되읽어 같은지 봅니다.')) +
        section('fig-units', 'OBU 열을 TU · extended layer unit · frame unit으로 묶기', f('복호 순서의 OBU를 꼬리표로 적으면 TD로 TU를 가르고(7.3.7), `obu_xlayer_id`로 extended layer unit을, 프레임 OBU와 그 앞뒤 OBU로 frame unit을 묶어(7.3.3~7.3.6) 순서·구성 조건을 검사하고, TU마다 임의 접근점과 과정(7.4.1)을 정합니다.')) +
        section('fig-chain', '헤더 참조 사슬과 활성화', f('같은 꼴로 적은 OBU 열에서 프레임마다 `cur_mfh_id` → MFH → `mfh_seq_header_id` 또는 `seq_header_id_in_frame_header` → 시퀀스 헤더 → (키 프레임이면) `seq_lcr_id` → LCR을 따라가고, CVS 동안 활성 시퀀스 헤더가 하나인지(7.3.6)와 임의 접근점의 가용성(7.3.8)을 봅니다.')) +
        section('fig-layer', '층 의존 맵과 동작점 추출', f('시퀀스 헤더의 층 수와 의존 맵 구문을 고르면 5.4.1의 반복문 그대로 MLayerDependencyMap·TLayerDependencyMap·MLayerPresenceMap을 만들고, 지역 동작점 하나를 골라 F.3.2로 모형 비트스트림의 OBU를 거릅니다.'));
      var m = host.querySelectorAll('.xf-mount');
      var P = window.InterFig.panel;
      return { obu: P(m[0], obuEngine, kit), pack: P(m[1], packEngine, kit), units: P(m[2], unitsEngine, kit), chain: P(m[3], chainEngine, kit), layer: P(m[4], layerEngine, kit) };
    }
  };
})();
