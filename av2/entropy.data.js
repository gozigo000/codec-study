/* AV2 엔트로피 복호 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름이나 문구를 넣는다.
   문서 키 'av2tables'는 첨부 all_tables.h이고 그 refs는 [가리키는 절, header 이름, all_tables.h 행, 그 행의 표 이름, 'av2tables']다. 'vvc'는 VVC 규격서(VVC 대응 표의 대조 근거)다.
   묶음 앵커(g-…)와 툴 앵커(t-…), 그림 앵커(fig-…), 표 앵커(at-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다.
   표 값은 entropy.tables.js(규격서와 all_tables.h에서 스크립트로 옮긴 값)에서 만든다. */
(function () {
  'use strict';
  var TB = window.AV2_ENTROPY_TABLES;
  // AV2 규격서 절 제목
  var DG = 'General', FUN = 'Functions', MATH = 'Mathematical functions', FN = 'f(n)', UV = 'uvlc()', SV = 'svlc()', LEN = 'le(n)', LEB = 'leb128()', SU = 'su(n)', NSN = 'ns(n)', TU = 'tu(mx)', RG = 'rg(n)';
  var LN = 'L(n)', SD = 'S()', NSU = 'NS(n)', OBU = 'General OBU syntax', OBH = 'OBU header syntax', TRB = 'Trailing bits syntax', BAL = 'Byte alignment syntax', TRBS = 'Trailing bits semantics';
  var LDB = 'Length delimited bitstream syntax', LDBS = 'Length delimited bitstream semantics', SEQ = 'General sequence header OBU syntax', STQ = 'Sequence transform quant entropy config syntax';
  var STE = 'Sequence transform quant entropy config semantics', GFH = 'General frame header syntax', FH = 'Frame header info syntax', FHS = 'Frame header info semantics', TI = 'Tile info syntax', TIS = 'Tile info semantics';
  var TPS = 'Tile params syntax', TGO = 'Tile group OBU syntax', TGP = 'General tile group payload syntax', TGPS = 'General tile group payload semantics', DTS = 'Decode tile syntax', DTSS = 'Decode tile semantics';
  var DB = 'Decode block syntax', CO = 'Coefficients syntax', COS = 'Coefficients semantics', RQ = 'Read quantized coefficient syntax', RQS = 'Read quantized coefficient semantics', QD = 'Quantizer index delta syntax', QDS = 'Quantizer index delta semantics';
  var DQ = 'Delta quantizer syntax', CCP = 'CCSO params syntax', LCRC = 'LCR xlayer color info syntax', UQM = 'User defined QM syntax', MSO = 'Metadata short OBU syntax', MFH = 'Metadata decoded frame hash syntax';
  var LRP = 'Loop restoration params syntax', RWN = 'Read Wiener NS syntax', GPS = 'Global param syntax', SDS = 'Decode signed subexp with ref syntax', SDE = 'Decode subexp syntax', INVR = 'Inverse recenter function';
  var RIY = 'Read intra Y mode syntax', RCD = 'Read CDEF syntax', MVS = 'MV syntax', PTS = 'Palette tokens syntax';
  var P81 = 'Parsing process for f(n)', SD1 = 'General', INIT = 'Initialization process for symbol decoder', BOOL = 'Boolean decoding process', EXIT = 'Exit process for symbol decoder', LIT = 'Parsing process for read_literal';
  var SYMD = 'Symbol decoding process', CDFG = 'General', CDFS = 'Cdf selection process', EFU = 'Frame end update CDF process', RFU = 'Reference frame update process', LV = 'Levels', SYM = 'Symbols', OBUHS = 'OBU header semantics';
  var CONV = 'Conversion tables', DCDF = 'Default CDF tables';
  // VVC 규격서 절 제목
  var V_DESC = 'Specification of syntax functions and descriptors', V_EGG = 'General', V_EGS = 'Mapping process for signed Exp-Golomb codes', V_CG = 'General', V_ICV = 'Initialization process for context variables';
  var V_STO = 'Storage process for context variables', V_SYN = 'Synchronization process for context variables', V_IAE = 'Initialization process for the arithmetic decoding engine', V_BG = 'General';
  var V_CTXG = 'General', V_LA = 'Derivation process of ctxInc using left and above syntax elements', V_ADG = 'General', V_ADD = 'General', V_STT = 'State transition process';
  var V_REN = 'Renormalization process in the arithmetic decoding engine', V_BYP = 'Bypass decoding process for binary decisions', V_TRM = 'Decoding process for binary decisions before termination';
  var V_RICE = 'Rice parameter derivation process for abs_remainder[ ] and dec_abs_level[ ]', V_LOC = 'Derivation process for the variables locNumSig and locSumAbsPass1';
  var V_SIG = 'Derivation process of ctxInc for the syntax element sig_coeff_flag', V_GTX = 'Derivation process of ctxInc for the syntax elements par_level_flag and abs_level_gtx_flag';
  var V_CBF = 'Derivation process of ctxInc for the syntax element tu_y_coded_flag', V_SBC = 'Derivation process of ctxInc for the syntax element sb_coded_flag';
  var V_SD = 'General slice data syntax', V_SH = 'Slice header syntax', V_SHS = 'Slice header semantics', V_RC = 'Residual coding syntax', V_RCS = 'Residual coding semantics', V_TRL = 'RBSP slice trailing bits syntax';
  var V_RTB = 'RBSP trailing bits syntax', V_BAL = 'Byte alignment syntax', V_TRLS = 'RBSP slice trailing bits semantics', V_A41 = 'General tier and level limits', V_NAL = 'General NAL unit syntax', V_NALS = 'General NAL unit semantics';
  var V_TRB = 'Truncated Rice binarization process', V_EGK = 'k-th order Exp-Golomb binarization process', V_ARB = 'Binarization process for abs_remainder[ ]', V_TSS = 'Derivation process of ctxInc for the syntax element coeff_sign_flag for transform skip mode';
  var V_LAST = 'Derivation process of ctxInc for the syntax elements last_sig_coeff_x_prefix and last_sig_coeff_y_prefix', V_IG = 'General', V_SPSS = 'Sequence parameter set RBSP semantics';

  function C(n) { return TB.CONST[n]; }
  function cdfDecl(name) { return TB.CDF[name].line; }
  function V(a) { return a.map(function (r) { return r.concat(r.length === 3 ? ['', 'vvc'] : ['vvc']); }); }
  function cdfRow(name, idx) {
    var t = TB.CDF[name], d = t.d, L = d[d.length - 1], off = 0, s = L;
    for (var i = idx.length - 1; i >= 0; i--) { off += idx[i] * s; s *= d[i]; }
    return t.v.slice(off, off + L);
  }

  window.CARD = {
    stage: 'entropy',
    codecLabel: 'AV2',
    docLabel: 'AV2 Bitstream & Decoding Process Specification v1.0.0 (2026-05-28)',
    docOrg: 'AOMedia',
    docUrl: 'https://av2.aomedia.org/',
    docs: {
      av2tables: { label: 'all_tables.h', file: true, role: '첨부 표',
        title: '같은 사이트 v1.0.0의 "Additional Tables"(all_tables.h — 규격 9절이 가리키는 표 본체)' },
      vvc: { label: 'VVC', role: 'VVC 대응 표의 VVC 쪽', title: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)', org: 'JVET' }
    },

    overview: {
      lead: 'AV2의 파싱은 두 갈래다. 구문 표의 서술자가 소문자(f(n)·uvlc()·svlc()·le(n)·leb128()·su(n)·ns(n)·tu(mx)·rg(n))면 비트를 그대로 읽고, 대문자(L(n)·S()·NS(n))면 산술 부호의 심볼 복호기로 읽는다(4.11.1). 산술 부호는 타일 데이터에만 쓴다 — OBU 헤더·시퀀스 헤더·프레임 헤더는 모두 소문자 서술자다. 심볼 복호기는 구문 요소를 bin으로 나누지 않고 최대 8값의 심볼을 CDF 배열 하나로 한 번에 복호하며(`S()`), 등확률 비트는 `read_bool`로 읽는다. CDF는 심볼마다 적응하고, 타일 끝에서 고른 타일(또는 앞 타일들의 평균)의 CDF가 프레임 끝을 거쳐 참조 슬롯에 저장되어 뒤 프레임으로 넘어간다. 위 차례 그림이 타일 그룹 하나를 읽는 흐름이고, 그 밑에 툴을 아홉 묶음으로, 맨 아래에 구문이 놓인 자리를 갈래 나무로 정리했다. 툴 칸마다 앵커(`#t-symbol`처럼)가 있다. 참조 프레임에서 CDF를 불러오고 섞는 쪽은 참조 프레임 카드에, TCQ와 parity hiding이 계수 구문 안에서 Quant를 바꾸는 쪽은 역양자화 카드에, 스캔 차례는 역변환 카드에 있다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — OBU에서 계수까지',
        lead: 'OBU 길이는 부록 B의 leb128()로 오고, 헤더는 소문자 서술자로 읽는다. 프레임 헤더가 CDF를 어디서 가져올지와 갱신 여부를, `tile_info( )`가 CDF를 넘길 타일과 타일 크기 바이트 수를 정한다. 타일 그룹 페이로드에서 타일마다 심볼 복호기를 새로 시작한다.',
        nodes: [
          { cond: '부록 B `bitstream( )`', what: '`num_bytes_in_obu` leb128() → `open_bitstream_unit( sz )` → `obu_header( )` f(1) · f(5) · f(2) (+ f(3) · f(5)) — 헤더에 크기 필드 없음', to: 't-obusize', toLabel: 'OBU 길이 보기' },
          { cond: '시퀀스 헤더 `sequence_header_obu( )`', what: '`seq_header_id` uvlc() … `sequence_transform_quant_entropy_config( )` — `enable_tcq` · `enable_parity_hiding` · `enable_avg_cdf` → `avg_cdf_type`', to: 't-saved', toLabel: 'CDF 저장 보기' },
          { cond: '프레임 헤더 `frame_header_info( )`', what: '`signal_primary_ref_frame` → `disable_cross_frame_cdf_init` · `primary_ref_frame` · `disable_cdf_update` · `base_q_idx`(계수 CDF 네 벌 고르기) · `read_delta_q( )` su(7)', to: 't-initcdf', toLabel: 'CDF 초기화 보기', kids: [
            { cond: '`tile_info( )`', what: '(타일이 둘 이상이고 bridge · TIP 출력 프레임이 아니면) `context_update_tile_id` f(n) · `tile_size_bytes_minus_1` f(2)', to: 't-ctxtile', toLabel: '타일 CDF 고르기 보기' },
            { cond: '`lr_params( )` → `read_wienerns_filter( …, 1 )`', what: '같은 구문을 f(1) · decode_signed_subexp_with_ref로 읽는다', to: 't-dual', toLabel: '두 서술자 보기' }
          ] },
          { cond: '`tile_group_obu( sz )` → `byte_alignment( )` → `tile_group_payload( sz )`', what: '타일마다 `tile_size_minus_1` le(TileSizeBytes) → init_symbol( tileSize ) → `decode_tile( )` → exit_symbol, 마지막 타일 뒤 frame_end_update_cdf', to: 't-tilesize', toLabel: '타일 크기 보기', kids: [
            { cond: '블록 구문 (5.20.3 ~ 5.20.10)', what: 'S() — 8.3.2가 이웃 · 블록 크기 · 앞 구문 요소로 CDF를 고름(`skip_flag` · `is_inter` · `y_mode_set` …), L(n) · NS(n) — 등확률 비트', to: 't-ctxnbr', toLabel: 'CDF 고르기 보기' },
            { cond: '`coeffs( )`', what: '`all_zero` · `eob_pt_*` · `eob_extra` · `eob_extra_bit` → 첫 고리 `coeff_base_eob` | `coeff_base` · `coeff_br` → 둘째 고리 `dc_sign` | `dc_sign_horz_vert` | `sign_bit` · `read_quant( )`', to: 't-base', toLabel: '계수 보기' },
            { cond: '`read_delta_qindex( )` · `mv( )` · `read_cdef( )` …', what: 'S()의 탈출 값 뒤에 L(n)을 잇거나 S()를 여러 번 이어 큰 값을 보냄', to: 't-escape', toLabel: '다단 부호화 보기' }
          ] }
        ],
        refs: [['B.2', LDB, 29018, 'num_bytes_in_obu'], ['5.2.2', OBH, 1446, 'obu_type'], ['5.4.8', STQ, 1913, 'enable_avg_cdf'], ['5.18.2', FH, 3446, 'disable_cross_frame_cdf_init'], ['5.18.2', FH, 3759, 'disable_cdf_update'],
          ['5.18.7.2', TI, 4562, 'context_update_tile_id'], ['5.19', TGO, 5593, 'byte_alignment'], ['5.20.1', TGP, 5614, 'tile_size_minus_1'], ['5.20.7.27', CO, 9549, 'all_zero']]
      },
      groups: [
        { id: 'g-desc', name: '서술자 — 산술 부호 밖의 파싱', ko: '4.11 · 5.18.9', tools: [
          { id: 't-descr', name: '소문자와 대문자 서술자', ko: 'f(n) … rg(n) · L(n) · S() · NS(n)',
            text: '소문자 서술자는 정수 비트 수로 비트스트림에 그대로 있는 구문 요소, 대문자 서술자는 산술 부호로 적힌 구문 요소다(4.11.1). f(n)은 부호 없는 n비트 수로 높은 비트부터 읽고(8.1), 바이트로 주어진 비트스트림이면 첫 바이트의 MSB가 첫 비트다. 비트 위치 지시자는 다음에 읽을 비트를 가리키고 get_position( )이 그 값을 돌려준다(4.10). VVC의 u(n) 자리가 AV2에서는 f(n)이다.',
            links: [{ href: '#fig-desc', label: '파서 →' }],
            refs: [['4.11.1', DG, 1109, 'Lower case descriptors'], ['4.11.2', FN, 1113, 'highest to lowest'], ['8.1', P81, 26476, 'read_bit'], ['8.1', P81, 26480, 'most significant bit'], ['4.10', FUN, 1097, 'get_position']] },
          { id: 't-uvlc', name: 'uvlc() · svlc()', ko: 'leadingZeros',
            text: '`done` f(1)이 1이 될 때까지 0을 세어 leadingZeros를 얻고, value f(leadingZeros) + ( 1 << leadingZeros ) − 1을 돌려준다 — 비트 꼴은 "0이 L개, 1, 뒤 L비트"다. leadingZeros가 32 이상이면 ( 1 << 32 ) − 1을 돌려주지만 비트스트림은 leadingZeros < 32여야 하므로 가장 큰 값은 ( 1 << 32 ) − 2다. svlc()는 uvlc() 값의 half = ( 값 + 1 ) >> 1을 홀수면 +half, 짝수면 −half로 바꾼다. `seq_header_id`·크롭 창 오프셋 같은 시퀀스 헤더 값과 사용자 QM의 `quant_delta`(svlc)가 이 꼴이다.',
            links: [{ href: '#fig-desc', label: '파서 →' }],
            refs: [['4.11.3', UV, 1123, 'done'], ['4.11.3', UV, 1128, 'leadingZeros >= 32'], ['4.11.3', UV, 1132, '( 1 << leadingZeros ) - 1'], ['4.11.3', UV, 1136, 'less than `32`'], ['4.11.3', UV, 1138, '( 1 << 32 ) - 2'],
              ['4.11.4', SV, 1147, 'half'], ['5.4.1', SEQ, 1496, 'seq_header_id'], ['5.4.11', UQM, 2071, 'quant_delta']] },
          { id: 't-leb128', name: 'leb128() · le(n)', ko: 'Leb128Bytes · 리틀 엔디언',
            text: 'leb128()은 바이트마다 아래 7비트를 ( i × 7 )만큼 올려 더하고, 위 비트가 1이면 다음 바이트를 읽는다(최대 8바이트). 읽은 바이트 수가 Leb128Bytes다. 값은 ( 1 << 32 ) − 1 이하여야 하고 i = 7인 바이트의 위 비트는 0이어야 한다. 같은 값을 더 긴 바이트로 적어도 되며 — 나중에 채울 자리를 미리 잡을 때 쓸 수 있다 — 32비트 값에는 5바이트면 된다. 비트 위치가 바이트 경계일 때만 나온다. le(n)은 n바이트를 작은 쪽 바이트부터 읽는다. 부록 B의 OBU 길이, 메타데이터 유형, 타일 크기(`tile_size_minus_1` le(TileSizeBytes)), 프레임 해시(le(16))가 이 꼴이다.',
            links: [{ href: '#fig-desc', label: '파서 →' }],
            refs: [['4.11.6', LEB, 1175, 'byte aligned'], ['4.11.6', LEB, 1179, 'Leb128Bytes'], ['4.11.6', LEB, 1189, '0x7f'], ['4.11.6', LEB, 1199, '(1 << 32) - 1'], ['4.11.6', LEB, 1203, 'equal to `7`'],
              ['4.11.6', LEB, 1205, 'filled in later'], ['4.11.6', LEB, 1207, '5 bytes'], ['4.11.5', LEN, 1165, 'byte << ( i * 8 )'], ['B.2', LDB, 29018, 'leb128()'], ['5.17.2', MSO, 2982, 'metadata_type'],
              ['5.20.1', TGP, 5614, 'le(TileSizeBytes)'], ['5.17.12', MFH, 3196, 'le(16)']] },
          { id: 't-nsfamily', name: 'su(n) · ns(n) · tu(mx) · rg(n)', ko: '부호 · 비대칭 · 잘린 단항 · Rice-Golomb',
            text: 'su(n)은 n비트를 읽어 위 비트(signMask = 1 << ( n − 1 ))가 서 있으면 2 × signMask를 뺀 2의 보수 값이다 — `read_delta_q( )`의 `delta_q` su(7). ns(n)은 0..n − 1을 f( CeilLog2( n ) )보다 아끼는 꼴로, w = FloorLog2( n ) + 1, m = ( 1 << w ) − n이라 앞 m개 값은 w − 1비트, 나머지는 `extra_bit`를 더한 w비트다(Table 4.1: ns(5)는 0..2가 2비트, 3·4가 3비트). 타일 너비 `width_in_sbs_minus_1` 등이 ns(n)이다. tu(mx)는 1을 늘어놓다 0에서 멈추되 mx에 닿으면 0을 생략한다 — CCSO `ccso_offset_idx` tu(7). rg(n)은 단항 앞(최대 32번)과 n비트 뒤의 Rice-Golomb이고, 1이 32개면 −1을 돌려주며 비트스트림은 그런 값을 내면 안 된다 — 층 색 정보 `layer_color_description_idc` rg(2).',
            links: [{ href: '#fig-desc', label: '파서 →' }],
            refs: [['4.11.7', SU, 1216, 'signMask'], ['5.18.6.3', DQ, 4421, 'su(7)'], ['4.11.8', NSN, 1227, 'CeilLog2(n)'], ['4.11.8', NSN, 1243, 'FloorLog2(n) + 1'], ['4.11.8', NSN, 1249, 'extra_bit'],
              ['4.11.8', NSN, 1229, 'Table 4.1'], ['5.18.7.3', TPS, 4648, 'width_in_sbs_minus_1'], ['4.11.9', TU, 1257, 'final `0` is omitted'], ['5.18.7.12', CCP, 5121, 'tu(7)'],
              ['4.11.10', RG, 1281, 'q < 32'], ['4.11.10', RG, 1292, 'less than 0'], ['5.8.9', LCRC, 2395, 'rg(2)']] },
          { id: 't-subexp', name: 'decode_subexp — 기준값 둘레의 값', ko: '5.18.9.3 ~ 5.18.9.6',
            text: 'decode_signed_subexp_with_ref( low, high, r, k )는 low..high − 1의 값을 기준 r 둘레에서 짧게 적는다. decode_subexp( numSyms, k )는 크기 a = 1 << b2(b2는 k, 그다음 k + i − 1)인 묶음을 `subexp_more_bits` f(1)로 하나씩 건너다가, `subexp_bits` f(b2)로 묶음 안 자리를 읽거나 남은 수가 3a 이하이면 `subexp_final_bits` ns(n)으로 끝낸다. 얻은 v를 inverse_recenter( r, v )가 r 가까운 값부터 r, r − 1, r + 1, … 차례로 펼친다( v > 2r이면 v 그대로). 프레임 헤더의 전역 움직임 파라미터가 앞 프레임 값 PrevGmParams를 기준으로 이 꼴이다.',
            links: [{ href: '#fig-desc', label: '파서 →' }, { href: 'inter.html#t-global', label: '인터 카드 — 전역 움직임 →' }],
            refs: [['5.18.9.3', SDS, 5359, 'decode_unsigned_subexp_with_ref'], ['5.18.9.5', SDE, 5384, 'b2 = i ? k + i - 1 : k'], ['5.18.9.5', SDE, 5386, 'numSyms <= mk + 3 * a'], ['5.18.9.5', SDE, 5388, 'subexp_final_bits'],
              ['5.18.9.5', SDE, 5391, 'subexp_more_bits'], ['5.18.9.5', SDE, 5396, 'subexp_bits'], ['5.18.9.6', INVR, 5408, 'v > 2 * r'], ['5.18.9.2', GPS, 5349, 'decode_signed_subexp_with_ref']] }
        ] },
        { id: 'g-flow', name: '산술 부호의 자리와 차례', ko: '4.10 · 4.11 · 8.3.1 · 5.20.1', tools: [
          { id: 't-where', name: '산술 부호를 쓰는 곳', ko: 'usedArith · 타일 데이터',
            text: '대문자 서술자는 타일 그룹 페이로드 안(5.20의 블록·변환·계수·루프 필터 단위 구문)에만 나온다. `open_bitstream_unit( )`은 usedArith = is_tile_group( )으로 두고, 산술 부호를 쓰지 않은 OBU만 페이로드 끝에서 `trailing_bits( )`(또는 확장 가능한 OBU면 `obu_extension_flag`)를 읽는다. 타일 그룹 OBU의 끝 비트는 exit_symbol이 소비한다(`bru_inactive` 프레임의 타일 그룹은 헤더 뒤 `tile_group_obu( )`가 직접 `trailing_bits( )`를 읽고 끝낸다). 그래서 프레임 헤더를 고치거나 건너뛰는 데에 산술 복호가 필요 없다.',
            links: [{ href: '#fig-flow', label: '차례 그림 →' }],
            refs: [['5.2.1', OBU, 1376, 'usedArith = is_tile_group()'], ['5.2.1', OBU, 1380, '!usedArith'], ['5.2.1', OBU, 1390, 'trailing_bits'], ['8.2.4', EXIT, 26737, 'trailing bits'], ['6.2.3', TRBS, 11170, 'exit_symbol'], ['5.19', TGO, 5565, 'trailing_bits( remainingBits )']] },
          { id: 't-sdesc', name: 'S() · L(n) · NS(n)', ko: '4.11.11 ~ 4.11.13 · 8.3.1',
            text: 'S()는 많아야 8개 값의 작은 알파벳에서 문맥에 따른 CDF로 복호하는 심볼이다. 8.3.1이 구문 요소 이름으로 8.3.2의 CDF 선택을 부르고, 고른 CDF 배열의 참조를 read_symbol( cdf )에 넘긴다 — read_symbol이 배열 내용을 고치므로 참조로 넘겨야 한다. L(n)은 n개 플래그로 산술 부호한 부호 없는 n비트 수(높은 비트부터, read_literal( n )), NS(n)은 ns(n)과 같은 꼴을 L로 읽는 것이다. 그래서 타일 안의 "고정 비트"도 산술 부호 흐름을 지난다.',
            links: [{ href: '#fig-symbol', label: '스텝 실행기 →' }],
            refs: [['4.11.12', SD, 1300, 'at most 8 entries'], ['4.11.11', LN, 1296, 'read_literal( n )'], ['4.11.13', NSU, 1308, 'same as `ns(n)`'], ['8.3.1', CDFG, 26880, '§ 8.3.2'], ['8.3.1', CDFG, 26882, 'by reference'], ['8.3.1', CDFG, 26884, 'read_symbol( cdf )']] },
          { id: 't-dual', name: '같은 구문, 두 서술자', ko: '`read_wienerns_filter( …, readFrameFilters )`',
            text: '루프 복원의 Wiener 필터 구문은 프레임 헤더(`lr_params( )`)에서 readFrameFilters = 1로, 타일 안에서 0으로 불린다. 같은 구문 요소가 프레임 헤더에서는 `merged_param` f(1)·`wiener_ns_length` f(1)이고 계수는 decode_signed_subexp_with_ref로, 타일에서는 `merged_param` L(1)·`wiener_ns_length` S()이고 계수는 `wiener_ns_base` S()와 `wiener_ns_rem` L(bits)의 decode_signed_4part로 읽는다. 프레임 헤더 쪽 `use_alt_group`·`group_bit`도 f(1)이다.',
            links: [{ href: 'loopfilter.html#t-wienercoef', label: '루프 필터 카드 — Wiener 계수 →' }],
            refs: [['5.18.7.11', LRP, 5006, 'read_wienerns_filter(plane, 0, 0, 1)'], ['5.20.10.6', RWN, 10777, 'use_alt_group'], ['5.20.10.6', RWN, 10803, 'f(1)'], ['5.20.10.6', RWN, 10805, 'L(1)'],
              ['5.20.10.6', RWN, 10845, 'S()'], ['5.20.10.6', RWN, 10868, 'decode_signed_subexp_with_ref'], ['5.20.10.6', RWN, 10871, 'decode_signed_4part'], ['5.20.10.6', RWN, 10925, 'wiener_ns_base'], ['5.20.10.6', RWN, 10928, 'wiener_ns_rem']] },
          { id: 't-symcount', name: '심볼 수와 level 한도', ko: 'FrameSymbolCount · A.4',
            text: 'FrameSymbolCount는 `frame_header( )`가 첫 헤더에서 0으로 두고, read_symbol이 하나씩, read_literal( n )이 n씩 더한다 — L(n)은 심볼 n개로 센다. A.4는 video bitstream conformance에서 ShowExistingFrame이 0인 프레임마다 FrameSymbolCount ≤ FrameParsingTime × MaxDecodeRate × PicSizeProfileFactor × ( 8 ÷ ( 9 × MinCompBasis ) + 1 ÷ 48 )을 요구한다. VVC가 bin 수를 묶는 자리다.',
            links: [{ href: '#vvcmap', label: 'VVC 대응 →' }],
            refs: [['5.18.1', GFH, 3221, 'FrameSymbolCount = 0'], ['8.2.5', LIT, 26793, 'FrameSymbolCount += n'], ['8.2.6', SYMD, 26815, 'FrameSymbolCount++'], ['A.4', LV, 28927, 'FrameSymbolCount'], ['A.4', LV, 28975, 'ShowExistingFrame equal to 0'], ['A.4', LV, 28980, 'FrameSymbolCount']] }
        ] },
        { id: 'g-engine', name: '심볼 복호기', ko: '8.2', tools: [
          { id: 't-init', name: '초기화 — init_symbol( sz )', ko: 'SymbolValue · SymbolRange · SymbolMaxBits',
            text: 'sz는 타일 바이트 수다. numBits = Min( sz × 8, 15 )비트를 buf로 읽고(모자라면 아래를 0으로 채운 paddedBuf), SymbolValue = 32767 ^ paddedBuf — 읽은 비트를 뒤집어 15비트 창에 둔다. SymbolRange = 1 << 15, SymbolMaxBits = 8 × sz − 15는 아직 남은 비트 수다. SymbolMaxBits는 음수가 되어도 되며, 그때 −SymbolMaxBits는 비트스트림에 없는 채움 0을 쓴 수다. init_symbol은 늘 바이트 경계에서 불린다(프레임 헤더와 타일 데이터가 바이트 단위라서). 같은 자리에서 CDF 배열을 Tile 이름으로 복사한다.',
            links: [{ href: '#fig-symbol', label: '스텝 실행기 →' }, { href: '#t-tilecdf', label: 'Tile CDF →' }],
            refs: [['8.2.2', INIT, 26492, 'sz'], ['8.2.2', INIT, 26496, 'byte aligned'], ['8.2.2', INIT, 26498, 'numBits'], ['8.2.2', INIT, 26502, 'paddedBuf'], ['8.2.2', INIT, 26504, 'SymbolValue'],
              ['8.2.2', INIT, 26506, 'SymbolRange'], ['8.2.2', INIT, 26508, 'SymbolMaxBits'], ['8.2.2', INIT, 26510, 'padding zero bits']] },
          { id: 't-symbol', name: '심볼 하나 — read_symbol( cdf )', ko: 'cur · prev · Prob_Inc',
            text: '값이 N개인 심볼의 cdf(길이 N + 1)로 symbol = 0부터 올라가며 f = 32768 − cdf[ symbol ](마지막 심볼은 0), pp = ( ( f >> EC_PROB_SHIFT ) << 4 ) + Prob_Inc[ N − 2 ][ symbol ], cur = ( ( ( SymbolRange >> 8 ) × pp ) >> 7 ) << 3을 구하고, SymbolValue < cur인 동안 다음 심볼로 간다. 멈춘 symbol의 구간이 [ cur, prev )다 — cur는 늘 8의 배수이고 마지막 심볼은 cur = 0이라 반드시 멈춘다. SymbolValue는 뒤집은 비트라 SymbolRange 맨 위 쪽이 심볼 0이다. NOTE는 cdf를 뒤집어 저장하면 고리 안의 뺄셈을 없앨 수 있다고 적는다.',
            links: [{ href: '#fig-symbol', label: '스텝 실행기 →' }, { href: '#at-probinc', label: 'Prob_Inc 표 →' }],
            refs: [['8.2.6', SYMD, 26804, 'N + 1'], ['8.2.6', SYMD, 26824, 'f = ( 1 << 15 ) - cdf[ symbol ]'], ['8.2.6', SYMD, 26826, 'Prob_Inc'], ['8.2.6', SYMD, 26827, '<< 3'], ['8.2.6', SYMD, 26828, 'SymbolValue < cur'],
              ['8.2.6', SYMD, 26831, 'inverse cdf'], ['3', SYM, C('EC_PROB_SHIFT')[1], 'EC_PROB_SHIFT'], ['9.2', 'prob_inc.h', TB.PROB_INC.line, 'Prob_Inc', 'av2tables']] },
          { id: 't-renorm', name: '재정규화', ko: '8.2.6의 순서 단계 1 ~ 8',
            text: 'newRange = prev − cur, newValue = SymbolValue − cur로 두고 bits = 15 − FloorLog2( newRange )만큼 늘린다: SymbolRange = newRange << bits(다시 32768..65535), numBits = Clip3( 0, bits, SymbolMaxBits )비트를 새로 읽어 모자란 아래를 0으로 채운 뒤 뒤집어 SymbolValue = ( newValue << bits ) | ( paddedData ^ mask ), SymbolMaxBits −= bits. 좁은 구간(드문 심볼)일수록 bits가 커서 비트를 많이 쓴다. bits가 0이면 SymbolRange · SymbolValue가 newRange · newValue가 될 뿐 비트를 읽지 않는다. 남은 비트가 없으면 0을 읽은 것으로 친다.',
            links: [{ href: '#fig-symbol', label: '스텝 실행기 →' }],
            refs: [['8.2.6', SYMD, 26833, 'prev - cur'], ['8.2.6', SYMD, 26835, 'SymbolValue - cur'], ['8.2.6', SYMD, 26839, '15 – FloorLog2( newRange )'], ['8.2.6', SYMD, 26840, 'newRange << bits'],
              ['8.2.6', SYMD, 26841, 'Clip3(0, bits, SymbolMaxBits)'], ['8.2.6', SYMD, 26843, 'paddedData'], ['8.2.6', SYMD, 26845, 'paddedData ^ mask'], ['8.2.6', SYMD, 26846, 'SymbolMaxBits - bits'], ['8.2.6', SYMD, 26848, 'no effect']] },
          { id: 't-bool', name: '등확률 비트 — read_bool · read_literal', ko: '8.2.3 · 8.2.5',
            text: 'read_bool은 0과 1을 같은 확률로 보고 cur = SymbolRange >> 1, symbol = SymbolValue < cur로 정한다 — 아래 반이 1이다. 0이면 SymbolValue에서 cur를 빼고, Clip3( 0, 1, SymbolMaxBits )비트를 읽어 뒤집어 넣으며 SymbolValue를 한 비트 늘린다. SymbolRange는 바꾸지 않는다(늘 8의 배수라 반이 정확하다). read_bool은 read_literal에서만 불리고, read_literal( n )은 read_bool n번을 높은 비트부터 모은다. 초기화 직후(SymbolRange = 32768)의 read_bool은 원래 비트를 그대로 내놓는다.',
            links: [{ href: '#fig-symbol', label: '스텝 실행기 →' }],
            refs: [['8.2.3', BOOL, 26697, 'equal probability'], ['8.2.3', BOOL, 26699, 'read_literal'], ['8.2.3', BOOL, 26704, 'SymbolRange >> 1'], ['8.2.3', BOOL, 26708, 'SymbolValue - cur'], ['8.2.3', BOOL, 26712, 'Clip3(0, 1, SymbolMaxBits)'],
              ['8.2.3', BOOL, 26714, 'newData ^ 1'], ['8.2.5', LIT, 26796, 'read_bool']] },
          { id: 't-exit', name: '끝 — exit_symbol', ko: 'trailingBitPosition · paddingEndPosition',
            text: 'exit_symbol 때 SymbolMaxBits ≥ −14여야 한다. trailingBitPosition = get_position( ) − Min( 15, SymbolMaxBits + 15 )로 두고 비트 위치를 Max( 0, SymbolMaxBits )만큼 건너뛰어 paddingEndPosition(늘 8의 배수)에 둔다. trailingBitPosition의 비트는 1, 그 사이 비트는 모두 0이어야 한다 — 이것이 타일 그룹 OBU의 끝 비트다. 따로 끝 심볼을 복호하지 않는다. 이어서 Saved CDF를 만든다.',
            links: [{ href: '#fig-symbol', label: '스텝 실행기 →' }, { href: '#t-saved', label: 'Saved CDF →' }],
            refs: [['8.2.4', EXIT, 26723, '-14'], ['8.2.4', EXIT, 26725, 'trailingBitPosition'], ['8.2.4', EXIT, 26727, 'Max(0,SymbolMaxBits)'], ['8.2.4', EXIT, 26731, 'multiple of 8'],
              ['8.2.4', EXIT, 26733, 'equal to 1'], ['8.2.4', EXIT, 26735, 'strictly between'], ['8.2.4', EXIT, 26737, 'trailing bits']] }
        ] },
        { id: 'g-adapt', name: 'CDF 배열과 적응', ko: '8.2.6 · 9.2 · 9.3', tools: [
          { id: 't-cdfarray', name: 'CDF 배열의 꼴', ko: '누적 값 N − 1개 · 속도 번호 · count',
            text: '값이 N개인 심볼의 CDF 배열은 길이 N + 1이다. cdf[ 0 ] .. cdf[ N − 2 ]는 "심볼 ≤ i"의 누적 확률 × 32768이고(f = 32768 − cdf[ symbol ]이 "심볼 > i"의 몫), 늘 32768인 마지막 누적 값 자리에 cdf[ N − 1 ]이 그 CDF의 기본 적응 속도 번호(상수)를, cdf[ N ]이 그 CDF를 쓴 횟수(32까지)를 담는다. 9.3의 기본 표가 이 꼴이다 — 예: Default_Delta_Q_Cdf는 `delta_q_abs`의 8개 값에 누적 값 7개, 속도 번호 ' + cdfRow('Default_Delta_Q_Cdf', [])[7] + ', count 0.',
            links: [{ href: '#fig-adapt', label: '적응 계산기 →' }, { href: '#at-cdfs', label: '기본 CDF 표 →' }],
            refs: [['8.2.6', SYMD, 26810, 'cdf[ N-1 ]'], ['8.2.6', SYMD, 26866, 'maximum of 32'], ['8.2.6', SYMD, 26868, 'penultimate'], ['9.3', DCDF, 28181, 'cumulative distributions'], ['9.3', 'default_delta_q_cdf.h', cdfDecl('Default_Delta_Q_Cdf'), 'DELTA_Q_SMALL + 2', 'av2tables']] },
          { id: 't-rate', name: '적응 속도', ko: 'timeInterval · Para_Adjustment_List',
            text: '`disable_cdf_update`가 0이면 심볼을 복호할 때마다 그 CDF를 고친다. timeInterval = count가 31 넘으면 2, 15 넘으면 1, 아니면 0이고 rate = 3 + timeInterval + Min( FloorLog2( N ), 2 ) + Para_Adjustment_List[ cdf[ N − 1 ] ][ timeInterval ]이다. 복호한 심볼보다 앞 칸(i < symbol)은 cdf[ i ] −= cdf[ i ] >> rate로 0 쪽으로, 나머지는 ( 32768 − cdf[ i ] ) >> rate만큼 32768 쪽으로 옮기고, count를 32까지 하나 늘린다. 처음에는 빨리, 많이 쓴 CDF는 천천히 따라간다. Para_Adjustment_List는 125행 × 3(시간 구간)이고 행마다 −2..1을 더한다 — CDF마다 기본 속도를 고르는 표이며 규격은 모든 행에 닿지는 않는다고 적는다.',
            links: [{ href: '#fig-adapt', label: '적응 계산기 →' }, { href: '#at-para', label: 'Para_Adjustment_List 표 →' }],
            refs: [['8.2.6', SYMD, 26850, 'disable_cdf_update'], ['8.2.6', SYMD, 26853, 'timeInterval'], ['8.2.6', SYMD, 26854, 'Min( FloorLog2( N ), 2 )'], ['8.2.6', SYMD, 26855, 'Para_Adjustment_List'],
              ['8.2.6', SYMD, 26858, 'cdf[ i ] >> rate'], ['8.2.6', SYMD, 26860, '( 1 << 15 ) - cdf[ i ]'], ['8.2.6', SYMD, 26863, 'cdf[ N ] < 32'], ['9.2', CONV, 28171, 'Not all the rows'], ['9.2', 'para_adjustment_list.h', TB.PARA.line, 'NUM_PARA_COMBINATIONS', 'av2tables']] },
          { id: 't-probinc', name: '최소 폭 — Prob_Inc', ko: 'Prob_Inc[ N − 2 ][ symbol ]',
            text: 'pp는 f를 EC_PROB_SHIFT(7)비트 줄이고 다시 4비트 올린 값(( f >> 7 ) << 4)에 Prob_Inc[ N − 2 ][ symbol ]을 더한다. Prob_Inc의 행은 심볼이 커질수록 줄어 마지막 값이 0이라(N = 2면 { 8, 0 }), CDF에서 몫이 0인 심볼에도 구간이 남고 구간 경계가 엇갈리지 않는다. 덕분에 적응으로 확률이 한쪽에 쏠려도 모든 심볼을 복호할 수 있다.',
            links: [{ href: '#fig-adapt', label: '적응 계산기 →' }, { href: '#at-probinc', label: 'Prob_Inc 표 →' }],
            refs: [['8.2.6', SYMD, 26826, 'Prob_Inc[ N - 2 ][ symbol ]'], ['9.2', 'prob_inc.h', TB.PROB_INC.line, 'Prob_Inc[7][8]', 'av2tables'], ['3', SYM, C('EC_PROB_SHIFT')[1], 'EC_PROB_SHIFT']] },
          { id: 't-noupdate', name: '갱신 끄기', ko: '`disable_cdf_update`',
            text: '`disable_cdf_update` = 1이면 이 프레임을 복호하는 동안 심볼 복호 과정의 CDF 갱신을 하지 않는다 — CDF는 프레임 시작 값 그대로 쓰인다. 구문은 TIP 출력 프레임 · `bru_inactive` · bridge 프레임이 아닐 때 프레임 헤더에서 f(1)로 읽는다.',
            links: [{ href: '#fig-symbol', label: '스텝 실행기 →' }],
            refs: [['5.18.2', FH, 3759, 'disable_cdf_update'], ['5.18.2', FH, 3726, 'TIP_FRAME_AS_OUTPUT || bru_inactive || IsBridge'], ['6.17.2', FHS, 13354, 'disable_cdf_update'], ['8.2.6', SYMD, 26850, 'disable_cdf_update']] }
        ] },
        { id: 'g-store', name: 'CDF 초기화 · 저장 · 이어받기', ko: '6.17.2 · 8.2.2 · 8.2.4 · 7.5 · 7.23', tools: [
          { id: 't-initcdf', name: '기본 CDF로 초기화', ko: 'init_non_coeff_cdfs · init_coeff_cdfs',
            text: 'primary 참조가 없거나 `disable_cross_frame_cdf_init` = 1이면 init_non_coeff_cdfs가 계수 밖 CDF를 9.3 기본 표의 복사로 두고, init_coeff_cdfs가 계수 CDF를 `base_q_idx`로 고른 한 벌로 둔다 — 90 이하 idx 0, 140 이하 1, 190 이하 2, 그 위 3(COEFF_CDF_Q_CTXS = 4벌). 움직임 벡터 CDF는 MV_CONTEXTS벌 모두 같은 기본값으로 시작한다. `disable_cross_frame_cdf_init`은 프레임을 병렬로 산술 복호할 수 있게 하려는 것이다.',
            links: [{ href: '#at-cdfs', label: '기본 CDF 표 →' }, { href: 'refs.html#t-cdfload', label: '참조 프레임 카드 — CDF 이어받기 →' }],
            refs: [['5.18.2', FH, 3984, 'disable_cross_frame_cdf_init'], ['5.18.2', FH, 3985, 'init_non_coeff_cdfs'], ['5.18.2', FH, 3834, 'init_coeff_cdfs'], ['6.17.2', FHS, 13398, 'init_non_coeff_cdfs'],
              ['6.17.2', FHS, 13554, 'init_coeff_cdfs'], ['6.17.2', FHS, 13558, '90'], ['6.17.2', FHS, 13561, 'idx is set equal to 3'], ['6.17.2', FHS, 13485, 'MV_CONTEXTS-1'], ['6.17.2', FHS, 13206, 'parallel'], ['3', SYM, C('COEFF_CDF_Q_CTXS')[1], 'COEFF_CDF_Q_CTXS']] },
          { id: 't-tilecdf', name: '타일마다 새 출발', ko: 'Tile 접두 복사',
            text: 'init_symbol은 init_coeff_cdfs·init_non_coeff_cdfs에 나오는 CDF 배열마다 사본을 만들어 이름 앞에 Tile을 붙인다. 8.3.2가 고르는 것은 모두 Tile CDF라, 각 타일은 프레임 시작 CDF에서 출발해 저만의 적응을 한다 — 타일끼리 CDF가 섞이지 않아 타일을 따로 복호할 수 있다. 타일 안에서는 줄이 바뀌어도 CDF를 다시 두지 않는다.',
            links: [{ href: '#fig-tile', label: '타일 그림 →' }],
            refs: [['8.2.2', INIT, 26512, 'prefixed with "Tile"'], ['8.3.2', CDFS, 26896, 'TileIntrabcCdf'], ['5.20.1', TGP, 5634, 'init_symbol( tileSize )']] },
          { id: 't-saved', name: '다음 프레임으로 넘길 CDF', ko: '`context_update_tile_id` · avg_cdf',
            text: 'exit_symbol은 `enable_avg_cdf`와 `avg_cdf_type`이 모두 1이면 avgCdf = TileNum < ( 1 << numLog2 )(numLog2 = Min( 3, FloorLog2( TileCols × TileRows ) ) — 앞 타일 최대 8개), 아니면 copyCdf = ( TileNum = `context_update_tile_id` )로 정한다. 복사면 그 타일의 끝 Tile CDF가 Saved CDF가 되고, 평균이면 avg_cdf가 타일마다 ( 32768 − cdf ) >> numLog2를 빼 모은다: 첫 타일이 32768에서 시작하고 속도 번호(cdf[ sz − 2 ])는 첫 타일 것, count(cdf[ sz − 1 ])는 타일들의 count >> numLog2 합이다. `avg_cdf_type` = 0이면 평균 대신 참조 프레임 CDF 섞기를 쓴다.',
            links: [{ href: '#fig-tile', label: '타일 그림 →' }],
            refs: [['8.2.4', EXIT, 26739, 'numLog2'], ['8.2.4', EXIT, 26746, 'enable_avg_cdf && avg_cdf_type'], ['8.2.4', EXIT, 26747, 'avgCdf'], ['8.2.4', EXIT, 26749, 'context_update_tile_id'], ['8.2.4', EXIT, 26753, 'Saved'],
              ['8.2.4', EXIT, 26773, '1 << 15'], ['8.2.4', EXIT, 26779, '>> numLog2'], ['8.2.4', EXIT, 26784, 'activation count'], ['6.4.8', STE, 11602, 'enable_avg_cdf'], ['6.4.8', STE, 11604, 'avg_cdf_type']] },
          { id: 't-frameend', name: '프레임 끝 — frame_end_update_cdf', ko: '7.5 · count × 3/4',
            text: '타일 그룹 페이로드는 마지막 타일 뒤(bridge 프레임이 아니면) frame_end_update_cdf를 부른다. 7.5는 Saved CDF를 접두 없는 프레임 CDF로 복사하고, 각 배열의 마지막 값(count)만 ( 3 × count ) >> 2로 줄인다 — 다음 프레임에서 적응 속도가 처음부터가 아니라 중간 단계에서 시작한다. 그다음 decode_frame_wrapup이 이어진다.',
            links: [{ href: '#fig-tile', label: '타일 그림 →' }, { href: '#fig-adapt', label: '적응 계산기 →' }],
            refs: [['5.20.1', TGP, 5643, 'frame_end_update_cdf'], ['7.5', EFU, 15960, 'prefixed with "Saved"'], ['7.5', EFU, 15962, '(3 * count) >> 2'], ['6.19.1', TGPS, 14222, 'frame_end_update_cdf']] },
          { id: 't-inherit', name: '참조 슬롯에 저장하고 이어받기', ko: 'save_cdfs · load_cdfs · blend_cdfs',
            text: '7.23은 refresh하는 슬롯마다 save_cdfs로 모든 CDF 배열을 그 슬롯에 저장한다. 뒤 프레임은 primary 참조 슬롯에서 load_cdfs로 불러오고, `enable_avg_cdf` = 1 · `avg_cdf_type` = 0이고 섞을 다른 참조(primary · secondary 후보 가운데 primary로 쓰지 않은 쪽)가 있으며 TIP 출력 프레임 · `bru_inactive`가 아니면 그 참조의 CDF를 blend_cdf로 1/8 섞는다: 누적 값은 32768 − ( ( 32768 − saved + 7 × ( 32768 − cdf ) + 4 ) >> 3 ), count는 ( saved + 7 × cdf + 4 ) >> 3이고 속도 번호는 그대로다. 누가 primary인지는 참조 프레임 카드가 다룬다.',
            links: [{ href: 'refs.html#t-cdfload', label: '참조 프레임 카드 — CDF 이어받기 →' }, { href: 'refs.html#t-primary', label: 'primary 참조 →' }],
            refs: [['7.23', RFU, 26431, 'save_cdfs( i )'], ['7.23', RFU, 26440, 'indexed by ctx'], ['6.17.2', FHS, 13593, 'load_cdfs( ctx )'], ['6.17.2', FHS, 13604, '(1 << 15) -'], ['6.17.2', FHS, 13609, 'savedCdf[ i2 ]'], ['5.18.2', FH, 3988, 'TIP_FRAME_AS_OUTPUT'], ['5.18.2', FH, 3991, 'avg_cdf_type'], ['5.18.2', FH, 3992, 'blendFrame != PRIMARY_REF_NONE'], ['5.18.2', FH, 3993, '!bru_inactive']] }
        ] },
        { id: 'g-ctx', name: 'CDF 고르기', ko: '8.3.2', tools: [
          { id: 't-ctxgen', name: '구문 요소마다의 규칙', ko: 'TileXxxCdf[ ctx ]',
            text: '8.3.2는 구문 요소 이름마다 쓸 CDF 배열과 첨자를 적는다. 첨자는 그 구문 요소를 복호하는 시점의 구문 표 변수 값으로 계산한다. 첨자가 없는 것(`use_gdf`·`bru_mode`·`intrabc_mode` 등)은 CDF 하나를 늘 쓰고, 많은 것은 ctx 하나로, 계수 쪽은 여러 첨자( txSzCtx · ctx · TCQ 상태 비트 등)로 고른다. VVC처럼 bin마다 문맥을 정하지 않고 구문 요소 하나에 CDF 하나를 고른다.',
            links: [{ href: '#fig-nbr', label: '이웃 그림 →' }],
            refs: [['8.3.2', CDFS, 26890, 'reference to a CDF array'], ['8.3.2', CDFS, 26892, 'point that the syntax element is being decoded'], ['8.3.2', CDFS, 26925, 'TileUseGdfCdf'], ['8.3.2', CDFS, 26927, 'TileBruModeCdf']] },
          { id: 't-nbr', name: '이웃 자리 — NPos · NPosBuf', ko: 'add_neighbor',
            text: '블록을 복호하기 전에 add_neighbor를 왼쪽 아래 ( r + bh4 − 1, c − 1 ), 위 오른쪽 ( r − 1, c + bw4 − 1 ), 왼쪽 ( r, c − 1 ), 위 ( r − 1, c ) 차례로 부른다. 타일 안(is_inside)이면 NPosBuf에 둘까지 담고, 거기에 현재 블록과 같은 슈퍼블록 행이라는 조건을 더해 NPos에 둘까지 담는다 — NPos는 위 슈퍼블록 행을 보지 않아 버퍼 없이 쓸 수 있고, NPosBuf는 줄 버퍼가 필요할 수 있다. 앞 둘이 담기면 뒤 둘은 보지 않으며, 같은 자리가 두 번 담길 수도 있다 — 타일 왼쪽 끝의 폭 4 블록, 슈퍼블록 행 맨 위의 높이 4 블록처럼 앞 후보가 빠지고 뒤 후보가 앞의 것과 겹칠 때다. NPosBuf 이웃의 참조 프레임·인트라·단일 예측 여부는 NRefFrame·NIntra·NSingle로 미리 모아 둔다.',
            links: [{ href: '#fig-nbr', label: '이웃 그림 →' }],
            refs: [['5.20.4.1', DB, 6447, 'NNum = 0'], ['5.20.4.1', DB, 6449, 'add_neighbor( r + bh4 - 1, c - 1 )'], ['5.20.4.1', DB, 6452, 'add_neighbor( r - 1, c )'], ['5.20.4.1', DB, 6455, 'NRefFrame'],
              ['5.20.4.1', DB, 6769, 'aboveSbBoundary'], ['5.20.4.1', DB, 6771, 'NNum < 2'], ['5.20.4.1', DB, 6776, 'NNumBuf < 2'], ['5.20.4.1', DB, 6784, 'same superblock row']] },
          { id: 't-ctxnbr', name: '이웃 값으로 세는 ctx', ko: '`skip_flag` · `is_inter` · `use_intrabc` …',
            text: '이웃 블록이 적어 둔 배열을 센다. NPos를 보는 것: `use_intrabc`(INTRA_FRAME 참조인 인터 블록 = IntraBC 이웃 수), `mrl_index`(UsesMrls > 0), `mrl_sec_index`(UsesMrls = 2), `use_dip`, `morph_pred`, `use_most_probable_precision`. NPosBuf를 보는 것: `skip_flag`(Skips 합, 지금 블록이 `skip_mode`면 + SKIP_CONTEXTS >> 1), `skip_mode`, `tip_mode`(TIP_FRAME 참조 이웃 수), `is_inter`(이웃 둘이면 둘 다 인트라 3 · 하나 1 · 없음 0, 하나면 2 × NIntra[ 0 ]), `comp_mode`. `is_cfl`은 크로마 위·왼쪽의 UVCfls를 본다.',
            links: [{ href: '#fig-nbr', label: '이웃 그림 →' }],
            refs: [['8.3.2', CDFS, 26901, 'INTRA_FRAME'], ['8.3.2', CDFS, 26991, 'UsesMrls'], ['8.3.2', CDFS, 27000, '== 2'], ['8.3.2', CDFS, 27274, 'UseDip'], ['8.3.2', CDFS, 27335, 'Skips'],
              ['8.3.2', CDFS, 27338, 'SKIP_CONTEXTS >> 1'], ['8.3.2', CDFS, 27283, 'TIP_FRAME'], ['8.3.2', CDFS, 27260, 'NIntra'], ['8.3.2', CDFS, 26956, 'UVCfls']] },
          { id: 't-ctxsize', name: '블록 크기 · 앞 구문 요소로 고르기', ko: '`region_type` · `do_split` · `cdef_index_minus_1` …',
            text: '이웃이 아닌 값으로 고르는 것도 많다. `region_type`은 블록 표본 수(128 · 512 · 1024 이하)로, `do_split`은 Partition_Size_Adjust[ bSize ] × 4, `rect_type`은 Partition_Size_Adjust_Rect_Type[ bSize ] × 4에 왼쪽·위 블록이 더 작은지를 더해, `inter_intra`·`interintra_mode`는 Size_Group[ MiSize ]로 고른다. 앞 구문 요소나 상태가 배열 자체를 고르기도 한다: `cdef_index_minus_1`은 CdefStrengths(3..8)마다 다른 CDF, `palette_color_idx_y`는 팔레트 크기마다(Table 8.1), `intra_tx_type`·`inter_tx_type`은 변환 집합마다(Table 8.2·8.3), `jmvd_scale_mode`는 `use_amvd`에 따라 다른 CDF를 쓴다.',
            links: [{ href: 'partition.html#t-do_split', label: '분할 카드 — `do_split` →' }],
            refs: [['8.3.2', CDFS, 27015, 'numSamples'], ['8.3.2', CDFS, 27067, 'Partition_Size_Adjust[ bSize ] * 4'], ['8.3.2', CDFS, 27102, 'Partition_Size_Adjust_Rect_Type'], ['8.3.2', CDFS, 27947, 'Size_Group[ MiSize ]'], ['8.3.2', CDFS, 27053, 'CdefStrengths is equal to 3'],
              ['8.3.2', CDFS, 27829, 'Table 8.1'], ['8.3.2', CDFS, 27853, 'Table 8.2'], ['8.3.2', CDFS, 27884, 'Table 8.3'], ['8.3.2', CDFS, 27219, 'use_amvd']] }
        ] },
        { id: 'g-res', name: '계수 구문', ko: '`coeffs( )` · 5.20.7.27 · 5.20.7.28', tools: [
          { id: 't-allzero', name: '블록 전체가 0 — `all_zero`', ko: 'AboveLevelContext · LeftLevelContext',
            text: '`all_zero`가 1이면 계수가 모두 0이다(루마면 TxTypes를 DCT_DCT로 적는다). 루마 ctx: 위·왼쪽 4×4 칸들의 AboveLevelContext·LeftLevelContext를 OR해 4로 자른 top·left로 ( top + left + 3 ) >> 1 — 블록과 변환 크기가 같으면 0, `fsc_mode` · `enable_fsc`면 TXB_SKIP_CONTEXTS − 1. 크로마: 위·왼쪽 가운데 레벨·DC 칸이 0이 아닌 쪽의 수에, U는 + 6, V는 블록이 변환보다 크면 + 3과 U에 계수가 있었으면(EobU ≠ 0) + 6. CDF는 V면 TileVTxbSkipCdf[ ctx ], 아니면 TileTxbSkipCdf[ `is_inter` || `fsc_mode` ][ txSzCtx ][ ctx ]다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['5.20.7.27', CO, 9549, 'all_zero'], ['6.19.7.23', COS, 15120, 'all_zero'], ['8.3.2', CDFS, 27506, 'Min( top, 4 )'], ['8.3.2', CDFS, 27509, 'TXB_SKIP_CONTEXTS - 1'], ['8.3.2', CDFS, 27513, '(top + left + 3) >> 1'],
              ['8.3.2', CDFS, 27530, '( above != 0 ) + ( left != 0 )'], ['8.3.2', CDFS, 27534, 'EobU'], ['8.3.2', CDFS, 27542, 'TileVTxbSkipCdf'], ['8.3.2', CDFS, 27544, 'is_inter || fsc_mode']] },
          { id: 't-eob', name: '끝 위치 — eob', ko: '`eob_pt_*` · `eob_extra` · `eob_extra_bit`',
            text: 'eobMultisize = Min( 가로 log2, 5 ) + Min( 세로 log2, 5 ) − 4로 `eob_pt_16` .. `eob_pt_1024` 가운데 하나를 고른다(ctx = 크로마 2, 아니면 `is_inter`). eobPt는 그 값 + 1이고, 256 이상 칸은 7이 나오면 `eob_pt_*_extra` L(1) 또는 L(2)로 8..11까지 늘린다(`eob_pt_512_extra`는 3이면 안 된다). eob = eobPt < 2 ? eobPt : ( 1 << ( eobPt − 2 ) ) + 1을 바탕으로, eobPt ≥ 3이면 그다음 비트를 `eob_extra` S()로, 나머지 아래 비트를 `eob_extra_bit` L(1)로 더한다. eob는 마지막 0 아닌 계수의 스캔 번호 + 1이다. 32 넘는 변은 32까지만 읽는다(segEob).',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['5.20.7.27', CO, 9564, 'eobMultisize'], ['5.20.7.27', CO, 9566, 'eobCtx'], ['5.20.7.27', CO, 9582, 'eob_pt_256_extra'], ['5.20.7.27', CO, 9604, '( 1 << ( eobPt - 2 ) ) + 1'], ['5.20.7.27', CO, 9606, 'eob_extra'],
              ['5.20.7.27', CO, 9611, 'eob_extra_bit'], ['6.19.7.23', COS, 15138, 'eob_pt_512_extra'], ['6.19.7.23', COS, 15140, 'one plus the index'], ['5.20.7.27', CO, 9535, 'segEob'], ['8.3.2', CDFS, 27548, 'eobCtx']] },
          { id: 't-base', name: '레벨 — `coeff_base_eob` · `coeff_base`', ko: '첫 고리 · LF/HF',
            text: '첫 고리는 c = eob − 1에서 0으로 돌며 레벨만 읽는다. 마지막 자리는 `coeff_base_eob`(0이 아님을 알므로 값 + 1, ctx는 c가 0인지·넓이의 1/8 · 1/4 이하인지로 넷), 나머지는 `coeff_base`다. get_lf_limits가 저주파 자리(루마 2D는 행 + 열 < 4, H·V 계열은 첫 두 열·행, 크로마는 2D면 첫 자리 · H·V면 첫 열·행)를 가르며, 저주파는 값이 0..5, 고주파는 0..3이다. ctx는 Sig_Ref_Diff_Offset의 이웃(루마 다섯, 크로마는 2D 셋 · 1D 둘 — 오른쪽·아래 쪽이라 거꾸로 돌며 이미 읽은 자리)의 Level을 3 또는 5로 잘라 더한 mag로 ( mag + 1 ) >> 1을 만든 뒤 자리별로 나눈다(루마 저주파 2D: DC · 행 + 열 < 2 · 나머지, 루마 고주파 2D: 행 + 열 < 6 · < 8 · 나머지, 1D 고주파는 한 갈래). 루마는 TCQ 상태의 ( tcqState >> 1 ) & 1이 CDF를 한 번 더 고르고, parity hiding으로 숨긴 DC는 TileCoeffBasePhCdf(값 0..3)를 쓴다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }, { href: 'quant.html#t-tcqparse', label: '역양자화 카드 — 계수 속 상태 →' }, { href: 'transform.html#t-scan', label: '역변환 카드 — 스캔 →' }],
            refs: [['5.20.7.27', CO, 9688, 'c = eob - 1'], ['5.20.7.27', CO, 9693, 'coeff_base_eob'], ['5.20.7.27', CO, 9694, 'coeff_base_eob + 1'], ['5.20.7.27', CO, 9805, '(row + col) < 4'], ['8.3.2', CDFS, 27576, 'Sig_Ref_Diff_Offset'], ['8.3.2', CDFS, 27573, 'TX_CLASS_2D ? 3 : 2'], ['5.20.7.27', CO, 9807, 'col < 1'],
              ['8.3.2', CDFS, 27578, 'magLimit'], ['8.3.2', CDFS, 27620, 'ctx2 + 15'], ['8.3.2', CDFS, 27584, '( mag + 1 ) >> 1'], ['8.3.2', CDFS, 27612, 'row + col < 6'], ['8.3.2', CDFS, 27625, 'TileCoeffBasePhCdf'], ['8.3.2', CDFS, 27631, '(tcqState >> 1) & 1'],
              ['8.3.2', CDFS, 27642, 'SIG_COEF_CONTEXTS_EOB - 4'], ['3', SYM, C('LF_BASE_SYMBOLS')[1], 'LF_BASE_SYMBOLS']] },
          { id: 't-br', name: '레벨 더하기 — `coeff_br`', ko: 'Mag_Ref_Offset_With_Tx_Class',
            text: '레벨이 기준(저주파 LF_NUM_BASE_LEVELS = 4, 고주파 NUM_BASE_LEVELS = 2)을 넘으면 `coeff_br`(0..3)를 한 번 읽어 더한다 — 크로마 저주파는 읽지 않는다. 그래서 산술 부호로 닿는 레벨은 고주파 6, 루마 저주파 8, 크로마 저주파 5다. ctx는 Mag_Ref_Offset_With_Tx_Class의 세(크로마 1D는 두) 이웃 Level을 MAX_BASE_BR_RANGE − 1로 잘라 더한 mag로 Min( ( mag + 1 ) >> 1, 6 )을 만들고, 루마는 DC가 2D면 그대로·1D면 + 7, 그 밖 저주파면 + 7이다. CDF는 크로마 TileCoeffBrUvCdf, 루마 저주파 TileCoeffBrLfCdf, 고주파 TileCoeffBrCdf.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['5.20.7.27', CO, 9699, 'baseLevels'], ['5.20.7.27', CO, 9700, '!(isLf && plane > 0)'], ['8.3.2', CDFS, 27770, 'MAX_BASE_BR_RANGE - 1'], ['8.3.2', CDFS, 27774, 'Min( ( mag + 1 ) >> 1, 6 )'],
              ['8.3.2', CDFS, 27779, 'mag + 7'], ['8.3.2', CDFS, 27795, 'Mag_Ref_Offset_With_Tx_Class'], ['8.3.2', CDFS, 27819, 'TileCoeffBrUvCdf'], ['3', SYM, C('MAX_BASE_BR_RANGE')[1], 'MAX_BASE_BR_RANGE']] },
          { id: 't-golomb', name: '큰 값 — `read_quant( )`', ko: 'hrLevelAvg · q_length_bit · golomb_length_bit',
            text: '둘째 고리에서 레벨이 maxLevel(− 1, TCQ면)에 닿은 계수는 나머지 x를 등확률 비트로 읽는다. 길이 m = Clip3( 1, 6, GetMsb( predLevel ) )는 앞 계수들의 hrLevelAvg에서 오고(predLevel = hrLevelAvg, 숨긴 DC면 >> 1), cMax = Min( m + 4, 6 )이다. `q_length_bit`를 1이 나올 때까지(최대 cMax개) 읽어 q를 얻고 — q < cMax면 xBase = q << m, 뒤 길이 m — q = cMax면 `golomb_length_bit`로 길이를 k = m + 1부터 늘린다. x = xBase + `coeff_rem` L(length)이고, hrLevelAvg = ( ( x << lvlShift ) + hrLevelAvg ) >> 1로 바뀐다 — 블록 안에서 큰 값이 이어지면 길이가 자란다. TCQ면 quant += x << 1이다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['5.20.7.28', RQ, 9846, 'maxLevel - allowTcq'], ['5.20.7.28', RQ, 9849, 'GetMsb( predLevel )'], ['5.20.7.28', RQ, 9851, 'Min( m + 4, 6 )'], ['5.20.7.28', RQ, 9853, 'q_length_bit'], ['5.20.7.28', RQ, 9862, 'golomb_length_bit'],
              ['5.20.7.28', RQ, 9870, 'coeff_rem'], ['5.20.7.28', RQ, 9872, 'hrLevelAvg'], ['5.20.7.28', RQ, 9873, 'allowTcq ? 1 : 0'], ['6.19.7.24', RQS, 15174, 'length is equal to 20'], ['4.8', MATH, 1007, 'GetMsb']] },
          { id: 't-sign', name: '부호', ko: '`dc_sign` · `dc_sign_horz_vert` · `sign_bit`',
            text: '0이 아닌 계수(또는 숨긴 DC가 sumAbs1로 0이 아니게 될 자리)마다 부호를 읽는다. 루마 DC는 `dc_sign` S() — ctx는 위·왼쪽 칸들의 DC 부호(AboveDcContext · LeftDcContext가 1이면 −1, 2면 +1)를 더한 합이 음수 1 · 양수 2 · 0이면 0. H 계열의 첫 열·V 계열의 첫 행 루마 계수는 `dc_sign_horz_vert`(ctx 0). 그 밖은 `sign_bit` L(1) — 등확률이다. CDF는 TileDcSignCdf[ ptype ][ isHidden ][ ctx ]로 숨김 여부도 첨자다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }, { href: 'quant.html#t-ph', label: '역양자화 카드 — parity hiding →' }],
            refs: [['5.20.7.27', CO, 9724, 'isHidden && c == 0 && sumAbs1 > 0'], ['5.20.7.27', CO, 9726, 'dc_sign'], ['5.20.7.27', CO, 9730, 'dc_sign_horz_vert'], ['5.20.7.27', CO, 9737, 'sign_bit'],
              ['8.3.2', CDFS, 27718, 'dcSign--'], ['8.3.2', CDFS, 27743, 'TileDcSignCdf[ ptype ][ isHidden ][ ctx ]'], ['8.3.2', CDFS, 27745, 'dc_sign_horz_vert'], ['6.19.7.23', COS, 15158, 'sign_bit']] },
          { id: 't-levelctx', name: '이웃 변환 블록에 남기는 값', ko: 'culLevel · dcCategory',
            text: '블록을 다 읽으면 culLevel = 계수 크기를 차례로 더해 4로 자른 값을 AboveLevelContext·LeftLevelContext에, dcCategory(DC가 음수 1 · 양수 2 · 0이면 0)를 AboveDcContext·LeftDcContext에 블록 폭·높이의 4×4 칸마다 적는다. 오른쪽·아래 변환 블록의 `all_zero`와 `dc_sign` ctx가 이 값을 읽는다. 위 값은 타일 시작 때(clear_above_context), 왼쪽 값은 슈퍼블록 줄마다(clear_left_context) 0으로 지운다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['5.20.7.27', CO, 9759, 'dcCategory'], ['5.20.7.27', CO, 9761, 'culLevel = Min(4, culLevel + quant)'], ['5.20.7.27', CO, 9777, 'AboveLevelContext'], ['6.19.7.23', COS, 15166, 'AboveDcContext'],
              ['5.20.2.1', DTS, 5657, 'clear_above_context'], ['5.20.2.1', DTS, 5671, 'clear_left_context'], ['6.19.2.1', DTSS, 14242, 'LeftLevelContext']] },
          { id: 't-fsc', name: 'IDTX 정방향 계수 구문', ko: 'useFsc · `coeff_base_bob` · `idtx_sign`',
            text: '`enable_fsc`이고 IDTX 루마 블록이며 `fsc_mode` 또는 인터면 useFsc다. 그러면 eob를 segEob − eob = bob로 바꿔 스캔 bob부터 정방향으로 돈다: 첫 자리 `coeff_base_bob`(값 + 1), 그 뒤 `coeff_base_idtx`, 기준을 넘으면 `coeff_br_idtx`. ctx는 왼쪽·위 두 이웃이다. 둘째 고리는 0부터 0 아닌 계수마다 `idtx_sign` S() — 왼쪽·위·왼쪽 위 부호 합으로 ctx — 이고 `read_quant`에 TCQ·숨김이 없다.',
            links: [{ href: 'transform.html#t-fsc', label: '역변환 카드 — FSC →' }],
            refs: [['5.20.7.27', CO, 9629, 'useFsc'], ['5.20.7.27', CO, 9644, 'bob = segEob - eob'], ['5.20.7.27', CO, 9650, 'coeff_base_bob'], ['5.20.7.27', CO, 9667, 'idtx_sign'], ['8.3.2', CDFS, 27676, 'Level[ row ][ col - 1 ]'], ['8.3.2', CDFS, 27695, 'QuantSign']] }
        ] },
        { id: 'g-multi', name: '큰 값을 여러 단으로', ko: 'S() + L(n) · S() 이어 붙이기', tools: [
          { id: 't-escape', name: '탈출 심볼 뒤 등확률 비트', ko: '`delta_q_abs` · `eob_pt_*_extra`',
            text: 'S()는 8값까지라 큰 범위는 탈출 값을 둔다. `delta_q_abs`(0..7)가 DELTA_Q_SMALL(7)이면 `delta_q_rem_bits` L(3)을 읽어 하나 더하고 `delta_q_abs_bits` L(rem_bits)로 delta_q_abs = abs_bits + ( 1 << rem_bits ) + DELTA_Q_SMALL − 2를 만든다. 부호는 `delta_q_sign_bit` L(1). eob도 같은 꼴이다: `eob_pt_*`가 7이면 `eob_pt_*_extra` L(1)·L(2), 그다음 위 비트 하나만 `eob_extra` S()이고 나머지는 `eob_extra_bit` L(1)이다.',
            links: [{ href: 'quant.html#t-deltaq', label: '역양자화 카드 — delta q →' }, { href: '#t-eob', label: 'eob →' }],
            refs: [['5.20.5.11', QD, 7453, 'delta_q_abs'], ['5.20.5.11', QD, 7455, 'L(3)'], ['5.20.5.11', QD, 7457, 'delta_q_abs_bits'], ['5.20.5.11', QD, 7459, 'DELTA_Q_SMALL - 2'], ['5.20.5.11', QD, 7462, 'delta_q_sign_bit'],
              ['3', SYM, C('DELTA_Q_SMALL')[1], 'DELTA_Q_SMALL'], ['5.20.7.27', CO, 9606, 'eob_extra']] },
          { id: 't-split', name: '값 하나를 여러 심볼로', ko: '`y_mode_set` · `cdef_index0` · `mv( )`',
            text: '루마 모드는 `y_mode_set`(4값) S()가 0이면 `y_mode_index` S()(8값)를, 그것이 마지막 값이면 `y_mode_offset` S()를 더 읽고, 0이 아니면 `y_second_mode` L(4)로 나머지 집합 안 자리를 읽는다. CDEF 강도는 `cdef_index0` S()가 1이면 cdef_idx 0이고, 0이면 CdefStrengths가 2일 때 1로 정하며 그보다 크면 `cdef_index_minus_1` S()를 이어 그 값 + 1이다. 움직임 벡터 차는 `shell_set`·`shell_class`·`shell_offset_*`·`col_mv_greater`·`col_mv_index`를 이어 쓰고 `col_remainder`는 NS(n)이다. 각 단계가 자기 CDF를 가지므로 앞 단계의 값이 뒤 단계의 확률을 가른다.',
            links: [{ href: 'intra.html#t-y_mode_set', label: '인트라 카드 — `y_mode_set` →' }, { href: 'inter.html#t-mvd', label: '인터 카드 — MVD →' }],
            refs: [['5.20.5.5', RIY, 7080, 'y_mode_set'], ['5.20.5.5', RIY, 7085, 'y_mode_offset'], ['5.20.5.5', RIY, 7089, 'y_second_mode'], ['5.20.10.1', RCD, 10589, 'cdef_index0'], ['5.20.10.1', RCD, 10592, 'CdefStrengths == 2'], ['5.20.10.1', RCD, 10595, 'cdef_index_minus_1'],
              ['5.20.7.20', MVS, 8963, 'shell_class'], ['5.20.7.20', MVS, 9012, 'NS(n)']] },
          { id: 't-literal', name: '타일 안의 L(n) · NS(n)', ko: '등확률로 두는 것',
            text: '확률을 배울 만하지 않은 값은 CDF 없이 L(n)·NS(n)으로 산술 부호 흐름에 넣는다: 계수의 `sign_bit`·`eob_extra_bit`·`q_length_bit`·`golomb_length_bit`·`coeff_rem`, `delta_q_sign_bit`, 루마 모드의 `y_second_mode`, 팔레트 첫 색 인덱스 `color_index_map_y` NS(PaletteSizeY), 루프 복원의 `wiener_ns_rem` 등. read_bool은 CDF를 고치지 않지만 FrameSymbolCount에는 비트마다 1씩 들어간다.',
            links: [{ href: '#fig-symbol', label: '스텝 실행기 →' }],
            refs: [['5.20.7.27', CO, 9737, 'L(1)'], ['5.20.7.28', RQ, 9870, 'L(length)'], ['5.20.8.4', PTS, 10414, 'NS(PaletteSizeY)'], ['5.20.10.6', RWN, 10928, 'L(bits)'], ['8.2.5', LIT, 26793, 'FrameSymbolCount += n']] }
        ] },
        { id: 'g-bound', name: 'OBU 길이 · 타일 크기 · 끝맺음', ko: '부록 B · 5.2 · 5.18.7 · 5.20.1', tools: [
          { id: 't-obusize', name: 'OBU 길이', ko: '`num_bytes_in_obu` · obuPayloadSize',
            text: 'OBU 헤더는 `obu_header_extension_flag` f(1) · `obu_type` f(5) · `obu_tlayer_id` f(2)(확장이면 `obu_mlayer_id` f(3) · `obu_xlayer_id` f(5))뿐이고 크기 필드가 없다. 부록 B의 길이 구분 꼴은 OBU마다 앞에 `num_bytes_in_obu` leb128()을 두고 `open_bitstream_unit( num_bytes_in_obu )`을 부른다. 페이로드 크기는 sz − 1 − `obu_header_extension_flag`다. 부록 B는 컨테이너가 다른 방법으로 OBU를 묶어도 된다고 적는다. 시작 코드나 에뮬레이션 방지 바이트는 규격에 없다.',
            links: [{ href: '#fig-desc', label: '파서(leb128) →' }],
            refs: [['B.2', LDB, 29018, 'num_bytes_in_obu'], ['B.2', LDB, 29019, 'open_bitstream_unit'], ['B.3', LDBS, 29028, 'length in bytes'], ['B.1', 'Overview', 29011, 'other methods'], ['5.2.2', OBH, 1445, 'obu_header_extension_flag'], ['5.2.1', OBU, 1337, 'obuPayloadSize']] },
          { id: 't-trailing', name: '끝 비트와 바이트 정렬', ko: '`trailing_bits( )` · `byte_alignment( )`',
            text: '`trailing_bits( nbBits )`는 `trailing_one_bit`(1) 하나와 나머지 `trailing_zero_bit`(0)들로, 바이트를 맞추고 0 바이트로 OBU를 채울 수도 있다. `byte_alignment( )`는 비트 위치가 8의 배수가 될 때까지 `zero_bit`(0)를 읽는다 — 1 없이 0만이다. 타일 그룹 헤더는 `byte_alignment( )`로 끝나고, 타일 데이터의 끝 비트는 exit_symbol이 검사한다.',
            links: [{ href: '#t-exit', label: 'exit_symbol →' }],
            refs: [['5.2.3', TRB, 1462, 'trailing_one_bit'], ['5.2.3', TRB, 1465, 'trailing_zero_bit'], ['6.2.3', TRBS, 11176, 'zero padding bytes'], ['5.2.4', BAL, 1475, 'get_position( ) & 7'], ['5.2.4', BAL, 1476, 'zero_bit'], ['5.19', TGO, 5593, 'byte_alignment']] },
          { id: 't-tilesize', name: '타일 크기', ko: '`tile_size_minus_1` · TileSizeBytes',
            text: '타일이 둘 이상이면(bridge · TIP 출력 프레임이 아니면) `tile_info( )`가 `tile_size_bytes_minus_1` f(2)를 읽어 TileSizeBytes(1..4)를 정한다. 타일 그룹 페이로드는 마지막이 아닌 타일 앞마다 `tile_size_minus_1` le(TileSizeBytes)를 읽어 tileSize를 얻고 남은 sz에서 뺀다. 마지막 타일은 남은 sz 전부이며 OBU의 끝 비트까지 든다. tileSize에는 exit_symbol이 건너뛰는 채움이 들고, 그 값이 init_symbol( tileSize )의 sz다. bridge 프레임은 타일 크기를 읽지 않고 산술 복호도 하지 않는다.',
            links: [{ href: '#fig-tile', label: '타일 그림 →' }],
            refs: [['5.18.7.2', TI, 4564, 'tile_size_bytes_minus_1'], ['5.18.7.2', TI, 4565, 'TileSizeBytes'], ['5.20.1', TGP, 5612, 'tileSize = sz'], ['5.20.1', TGP, 5614, 'le(TileSizeBytes)'], ['5.20.1', TGP, 5616, 'sz -= tileSize + TileSizeBytes'],
              ['5.20.1', TGP, 5633, '!IsBridge'], ['6.19.1', TGPS, 14228, 'padding bytes']] },
          { id: 't-ctxtile', name: 'CDF를 넘길 타일 고르기', ko: '`context_update_tile_id` f(n)',
            text: '타일이 둘 이상이고 평균을 쓰지 않으면(`enable_avg_cdf` 0 또는 `avg_cdf_type` 0) `context_update_tile_id`를 n = TileRowsLog2 + TileColsLog2비트로 읽는다. TileRowsLog2·TileColsLog2는 tile_log2( 1, 타일 수 ) — 타일 수를 담는 가장 작은 2의 거듭제곱 지수다. 값은 TileCols × TileRows보다 작아야 한다. 타일이 하나이거나 bridge · TIP 출력 프레임이면 0으로 둔다. 평균일 때는 읽지도 정하지도 않는다(쓰이지 않는다).',
            links: [{ href: '#fig-tile', label: '타일 그림 →' }, { href: 'partition.html#t-uniform_tile_spacing_flag', label: '분할 카드 — 타일 배치 →' }],
            refs: [['5.18.7.2', TI, 4558, 'TileCols > 1 || TileRows > 1'], ['5.18.7.2', TI, 4560, '!enable_avg_cdf || !avg_cdf_type'], ['5.18.7.2', TI, 4561, 'TileRowsLog2 + TileColsLog2'], ['5.18.7.2', TI, 4567, 'context_update_tile_id = 0'],
              ['5.18.7.3', TPS, 4671, 'tile_log2(1, tileRows)'], ['5.18.7.7', 'Tile size calculation function', 4743, 'smallest value for k'], ['6.17.7.2', TIS, 13842, 'less than TileCols * TileRows']] }
        ] }
      ],
      after: '엔트로피 복호가 낸 구문 요소 값은 분할·예측·변환·역양자화·루프 필터 단계의 입력이 된다. 계수 값 Quant에서 변환 계수를 만드는 일은 역양자화 카드, 역변환은 역변환 카드에 있다.'
    },

    figure: {
      lead: '규격 과정을 그대로 따라 계산하는 그림 여섯 개입니다. Prob_Inc · Para_Adjustment_List · 기본 CDF · Sig_Ref_Diff_Offset · 변환 크기 표는 all_tables.h에서, 상수(Table 3.1)와 Mag_Ref_Offset_With_Tx_Class · Tcq_Next_State는 규격 본문에서 스크립트로 옮겼습니다.',
      notes: [
        { text: '규격 글자: 8.2.2가 Tile 접두로 복사하는 CDF 이름 목록과 init_non_coeff_cdfs · init_coeff_cdfs가 초기화하는 배열(8.2.4 · 7.5 · 7.23이 "init_coeff_cdfs와 init_non_coeff_cdfs에 나오는 배열"이라 부르는 집합)이 다르다. 목록에는 TileUseDeltaWarpCdf · TileWedgeAngleDirCdf · TileWedgeAngle0Cdf · TileWedgeAngle1Cdf가 있지만 이를 초기화하거나 쓰는 곳이 없고, 8.3.2가 쓰고 초기화도 되는 TileShellOffsetClass2Cdf · TileWedgeQuadCdf · TileWedgeAngleCdf는 목록에 없다. 8.3.2의 `shell_class`는 TileJointShellPClassQCdf(P · Q 자리 표시)로 적고 목록은 P · Q를 풀어 적는다.',
          refs: [['8.2.2', INIT, 26528, 'TileUseDeltaWarpCdf'], ['8.2.2', INIT, 26647, 'TileWedgeAngleDirCdf'], ['8.3.2', CDFS, 27470, 'TileShellOffsetClass2Cdf'], ['8.3.2', CDFS, 27962, 'TileWedgeQuadCdf'], ['8.3.2', CDFS, 27964, 'TileWedgeAngleCdf'],
            ['6.17.2', FHS, 13500, 'ShellOffsetClass2Cdf'], ['6.17.2', FHS, 13537, 'WedgeQuadCdf'], ['8.3.2', CDFS, 27462, 'TileJointShellPClassQCdf']] },
        { text: '규격 글자: 8.2.4는 평균의 원본이 Tile 접두 배열이라고 적지만, 같은 절의 예는 avg_cdf( SavedIdentityRowYCdf[ i ], IdentityRowYCdf[ i ], 4 )로 접두 없는 배열을 넘긴다. avg_cdf 함수 본문의 닫는 중괄호도 빠져 있다. 그림은 본문 문장(Tile 배열)대로 계산한다.',
          refs: [['8.2.4', EXIT, 26755, 'prefixed with "Tile"'], ['8.2.4', EXIT, 26763, 'IdentityRowYCdf[ i ]'], ['8.2.4', EXIT, 26781, 'tilecdf[ sz - 1 ]']] },
        { text: '규격 글자: `delta_q_rem_bits` · `delta_q_abs_bits`의 의미(6.19.5.11)는 절댓값이 ( 1 << `delta_q_rem_bits` ) + `delta_q_abs_bits` + 1 꼴이라고 적지만, 구문(5.20.5.11)은 `delta_q_rem_bits`를 하나 늘린 뒤 `delta_q_abs_bits` + ( 1 << delta_q_rem_bits ) + DELTA_Q_SMALL − 2로 계산한다(DELTA_Q_SMALL = 7). 두 식은 같은 값을 내지 않는다.',
          refs: [['6.19.5.11', QDS, 14583, '(1 << delta_q_rem_bits) + delta_q_abs_bits + 1'], ['5.20.5.11', QD, 7456, 'delta_q_rem_bits++'], ['5.20.5.11', QD, 7459, 'DELTA_Q_SMALL - 2']] },
        { text: '규격 글자: 6.2.3의 NOTE는 "타일 그룹 OBU와 frame OBU"의 끝 비트를 exit_symbol이 소비한다고 적지만, Table 6.1에 frame OBU라는 유형은 없다(산술 부호를 쓰는 OBU는 is_tile_group( )의 여섯 유형이다).',
          refs: [['6.2.3', TRBS, 11170, 'frame OBUs'], ['5.2.1', OBU, 1418, 'OBU_RAS_FRAME']] },
        { text: '타일이 여럿이고 `enable_avg_cdf` · `avg_cdf_type`이 모두 1이면 `tile_info( )`는 `context_update_tile_id`를 읽지도 0으로 두지도 않는다 — 0으로 두는 갈래는 타일이 하나이거나 bridge · TIP 출력 프레임일 때다. 그 경우 exit_symbol이 copyCdf를 보지 않으므로 값이 쓰이지 않는다.',
          refs: [['5.18.7.2', TI, 4559, 'TIP_FRAME_AS_OUTPUT'], ['5.18.7.2', TI, 4560, '!enable_avg_cdf || !avg_cdf_type'], ['5.18.7.2', TI, 4567, 'context_update_tile_id = 0'], ['8.2.4', EXIT, 26746, 'enable_avg_cdf && avg_cdf_type']] },
        { text: '그림의 가정: 심볼 복호기 스텝 실행기는 s 요청마다 같은 CDF 한 줄을 쓰고(실제로는 구문 요소마다 8.3.2가 고른 CDF), 비트열이 sz보다 짧으면 모자란 비트를 0으로 읽는다. 프리셋 비트열은 8.2의 거꾸로를 따라가는 부호화기(규격 밖, 이 페이지를 위해 만든 것)로 만들어 끝 비트 검사를 통과한다. "VVC 카드와 같은 비트열" 프리셋은 AV2 부호화기가 만든 것이 아니라 끝 비트 검사에 걸릴 수 있다. 이웃 그림은 이웃 자리의 배열 값을 고른 상태로 넣고, 계수 계산기는 `fsc_mode` · 무손실을 다루지 않으며 이웃 변환 블록의 값을 칸마다 같다고 본다.' }
      ],
      tables: [
        { id: 'at-consts', title: '엔트로피 복호 상수 (3절 Table 3.1)',
          lead: '식으로 적힌 상수(LF_NUM_BASE_LEVELS 등)는 값을 풀어 함께 적었습니다.',
          columns: ['상수', '값', '설명 (규격 문장)'],
          rows: ['EC_PROB_SHIFT', 'NUM_PARA_COMBINATIONS', 'NUM_PARA_INTERVALS', 'NUM_BASE_LEVELS', 'LF_BASE_SYMBOLS', 'LF_NUM_BASE_LEVELS', 'COEFF_BASE_RANGE', 'BR_CDF_SIZE', 'MAX_BASE_BR_RANGE',
            'PHTHRESH', 'COEFF_CDF_Q_CTXS', 'EOB_PLANE_CTXS', 'SIG_COEF_CONTEXTS', 'SIG_COEF_CONTEXTS_EOB', 'SIG_COEF_CONTEXTS_UV', 'LF_SIG_COEF_CONTEXTS', 'LF_SIG_COEF_CONTEXTS_2D', 'LF_SIG_COEF_CONTEXTS_2D_UV',
            'SIG_REF_DIFF_OFFSET_NUM', 'LEVEL_CONTEXTS', 'LF_LEVEL_CONTEXTS', 'LEVEL_CONTEXTS_UV', 'TXB_SKIP_CONTEXTS', 'V_TXB_SKIP_CONTEXTS', 'DC_SIGN_CONTEXTS', 'DC_SIGN_GROUPS', 'COEFF_BASE_PH_CONTEXTS',
            'DELTA_Q_SMALL', 'SKIP_CONTEXTS', 'IS_INTER_CONTEXTS'].map(function (n) {
            var c = C(n);
            return { cells: ['`' + n + '`', (c[2] ? '`' + c[2] + '` = ' : '') + c[0], c[3].replace(/`/g, '')], refs: [['3', SYM, c[1], n]] };
          }) },
        { id: 'at-probinc', title: 'Prob_Inc — 심볼마다 더하는 최소 폭 (9.2)',
          lead: '행은 N − 2(N = 심볼 값의 수), 열은 심볼 번호입니다. 마지막 심볼 칸은 늘 0입니다.',
          columns: ['N'].concat([0, 1, 2, 3, 4, 5, 6, 7].map(function (s) { return '심볼 ' + s; })),
          rows: [0, 1, 2, 3, 4, 5, 6].map(function (k) {
            var o = { cells: [String(k + 2)].concat(TB.PROB_INC.v.slice(k * 8, k * 8 + 8).map(function (v, s) { return s < k + 2 ? String(v) : '—'; })) };
            if (k === 0) { o.refs = [['9.2', 'prob_inc.h', TB.PROB_INC.line, 'Prob_Inc', 'av2tables'], ['8.2.6', SYMD, 26826, 'Prob_Inc[ N - 2 ][ symbol ]']]; }
            return o;
          }) },
        { id: 'at-para', title: 'Para_Adjustment_List — 속도 번호마다 더하는 값 (9.2)',
          lead: '행 번호는 CDF 배열의 cdf[ N − 1 ](속도 번호), 세 값은 timeInterval 0 · 1 · 2(count 0..15 · 16..31 · 32)에 더하는 수입니다. 125행을 다섯 줄씩 묶었습니다. 이 카드가 실은 기본 CDF의 속도 번호는 0..93 안에 있습니다.',
          columns: ['행', '+0', '+1', '+2', '+3', '+4'],
          rows: (function () {
            var o = [];
            for (var r = 0; r < 125; r += 5) {
              var cells = [r + '..' + (r + 4)];
              for (var j = 0; j < 5; j++) { var k = r + j; cells.push('{ ' + TB.PARA.v.slice(k * 3, k * 3 + 3).join(', ') + ' }'); }
              var row = { cells: cells };
              if (r === 0) { row.refs = [['9.2', 'para_adjustment_list.h', TB.PARA.line, 'Para_Adjustment_List', 'av2tables'], ['8.2.6', SYMD, 26855, 'Para_Adjustment_List']]; }
              o.push(row);
            }
            return o;
          })() },
        { id: 'at-cdfs', title: '그림이 쓰는 기본 CDF (9.3)',
          lead: '9.3의 기본 CDF 180개 가운데 이 카드의 그림이 쓰는 것만 실었습니다. 계수 CDF는 맨 앞 차원이 `base_q_idx`로 고르는 네 벌(COEFF_CDF_Q_CTXS)입니다. "첫 줄"은 맨 앞 첨자들이 모두 0인 줄이며 누적 값 | 속도 번호 | count 꼴입니다.',
          columns: ['배열', '차원 (마지막은 N + 1)', '구문 요소', '첫 줄'],
          rows: [['Default_Skip_Cdf', 'skip_flag'], ['Default_Skip_Mode_Cdf', 'skip_mode'], ['Default_Is_Inter_Cdf', 'is_inter'], ['Default_Intrabc_Cdf', 'use_intrabc'], ['Default_Mrl_Index_Cdf', 'mrl_index'],
            ['Default_Mrl_Sec_Index_Cdf', 'mrl_sec_index'], ['Default_Use_Dip_Cdf', 'use_dip'], ['Default_Tip_Mode_Cdf', 'tip_mode'], ['Default_Delta_Q_Cdf', 'delta_q_abs'], ['Default_Dip_Mode_Cdf', 'dip_mode'],
            ['Default_Cfl_Sign_Cdf', 'cfl_alpha_signs'], ['Default_Y_Mode_Set_Cdf', 'y_mode_set'], ['Default_Identity_Row_Y_Cdf', 'identity_row_y'], ['Default_Txb_Skip_Cdf', 'all_zero'], ['Default_V_Txb_Skip_Cdf', 'all_zero (V)'],
            ['Default_Eob_Pt_16_Cdf', 'eob_pt_16'], ['Default_Eob_Pt_1024_Cdf', 'eob_pt_1024'], ['Default_Eob_Extra_Cdf', 'eob_extra'], ['Default_Coeff_Base_Eob_Cdf', 'coeff_base_eob'], ['Default_Coeff_Base_Cdf', 'coeff_base'],
            ['Default_Coeff_Base_Lf_Cdf', 'coeff_base (저주파)'], ['Default_Coeff_Base_Ph_Cdf', 'coeff_base (숨긴 DC)'], ['Default_Coeff_Br_Cdf', 'coeff_br'], ['Default_Coeff_Br_Lf_Cdf', 'coeff_br (저주파)'], ['Default_Dc_Sign_Cdf', 'dc_sign']].map(function (r) {
            var t = TB.CDF[r[0]], first = cdfRow(r[0], t.d.slice(0, -1).map(function () { return 0; }));
            var hdr = r[0].replace(/^Default_/, '').toLowerCase() + '.h';
            return { cells: ['`' + r[0] + '`', t.d.map(function (x) { return '[ ' + x + ' ]'; }).join(''), '`' + r[1].replace(/ \(.*$/, '') + '`' + (r[1].indexOf('(') > 0 ? r[1].replace(/^[^(]*/, ' ') : ''),
              first.slice(0, first.length - 2).join(' · ') + ' | ' + first[first.length - 2] + ' | ' + first[first.length - 1]], refs: [['9.3', 'default_' + hdr, t.line, r[0], 'av2tables']] };
          }) },
        { id: 'at-coefse', title: '계수 구문 요소 — 서술자와 CDF (5.20.7.27 · 8.3.2)',
          columns: ['구문 요소', '서술자 · 값', 'CDF (첨자)'],
          rows: [
            { cells: ['`all_zero`', 'S() 0..1', 'TileTxbSkipCdf[ `is_inter` || `fsc_mode` ][ txSzCtx ][ ctx ] · V는 TileVTxbSkipCdf[ ctx ]'], refs: [['5.20.7.27', CO, 9549, 'all_zero'], ['8.3.2', CDFS, 27544, 'TileTxbSkipCdf']] },
            { cells: ['`eob_pt_16` .. `eob_pt_1024`', 'S() 5 · 6 · 7 · 8 · 8 · 8 · 8값', 'TileEobPtXCdf[ eobCtx ]'], refs: [['5.20.7.27', CO, 9568, 'eob_pt_16'], ['8.3.2', CDFS, 27548, 'eobCtx']] },
            { cells: ['`eob_pt_256_extra` · `_512_extra` · `_1024_extra`', 'L(1) · L(2) · L(2)', '—'], refs: [['5.20.7.27', CO, 9582, 'L(1)'], ['5.20.7.27', CO, 9590, 'L(2)']] },
            { cells: ['`eob_extra` · `eob_extra_bit`', 'S() 0..1 · L(1)', 'TileEobExtraCdf (첨자 없음)'], refs: [['8.3.2', CDFS, 27562, 'TileEobExtraCdf'], ['5.20.7.27', CO, 9611, 'L(1)']] },
            { cells: ['`coeff_base_eob`', 'S() 고주파 0..2 · 저주파 0..4 (+ 1이 level)', '루마 TileCoeffBase(Lf)EobCdf[ txSzCtx ][ ctx ] · 크로마 TileCoeffBase(Lf)EobUvCdf[ ctx ]'], refs: [['5.20.7.27', CO, 9694, 'coeff_base_eob + 1'], ['8.3.2', CDFS, 27656, 'TileCoeffBaseLfEobCdf']] },
            { cells: ['`coeff_base`', 'S() 고주파 0..3 · 저주파 0..5', '루마 TileCoeffBase(Lf)Cdf[ txSzCtx ][ ctx ][ TCQ 비트 ] · 크로마 TileCoeffBase(Lf)UvCdf[ uvCtx ] · 숨긴 DC TileCoeffBasePhCdf'], refs: [['5.20.7.27', CO, 9696, 'coeff_base'], ['8.3.2', CDFS, 27631, 'TileCoeffBaseLfCdf']] },
            { cells: ['`coeff_br`', 'S() 0..3', 'TileCoeffBrCdf · TileCoeffBrLfCdf · TileCoeffBrUvCdf[ ctx ]'], refs: [['5.20.7.27', CO, 9701, 'coeff_br'], ['8.3.2', CDFS, 27823, 'TileCoeffBrCdf']] },
            { cells: ['`dc_sign` · `dc_sign_horz_vert` · `sign_bit`', 'S() · S() · L(1)', 'TileDcSignCdf[ ptype ][ isHidden ][ ctx ] · 같은 배열의 ctx 0 · —'], refs: [['5.20.7.27', CO, 9726, 'dc_sign'], ['8.3.2', CDFS, 27743, 'TileDcSignCdf']] },
            { cells: ['`q_length_bit` · `golomb_length_bit` · `coeff_rem`', 'L(1) · L(1) · L(length)', '—'], refs: [['5.20.7.28', RQ, 9853, 'L(1)'], ['5.20.7.28', RQ, 9870, 'L(length)']] },
            { cells: ['`cctx_type` (U 평면)', 'S() 0..6', 'TileCctxTypeCdf'], refs: [['5.20.7.27', CO, 9621, 'cctx_type'], ['8.3.2', CDFS, 27546, 'TileCctxTypeCdf']] }
          ] }
      ]
    },

    trace: {
      lead: '엔트로피 복호 단계의 구문 요소와 유도 변수입니다. 위 단추로 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건(변수는 유도식), ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 파싱 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-all_zero`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'hdr', label: '헤더 · 서술자' }, { id: 'engine', label: '심볼 복호기' }, { id: 'store', label: 'CDF 관리' },
        { id: 'ctx', label: 'CDF 고르기' }, { id: 'coef', label: '계수' }, { id: 'multi', label: '다단 부호화' }
      ],
      groups: [
        { title: 'OBU · 시퀀스 · 프레임 헤더', items: [
          { id: 'num_bytes_in_obu', name: 'num_bytes_in_obu', where: '부록 B `bitstream( )`', short: '다음 OBU의 바이트 수', tags: ['hdr'],
            syntax: { text: 'leb128(), OBU마다 앞에 온다(길이 구분 꼴).', refs: [['B.2', LDB, 29018, 'num_bytes_in_obu']] },
            semantics: { text: '다음 OBU의 길이(바이트)다. 컨테이너가 다른 방법으로 OBU를 묶을 수도 있다.', refs: [['B.3', LDBS, 29028, 'num_bytes_in_obu'], ['B.1', 'Overview', 29011, 'other methods']] },
            process: { text: '`open_bitstream_unit( sz )`의 sz — obuPayloadSize = sz − 1 − `obu_header_extension_flag`.', refs: [['5.2.1', OBU, 1337, 'obuPayloadSize']] } },
          { id: 'trailing_one_bit', name: 'trailing_one_bit', where: '`trailing_bits( )`', short: '산술 부호를 안 쓴 OBU의 끝 1', tags: ['hdr'],
            syntax: { text: 'f(1). 산술 부호를 쓰지 않은 OBU(확장 가능한 OBU면 `obu_extension_flag` 0일 때)의 페이로드 끝에서 `trailing_bits( 남은 비트 수 )`가 읽고, 뒤를 `trailing_zero_bit`로 채운다.', refs: [['5.2.1', OBU, 1380, '!usedArith'], ['5.2.3', TRB, 1462, 'trailing_one_bit']] },
            semantics: { text: '1이어야 한다. 이때 nbBits는 0보다 커야 한다. 타일 그룹의 끝 비트는 exit_symbol이 소비한다.', refs: [['6.2.3', TRBS, 11172, 'trailing_one_bit'], ['6.2.3', TRBS, 11170, 'exit_symbol']] },
            process: { text: '파싱 과정에서는 값만 검사한다 — 0 바이트를 덧붙여 OBU를 채울 수도 있다.', refs: [['6.2.3', TRBS, 11176, 'zero padding bytes']] } },
          { id: 'enable_avg_cdf', name: 'enable_avg_cdf', where: '`sequence_transform_quant_entropy_config( )`', short: 'CDF를 평균(또는 섞기)으로', tags: ['store'],
            syntax: { text: 'f(1). 단일 그림 헤더면 읽지 않고 1(`avg_cdf_type`도 1).', refs: [['5.4.8', STQ, 1913, 'enable_avg_cdf'], ['5.4.8', STQ, 1910, 'enable_avg_cdf = 1']] },
            semantics: { text: '1이면 CDF가 여러 CDF의 평균에 바탕을 둔다.', refs: [['6.4.8', STE, 11602, 'enable_avg_cdf']] },
            process: { text: '`avg_cdf_type`과 함께 exit_symbol의 평균, set_primary_ref_frame_and_ctx의 blend_cdfs, `tile_info( )`의 `context_update_tile_id` 읽기를 가른다.', refs: [['8.2.4', EXIT, 26746, 'enable_avg_cdf'], ['5.18.2', FH, 3991, 'enable_avg_cdf'], ['5.18.7.2', TI, 4560, 'enable_avg_cdf']] } },
          { id: 'avg_cdf_type', name: 'avg_cdf_type', where: '`sequence_transform_quant_entropy_config( )`', short: '1 타일 평균 · 0 참조 섞기', tags: ['store'],
            syntax: { text: '`enable_avg_cdf` = 1일 때 f(1).', refs: [['5.4.8', STQ, 1915, 'avg_cdf_type']] },
            semantics: { text: '1이면 CDF를 타일들에 걸쳐 평균하고, 0이면 다른 참조 프레임에 저장된 CDF와 섞을 수 있다.', refs: [['6.4.8', STE, 11604, 'avg_cdf_type']] },
            process: { text: '1: exit_symbol이 앞 2^numLog2 타일을 평균. 0: 프레임 시작에 blend_cdfs.', refs: [['8.2.4', EXIT, 26747, 'avgCdf'], ['5.18.2', FH, 3991, '!avg_cdf_type']] } },
          { id: 'disable_cross_frame_cdf_init', name: 'disable_cross_frame_cdf_init', where: '`frame_header_info( )`', short: 'CDF를 참조에서 가져오지 않음', tags: ['store'],
            syntax: { text: '인트라 · 스위치가 아니고 TIP 프레임이 아닐 때 `signal_primary_ref_frame` 다음에 f(1). 처음 값 0, primary 참조가 없으면 1로 바뀐다.', refs: [['5.18.2', FH, 3446, 'disable_cross_frame_cdf_init'], ['5.18.2', FH, 3425, 'disable_cross_frame_cdf_init = 0'], ['5.18.2', FH, 3978, 'disable_cross_frame_cdf_init = 1']] },
            semantics: { text: '1이면 CDF를 참조 프레임 대신 기본값으로 둔다. 프레임을 병렬로 산술 복호할 수 있게 하려는 것이다.', refs: [['6.17.2', FHS, 13204, 'disable_cross_frame_cdf_init'], ['6.17.2', FHS, 13206, 'parallel']] },
            process: { text: '1이면 init_non_coeff_cdfs · init_coeff_cdfs, 0이면 load_cdfs(+ blend_cdfs).', refs: [['5.18.2', FH, 3985, 'init_non_coeff_cdfs'], ['5.18.2', FH, 3987, 'load_cdfs']] } },
          { id: 'disable_cdf_update', name: 'disable_cdf_update', where: '`frame_header_info( )`', short: '프레임 안 CDF 갱신 끄기', tags: ['engine', 'store'],
            syntax: { text: 'TIP 출력 프레임 · `bru_inactive` · bridge 프레임이 아닐 때 f(1).', refs: [['5.18.2', FH, 3726, 'TIP_FRAME_AS_OUTPUT'], ['5.18.2', FH, 3759, 'disable_cdf_update']] },
            semantics: { text: '1이면 심볼 복호 과정의 CDF 갱신을 끄고 이 프레임을 복호하는 동안 CDF를 고치지 않는다.', refs: [['6.17.2', FHS, 13354, 'disable_cdf_update']] },
            process: { text: 'read_symbol 끝의 적응을 건너뛴다.', refs: [['8.2.6', SYMD, 26850, 'disable_cdf_update']] } },
          { id: 'context_update_tile_id', name: 'context_update_tile_id', where: '`tile_info( )`', short: 'Saved CDF를 줄 타일', tags: ['store'],
            syntax: { text: '타일이 둘 이상(bridge · TIP 출력 아님)이고 평균을 쓰지 않을 때 f(n), n = TileRowsLog2 + TileColsLog2. 타일이 하나이거나 bridge · TIP 출력 프레임이면 0.', refs: [['5.18.7.2', TI, 4561, 'TileRowsLog2 + TileColsLog2'], ['5.18.7.2', TI, 4562, 'context_update_tile_id'], ['5.18.7.2', TI, 4567, 'context_update_tile_id = 0']] },
            semantics: { text: 'CDF 갱신에 쓸 타일. TileCols × TileRows보다 작아야 한다.', refs: [['6.17.7.2', TIS, 13842, 'context_update_tile_id']] },
            process: { text: 'exit_symbol의 copyCdf = ( TileNum = `context_update_tile_id` ).', refs: [['8.2.4', EXIT, 26749, 'context_update_tile_id']] } },
          { id: 'tile_size_bytes_minus_1', name: 'tile_size_bytes_minus_1', where: '`tile_info( )`', short: 'TileSizeBytes − 1', tags: ['hdr'],
            syntax: { text: '타일이 둘 이상(bridge · TIP 출력 아님)일 때 f(2). TileSizeBytes = 값 + 1.', refs: [['5.18.7.2', TI, 4564, 'tile_size_bytes_minus_1'], ['5.18.7.2', TI, 4565, 'TileSizeBytes']] },
            semantics: { text: 'TileSizeBytes는 각 타일 크기를 적는 바이트 수다.', refs: [['6.17.7.2', TIS, 13846, 'TileSizeBytes']] },
            process: { text: '`tile_size_minus_1` le(TileSizeBytes).', refs: [['5.20.1', TGP, 5614, 'le(TileSizeBytes)']] } }
        ] },
        { title: '타일 그룹 페이로드 · 심볼 복호기', items: [
          { id: 'tile_size_minus_1', name: 'tile_size_minus_1', where: '`tile_group_payload( )`', short: 'tileSize − 1', tags: ['hdr'],
            syntax: { text: '마지막이 아닌 타일 앞에서 le(TileSizeBytes)(bridge 아님). 마지막 타일의 tileSize는 남은 sz.', refs: [['5.20.1', TGP, 5612, 'tileSize = sz'], ['5.20.1', TGP, 5614, 'tile_size_minus_1']] },
            semantics: { text: 'tileSize는 다음 부호화 타일의 바이트 수다. exit_symbol이 더한 채움 바이트를 포함하고, `tile_size_minus_1` 자신과 그 앞 구문은 포함하지 않는다. 마지막 타일은 계산한 값이며 OBU 끝 비트까지 든다.', refs: [['6.19.1', TGPS, 14226, 'tileSize'], ['6.19.1', TGPS, 14228, 'padding bytes']] },
            process: { text: 'init_symbol( tileSize ).', refs: [['5.20.1', TGP, 5634, 'init_symbol( tileSize )']] } },
          { id: 'SymbolValue', name: 'SymbolValue', kind: 'var', where: '8.2', short: '뒤집은 비트의 15비트 이상 창', tags: ['engine'],
            derive: { text: 'init_symbol: 32767 ^ paddedBuf. read_symbol: ( newValue << bits ) | ( paddedData ^ mask ). read_bool: ( SymbolValue << 1 ) | ( newData ^ 1 ).', refs: [['8.2.2', INIT, 26504, 'SymbolValue'], ['8.2.6', SYMD, 26845, 'SymbolValue'], ['8.2.3', BOOL, 26714, 'SymbolValue']] },
            semantics: { text: '산술 복호기의 값 레지스터 — 비트를 뒤집어 넣는다.', refs: [['8.2.2', INIT, 26504, '((1 << 15) - 1) ^ paddedBuf']] },
            process: { text: 'cur와 비교해 심볼을 고른다.', refs: [['8.2.6', SYMD, 26828, 'SymbolValue < cur'], ['8.2.3', BOOL, 26705, 'SymbolValue < cur']] } },
          { id: 'SymbolRange', name: 'SymbolRange', kind: 'var', where: '8.2', short: '구간 폭 (32768..65535)', tags: ['engine'],
            derive: { text: '처음 1 << 15, read_symbol 뒤 newRange << bits. read_bool은 바꾸지 않는다.', refs: [['8.2.2', INIT, 26506, '1 << 15'], ['8.2.6', SYMD, 26840, 'newRange << bits']] },
            semantics: { text: '지금 구간의 폭.', refs: [['8.2.6', SYMD, 26816, 'cur = SymbolRange']] },
            process: { text: 'cur = ( ( ( SymbolRange >> 8 ) × pp ) >> 7 ) << 3, read_bool의 cur = SymbolRange >> 1.', refs: [['8.2.6', SYMD, 26827, 'SymbolRange >> 8'], ['8.2.3', BOOL, 26704, 'SymbolRange >> 1']] } },
          { id: 'SymbolMaxBits', name: 'SymbolMaxBits', kind: 'var', where: '8.2', short: '남은 비트 수 (음수면 채움 0 수)', tags: ['engine'],
            derive: { text: '8 × sz − 15에서 시작해 읽으려 한 비트 수만큼 줄인다.', refs: [['8.2.2', INIT, 26508, '8 * sz - 15'], ['8.2.6', SYMD, 26846, 'SymbolMaxBits - bits'], ['8.2.3', BOOL, 26715, 'SymbolMaxBits - 1']] },
            semantics: { text: '0 이상이면 아직 읽을 수 있는 비트 수, 음수면 비트스트림에 없는 채움 0을 그만큼 쓴 것이다.', refs: [['8.2.2', INIT, 26510, 'padding zero bits']] },
            process: { text: '실제로 읽는 비트를 Clip3( 0, bits, SymbolMaxBits )로 묶고, exit_symbol에서 −14 이상인지 보고 trailingBitPosition을 정한다.', refs: [['8.2.6', SYMD, 26841, 'Clip3(0, bits, SymbolMaxBits)'], ['8.2.4', EXIT, 26723, '-14'], ['8.2.4', EXIT, 26725, 'SymbolMaxBits+15']] } },
          { id: 'FrameSymbolCount', name: 'FrameSymbolCount', kind: 'var', where: '5.18.1 · 8.2', short: '프레임의 심볼 수', tags: ['engine'],
            derive: { text: '`frame_header( )`의 첫 헤더에서 0, read_symbol마다 + 1, read_literal( n )마다 + n.', refs: [['5.18.1', GFH, 3221, 'FrameSymbolCount = 0'], ['8.2.6', SYMD, 26815, 'FrameSymbolCount++'], ['8.2.5', LIT, 26793, 'FrameSymbolCount += n']] },
            semantics: { text: '그 프레임에 관련된 OBU의 심볼 총수.', refs: [['A.4', LV, 28927, 'FrameSymbolCount']] },
            process: { text: 'level 한도 — FrameParsingTime × MaxDecodeRate × PicSizeProfileFactor × ( 8 ÷ ( 9 × MinCompBasis ) + 1 ÷ 48 ) 이하.', refs: [['A.4', LV, 28980, 'FrameSymbolCount']] } }
        ] },
        { title: 'CDF 고르기에 쓰는 변수', items: [
          { id: 'NPos', name: 'NPos · NNum', kind: 'var', where: '5.20.4.1', short: '같은 슈퍼블록 행의 이웃 둘까지', tags: ['ctx'],
            derive: { text: 'add_neighbor가 네 후보를 차례로 보며 타일 안이고 위 슈퍼블록 행이 아닌 자리를 둘까지 담는다.', refs: [['5.20.4.1', DB, 6769, 'aboveSbBoundary'], ['5.20.4.1', DB, 6771, 'NNum < 2']] },
            semantics: { text: '현재 블록과 같은 슈퍼블록 행의 위치만 든다.', refs: [['5.20.4.1', DB, 6784, 'same superblock row']] },
            process: { text: '`use_intrabc` · `morph_pred` · `fsc_mode` · `mrl_index` · `use_dip` · `use_most_probable_precision` · `pb_mv_precision` · `interp_filter` · 워프 플래그의 ctx.', refs: [['8.3.2', CDFS, 26900, 'NNum'], ['8.3.2', CDFS, 27407, 'NNum > 0']] } },
          { id: 'NPosBuf', name: 'NPosBuf · NNumBuf', kind: 'var', where: '5.20.4.1', short: '위 슈퍼블록 행도 보는 이웃 둘까지', tags: ['ctx'],
            derive: { text: '타일 안이면 둘까지 담는다. NRefFrame · NIntra · NSingle을 여기서 만든다.', refs: [['5.20.4.1', DB, 6776, 'NNumBuf < 2'], ['5.20.4.1', DB, 6458, 'NIntra']] },
            semantics: { text: '다른 슈퍼블록 행의 버퍼 접근이 필요할 수 있는 위치를 담는다.', refs: [['5.20.4.1', DB, 6784, 'NPosBuf contains locations']] },
            process: { text: '`skip_flag` · `skip_mode` · `is_inter` · `comp_mode` · `tip_mode` · `use_amvd` · `comp_group_idx` · 참조 프레임 구문의 ctx.', refs: [['8.3.2', CDFS, 27259, 'NNumBuf == 2'], ['8.3.2', CDFS, 27334, 'NNumBuf']] } },
          { id: 'txSzCtx', name: 'txSzCtx', kind: 'var', where: '`coeffs( )`', short: '정사각 크기 둘의 평균', tags: ['ctx', 'coef'],
            derive: { text: '( Tx_Size_Sqr[ txSz ] + Tx_Size_Sqr_Up[ txSz ] + 1 ) >> 1 — 0..4.', refs: [['5.20.7.27', CO, 9533, 'txSzCtx']] },
            semantics: { text: '짧은 변 · 긴 변 정사각 크기의 반올림 평균이다(TX_4X4 0 … TX_64X64 4).', refs: [['9.2', CONV, 28125, 'Tx_Size_Sqr'], ['9.2', CONV, 28129, 'Tx_Size_Sqr_Up']] },
            process: { text: '`all_zero` · `coeff_base_eob` · `coeff_base`(루마) CDF의 첨자, IDTX 쪽은 Min( TX_16X16, txSzCtx ).', refs: [['8.3.2', CDFS, 27544, 'txSzCtx'], ['8.3.2', CDFS, 27633, 'txSzCtx'], ['8.3.2', CDFS, 27660, 'Min(TX_16X16,txSzCtx)']] } },
          { id: 'AboveLevelContext', name: 'AboveLevelContext · AboveDcContext', kind: 'var', where: '`coeffs( )`', short: '위 변환 블록이 남긴 크기 · DC 부호', tags: ['ctx', 'coef'],
            derive: { text: '블록 끝에 culLevel(크기 합, 4까지) · dcCategory(0 · 1 음수 · 2 양수)를 4×4 칸마다 적는다. Left도 같다.', refs: [['5.20.7.27', CO, 9777, 'culLevel'], ['5.20.7.27', CO, 9778, 'dcCategory']] },
            semantics: { text: '4표본 단위로 계수 크기 누적 합과, DC 부호를 2비트(0을 따로 셈)로 저장하는 배열.', refs: [['6.19.7.23', COS, 15164, 'cumulative sum'], ['6.19.7.23', COS, 15166, '2 bits']] },
            process: { text: '`all_zero` · `dc_sign`의 ctx. 타일 시작에 위, 슈퍼블록 줄마다 왼쪽을 지운다.', refs: [['8.3.2', CDFS, 27500, 'AboveLevelContext'], ['8.3.2', CDFS, 27716, 'AboveDcContext'], ['6.19.2.1', DTSS, 14262, 'clear_above_context']] } }
        ] },
        { title: '계수 구문', items: [
          { id: 'all_zero', name: 'all_zero', where: '`coeffs( )`', short: '계수가 모두 0', tags: ['coef'],
            syntax: { text: 'S(), 변환 블록마다 처음.', refs: [['5.20.7.27', CO, 9549, 'all_zero']] },
            semantics: { text: '1이면 모든 계수가 0이다.', refs: [['6.19.7.23', COS, 15120, 'all_zero']] },
            process: { text: '1이면 eob 0, 루마는 TxTypes를 DCT_DCT로. CDF ctx는 이웃 변환 블록의 레벨 · DC 문맥.', refs: [['5.20.7.27', CO, 9559, 'DCT_DCT'], ['8.3.2', CDFS, 27478, 'all_zero']] } },
          { id: 'eob_pt_16', name: 'eob_pt_16 … eob_pt_1024', where: '`coeffs( )`', short: 'eob의 2의 거듭제곱 구간', tags: ['coef', 'multi'],
            syntax: { text: 'S(), eobMultisize 0..6에 따라 하나. 256 · 512 · 1024는 7이면 `_extra` L(1) · L(2) · L(2).', refs: [['5.20.7.27', CO, 9568, 'eob_pt_16'], ['5.20.7.27', CO, 9596, 'eob_pt_1024'], ['5.20.7.27', CO, 9598, 'eob_pt_1024_extra']] },
            semantics: { text: 'eob를 계산하는 구문 요소. `eob_pt_512_extra`는 3이면 안 된다.', refs: [['6.19.7.23', COS, 15136, 'eob_pt_16'], ['6.19.7.23', COS, 15138, 'eob_pt_512_extra']] },
            process: { text: 'eobPt → 바탕 eob. CDF는 TileEobPtXCdf[ eobCtx ].', refs: [['5.20.7.27', CO, 9604, 'eobPt'], ['8.3.2', CDFS, 27548, 'TileEobPt16Cdf']] } },
          { id: 'eob_extra', name: 'eob_extra · eob_extra_bit', where: '`coeffs( )`', short: 'eob의 아래 비트', tags: ['coef', 'multi'],
            syntax: { text: 'eobPt ≥ 3이면 `eob_extra` S() 하나, 이어 `eob_extra_bit` L(1) eobPt − 3개.', refs: [['5.20.7.27', CO, 9606, 'eob_extra'], ['5.20.7.27', CO, 9611, 'eob_extra_bit']] },
            semantics: { text: '마지막 0 아닌 계수의 자리를 eob 계산으로 정한다.', refs: [['6.19.7.23', COS, 15122, 'eob_extra']] },
            process: { text: '`eob_extra`면 eob += 1 << ( eobPt − 3 ), `eob_extra_bit` i마다 1 << i.', refs: [['5.20.7.27', CO, 9608, 'eob += 1 << (eobPt - 3)'], ['5.20.7.27', CO, 9613, 'eob += 1 << i']] } },
          { id: 'coeff_base_eob', name: 'coeff_base_eob', where: '`coeffs( )` 첫 고리', short: '마지막 계수의 기준 레벨 − 1', tags: ['coef'],
            syntax: { text: 'S(), c = eob − 1일 때.', refs: [['5.20.7.27', CO, 9693, 'coeff_base_eob']] },
            semantics: { text: '마지막 0 아닌 계수의 기준 레벨을 계산한다 — 0이 아님을 알므로 값 + 1.', refs: [['6.19.7.23', COS, 15142, 'coeff_base_eob'], ['6.19.7.23', COS, 15144, 'plus 1']] },
            process: { text: 'ctx = c와 넓이로 넷. 저주파 · 크로마에 따라 네 배열.', refs: [['8.3.2', CDFS, 27642, 'SIG_COEF_CONTEXTS_EOB - 4'], ['8.3.2', CDFS, 27652, 'TileCoeffBaseLfEobUvCdf']] } },
          { id: 'coeff_base', name: 'coeff_base', where: '`coeffs( )` 첫 고리', short: '계수의 기준 레벨', tags: ['coef'],
            syntax: { text: 'S(), c < eob − 1인 자리마다.', refs: [['5.20.7.27', CO, 9696, 'coeff_base']] },
            semantics: { text: '계수의 기준 레벨.', refs: [['6.19.7.23', COS, 15148, 'coeff_base']] },
            process: { text: '이웃 mag로 ctx · lfCtx · hfCtx · uvCtx, 루마는 TCQ 상태 비트, 숨긴 DC는 Ph 배열.', refs: [['8.3.2', CDFS, 27564, 'coeff_base'], ['8.3.2', CDFS, 27625, 'TileCoeffBasePhCdf']] } },
          { id: 'coeff_br', name: 'coeff_br', where: '`coeffs( )` 첫 고리', short: '레벨에 더하는 값 (0..3)', tags: ['coef'],
            syntax: { text: 'S(), level > baseLevels이고 크로마 저주파가 아닐 때 한 번.', refs: [['5.20.7.27', CO, 9700, 'baseLevels'], ['5.20.7.27', CO, 9701, 'coeff_br']] },
            semantics: { text: '계수에 더하는 값.', refs: [['6.19.7.23', COS, 15160, 'coeff_br']] },
            process: { text: 'Mag_Ref_Offset 이웃의 mag로 ctx.', refs: [['8.3.2', CDFS, 27747, 'coeff_br'], ['8.3.2', CDFS, 27795, 'Mag_Ref_Offset_With_Tx_Class']] } },
          { id: 'dc_sign', name: 'dc_sign · dc_sign_horz_vert', where: '`coeffs( )` 둘째 고리', short: '루마 DC(1D 첫 줄) 부호', tags: ['coef'],
            syntax: { text: 'S(). 루마 ( 0, 0 )이면 `dc_sign`, H 계열 첫 열 · V 계열 첫 행이면 `dc_sign_horz_vert`.', refs: [['5.20.7.27', CO, 9726, 'dc_sign'], ['5.20.7.27', CO, 9730, 'dc_sign_horz_vert']] },
            semantics: { text: 'DC 계수의 부호, 1D 변환 계열의 DC 계수들의 부호.', refs: [['6.19.7.23', COS, 15154, 'dc_sign'], ['6.19.7.23', COS, 15156, 'dc_sign_horz_vert']] },
            process: { text: 'TileDcSignCdf[ ptype ][ isHidden ][ ctx ] — `dc_sign_horz_vert`는 ctx 0.', refs: [['8.3.2', CDFS, 27743, 'TileDcSignCdf'], ['8.3.2', CDFS, 27745, 'dc_sign_horz_vert']] } },
          { id: 'sign_bit', name: 'sign_bit', where: '`coeffs( )` 둘째 고리', short: '그 밖 계수의 부호', tags: ['coef'],
            syntax: { text: 'L(1).', refs: [['5.20.7.27', CO, 9737, 'sign_bit']] },
            semantics: { text: '0 아닌 AC 계수의 부호.', refs: [['6.19.7.23', COS, 15158, 'sign_bit']] },
            process: { text: '1이면 quant = −quant.', refs: [['5.20.7.27', CO, 9770, 'quant = -quant']] } },
          { id: 'q_length_bit', name: 'q_length_bit · golomb_length_bit · coeff_rem', where: '`read_quant( )`', short: 'Golomb 나머지', tags: ['coef', 'multi'],
            syntax: { text: '모두 L로: `q_length_bit` 최대 cMax개, 모두 0이면 `golomb_length_bit`를 1이 나올 때까지, 그다음 `coeff_rem` L(length).', refs: [['5.20.7.28', RQ, 9853, 'q_length_bit'], ['5.20.7.28', RQ, 9862, 'golomb_length_bit'], ['5.20.7.28', RQ, 9870, 'coeff_rem']] },
            semantics: { text: '나머지 비트의 앞부분 · 비트 수 계산 · 나머지 비트 값. length가 20이면 `golomb_length_bit`는 1이어야 한다.', refs: [['6.19.7.24', RQS, 15170, 'q_length_bit'], ['6.19.7.24', RQS, 15172, 'golomb_length_bit'], ['6.19.7.24', RQS, 15174, 'length is equal to 20']] },
            process: { text: 'x = xBase + `coeff_rem`, hrLevelAvg 갱신, quant += x << TCQ.', refs: [['5.20.7.28', RQ, 9871, 'xBase + coeff_rem'], ['5.20.7.28', RQ, 9872, 'hrLevelAvg']] } },
          { id: 'hrLevelAvg', name: 'hrLevelAvg', kind: 'var', where: '`coeffs( )` · `read_quant( )`', short: '나머지 크기의 이동 평균', tags: ['coef'],
            derive: { text: '블록 시작 0, `read_quant`가 나머지를 읽을 때마다 ( ( x << lvlShift ) + hrLevelAvg ) >> 1.', refs: [['5.20.7.27', CO, 9642, 'hrLevelAvg = 0'], ['5.20.7.28', RQ, 9872, 'hrLevelAvg']] },
            semantics: { text: '의미 절이 없다 — 구문 안에서만 정해지는 변수다.', refs: [['5.20.7.28', RQ, 9848, 'predLevel = hrLevelAvg >> lvlShift']] },
            process: { text: '다음 나머지의 길이 m = Clip3( 1, 6, GetMsb( predLevel ) ).', refs: [['5.20.7.28', RQ, 9849, 'GetMsb( predLevel )']] } }
        ] },
        { title: '다단 부호화', items: [
          { id: 'delta_q_abs', name: 'delta_q_abs', where: '`read_delta_qindex( )`', short: '블록 q 인덱스 차의 크기', tags: ['multi'],
            syntax: { text: 'S()(0..7). DELTA_Q_SMALL이면 `delta_q_rem_bits` L(3)을 하나 늘리고 `delta_q_abs_bits` L(rem_bits)로 다시 계산.', refs: [['5.20.5.11', QD, 7453, 'delta_q_abs'], ['5.20.5.11', QD, 7456, 'delta_q_rem_bits++'], ['5.20.5.11', QD, 7459, 'DELTA_Q_SMALL - 2']] },
            semantics: { text: 'q 인덱스 차의 절댓값. DELTA_Q_SMALL이면 `delta_q_rem_bits` · `delta_q_abs_bits`로 적는다.', refs: [['6.19.5.11', QDS, 14578, 'DELTA_Q_SMALL']] },
            process: { text: '0이 아니면 `delta_q_sign_bit` L(1), CurrentQIndex += ± abs << `delta_q_res`. CDF는 TileDeltaQCdf.', refs: [['5.20.5.11', QD, 7462, 'delta_q_sign_bit'], ['5.20.5.11', QD, 7465, 'delta_q_res'], ['8.3.2', CDFS, 27851, 'TileDeltaQCdf']] } }
        ] }
      ]
    },

    vvcmap: {
      lead: '두 규격 조문을 행마다 맞대었습니다. "VVC 카드 →"는 VVC 엔트로피 복호 카드의 같은 툴 칸으로 갑니다. 대응이 없는 자리는 그렇게 적었습니다. 근거 칩은 AV2 칩 다음에 VVC 칩이 옵니다.',
      vvcHref: '../vvc/entropy.html',
      rows: [
        { aspect: '두 갈래의 서술자', self: '소문자(f(n) · uvlc() · svlc() · le(n) · leb128() · su(n) · ns(n) · tu(mx) · rg(n))는 비트를 그대로, 대문자(L(n) · S() · NS(n))는 산술 부호로 읽는다.', vvc: 'u(n) · i(n) · f(n) · b(8)은 read_bits, ue(v) · se(v)는 Exp-Golomb(9.2), ae(v)는 CABAC(9.3)로 읽는다.', anchor: 't-descr',
          refs: [['4.11.1', DG, 1109, 'upper case descriptors']], vvcRefs: V([['7.2', V_DESC, 2354, 'ae(v)'], ['7.2', V_DESC, 2366, 'u(n)'], ['7.2', V_DESC, 2368, 'ue(v)']]) },
        { aspect: 'f(n)이라는 이름', self: 'f(n)은 부호 없는 n비트 수(높은 비트부터) — 헤더 값 대부분이 f(n)이다.', vvc: 'f(n)은 정해진 비트 패턴이고, 부호 없는 n비트 수는 u(n)이다. 같은 이름이 다른 뜻이다.', anchor: 't-descr',
          refs: [['4.11.2', FN, 1113, 'Unsigned `n`-bit number']], vvcRefs: V([['7.2', V_DESC, 2360, 'fixed-pattern bit string'], ['7.2', V_DESC, 2366, 'u(n)']]) },
        { aspect: '가변 길이 정수', self: 'uvlc() · svlc() — "0이 L개, 1, 뒤 L비트", 값 = 뒤 + 2^L − 1, 부호는 홀수 양수 · 짝수 음수. leadingZeros < 32 제약.', vvc: 'ue(v) · se(v) — 0차 Exp-Golomb, codeNum = 2^leadingZeroBits − 1 + 뒤, se는 (−1)^( k + 1 ) × Ceil( k ÷ 2 ). 같은 비트 꼴 · 같은 부호 매핑이다.', anchor: 't-expg',
          refs: [['4.11.3', UV, 1132, 'value + ( 1 << leadingZeros ) - 1'], ['4.11.4', SV, 1148, 'value & 1']], vvcRefs: V([['9.2.1', V_EGG, 30888, '(1521)'], ['9.2.2', V_EGS, 30950, 'Ceil( k ÷ 2 )']]) },
        { aspect: '부호 있는 고정 길이', self: 'su(n) — n비트를 2의 보수로(위 비트면 2 × signMask를 뺀다).', vvc: 'i(n) — read_bits( n )을 2의 보수 정수로 해석. 같은 뜻이다.', anchor: 't-descr',
          refs: [['4.11.7', SU, 1218, 'value - 2 * signMask']], vvcRefs: V([['7.2', V_DESC, 2362, "two's complement"]]) },
        { aspect: '그 밖의 비트 서술자', self: 'leb128() · le(n) · ns(n) · tu(mx) · rg(n)와 decode_subexp(기준값 둘레) — 바이트 단위 길이, 비대칭 범위, 잘린 단항, Rice-Golomb.', vvc: '대응 없음 — 헤더의 가변 길이는 ue(v) · se(v)뿐이다(잘린 단항 · Rice 꼴은 CABAC 이진화 안에만 있다).', anchor: 't-tr',
          refs: [['4.11.6', LEB, 1177, 'most significant bit'], ['4.11.8', NSN, 1225, 'maximum number of values'], ['4.11.10', RG, 1275, 'Rice-Golomb']], vvcRefs: V([['7.2', V_DESC, 2364, 'se(v)'], ['9.3.3.3', V_TRB, 38500, '(1538)']]) },
        { aspect: '산술 부호의 단위', self: '이진화 없이 최대 8값 심볼을 CDF 하나로 한 번에(`S()`). 등확률 비트는 read_bool(L(n)).', vvc: '구문 요소를 bin 문자열로 이진화한 뒤 bin마다 문맥 bin · bypass bin · terminate bin으로 복호한다.', anchor: 't-cabac',
          refs: [['4.11.12', SD, 1300, 'at most 8 entries'], ['8.2.5', LIT, 26796, 'read_bool']], vvcRefs: V([['9.3.1', V_CG, 30970, '9.3.3'], ['9.3.4.3.1', V_ADG, 40464, 'DecodeBypass']]) },
        { aspect: '확률 표현', self: 'CDF 배열 — 누적 확률 × 32768을 N − 1개, 그 CDF의 속도 번호, 쓴 횟수(32까지). 15비트.', vvc: '문맥 변수마다 두 확률 상태 pStateIdx0(10비트) · pStateIdx1(14비트), 쓰는 값은 pState = pStateIdx1 + 16 × pStateIdx0(15비트).', anchor: 't-state',
          refs: [['8.2.6', SYMD, 26810, 'cdf[N]'], ['8.2.6', SYMD, 26868, 'penultimate']], vvcRefs: V([['9.3.4.3.2.1', V_ADD, 40500, 'pState'], ['9.3.4.3.2.2', V_STT, 40526, '(1595)']]) },
        { aspect: '확률 갱신 속도', self: 'rate = 3 + timeInterval(count로 0 · 1 · 2) + Min( FloorLog2( N ), 2 ) + Para_Adjustment_List[ 속도 번호 ][ timeInterval ] — 쓴 횟수에 따라 느려진다.', vvc: '문맥마다 shiftIdx로 shift0 · shift1을 정하고(식 1594) 두 추정을 다른 속도로 고친다(식 1595). 쓴 횟수에 따른 변화는 없다.', anchor: 't-state',
          refs: [['8.2.6', SYMD, 26853, 'timeInterval'], ['8.2.6', SYMD, 26855, 'Para_Adjustment_List']], vvcRefs: V([['9.3.4.3.2.2', V_STT, 40521, '(1594)'], ['9.3.4.3.2.2', V_STT, 40526, '(1595)']]) },
        { aspect: '구간 나누기', self: 'cur = ( ( ( SymbolRange >> 8 ) × pp ) >> 7 ) << 3, pp = ( f >> 7 << 4 ) + Prob_Inc — 심볼마다 최소 폭을 보장하는 Prob_Inc 표.', vvc: 'ivlLpsRange = ( qRangeIdx × ( ( valMps ? 32767 − pState : pState ) >> 9 ) >> 1 ) + 4, qRangeIdx = ivlCurrRange >> 5 — + 4가 LPS의 최소 폭.', anchor: 't-decision',
          refs: [['8.2.6', SYMD, 26826, 'Prob_Inc'], ['8.2.6', SYMD, 26827, 'SymbolRange >> 8']], vvcRefs: V([['9.3.4.3.2.1', V_ADD, 40496, '(1592)'], ['9.3.4.3.2.1', V_ADD, 40502, '(1593)']]) },
        { aspect: '레지스터와 재정규화', self: 'SymbolRange 32768..65535 · SymbolValue(뒤집은 비트). 한 심볼 뒤 bits = 15 − FloorLog2( newRange )비트를 한꺼번에 읽는다.', vvc: 'ivlCurrRange 9비트(510에서 시작) · ivlOffset. 256 미만이면 한 비트씩 두 배로 늘리며 read_bits( 1 ).', anchor: 't-renorm',
          refs: [['8.2.2', INIT, 26506, '1 << 15'], ['8.2.6', SYMD, 26839, '15 – FloorLog2( newRange )']], vvcRefs: V([['9.3.2.5', V_IAE, 37799, 'read_bits( 9 )'], ['9.3.4.3.3', V_REN, 40542, 'read_bits( 1 )']]) },
        { aspect: '등확률 비트', self: 'read_bool — cur = SymbolRange >> 1로 반을 가르고 한 비트 늘린다. SymbolRange는 그대로.', vvc: 'DecodeBypass — ivlOffset을 두 배로 하고 한 비트 넣은 뒤 ivlCurrRange와 비교. ivlCurrRange는 그대로.', anchor: 't-bypass',
          refs: [['8.2.3', BOOL, 26704, 'SymbolRange >> 1'], ['8.2.3', BOOL, 26714, 'SymbolValue << 1']], vvcRefs: V([['9.3.4.3.4', V_BYP, 40558, 'read_bits( 1 )'], ['9.3.4.3.4', V_BYP, 40560, 'binVal is set equal to 1']]) },
        { aspect: '산술 복호의 끝', self: 'exit_symbol — 끝 심볼이 없다. 위치로 trailingBitPosition을 계산해 그 비트 1 · 뒤 0을 검사하고 채움을 건너뛴다.', vvc: 'DecodeTerminate로 `end_of_slice_one_bit` · `end_of_tile_one_bit` · `end_of_subset_one_bit`(terminate bin)를 읽고, 1이면 CABAC를 끝낸다.', anchor: 't-terminate',
          refs: [['8.2.4', EXIT, 26725, 'trailingBitPosition'], ['8.2.4', EXIT, 26733, 'equal to 1']], vvcRefs: V([['9.3.4.3.5', V_TRM, 40576, 'end_of_slice_one_bit'], ['9.3.4.3.5', V_TRM, 40578, 'decremented by 2']]) },
        { aspect: '산술 복호를 다시 시작하는 자리', self: '타일마다(init_symbol). 타일 안 줄 바뀜에는 없다.', vvc: '슬라이스 · 타일의 첫 CTU, WPP면 타일 안 CTU 행의 첫 CTU.', anchor: 't-initwhen',
          refs: [['5.20.1', TGP, 5634, 'init_symbol( tileSize )']], vvcRefs: V([['9.3.1', V_CG, 30962, 'first CTU in a slice'], ['9.3.1', V_CG, 30966, 'CTU row of a tile']]) },
        { aspect: '처음 확률', self: '9.3 기본 CDF 표의 복사. 계수 CDF만 `base_q_idx`로 네 벌 가운데 하나.', vvc: 'initValue와 SliceQpY로 식 1526이 문맥마다 계산하고, initType(슬라이스 유형 · `sh_cabac_init_flag`)이 세 표 가운데 하나를 고른다.', anchor: 't-ctxinit',
          refs: [['6.17.2', FHS, 13398, 'init_non_coeff_cdfs'], ['6.17.2', FHS, 13558, 'base_q_idx']], vvcRefs: V([['9.3.2.2', V_ICV, 31052, '(1526)'], ['9.3.2.2', V_ICV, 31066, '(1528)']]) },
        { aspect: '프레임 사이 이어받기', self: '프레임 끝 CDF를 참조 슬롯에 저장(save_cdfs)하고 뒤 프레임이 primary 참조에서 불러온다(load_cdfs, blend_cdfs로 섞기). count는 3/4로 줄여 넘긴다.', vvc: '대응 없음 — 문맥 변수는 슬라이스마다 initValue로 새로 시작하고, 그림 사이에 넘기지 않는다.', anchor: 't-ctxinit',
          refs: [['7.23', RFU, 26431, 'save_cdfs'], ['6.17.2', FHS, 13593, 'load_cdfs'], ['7.5', EFU, 15962, '(3 * count) >> 2']], vvcRefs: V([['9.3.2.2', V_ICV, 31038, 'initValue']]) },
        { aspect: '병렬 단위 사이 이어받기', self: '타일끼리 나누지 않는다(타일마다 프레임 시작 CDF). 타일 끝의 하나(또는 앞 타일들의 평균)만 다음 프레임으로 간다.', vvc: 'WPP — CTU 행 첫 CTU를 마치면 문맥 변수를 저장하고 다음 행 첫 CTU가 동기화한다. AV2에 이런 프레임 안 동기화는 없다.', anchor: 't-wpp',
          refs: [['8.2.2', INIT, 26512, 'Tile'], ['8.2.4', EXIT, 26747, 'avgCdf']], vvcRefs: V([['9.3.2.3', V_STO, 37775, 'TableStateIdx0Wpp'], ['9.3.2.4', V_SYN, 37793, 'TableStateIdx1Wpp']]) },
        { aspect: '문맥 고르기', self: '구문 요소마다 8.3.2가 CDF 배열과 첨자(ctx 등)를 정한다 — 구문 요소 하나에 CDF 하나.', vvc: 'bin마다 Table 132로 ctxInc를 정하고 ctxIdx = ctxInc + ctxIdxOffset.', anchor: 't-ctxidx',
          refs: [['8.3.2', CDFS, 26890, 'reference to a CDF array']], vvcRefs: V([['9.3.4.2.1', V_CTXG, 38915, 'sum of ctxInc and ctxIdxOffset']]) },
        { aspect: '이웃', self: 'add_neighbor — 왼쪽 아래 · 위 오른쪽 · 왼쪽 · 위 순으로 둘까지. NPos는 같은 슈퍼블록 행만, NPosBuf는 위 행도.', vvc: '왼쪽 ( x0 − 1, y0 ) · 위 ( x0, y0 − 1 )의 쓸 수 있음(6.4.4)과 Table 133의 조건으로 ctxInc = condL + condA + ctxSetIdx × 3.', anchor: 't-ctx-la',
          refs: [['5.20.4.1', DB, 6449, 'add_neighbor'], ['5.20.4.1', DB, 6771, 'aboveSbBoundary']], vvcRefs: V([['9.3.4.2.2', V_LA, 40013, 'availableL'], ['9.3.4.2.2', V_LA, 40021, '(1552)']]) },
        { aspect: '블록 전체 0', self: '`all_zero` — 이웃 변환 블록이 남긴 AboveLevelContext · LeftLevelContext(크기 합)로 ctx.', vvc: '`tu_y_coded_flag` — ISP면 2 + 앞 루마 TU의 `tu_y_coded_flag`, ISP가 아니면 0(BDPCM 1). 크로마는 Cb가 Cr의 문맥.', anchor: 't-ctx-cbf',
          refs: [['8.3.2', CDFS, 27513, '(top + left + 3) >> 1']], vvcRefs: V([['9.3.4.2.5', V_CBF, 40207, '(1558)']]) },
        { aspect: '마지막 계수 위치', self: 'eob(스캔 번호 + 1) — 2의 거듭제곱 구간 `eob_pt_*` S()와 아래 비트 `eob_extra` S() · `eob_extra_bit` L(1).', vvc: '마지막 유효 계수 좌표 — `last_sig_coeff_x_prefix` · `_y_prefix`(문맥 bin)와 `_suffix`(bypass).', anchor: 't-last',
          refs: [['5.20.7.27', CO, 9604, 'eobPt'], ['5.20.7.27', CO, 9606, 'eob_extra']], vvcRefs: V([['7.3.11.11', V_RC, 9254, 'last_sig_coeff_x_prefix']]) },
        { aspect: '서브블록', self: '대응 없음 — 32×32까지의 영역 전체를 한 스캔으로 돌고 서브블록 플래그가 없다.', vvc: '4×4 서브블록마다 `sb_coded_flag`(마지막 · 첫 서브블록은 1로 추론).', anchor: 't-sb',
          refs: [['5.20.7.30', 'Get scan function', 10029, 'get_scan'], ['5.20.7.27', CO, 9688, 'c = eob - 1']], vvcRefs: V([['7.3.11.11', V_RC, 9452, 'sb_coded_flag']]) },
        { aspect: '레벨의 구성', self: '계수마다 `coeff_base`(고주파 0..3 · 저주파 0..5) S() 하나와 넘으면 `coeff_br`(0..3) S() 하나, 그 위는 `read_quant`의 등확률 비트. 두 고리(레벨 → 부호 · 나머지).', vvc: '`sig_coeff_flag` · gt1 · `par_level_flag` · gt3 플래그(첫 패스) → `abs_remainder`(둘째) → `dec_abs_level`(셋째) → 부호.', anchor: 't-passes',
          refs: [['5.20.7.27', CO, 9696, 'coeff_base'], ['5.20.7.27', CO, 9701, 'coeff_br'], ['5.20.7.27', CO, 9720, 'c >= 0']], vvcRefs: V([['7.3.11.11', V_RC, 9505, 'sig_coeff_flag'], ['7.3.11.11', V_RC, 9614, 'abs_remainder'], ['7.3.11.11', V_RC, 9668, 'dec_abs_level']]) },
        { aspect: '문맥 bin 예산', self: '대응 없음 — 계수마다 S()가 많아야 셋(`coeff_base` · `coeff_br`와 루마 DC · 1D 첫 줄의 부호)이라 예산 장치가 없다.', vvc: 'remBinsPass1 = 넓이 × 7 >> 2 — 다 쓰면 나머지 계수는 `dec_abs_level` 하나(문맥 bin 없음).', anchor: 't-passes',
          refs: [['5.20.7.27', CO, 9700, 'baseLevels'], ['5.20.7.27', CO, 9728, 'TX_CLASS_HORIZ']], vvcRefs: V([['7.3.11.11', V_RC, 9282, 'remBinsPass1']]) },
        { aspect: '레벨 문맥의 이웃', self: 'Sig_Ref_Diff_Offset 다섯 이웃(2D: 오른쪽 · 아래 · 오른쪽 아래 · 오른쪽 둘째 · 아래 둘째)의 Level을 3 · 5로 잘라 합 → 자리(행 + 열) 구간과 저주파 여부로 나눔.', vvc: '오른쪽 둘 · 아래 둘 · 오른쪽 아래의 locSumAbsPass1로 Min( ( 합 + 1 ) >> 1, 3 ) + d(= x + y) 구간 + 종속 양자화 상태.', anchor: 't-sigctx',
          refs: [['8.3.2', CDFS, 27576, 'Sig_Ref_Diff_Offset'], ['9.2', 'sig_ref_diff_offset.h', 34962, 'Sig_Ref_Diff_Offset', 'av2tables']], vvcRefs: V([['9.3.4.2.7', V_LOC, 40303, '(1572)'], ['9.3.4.2.8', V_SIG, 40337, '(1574)']]) },
        { aspect: '양자화 상태와 문맥', self: '루마 TCQ면 tcqState(8상태)의 ( tcqState >> 1 ) & 1이 `coeff_base` CDF를 고른다.', vvc: '종속 양자화 QState(4상태)의 Max( 0, QState − 1 )이 `sig_coeff_flag` 문맥 집합을 고른다.', anchor: 't-sigctx',
          refs: [['8.3.2', CDFS, 27631, '(tcqState >> 1) & 1']], vvcRefs: V([['9.3.4.2.8', V_SIG, 40337, '(1574)']]) },
        { aspect: '큰 레벨의 나머지', self: '`read_quant` — 블록 안 앞 나머지들의 이동 평균 hrLevelAvg로 길이 m을 고르는 Golomb 꼴(앞 최대 cMax 비트, 넘으면 길이를 늘림). 모두 L(1).', vvc: '`abs_remainder` · `dec_abs_level` — 이웃 크기 합 locSumAbs와 Table 128로 cRiceParam, TR( cMax 6 << cRiceParam ) + 제한 EGk. 모두 bypass.', anchor: 't-rice',
          refs: [['5.20.7.28', RQ, 9849, 'GetMsb( predLevel )'], ['5.20.7.28', RQ, 9872, 'hrLevelAvg']], vvcRefs: V([['9.3.3.2', V_RICE, 38440, '(1531)'], ['9.3.3.2', V_RICE, 38470, '(1535)']]) },
        { aspect: '부호', self: '루마 DC(1D 계열은 첫 열 · 행)는 이웃 DC 부호로 문맥을 고르는 S(), 나머지는 L(1).', vvc: '`coeff_sign_flag`는 bypass(변환 생략 구문은 왼쪽 · 위 부호로 문맥 bin).', anchor: 't-passes',
          refs: [['5.20.7.27', CO, 9726, 'dc_sign'], ['5.20.7.27', CO, 9737, 'sign_bit']], vvcRefs: V([['7.3.11.11', V_RC, 9752, 'coeff_sign_flag'], ['9.3.4.2.10', V_TSS, 40418, '(1587)']]) },
        { aspect: '병렬 단위의 바이트 자리', self: '타일 그룹 페이로드에서 마지막이 아닌 타일 앞마다 `tile_size_minus_1` le(TileSizeBytes).', vvc: '슬라이스 헤더의 `sh_entry_point_offset_minus1`[ i ] — NumEntryPoints(식 141)개, 바이트 단위.', anchor: 't-entry',
          refs: [['5.20.1', TGP, 5614, 'tile_size_minus_1']], vvcRefs: V([['7.4.8', V_SHS, 13628, '(141)'], ['7.3.7', V_SH, 6193, 'NumEntryPoints']]) },
        { aspect: '단위 길이와 시작 코드', self: 'OBU 헤더에 크기가 없고 부록 B가 `num_bytes_in_obu` leb128()로 길이를 앞에 둔다. 에뮬레이션 방지 바이트가 없다.', vvc: '`nal_unit( NumBytesInNalUnit )` — 0x000003 자리에 `emulation_prevention_three_byte`를 넣어 시작 코드 흉내를 막는다.', anchor: 't-trailing',
          refs: [['B.2', LDB, 29018, 'num_bytes_in_obu'], ['5.2.2', OBH, 1445, 'obu_header_extension_flag']], vvcRefs: V([['7.3.1.1', V_NAL, 2378, 'NumBytesInNalUnit'], ['7.3.1.1', V_NAL, 2386, 'emulation_prevention_three_byte']]) },
        { aspect: '끝맺음 비트', self: '`trailing_bits( )` — 1 하나와 0들(산술 부호를 안 쓴 OBU). `byte_alignment( )`는 0만.', vvc: '`rbsp_trailing_bits( )` — `rbsp_stop_one_bit` 1과 0들. `byte_alignment( )`도 1 하나(`byte_alignment_bit_equal_to_one`)와 0들.', anchor: 't-trailing',
          refs: [['5.2.3', TRB, 1462, 'trailing_one_bit'], ['5.2.4', BAL, 1476, 'zero_bit']], vvcRefs: V([['7.3.2.16', V_RTB, 5188, 'rbsp_stop_one_bit'], ['7.3.2.17', V_BAL, 5198, 'byte_alignment_bit_equal_to_one']]) },
        { aspect: '심볼 · bin 수 한도', self: 'FrameSymbolCount(read_symbol 1, read_literal( n ) n) ≤ FrameParsingTime × MaxDecodeRate × PicSizeProfileFactor × ( 8 ÷ ( 9 × MinCompBasis ) + 1 ÷ 48 ).', vvc: 'BinCountsInPicNalUnits(DecodeBin 호출 수) ≤ vclByteScaleFactor × 바이트 수 + ( RawMinCuBits × PicSizeInMinCbsY ) ÷ 32, `rbsp_cabac_zero_word`로 바이트를 늘려 맞출 수 있다.', anchor: 't-trailing',
          refs: [['A.4', LV, 28980, 'FrameSymbolCount'], ['8.2.5', LIT, 26793, 'FrameSymbolCount += n']], vvcRefs: V([['A.4.1', V_A41, 40981, 'BinCountsInPicNalUnits'], ['7.3.2.15', V_TRL, 5180, 'rbsp_cabac_zero_word']]) }
      ]
    },

    quiz: [
      { q: '`uvlc()`로 비트열 00111을 읽으면 값은?',
        a: '0을 둘 센 뒤 `done` = 1이라 leadingZeros = 2. value f(2) = 11 = 3이고 3 + ( 1 << 2 ) − 1 = 6. VVC ue(v)로 읽어도 codeNum 6이다.',
        refs: [['4.11.3', UV, 1123, 'done'], ['4.11.3', UV, 1132, '( 1 << leadingZeros ) - 1'], ['9.2.1', V_EGG, 30888, '(1521)', 'vvc']] },
      { q: '`ns(5)`에서 값 3과 4의 비트 수는? 0..2는?',
        a: 'w = FloorLog2( 5 ) + 1 = 3, m = 8 − 5 = 3. v f(2)가 m보다 작은 0..2는 2비트로 끝나고, 3·4는 v = 3에 `extra_bit`를 더한 3비트(110 · 111)다(Table 4.1).',
        refs: [['4.11.8', NSN, 1243, 'FloorLog2(n) + 1'], ['4.11.8', NSN, 1244, '(1 << w) - n'], ['4.11.8', NSN, 1229, 'Table 4.1']] },
      { q: 'leb128()로 바이트 AC 02를 읽으면 값과 Leb128Bytes는?',
        a: '0xAC는 위 비트 1이라 아래 7비트 44를 두고 계속, 0x02는 위 비트 0이라 2 × 2^7 = 256을 더하고 끝. 값 300, Leb128Bytes 2.',
        refs: [['4.11.6', LEB, 1189, '0x7f'], ['4.11.6', LEB, 1190, 'Leb128Bytes += 1'], ['4.11.6', LEB, 1191, '0x80']] },
      { q: '1바이트 타일(sz = 1, 데이터 0x80)에서 init_symbol 직후 SymbolValue와 SymbolMaxBits는?',
        a: 'numBits = Min( 8, 15 ) = 8, buf = 0x80 = 128, paddedBuf = 128 << 7 = 16384. SymbolValue = 32767 ^ 16384 = 16383, SymbolMaxBits = 8 − 15 = −7 — 이미 채움 0 일곱 개를 쓴 셈이다.',
        refs: [['8.2.2', INIT, 26498, 'Min( sz * 8, 15)'], ['8.2.2', INIT, 26502, 'paddedBuf'], ['8.2.2', INIT, 26504, '((1 << 15) - 1) ^ paddedBuf'], ['8.2.2', INIT, 26508, '8 * sz - 15']] },
      { q: 'Default_Skip_Cdf[ 0 ] = { ' + cdfRow('Default_Skip_Cdf', [0]).join(', ') + ' }로 처음 심볼을 복호한 뒤 고칠 때 rate는?',
        a: 'N = 2, count 0이라 timeInterval 0. 속도 번호 ' + cdfRow('Default_Skip_Cdf', [0])[1] + '의 Para_Adjustment_List 행이 { ' + TB.PARA.v.slice(cdfRow('Default_Skip_Cdf', [0])[1] * 3, cdfRow('Default_Skip_Cdf', [0])[1] * 3 + 3).join(', ') + ' }이므로 rate = 3 + 0 + Min( 1, 2 ) + ( ' + TB.PARA.v[cdfRow('Default_Skip_Cdf', [0])[1] * 3] + ' ) = ' + (3 + 1 + TB.PARA.v[cdfRow('Default_Skip_Cdf', [0])[1] * 3]) + '.',
        refs: [['8.2.6', SYMD, 26853, 'timeInterval'], ['8.2.6', SYMD, 26854, 'Min( FloorLog2( N ), 2 )'], ['9.3', 'default_skip_cdf.h', cdfDecl('Default_Skip_Cdf'), 'Default_Skip_Cdf', 'av2tables'], ['9.2', 'para_adjustment_list.h', TB.PARA.line, 'Para_Adjustment_List', 'av2tables']] },
      { q: '한 프레임에서 count가 32에 닿은 CDF는 다음 프레임(이 프레임을 primary 참조로 이어받음)에서 어느 timeInterval로 시작하는가?',
        a: '프레임 끝(7.5)이 count를 ( 3 × 32 ) >> 2 = 24로 줄여 저장되므로, load_cdfs로 이어받은 CDF는 count 24 — 15를 넘고 31 이하라 timeInterval 1에서 시작한다. 단 blend_cdfs로 다른 참조와 섞으면 count도 ( saved + 7 × cdf + 4 ) >> 3으로 바뀐다.',
        refs: [['7.5', EFU, 15962, '(3 * count) >> 2'], ['8.2.6', SYMD, 26853, 'cdf[ N ] > 15 ? 1 : 0'], ['7.23', RFU, 26431, 'save_cdfs'], ['6.17.2', FHS, 13609, 'savedCdf[ i2 ]']] },
      { q: '8×8 루마 변환 블록에서 eob = 25이면 어떤 구문 요소들이 어떤 값으로 오는가?',
        a: 'eobMultisize = 3 + 3 − 4 = 2라 `eob_pt_64`. eobPt = 6(바탕 ( 1 << 4 ) + 1 = 17)이므로 `eob_pt_64` = 5, 나머지 8 = 1000₂ — `eob_extra` = 1(위 비트), `eob_extra_bit` 0 · 0 · 0.',
        refs: [['5.20.7.27', CO, 9564, 'eobMultisize'], ['5.20.7.27', CO, 9604, 'eobPt'], ['5.20.7.27', CO, 9608, '1 << (eobPt - 3)'], ['5.20.7.27', CO, 9613, '1 << i']] },
      { q: '타일 3 × 2개, `enable_avg_cdf` = `avg_cdf_type` = 1이면 다음 프레임 CDF에 드는 타일은?',
        a: 'numLog2 = Min( 3, FloorLog2( 6 ) ) = 2라 TileNum 0..3 네 타일만 평균에 든다 — 각 타일이 ( 32768 − cdf ) >> 2를 빼서 Saved CDF를 만들고, TileNum 4 · 5의 끝 CDF는 버린다.',
        refs: [['8.2.4', EXIT, 26739, 'numLog2'], ['8.2.4', EXIT, 26747, 'avgCdf = TileNum < 1 << numLog2'], ['8.2.4', EXIT, 26779, '>> numLog2']] },
      { q: '왼쪽 이웃이 인트라, 위 이웃이 인터인 블록의 `is_inter` ctx는? 타일 왼쪽 끝의 4×4 블록(왼쪽이 타일 밖)이고 위 블록이 인트라면?',
        a: '앞의 경우 NNumBuf = 2이고 하나만 인트라라 ctx = NIntra[ 0 ] || NIntra[ 1 ] = 1(둘 다 인트라면 3). 뒤의 경우 왼쪽 후보 둘은 타일 밖이지만 위 오른쪽 ( r − 1, c + bw4 − 1 )과 위 ( r − 1, c )가 bw4 = 1이라 같은 자리이고 둘 다 담겨 NNumBuf = 2 — 같은 인트라 블록을 두 번 세어 ctx = 3이다. 이웃이 정말 하나뿐일 때만 2 × NIntra[ 0 ]이다.',
        refs: [['5.20.4.1', DB, 6450, 'add_neighbor( r - 1, c + bw4 - 1 )'], ['5.20.4.1', DB, 6452, 'add_neighbor( r - 1, c )'], ['5.20.4.1', DB, 6776, 'NNumBuf < 2'], ['8.3.2', CDFS, 27260, 'NIntra[ 0 ] && NIntra[ 1 ]'], ['8.3.2', CDFS, 27262, '2 * NIntra[ 0 ]']] },
      { q: '블록 첫 나머지(hrLevelAvg = 0)로 x = 3을 `read_quant`가 읽으면 비트는?',
        a: 'predLevel = 0, GetMsb( 0 ) = 0이라 m = Clip3( 1, 6, 0 ) = 1, cMax = Min( 5, 6 ) = 5. q = 3 >> 1 = 1 < cMax라 `q_length_bit` 0 · 1, xBase = 2, `coeff_rem` L(1) = 1 — 세 비트이고 hrLevelAvg는 ( 3 + 0 ) >> 1 = 1이 된다.',
        refs: [['5.20.7.28', RQ, 9849, 'Clip3( 1, 6, GetMsb( predLevel ) )'], ['5.20.7.28', RQ, 9851, 'Min( m + 4, 6 )'], ['5.20.7.28', RQ, 9868, 'xBase = q << m'], ['5.20.7.28', RQ, 9872, 'hrLevelAvg'], ['4.8', MATH, 1007, 'GetMsb']] }
    ]
  };
})();
