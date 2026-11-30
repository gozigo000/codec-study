/* AV2 비트스트림 구조 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름이나 문구를 넣는다.
   문서 키 'vvc'는 VVC 규격서(VVC 대응 표의 대조 근거)다. VVC 부록 A·B·C·D와 8.1.x는 md에서 헤딩이 아니라 번호 목록 줄이라 그 줄을 절의 머리로 본다.
   묶음 앵커(g-…)와 툴 앵커(t-…), 그림 앵커(fig-…), 표 앵커(bt-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다.
   표 값은 bitstream.tables.js(규격 표에서 스크립트로 옮긴 값)에서 만든다. */
(function () {
  'use strict';
  var TB = window.AV2_BS_TABLES;
  // AV2 규격서 절 제목
  var TERMS = 'Terms and definitions', SYM = 'Symbols', LEB = 'leb128()', RGD = 'rg(n)';
  var GOBU = 'General OBU syntax', OHX = 'OBU header syntax', TRX = 'Trailing bits syntax', BAX = 'Byte alignment syntax', RSX = 'Reserved OBU syntax';
  var SEQ = 'General sequence header OBU syntax', TDX = 'Temporal delimiter OBU syntax', MSDX = 'Multi Stream Decoder Operation OBU syntax', MFHX = 'Multi frame header OBU syntax';
  var LCRX = 'Layer config record OBU syntax', LCRLX = 'LCR local info syntax', LCRGX = 'LCR global info syntax';
  var OPX = 'Operating point set OBU syntax', OPPX = 'Operating point payload syntax', OPMX = 'Operating point set mlayer info syntax';
  var BRTX = 'Buffer removal timing OBU syntax', QMX = 'Quantizer Matrix OBU syntax', FGX = 'Film grain OBU syntax', CIX = 'Content interpretation OBU syntax', PADX = 'Padding OBU syntax';
  var MDX = 'Metadata OBU syntax', MUX = 'Metadata unit syntax', MSX = 'Metadata short OBU syntax', MGX = 'Metadata group OBU syntax';
  var GFH = 'General frame header syntax', FH = 'Frame header info syntax', TGO = 'Tile group OBU syntax';
  var GOS = 'General OBU semantics', OHS = 'OBU header semantics', TRS = 'Trailing bits semantics', RSS = 'Reserved OBU semantics';
  var SEQS = 'General sequence header OBU semantics', TDS = 'Temporal delimiter OBU semantics', MSDS = 'Multi Stream Decoder Operation OBU semantics', MFHS = 'Multi frame header OBU semantics';
  var LCRG = 'LCR global info semantics', LCRL = 'LCR local info semantics', OPSE = 'Operating point set OBU syntax elements';
  var BRTS = 'Buffer removal timing OBU semantics', QMS = 'Quantizer Matrix OBU semantics', FGS = 'Film grain OBU semantics', CIS = 'Content interpretation OBU semantics', PADS = 'Padding OBU semantics';
  var MUS = 'Metadata unit semantics', MSS = 'Metadata short OBU semantics', MGS = 'Metadata group OBU semantics';
  var GFHS = 'General frame header semantics', FHS = 'Frame header info semantics', TGOS = 'Tile group OBU semantics';
  var GDP = 'General decoding process', ORD = 'General', MSB = 'Coded multistream video sequence boundaries', COF = 'Coded output frame unit', CNF = 'Coded non-output frame unit';
  var CEL = 'Coded extended layer unit', TUX = 'Temporal unit', AVG = 'General', AVMS = 'MSDO availability', AVLC = 'LCR availability', AVOP = 'OPS availability';
  var AVSH = 'Sequence header availability', AVMF = 'Multi-frame header availability', AVFG = 'Film grain OBU availability', AVQM = 'Quantization matrix OBU availability';
  var AVCI = 'Content interpretation OBU availability', CIINIT = 'Content interpretation parameters initialization', LTAV = 'General';
  var RAD = 'Random access decoding', RAG = 'General', CRA = 'Closed Random Access', ORA = 'Open Random Access', RASW = 'Random Access Switch', MSRA = 'Multistream Random Access';
  var XLC = 'Extended layer context management', PROF = 'Profiles', LV = 'Levels', MSC = 'Multi-sequence configurations';
  var LDO = 'Overview', LDB = 'Length delimited bitstream syntax', LDBS = 'Length delimited bitstream semantics';
  var CGEN = 'General', CDEF = 'Definition of processable frames', CREC = 'Recommendation for processable frames';
  var EGEN = 'General', EOP = 'Operating point selection', EDEF = 'Decoder model definitions', ERA = 'Resource availability mode', EDS = 'Decoding schedule mode', ECONF = 'Establishing bitstream conformance';
  var FGEN = 'General', FUSE = 'General decoder operation', FSEL = 'Operating point selection and analysis process', FSX = 'Sub-bitstream extraction process', FKEEP = 'Preserved OBU types';
  var EXIT = 'Exit process for symbol decoder', DGEN = 'General', OPSG = 'General', LCRGEN = 'General';
  // VVC 규격서 절 제목
  var V_DEF = 'Definitions', V_NSX = 'General NAL unit syntax', V_NHX = 'NAL unit header syntax', V_NUS = 'General NAL unit semantics', V_NUH = 'NAL unit header semantics';
  var V_AUC = 'Order of AUs and their association to CVSs', V_AUO = 'Order of PUs and their association to AUs', V_PUO = 'Order of NAL units and coded pictures and their association to PUs';
  var V_VPSS = 'Video parameter set RBSP semantics', V_SPSS = 'Sequence parameter set RBSP semantics', V_PPSS = 'Picture parameter set RBSP semantics', V_PHS = 'Picture header structure semantics';
  var V_SHS = 'Slice header semantics', V_DCIS = 'Decoding capability information RBSP semantics', V_OPIS = 'Operating point information RBSP semantics', V_EOSS = 'End of sequence RBSP semantics';
  var V_EOBS = 'End of bitstream RBSP semantics', V_FDS = 'Filler data RBSP semantics', V_RTB = 'RBSP trailing bits syntax', V_PTLX = 'General profile, tier, and level syntax', V_RPLC = 'Decoding process for reference picture lists construction';
  var V_GDP = 'General', V_B21 = 'Byte stream NAL unit syntax', V_B3 = 'Byte stream NAL unit decoding process', V_C1 = 'General', V_C6 = 'General sub-bitstream extraction process';
  var V_D11 = 'Use of ITU-T H.274 | ISO/IEC 23002-7 VUI parameters', V_D122 = 'Use of the film grain characteristics SEI message', V_D21 = 'General SEI payload syntax', V_A41 = 'General tier and level limits';
  var V_AUDS = 'AU delimiter RBSP semantics', V_SEIX = 'Supplemental enhancement information message syntax', V_D1 = 'General';

  function obuRow(name) { for (var i = 0; i < TB.OBU.length; i++) { if (TB.OBU[i][1] === name) { return TB.OBU[i]; } } return null; }
  function inFn(fn, name) { return TB.FN[fn][0].indexOf(name) >= 0; }
  function C(n) { return TB.CONST[n]; }

  window.CARD = {
    stage: 'bitstream',
    codecLabel: 'AV2',
    docLabel: 'AV2 Bitstream & Decoding Process Specification v1.0.0 (2026-05-28)',
    docOrg: 'AOMedia',
    docUrl: 'https://av2.aomedia.org/',
    docs: {
      vvc: { label: 'VVC', role: 'VVC 대응 표의 VVC 쪽', title: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)', org: 'JVET' }
    },

    overview: {
      lead: 'AV2 비트스트림은 OBU의 열이다. OBU는 1바이트(확장이면 2바이트) 헤더와 페이로드로 되어 있고, 헤더에 크기 필드가 없어 크기 sz는 바깥에서 받는다 — 부록 B의 길이 구분 꼴은 OBU마다 앞에 leb128 길이를 둔다. start code도 에뮬레이션 방지 바이트도 없다. OBU는 frame unit(프레임 하나와 그 앞뒤 OBU) → extended layer unit(같은 `obu_xlayer_id`) → temporal unit(TD로 시작하는 한 시각) → coded video sequence(extended 층마다 CLK에서 시작)로 묶이고, 프레임 헤더는 `cur_mfh_id`·`seq_header_id_in_frame_header`로 시퀀스 헤더를 직접 불러온다. 층은 extended·embedded·시간 셋이고, 동작점(OPS) 처리는 복호기의 선택이며 추출 과정(부록 F)은 참고다. 위 차례 그림이 복호기의 흐름이고, 그 밑에 툴을 아홉 묶음으로, 맨 아래에 구문 구조의 갈래를 정리했다. 툴 칸마다 앵커(`#t-obuhdr`처럼)가 있다. 프레임 유형별 참조 규칙·슬롯 갱신·출력은 참조 프레임 카드, 서술자(leb128 등)와 타일 끝맺음은 엔트로피 카드, 타일 분할은 분할 카드에 있다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — 길이 구분 단위에서 프레임 헤더까지',
        lead: '부록 B의 단위 안에 OBU 하나가, 그 안에 헤더와 `obu_type`이 정하는 페이로드가 있다. 확장 가능한 여섯 유형은 페이로드 끝에 `obu_extension_flag`를 두고, 산술 복호를 쓰지 않는 OBU는 `trailing_bits( )`로 끝난다.',
        nodes: [
          { cond: '`bitstream( )` (부록 B)', what: '`num_bytes_in_obu` leb128() · `open_bitstream_unit( num_bytes_in_obu )` 되풀이', to: 't-annexb', toLabel: '길이 구분 보기', kids: [
            { cond: '`open_bitstream_unit( sz )`', what: '`obu_header( )` · 유형별 페이로드 · (확장 가능 유형) `obu_extension_flag` · `trailing_bits( )`', to: 't-sz', toLabel: '구문 보기', kids: [
              { cond: '`obu_header( )`', what: '`obu_header_extension_flag` · `obu_type` · `obu_tlayer_id` · [`obu_mlayer_id` · `obu_xlayer_id`]', to: 't-obuhdr', toLabel: '헤더 보기' },
              { cond: 'TD · MSDO · 시퀀스 헤더 · MFH', what: '빈 페이로드 · 스트림 수와 `sub_xlayer_id` · `seq_header_id`와 층 의존 맵 · `mfh_id_minus_1`과 크기·디블로킹·세그먼트', to: 't-td', toLabel: 'TD 보기', kids: [
                { cond: '`sequence_header_obu( )`', what: '`seq_header_id` · `seq_profile_idc` · `seq_level_idx` · `seq_lcr_id` · `max_tlayer_id` · `max_mlayer_id` · 의존 맵 · … · save_sequence_header', to: 't-sh', toLabel: '시퀀스 헤더 보기' }
              ] },
              { cond: 'LCR · OPS · atlas', what: '전역(@31)·지역 층 구성 기록 · 동작점 집합(`ops_xlayer_map` · `ops_mlayer_map` · `ops_tlayer_map`) · 가상 캔버스', to: 't-ops', toLabel: 'OPS 보기' },
              { cond: '타일 그룹 OBU (CLK · OLK · TG · SWITCH · RAS)', what: '`is_first_tile_group` · [`frame_header_present_flag`] · `frame_header( )` 또는 사본 · 타일 범위 · `byte_alignment( )` · 타일 데이터', to: 't-tg', toLabel: '타일 그룹 보기', kids: [
                { cond: '`frame_header_info( )` 머리', what: '`cur_mfh_id` → (0이면) `seq_header_id_in_frame_header` · load_sequence_header · (키 프레임) LCR 활성화', to: 't-fhref', toLabel: '헤더 사슬 보기' }
              ] },
              { cond: 'SEF · TIP · bridge OBU', what: '`frame_header( 1 )`만', to: 't-tg', toLabel: '헤더만인 OBU 보기' },
              { cond: 'CI · BRT · QM · FG · 메타데이터 · padding', what: '내용 해석 · 버퍼 제거 시각 · 양자화 행렬 · film grain 모델 · `metadata_unit( )` · 채움 바이트', to: 't-metadata', toLabel: '부가 OBU 보기' }
            ] }
          ] }
        ],
        refs: [['B.2', LDB, 29018, 'num_bytes_in_obu'], ['5.2.1', GOBU, 1335, 'open_bitstream_unit( sz )'], ['5.2.2', OHX, 1444, 'obu_header()'], ['5.2.1', GOBU, 1381, 'is_extensible_obu'],
          ['5.5', TDX, 2116, 'temporal_delimiter_obu'], ['5.4.1', SEQ, 1496, 'seq_header_id'], ['5.10', OPX, 2604, 'operating_point_set_obu'], ['5.19', TGO, 5553, 'is_first_tile_group'],
          ['5.18.2', FH, 3297, 'cur_mfh_id'], ['5.2.1', GOBU, 1350, 'frame_header( 1 )'], ['5.17.1', MUX, 2937, 'metadata_unit']]
      },
      groups: [
        { id: 'g-obu', name: 'OBU 헤더와 유형', ko: '5.2.2 · 6.2.2 · Table 6.1', tools: [
          { id: 't-obuhdr', name: '헤더 1바이트 또는 2바이트', ko: '`obu_header( )`',
            text: '`obu_header( )`는 `obu_header_extension_flag` f(1), `obu_type` f(5), `obu_tlayer_id` f(2)이고, 확장 플래그가 1이면 `obu_mlayer_id` f(3), `obu_xlayer_id` f(5)가 이어진다. 확장 플래그가 0이면 둘째 바이트가 없고 `obu_mlayer_id` = 0, `obu_xlayer_id`는 `obu_type`이 MSDO·TD면 GLOBAL_XLAYER_ID(31), 아니면 0으로 둔다. 헤더에는 크기 필드도 금지 bit도 없다. 페이로드 크기 obuPayloadSize = sz − 1 − `obu_header_extension_flag`다.',
            links: [{ href: '#fig-obu', label: '풀이기 →' }, { href: '#fig-pack', label: '싸기 →' }],
            refs: [['5.2.2', OHX, 1441, ''], ['5.2.2', OHX, 1445, 'obu_header_extension_flag'], ['5.2.2', OHX, 1446, 'obu_type'], ['5.2.2', OHX, 1450, 'obu_xlayer_id'], ['5.2.2', OHX, 1453, 'GLOBAL_XLAYER_ID'],
              ['6.2.2', OHS, 11095, 'inferred'], ['5.2.1', GOBU, 1337, 'obuPayloadSize']] },
          { id: 't-obutype', name: '유형 25가지와 층 종속', ko: 'Table 6.1 · Layer-specific',
            text: '`obu_type` 1..25가 정의되고 0과 26..31은 예약이다. 시퀀스 헤더·TD·LCR·atlas·OPS·MSDO는 층 종속이 아니고("N"), 프레임을 싣는 열한 유형과 MFH·BRT·QM·FG·CI는 층 종속("Y")이다. 메타데이터 두 유형은 `metadata_type`에 따라(Table 6.17), padding은 어느 쪽이든 된다. 프레임 유형마다의 성질(IsRegular, FrameType, 출력 플래그)은 참조 프레임 카드가 다룬다.',
            links: [{ href: '#bt-obu', label: '유형 표 →' }, { href: 'refs.html#t-obukinds', label: '참조 프레임 카드 — 프레임을 싣는 OBU →' }],
            refs: [['6.2.2', OHS, 11101, 'Table 6.1'], ['6.2.2', OHS, 11135, 'Layer-specific'], ['6.2.2', OHS, 11137, 'Metadata OBU types'], ['6.2.2', OHS, 11139, 'Padding OBUs']] },
          { id: 't-hdrrule', name: '층 id의 제약', ko: '6.2.2 · GLOBAL_XLAYER_ID',
            text: '`obu_xlayer_id`가 31이면 `obu_mlayer_id`·`obu_tlayer_id`는 0이고, 유형은 TD·BRT·짧은/묶음 메타데이터·LCR·atlas·OPS·MSDO·padding 가운데 하나여야 한다. MSDO·TD는 `obu_xlayer_id`가 31이다. 시퀀스 헤더·TD·LCR·OPS·atlas는 `obu_tlayer_id`·`obu_mlayer_id`가 0, CLK·OLK·SWITCH·RAS는 `obu_tlayer_id`가 0이다. 시퀀스 헤더가 활성화된 뒤에는 `obu_tlayer_id` ≤ `max_tlayer_id`, `obu_mlayer_id` ≤ `max_mlayer_id`다.',
            links: [{ href: '#fig-obu', label: '풀이기 →' }],
            refs: [['6.2.2', OHS, 11147, 'GLOBAL_XLAYER_ID'], ['6.2.2', OHS, 11157, 'OBU_MSDO or OBU_TEMPORAL_DELIMITER'], ['6.2.2', OHS, 11159, 'obu_type is equal to one of'], ['6.2.2', OHS, 11161, 'OBU_SEQUENCE_HEADER'],
              ['6.2.2', OHS, 11166, 'OBU_CLOSED_LOOP_KEY'], ['6.2.2', OHS, 11151, 'max_tlayer_id'], ['6.2.2', OHS, 11153, 'max_mlayer_id'], ['6.2.2', OHS, 11155, 'activated']] },
          { id: 't-reserved', name: '예약 유형과 확장 자리', ko: '`reserved_obu( )` · `obu_extension_flag`',
            text: '예약 유형의 OBU는 구문이 없고 복호기는 OBU 전체를 무시한다(7.3.6도 "정의되지 않은 유형은 무시할 수 있다"). 확장 가능한 여섯 유형 — 시퀀스 헤더·MFH·LCR·CI·OPS·atlas — 은 페이로드 끝에 `obu_extension_flag`를 읽고 1이면 남은 bit를 `obu_extension_data_bit`로 읽는다. 이 판의 비트스트림에서 그 플래그는 0이어야 하고 복호기는 확장 데이터를 무시한다. 메타데이터의 `metadata_unit_remaining_bit`, 여러 예약 bit(`ci_reserved_2bit`·`ops_reserved_2bits` 등)도 무시하는 자리다.',
            links: [{ href: '#fig-obu', label: '풀이기 →' }],
            refs: [['5.3', RSX, 1488, 'ignore the entire OBU'], ['6.2.2', OHS, 11133, 'shall be ignored'], ['7.3.6', CEL, 15684, 'can be ignored'], ['5.2.1', GOBU, 1381, 'is_extensible_obu'], ['5.2.1', GOBU, 1423, 'is_extensible_obu'],
              ['6.2.1', GOS, 11085, 'obu_extension_flag is equal to 0'], ['6.2.1', GOS, 11087, 'shall be ignored'], ['6.16.1', MUS, 12632, 'metadata_unit_remaining_bit']] }
        ] },
        { id: 'g-size', name: 'OBU 길이와 끝맺음', ko: '6.2.1 · 부록 B · 4.11.6 · 5.2.3', tools: [
          { id: 't-sz', name: '크기는 바깥에서 — sz', ko: '`open_bitstream_unit( sz )`',
            text: '복호 과정은 OBU를 바이트 열과 그 총 바이트 수 sz로 받는다. OBU의 경계와 크기를 정하는 방법은 전송·컨테이너 꼴이 정할 수 있고, 부록 B가 간단한 한 방법이다. 5.2.1은 헤더를 읽은 뒤 obuPayloadSize = sz − 1 − `obu_header_extension_flag`로 페이로드 크기를 정하고, 유형별 구문을 읽고 남은 bit 수(remainingPayloadBits)로 끝을 읽는다. 그래서 OBU 안에서 경계를 찾을 일이 없고 start code·에뮬레이션 방지가 필요 없다.',
            links: [{ href: '#fig-obu', label: '풀이기 →' }],
            refs: [['6.2.1', GOS, 11075, 'variable sz'], ['6.2.1', GOS, 11077, 'Annex B'], ['5.2.1', GOBU, 1337, 'obuPayloadSize'], ['5.2.1', GOBU, 1379, 'remainingPayloadBits'], ['7.1', GDP, 15364, '5.2 OBU syntax']] },
          { id: 't-annexb', name: '부록 B — 길이 구분 꼴', ko: '`num_bytes_in_obu`',
            text: '부록 B의 `bitstream( )`은 더 읽을 데이터가 있는 동안 `num_bytes_in_obu`를 leb128()로 읽고 `open_bitstream_unit( num_bytes_in_obu )`을 부른다. 끝을 아는 방법(`more_data_in_bitstream( )`)은 시스템에 달렸다. 오디오·자막과 함께 담는 컨테이너 같은 파생 규격은 다른 방법으로 OBU를 묶어도 된다.',
            links: [{ href: '#fig-obu', label: '풀이기 →' }, { href: 'entropy.html#t-obusize', label: '엔트로피 카드 — OBU 길이 →' }],
            refs: [['B.1', LDO, 29009, 'length-delimited format'], ['B.1', LDO, 29011, 'other methods'], ['B.2', LDB, 29017, 'more_data_in_bitstream'], ['B.2', LDB, 29018, 'num_bytes_in_obu'],
              ['B.3', LDBS, 29026, 'system-dependent'], ['B.3', LDBS, 29028, 'length in bytes']] },
          { id: 't-leb128', name: 'leb128 — 길이의 바이트들', ko: '4.11.6 · Leb128Bytes',
            text: 'leb128()은 최대 8바이트를 읽고 바이트마다 아래 7 bit를 i × 7만큼 올려 더하며, MSB가 0인 바이트에서 끝난다(읽은 수가 Leb128Bytes). 여덟째 바이트의 MSB는 0이어야 하고(그래서 8바이트를 넘지 않음), 값이 (1 << 32) − 1 이하여야 하므로 실제로는 5바이트면 된다. 같은 값을 더 긴 바이트로 써도 된다 — 부호화기가 길이를 나중에 채울 자리를 고정 크기로 잡아 둘 수 있다.',
            links: [{ href: '#fig-pack', label: '싸기 →' }, { href: 'entropy.html#t-leb128', label: '엔트로피 카드 — 서술자 →' }],
            refs: [['4.11.6', LEB, 1177, 'most significant bit'], ['4.11.6', LEB, 1179, 'Leb128Bytes'], ['4.11.6', LEB, 1189, 'leb128_byte & 0x7f'], ['4.11.6', LEB, 1199, '(1 << 32) - 1'],
              ['4.11.6', LEB, 1203, 'leb128_byte'], ['4.11.6', LEB, 1205, 'most compressed representation'], ['4.11.6', LEB, 1207, 'Only 5 bytes']] },
          { id: 't-trailing', name: '끝 비트 — trailing_bits와 byte_alignment', ko: '5.2.3 · 5.2.4 · 6.2.1',
            text: '`trailing_bits( nbBits )`는 `trailing_one_bit`(1) 하나와 나머지 `trailing_zero_bit`(0)들이고, 바이트를 맞추며 0 바이트를 더 붙여 OBU를 채울 수도 있다(그 바이트도 sz에 든다). 그래서 헤더만 있는 OBU를 빼면 모든 OBU가 "1 하나 + 0들"로 끝난다. `trailing_one_bit`를 읽을 때 nbBits는 0보다 커야 한다. 타일 그룹은 산술 복호를 써서(usedArith) 5.2.1이 trailing_bits를 읽지 않는다 — 보통은 exit_symbol이 끝 비트를 건너뛰고, `bru_inactive` 프레임이면 `tile_group_obu( )`가 헤더 뒤에서 직접 trailing_bits를 읽는다. `byte_alignment( )`는 1 없이 `zero_bit`(0)만 읽는다.',
            links: [{ href: '#fig-obu', label: '풀이기 →' }, { href: 'entropy.html#t-exit', label: '엔트로피 카드 — exit_symbol →' }],
            refs: [['5.2.3', TRX, 1462, 'trailing_one_bit'], ['5.2.3', TRX, 1465, 'trailing_zero_bit'], ['6.2.1', GOS, 11079, 'Trailing bits are always present'], ['6.2.3', TRS, 11174, 'nbBits is greater than zero'],
              ['6.2.3', TRS, 11176, 'zero padding bytes'], ['6.2.3', TRS, 11170, 'exit_symbol'], ['5.2.1', GOBU, 1376, 'usedArith'], ['5.19', TGO, 5565, 'trailing_bits( remainingBits )'], ['5.2.4', BAX, 1476, 'zero_bit']] },
          { id: 't-zerotail', name: '0으로 끝나는 바이트와 크기 식', ko: '예약 · padding · 짧은 메타데이터',
            text: '예약·padding OBU는 페이로드의 마지막 0 아닌 바이트를 유효 내용의 끝으로 본다 — 끝의 0 바이트를 trailing bits의 이어짐으로 여겨 버리는 시스템이 있기 때문이고, 그래서 페이로드가 있으면 0 아닌 바이트가 하나는 있어야 한다. padding의 `obu_padding_length`는 보내지 않고 OBU 크기에서 끝 바이트를 뺀 값이다(크기 0·1인 padding도 된다 — 어떤 OBU든 그 자리에서 padding으로 바꿀 수 있게). 짧은 메타데이터는 metadataPayloadSize = obuPayloadSize − 2 − Leb128Bytes라 끝 비트가 정확히 8 bit이고, 채움은 끝 비트 앞에 들어간다 — 6.16.2 Note가 ICC·T.35·user data unregistered에 대해 그렇게 적고, 그 밖 유형에서 앞에 넣은 바이트는 `metadata_unit_remaining_bit`가 된다(6.16.1 Note는 그것을 8 bit 미만으로 두라고 권한다).',
            links: [{ href: '#fig-obu', label: '풀이기 (메타데이터 위반 프리셋) →' }],
            refs: [['5.3', RSX, 1488, 'last byte'], ['5.16', PADX, 2921, 'obu_padding_length'], ['5.16', PADX, 2923, 'converted into a padding OBU'], ['5.17.2', MSX, 2986, 'metadataPayloadSize'], ['6.16.2', MSS, 12658, 'exactly 8 bits'], ['6.16.1', MUS, 12634, 'less than 8']] }
        ] },
        { id: 'g-order', name: 'temporal unit과 frame unit', ko: '7.3 · 5.5 · 5.19', tools: [
          { id: 't-tu', name: 'temporal unit의 차례', ko: '7.3.7 · 2절',
            text: 'temporal unit은 한 시각에 속한 OBU 전부 — TD 하나와 다음 TD 앞까지다. 차례는 TD(@31) → MSDO 0·1개 → 전역 LCR → 전역 OPS → 전역 atlas → 전역 앞 메타데이터 → extended 층마다 coded extended layer unit(`obu_xlayer_id` 오름차순)이다. padding은 어디든 올 수 있고 extended layer unit 밖이면 `obu_xlayer_id`가 31이다. TU에는 출력 frame unit이 하나 이상 있다. `lcr_doh_constraint_flag` 또는 `multistream_doh_constraint_flag`가 1이면 TU 안 frame unit들의 OrderHintBits가 같고 extended 층들의 출력 frame unit OrderHint가 같다.',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }, { href: '#bt-order', label: '차례 표 →' }],
            refs: [['2', TERMS, 497, 'temporal delimiter OBU'], ['7.3.7', TUX, 15690, 'OBU_TEMPORAL_DELIMITER'], ['7.3.7', TUX, 15691, 'OBU_MSDO'], ['7.3.7', TUX, 15696, 'ascending order of obu_xlayer_id'],
              ['7.3.7', TUX, 15698, 'OBU_PADDING'], ['7.3.1', ORD, 15495, 'at least one coded output frame unit'], ['7.3.7', TUX, 15702, 'OrderHintBits'], ['7.3.7', TUX, 15703, 'same value of OrderHint']] },
          { id: 't-td', name: 'TD — 빈 페이로드와 상태 지우기', ko: '`temporal_delimiter_obu( )`',
            text: 'TD의 페이로드는 비어 있다. 5.2.1이 FirstPictureInTU = 1로 두고, TD 구문이 SeenFrameHeader = 0과 QmProtected[ 0..14 ] = 0을 둔다. 그 뒤 첫 프레임 헤더가 FirstPictureInTU를 0으로 돌리므로 "TU 첫 프레임"을 알 수 있다 — CLK가 새 CVS를 여는 startCVS, OLK 뒤 첫 regular TU의 무효화가 이 값을 쓴다. 2절은 TD를 "다음 OBU들의 표시·복호 시각이 TD 앞 마지막 프레임과 다르다는 표시"로 정의한다.',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }, { href: 'refs.html#t-olk', label: '참조 프레임 카드 — OLK →' }],
            refs: [['5.5', TDX, 2117, 'SeenFrameHeader = 0'], ['5.5', TDX, 2119, 'QmProtected'], ['5.5', TDX, 2124, 'empty payload'], ['5.2.1', GOBU, 1343, 'FirstPictureInTU = 1'], ['5.18.1', GFH, 3225, 'FirstPictureInTU = 0'],
              ['5.18.2', FH, 3272, 'startCVS'], ['5.18.2', FH, 3280, 'FirstPictureInTU'], ['2', TERMS, 489, 'presentation/decoding time stamp'], ['6.5', TDS, 11722, 'SeenFrameHeader']] },
          { id: 't-fu', name: 'frame unit — 출력과 비출력', ko: '7.3.3 · 7.3.4',
            text: 'coded frame unit은 같은 `obu_xlayer_id`·`obu_mlayer_id`·`obu_tlayer_id`의 OBU 묶음이다: CI 0·1개 → MFH 0개 이상 → BRT·QM·FG·앞 메타데이터(순서 자유) → 프레임 하나의 OBU들 → suffix 메타데이터. 출력 frame unit의 프레임은 `immediate_output_frame` 또는 `implicit_output_frame`이 1이거나 SEF OBU 하나이고, 비출력 frame unit은 두 플래그가 모두 0이며(bridge는 늘 여기) BRT가 0·1개다. 프레임의 OBU들은 같은 `obu_type`이다. padding은 어디든 온다.',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }, { href: 'refs.html#t-outflags', label: '참조 프레임 카드 — 출력 플래그 →' }],
            refs: [['7.3.3', COF, 15535, 'same obu_xlayer_id, obu_mlayer_id, and obu_tlayer_id'], ['7.3.3', COF, 15537, 'OBU_CONTENT_INTERPRETATION'], ['7.3.3', COF, 15549, 'immediate_output_frame equal to 1'],
              ['7.3.3', COF, 15573, 'OBU_LEADING_SEF'], ['7.3.3', COF, 15582, 'OBU_PADDING'], ['7.3.4', CNF, 15592, 'Zero or one OBU'], ['7.3.4', CNF, 15598, 'immediate_output_frame equal to 0'], ['7.3.4', CNF, 15607, 'OBU_BRIDGE_FRAME']] },
          { id: 't-tg', name: '한 프레임의 OBU들 — 타일 그룹과 헤더 사본', ko: '`is_first_tile_group` · `frame_header_copy( )`',
            text: '타일 그룹 유형(CLK·OLK·LEADING/REGULAR_TILE_GROUP·SWITCH·RAS)의 프레임은 첫 OBU가 `is_first_tile_group` 1이고 나머지가 0이다. 첫 OBU가 프레임 헤더를 담고, 뒤 OBU는 `frame_header_present_flag` 1이면 `frame_header_copy( )`로 첫 헤더의 bit를 그대로 다시 싣는다(바이트 정렬은 달라질 수 있음 — 복호기는 읽거나 건너뛴다). SeenFrameHeader는 `is_first_tile_group`과 달라야 하고, `tg_start`는 그때의 TileNum, 마지막 타일 그룹의 `tg_end`는 NumTiles − 1이다. SEF·TIP·bridge는 `frame_header( 1 )`만 담는 OBU 하나가 프레임이다.',
            links: [{ href: 'partition.html#at-tiles', label: '분할 카드 — 타일 그룹 →' }, { href: '#fig-obu', label: '풀이기 →' }],
            refs: [['7.3.3', COF, 15569, 'is_first_tile_group equal to 1'], ['5.19', TGO, 5557, 'frame_header_present_flag'], ['5.18.1', GFH, 3242, 'frame_header_copy'], ['6.17.1', GFHS, 13102, 'header_bit'],
              ['6.17.1', GFHS, 13104, 'different bit alignment'], ['6.18', TGOS, 14196, 'SeenFrameHeader'], ['6.18', TGOS, 14206, 'TileNum'], ['6.18', TGOS, 14212, 'NumTiles - 1'], ['5.2.1', GOBU, 1350, 'frame_header( 1 )']] },
          { id: 't-xlu', name: 'coded extended layer unit', ko: '7.3.6',
            text: '같은 `obu_xlayer_id`의 OBU 묶음이다: LCR → OPS → atlas → 시퀀스 헤더(각 0개 이상) → embedded 층마다(`obu_mlayer_id` 오름차순) 비출력 frame unit 0개 이상 + 출력 frame unit 0·1개. 출력 frame unit이 하나 이상 있어야 하고, 비출력이 있는 층에는 출력도 있어야 하며, 출력 frame unit들의 OrderHint가 같다(그것이 이 단위의 순서 값). CLK·OLK는 각 embedded 층의 첫 frame unit에만 올 수 있고 가장 낮은 층의 첫 frame unit이 그것이어야 하며 둘이 함께 올 수 없다. leading 프레임이 있으면 모두 leading이다. CI는 각 층의 첫 frame unit에만 온다.',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }],
            refs: [['7.3.6', CEL, 15634, 'same obu_xlayer_id'], ['7.3.6', CEL, 15640, 'ascending order of obu_mlayer_id'], ['7.3.6', CEL, 15649, 'At least one coded output frame unit'], ['7.3.6', CEL, 15650, 'non-output frame unit'],
              ['7.3.6', CEL, 15651, 'same value of OrderHint'], ['7.3.6', CEL, 15654, 'CLK OBUs'], ['7.3.6', CEL, 15658, 'both OLK and CLK'], ['7.3.6', CEL, 15659, 'leading frame'], ['7.3.6', CEL, 15660, 'OBU_CONTENT_INTERPRETATION'], ['7.3.6', CEL, 15665, 'associated order hint']] },
          { id: 't-cvs', name: 'CVS — 시작과 시퀀스 헤더의 수명', ko: '7.3.6 · `monotonic_output_order_flag`',
            text: 'extended 층의 새 CVS는 그 층의 extended layer unit에 CLK가 든 TU에서 시작하고, 다음 CLK 또는 비트스트림 끝까지다. CVS 동안 활성 시퀀스 헤더는 하나이고, 같은 것을 다시 보낼 수는 있지만 bit까지 같아야 한다. 값이 바뀌면 새 CVS가 필요하다. 다른 `seq_header_id`의 시퀀스 헤더는 와도 되지만 뒤 CLK가 가리킬 때까지 효과가 없다. `monotonic_output_order_flag`가 1이면 출력 순서가 복호 순서와 같고, 0이면 같은 층에서 출력 순서가 뒤인 frame unit은 OrderHint가 커야 한다(제한 스위치 사이 제외).',
            links: [{ href: '#fig-chain', label: '사슬 그림 →' }, { href: 'refs.html#t-clk', label: '참조 프레임 카드 — CLK →' }],
            refs: [['2', TERMS, 139, 'closed random access point'], ['7.3.6', CEL, 15678, 'new coded video sequence'], ['7.3.6', CEL, 15680, 'bit-identical'], ['7.3.6', CEL, 15682, 'only one sequence header'],
              ['6.4.1', SEQS, 11206, 'monotonic_output_order_flag equal to 1'], ['7.3.6', CEL, 15669, 'monotonic_output_order_flag'], ['7.3.6', CEL, 15671, 'reset']] }
        ] },
        { id: 'g-hls', name: '헤더 사슬과 가용성', ko: '5.4.1 · 5.7 · 5.18.2 · 7.3.8', tools: [
          { id: 't-sh', name: '시퀀스 헤더 — 저장과 불러오기', ko: 'save_sequence_header · `seq_header_id`',
            text: '시퀀스 헤더는 `seq_header_id`(uvlc, MAX_SEQ_NUM = 16보다 작음)로 구분하고, 끝의 save_sequence_header가 읽은 구문 요소와 변수를 그 id의 메모리에 둔다. 프레임 헤더의 load_sequence_header( id )가 그것을 불러오며, 그 id에 저장된 것이 있어야 한다. 프레임 헤더 앞에 시퀀스 헤더를 받았어야 한다. 시퀀스 헤더는 프로필·level·tier, 최대 크기, 층 수와 의존 맵, 툴 설정, `seq_lcr_id`, 디코더 모델 정보를 담는다. `single_picture_header_flag`가 1이면 정지 그림용으로 줄인다.',
            links: [{ href: '#fig-chain', label: '사슬 그림 →' }],
            refs: [['5.4.1', SEQ, 1496, 'seq_header_id'], ['6.4.1', SEQS, 11192, 'MAX_SEQ_NUM'], ['6.4.1', SEQS, 11397, 'save_sequence_header'], ['6.17.2', FHS, 13122, 'load_sequence_header'],
              ['6.17.2', FHS, 13124, 'area of memory that was saved'], ['6.17.1', GFHS, 13090, 'received before a frame header'], ['5.4.1', SEQ, 1498, 'single_picture_header_flag'], ['3', SYM, C('MAX_SEQ_NUM')[1], 'MAX_SEQ_NUM']] },
          { id: 't-mfh', name: 'MFH — 여러 프레임이 나눠 쓰는 머리', ko: '`multi_frame_header_obu( )`',
            text: 'MFH는 mfhId = `mfh_id_minus_1` + 1(1..15)로 구분하고 `mfh_seq_header_id`로 시퀀스 헤더 하나에 묶이며, 프레임 크기 덮어쓰기, 평면·방향별 디블로킹 적용 플래그 넷, 세그먼트 정보만 담는다. 자기 `obu_tlayer_id`·`obu_mlayer_id`를 기록하고, 그것을 쓰는 프레임은 MLayerDependencyMap·TLayerDependencyMap에서 그 층에 1이어야 하며, 덮어쓴 크기는 시퀀스 헤더의 최대 크기 이하다. MFH가 가리키는 시퀀스 헤더도 그 전에 있어야 한다.',
            links: [{ href: '#fig-chain', label: '사슬 그림 →' }],
            refs: [['5.7', MFHX, 2153, 'mfh_id_minus_1'], ['5.7', MFHX, 2156, 'MfhTLayerId'], ['6.7', MFHS, 11772, 'MAX_SEQ_NUM'], ['6.7', MFHS, 11776, 'MAX_MFH_NUM'], ['6.7', MFHS, 11778, 'override the sequence-level frame size'],
              ['6.17.2', FHS, 13128, 'max_frame_width_minus_1'], ['6.17.2', FHS, 13130, 'MLayerDependencyMap'], ['6.17.2', FHS, 13131, 'TLayerDependencyMap'], ['7.3.8.7', AVMF, 15759, 'mfh_seq_header_id']] },
          { id: 't-fhref', name: '프레임 헤더가 고르는 법', ko: '`cur_mfh_id` · `seq_header_id_in_frame_header`',
            text: '`frame_header_info( )`는 IsRegular·startCVS 계산과 OLK 뒤 무효화 다음에 `cur_mfh_id`(uvlc — bridge는 읽지 않고 0)를 읽는다. 0이면 `seq_header_id_in_frame_header`를 읽어 그 시퀀스 헤더를, 아니면 MfhSeqHeaderId[ `cur_mfh_id` ]의 시퀀스 헤더를 불러온다. 키 프레임이고 `seq_lcr_id`가 0이 아니면 LCR을 활성화하고, MFH가 없거나 크기를 덮어쓰지 않으면 MFH 크기 칸에 시퀀스 헤더의 최대 크기를 넣는다(프레임 크기는 뒤의 `frame_size( )`가 정하고, `frame_size_override_flag`면 따로 읽는다). 키 프레임이 TU 첫 프레임이면 QM 수준을 초기화한다. 프레임마다 다시 부르지만 CVS 안에서는 같은 시퀀스 헤더여야 한다.',
            links: [{ href: '#fig-chain', label: '사슬 그림 →' }],
            refs: [['5.18.2', FH, 3293, 'IsBridge'], ['5.18.2', FH, 3297, 'cur_mfh_id'], ['5.18.2', FH, 3300, 'seq_header_id_in_frame_header'], ['5.18.2', FH, 3304, 'MfhSeqHeaderId'],
              ['5.18.2', FH, 3308, 'activate_layer_configuration_record'], ['5.18.2', FH, 3312, 'max_frame_width_minus_1'], ['5.18.4.1', 'Frame size syntax', 4190, 'frame_size_override_flag'], ['5.18.2', FH, 3316, 'reset_qm'], ['6.17.2', FHS, 13118, 'cur_mfh_id']] },
          { id: 't-lcr', name: 'LCR — 층 구성 기록과 활성화', ko: '전역 @31 · 지역',
            text: 'LCR은 층의 역할(텍스처·알파·깊이 같은 보조 층), 뷰, atlas 연결, 층 의존, 층별 크기·형식을 담는다. `obu_xlayer_id` 31이면 전역 정보(`lcr_global_config_record_id` 1..7, `lcr_xlayer_map`), 아니면 그 extended 층의 지역 정보(`lcr_global_id` — 0이면 전역 없음, `lcr_local_id` ≠ 0)다. 키 프레임이 `seq_lcr_id`로 활성화할 때 그 층의 `lcr_local_id`가 같으면 지역 LCR을, 아니면 `lcr_global_config_record_id`가 같은 전역 LCR을 고른다. 전역이면 그 extended 층이 `lcr_xlayer_map`에 있어야 한다.',
            links: [{ href: '#fig-chain', label: '사슬 그림 →' }],
            refs: [['6.8.1', LCRGEN, 11808, 'AUX_LAYER'], ['5.8', LCRX, 2187, 'GLOBAL_XLAYER_ID'], ['6.8.2', LCRG, 11833, 'range of 1 to 7'], ['6.8.3', LCRL, 11910, 'no global LCR is associated'], ['6.8.3', LCRL, 11914, 'is not equal to 0'],
              ['6.17.2', FHS, 13139, 'lcr_local_id[ obu_xlayer_id ]'], ['6.4.1', SEQS, 11281, 'lcr_xlayer_map'], ['7.3.8.3', AVLC, 15727, 'lcr_global_id']] },
          { id: 't-avail', name: 'HLS OBU의 가용성', ko: '7.3.8 — 참조 전에, 임의 접근점에서도',
            text: '시퀀스 헤더·MFH·LCR·atlas·OPS·film grain 모델·QM 같은 HLS OBU는 참조되기 전에 비트스트림 안에 있거나 외부 수단으로 주어져야 하고, 이것은 복호를 임의 접근점에서 시작해 leading 프레임 TU를 버려도 성립해야 한다. 그래서 임의 접근점에서 쓰는 HLS OBU는 같은 TU에 다시 보내거나 외부 수단으로 준다. 활성화되지 않은 HLS OBU는 효과가 없다. QM 수준은 TU의 첫 CLK·OLK(그리고 RAS, 제한 SWITCH)에서 초기화되고 같은 TU에서 보낸 수준만 QmProtected로 지킨다.',
            links: [{ href: '#fig-chain', label: '사슬 그림 (임의 접근 프리셋) →' }],
            refs: [['7.3.8.1', AVG, 15709, 'external means'], ['7.3.8.1', AVG, 15711, 'drops any temporal units containing leading frames'], ['7.3.8.1', AVG, 15713, 'resent in the same temporal unit'], ['7.3.8.1', AVG, 15715, 'not activated'],
              ['7.3.8.6', AVSH, 15747, 'seq_header_id_in_frame_header'], ['7.3.8.8', AVFG, 15763, 'FilmGrainPresent'], ['7.3.8.9', AVQM, 15771, 'QmProtected']] },
          { id: 't-ci', name: 'CI OBU — 내용 해석 정보', ko: '`content_interpretation_obu( )`',
            text: 'CI는 embedded 층마다 주사 방식(`ci_scan_type_idc`), 색 정보, 크로마 샘플 자리, 화소 종횡비, 타이밍을 담는다. 한 CVS 안 같은 embedded 층의 CI는 내용이 모두 같고, 어느 TU에 있으면 그 층 CVS의 첫 TU에도 있어야 한다. 매개변수는 복호기 시작과 그 extended 층의 임의 접근점(CLK·OLK가 든 TU)마다 기본값(지정 없음)으로 돌아가고, CI가 없는 층 m은 MLayerPresenceMap[ m ][ k ]가 1이고 매개변수가 정해진 가장 높은 아래 층 k에서 물려받는다(7.3.8.11은 이것을 임의 접근점에서 복호를 시작할 때의 차례로 적는다).',
            links: [{ href: '#fig-layer', label: '층 맵 그림 (PresenceMap) →' }],
            refs: [['5.15', CIX, 2855, 'ci_scan_type_idc'], ['6.14', CIS, 12561, 'same information'], ['7.3.8.10', AVCI, 15783, 'first temporal unit'], ['7.3.8.11', CIINIT, 15787, 'initialized to default values'],
              ['7.3.8.11', CIINIT, 15807, 'MLayerPresenceMap'], ['6.14', CIS, 12563, 'inherited']] }
        ] },
        { id: 'g-layer', name: '층 구조', ko: '2절 · 5.4.1 · 7.3.1 · 7.6', tools: [
          { id: 't-layers', name: '층 id 셋과 이름', ko: 'extended · embedded · 시간',
            text: 'layer는 `obu_xlayer_id`·`obu_mlayer_id`·`obu_tlayer_id`가 모두 같은 OBU 집합이다. extended layer는 `obu_xlayer_id`만, embedded layer는 `obu_xlayer_id`·`obu_mlayer_id`가, temporal layer는 `obu_xlayer_id`·`obu_tlayer_id`가 같은 집합이다. extended 층은 독립 스트림 단위다(서로 다른 비전역 값이 둘 이상이면 multistream). m·t가 0인 타일 그룹 데이터가 base layer, 하나라도 0보다 크면 enhancement layer다.',
            links: [{ href: '#fig-layer', label: '층 맵 그림 →' }, { href: 'refs.html#t-layers', label: '참조 프레임 카드 — 층과 참조 →' }],
            refs: [['2', TERMS, 269, 'identical obu_xlayer_id, obu_mlayer_id, and obu_tlayer_id'], ['2', TERMS, 201, 'identical obu_xlayer_id values'], ['2', TERMS, 181, 'obu_mlayer_id values'], ['2', TERMS, 493, 'obu_tlayer_id values'],
              ['2', TERMS, 339, 'two or more distinct non-global values'], ['6.2.2', OHS, 11149, 'base layer']] },
          { id: 't-depmap', name: '층 의존 맵', ko: 'MLayerDependencyMap · TLayerDependencyMap · MLayerPresenceMap',
            text: '시퀀스 헤더는 먼저 기본값을 둔다: 참조 층이 현재 층 이하이고 현재 층이 최대 id 이하이면 1(시간 맵은 그 embedded 층도 `max_mlayer_id` 이하일 때). `max_mlayer_id` > 0이고 `mlayer_dependency_present_flag`가 1이면 층 1..`max_mlayer_id`마다 참조 층을 자기 자신부터 0까지 `mlayer_dependency_map`으로 읽는다. 시간 층도 같은 꼴이고, `multi_tlayer_dependency_map_present_flag`가 0이면 embedded 층 0의 값을 모두가 쓴다. MLayerPresenceMap은 의존을 따라간 닫힘이다(CI 물려받기와 SWITCH·RAS의 QM 초기화가 쓴다). SWITCH·RAS는 다른 embedded 층에 기댈 수 없다.',
            links: [{ href: '#fig-layer', label: '층 맵 그림 →' }],
            refs: [['5.4.1', SEQ, 1566, 'TLayerDependencyMap'], ['5.4.1', SEQ, 1573, 'MLayerDependencyMap'], ['5.4.1', SEQ, 1581, 'refLayer = currLayer'], ['5.4.1', SEQ, 1593, 'multi_tlayer_dependency_map_present_flag'],
              ['5.4.1', SEQ, 1606, 'TLayerDependencyMap[ 0 ]'], ['5.4.1', SEQ, 1615, 'MLayerPresenceMap'], ['6.4.1', SEQS, 11385, 'OBU_RAS_FRAME'], ['5.18.2', FH, 3912, 'MLayerPresenceMap']] },
          { id: 't-mlcnt', name: '층 수의 한도', ko: '`max_tlayer_id` · `max_mlayer_id` · `seq_max_mlayer_cnt_minus_1`',
            text: '`max_tlayer_id`(f(2))·`max_mlayer_id`(f(3))는 이 시퀀스 헤더가 대표하는 OBU의 최대 층 id다. `max_mlayer_id` > 0이면 `seq_max_mlayer_cnt_minus_1`(CeilLog2( `max_mlayer_id` + 1 ) bit)을 읽고 SeqMaxMlayerCnt = 값 + 1이다 — CVS에 나오는 서로 다른 `obu_mlayer_id`의 수가 이 이하여야 한다. 층 종속이 아닌 OBU도 세므로, embedded 층 1만 쓰는 시퀀스도 시퀀스 헤더가 층 0이라 둘로 센다.',
            links: [{ href: '#fig-layer', label: '층 맵 그림 (m1만 남김) →' }],
            refs: [['5.4.1', SEQ, 1518, 'max_tlayer_id'], ['5.4.1', SEQ, 1522, 'seq_max_mlayer_cnt_minus_1'], ['6.4.1', SEQS, 11287, 'maximum value for obu_tlayer_id'], ['6.4.1', SEQS, 11291, 'number of distinct values of obu_mlayer_id'], ['6.4.1', SEQS, 11293, 'count as two layers']] },
          { id: 't-multi', name: 'multistream과 MSDO', ko: 'coded multistream video sequence · 7.3.1 · 7.3.2',
            text: 'extended 층이 둘 이상인 CVS 묶음이 coded multistream video sequence다: MSDO 또는 활성 전역 LCR이 있어야 하고, MSDO가 있으면 임의 접근점 TU마다 있으며, OBU의 `obu_xlayer_id`는 MSDO의 `sub_xlayer_id`나 전역 LCR의 LcrXLayerID 가운데 하나다. 층들은 TU 안에서 출력 시각이 같고 오름차순이며, 층마다 뽑은 비트스트림이 적합해야 한다. MSDO는 스트림 수(2..4), 묶음 프로필·level·tier, 스트림마다의 최대값, `multistream_doh_constraint_flag`를 담는다. 새 묶음은 어느 extended 층에 CLK가 든 TU에서, 활성 묶음이 없는데 MSDO가 오거나 전역 LCR이 활성화될 때, 또는 MSDO의 프로필·level·tier·스트림 수·할당 값이 앞 MSDO와 다를 때 시작한다(`sub_xlayer_id`만 바뀌는 것은 새 묶음이 아니다). 끝나면 모든 층의 프레임을 내보내고 슬롯을 무효로 한다.',
            links: [{ href: '#fig-units', label: '묶기 그림 (multistream) →' }],
            refs: [['7.3.1', ORD, 15497, 'two or more extended layers'], ['7.3.1', ORD, 15500, 'activated global layer configuration record'], ['7.3.1', ORD, 15501, 'random access point'], ['7.3.1', ORD, 15502, 'sub_xlayer_id'],
              ['7.3.1', ORD, 15505, 'valid bitstream'], ['6.6', MSDS, 11732, 'not greater than 2'], ['7.3.2', MSB, 15516, 'differs from the corresponding value'], ['7.3.2', MSB, 15517, 'global layer configuration record is activated'], ['7.3.2', MSB, 15527, 'sub_xlayer_id'], ['7.3.2', MSB, 15525, 'invalidated']] },
          { id: 't-xctx', name: 'extended 층마다 따로 복호', ko: '7.6 · 7.1',
            text: '5.2.1은 OBU마다 load_xlayer_context( `obu_xlayer_id` )로 그 층의 복호기 상태를 불러오고 끝에 save_xlayer_context로 저장한다(31이면 아무것도 안 함). MultiStreamDecoderMode면 `sub_xlayer_id`의 순번이, 아니면 `obu_xlayer_id`가 저장 위치다. 7.1은 multistream의 각 스트림을 "전역 OBU(MSDO 빼고) + 그 스트림의 OBU"를 이어 붙여 복호할 수 있다고 적는다 — 구현은 층들을 동시에 복호해도 결과만 같으면 된다.',
            links: [{ href: 'refs.html#t-xlayer', label: '참조 프레임 카드 — 층마다의 상태 →' }],
            refs: [['5.2.1', GOBU, 1339, 'load_xlayer_context'], ['5.2.1', GOBU, 1393, 'save_xlayer_context'], ['7.6', XLC, 15982, 'GLOBAL_XLAYER_ID'], ['7.6', XLC, 15987, 'sub_xlayer_id'],
              ['7.1', GDP, 15374, 'decode multiple extended layers'], ['7.1', GDP, 15378, 'is not equal to OBU_MSDO']] }
        ] },
        { id: 'g-ops', name: '동작점과 추출', ko: '5.10 · 6.10 · 부록 F', tools: [
          { id: 't-ops', name: 'OPS OBU — 동작점 집합', ko: '`operating_point_set_obu( )`',
            text: 'OPS는 (`obu_xlayer_id`, `ops_id`)로 구분하고 extended 층마다 16개, 집합마다 동작점 7개까지다. 전역(@31) OPS는 multistream 전체, 지역 OPS는 그 extended 층에 쓴다. `ops_reset_flag`와 `ops_cnt`의 짝이 "모두 지움 / 모두 지우고 x 정의 / x만 지움 / x만 정의·갱신"을 정한다. 집합마다 의도(`ops_intent` — 확장성·스테레오·텍스처+알파·텍스처+깊이·gain map·다시점), 우선순위, PTL·색·디코더 모델 정보가 붙을 수 있다. OPS 정보는 CVS를 넘어 이어지고, 처리는 모두 선택이다.',
            links: [{ href: '#fig-obu', label: '풀이기 (OPS) →' }, { href: '#bt-intent', label: '의도 표 →' }],
            refs: [['6.10.1', OPSG, 12265, 'obu_xlayer_id'], ['6.10.1', OPSG, 12270, 'Up to 16 OPS'], ['6.10.1', OPSG, 12280, 'ops_reset_flag equal to 1 and ops_cnt equal to 0'], ['6.10.1', OPSG, 12285, 'persists across coded video sequences'],
              ['6.10.1', OPSG, 12287, 'entirely optional'], ['6.10.2', OPSE, 12301, 'Table 6.12'], ['5.10', OPX, 2605, 'ops_reset_flag']] },
          { id: 't-opmap', name: '동작점 하나의 내용', ko: '`ops_data_size` · 층 지도 셋',
            text: '동작점마다 `ops_data_size`(leb128)가 먼저 오고 그 뒤 페이로드는 `byte_alignment( )`로 끝나 읽은 opsBytes가 그 값과 같아야 한다 — 복호기가 모르는 동작점을 건너뛸 수 있다. 전역 동작점은 `ops_xlayer_map`(31 bit)으로 extended 층을 고르고 층마다 PTL과 `ops_mlayer_info`를 싣거나(`ops_mlayer_info_idc` 1·2) 다른 동작점에서 물려받는다. `ops_mlayer_info`는 `ops_mlayer_map`(8 bit)과 고른 embedded 층마다 `ops_tlayer_map`(4 bit)이다. 지역 동작점은 자기 층의 `ops_mlayer_info` 하나다.',
            links: [{ href: '#fig-obu', label: '풀이기 (OPS) →' }, { href: '#fig-layer', label: '추출 그림 →' }],
            refs: [['5.11', OPPX, 2631, 'ops_data_size'], ['6.10.2', OPSE, 12330, 'skip over'], ['6.10.2', OPSE, 12358, 'opsBytes'], ['5.11', OPPX, 2655, 'ops_xlayer_map'], ['6.10.2', OPSE, 12324, 'ops_mlayer_info_idc'],
              ['6.10.2', OPSE, 12344, 'inherited'], ['5.11.5', OPMX, 2740, 'ops_mlayer_map'], ['5.11.5', OPMX, 2744, 'ops_tlayer_map'], ['6.4.1', SEQS, 11345, 'ops_xlayer_map']] },
          { id: 't-opsel', name: '동작점 고르기', ko: '부록 F.2 · F.3.1 (참고)',
            text: '동작점 선택은 복호기의 선택 능력이다 — 고르지 않으면 비트스트림 전체를 복호하고, 응용 요구가 없으면 모든 층을 복호하는 것이 기대된다. F.3.1은 (1) retentionMap[ 32 ][ 8 ][ 4 ]를 0으로, (2) multistream·singlestream을 가리고 전역 OBU 보존 여부를 정하고, (3) 전역 동작점을 고르면 `ops_xlayer_map`으로 extended 층을, (4) 층마다 지역 동작점의 `ops_mlayer_map`·`ops_tlayer_map`으로(고르지 않으면 모두 1) 칸을 채우고, (5) 층마다 PTL·embedded 층 수를 얻는다. 시퀀스 헤더 의미는 순서 값 펼치기와 참조 매핑이 모든 동작점에서 같아야 한다고 요구한다.',
            links: [{ href: '#fig-layer', label: '추출 그림 →' }],
            refs: [['F.2.1', FUSE, 29980, 'expected to decode all extended layers'], ['F.3.1', FSEL, 30100, 'retentionMap'], ['F.3.1', FSEL, 30127, 'GLOBAL_XLAYER_ID'], ['F.3.1', FSEL, 30143, 'ops_xlayer_map'],
              ['F.3.1', FSEL, 30167, 'ops_mlayer_map'], ['F.3.1', FSEL, 30179, 'retain all embedded and temporal layers'], ['6.4.1', SEQS, 11353, 'optional decoder capability'], ['6.4.1', SEQS, 11371, 'get_disp_order_hint'], ['6.4.1', SEQS, 11373, 'same reference mapping']] },
          { id: 't-extract', name: '추출 — retentionMap으로 거르기', ko: 'F.3.2 · F.3.3',
            text: 'F.3.2는 입력을 복사한 뒤 OBU마다: TD는 늘 남기고, 그 extended 층에 1인 칸이 하나도 없으면 지우고, retentionMap[ x ][ m ][ t ]가 0이면 지우되 m·t가 0인 시퀀스 헤더·LCR·atlas·OPS는 남긴다. 고르지 않은 extended 층이면 이 예외도 없이 모두 지운다. 부록 F는 참고이고 같은 결과를 내는 다른 방법도 된다. singlestream이면 전역 칸(31)을 1로 두지 않으므로 TD 말고 전역 OBU는 남지 않는다.',
            links: [{ href: '#fig-layer', label: '추출 그림 →' }],
            refs: [['F.3.2', FSX, 30239, 'always retained'], ['F.3.2', FSX, 30240, 'isXLayerSelected'], ['F.3.2', FSX, 30248, 'OBU_SEQUENCE_HEADER'], ['F.3.3', FKEEP, 30263, 'obu_mlayer_id is 0 and obu_tlayer_id is 0'],
              ['F.3.3', FKEEP, 30270, 'including the above OBU types'], ['F.1', FGEN, 29970, 'informative'], ['F.3.1', FSEL, 30128, 'remains 0']] }
        ] },
        { id: 'g-ra', name: '임의 접근과 복호 시작', ko: '7.4 · 7.3.9 · 부록 C', tools: [
          { id: 't-rap', name: '임의 접근점과 과정 고르기', ko: '7.4.1 · MultiStreamDecoderMode',
            text: 'CLK·OLK·RAS OBU가 하나라도 든 TU가 임의 접근점이고, 거기서 복호를 바로 시작할 수 있다. 시작할 때 TU에 MSDO가 있으면 MultiStreamDecoderMode = 1, 없으면 0이고 이 값은 다음 임의 접근점까지 간다. extended layer unit마다: 첫 frame unit이 CLK면 닫힌 과정(7.4.3), OLK면 열린 과정(7.4.4), 아니고 RAS가 있으면 RAS 과정(7.4.5)이다. multistream에서는 층마다 따로이고, 일부 층에만 임의 접근점인 TU에서 시작하면 나머지 층은 자기 임의 접근점까지 복호하지 않는다.',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }, { href: 'refs.html#t-clk', label: '참조 프레임 카드 — CLK·OLK·RAS →' }],
            refs: [['7.4.1', RAG, 15827, 'random access point'], ['7.4.1', RAG, 15834, 'MultiStreamDecoderMode is set equal to 1'], ['7.4.1', RAG, 15839, 'closed loop key frame random access process'], ['7.4.1', RAG, 15841, 'random access switch process'],
              ['7.4.1', RAG, 15843, 'persists'], ['7.4.6', MSRA, 15950, 'shall not decode coded extended layer units']] },
          { id: 't-rastart', name: '시작에 필요한 것', ko: '7.4.3~7.4.5 · 7.3.9',
            text: 'CLK에서는 그 층의 슬롯을 모두 무효로 하고 implicit 프레임을 flush하고, CLK가 가리키는 시퀀스 헤더를 활성화하고, CI·QM을 초기화한다. OLK에서 시작하려면 그 시퀀스 헤더, (0이 아니면) `seq_lcr_id`의 LCR과 그 atlas, (쓰면) MFH·film grain 모델·QM, (multistream이면) MSDO나 전역 LCR이 있어야 하고, `ref_long_term_id`의 long-term 프레임이 있거나 그 목록이 비어야 한다. 그런 long-term 키 프레임은 출력 플래그 0으로 임의 접근 프레임과 같은 extended layer unit 앞쪽에 둘 수 있다(이때는 7.3.6을 벗어나도 됨). 슬롯·참조 쪽 효과는 참조 프레임 카드가 다룬다.',
            links: [{ href: 'refs.html#t-longterm', label: '참조 프레임 카드 — long-term·RAS →' }],
            refs: [['7.4.3', CRA, 15865, 'invalidated'], ['7.4.3', CRA, 15866, 'active sequence header'], ['7.4.4', ORA, 15878, 'seq_header_id'], ['7.4.4', ORA, 15879, 'seq_lcr_id'], ['7.4.4', ORA, 15884, 'OBU_MSDO'],
              ['7.4.4', ORA, 15888, 'long_term_frame_id_bits is equal to 0'], ['7.3.9.1', LTAV, 15817, 'first coded frame units'], ['7.4.5', RASW, 15923, 'ref_long_term_id']] },
          { id: 't-processable', name: '키 프레임이 아닌 데서 시작 — 처리 가능 프레임', ko: '부록 C (참고)',
            text: '부록 C는 복호기가 키 프레임이 아닌 곳에서도 시작하기를 권한다(첫 TU에 시퀀스 헤더가 있고 모든 프레임이 처리 가능할 때). 처리 가능 프레임은 샘플 값 말고는 모두 바르게 복호됨이 확실한 프레임이다: primary 참조와 움직임 벡터 참조·`found_ref`가 가리키는 참조가 처리된 프레임이고, 쓰기 전의 RefOrderHint를 읽지 않는다. 시작 전에 RefValid를 모두 0으로 두고, 없는 참조의 예측은 회색 샘플 등으로 채우라고 제안한다. AV2가 참조 슬롯에 상태를 많이 두어 이 조건이 복잡하다고 적는다.',
            links: [{ href: 'refs.html#t-refvalid', label: '참조 프레임 카드 — RefValid →' }],
            refs: [['C.1', CGEN, 29036, 'recommended'], ['C.2', CDEF, 29052, 'processable'], ['C.2', CDEF, 29060, 'greater use of state'], ['C.2', CDEF, 29066, 'primary_ref_frame'], ['C.3', CREC, 29079, 'sequence header'], ['C.5', 'Decoder consequences of processable frames', 29098, 'RefValid']] }
        ] },
        { id: 'g-aux', name: '부가 OBU', ko: '5.12~5.17 · 6.11~6.16', tools: [
          { id: 't-metadata', name: '메타데이터 OBU 둘', ko: '짧은 · 묶음 · prefix/suffix',
            text: '짧은 메타데이터 OBU는 단위 하나를 작은 머리(`metadata_is_suffix`·`muh_layer_idc` < 3·`muh_cancel_flag`·`muh_persistence_idc`·`metadata_type`)로 싣고, 묶음 OBU는 필요성(`metadata_necessity_idc`)·응용 id와 단위 여러 개를 싣는다 — 단위마다 머리 크기·페이로드 크기·층 지정(LAYER_VALUES면 층 지도)·우선순위가 붙어 모르는 단위만 건너뛸 수 있다. `metadata_is_suffix` 0은 프레임 앞(prefix), 1은 뒤(suffix)다. 유형은 HDR CLL·MDCV, ITU-T T.35, timecode, decoded frame hash, banding hints, ICC, scan type, temporal point info, user data unregistered이고 층 종속 여부가 유형마다 다르다.',
            links: [{ href: '#bt-meta', label: '유형 표 →' }, { href: '#fig-obu', label: '풀이기 →' }],
            refs: [['5.17', MDX, 2932, 'OBU_METADATA_GROUP'], ['5.17.2', MSX, 2975, 'metadata_is_suffix'], ['6.16.2', MSS, 12648, 'less than 3'], ['5.17.3', MGX, 2996, 'metadata_necessity_idc'], ['5.17.3', MGX, 3012, 'LAYER_VALUES'],
              ['6.16.3', MGS, 12662, 'suffix'], ['6.16.3', MGS, 12694, 'Table 6.17'], ['5.17.1', MUX, 2969, 'skip only the unrecognized']] },
          { id: 't-fgqm', name: 'film grain OBU와 QM OBU', ko: '모델 슬롯 · 수준 비트맵',
            text: 'film grain OBU는 `fgm_update_flags`(0이면 안 됨)로 고른 모델 슬롯(8개)마다 `film_grain_model( )`을 읽어 저장하고 자기 층 id를 기록한다. 한 frame unit 안에서 한 슬롯은 한 OBU만 갱신한다. 프레임은 `apply_grain`·`fgm_id`로 받은 모델을 고르고, 그 모델의 층이 의존 맵에서 1이어야 한다. QM OBU는 `qm_bit_map`(15 bit — 0이면 모든 수준을 기본으로)으로 수준마다 기본 행렬이나 `user_defined_qm( )`을 보내고 QmProtected로 그 TU의 초기화에서 지킨다. 합성·행렬 자체는 참조 프레임·역양자화 카드가 다룬다.',
            links: [{ href: 'refs.html#t-grain', label: '참조 프레임 카드 — film grain →' }, { href: 'quant.html', label: '역양자화 카드 →' }],
            refs: [['5.14', FGX, 2822, 'fgm_update_flags'], ['6.13', FGS, 12543, 'at most one film grain OBU'], ['6.13', FGS, 12547, 'not equal to 0'], ['7.3.8.8', AVFG, 15765, 'TLayerDependencyMap'],
              ['5.13', QMX, 2782, 'qm_bit_map'], ['5.13', QMX, 2787, 'QmProtected'], ['6.12', QMS, 12525, 'not specified twice']] },
          { id: 't-padding', name: 'padding OBU', ko: '`obu_padding_byte`',
            text: 'padding OBU의 바이트는 아무 값이어도 되고 복호에 영향이 없다. 여러 개를 둘 수 있고, TU·extended layer unit·frame unit의 어느 자리에도 올 수 있으며(extended layer unit 밖이면 @31), 층 종속 여부는 어느 쪽이든 된다. 복호기는 길이를 구할 필요 없이 OBU 전체를 무시하면 된다.',
            links: [{ href: '#fig-obu', label: '풀이기 (padding) →' }],
            refs: [['6.15', PADS, 12620, 'no effect on the decoding process'], ['6.15', PADS, 12622, 'arbitrary values'], ['7.3.3', COF, 15582, 'OBU_PADDING'], ['7.3.7', TUX, 15698, 'GLOBAL_XLAYER_ID'], ['5.16', PADX, 2921, 'ignore the entire OBU']] },
          { id: 't-brt', name: 'BRT — 버퍼 제거 시각', ko: '`buffer_removal_timing_obu( )`',
            text: 'BRT는 디코더 모델의 프레임 제거 시각을 DecCT 틱으로 준다 — 임의 접근점 프레임이 아니면 마지막 임의 접근점의 제거 시각부터, 임의 접근점 프레임이면 앞 임의 접근점부터 센다. `br_ops_dependent_flag` 0이면 `br_time` 하나(extended 층 전체용), 1이면 `br_ops_id`의 OPS 동작점마다 `br_decoder_model_present_op_flag`가 1인 것에 `br_time_op`이고 `br_ops_cnt`는 그 OPS의 `ops_cnt`와 같아 i번째가 서로 맞는다. 값은 rg(4) 서술자다.',
            links: [{ href: '#fig-obu', label: '풀이기 →' }],
            refs: [['5.12', BRTX, 2762, 'br_ops_dependent_flag'], ['5.12', BRTX, 2767, 'br_decoder_model_present_op_flag'], ['5.12', BRTX, 2773, 'rg(4)'], ['6.11', BRTS, 12509, 'ops_cnt'], ['6.11', BRTS, 12511, 'one-to-one correspondence'], ['6.11', BRTS, 12517, 'DecCT clock ticks'], ['4.11.10', RGD, 1275, 'Rice-Golomb']] }
        ] },
        { id: 'g-conf', name: '프로필 · level · tier · 디코더 모델', ko: '부록 A · 부록 E', tools: [
          { id: 't-profile', name: '프로필과 상호운용점', ko: 'Table A.1 · A.3 · A.4',
            text: '`seq_profile_idc`(또는 MSDO의 `multistream_profile_idc` — 같은 값 공간)가 허용 툴·크로마 형식·bit 깊이와 상호운용점을 정한다: Main_420_10_IP0·IP1·IP2(0..2), Main_422_10_IP1(3), Main_444_10_IP1(4), Configurable(31). 툴 세트는 이 판에서 Main 하나다. 상호운용점은 동시에 복호할 수 있는 extended·embedded 층 수이고, IP 0..2마다 MSDO·LCR이 있어야 하는지(Table A.4) — 예컨대 extended 층이 하나면 MSDO는 금지 — 가 정해진다. Configurable은 시퀀스 헤더 값과 LCR의 multi-sequence configuration으로 제약을 정한다.',
            links: [{ href: '#bt-prof', label: '프로필 표 →' }, { href: '#bt-iop', label: '상호운용점 표 →' }],
            refs: [['A.2', PROF, 28669, 'interoperability point'], ['A.2', PROF, 28673, 'Main toolset'], ['A.2', PROF, 28675, 'multistream_profile_idc'], ['A.2', PROF, 28704, 'Interoperability point'],
              ['A.2', PROF, 28725, 'Table A.4'], ['A.2', PROF, 28691, 'Configurable profile'], ['A.3', MSC, 28745, 'lcr_config_idc']] },
          { id: 't-level', name: 'level과 tier', ko: '`seq_level_idx` · `seq_tier`',
            text: '`seq_level_idx`(f(5))는 0..21이 level 2.0..8.3이고 22..30은 예약, 31은 "최대 파라미터"다. level이 그림 크기·표시율·복호율·비트율·타일 수 한도를 정한다(Table A.8·A.9). `seq_tier`는 `seq_level_idx` > 3(level 4.0 이상)이고 단일 그림 헤더가 아닐 때만 읽고, 아니면 0(Main tier)이다 — level 3.1 이하에는 High tier 비트율 칸이 없다. OPS의 PTL이 있으면 그 동작점 비트스트림이 그 값으로 부록 A.4를 지켜야 한다.',
            links: [{ href: '#bt-level', label: 'level 표 →' }, { href: 'refs.html#t-levelref', label: '참조 프레임 카드 — level의 슬롯 한도 →' }],
            refs: [['5.4.1', SEQ, 1500, 'seq_level_idx > 3'], ['6.4.1', SEQS, 11202, 'main tier'], ['A.4', LV, 28771, 'Table A.7'], ['A.4', LV, 28802, 'Table A.8'], ['A.4', LV, 28830, 'Table A.9'], ['6.10.2', OPSE, 12334, 'Annex A.4 Levels']] },
          { id: 't-dmodel', name: '디코더 모델', ko: '부록 E — extended 층마다 · 동작점마다',
            text: '디코더 모델은 비트스트림·부분 비트스트림·동작점이 level 한도 안에서 복호되는지 검사하고, extended 층마다(동작점이면 그 동작점의 층마다) 그 층 OBU만 보고 따로 돌린다. 매개변수는 시퀀스 헤더의 `seq_decoder_model_info( )`나 OPS 동작점의 `ops_decoder_model_info( )`(또는 외부 수단)에서 온다. 두 방식이 있다: 프레임 데이터가 다 있다고 보고 최대 속도로 복호하는 resource availability mode, BRT의 제거 시각과 표시 시각을 따르는 decoding schedule mode — 뒤의 것에 필요한 값이 있으면 그것으로 적합성을 정한다. 슬롯 버퍼 세기는 참조 프레임 카드가 다룬다.',
            links: [{ href: 'refs.html#t-decmodel', label: '참조 프레임 카드 — 디코더 모델의 버퍼 →' }],
            refs: [['E.1', EGEN, 29334, 'decoder model'], ['E.1', EGEN, 29338, 'each extended layer independently'], ['E.2', EOP, 29364, 'not taken into account'], ['E.4.1', ERA, 29426, 'complete coded frame is available'],
              ['E.4.2', EDS, 29469, 'br_time'], ['E.4.3', ECONF, 29478, 'decoder schedule mode shall be used'], ['E.3', EDEF, 29410, 'Decodable Frame Group']] }
        ] }
      ],
      after: '프레임 헤더가 시퀀스 헤더를 불러오고 나면 나머지 헤더(프레임 유형·참조·양자화·루프 필터 파라미터)와 타일 데이터가 이어진다. 프레임 유형별 참조 규칙·슬롯 갱신·출력은 참조 프레임 카드, 서술자와 타일 끝맺음은 엔트로피 카드, 타일 분할은 분할 카드에 있다.'
    },

    figure: {
      lead: '규격의 구문 표와 과정을 그대로 따라 계산하는 그림 다섯 개입니다. 표 값(Table 6.1·6.12·6.17, Table 3.1 상수, 부록 A의 Table A.1·A.3·A.4·A.7, 5.2.1의 유형 모음, 6.2.2·F.3.2의 유형 목록)은 규격에서 스크립트로 옮겼습니다.',
      notes: [
        { text: '풀이기는 유형마다 구문을 앞에서부터 읽는다. TD·MSDO·MFH(세그먼트 정보 없을 때)·짧은/묶음 메타데이터·BRT·CI·OPS·QM(모두 기본 행렬일 때)은 끝까지 읽어 끝 비트 자리를 검사하고, 시퀀스 헤더·프레임 헤더(앞 두 요소)·LCR·atlas·film grain은 앞부분만 읽고 6.2.1의 "마지막 1 bit + 0들" 패턴으로 끝 비트를 찾는다. 예약·padding은 "마지막 0 아닌 바이트" 규칙을 쓴다. 타일 그룹의 끝 비트는 exit_symbol 몫이라 보지 않는다.',
          refs: [['6.2.1', GOS, 11079, 'one bit set to one'], ['5.3', RSX, 1488, 'last byte'], ['6.2.3', TRS, 11170, 'exit_symbol']] },
        { text: '묶기 그림은 프레임의 출력 여부를 꼬리표(n)로 받는다 — SEF는 늘 출력, bridge는 늘 비출력이다. OrderHint는 꼬리표(oh=)로 받아 "출력 frame unit은 같은 값" 검사에만 쓰고, `monotonic_output_order_flag` 조건(출력 순서가 필요함), CI 내용 같음, 7.3.9의 long-term 예외(임의 접근 때 7.3.6을 벗어나도 되는 경우), 전역 LCR 활성 여부는 검사하지 않는다. multistream 조건은 MSDO 또는 @31 LCR이 있는지만 본다. OLK는 `immediate_output_frame`이 늘 0이라 출력 frame unit이 되려면 `implicit_output_frame` 1(`monotonic_output_order_flag` 0일 때만 읽음)이어야 하는데, 그림은 출력 여부를 n 꼬리표로만 본다.',
          refs: [['7.3.6', CEL, 15669, 'monotonic_output_order_flag'], ['7.3.9.1', LTAV, 15817, 'do not follow the constraints'], ['7.3.1', ORD, 15500, 'activated global layer configuration record'], ['5.18.2', FH, 3402, 'OBU_OPEN_LOOP_KEY'], ['5.18.2', FH, 3407, 'monotonic_output_order_flag']] },
        { text: '사슬 그림은 extended 층 0과 전역 LCR만 다루고, 층 의존 맵은 기본값(5.4.1 — 맵을 보내지 않음)으로 본다. 꼬리표(#x)가 시퀀스 헤더의 내용을 대신한다. LCR 활성화는 구문 그대로 가장 최근의 `lcr_local_id`[ 0 ]과 `lcr_global_config_record_id`(첨자 없는 값)에 맞추고, 지역 LCR의 `lcr_global_id` 가용성은 그 id의 전역 LCR을 받은 적이 있는지로 본다(7.3.8.3은 "참조되기 전에 가용"이라고만 적는다). 임의 접근점 경고는 같은 TU에 없음을 알릴 뿐 외부 수단 여부는 모른다.',
          refs: [['6.17.2', FHS, 13139, 'lcr_global_config_record_id'], ['5.8.1', LCRGX, 2199, 'lcr_global_config_record_id'], ['5.8.2', LCRLX, 2244, 'lcr_local_id[ xlayerId ]'], ['7.3.8.3', AVLC, 15727, 'lcr_global_id']] },
        { text: '층 맵 그림의 모형 비트스트림은 첫 TU에 OPS와 시퀀스 헤더(m0·t0, 7.3.6의 차례)를 두고 TU마다 embedded 층마다 프레임 하나(그 TU의 `obu_tlayer_id`, 키 프레임 TU는 0)를 둔다. 지역 동작점 하나만 고르고 전역 동작점·multistream은 없다. "맵을 읽은 관찰"은 남긴 층이 의존 맵에서 1인 층을 지웠는지 알릴 뿐이고 F.3.2는 그것을 보지 않는다(F.3.1은 고르는 쪽을 응용의 몫으로 둔다).',
          refs: [['F.3.1', FSEL, 30136, 'device-specific or application-specific'], ['F.3.2', FSX, 30216, 'purely mechanical']] },
        { text: '2절의 Leading frame 정의는 LEADING_TILE_GROUP·LEADING_SEF·LEADING_TIP을 들고 괄호로 "즉 IsRegular가 0"이라 적지만, 5.18.2의 IsRegular 식에는 CLK가 없어 CLK도 IsRegular가 0이다 — CLK는 leading 정의의 목록에도, Regular frame 정의(IsRegular 1)의 목록에도 없다. 카드는 leading을 세 유형으로만 본다.',
          check: '2절 Leading frame 정의의 괄호("i.e., IsRegular is equal to 0")와 5.18.2의 IsRegular 식이 CLK에서 맞지 않음 — 규격 문장끼리의 불일치',
          refs: [['2', TERMS, 277, 'IsRegular is equal to 0'], ['2', TERMS, 425, 'IsRegular is equal to 1'], ['5.18.2', FH, 3262, 'IsRegular']] },
        { text: '6.12의 QmProtected 의미는 "보호하지 않은 수준은 temporal layer에서 OBU_CLOSED_LOOP_KEY 또는 OBU_OPEN_LOOP_KEY인 첫 OBU에서 초기화된다"고 적지만, 7.3.8.9는 "temporal unit에서 CLK·OLK·SWITCH·RAS인 첫 OBU"(SWITCH는 제한일 때)라고 적고, 5.18.2 코드도 키 프레임(TU 첫 프레임)과 RAS·제한 SWITCH에서 reset_qm을 부른다.',
          check: 'QM 초기화 시점이 6.12(CLK·OLK, "temporal layer")와 7.3.8.9·5.18.2(CLK·OLK·RAS·제한 SWITCH, temporal unit)에서 다르게 적힘',
          refs: [['6.12', QMS, 12535, 'in a temporal layer'], ['7.3.8.9', AVQM, 15771, 'OBU_RAS_FRAME'], ['5.18.2', FH, 3316, 'reset_qm'], ['5.18.2', FH, 3398, 'reset_qm']] },
        { text: '6.2.2는 `obu_xlayer_id` 31에 BRT와 메타데이터(suffix 포함)를 허용하지만, 7.3.7의 TU 차례에는 전역 OBU 자리로 MSDO·LCR·OPS·atlas·`metadata_is_suffix` 0인 메타데이터·padding만 있고, frame unit은 프레임과 같은 `obu_xlayer_id`(31이 될 수 없음)의 묶음이라 전역 BRT·전역 suffix 메타데이터가 놓일 자리가 없다. 묶기 그림은 이것을 "자리 없음"으로 알린다.',
          check: '6.2.2의 GLOBAL_XLAYER_ID 허용 유형 목록과 7.3.7의 TU 순서 목록이 BRT·suffix 메타데이터에서 맞지 않음',
          refs: [['6.2.2', OHS, 11159, 'OBU_BUFFER_REMOVAL_TIMING'], ['7.3.7', TUX, 15695, 'metadata_is_suffix equal to 0'], ['7.3.3', COF, 15535, 'same obu_xlayer_id']] },
        { text: '규격 문장끼리 어긋나는 곳(카드는 한쪽을 고르지 않았다): 6.4.1은 `monotonic_output_order_flag` 0이면 "7.3.7의 TU 순서 값 제약"이 더해진다고 적지만 7.3.7의 순서 값 제약은 doh 플래그에 걸려 있고 그 플래그 조건은 7.3.6에 있다. 6.6은 `multistream_profile_idc` 값이 "Table A.4"에 정의된다고 적지만 프로필 표는 Table A.1(Table A.4는 상호운용점별 OBU 요구)이다. 6.2.3 Note는 "Tile group OBU와 frame OBU"를 말하지만 Table 6.1에 frame OBU 유형이 없다. 6.10.2는 `ops_embedded_ops_id`가 자기 OPS면 `ops_embedded_op_index` < j(extended 층 번호)라 적고 Note는 "앞서 받은 동작점"을 말한다. 7.4.4는 OLK 무효화가 5.18.1에 있다고 적지만 코드는 5.18.2에 있다.',
          check: '서로 다른 절을 가리키거나 첨자·이름이 맞지 않는 규격 문장 — 원문 대조 필요',
          refs: [['6.4.1', SEQS, 11216, '7.3.7 Temporal unit'], ['7.3.6', CEL, 15669, 'monotonic_output_order_flag is equal to 0'], ['6.6', MSDS, 11734, 'Table A.4'], ['6.2.3', TRS, 11170, 'frame OBUs'],
            ['6.10.2', OPSE, 12352, 'less than j'], ['6.10.2', OPSE, 12354, 'previously received operating point'], ['7.4.4', ORA, 15896, '5.18.1'], ['5.18.2', FH, 3290, 'RefValid']] }
      ],
      tables: [
        { id: 'bt-obu', title: 'OBU 유형 (Table 6.1)과 구문 쪽 성질',
          lead: '값·이름·층 종속은 Table 6.1에서 옮겼다. "확장"은 5.2.1의 is_extensible_obu, "산술"은 is_tile_group(끝 비트를 exit_symbol이 처리), "@31"은 6.2.2의 허용 목록, "층 id 0"은 6.2.2의 두 문장(t·m 모두 0 또는 t만 0)이다.',
          columns: ['obu_type', '이름', '층 종속', '확장', '산술', '@31', '층 id 0'],
          rows: TB.OBU.map(function (r, k) {
            var n = r[1], ok = /^OBU_/.test(n);
            var o = { cells: [r[0], ok ? '`' + n + '`' : '예약', /^See/.test(r[2]) ? 'metadata_type에 따름' : r[2] === 'Either' ? '둘 다' : r[2],
              ok && inFn('is_extensible_obu', n) ? '○' : '', ok && inFn('is_tile_group', n) ? '○' : '', ok && TB.GLOBAL_OK[0].indexOf(n) >= 0 ? '○' : '',
              ok && TB.ZERO_TM[0].indexOf(n) >= 0 ? 't · m' : (ok && TB.ZERO_T[0].indexOf(n) >= 0 ? 't' : '')] };
            if (k === 0) { o.refs = [['6.2.2', OHS, 11101, 'Table 6.1'], ['5.2.1', GOBU, TB.FN.is_extensible_obu[1], 'is_extensible_obu'], ['5.2.1', GOBU, TB.FN.is_tile_group[1], 'is_tile_group'], ['6.2.2', OHS, TB.GLOBAL_OK[1], 'GLOBAL_XLAYER_ID'], ['6.2.2', OHS, TB.ZERO_TM[1], 'obu_type'], ['6.2.2', OHS, TB.ZERO_T[1], 'obu_type']]; }
            return o;
          }) },
        { id: 'bt-order', title: 'OBU 차례 한눈에 — TU · extended layer unit · frame unit',
          lead: '7.3.7·7.3.6·7.3.3·7.3.4의 목록을 위에서 아래 차례로 모았다. padding은 어느 자리든 온다.',
          columns: ['단위', '차례', '개수와 조건'],
          rows: [
            { cells: ['TU', 'TD(@31)', '하나 — 늘 첫 OBU'], refs: [['7.3.7', TUX, 15690, 'OBU_TEMPORAL_DELIMITER']] },
            { cells: ['TU', 'MSDO', '0·1개 — MSDO가 있는 비트스트림이면 임의 접근점 TU마다'], refs: [['7.3.7', TUX, 15691, 'OBU_MSDO'], ['7.3.1', ORD, 15501, 'random access point']] },
            { cells: ['TU', '전역 LCR → 전역 OPS → 전역 atlas → 전역 prefix 메타데이터', '각 0개 이상'], refs: [['7.3.7', TUX, 15692, 'OBU_LAYER_CONFIGURATION_RECORD'], ['7.3.7', TUX, 15695, 'metadata_is_suffix equal to 0']] },
            { cells: ['TU', 'extended layer unit들', '`obu_xlayer_id` 오름차순, 층마다 하나'], refs: [['7.3.7', TUX, 15696, 'ascending order of obu_xlayer_id']] },
            { cells: ['extended layer unit', 'LCR → OPS → atlas → 시퀀스 헤더', '각 0개 이상'], refs: [['7.3.6', CEL, 15636, 'OBU_LAYER_CONFIGURATION_RECORD'], ['7.3.6', CEL, 15639, 'OBU_SEQUENCE_HEADER']] },
            { cells: ['extended layer unit', 'embedded 층마다(오름차순) 비출력 frame unit들 → 출력 frame unit', '비출력 0개 이상, 출력 0·1개 — 단위 전체에 출력 하나 이상'], refs: [['7.3.6', CEL, 15642, 'non-output frame units'], ['7.3.6', CEL, 15649, 'At least one']] },
            { cells: ['frame unit', 'CI', '0·1개 — 각 embedded 층의 첫 frame unit에만'], refs: [['7.3.3', COF, 15537, 'Zero or one OBU'], ['7.3.6', CEL, 15660, 'first frame unit']] },
            { cells: ['frame unit', 'MFH', '0개 이상'], refs: [['7.3.3', COF, 15538, 'OBU_MULTI_FRAME_HEADER']] },
            { cells: ['frame unit', 'BRT · QM · FG · prefix 메타데이터', '순서 자유 — 비출력이면 BRT 0·1개'], refs: [['7.3.3', COF, 15539, 'any order'], ['7.3.4', CNF, 15592, 'Zero or one OBU']] },
            { cells: ['frame unit', '프레임 OBU들', '같은 `obu_type` — 타일 그룹이면 첫 것만 `is_first_tile_group` 1, SEF는 하나'], refs: [['7.3.3', COF, 15569, 'is_first_tile_group equal to 1'], ['7.3.3', COF, 15573, 'One OBU']] },
            { cells: ['frame unit', 'suffix 메타데이터', '0개 이상, 섞여도 됨'], refs: [['7.3.3', COF, 15579, 'metadata_is_suffix equal to 1']] }
          ] },
        { id: 'bt-meta', title: 'metadata_type (Table 6.17)',
          columns: ['metadata_type', '이름', '층 종속'],
          rows: TB.META.map(function (r, k) {
            var o = { cells: [r[0], /^METADATA/.test(r[1]) ? '`' + r[1] + '`' : r[1], r[2]] };
            if (k === 0) { o.refs = [['6.16.3', MGS, 12694, 'Table 6.17'], ['6.16.3', MGS, 12711, 'Layer-specific']]; }
            return o;
          }) },
        { id: 'bt-intent', title: 'ops_intent (Table 6.12)',
          columns: ['ops_intent', 'Label'],
          rows: TB.OPS_INTENT.map(function (r, k) {
            var o = { cells: [r[0], r[1] === 'RESERVED' ? '예약' : '`' + r[1] + '`'] };
            if (k === 0) { o.refs = [['6.10.2', OPSE, 12303, 'Table 6.12']]; }
            return o;
          }) },
        { id: 'bt-prof', title: '프로필 (Table A.1)',
          lead: '`bit_depth_idc` 0은 10 bit, 1은 8 bit다(Table 6.3). Configurable(31)은 시퀀스 헤더 값과 LCR의 multi-sequence configuration으로 제약을 정한다.',
          columns: ['프로필', 'seq_profile_idc', 'chroma_format_idc', 'bit_depth_idc', '상호운용점'],
          rows: TB.PROFILES.map(function (r, k) {
            var o = { cells: [r[0] === 'Reserved' ? '예약' : r[0], r[1], r[2].replace(/CHROMA_FORMAT_/g, ''), r[3], r[4]] };
            if (k === 0) { o.refs = [['A.2', PROF, 28677, 'Table A.1'], ['6.4.1', SEQS, 11267, 'MAXQ_10_BITS'], ['6.4.1', SEQS, 11268, 'MAXQ_8_BITS']]; }
            return o;
          }) },
        { id: 'bt-iop', title: '상호운용점 (Table A.3)과 MSDO·LCR 요구 (Table A.4)',
          columns: ['상호운용점', 'extended 층 수', 'embedded 층 수', 'extended·embedded 둘 다 여럿', '층 수 합', 'MSDO · LCR (extended > 1 / embedded > 1)'],
          rows: TB.IOP.map(function (r, k) {
            var req = TB.IOP_OBU.filter(function (q) { return q[0] === r[0]; }).map(function (q) { return '(' + q[1] + ' / ' + q[2] + ') ' + (q[4] ? 'MSDO ' + q[3] + ' · LCR ' + q[4] : q[3]); });
            var o = { cells: [r[0], r[1] === 'Reserved' ? '예약' : r[1], r[2], r[3], r[4], req.join('; ') || '—'] };
            if (k === 0) { o.refs = [['A.2', PROF, 28706, 'Table A.3'], ['A.2', PROF, 28727, 'Table A.4']]; }
            return o;
          }) },
        { id: 'bt-level', title: 'seq_level_idx와 level (Table A.7)',
          lead: '`seq_tier`는 `seq_level_idx` > 3이고 `single_picture_header_flag`가 0일 때만 읽는다(5.4.1).',
          columns: ['seq_level_idx', 'Level', '`seq_tier`를 읽나'],
          rows: TB.LEVEL_IDX.map(function (r, k) {
            var v = parseInt(r[0], 10), rd = /-/.test(r[0]) ? '—' : (v > 3 ? '읽음' : '읽지 않음 (0)');
            var o = { cells: [r[0], r[1] === 'Reserved' ? '예약' : r[1], rd] };
            if (k === 0) { o.refs = [['A.4', LV, 28771, 'Table A.7'], ['5.4.1', SEQ, 1500, 'seq_level_idx > 3']]; }
            return o;
          }) }
      ]
    },

    trace: {
      lead: '비트스트림 구조의 구문 요소와 유도 변수입니다. 위 단추로 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건(변수는 유도식), ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-obu_type`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'hdr', label: '헤더' }, { id: 'size', label: '길이·끝' }, { id: 'unit', label: 'TU·프레임' },
        { id: 'hls', label: '헤더 사슬' }, { id: 'layer', label: '층·MSDO' }, { id: 'ops', label: '동작점' }, { id: 'aux', label: '부가·PTL' }
      ],
      groups: [
        { title: 'OBU 헤더', items: [
          { id: 'obu_header_extension_flag', name: 'obu_header_extension_flag', where: '`obu_header( )`', short: '둘째 헤더 바이트가 있음', tags: ['hdr'],
            syntax: { text: '헤더 첫 bit, f(1).', refs: [['5.2.2', OHX, 1445, 'obu_header_extension_flag']] },
            semantics: { text: '1이면 헤더에 `obu_mlayer_id`·`obu_xlayer_id`가 있고, 0이면 없어서 추론한다.', refs: [['6.2.2', OHS, 11095, 'obu_header_extension_flag']] },
            process: { text: 'obuPayloadSize = sz − 1 − 이 값.', refs: [['5.2.1', GOBU, 1337, 'obuPayloadSize']] } },
          { id: 'obu_type', name: 'obu_type', where: '`obu_header( )`', short: '페이로드의 구조 (Table 6.1)', tags: ['hdr'],
            syntax: { text: 'f(5).', refs: [['5.2.2', OHX, 1446, 'obu_type']] },
            semantics: { text: '페이로드의 데이터 구조 종류. 예약 값의 OBU는 무시한다.', refs: [['6.2.2', OHS, 11099, 'type of data structure'], ['6.2.2', OHS, 11133, 'shall be ignored']] },
            process: { text: '5.2.1의 갈래, 확장 가능 유형·타일 그룹 판정, 7.3의 OBU 차례, 프레임 유형.', refs: [['5.2.1', GOBU, 1340, 'OBU_SEQUENCE_HEADER'], ['5.2.1', GOBU, 1376, 'is_tile_group'], ['5.18.2', FH, 3261, 'keyFrame']] } },
          { id: 'obu_tlayer_id', name: 'obu_tlayer_id', where: '`obu_header( )`', short: '시간 층 (0..3)', tags: ['hdr', 'layer'],
            syntax: { text: 'f(2), 늘 있다.', refs: [['5.2.2', OHX, 1447, 'obu_tlayer_id']] },
            semantics: { text: '데이터의 시간 층. `max_tlayer_id` 이하이고, 전역·시퀀스 헤더·TD·LCR·OPS·atlas·CLK·OLK·SWITCH·RAS는 0이다.', refs: [['6.2.2', OHS, 11141, 'obu_tlayer_id'], ['6.2.2', OHS, 11151, 'max_tlayer_id'], ['6.2.2', OHS, 11166, 'obu_tlayer_id is equal to 0']] },
            process: { text: 'TLayerDependencyMap의 첨자, MFH·QM·FG의 층 기록, 추출의 retentionMap 첨자.', refs: [['5.7', MFHX, 2156, 'obu_tlayer_id'], ['F.3.2', FSX, 30235, 'obu_tlayer_id']] } },
          { id: 'obu_mlayer_id', name: 'obu_mlayer_id', where: '`obu_header( )` (확장)', short: 'embedded 층 (0..7)', tags: ['hdr', 'layer'],
            syntax: { text: '확장 플래그가 1이면 f(3), 아니면 0.', refs: [['5.2.2', OHX, 1449, 'obu_mlayer_id'], ['5.2.2', OHX, 1452, 'obu_mlayer_id = 0']] },
            semantics: { text: '데이터의 embedded 층. `max_mlayer_id` 이하이고 전역·시퀀스 헤더·TD·LCR·OPS·atlas는 0이다.', refs: [['6.2.2', OHS, 11143, 'obu_mlayer_id'], ['6.2.2', OHS, 11153, 'max_mlayer_id']] },
            process: { text: 'extended layer unit 안 frame unit의 차례, 의존 맵 첨자, SeqMaxMlayerCnt 셈.', refs: [['7.3.6', CEL, 15640, 'obu_mlayer_id'], ['6.4.1', SEQS, 11291, 'obu_mlayer_id']] } },
          { id: 'obu_xlayer_id', name: 'obu_xlayer_id', where: '`obu_header( )` (확장)', short: 'extended 층 (31 = 전역)', tags: ['hdr', 'layer'],
            syntax: { text: '확장 플래그가 1이면 f(5). 아니면 MSDO·TD는 31, 나머지는 0.', refs: [['5.2.2', OHX, 1450, 'obu_xlayer_id'], ['5.2.2', OHX, 1453, 'GLOBAL_XLAYER_ID']] },
            semantics: { text: '데이터의 extended 층. 31(GLOBAL_XLAYER_ID)은 전역이고 유형이 정해진 목록이어야 한다.', refs: [['6.2.2', OHS, 11145, 'obu_xlayer_id'], ['6.2.2', OHS, 11159, 'GLOBAL_XLAYER_ID'], ['3', SYM, C('GLOBAL_XLAYER_ID')[1], 'GLOBAL_XLAYER_ID']] },
            process: { text: 'load_xlayer_context / save_xlayer_context, TU 안 extended layer unit 차례, 추출 2단계.', refs: [['5.2.1', GOBU, 1339, 'load_xlayer_context'], ['7.3.7', TUX, 15696, 'obu_xlayer_id'], ['F.3.2', FSX, 30240, 'isXLayerSelected']] } }
        ] },
        { title: '길이와 끝맺음', items: [
          { id: 'num_bytes_in_obu', name: 'num_bytes_in_obu', where: '부록 B `bitstream( )`', short: '다음 OBU의 바이트 수', tags: ['size'],
            syntax: { text: 'OBU마다 앞에 leb128().', refs: [['B.2', LDB, 29018, 'num_bytes_in_obu']] },
            semantics: { text: '다음 OBU의 길이(바이트).', refs: [['B.3', LDBS, 29028, 'num_bytes_in_obu']] },
            process: { text: '`open_bitstream_unit( num_bytes_in_obu )`의 sz.', refs: [['B.2', LDB, 29019, 'open_bitstream_unit']] } },
          { id: 'obuPayloadSize', name: 'obuPayloadSize', kind: 'var', where: '5.2.1', short: '페이로드 바이트 수', tags: ['size'],
            derive: { text: 'sz − 1 − `obu_header_extension_flag`.', refs: [['5.2.1', GOBU, 1337, 'obuPayloadSize']] },
            semantics: { text: '0이면 헤더만 있는 OBU라 trailing bits가 없다.', refs: [['6.2.1', GOS, 11079, 'only the header']] },
            process: { text: 'remainingPayloadBits, 타일 그룹 sz, 짧은 메타데이터 크기 식.', refs: [['5.2.1', GOBU, 1379, 'remainingPayloadBits'], ['5.2.1', GOBU, 1356, 'tile_group_obu( obuPayloadSize )'], ['5.17.2', MSX, 2986, 'obuPayloadSize']] } },
          { id: 'obu_extension_flag', name: 'obu_extension_flag', where: '`open_bitstream_unit( )` 끝', short: '확장 데이터 있음 — 이 판은 0', tags: ['size'],
            syntax: { text: '페이로드가 있고 산술 복호가 아니며 확장 가능 유형이면 f(1). 1이면 `obu_extension_data( )`, 0이면 `trailing_bits( )`.', refs: [['5.2.1', GOBU, 1381, 'is_extensible_obu'], ['5.2.1', GOBU, 1383, 'obu_extension_flag']] },
            semantics: { text: '이 판의 비트스트림에서는 0이어야 하고, 확장 데이터 bit는 복호기가 무시한다.', refs: [['6.2.1', GOS, 11085, 'equal to 0'], ['6.2.1', GOS, 11087, 'shall be ignored']] },
            process: { text: '복호 과정에 쓰이지 않는다 — 앞으로의 확장 자리.', refs: [['6.2.1', GOS, 11089, 'trailing bits']] } },
          { id: 'trailing_one_bit', name: 'trailing_one_bit · trailing_zero_bit', where: '`trailing_bits( )`', short: '끝 비트 1과 0들', tags: ['size'],
            syntax: { text: 'f(1) 하나 뒤 남은 bit만큼 f(1).', refs: [['5.2.3', TRX, 1462, 'trailing_one_bit'], ['5.2.3', TRX, 1465, 'trailing_zero_bit']] },
            semantics: { text: '1 하나와 0들. 0 바이트를 더해 채울 수 있다. 읽을 때 nbBits > 0.', refs: [['6.2.3', TRS, 11172, 'trailing_one_bit'], ['6.2.3', TRS, 11174, 'nbBits'], ['6.2.3', TRS, 11176, 'zero padding bytes']] },
            process: { text: '타일 그룹은 보통 exit_symbol이 건너뛰고, `bru_inactive`면 `tile_group_obu( )`가 직접 읽는다.', refs: [['8.2.4', EXIT, 26727, 'skips over any trailing bits'], ['5.19', TGO, 5565, 'trailing_bits( remainingBits )']] } },
          { id: 'zero_bit', name: 'zero_bit', where: '`byte_alignment( )`', short: '바이트 맞춤 0', tags: ['size'],
            syntax: { text: '비트 위치가 8의 배수가 될 때까지 f(1).', refs: [['5.2.4', BAX, 1475, 'get_position( ) & 7']] },
            semantics: { text: '0이어야 한다.', refs: [['6.2.4', 'Byte alignment semantics', 11180, 'zero_bit']] },
            process: { text: '타일 그룹 머리의 끝, 동작점 페이로드의 끝.', refs: [['5.19', TGO, 5593, 'byte_alignment'], ['5.11', OPPX, 2684, 'byte_alignment']] } }
        ] },
        { title: 'TU와 프레임의 OBU', items: [
          { id: 'FirstPictureInTU', name: 'FirstPictureInTU', kind: 'var', where: '5.2.1 · 5.18.1', short: 'TU의 첫 프레임인가', tags: ['unit'],
            derive: { text: 'TD를 읽으면 1, 첫 프레임 헤더(`frame_header( 1 )`)를 읽은 뒤 0.', refs: [['5.2.1', GOBU, 1343, 'FirstPictureInTU = 1'], ['5.18.1', GFH, 3225, 'FirstPictureInTU = 0']] },
            semantics: { text: 'TU의 coded extended layer unit에서 첫 frame unit인지.', refs: [['6.17.2', FHS, 13133, 'FirstPictureInTU']] },
            process: { text: 'startCVS(TU 첫 CLK), OLK 뒤 첫 regular TU의 flush·무효화, QM 초기화.', refs: [['5.18.2', FH, 3272, 'startCVS'], ['5.18.2', FH, 3280, 'FirstPictureInTU'], ['5.18.2', FH, 3315, 'FirstPictureInTU']] } },
          { id: 'SeenFrameHeader', name: 'SeenFrameHeader', kind: 'var', where: '5.5 · 5.18.1', short: '이 프레임의 헤더를 받았나', tags: ['unit'],
            derive: { text: 'TD에서 0, `frame_header( 1 )`에서 1. 마지막 타일 그룹(`tg_end` = NumTiles − 1 — bridge 포함)의 wrapup 뒤 0, SEF·TIP 출력 프레임·`bru_inactive` 프레임은 헤더 직후 wrapup 뒤 0.', refs: [['5.5', TDX, 2117, 'SeenFrameHeader = 0'], ['5.18.1', GFH, 3219, 'SeenFrameHeader = 1'], ['5.18.1', GFH, 3231, 'ShowExistingFrame'], ['5.18.1', GFH, 3235, 'SeenFrameHeader = 0'], ['5.20.1', 'General tile group payload syntax', 5646, 'SeenFrameHeader = 0']] },
            semantics: { text: '`is_first_tile_group`과 달라야 하고, 첫 헤더면 0·사본이면 1이어야 한다.', refs: [['6.18', TGOS, 14196, 'SeenFrameHeader'], ['6.17.1', GFHS, 13092, 'SeenFrameHeader is equal to 0']] },
            process: { text: '한 프레임의 타일 그룹들이 같은 프레임에 붙는지 지키는 적합성 조건.', refs: [['6.17.1', GFHS, 13094, 'SeenFrameHeader is equal to 1']] } },
          { id: 'is_first_tile_group', name: 'is_first_tile_group', where: '`tile_group_obu( )`', short: '프레임의 첫 타일 그룹', tags: ['unit'],
            syntax: { text: '타일 그룹 OBU 첫 bit, f(1). 1이면 `frame_header_present_flag` = 1.', refs: [['5.19', TGO, 5553, 'is_first_tile_group'], ['5.19', TGO, 5555, 'frame_header_present_flag = 1']] },
            semantics: { text: '1이면 현재 프레임의 첫 타일 그룹.', refs: [['6.18', TGOS, 14194, 'is_first_tile_group']] },
            process: { text: '7.3.3·7.3.4: 프레임의 첫 OBU만 1. `frame_header( isFirst )`의 갈래.', refs: [['7.3.3', COF, 15569, 'is_first_tile_group'], ['5.19', TGO, 5560, 'frame_header( is_first_tile_group )']] } },
          { id: 'frame_header_present_flag', name: 'frame_header_present_flag', where: '`tile_group_obu( )`', short: '뒤 타일 그룹에 헤더 사본', tags: ['unit'],
            syntax: { text: '첫 타일 그룹이 아니면 f(1).', refs: [['5.19', TGO, 5557, 'frame_header_present_flag']] },
            semantics: { text: '1이면 프레임 헤더(뒤 타일 그룹이면 사본)가 있다.', refs: [['6.18', TGOS, 14198, 'frame_header_present_flag']] },
            process: { text: '`frame_header_copy( )` — `header_bit`[ i ]가 첫 헤더의 bit와 같아야 한다.', refs: [['5.18.1', GFH, 3242, 'frame_header_copy'], ['6.17.1', GFHS, 13102, 'header_bit']] } }
        ] },
        { title: '헤더 사슬', items: [
          { id: 'seq_header_id', name: 'seq_header_id', where: '`sequence_header_obu( )`', short: '시퀀스 헤더 id (< 16)', tags: ['hls'],
            syntax: { text: '첫 구문 요소, uvlc().', refs: [['5.4.1', SEQ, 1496, 'seq_header_id']] },
            semantics: { text: '시퀀스 헤더의 번호. MAX_SEQ_NUM보다 작다.', refs: [['6.4.1', SEQS, 11190, 'identification number'], ['6.4.1', SEQS, 11192, 'MAX_SEQ_NUM']] },
            process: { text: 'save_sequence_header의 메모리 첨자.', refs: [['6.4.1', SEQS, 11397, 'seq_header_id']] } },
          { id: 'seq_header_id_in_frame_header', name: 'seq_header_id_in_frame_header', where: '`frame_header_info( )`', short: '이 프레임의 시퀀스 헤더', tags: ['hls'],
            syntax: { text: '`cur_mfh_id`가 0이면 uvlc().', refs: [['5.18.2', FH, 3300, 'seq_header_id_in_frame_header']] },
            semantics: { text: '이 프레임에 딸린 시퀀스 헤더.', refs: [['6.17.2', FHS, 13120, 'seq_header_id_in_frame_header']] },
            process: { text: 'load_sequence_header( 이 값 ).', refs: [['5.18.2', FH, 3301, 'load_sequence_header']] } },
          { id: 'cur_mfh_id', name: 'cur_mfh_id', where: '`frame_header_info( )`', short: '쓸 MFH (0 = 없음)', tags: ['hls'],
            syntax: { text: 'bridge가 아니면 uvlc(), bridge는 0.', refs: [['5.18.2', FH, 3295, 'cur_mfh_id = 0'], ['5.18.2', FH, 3297, 'cur_mfh_id']] },
            semantics: { text: '0보다 크면 그 id의 MFH가 앞에 있거나 외부 수단으로 주어져야 한다.', refs: [['6.17.2', FHS, 13118, 'cur_mfh_id']] },
            process: { text: 'MfhSeqHeaderId로 시퀀스 헤더, MFH의 크기·디블로킹·세그먼트.', refs: [['5.18.2', FH, 3304, 'MfhSeqHeaderId'], ['5.18.2', FH, 3311, 'mfh_frame_size_present_flag']] } },
          { id: 'mfh_id_minus_1', name: 'mfh_id_minus_1 · mfh_seq_header_id', where: '`multi_frame_header_obu( )`', short: 'MFH id − 1 · 묶인 시퀀스 헤더', tags: ['hls'],
            syntax: { text: '둘 다 uvlc(). mfhId = 값 + 1, MfhSeqHeaderId·MfhTLayerId·MfhMLayerId를 기록.', refs: [['5.7', MFHX, 2152, 'mfh_seq_header_id'], ['5.7', MFHX, 2154, 'mfhId'], ['5.7', MFHX, 2155, 'MfhSeqHeaderId']] },
            semantics: { text: 'mfhId < MAX_MFH_NUM, `mfh_seq_header_id` < MAX_SEQ_NUM.', refs: [['6.7', MFHS, 11776, 'MAX_MFH_NUM'], ['6.7', MFHS, 11772, 'MAX_SEQ_NUM']] },
            process: { text: '프레임의 `cur_mfh_id`가 가리킴.', refs: [['7.3.8.7', AVMF, 15755, 'mfh_id_minus_1']] } },
          { id: 'seq_lcr_id', name: 'seq_lcr_id', where: '`sequence_header_obu( )`', short: '이 시퀀스의 LCR id', tags: ['hls', 'layer'],
            syntax: { text: '단일 그림 헤더가 아니면 f(3), 아니면 0.', refs: [['5.4.1', SEQ, 1516, 'seq_lcr_id'], ['5.4.1', SEQ, 1509, 'seq_lcr_id = 0']] },
            semantics: { text: '0이 아니면 그 층의 지역 LCR(`lcr_local_id`), 없으면 전역 LCR(`lcr_global_config_record_id`)이 이 시퀀스 헤더에 딸린다.', refs: [['6.4.1', SEQS, 11277, 'lcr_local_id'], ['6.4.1', SEQS, 11278, 'lcr_global_config_record_id']] },
            process: { text: '키 프레임의 activate_layer_configuration_record.', refs: [['5.18.2', FH, 3308, 'seq_lcr_id']] } },
          { id: 'lcr_global_config_record_id', name: 'lcr_global_config_record_id · lcr_local_id', where: '`lcr_global_info( )` · `lcr_local_info( )`', short: '전역 LCR id (1..7) · 지역 LCR id (≠ 0)', tags: ['hls', 'layer'],
            syntax: { text: '둘 다 f(3).', refs: [['5.8.1', LCRGX, 2199, 'lcr_global_config_record_id'], ['5.8.2', LCRLX, 2244, 'lcr_local_id']] },
            semantics: { text: '전역은 1..7, 지역은 0이 아니다.', refs: [['6.8.2', LCRG, 11833, 'range of 1 to 7'], ['6.8.3', LCRL, 11914, 'is not equal to 0']] },
            process: { text: '`seq_lcr_id`와 맞춰 활성화(지역 먼저).', refs: [['6.17.2', FHS, 13139, 'lcr_local_id[ obu_xlayer_id ]']] } }
        ] },
        { title: '층과 multistream', items: [
          { id: 'max_tlayer_id', name: 'max_tlayer_id · max_mlayer_id', where: '`sequence_header_obu( )`', short: '최대 시간·embedded 층 id', tags: ['layer'],
            syntax: { text: 'f(2) · f(3). 단일 그림 헤더면 0.', refs: [['5.4.1', SEQ, 1518, 'max_tlayer_id'], ['5.4.1', SEQ, 1519, 'max_mlayer_id']] },
            semantics: { text: '이 시퀀스 헤더가 대표하는 OBU의 최대 층 id.', refs: [['6.4.1', SEQS, 11287, 'max_tlayer_id'], ['6.4.1', SEQS, 11289, 'max_mlayer_id']] },
            process: { text: '의존 맵의 기본값과 신호 범위, OBU 헤더 제약.', refs: [['5.4.1', SEQ, 1567, 'max_tlayer_id'], ['6.2.2', OHS, 11151, 'max_tlayer_id']] } },
          { id: 'seq_max_mlayer_cnt_minus_1', name: 'seq_max_mlayer_cnt_minus_1', where: '`sequence_header_obu( )`', short: 'embedded 층 수 상한 − 1', tags: ['layer'],
            syntax: { text: '`max_mlayer_id` > 0이면 f(CeilLog2( `max_mlayer_id` + 1 )). SeqMaxMlayerCnt = 값 + 1.', refs: [['5.4.1', SEQ, 1521, 'CeilLog2'], ['5.4.1', SEQ, 1523, 'SeqMaxMlayerCnt']] },
            semantics: { text: '`max_mlayer_id` 이하. CVS의 서로 다른 `obu_mlayer_id` 수는 SeqMaxMlayerCnt 이하.', refs: [['6.4.1', SEQS, 11291, 'seq_max_mlayer_cnt_minus_1']] },
            process: { text: '상호운용점의 embedded 층 수, 추출의 mlayerCnt.', refs: [['A.2', PROF, 28719, 'seq_max_mlayer_cnt_minus_1'], ['F.3.1', FSEL, 30208, 'seq_max_mlayer_cnt_minus_1']] } },
          { id: 'MLayerDependencyMap', name: 'MLayerDependencyMap', kind: 'var', where: '5.4.1', short: 'embedded 층 의존', tags: ['layer'],
            derive: { text: '기본 참조 층 ≤ 현재 층 ≤ `max_mlayer_id`이면 1, `mlayer_dependency_map`이 오면 그 값.', refs: [['5.4.1', SEQ, 1573, 'MLayerDependencyMap'], ['5.4.1', SEQ, 1583, 'MLayerDependencyMap']] },
            semantics: { text: 'SWITCH·RAS는 다른 embedded 층에 0이어야 한다.', refs: [['6.4.1', SEQS, 11385, 'MLayerDependencyMap']] },
            process: { text: 'MFH·FG·QM의 층 조건, 참조 조건, MLayerPresenceMap.', refs: [['6.17.2', FHS, 13130, 'MLayerDependencyMap'], ['5.4.1', SEQ, 1617, 'MLayerDependencyMap']] } },
          { id: 'MLayerPresenceMap', name: 'MLayerPresenceMap', kind: 'var', where: '5.4.1', short: '의존을 따라간 닫힘', tags: ['layer'],
            derive: { text: '자기 층이나 MLayerDependencyMap이 1인 층에 1, 그 층의 아래쪽 값을 OR로 물려받음.', refs: [['5.4.1', SEQ, 1618, 'MLayerPresenceMap'], ['5.4.1', SEQ, 1620, 'MLayerPresenceMap']] },
            semantics: { text: 'CI가 없을 때 물려받을 층을 정한다.', refs: [['7.3.8.11', CIINIT, 15807, 'MLayerPresenceMap'], ['6.14', CIS, 12563, 'MLayerPresenceMap']] },
            process: { text: 'SWITCH·RAS의 reset_qm에서 초기화할 수준 고르기.', refs: [['5.18.2', FH, 3912, 'MLayerPresenceMap']] } },
          { id: 'num_streams_minus_2', name: 'num_streams_minus_2 · sub_xlayer_id', where: '`multistream_decoder_operation_obu( )`', short: '독립 스트림 수 − 2 · 스트림의 층 id', tags: ['layer'],
            syntax: { text: 'f(3), 묶음 프로필·level·tier·`multistream_even_allocation_flag`(0이면 `multistream_large_picture_idc`) 다음에 스트림마다 `sub_xlayer_id` f(5)와 최대 프로필·level·tier.', refs: [['5.6', MSDX, 2130, 'num_streams_minus_2'], ['5.6', MSDX, 2139, 'sub_xlayer_id']] },
            semantics: { text: '스트림 수 = 값 + 2(2보다 크지 않음 → 2..4). `sub_xlayer_id`[ i ]는 i번째 스트림의 `obu_xlayer_id`.', refs: [['6.6', MSDS, 11732, 'not greater than 2'], ['6.6', MSDS, 11746, 'sub_xlayer_id']] },
            process: { text: 'MultiStreamDecoderMode면 층 문맥 저장 위치, 추출 2단계의 층 목록.', refs: [['7.6', XLC, 15987, 'sub_xlayer_id'], ['F.3.1', FSEL, 30112, 'sub_xlayer_id']] } },
          { id: 'MultiStreamDecoderMode', name: 'MultiStreamDecoderMode', kind: 'var', where: '7.4.1', short: 'MSDO로 multistream을 다루나', tags: ['layer'],
            derive: { text: '임의 접근점 TU에 MSDO가 있으면 1, 없으면 0. 다음 임의 접근점까지 간다.', refs: [['7.4.1', RAG, 15834, 'MultiStreamDecoderMode'], ['7.4.1', RAG, 15843, 'persists']] },
            semantics: { text: 'MSDO가 없는 multistream은 0이다.', refs: [['7.4.1', RAG, 15845, 'MultiStreamDecoderMode equal to 0']] },
            process: { text: 'streamID 고르기, level 변수 조정, 상호운용점의 층 수.', refs: [['7.6', XLC, 15985, 'MultiStreamDecoderMode'], ['E.1', EGEN, 29340, 'MultiStreamDecoderMode'], ['A.2', PROF, 28718, 'MultiStreamDecoderMode']] } },
          { id: 'multistream_doh_constraint_flag', name: 'multistream_doh_constraint_flag', where: 'MSDO 끝', short: 'TU 안 순서 값 맞춤', tags: ['layer', 'unit'],
            syntax: { text: 'f(1).', refs: [['5.6', MSDX, 2144, 'multistream_doh_constraint_flag']] },
            semantics: { text: '1이면 TU 순서 값 제약이 켜진다. 어느 활성 시퀀스 헤더든 `monotonic_output_order_flag`가 0이면 1이어야 한다.', refs: [['6.6', MSDS, 11762, 'multistream_doh_constraint_flag'], ['6.6', MSDS, 11764, 'monotonic_output_order_flag']] },
            process: { text: 'TU 안 frame unit의 OrderHintBits·출력 OrderHint가 같아야 함.', refs: [['7.3.7', TUX, 15700, 'multistream_doh_constraint_flag']] } },
          { id: 'monotonic_output_order_flag', name: 'monotonic_output_order_flag', where: '`sequence_header_obu( )`', short: '출력 순서 = 복호 순서', tags: ['layer', 'unit'],
            syntax: { text: '단일 그림 헤더가 아니면 f(1), 아니면 1.', refs: [['5.4.1', SEQ, 1527, 'monotonic_output_order_flag'], ['5.4.1', SEQ, 1514, 'monotonic_output_order_flag = 1']] },
            semantics: { text: '1이면 출력 순서가 복호 순서와 같아 시스템이 프레임 헤더 없이 표시 시각 = 복호 시각으로 볼 수 있다. multistream이면 모든 층이 같은 값.', refs: [['6.4.1', SEQS, 11206, 'monotonic_output_order_flag equal to 1'], ['6.4.1', SEQS, 11208, 'presentation time'], ['6.4.1', SEQS, 11212, 'same value of monotonic_output_order_flag']] },
            process: { text: '0이면 같은 층 출력 frame unit의 OrderHint가 출력 순서대로 커야 함, implicit 출력 플래그 읽기.', refs: [['7.3.6', CEL, 15669, 'monotonic_output_order_flag'], ['6.6', MSDS, 11764, 'monotonic_output_order_flag']] } }
        ] },
        { title: '동작점', items: [
          { id: 'ops_reset_flag', name: 'ops_reset_flag · ops_cnt', where: '`operating_point_set_obu( )`', short: '지움·정의의 짝', tags: ['ops'],
            syntax: { text: '`ops_reset_flag` f(1), `ops_id` f(4), `ops_cnt` f(3).', refs: [['5.10', OPX, 2605, 'ops_reset_flag'], ['5.10', OPX, 2608, 'ops_cnt']] },
            semantics: { text: '두 값의 짝이 네 동작(모두 지움 / 지우고 정의 / 하나 지움 / 하나 정의·갱신)을 정한다. `ops_cnt` > 0이면 동작점 수 1..7.', refs: [['6.10.1', OPSG, 12278, 'ops_reset_flag and ops_cnt'], ['6.10.2', OPSE, 12295, '1 to 7']] },
            process: { text: '동작점 고르기의 후보 집합.', refs: [['F.1', FGEN, 29963, 'OPS OBUs']] } },
          { id: 'ops_xlayer_map', name: 'ops_xlayer_map', where: '`operating_point_payload( )` (전역)', short: '동작점의 extended 층', tags: ['ops'],
            syntax: { text: '전역 OPS면 f(31).', refs: [['5.11', OPPX, 2655, 'ops_xlayer_map']] },
            semantics: { text: 'bit j가 1이면 extended 층 j가 든다.', refs: [['6.10.2', OPSE, 12342, 'ops_xlayer_map']] },
            process: { text: 'F.3.1 3단계 xLayerIsSelected.', refs: [['F.3.1', FSEL, 30143, 'ops_xlayer_map']] } },
          { id: 'ops_mlayer_map', name: 'ops_mlayer_map · ops_tlayer_map', where: '`ops_mlayer_info( )`', short: '동작점의 embedded 층 · 시간 층', tags: ['ops'],
            syntax: { text: 'f(8), 1인 층마다 f(4).', refs: [['5.11.5', OPMX, 2740, 'ops_mlayer_map'], ['5.11.5', OPMX, 2744, 'ops_tlayer_map']] },
            semantics: { text: '8 bit 마스크로 embedded 층을, 층마다 4 bit 마스크로 시간 층을 고른다.', refs: [['6.4.1', SEQS, 11346, 'ops_mlayer_map'], ['6.4.1', SEQS, 11347, 'ops_tlayer_map']] },
            process: { text: 'F.3.1 4단계 retentionMap.', refs: [['F.3.1', FSEL, 30167, 'ops_mlayer_map'], ['F.3.1', FSEL, 30172, 'ops_tlayer_map']] } },
          { id: 'ops_data_size', name: 'ops_data_size', where: '`operating_point_payload( )`', short: '동작점 페이로드 바이트 수', tags: ['ops', 'size'],
            syntax: { text: '동작점마다 첫 구문 요소, leb128().', refs: [['5.11', OPPX, 2631, 'ops_data_size']] },
            semantics: { text: '복호기가 동작점 페이로드를 건너뛰거나 검사할 수 있게 한다. 계산한 opsBytes와 같아야 한다.', refs: [['6.10.2', OPSE, 12330, 'skip over'], ['6.10.2', OPSE, 12358, 'opsBytes']] },
            process: { text: '페이로드는 `byte_alignment( )`로 끝나고 opsBytes를 센다.', refs: [['5.11', OPPX, 2685, 'opsBytes']] } }
        ] },
        { title: '부가 OBU와 PTL', items: [
          { id: 'metadata_is_suffix', name: 'metadata_is_suffix', where: '메타데이터 OBU 첫 bit', short: 'prefix 0 · suffix 1', tags: ['aux', 'unit'],
            syntax: { text: '짧은·묶음 메타데이터 모두 첫 bit, f(1).', refs: [['5.17.2', MSX, 2975, 'metadata_is_suffix'], ['5.17.3', MGX, 2995, 'metadata_is_suffix']] },
            semantics: { text: '0이면 frame unit에서 프레임 데이터 앞, 1이면 뒤.', refs: [['6.16.3', MGS, 12662, 'metadata_is_suffix']] },
            process: { text: '7.3.3·7.3.4의 frame unit 안 자리, 7.3.7의 전역 메타데이터는 0.', refs: [['7.3.3', COF, 15544, 'metadata_is_suffix equal to 0'], ['7.3.7', TUX, 15695, 'metadata_is_suffix']] } },
          { id: 'br_ops_dependent_flag', name: 'br_ops_dependent_flag', where: '`buffer_removal_timing_obu( )`', short: '동작점마다 제거 시각', tags: ['aux'],
            syntax: { text: 'f(1). 1이면 `br_ops_id`·`br_ops_cnt`, 동작점마다 `br_decoder_model_present_op_flag`와 (1이면) `br_time_op`, 0이면 `br_time`.', refs: [['5.12', BRTX, 2762, 'br_ops_dependent_flag']] },
            semantics: { text: '1이면 OPS 동작점마다의 타이밍이 있다.', refs: [['6.11', BRTS, 12501, 'br_ops_dependent_flag']] },
            process: { text: '디코더 모델 decoding schedule mode의 BufferRemovalTime.', refs: [['E.4.2', EDS, 29467, 'BufferRemovalTime'], ['E.4.2', EDS, 29472, 'br_ops_dependent_flag']] } },
          { id: 'seq_profile_idc', name: 'seq_profile_idc', where: '`sequence_header_obu( )`', short: '프로필 (Table A.1)', tags: ['aux'],
            syntax: { text: 'f(5), `seq_header_id` 다음.', refs: [['5.4.1', SEQ, 1497, 'seq_profile_idc']] },
            semantics: { text: '그 extended 층 CVS의 프로필. `multistream_profile_idc`와 같은 값 공간.', refs: [['6.4.1', SEQS, 11194, 'seq_profile_idc'], ['6.4.1', SEQS, 11196, 'multistream_profile_idc']] },
            process: { text: '툴·크로마·bit 깊이·상호운용점, level 변수의 프로필 계수.', refs: [['A.2', PROF, 28675, 'seq_profile_idc'], ['A.2', PROF, 28693, 'ProfileScalingFactor']] } },
          { id: 'seq_level_idx', name: 'seq_level_idx · seq_tier', where: '`sequence_header_obu( )`', short: 'level 첨자 · tier', tags: ['aux'],
            syntax: { text: '`seq_level_idx` f(5). `seq_tier`는 `seq_level_idx` > 3이고 단일 그림 헤더가 아니면 f(1), 아니면 0.', refs: [['5.4.1', SEQ, 1499, 'seq_level_idx'], ['5.4.1', SEQ, 1500, 'seq_level_idx > 3'], ['5.4.1', SEQ, 1503, 'seq_tier = 0']] },
            semantics: { text: 'CVS가 따르는 level, tier 0 = Main · 1 = High.', refs: [['6.4.1', SEQS, 11200, 'seq_level_idx'], ['6.4.1', SEQS, 11202, 'high tier']] },
            process: { text: 'Table A.7~A.9의 한도, 디코더 모델 BitRate·BufferSize.', refs: [['A.4', LV, 28773, 'seq_level_idx'], ['E.3', EDEF, 29406, 'BitRate']] } }
        ] }
      ]
    },

    vvcmap: {
      lead: '두 규격 조문을 행마다 맞대었습니다. "VVC 카드 →"는 VVC 비트스트림 카드의 같은 툴 칸으로 갑니다. 대응이 없는 자리는 그렇게 적었습니다. 근거 칩은 AV2 칩 다음에 VVC 칩이 옵니다.',
      vvcHref: '../vvc/bitstream.html',
      rows: [
        { aspect: '전송 단위', self: 'OBU — 헤더와 페이로드. 페이로드 구조는 `obu_type`이 정한다.', vvc: 'NAL unit — 헤더와, 필요한 자리에 에뮬레이션 방지 바이트를 끼운 RBSP. 구조는 `nal_unit_type`이 정한다.', anchor: 't-nalhdr',
          refs: [['2', TERMS, 343, 'Open Bitstream Units'], ['6.2.2', OHS, 11093, 'obu_type']], vvcRefs: [['3', V_DEF, 889, 'network abstraction layer (NAL) unit', 'vvc'], ['7.4.2.2', V_NUH, 10356, 'NAL unit type codes', 'vvc']] },
        { aspect: '헤더', self: '1바이트(확장 플래그 · 유형 5 bit · 시간 층 2 bit), 확장이면 1바이트 더(embedded 층 3 bit · extended 층 5 bit). 없으면 m 0, x는 0(TD·MSDO는 31)으로 추론.', vvc: '늘 2바이트: `forbidden_zero_bit` · `nuh_reserved_zero_bit` · `nuh_layer_id` 6 bit · `nal_unit_type` 5 bit · `nuh_temporal_id_plus1` 3 bit.', anchor: 't-nalhdr',
          refs: [['5.2.2', OHX, 1445, 'obu_header_extension_flag'], ['5.2.2', OHX, 1453, 'GLOBAL_XLAYER_ID']], vvcRefs: [['7.3.1.2', V_NHX, 2396, 'forbidden_zero_bit', 'vvc'], ['7.3.1.2', V_NHX, 2400, 'nuh_temporal_id_plus1', 'vvc']] },
        { aspect: '유형의 수와 예약', self: '5 bit에 25가지(1..25), 0과 26..31 예약 — 예약 OBU는 통째로 무시. VCL·non-VCL 구분이 없다.', vvc: '5 bit 32가지 — VCL 0..11, non-VCL 12..31, 예약·미지정 값이 있다. 예약 유형은 DU 양을 셀 때 말고 무시.', anchor: 't-nuttable',
          refs: [['6.2.2', OHS, 11101, 'Table 6.1'], ['6.2.2', OHS, 11133, 'shall be ignored']], vvcRefs: [['7.4.2.2', V_NUH, 10356, 'NAL unit type codes', 'vvc'], ['7.4.2.2', V_NUH, 10343, 'reserved values of nal_unit_type', 'vvc']] },
        { aspect: '단위의 크기', self: 'sz를 바깥에서 받는다(헤더에 크기 없음). 부록 B는 OBU마다 앞에 leb128 길이.', vvc: 'NumBytesInNalUnit도 바깥에서 받는다. 부록 B 바이트열은 길이 대신 start code 0x000001로 경계를 가른다.', anchor: 't-bsnal',
          refs: [['6.2.1', GOS, 11075, 'variable sz'], ['B.2', LDB, 29018, 'num_bytes_in_obu']], vvcRefs: [['7.4.2.1', V_NUS, 10271, 'NumBytesInNalUnit', 'vvc'], ['B.2.1', V_B21, 41788, 'start_code_prefix_one_3bytes', 'vvc']] },
        { aspect: '에뮬레이션 방지', self: '없다 — 길이로 경계를 알기 때문에 OBU 안 바이트 패턴에 제약이 없다(규격서에 해당 구문이 없음).', vvc: '00 00 다음 0x03을 끼우고(`emulation_prevention_three_byte`), NAL unit 안에 0x000000·0x000001·0x000002가 나오면 안 된다.', anchor: 't-epbrule',
          refs: [['5.2.1', GOBU, 1335, 'open_bitstream_unit( sz )'], ['B.2', LDB, 29019, 'open_bitstream_unit']], vvcRefs: [['7.3.1.1', V_NSX, 2386, 'emulation_prevention_three_byte', 'vvc'], ['7.4.2.1', V_NUS, 10303, 'three-byte sequences', 'vvc']] },
        { aspect: '끝 비트', self: '`trailing_bits( )` — 1 하나와 0들, 0 바이트로 채움 가능. 헤더만인 OBU는 없음, 타일 그룹은 exit_symbol 몫.', vvc: '`rbsp_trailing_bits( )` — `rbsp_stop_one_bit`와 정렬 0. 슬라이스 뒤에는 0x0000 `rbsp_cabac_zero_word`가 올 수 있고, NAL unit 마지막 바이트는 0x00이 아니다.', anchor: 't-rbsp',
          refs: [['5.2.3', TRX, 1462, 'trailing_one_bit'], ['6.2.3', TRS, 11176, 'zero padding bytes']], vvcRefs: [['7.3.2.16', V_RTB, 5188, 'rbsp_stop_one_bit', 'vvc'], ['7.4.2.1', V_NUS, 10293, 'rbsp_cabac_zero_word', 'vvc'], ['7.4.2.1', V_NUS, 10301, 'last byte', 'vvc']] },
        { aspect: '확장 자리', self: '확장 가능 여섯 유형의 끝에 `obu_extension_flag`(이 판은 0, 데이터는 무시). 헤더에는 예약 bit가 없다.', vvc: 'DCI·OPI·VPS·SPS·PPS·APS의 `*_extension_flag`, 헤더의 `nuh_reserved_zero_bit`(1이면 그 NAL unit을 버림).', anchor: 't-reserved',
          refs: [['5.2.1', GOBU, 1423, 'is_extensible_obu'], ['6.2.1', GOS, 11085, 'obu_extension_flag']], vvcRefs: [['7.4.2.2', V_NUH, 10325, 'nuh_reserved_zero_bit', 'vvc'], ['7.4.3.3', V_VPSS, 11098, 'vps_extension_flag', 'vvc']] },
        { aspect: '층 식별', self: '셋: extended(`obu_xlayer_id` — 독립 스트림), embedded(`obu_mlayer_id`), 시간(`obu_tlayer_id`). layer = 셋이 모두 같은 집합.', vvc: '`nuh_layer_id`(0..55) 하나와 TemporalId. layer = `nuh_layer_id`가 같은 집합이라 AV2 embedded 층 자리다. extended 층에 해당하는 것이 없다.', anchor: 't-layerid',
          refs: [['2', TERMS, 269, 'identical obu_xlayer_id'], ['2', TERMS, 201, 'identical obu_xlayer_id values']], vvcRefs: [['7.4.2.2', V_NUH, 10327, 'nuh_layer_id', 'vvc'], ['7.4.2.2', V_NUH, 10610, '(27)', 'vvc']] },
        { aspect: '전역 단위', self: '`obu_xlayer_id` 31이 전역 — TD·MSDO는 늘 31이고, 31에 올 수 있는 유형과 m·t = 0이 정해져 있다.', vvc: '전역 id 값은 없다. DCI·OPI·VPS·AUD·EOB의 `nuh_layer_id`가 제약되지 않을 뿐이다.', anchor: 't-layerid',
          refs: [['6.2.2', OHS, 11159, 'GLOBAL_XLAYER_ID'], ['6.2.2', OHS, 11147, 'GLOBAL_XLAYER_ID']], vvcRefs: [['7.4.2.2', V_NUH, 10335, 'is not constrained', 'vvc']] },
        { aspect: '한 시각의 묶음', self: 'temporal unit — TD부터 다음 TD 앞까지, 한 시각의 OBU 전부. 여러 extended 층이 들 수 있고 출력 시각이 같다.', vvc: 'AU — 출력 시각이 같은, 서로 다른 층의 PU들.', anchor: 't-hier',
          refs: [['2', TERMS, 497, 'specific, distinct time instant'], ['7.3.1', ORD, 15503, 'same output time']], vvcRefs: [['3', V_DEF, 685, 'access unit (AU)', 'vvc']] },
        { aspect: '구분자', self: 'TD — 모든 TU의 첫 OBU로 반드시 온다. 페이로드가 비어 있고 SeenFrameHeader·QmProtected를 지운다.', vvc: 'AUD — AU에 하나까지, 있으면 첫 NAL unit. 층이 둘 이상이면 IRAP·GDR AU마다 꼭 하나. `aud_irap_or_gdr_flag`·`aud_pic_type`을 싣는다.', anchor: 't-aud',
          refs: [['7.3.7', TUX, 15690, 'OBU_TEMPORAL_DELIMITER'], ['5.5', TDX, 2124, 'empty payload']], vvcRefs: [['7.4.2.4.3', V_AUO, 10690, 'AUD NAL unit', 'vvc'], ['7.4.2.4.3', V_AUO, 10692, 'vps_max_layers_minus1', 'vvc'], ['7.4.3.10', V_AUDS, 12313, 'aud_irap_or_gdr_flag', 'vvc']] },
        { aspect: '그림 하나의 묶음', self: 'coded frame unit — CI → MFH → BRT·QM·FG·prefix 메타데이터 → 프레임 OBU들 → suffix 메타데이터. 출력·비출력 두 종류.', vvc: 'PU — PH 0·1개, VCL NAL unit들(부호화 그림 하나), 그 밖 non-VCL. 출력 여부로 갈라 부르지 않는다.', anchor: 't-pu',
          refs: [['7.3.3', COF, 15535, 'coded output frame unit'], ['7.3.4', CNF, 15586, 'coded non-output frame unit']], vvcRefs: [['7.4.2.4.4', V_PUO, 10738, 'zero or one PH NAL unit', 'vvc'], ['3', V_DEF, 923, 'picture unit (PU)', 'vvc']] },
        { aspect: '한 시각 · 한 층의 그림 수', self: 'embedded 층마다 비출력 frame unit 여럿 + 출력 하나까지 — 한 TU의 한 층에 프레임이 여럿일 수 있다(예: 출력 안 하는 앞쪽 참조 프레임).', vvc: 'AU의 PU는 서로 다른 층이라 한 층에 그림 하나다. 출력하지 않는 그림도 제 AU를 갖는다.', anchor: 't-hier',
          refs: [['7.3.6', CEL, 15642, 'Zero or more coded non-output frame units'], ['7.3.6', CEL, 15643, 'Zero or one coded output frame unit']], vvcRefs: [['3', V_DEF, 685, 'belong to different', 'vvc']] },
        { aspect: '독립 스트림의 묶음', self: 'coded extended layer unit — TU 안 같은 `obu_xlayer_id`의 OBU. 층마다 시퀀스 헤더·CVS·복호기 상태가 따로다(multistream).', vvc: '대응 없음 — 한 비트스트림의 층들은 VPS 하나가 묶는 한 CVS에 들고, 독립 스트림을 다중화하는 단위가 없다.', anchor: 't-hier',
          refs: [['7.3.6', CEL, 15634, 'same obu_xlayer_id'], ['7.6', XLC, 15977, 'save_xlayer_context']], vvcRefs: [['3', V_DEF, 763, 'coded video sequence (CVS)', 'vvc']] },
        { aspect: 'CVS의 시작', self: 'extended 층마다 — 그 층의 extended layer unit에 CLK가 든 TU에서. OLK는 순차 복호에서 새 CVS가 아니다.', vvc: 'CVSS AU — 그 AU의 PU가 모두 NoOutputBeforeRecoveryFlag 1인 IRAP 또는 GDR PU.', anchor: 't-cvsstart',
          refs: [['7.3.6', CEL, 15678, 'new coded video sequence'], ['7.4.4', ORA, 15872, 'does not start a new coded video sequence']], vvcRefs: [['7.4.2.4.2', V_AUC, 10682, 'CVSS AU', 'vvc']] },
        { aspect: '파라미터 참조 사슬', self: '프레임 헤더가 `seq_header_id_in_frame_header`로 시퀀스 헤더를 직접, 또는 `cur_mfh_id` → MFH → `mfh_seq_header_id`로 부른다. 키 프레임은 `seq_lcr_id`로 LCR을 활성화.', vvc: 'PH의 `ph_pic_parameter_set_id` → PPS → `pps_seq_parameter_set_id` → SPS → `sps_video_parameter_set_id` → VPS. 늘 PPS를 거친다.', anchor: 't-pschain',
          refs: [['5.18.2', FH, 3300, 'seq_header_id_in_frame_header'], ['5.18.2', FH, 3304, 'MfhSeqHeaderId'], ['5.18.2', FH, 3308, 'seq_lcr_id']], vvcRefs: [['7.4.3.8', V_PHS, 11995, 'ph_pic_parameter_set_id', 'vvc'], ['7.4.3.5', V_PPSS, 11685, 'pps_seq_parameter_set_id', 'vvc'], ['7.4.3.4', V_SPSS, 11122, 'sps_video_parameter_set_id', 'vvc']] },
        { aspect: '같은 id의 내용', self: 'CVS 동안 활성 시퀀스 헤더는 하나이고 다시 보내면 bit까지 같아야 한다. 다른 id의 시퀀스 헤더는 와도 뒤 CLK가 부를 때까지 효과가 없다.', vvc: '같은 id의 SPS는 CVS 안에서, PPS는 PU 안에서 내용이 같아야 한다 — PPS는 PU가 바뀌면 같은 id로 내용을 바꿀 수 있다.', anchor: 't-psavail',
          refs: [['7.3.6', CEL, 15680, 'bit-identical'], ['7.3.6', CEL, 15682, 'only one sequence header']], vvcRefs: [['7.4.3.4', V_SPSS, 11112, 'same content', 'vvc'], ['7.4.3.5', V_PPSS, 11675, 'within a PU', 'vvc']] },
        { aspect: '그림 공통 머리의 둘째 층', self: 'MFH — 선택(`cur_mfh_id` 0이면 없음). 프레임 크기 덮어쓰기·디블로킹 플래그·세그먼트 정보만.', vvc: 'PPS — PH가 늘 가리킨다. 크기·타일·슬라이스 배치·툴 플래그·QP 등 그림 수준 값을 담는다.', anchor: 't-pschain',
          refs: [['6.7', MFHS, 11778, 'mfh_frame_size_present_flag'], ['5.18.2', FH, 3299, 'cur_mfh_id == 0']], vvcRefs: [['7.4.3.8', V_PHS, 11995, 'PPS in use', 'vvc']] },
        { aspect: '프레임 헤더의 자리', self: '첫 타일 그룹 OBU 안 — 뒤 타일 그룹은 `frame_header_copy( )`로 bit 사본을 실을 수 있다. SEF·TIP·bridge는 헤더만인 OBU.', vvc: 'PH NAL unit 또는 슬라이스 헤더 안(`sh_picture_header_in_slice_header_flag` — 그 CLVS 전체가 같고, 그러면 그림의 슬라이스가 하나). 사본을 싣는 구문은 없다.', anchor: 't-phwhere',
          refs: [['5.19', TGO, 5560, 'frame_header( is_first_tile_group )'], ['6.17.1', GFHS, 13096, 'identical copy']], vvcRefs: [['7.4.8', V_SHS, 13273, 'same in all coded slices in a CLVS', 'vvc'], ['7.4.8', V_SHS, 13277, 'sh_picture_header_in_slice_header_flag', 'vvc'], ['7.4.2.4.4', V_PUO, 10740, 'more than one VCL NAL unit', 'vvc']] },
        { aspect: '층 사이 의존', self: '시퀀스 헤더의 MLayerDependencyMap(기본: 같거나 낮은 embedded 층 모두)과 의존 닫힘 MLayerPresenceMap.', vvc: 'VPS의 `vps_direct_ref_layer_flag`[ i ][ j ](독립이 아닌 층만) — 식 28이 간접 참조까지 모은다.', anchor: 't-layers',
          refs: [['5.4.1', SEQ, 1573, 'MLayerDependencyMap'], ['5.4.1', SEQ, 1615, 'MLayerPresenceMap']], vvcRefs: [['7.4.3.3', V_VPSS, 10844, 'vps_direct_ref_layer_flag', 'vvc']] },
        { aspect: '시간 층 사이 의존', self: 'TLayerDependencyMap — 기본은 같거나 낮은 시간 층, 맵을 보내 바꿀 수 있고 embedded 층마다 다르게 할 수도 있다.', vvc: '맵이 없다 — 활성 참조 그림의 TemporalId가 현재 이하이면 된다(STSA는 같은 값 제외).', anchor: 't-sublayer',
          refs: [['5.4.1', SEQ, 1601, 'tlayer_dependency_map'], ['5.4.1', SEQ, 1593, 'multi_tlayer_dependency_map_present_flag']], vvcRefs: [['8.3.2', V_RPLC, 15390, 'TemporalId', 'vvc']] },
        { aspect: '동작점의 정의', self: 'OPS OBU — extended 층마다 16개 집합 × 7개 동작점, `ops_xlayer_map`·`ops_mlayer_map`·`ops_tlayer_map` 비트맵. 출력 층 지정이 없다.', vvc: 'VPS의 OLS(출력 층을 정한 층 집합)와, OLS 인덱스 + 가장 높은 TemporalId로 정하는 OP.', anchor: 't-ols',
          refs: [['6.10.1', OPSG, 12270, 'Up to 16 OPS'], ['6.4.1', SEQS, 11345, 'ops_xlayer_map']], vvcRefs: [['3', V_DEF, 897, 'output layer set (OLS)', 'vvc'], ['3', V_DEF, 893, 'operation point (OP)', 'vvc']] },
        { aspect: '동작점 고르기', self: '복호기의 선택 능력 — 고르지 않으면 전체 복호. 외부 수단으로 줄 수도 있다(적합성 시험용 Note).', vvc: '8.1.1이 TargetOlsIdx를 외부 수단 → OPI의 `opi_ols_idx` → 기본 규칙 차례로 정한다.', anchor: 't-op',
          refs: [['6.4.1', SEQS, 11353, 'optional decoder capability'], ['6.4.1', SEQS, 11367, 'external means']], vvcRefs: [['8.1.1', V_GDP, 15129, 'external means', 'vvc'], ['8.1.1', V_GDP, 15131, 'opi_ols_idx', 'vvc']] },
        { aspect: '부분 비트스트림 추출', self: '부록 F(참고) — retentionMap[ x ][ m ][ t ]로 거르고 TD는 늘, m·t 0인 시퀀스 헤더·LCR·atlas·OPS는 남긴다.', vvc: 'C.6(규범) — TemporalId > tIdTarget, 목표 OLS 밖 층(DCI·OPI·VPS·AUD·EOB 등은 남김), NumSubLayersInLayerInOLS 이상인 그림을 지우고 OPI·AUD·SEI를 고쳐 쓴다.', anchor: 't-extract',
          refs: [['F.1', FGEN, 29970, 'informative'], ['F.3.2', FSX, 30248, 'OBU_SEQUENCE_HEADER']], vvcRefs: [['C.6', V_C6, 42547, 'tIdTarget', 'vvc'], ['C.6', V_C6, 42549, 'LayerIdInOls', 'vvc']] },
        { aspect: '임의 접근 때의 파라미터', self: '임의 접근점에서 쓰는 HLS OBU는 같은 TU에 다시 보내거나 외부 수단으로 — 앞쪽에만 있던 것은 쓸 수 있다고 보지 않는다.', vvc: 'SPS는 TemporalId 0인 AU에 들어 있거나 외부 수단으로, 참조되기 전에 있으면 된다(같은 AU일 필요는 없음).', anchor: 't-psavail',
          refs: [['7.3.8.1', AVG, 15713, 'resent in the same temporal unit']], vvcRefs: [['7.4.3.4', V_SPSS, 11104, 'TemporalId equal to 0', 'vvc']] },
        { aspect: '끝 표시', self: '대응 없음 — 시퀀스 끝·비트스트림 끝 OBU가 없다. CVS는 다음 CLK나 비트스트림 끝에서 끝나고, 7.1이 모든 OBU 뒤 implicit 프레임을 flush한다.', vvc: 'EOS(같은 층 다음 PU는 IRAP·GDR)와 EOB(뒤에 NAL unit 없음).', anchor: 't-eos',
          refs: [['2', TERMS, 139, 'end of the bitstream'], ['7.1', GDP, 15366, 'flush implicit output frames']], vvcRefs: [['7.4.3.11', V_EOSS, 12332, 'IRAP or GDR PU', 'vvc'], ['7.4.3.12', V_EOBS, 12338, 'no additional NAL units', 'vvc']] },
        { aspect: '부가 정보', self: '메타데이터 OBU 둘(짧은 · 묶음) — prefix/suffix, 층 지정, 지속, 필요성. 유형은 규격 표(Table 6.17)에 있다.', vvc: '접두·접미 SEI NAL unit의 SEI 메시지 — payloadType 대부분은 H.274가 정한다.', anchor: 't-seiwhere',
          refs: [['5.17', MDX, 2932, 'OBU_METADATA_GROUP'], ['6.16.3', MGS, 12662, 'suffix']], vvcRefs: [['3', V_DEF, 1019, 'supplemental enhancement information (SEI) message', 'vvc'], ['D.2.1', V_D21, 42766, 'sei_payload', 'vvc']] },
        { aspect: '내용 해석', self: 'CI OBU — embedded 층마다 주사 방식·색·크로마 자리·종횡비·타이밍, 임의 접근점에서 기본값으로 돌아감.', vvc: 'SPS의 `vui_payload( )`에 H.274의 VUI, 없으면 D.11이 값을 추론.', anchor: 't-vui',
          refs: [['5.15', CIX, 2855, 'ci_scan_type_idc'], ['7.3.8.11', CIINIT, 15787, 'initialized to default values']], vvcRefs: [['7.4.3.4', V_SPSS, 11647, 'sps_vui_parameters_present_flag', 'vvc'], ['D.11', V_D11, 44309, 'vui_parameters', 'vvc']] },
        { aspect: '채움', self: 'padding OBU — 아무 바이트, 아무 자리.', vvc: 'FD NAL unit — 0xFF 바이트, PU의 첫 VCL 앞에 오지 않는다.', anchor: 't-eos',
          refs: [['6.15', PADS, 12622, 'arbitrary values'], ['7.3.3', COF, 15582, 'any position']], vvcRefs: [['7.4.3.13', V_FDS, 12342, '0xFF', 'vvc'], ['7.4.2.4.4', V_PUO, 10752, 'FD_NUT', 'vvc']] },
        { aspect: '프로필 · tier · level 신호', self: '시퀀스 헤더의 `seq_profile_idc` f(5)(프로필이 상호운용점까지 정함)·`seq_level_idx` f(5)·`seq_tier`(level 4.0 이상만). OPS 동작점·MSDO에도 있다.', vvc: '`profile_tier_level( )`의 `general_profile_idc` u(7)·`general_tier_flag`·`general_level_idc` u(8) — DCI·VPS·SPS에 있다.', anchor: 't-ptl',
          refs: [['5.4.1', SEQ, 1497, 'seq_profile_idc'], ['5.4.1', SEQ, 1500, 'seq_level_idx > 3']], vvcRefs: [['7.3.3.1', V_PTLX, 5448, 'general_profile_idc', 'vvc'], ['7.3.3.1', V_PTLX, 5451, 'general_level_idc', 'vvc']] },
        { aspect: '복호 능력 묶음', self: 'MSDO — 스트림 수, 묶음 프로필·level·tier, 스트림마다의 최대값. multistream일 때만.', vvc: 'DCI — 비트스트림의 각 OLS가 따르는 `profile_tier_level( )` 구조들. 스트림 수 개념은 없다.', anchor: 't-dci',
          refs: [['5.6', MSDX, 2130, 'num_streams_minus_2'], ['6.6', MSDS, 11736, 'sub_stream_max_profile']], vvcRefs: [['7.4.3.1', V_DCIS, 10786, 'at least one', 'vvc']] },
        { aspect: '적합성 모델', self: '부록 E 디코더 모델 — extended 층·동작점마다, resource availability · decoding schedule 두 방식, BRT가 제거 시각.', vvc: '부록 C HRD — Type I·II 비트스트림, BP·PT·DUI SEI로 CPB·DPB를 돌린다.', anchor: 't-hrd',
          refs: [['E.1', EGEN, 29338, 'each extended layer independently'], ['E.4.2', EDS, 29469, 'br_time']], vvcRefs: [['C.1', V_C1, 41884, 'Type I', 'vvc']] },
        { aspect: 'film grain', self: 'film grain OBU가 모델 슬롯 8개를 채우고 프레임 헤더가 고른다 — 합성은 규격 과정.', vvc: '본문 밖 — H.274의 film grain characteristics SEI를 쓸 때의 변수만 부록 D에 있다.', anchor: 't-seiwhere',
          refs: [['5.14', FGX, 2822, 'fgm_update_flags'], ['7.1', GDP, 15349, 'film grain synthesis process']], vvcRefs: [['D.12.2', V_D122, 44349, 'film grain characteristics SEI message', 'vvc']] }
      ]
    },

    quiz: [
      { q: '확장 플래그가 0인 OBU의 첫 바이트가 0x08이다. 유형과 세 층 id는?',
        a: '0x08 = 0 00010 00 → `obu_header_extension_flag` 0, `obu_type` 2(TD), `obu_tlayer_id` 0. 확장이 없으므로 `obu_mlayer_id` = 0이고, 유형이 TD라 `obu_xlayer_id` = GLOBAL_XLAYER_ID(31)로 추론한다.',
        refs: [['5.2.2', OHX, 1446, 'obu_type'], ['5.2.2', OHX, 1453, 'OBU_TEMPORAL_DELIMITER']] },
      { q: '부록 B 바이트열이 `81 80 80 00 08`로 시작한다. 첫 OBU는 몇 바이트이고 이 길이 표기는 적합한가?',
        a: 'leb128: 0x81 → 1(이어짐), 0x80 → 0(이어짐), 0x80 → 0(이어짐), 0x00 → 끝. 값은 1이고 Leb128Bytes = 4. 가장 짧은 표기가 아니어도 된다(4.11.6 Note). 이어지는 0x08 한 바이트가 OBU(TD)다.',
        refs: [['4.11.6', LEB, 1189, 'leb128_byte & 0x7f'], ['4.11.6', LEB, 1205, 'most compressed representation'], ['B.2', LDB, 29018, 'num_bytes_in_obu']] },
      { q: '짧은 메타데이터 OBU의 끝 비트 0x80 뒤에 0x00을 하나 더 붙여 채우면 적합한가?',
        a: '아니다. metadataPayloadSize = obuPayloadSize − 2 − Leb128Bytes라 덧붙인 바이트만큼 metadata_unit이 길어지고, 끝의 trailing_bits는 정확히 8 bit — 마지막 0x00 — 가 되어 `trailing_one_bit`가 0이 된다. 채움은 끝 비트 앞에 들어가야 한다 — 6.16.2 Note는 ICC·T.35·user data unregistered에 대해 그렇게 적고, timecode 같은 그 밖 유형이면 앞에 넣은 바이트가 `metadata_unit_remaining_bit`가 된다(6.16.1 Note는 그것을 8 bit 미만으로 두라고 권한다).',
        refs: [['5.17.2', MSX, 2986, 'metadataPayloadSize'], ['6.16.2', MSS, 12658, 'exactly 8 bits'], ['6.2.3', TRS, 11172, 'trailing_one_bit']] },
      { q: '헤더만 있는 TD(sz = 1)와 페이로드 1바이트 0x80인 TD는 둘 다 적합한가?',
        a: '둘 다 된다. obuPayloadSize가 0이면 5.2.1이 trailing_bits를 읽지 않는다(헤더만 있는 OBU). 1이면 TD 구문이 아무것도 읽지 않으므로 trailing_bits( 8 )이 0x80을 읽는다.',
        refs: [['5.2.1', GOBU, 1380, 'obuPayloadSize > 0'], ['6.2.1', GOS, 11079, 'only the header'], ['5.5', TDX, 2124, 'empty payload']] },
      { q: 'OPS OBU를 `obu_xlayer_id` 31, `obu_mlayer_id` 1로 보내면?',
        a: '두 조건을 어긴다: `obu_xlayer_id`가 31이면 `obu_mlayer_id`·`obu_tlayer_id`가 0이어야 하고, OPS는 유형만으로도 두 값이 0이어야 한다(6.2.2).',
        refs: [['6.2.2', OHS, 11147, 'GLOBAL_XLAYER_ID'], ['6.2.2', OHS, 11161, 'OBU_OPERATING_POINT_SET']] },
      { q: 'extended layer unit 하나에 embedded 층 0의 비출력 frame unit 둘과 출력 frame unit 하나, embedded 층 1의 비출력 frame unit 하나가 있다. 적합한가?',
        a: '아니다. 어느 embedded 층에 비출력 frame unit이 있으면 그 층에 출력 frame unit도 하나 있어야 한다(7.3.6) — 층 1에 출력 frame unit이 없다.',
        refs: [['7.3.6', CEL, 15650, 'non-output frame unit'], ['7.3.6', CEL, 15643, 'Zero or one coded output frame unit']] },
      { q: '한 CVS 안에서 `seq_header_id` 0인 시퀀스 헤더를 내용을 바꿔 다시 보내고, 뒤 프레임이 그것을 불러온다. 어떻게 해야 하나?',
        a: '그럴 수 없다 — CVS 동안 활성 시퀀스 헤더는 하나이고 다시 보낸 사본은 bit까지 같아야 한다. 값을 바꾸려면 새 CVS, 즉 TU 첫 프레임인 CLK가 새 시퀀스 헤더를 가리키게 한다.',
        refs: [['7.3.6', CEL, 15680, 'bit-identical'], ['7.3.6', CEL, 15682, 'until a CLK is encountered'], ['5.18.2', FH, 3272, 'startCVS']] },
      { q: '`max_mlayer_id` = 2이고 `mlayer_dependency_map`으로 층 1은 {1, 0}, 층 2는 {2, 1}만 1로 보냈다. MLayerPresenceMap[ 2 ][ 0 ]은?',
        a: '1이다. 층 2는 층 1에 의존하고(MLayerDependencyMap[ 2 ][ 1 ] = 1), 그 반복에서 MLayerPresenceMap[ 2 ][ 0 ] |= MLayerPresenceMap[ 1 ][ 0 ] = 1을 물려받는다. MLayerDependencyMap[ 2 ][ 0 ] 자체는 0이다.',
        refs: [['5.4.1', SEQ, 1583, 'MLayerDependencyMap'], ['5.4.1', SEQ, 1620, 'MLayerPresenceMap']] },
      { q: '지역 동작점이 embedded 층 1만 고르면(`ops_mlayer_map` = 0b10) F.3.2 뒤 시퀀스 헤더(m0·t0)는 남는가? 그 결과의 서로 다른 `obu_mlayer_id`는 몇 개인가?',
        a: '남는다 — retentionMap이 0인 칸이어도 m·t가 0인 시퀀스 헤더·LCR·atlas·OPS는 지우지 않는다. 그래서 남은 OBU의 `obu_mlayer_id`는 0과 1, 두 개다(6.4.1 Note도 층 종속이 아닌 OBU를 센다고 적는다).',
        refs: [['F.3.2', FSX, 30248, 'OBU_SEQUENCE_HEADER'], ['6.4.1', SEQS, 11293, 'count as two layers']] },
      { q: '`seq_level_idx` = 3인 시퀀스 헤더는 `seq_tier`를 보내는가?',
        a: '보내지 않는다. `seq_level_idx` > 3이고 `single_picture_header_flag`가 0일 때만 읽고, 아니면 `seq_tier` = 0(Main tier)이다. 3은 level 3.1이다.',
        refs: [['5.4.1', SEQ, 1500, 'seq_level_idx > 3'], ['A.4', LV, TB.LEVEL_IDX[3][2], '3.1']] },
      { q: 'multistream 비트스트림에 MSDO가 있다. 임의 접근점이 아닌 TU에도 MSDO를 넣어도 되는가?',
        a: '된다(TU마다 0·1개). 다만 임의 접근점 TU에는 꼭 있어야 하고(7.3.1), 임의 접근점이 아닌 자리의 MSDO는 바로 앞 MSDO와 같아야 한다(7.3.8.2).',
        refs: [['7.3.1', ORD, 15501, 'random access point'], ['7.3.7', TUX, 15691, 'Zero or one'], ['7.3.8.2', AVMS, 15723, 'identical to the previous OBU_MSDO']] }
    ]
  };
})();
