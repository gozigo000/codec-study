/* AV2 분할 그림 엔진 — superblock에서 decode_partition을 재귀로 부르는 규칙.
   근거(AV2 v1.0.0): 자식 위치와 hasChroma·chromaOffset 전달은 5.20.3.1 decode_partition,
   허용 판정·구문 순서는 5.20.3.2 read_partition과 그 아래 함수(is_partition_allowed 등), 블록 크기 번호는 6.19.3.1 표 6.22,
   Subsampled_Size는 5.20.7.26. 자식 크기와 블록 기하 값은 규격 9.2절이 header 파일로 가리키는 첨부 표
   (all_tables.h — partition_subsize.h·h_partition_midsize.h·num_4x4_blocks_wide/high.h·mi_width/height_log2.h)를
   옮긴 아래 상수에서 읽는다. 그림은 TreeType SHARED_PART(enable_sdp = 0 또는 SDP가 시작되지 않는 경우),
   4:2:0(SubsamplingX = SubsamplingY = 1, NumPlanes 3), bru_mode BRU_ACTIVE로 계산한다. 좌표는 superblock 왼쪽 위가 원점이다.
   DOM을 쓰지 않아 node에서도 돈다. */
(function () {
  'use strict';

  /* ---------- 첨부 표 (all_tables.h) — 배열 순서는 BLOCK_SIZES 순서(BLOCK_4X4 = 0 … BLOCK_64X8 = 28) ---------- */

  // num_4x4_blocks_wide.h · num_4x4_blocks_high.h (L25834 · L25822) — 4샘플 단위 너비·높이
  var NUM_4X4_WIDE = [1, 1, 2, 2, 2, 4, 4, 4, 8, 8, 8, 16, 16, 16, 32, 32, 32, 64, 64, 1, 4, 2, 8, 4, 16, 1, 8, 2, 16];
  var NUM_4X4_HIGH = [1, 2, 1, 2, 4, 2, 4, 8, 4, 8, 16, 8, 16, 32, 16, 32, 64, 32, 64, 4, 1, 8, 2, 16, 4, 8, 1, 16, 2];
  // mi_width_log2.h · mi_height_log2.h (L25777 · L25765)
  var MI_WIDTH_LOG2 = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 0, 2, 1, 3, 2, 4, 0, 3, 1, 4];
  var MI_HEIGHT_LOG2 = [0, 1, 0, 1, 2, 1, 2, 3, 2, 3, 4, 3, 4, 5, 4, 5, 6, 5, 6, 2, 0, 3, 1, 4, 2, 3, 0, 4, 1];

  // partition_subsize.h (L25902) — Partition_Subsize[ EXT_PARTITION_TYPES ][ BLOCK_SIZES ]. '-'는 BLOCK_INVALID.
  var PARTITION_SUBSIZE_SRC = [
    /* PARTITION_NONE */ ['4X4', '4X8', '8X4', '8X8', '8X16', '16X8', '16X16', '16X32', '32X16', '32X32', '32X64', '64X32', '64X64', '64X128',
      '128X64', '128X128', '128X256', '256X128', '256X256', '4X16', '16X4', '8X32', '32X8', '16X64', '64X16', '4X32', '32X4', '8X64', '64X8'],
    /* PARTITION_HORZ */ ['-', '4X4', '-', '8X4', '8X8', '16X4', '16X8', '16X16', '32X8', '32X16', '32X32', '64X16', '64X32', '64X64',
      '-', '128X64', '128X128', '-', '256X128', '4X8', '-', '8X16', '32X4', '16X32', '64X8', '-', '-', '-', '-'],
    /* PARTITION_VERT */ ['-', '-', '4X4', '4X8', '4X16', '8X8', '8X16', '8X32', '16X16', '16X32', '16X64', '32X32', '32X64', '-',
      '64X64', '64X128', '-', '128X128', '128X256', '-', '8X4', '4X32', '16X8', '8X64', '32X16', '-', '-', '-', '-'],
    /* PARTITION_HORZ_3 */ ['-', '-', '-', '-', '8X4', '-', '16X4', '16X8', '32X4', '32X8', '32X16', '64X8', '64X16', '-',
      '-', '-', '-', '-', '-', '-', '-', '8X8', '-', '16X16', '-', '-', '-', '-', '-'],
    /* PARTITION_VERT_3 */ ['-', '-', '-', '-', '-', '4X8', '4X16', '4X32', '8X16', '8X32', '8X64', '16X32', '16X64', '-',
      '-', '-', '-', '-', '-', '-', '-', '-', '8X8', '-', '16X16', '-', '-', '-', '-'],
    /* PARTITION_HORZ_4A */ ['-', '-', '-', '-', '-', '-', '-', '16X4', '-', '32X4', '32X8', '-', '64X8', '-',
      '-', '-', '-', '-', '-', '-', '-', '8X4', '-', '16X8', '-', '-', '-', '-', '-'],
    /* PARTITION_HORZ_4B */ ['-', '-', '-', '-', '-', '-', '-', '16X4', '-', '32X4', '32X8', '-', '64X8', '-',
      '-', '-', '-', '-', '-', '-', '-', '8X4', '-', '16X8', '-', '-', '-', '-', '-'],
    /* PARTITION_VERT_4A */ ['-', '-', '-', '-', '-', '-', '-', '-', '4X16', '4X32', '-', '8X32', '8X64', '-',
      '-', '-', '-', '-', '-', '-', '-', '-', '4X8', '-', '8X16', '-', '-', '-', '-'],
    /* PARTITION_VERT_4B */ ['-', '-', '-', '-', '-', '-', '-', '-', '4X16', '4X32', '-', '8X32', '8X64', '-',
      '-', '-', '-', '-', '-', '-', '-', '-', '4X8', '-', '8X16', '-', '-', '-', '-'],
    /* PARTITION_SPLIT */ ['-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-',
      '-', '64X64', '-', '-', '128X128', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-']
  ];
  // h_partition_midsize.h (L20710) — H_Partition_Midsize[ BLOCK_SIZES ]: HORZ_3·VERT_3 가운데 두 조각의 크기
  var H_PARTITION_MIDSIZE_SRC = ['-', '-', '-', '-', '4X8', '8X4', '8X8', '8X16', '16X8', '16X16', '16X32', '32X16', '32X32', '-',
    '-', '-', '-', '-', '-', '-', '-', '4X16', '16X4', '8X32', '32X8', '-', '-', '-', '-'];

  // 블록 크기 번호 ↔ 너비·높이(샘플). 너비 = 4 × Num_4x4_Blocks_Wide (9.2절의 Block_Width 정의).
  var NB = NUM_4X4_WIDE.length;
  var BS = [];
  for (var bi = 0; bi < NB; bi++) { BS.push([4 * NUM_4X4_WIDE[bi], 4 * NUM_4X4_HIGH[bi]]); }
  var BLOCK_INVALID = NB;
  var BLOCK_4X32 = 25;
  function bidx(w, h) {
    for (var i = 0; i < BS.length; i++) { if (BS[i][0] === w && BS[i][1] === h) { return i; } }
    return BLOCK_INVALID;
  }
  function bname(i) { return i === BLOCK_INVALID ? 'BLOCK_INVALID' : 'BLOCK_' + BS[i][0] + 'X' + BS[i][1]; }
  function fromName(s) {
    if (s === '-') { return BLOCK_INVALID; }
    var m = /^(\d+)X(\d+)$/.exec(s);
    var i = bidx(+m[1], +m[2]);
    if (i === BLOCK_INVALID) { throw new Error('표 6.22에 없는 크기: ' + s); }
    return i;
  }
  var PARTITION_SUBSIZE = PARTITION_SUBSIZE_SRC.map(function (row) { return row.map(fromName); });
  var H_PARTITION_MIDSIZE = H_PARTITION_MIDSIZE_SRC.map(fromName);

  // Subsampled_Size[ x ][ 1 ][ 1 ] (4:2:0) — 5.20.7.26 표의 넷째 열. 이 열에는 BLOCK_INVALID가 없다.
  var SUB420 = ['4X4', '4X4', '4X4', '4X4', '4X8', '8X4', '8X8', '8X16', '16X8', '16X16', '16X32', '32X16', '32X32', '32X64',
    '64X32', '64X64', '64X128', '128X64', '128X128', '4X8', '8X4', '8X16', '16X8', '8X32', '32X8', '4X16', '16X4', '4X32', '32X4'];

  var P = ['PARTITION_NONE', 'PARTITION_HORZ', 'PARTITION_VERT', 'PARTITION_HORZ_3', 'PARTITION_VERT_3',
    'PARTITION_HORZ_4A', 'PARTITION_HORZ_4B', 'PARTITION_VERT_4A', 'PARTITION_VERT_4B', 'PARTITION_SPLIT'];
  var NONE = 0, HORZ = 1, VERT = 2, HORZ_3 = 3, VERT_3 = 4, HORZ_4A = 5, HORZ_4B = 6, VERT_4A = 7, VERT_4B = 8, SPLIT = 9;
  var LABEL = {
    PARTITION_NONE: '분할 안 함 — PARTITION_NONE',
    PARTITION_HORZ: '가로 2분할 — PARTITION_HORZ',
    PARTITION_VERT: '세로 2분할 — PARTITION_VERT',
    PARTITION_HORZ_3: '1:2:1 + 가운데 세로 분할 — PARTITION_HORZ_3',
    PARTITION_VERT_3: '1:2:1 + 가운데 가로 분할 — PARTITION_VERT_3',
    PARTITION_HORZ_4A: '가로 1:2:4:1 — PARTITION_HORZ_4A',
    PARTITION_HORZ_4B: '가로 1:4:2:1 — PARTITION_HORZ_4B',
    PARTITION_VERT_4A: '세로 1:2:4:1 — PARTITION_VERT_4A',
    PARTITION_VERT_4B: '세로 1:4:2:1 — PARTITION_VERT_4B',
    PARTITION_SPLIT: '정사각 4분할 — PARTITION_SPLIT'
  };
  var RECT_HORZ = 0, RECT_VERT = 1, RECT_INVALID = 2;
  var RECT_NAME = ['RECT_HORZ', 'RECT_VERT', 'RECT_INVALID'];
  var HORZ_FAMILY = [HORZ, HORZ_3, HORZ_4A, HORZ_4B];
  var VERT_FAMILY = [VERT, VERT_3, VERT_4A, VERT_4B];
  // Rect_Part_Table[ do_ext_partition ][ do_uneven_4way_partition ][ uneven_4way_partition_type ][ rectType ] — 5.20.3.2
  var RECT_PART_TABLE = [[[[HORZ, VERT], [HORZ, VERT]], [[HORZ, VERT], [HORZ, VERT]]],
    [[[HORZ_3, VERT_3], [HORZ_3, VERT_3]], [[HORZ_4A, VERT_4A], [HORZ_4B, VERT_4B]]]];

  /* ---------- 자식 블록 — decode_partition의 호출 순서·위치·크기 그대로 ---------- */

  function subsize(p, b) { return PARTITION_SUBSIZE[p][b]; }

  // 반환: [{dr, dc, size}] (행·열 오프셋은 4×4 단위, size는 블록 크기 번호). subSize가 BLOCK_INVALID면 null.
  function layout(p, b) {
    var sub = PARTITION_SUBSIZE[p][b];
    if (sub === BLOCK_INVALID) { return null; }
    var w4 = NUM_4X4_WIDE[b], h4 = NUM_4X4_HIGH[b];
    var hw = w4 >> 1, hh = h4 >> 1; // halfBlock4x4wide, halfBlock4x4high
    var mid = H_PARTITION_MIDSIZE[b], big, med;
    switch (p) {
      case NONE: return [{ dr: 0, dc: 0, size: sub }];
      case HORZ: return [{ dr: 0, dc: 0, size: sub }, { dr: hh, dc: 0, size: sub }];
      case VERT: return [{ dr: 0, dc: 0, size: sub }, { dr: 0, dc: hw, size: sub }];
      case HORZ_3: return [{ dr: 0, dc: 0, size: sub }, { dr: hh >> 1, dc: 0, size: mid },
        { dr: hh >> 1, dc: hw, size: mid }, { dr: 3 * (hh >> 1), dc: 0, size: sub }];
      case HORZ_4A:
        big = PARTITION_SUBSIZE[HORZ][b]; med = PARTITION_SUBSIZE[HORZ][big];
        return [{ dr: 0, dc: 0, size: sub }, { dr: h4 >> 3, dc: 0, size: med },
          { dr: 3 * (h4 >> 3), dc: 0, size: big }, { dr: 7 * (h4 >> 3), dc: 0, size: sub }];
      case HORZ_4B:
        big = PARTITION_SUBSIZE[HORZ][b]; med = PARTITION_SUBSIZE[HORZ][big];
        return [{ dr: 0, dc: 0, size: sub }, { dr: h4 >> 3, dc: 0, size: big },
          { dr: 5 * (h4 >> 3), dc: 0, size: med }, { dr: 7 * (h4 >> 3), dc: 0, size: sub }];
      case VERT_4A:
        big = PARTITION_SUBSIZE[VERT][b]; med = PARTITION_SUBSIZE[VERT][big];
        return [{ dr: 0, dc: 0, size: sub }, { dr: 0, dc: w4 >> 3, size: med },
          { dr: 0, dc: 3 * (w4 >> 3), size: big }, { dr: 0, dc: 7 * (w4 >> 3), size: sub }];
      case VERT_4B:
        big = PARTITION_SUBSIZE[VERT][b]; med = PARTITION_SUBSIZE[VERT][big];
        return [{ dr: 0, dc: 0, size: sub }, { dr: 0, dc: w4 >> 3, size: big },
          { dr: 0, dc: 5 * (w4 >> 3), size: med }, { dr: 0, dc: 7 * (w4 >> 3), size: sub }];
      case SPLIT: return [{ dr: 0, dc: 0, size: sub }, { dr: 0, dc: hw, size: sub },
        { dr: hh, dc: 0, size: sub }, { dr: hh, dc: hw, size: sub }];
      default: // PARTITION_VERT_3 — 의사코드의 마지막 else 갈래
        return [{ dr: 0, dc: 0, size: sub }, { dr: 0, dc: hw >> 1, size: mid },
          { dr: hh, dc: hw >> 1, size: mid }, { dr: 0, dc: 3 * (hw >> 1), size: sub }];
    }
  }

  /* ---------- 5.20.3.2 의 함수들 ---------- */

  function rectImplied(b) {
    var n = bname(b);
    if (n === 'BLOCK_4X8' || n === 'BLOCK_64X128' || n === 'BLOCK_128X256' || n === 'BLOCK_4X16') { return RECT_HORZ; }
    if (n === 'BLOCK_8X4' || n === 'BLOCK_128X64' || n === 'BLOCK_256X128' || n === 'BLOCK_16X4') { return RECT_VERT; }
    return RECT_INVALID; // TreeType CHROMA_PART 갈래는 SHARED_PART 그림에서 오지 않는다.
  }

  // is_chroma_offset_for_subsize — SubsamplingX·SubsamplingY가 1이라 두 조건 모두 본다.
  function chromaOffsetForSub(sb) {
    if (MI_HEIGHT_LOG2[sb] === 0) { return 1; }
    if (MI_WIDTH_LOG2[sb] === 0) { return 1; }
    return 0;
  }
  // is_chroma_offset_for_partition — is_partition_allowed는 subSize가 BLOCK_INVALID인 유형을 먼저 거절하므로
  // 여기에 오는 subSize·H_Partition_Midsize는 유효한 크기다.
  function chromaOffsetForPart(p, b) {
    if (chromaOffsetForSub(PARTITION_SUBSIZE[p][b])) { return 1; }
    if (p === HORZ_3) {
      var middleChroma = bname(b) === 'BLOCK_8X32'; // && SubsamplingX
      if (!middleChroma && chromaOffsetForSub(H_PARTITION_MIDSIZE[b])) { return 1; }
    }
    return 0;
  }

  // is_partition_allowed — 검사 순서도 의사코드 그대로. 거절이면 이유, 허용이면 null.
  function isAllowed(n, p, prm) {
    var b = bidx(n.w, n.h);
    var sub = PARTITION_SUBSIZE[p][b];
    var r = n.y / 4, c = n.x / 4;
    var MiRows = prm.MiRows, MiCols = prm.MiCols;
    if (sub === BLOCK_INVALID) { return { text: '`Partition_Subsize`[ ' + P[p] + ' ][ ' + bname(b) + ' ]가 BLOCK_INVALID(첨부 표 partition_subsize.h)' }; }
    if (!prm.intra && sub === 0) { return { text: '인터 프레임(MIXED_REGION)에서 subSize BLOCK_4X4는 허용 안 됨' }; }
    var rt = rectImplied(b);
    if (rt === RECT_VERT && HORZ_FAMILY.indexOf(p) >= 0) { return { text: bname(b) + '는 rect_type_implied_by_bsize가 RECT_VERT — 가로 계열 불가' }; }
    if (rt === RECT_HORZ && VERT_FAMILY.indexOf(p) >= 0) { return { text: bname(b) + '는 rect_type_implied_by_bsize가 RECT_HORZ — 세로 계열 불가' }; }
    var bw = BS[sub][0], bh = BS[sub][1], M = prm.MaxPbAspectRatio;
    if (bw > bh * M || bh > bw * M) {
      if (p === NONE) { return { text: '가로세로 비가 `MaxPbAspectRatio`(' + M + ')를 넘어 잎으로 둘 수 없음' }; }
      if (bw >= bh * 8 || bh >= bw * 8) { return { text: '자식 ' + bw + '×' + bh + '의 가로세로 비가 `MaxPbAspectRatio`(' + M + ')를 넘고 8 이상' }; }
    }
    var hw = NUM_4X4_WIDE[b] >> 1, hh = NUM_4X4_HIGH[b] >> 1;
    var chromaOffset = n.chromaOffset, hasChroma = n.hasChroma;
    if (hasChroma && !chromaOffset) { chromaOffset = chromaOffsetForPart(p, b); }
    if (hasChroma && !chromaOffset) {
      if (SUB420[sub] === undefined) { return { text: '크로마 잔차 크기 없음' }; } // 4:2:0 열에는 일어나지 않는다
    }
    if (p === HORZ_3 || p === VERT_3) {
      if (!prm.ext) { return { text: '`enable_ext_partitions` = 0' }; }
    } else if (p === HORZ_4A || p === HORZ_4B || p === VERT_4A || p === VERT_4B) {
      if (!prm.ext) { return { text: '`enable_ext_partitions` = 0' }; }
      if (!prm.uneven) { return { text: '`enable_uneven_4way_partitions` = 0' }; }
    } else if (p === NONE) {
      if (!((r + hh) < MiRows) || !((c + hw) < MiCols)) { return { text: '블록 아래·오른쪽 절반이 프레임 밖이라 PARTITION_NONE 불가' }; }
    }
    if (hasChroma && chromaOffset) { // TreeType != LUMA_PART && numPlanes > 1
      var coded = function (rr, cc) { return rr < MiRows && cc < MiCols; };
      var ok = true;
      if (p === HORZ) { ok = coded(r + hh, c); }
      else if (p === VERT) { ok = coded(r, c + hw); }
      else if (p === HORZ_3) { ok = coded(r + 3 * (hh >> 1), c); }
      else if (p === VERT_3) { ok = coded(r, c + 3 * (hw >> 1)); }
      else if (p === HORZ_4A || p === HORZ_4B) { ok = coded(r + 7 * NUM_4X4_HIGH[sub], c); }
      else if (p === VERT_4A || p === VERT_4B) { ok = coded(r, c + 7 * NUM_4X4_WIDE[sub]); }
      if (!ok) { return { text: '크로마 정보를 실을 마지막 자식이 프레임 밖(block_coded)' }; }
    }
    return null;
  }

  function initAllowed(n, prm) {
    var allowed = [], why = [], num = 0;
    for (var p = 0; p < 10; p++) {
      var r = isAllowed(n, p, prm);
      allowed[p] = !r;
      why[p] = r;
      if (!r) { num++; }
    }
    if (num === 0) { allowed[NONE] = true; why[NONE] = null; num = 1; }
    return { allowed: allowed, why: why, num: num };
  }

  function partitionImplied(n, prm) {
    var b = bidx(n.w, n.h);
    if (b === 0 || b >= BLOCK_4X32) { return { implied: true, p: NONE, why: bname(b) + '는 더 나누지 않음(partition_implied)' }; }
    var w4 = NUM_4X4_WIDE[b], h4 = NUM_4X4_HIGH[b], r = n.y / 4, c = n.x / 4;
    var hasRows = (r + (h4 >> 1)) < prm.MiRows;
    var hasCols = (c + (w4 >> 1)) < prm.MiCols;
    if (hasRows && hasCols) { return { implied: false }; }
    var ip = NONE;
    if (w4 === h4) { ip = hasRows ? VERT : HORZ; }
    else if (h4 > w4) {
      if (!hasRows) { ip = HORZ; }
      else if (w4 >= 4 && !((c + (w4 >> 2)) < prm.MiCols)) { ip = HORZ; }
    } else {
      if (!hasCols) { ip = VERT; }
      else if (h4 >= 4 && !((r + (h4 >> 2)) < prm.MiRows)) { ip = VERT; }
    }
    return { implied: ip !== NONE, p: ip, why: '프레임 경계에 걸려 ' + P[ip] + '로 정해짐(partition_implied_at_boundary)' };
  }

  // read_partition이 p를 돌려주기까지 읽는(또는 정하는) 값들. 갈 수 없으면 null.
  function readSyms(n, p, A, imp) {
    if (imp.implied && A.allowed[imp.p]) { return p === imp.p ? [] : null; }
    if (A.num === 1) { return A.allowed[p] ? [] : null; }
    if (!A.allowed[p]) { return null; }
    var s = [];
    if (A.allowed[NONE]) {
      s.push({ n: 'do_split', v: p === NONE ? 0 : 1, how: '신호' });
      if (p === NONE) { return s; }
    }
    if (A.allowed[SPLIT]) {
      s.push({ n: 'do_square_split', v: p === SPLIT ? 1 : 0, how: '신호' });
      if (p === SPLIT) { return s; }
    }
    var want = HORZ_FAMILY.indexOf(p) >= 0 ? RECT_HORZ : RECT_VERT;
    var rt = rectImplied(bidx(n.w, n.h)), rtHow = '정해짐';
    if (rt === RECT_INVALID) {
      var allowHorz = HORZ_FAMILY.some(function (q) { return A.allowed[q]; });
      var allowVert = VERT_FAMILY.some(function (q) { return A.allowed[q]; });
      if (!allowHorz) { rt = RECT_VERT; } else if (!allowVert) { rt = RECT_HORZ; }
    }
    if (rt === RECT_INVALID) { rt = want; rtHow = '신호'; }
    if (rt !== want) { return null; }
    s.push({ n: 'rect_type', v: RECT_NAME[rt], how: rtHow === '신호' ? '신호' : '추론' });
    var fam = rt === RECT_HORZ ? [HORZ, HORZ_3, HORZ_4A, HORZ_4B] : [VERT, VERT_3, VERT_4A, VERT_4B];
    var nonExt = A.allowed[fam[0]], ext3 = A.allowed[fam[1]], ext4 = A.allowed[fam[2]] || A.allowed[fam[3]];
    var isExt = p !== fam[0] ? 1 : 0;
    if (nonExt && (ext3 || ext4)) { s.push({ n: 'do_ext_partition', v: isExt, how: '신호' }); }
    else if ((ext3 || ext4 ? 1 : 0) !== isExt) { return null; }
    else { s.push({ n: 'do_ext_partition', v: isExt, how: '추론' }); }
    var un = 0, ty = 0;
    if (isExt) {
      un = (p === fam[2] || p === fam[3]) ? 1 : 0;
      if (ext3 && ext4) { s.push({ n: 'do_uneven_4way_partition', v: un, how: '신호' }); }
      else if ((ext4 ? 1 : 0) !== un) { return null; }
      else { s.push({ n: 'do_uneven_4way_partition', v: un, how: '추론' }); }
      if (un) { ty = p === fam[3] ? 1 : 0; s.push({ n: 'uneven_4way_partition_type', v: ty, how: '신호' }); }
    }
    if (RECT_PART_TABLE[isExt][un][ty][rt] !== p) { throw new Error('Rect_Part_Table 불일치: ' + P[p]); }
    return s;
  }

  /* ---------- 엔진 계약 ---------- */

  function defaults() { return { sbSel: 128, intra: 0, ext: 1, uneven: 1, maxpb: 8, frameW: 256, frameH: 256 }; }

  function sbSize(p) { return p.sbSel === 256 ? (p.intra ? 128 : 256) : p.sbSel; } // 5.18.2: SbSize = FrameIsIntra ? 128 : 256

  function normalize(p) {
    var q = {};
    Object.keys(p).forEach(function (k) { q[k] = p[k]; });
    if ([64, 128, 256].indexOf(q.sbSel) < 0) { q.sbSel = 128; }
    q.intra = q.intra ? 1 : 0;
    q.ext = q.ext ? 1 : 0;
    q.uneven = q.ext && q.uneven ? 1 : 0; // enable_ext_partitions가 0이면 0으로 추론
    if ([2, 4, 8].indexOf(q.maxpb) < 0) { q.maxpb = 8; }
    var s = sbSize(q);
    q.frameW = Math.max(8, Math.min(s, Math.round(q.frameW / 8) * 8));
    q.frameH = Math.max(8, Math.min(s, Math.round(q.frameH / 8) * 8));
    return q;
  }

  function prmOf(p) {
    // MiCols = 2 * ((FrameWidth + 7) >> 3) — superblock 원점에서 잰 값(원점은 8의 배수라 그대로 옮겨진다).
    return { intra: !!p.intra, ext: p.ext, uneven: p.uneven, MaxPbAspectRatio: p.maxpb,
      MiCols: 2 * ((p.frameW + 7) >> 3), MiRows: 2 * ((p.frameH + 7) >> 3) };
  }

  function controls(p) {
    var s = sbSize(p);
    var rng = []; for (var v = 8; v <= s; v += 8) { rng.push(v); }
    function o(list, fn) { return list.map(function (x) { return { value: x, label: fn(x) }; }); }
    return [
      { key: 'intra', label: '프레임 종류 (`FrameIsIntra`)', value: p.intra, options: [{ value: 0, label: '인터 프레임 (0)' }, { value: 1, label: '인트라 프레임 (1)' }] },
      { key: 'sbSel', label: 'superblock 크기 (`SbSize`)', value: p.sbSel, options: [
        { value: 64, label: '64×64 (use_256x256_superblock 0, use_128x128_superblock 0)' },
        { value: 128, label: '128×128 (use_256x256_superblock 0, use_128x128_superblock 1)' },
        { value: 256, label: 'use_256x256_superblock 1 → ' + (p.intra ? '인트라는 128×128' : '256×256') }],
        note: p.sbSel === 256 && p.intra ? '인트라 프레임은 `use_256x256_superblock`이 1이어도 `SbSize`가 BLOCK_128X128이다.' : '' },
      { key: 'ext', label: '`enable_ext_partitions`', value: p.ext, options: [{ value: 1, label: '1 — 3·4조각 분할 허용' }, { value: 0, label: '0 — 기본 집합만' }] },
      { key: 'uneven', label: '`enable_uneven_4way_partitions`', value: p.uneven, options: p.ext ? [{ value: 1, label: '1 — 4A·4B 허용' }, { value: 0, label: '0' }] : [{ value: 0, label: '0 (enable_ext_partitions가 0이라 추론)' }] },
      { key: 'maxpb', label: '`MaxPbAspectRatio`', value: p.maxpb, options: [
        { value: 8, label: '8 (reduce_pb_aspect_ratio 0)' }, { value: 4, label: '4 (reduce 1, max_pb_aspect_ratio_log2_minus_1 1)' }, { value: 2, label: '2 (reduce 1, max_pb_aspect_ratio_log2_minus_1 0)' }] },
      { key: 'frameW', label: 'superblock 안에 남은 프레임 너비', value: p.frameW, options: o(rng, function (x) { return x === s ? x + ' (경계 없음)' : String(x); }), note: '`MiCols` = 2 × ((FrameWidth + 7) >> 3)이라 8샘플 단위로 고른다.' },
      { key: 'frameH', label: 'superblock 안에 남은 프레임 높이', value: p.frameH, options: o(rng, function (x) { return x === s ? x + ' (경계 없음)' : String(x); }) }
    ];
  }

  function root(p) {
    var s = sbSize(p);
    // decode_tile: decode_partition( r, c, SbSize, BLOCK_INVALID, 0, 1, … ) — chromaOffset 0, hasChroma 1
    return { x: 0, y: 0, w: s, h: s, hasChroma: 1, chromaOffset: 0, depth: 0 };
  }

  function options(n, p) {
    var prm = prmOf(p);
    var A = initAllowed(n, prm);
    var imp = partitionImplied(n, prm);
    var note = '';
    if (imp.implied && A.allowed[imp.p]) { note = imp.why + ' — 읽는 구문 없이 정해진다.'; }
    else if (A.num === 1) { note = '허용되는 분할이 하나뿐이라 읽는 구문 없이 정해진다.'; }
    var items = [];
    for (var q = 0; q < 10; q++) {
      var syms = readSyms(n, q, A, imp);
      var item = { id: P[q], label: LABEL[P[q]], leaf: q === NONE, allowed: !!syms, syms: syms || null, reason: null };
      if (!syms) {
        item.reason = A.why[q] || { text: imp.implied && A.allowed[imp.p] ? imp.why : '허용 안 됨' };
      }
      items.push(item);
    }
    return { note: note, items: items };
  }

  // 자식 블록. subSize가 BLOCK_INVALID인 유형은 자식이 정의되지 않으므로 예외를 던진다(그림 단추는 빈 상자로 그린다).
  function split(n, id, p) {
    var q = P.indexOf(id);
    var prm = prmOf(p);
    var b = bidx(n.w, n.h);
    var L = layout(q, b);
    if (!L) { throw new Error(P[q] + ': ' + bname(b) + '에서 Partition_Subsize가 BLOCK_INVALID'); }
    var hc = n.hasChroma, co = n.chromaOffset;
    if (!co && hc) { co = chromaOffsetForPart(q, b); }
    var flags;
    if (q === HORZ || q === VERT) { flags = [[co, hc && !co], [co, hc]]; }
    else if (q === HORZ_3 || q === VERT_3) {
      var mc = q === HORZ_3 ? (bname(b) === 'BLOCK_8X32' && hc) : (bname(b) === 'BLOCK_32X8' && hc);
      flags = [[co, hc && !co], [co || mc, hc && !co && !mc], [co || mc, hc && !co], [co, hc]];
    } else if (q >= HORZ_4A && q <= VERT_4B) { flags = [[co, hc && !co], [co, hc && !co], [co, hc && !co], [co, hc]]; }
    else { flags = [[0, hc], [0, hc], [0, hc], [0, hc]]; }
    return L.map(function (k, i) {
      var r = n.y / 4 + k.dr, c = n.x / 4 + k.dc;
      return { x: c * 4, y: r * 4, w: BS[k.size][0], h: BS[k.size][1], chromaOffset: flags[i][0] ? 1 : 0, hasChroma: flags[i][1] ? 1 : 0,
        depth: n.depth + 1, outside: !(r < prm.MiRows && c < prm.MiCols) };
    });
  }

  function describe(n) {
    return bname(bidx(n.w, n.h)) + ' · 위치 (' + n.x + ', ' + n.y + ') · 깊이 ' + n.depth + ' · hasChroma ' + n.hasChroma + ' · chromaOffset ' + n.chromaOffset;
  }

  function frame(p) { return { w: p.frameW, h: p.frameH, size: sbSize(p) }; }

  var engine = {
    defaults: defaults, normalize: normalize, controls: controls, root: root, options: options, split: split,
    describe: describe, frame: frame,
    // 표 보기(partition.grid.js)와 검증용
    tables: {
      BS: BS, BLOCK_INVALID: BLOCK_INVALID, P: P, bidx: bidx, bname: bname,
      PARTITION_SUBSIZE: PARTITION_SUBSIZE, H_PARTITION_MIDSIZE: H_PARTITION_MIDSIZE,
      NUM_4X4_WIDE: NUM_4X4_WIDE, NUM_4X4_HIGH: NUM_4X4_HIGH, MI_WIDTH_LOG2: MI_WIDTH_LOG2, MI_HEIGHT_LOG2: MI_HEIGHT_LOG2
    },
    _: { layout: layout, subsize: subsize, isAllowed: isAllowed, initAllowed: initAllowed, partitionImplied: partitionImplied,
      RECT_PART_TABLE: RECT_PART_TABLE, prmOf: prmOf, sbSize: sbSize },
    presets: [
      { label: '예시 1: SPLIT 뒤 3·4조각 유형', params: { sbSel: 128, intra: 0, ext: 1, uneven: 1, maxpb: 8, frameW: 128, frameH: 128 },
        ops: ['PARTITION_SPLIT', 'PARTITION_HORZ_3', '-', '-', '-', '-', 'PARTITION_VERT_4B', '-', '-', '-', '-', 'PARTITION_HORZ_4A'] },
      { label: '예시 2: 프레임 경계', params: { sbSel: 128, intra: 0, ext: 1, uneven: 1, maxpb: 8, frameW: 72, frameH: 128 },
        ops: ['PARTITION_VERT', '-', 'PARTITION_HORZ', 'PARTITION_VERT', 'PARTITION_HORZ', 'PARTITION_VERT', 'PARTITION_HORZ', 'PARTITION_VERT'] }
    ]
  };

  if (typeof window !== 'undefined') { window.CARD_FIG = engine; }
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; }
})();
