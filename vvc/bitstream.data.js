/* VVC 비트스트림 구조 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름이나 문구를 넣는다.
   부록 A·B·C·D와 8.1.1·8.1.2는 md에서 헤딩이 아니라 번호 목록 줄이라, 그 줄을 절의 머리로 본다.
   묶음 앵커(g-…)와 툴 앵커(t-…), 그림 앵커(fig-…), 표 앵커(vt-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다.
   표 값은 bitstream.tables.js(규격 표에서 스크립트로 옮긴 값)에서 만든다. */
(function () {
  'use strict';
  var TB = window.VVC_BS_TABLES;
  var DEF = 'Definitions', FMT = 'Bitstream formats', FN = 'Specification of syntax functions and descriptors';
  var NSX = 'General NAL unit syntax', NHX = 'NAL unit header syntax', NUS = 'General NAL unit semantics', NUH = 'NAL unit header semantics';
  var ENC = 'Encapsulation of an SODB within an RBSP (informative)', AUC = 'Order of AUs and their association to CVSs', AUO = 'Order of PUs and their association to AUs';
  var PUO = 'Order of NAL units and coded pictures and their association to PUs', VCO = 'Order of VCL NAL units and their association to coded pictures';
  var DCIX = 'Decoding capability information RBSP syntax', OPIX = 'Operating point information RBSP syntax', VPSX = 'Video parameter set RBSP syntax', SPSX = 'Sequence parameter set RBSP syntax';
  var PPSX = 'Picture parameter set RBSP syntax', APSX = 'Adaptation parameter set RBSP syntax', PHRX = 'Picture header RBSP syntax', PHX = 'Picture header structure syntax';
  var SEIRX = 'Supplemental enhancement information RBSP syntax', AUDX = 'AU delimiter RBSP syntax', FDX = 'Filler data RBSP syntax', TRL = 'RBSP slice trailing bits syntax', RTB = 'RBSP trailing bits syntax';
  var VUIX = 'VUI payload syntax', PTLX = 'General profile, tier, and level syntax', SEIX = 'Supplemental enhancement information message syntax', SH = 'Slice header syntax';
  var DCIS = 'Decoding capability information RBSP semantics', OPIS = 'Operating point information RBSP semantics', VPSS = 'Video parameter set RBSP semantics', SPSS = 'Sequence parameter set RBSP semantics';
  var PPSS = 'Picture parameter set RBSP semantics', APSS = 'Adaptation parameter set semantics', PHS = 'Picture header structure semantics', SEIRS = 'Supplemental enhancement information RBSP semantics';
  var AUDS = 'AU delimiter RBSP semantics', EOSS = 'End of sequence RBSP semantics', EOBS = 'End of bitstream RBSP semantics', FDS = 'Filler data RBSP semantics', TRLS = 'RBSP slice trailing bits semantics';
  var RTBS = 'RBSP trailing bits semantics', VUIS = 'VUI payload semantics', PTLS = 'General profile, tier, and level semantics', SEIMS = 'Supplemental enhancement information message semantics', SHS = 'Slice header semantics';
  var DPBS = 'DPB parameters semantics', GDP = 'General', DPC = 'Decoding process for a coded picture', NUD = 'NAL unit decoding process', RPLC = 'Decoding process for reference picture lists construction';
  var A1 = 'Overview of profiles, tiers and levels', A41 = 'General tier and level limits', B21 = 'Byte stream NAL unit syntax', B22 = 'Byte stream NAL unit semantics', B3 = 'Byte stream NAL unit decoding process';
  var B4 = 'Decoder byte-alignment recovery (informative)', C1 = 'General', C6 = 'General sub-bitstream extraction process', C7 = 'Subpicture sub-bitstream extraction process';
  var D1 = 'General', D21 = 'General SEI payload syntax', D22 = 'General SEI payload semantics', D11 = 'Use of ITU-T H.274 | ISO/IEC 23002-7 VUI parameters', D121 = 'General';
  var PROF_SEC = [['A.3.1', 'Main 10 and Main 10 Still Picture profiles', 40629, 40673], ['A.3.2', 'Main 10 4:4:4 and Main 10 4:4:4 Still Picture profiles', 40673, 40715],
    ['A.3.3', 'Multilayer Main 10 profile', 40715, 40737], ['A.3.4', 'Multilayer Main 10 4:4:4 profile', 40737, 40757], ['A.3.5', 'Operation range extensions profiles', 40757, 40941]];

  function nutCell(r) { return r[0] === r[1] ? String(r[0]) : r[0] + '..' + r[1]; }
  function profRef(line) {
    for (var i = 0; i < PROF_SEC.length; i++) { if (line > PROF_SEC[i][2] && line < PROF_SEC[i][3]) { return [PROF_SEC[i][0], PROF_SEC[i][1], line, 'general_profile_idc']; } }
    return null;
  }
  function seiSpec(s) { return s === 'Annex D' ? '이 규격 부록 D' : s; }

  window.CARD = {
    stage: 'bitstream',
    codecLabel: 'VVC',
    docLabel: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)',
    docOrg: 'JVET',
    docs: {
      ecm: { label: 'ECM', role: 'ECM 절', title: 'JVET-AP2025-v1 (Algorithm description of Enhanced Compression Model 20, 2026-06-19)', org: 'JVET' }
    },

    overview: {
      lead: '비트스트림은 NAL unit의 열이다. NAL unit은 헤더 2바이트와, 필요한 자리에 에뮬레이션 방지 바이트(0x03)를 끼운 RBSP로 되어 있고, 바이트열 꼴이면 부록 B의 start code로 경계를 가른다. NAL unit은 PU(그림 하나) → AU(같은 출력 시각의 층들) → CVS(CVSS AU에서 시작)로 묶이고, 그림은 PH → PPS → SPS → VPS의 id 사슬로 파라미터를 찾는다. VPS는 층과 OLS를 정하고, 복호는 목표 OLS와 Htid로 고른 동작점에서 한다(부분 비트스트림 추출 C.6). 위 차례 그림이 복호기의 흐름이고, 그 밑에 툴을 아홉 묶음으로, 맨 아래에 구문 구조의 갈래를 정리했다. 툴 칸마다 앵커(`#t-nalhdr`처럼)가 있다. VCL 유형별 그림 성질·POC·RPL은 참조 그림 카드, 타일·슬라이스·서브픽처 분할은 분할 카드, 슬라이스 데이터의 엔트로피 복호는 엔트로피 카드에 있다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — 바이트열에서 SEI 메시지까지',
        lead: '바이트열 NAL unit 안에 NAL unit이, 그 안에 헤더와 RBSP가 있다. RBSP는 `nal_unit_type`이 정하는 구조이고, 슬라이스 RBSP는 슬라이스 헤더(PH를 품을 수 있음)와 슬라이스 데이터, SEI RBSP는 SEI 메시지들이다.',
        nodes: [
          { cond: '`byte_stream_nal_unit( )` (부록 B)', what: '[`leading_zero_8bits`] · [`zero_byte`] · `start_code_prefix_one_3bytes` · `nal_unit( )` · [`trailing_zero_8bits`]', to: 't-bsnal', toLabel: '바이트열 보기', kids: [
            { cond: '`nal_unit( NumBytesInNalUnit )`', what: '`nal_unit_header( )` · `rbsp_byte`[ ] · (00 00 다음) `emulation_prevention_three_byte`', to: 't-naluse', toLabel: '구문 보기', kids: [
              { cond: '`nal_unit_header( )`', what: '`forbidden_zero_bit` · `nuh_reserved_zero_bit` · `nuh_layer_id` · `nal_unit_type` · `nuh_temporal_id_plus1`', to: 't-nalhdr', toLabel: '헤더 보기' },
              { cond: 'VCL (`nal_unit_type` 0..11)', what: '`slice_layer_rbsp( )` = `slice_header( )` · `slice_data( )` · `rbsp_slice_trailing_bits( )`', to: 't-shhead', toLabel: '슬라이스 헤더 보기', kids: [
                { cond: '`sh_picture_header_in_slice_header_flag` = 1', what: '`picture_header_structure( )`가 슬라이스 헤더 안에', to: 't-phwhere', toLabel: 'PH 자리 보기' }
              ] },
              { cond: '파라미터 집합', what: 'OPI · DCI · VPS(층·OLS·PTL·DPB·HRD) · SPS(PTL·DPB·HRD·`vui_payload( )`) · PPS · APS(ALF·LMCS·SCALING)', to: 't-pschain', toLabel: '사슬 보기' },
              { cond: 'PH (`picture_header_rbsp( )`)', what: '`picture_header_structure( )` · `rbsp_trailing_bits( )`', to: 't-phhead', toLabel: 'PH 보기' },
              { cond: 'SEI (`sei_rbsp( )`)', what: '`sei_message( )` 하나 이상 → `payload_type_byte` · `payload_size_byte` · `sei_payload( )`', to: 't-seimsg', toLabel: 'SEI 보기' },
              { cond: 'AUD · EOS · EOB · FD', what: '`aud_irap_or_gdr_flag` · `aud_pic_type` · 빈 RBSP · `fd_ff_byte`', to: 't-aud', toLabel: '구분 NAL 보기' }
            ] }
          ] }
        ],
        refs: [['B.2.1', B21, 41768, 'byte_stream_nal_unit'], ['7.3.1.1', NSX, 2378, 'nal_unit( NumBytesInNalUnit )'], ['7.3.1.2', NHX, 2395, 'nal_unit_header'],
          ['7.4.2.2', NUH, 10356, 'NAL unit type codes'], ['7.3.2.14', 'Slice layer RBSP syntax', 5168, 'slice_header'], ['7.3.7', SH, 5760, 'picture_header_structure'],
          ['7.3.2.7', PHRX, 4402, 'picture_header_structure'], ['7.3.2.9', SEIRX, 5106, 'sei_message'], ['7.3.6', SEIX, 5736, 'sei_payload( payloadType, payloadSize )'], ['7.3.2.4', SPSX, 3785, 'vui_payload']]
      },
      groups: [
        { id: 'g-nal', name: 'NAL unit 헤더와 유형', ko: '7.3.1.2 · 7.4.2.2', tools: [
          { id: 't-nalhdr', name: '헤더 2바이트', ko: '`nal_unit_header( )`의 다섯 필드',
            text: '`nal_unit_header( )`는 16 bit다: `forbidden_zero_bit` f(1), `nuh_reserved_zero_bit` u(1), `nuh_layer_id` u(6), `nal_unit_type` u(5), `nuh_temporal_id_plus1` u(3). `forbidden_zero_bit`은 0이어야 하고, TemporalId = `nuh_temporal_id_plus1` − 1(식 27)이며 `nuh_temporal_id_plus1`은 0이면 안 된다. `nal_unit_type`이 NAL unit에 든 RBSP 구조의 종류를 정한다(Table 5).',
            links: [{ href: '#fig-nal', label: '풀이기 →' }],
            refs: [['7.3.1.2', NHX, 2391, ''], ['7.3.1.2', NHX, 2396, 'forbidden_zero_bit'], ['7.3.1.2', NHX, 2400, 'nuh_temporal_id_plus1'], ['7.4.2.2', NUH, 10323, 'forbidden_zero_bit'],
              ['7.4.2.2', NUH, 10606, 'shall not be equal to 0'], ['7.4.2.2', NUH, 10610, '(27)'], ['7.4.2.2', NUH, 10337, 'type of RBSP data structure']] },
          { id: 't-nuttable', name: '유형 32개 — VCL 0..11, non-VCL 12..31', ko: 'Table 5',
            text: '`nal_unit_type` 0..11은 VCL(TRAIL·STSA·RADL·RASL, 예약 4..6, IDR_W_RADL·IDR_N_LP·CRA·GDR, 예약 IRAP 11), 12..31은 non-VCL이다: OPI 12, DCI 13, VPS 14, SPS 15, PPS 16, 접두·접미 APS 17·18, PH 19, AUD 20, EOS 21, EOB 22, 접두·접미 SEI 23·24, FD 25, 예약 26·27, 미지정 28..31. VCL NAL unit은 coded slice NAL unit과 VCL로 분류된 예약 유형을 함께 부르는 말이다. VCL 유형마다의 그림 성질(IRAP·leading·STSA)은 참조 그림 카드가 다룬다.',
            links: [{ href: '#vt-nut', label: '유형 표 →' }, { href: 'refs.html#t-irap', label: '참조 그림 카드 — IRAP →' }],
            refs: [['7.4.2.2', NUH, 10356, 'NAL unit type codes'], ['3', DEF, 1059, 'video coding layer (VCL) NAL unit'], ['3', DEF, 761, 'coded slice NAL unit']] },
          { id: 't-reserved', name: '예약 값과 확장 자리', ko: '무시하는 NAL unit · `*_extension_flag` · extra bit',
            text: '앞으로의 확장 자리로, 복호기는 `nuh_reserved_zero_bit`가 1인 NAL unit과 `nuh_layer_id`가 55보다 큰 NAL unit을 지우고 버린다(비트스트림에서는 0, 0..55). 예약 `nal_unit_type`인 NAL unit은 부록 C의 DU 데이터 양을 셀 때 말고는 내용을 무시하고, 미지정 28..31은 응용이 쓰는 값으로 복호 과정에 영향을 주면 안 된다. 구문 안에도 자리가 있다: DCI·OPI·VPS·PPS의 `*_extension_flag`는 이 판에서 0이어야 하지만 복호기는 1도 받고 뒤의 `*_extension_data_flag`를 무시하며(APS 문장의 어긋남은 그림 주석에 적었다), SPS의 `sps_num_extra_ph_bytes`·`sps_num_extra_sh_bytes`가 정하는 `ph_extra_bit`·`sh_extra_bit`는 값을 무시한다.',
            refs: [['7.4.2.2', NUH, 10325, 'nuh_reserved_zero_bit'], ['7.4.2.2', NUH, 10327, 'greater than 55'], ['7.4.2.2', NUH, 10339, 'UNSPEC_28..UNSPEC_31'], ['7.4.2.2', NUH, 10343, 'reserved values of nal_unit_type'],
              ['7.4.2.2', NUH, 10345, 'future definition of compatible extensions'], ['7.4.3.1', DCIS, 10790, 'dci_extension_flag'], ['7.4.3.3', VPSS, 11098, 'vps_extension_flag'], ['7.4.3.4', SPSS, 11308, 'sps_num_extra_ph_bytes'],
              ['7.4.3.4', SPSS, 11319, 'sps_num_extra_sh_bytes'], ['7.4.3.8', PHS, 12011, 'ph_extra_bit'], ['7.4.8', SHS, 13315, 'sh_extra_bit'], ['7.4.3.2', OPIS, 10808, 'opi_extension_flag'], ['7.4.3.5', PPSS, 11911, 'pps_extension_flag']] },
          { id: 't-layerid', name: '`nuh_layer_id`의 규칙', ko: '층 · non-VCL이 적용되는 층',
            text: '`nuh_layer_id`는 VCL NAL unit이 속한 층, non-VCL NAL unit이 적용되는 층의 id다. 한 부호화 그림의 VCL NAL unit은 값이 같다. PH·FD는 딸린 VCL NAL unit과 같은 값이고, EOS는 CVS에 있는 층 가운데 하나다. DCI·OPI·VPS·AUD·EOB는 제약이 없다(NOTE 1). SPS·PPS·APS는 그것을 참조하는 VCL NAL unit의 값 이하이고, 그 VCL의 층을 담은 모든 OLS가 그 층도 담아야 한다.',
            refs: [['7.4.2.2', NUH, 10327, 'nuh_layer_id'], ['7.4.2.2', NUH, 10329, 'same for all VCL NAL units'], ['7.4.2.2', NUH, 10331, 'PH_NUT'], ['7.4.2.2', NUH, 10333, 'EOS_NUT'],
              ['7.4.2.2', NUH, 10335, 'is not constrained'], ['7.4.3.4', SPSS, 11118, 'spsLayerId'], ['7.4.3.5', PPSS, 11681, 'ppsLayerId'], ['7.4.3.6', APSS, 11957, 'apsLayerId']] },
          { id: 't-tid', name: 'TemporalId의 규칙', ko: '식 27 · non-VCL의 값',
            text: 'IDR_W_RADL..RSV_IRAP_11 범위(GDR_NUT 포함)는 TemporalId 0이고, 독립 층의 STSA는 0보다 크다. 한 AU의 VCL NAL unit은 TemporalId가 같고 그것이 그 AU·PU·그림의 TemporalId다. non-VCL은: DCI·OPI·VPS·SPS는 0이고 그것이 든 AU도 0, PH는 PU와 같고, EOS·EOB는 0, AUD·FD·SEI는 AU와 같고, PPS·APS는 PU 이상이다. PPS·APS가 PU보다 클 수 있는 것은 대역 밖으로 받은 PPS·APS를 비트스트림 앞에 모아 둘 수 있게 하려는 것이다(NOTE 7).',
            links: [{ href: '#vt-nonvcl', label: 'non-VCL 표 →' }],
            refs: [['7.4.2.2', NUH, 10612, 'RSV_IRAP_11'], ['7.4.2.2', NUH, 10614, 'STSA_NUT'], ['7.4.2.2', NUH, 10616, 'same for all VCL NAL units of an AU'], ['7.4.2.2', NUH, 10620, 'SPS_NUT'],
              ['7.4.2.2', NUH, 10622, 'PH_NUT'], ['7.4.2.2', NUH, 10624, 'EOB_NUT'], ['7.4.2.2', NUH, 10626, 'AUD_NUT'], ['7.4.2.2', NUH, 10628, 'PPS_NUT'], ['7.4.2.2', NUH, 10630, 'transported out-of-band']] }
        ] },
        { id: 'g-rbsp', name: 'RBSP와 에뮬레이션 방지', ko: '7.3.1.1 · 7.4.2.1 · 7.4.2.3', tools: [
          { id: 't-naluse', name: '`nal_unit( )`의 구문', ko: 'NumBytesInNalUnit · `rbsp_byte`',
            text: '`nal_unit( NumBytesInNalUnit )`는 헤더 뒤의 바이트를 i = 2부터 읽는다. i + 2 < NumBytesInNalUnit이고 다음 세 바이트가 0x000003이면 `rbsp_byte` 둘을 읽고 i += 2 하고 셋째 0x03을 `emulation_prevention_three_byte`로 읽어 버린다. 그 밖은 `rbsp_byte` 하나다. NumBytesInNalUnit은 NAL unit의 경계 표시가 있어야 알 수 있는 값이고, 부록 B의 바이트열이 그 한 방법이다(다른 방법은 이 규격 밖).',
            links: [{ href: '#fig-nal', label: '풀이기 →' }],
            refs: [['7.3.1.1', NSX, 2378, 'NumBytesInNalUnit'], ['7.3.1.1', NSX, 2382, '0x000003'], ['7.3.1.1', NSX, 2386, 'emulation_prevention_three_byte'], ['7.4.2.1', NUS, 10271, 'NumBytesInNalUnit'], ['7.4.2.1', NUS, 10299, 'discarded']] },
          { id: 't-rbsp', name: 'RBSP와 SODB', ko: '`rbsp_trailing_bits( )` · `rbsp_cabac_zero_word`',
            text: 'RBSP는 SODB(구문 요소의 bit 열)를 바이트로 담고 끝에 `rbsp_trailing_bits( )` — `rbsp_stop_one_bit`(1)와 바이트 경계까지의 `rbsp_alignment_zero_bit`(0) — 를 붙인다. SODB가 비면 RBSP도 빈다(EOS·EOB). 일부 RBSP는 그 뒤에 0x0000인 `rbsp_cabac_zero_word`가 올 수 있고, 구문으로는 슬라이스의 `rbsp_slice_trailing_bits( )`가 싣는다. RBSP 끝을 알면 마지막 1인 bit(`rbsp_stop_one_bit`)와 그 뒤의 0을 버려 SODB를 얻는다(NOTE 2) — `more_rbsp_data( )`도 그 bit의 자리로 정한다.',
            links: [{ href: '#fig-nal', label: '풀이기 →' }, { href: 'entropy.html#t-trailing', label: '엔트로피 카드 — 슬라이스 끝맺음 →' }],
            refs: [['7.4.2.1', NUS, 10277, 'SODB'], ['7.4.2.1', NUS, 10279, 'empty'], ['7.4.2.1', NUS, 10289, 'rbsp_stop_one_bit'], ['7.4.2.1', NUS, 10291, 'rbsp_alignment_zero_bit'],
              ['7.4.2.1', NUS, 10293, 'rbsp_cabac_zero_word'], ['7.4.2.1', NUS, 10297, 'extract the SODB'], ['7.3.2.16', RTB, 5188, 'rbsp_stop_one_bit'], ['7.3.2.15', TRL, 5180, 'rbsp_cabac_zero_word'], ['7.2', FN, 2328, 'rbsp_stop_one_bit']] },
          { id: 't-epbrule', name: 'NAL unit 안에서 나오면 안 되는 바이트', ko: '7.4.2.1',
            text: 'NAL unit 안 어느 바이트 경계에서도 0x000000·0x000001·0x000002가 나오면 안 되고, 0x000003으로 시작하는 네 바이트는 0x00000300..0x00000303만 된다. NAL unit의 마지막 바이트는 0x00이 아니다. 그래서 start code(0x000001)도, 바이트열에서 NAL unit 끝을 정하는 0x000000도 NAL unit 안에는 생기지 않는다. 에뮬레이션 방지 바이트는 이를 위해 NAL unit 안에 끼우는 0x03이다.',
            links: [{ href: '#fig-nal', label: '풀이기 →' }],
            refs: [['7.4.2.1', NUS, 10301, 'last byte'], ['7.4.2.1', NUS, 10303, 'three-byte sequences'], ['7.4.2.1', NUS, 10305, '0x000000'], ['7.4.2.1', NUS, 10311, 'four-byte sequence'],
              ['7.4.2.1', NUS, 10313, '0x00000300'], ['3', DEF, 793, 'emulation prevention byte'], ['B.3', B3, 41845, 'NumBytesInNalUnit']] },
          { id: 't-epbins', name: '0x03 끼우기 (부호화기, 참고)', ko: '7.4.2.3',
            text: '7.4.2.3(참고 절)은 부호화기가 RBSP에서 바이트 경계의 \'00000000 00000000 000000xx\'(xx = 00·01·10·11)를 찾아 셋째 바이트 앞에 0x03을 끼우고, RBSP 마지막 바이트가 0x00이면(`rbsp_cabac_zero_word`로 끝날 때만 생김) 끝에 0x03을 덧붙이는 방법을 적는다. 0x000000을 0x00000300으로 바꾼 뒤 그 마지막 0x00은 다음 패턴 찾기에 센다. 이렇게 하면 바이트 경계의 start code도, 경계와 상관없이 0 여덟 bit 다음 start code도 NAL unit 안에 생기지 않는다.',
            links: [{ href: '#fig-epb', label: '넣기 그림 →' }],
            refs: [['7.4.2.3', ENC, 10646, 'binary patterns'], ['7.4.2.3', ENC, 10648, '000000xx'], ['7.4.2.3', ENC, 10652, '000000xx'], ['7.4.2.3', ENC, 10654, 'final byte equal to 0x03'],
              ['7.4.2.3', ENC, 10662, 'start code prefix'], ['7.4.2.3', ENC, 10664, '8 zero-valued bits']] }
        ] },
        { id: 'g-bs', name: '바이트열 형식', ko: '6.1 · 부록 B', tools: [
          { id: 't-bsnal', name: '바이트열 NAL unit', ko: '`byte_stream_nal_unit( )` · `zero_byte`',
            text: '비트스트림은 NAL unit 열(복호 순서로 늘어놓은 NAL unit) 또는 바이트열이다. 바이트열 NAL unit은 (첫 것이면 `leading_zero_8bits` 0x00 여러 개) + (`zero_byte` 0x00) + `start_code_prefix_one_3bytes` 0x000001 + `nal_unit( )` + (`trailing_zero_8bits` 0x00 여러 개)이고 NAL unit의 복호 순서대로 놓인다. `zero_byte`는 DCI·OPI·VPS·SPS·PPS·접두/접미 APS NAL unit과 AU의 첫 NAL unit 앞에 꼭 있다. `leading_zero_8bits`는 첫 바이트열 NAL unit에만 올 수 있다 — 그 밖 자리의 0x00은 앞 NAL unit의 `trailing_zero_8bits`로 읽히기 때문이다(NOTE).',
            links: [{ href: '#fig-epb', label: '바이트열 만들기 →' }],
            refs: [['6.1', FMT, 1554, 'NAL unit stream format'], ['6.1', FMT, 1556, 'start code prefix'], ['B.2.1', B21, 41776, 'leading_zero_8bits'], ['B.2.1', B21, 41784, 'zero_byte'],
              ['B.2.1', B21, 41788, 'start_code_prefix_one_3bytes'], ['B.2.1', B21, 41801, 'trailing_zero_8bits'], ['B.2.2', B22, 41813, 'decoding order'], ['B.2.2', B22, 41817, 'NOTE'],
              ['B.2.2', B22, 41823, 'DCI_NUT'], ['B.2.2', B22, 41825, 'first NAL unit of an AU']] },
          { id: 't-bsdec', name: '바이트열 가르기', ko: '부록 B.3 · B.4',
            text: '복호기는 처음의 `leading_zero_8bits`를 버리고 다음을 되풀이한다: (1) 다음 네 바이트가 0x00000001이면 `zero_byte`를 버리고, (2) start code 세 바이트를 버리고, (3) 다음 바이트 경계의 0x000000 또는 0x000001 앞(또는 바이트열 끝)까지를 NumBytesInNalUnit으로 정해, (4) 그만큼을 NAL unit으로 떼어 복호하고, (5) 끝이 아니고 다음이 start code가 아니면 0x00000001이 나올 때까지 `trailing_zero_8bits`를 버린다. 바이트 경계를 잃은 복호기는 0 서른한 개 다음 1이라는 bit 패턴으로 다시 맞출 수 있다(B.4, 참고).',
            links: [{ href: '#fig-nal', label: '풀이기 →' }],
            refs: [['B.3', B3, 41837, 'leading_zero_8bits'], ['B.3', B3, 41841, 'zero_byte'], ['B.3', B3, 41843, 'start_code_prefix_one_3bytes'], ['B.3', B3, 41845, 'NumBytesInNalUnit'],
              ['B.3', B3, 41847, '0x000000'], ['B.3', B3, 41853, 'NAL unit decoding process'], ['B.3', B3, 41855, 'trailing_zero_8bits'], ['B.4', B4, 41863, '31 consecutive bits']] }
        ] },
        { id: 'g-order', name: 'AU · PU · CVS — 경계와 순서', ko: '3절 · 7.4.2.4 · 8.1.1', tools: [
          { id: 't-hier', name: '비트스트림 → CVS → AU → PU', ko: '시간 축의 묶음',
            text: '비트스트림은 CVS 하나 이상이고, CVS는 CVSS AU에서 다음 CVSS AU 앞까지의 AU, AU는 같은 출력 시각에 묶이는 서로 다른 층의 PU, PU는 부호화 그림 하나를 담고 복호 순서로 이어지는 NAL unit 묶음이다. 층 하나만 보면 CLVS(CLVSS PU로 시작하는 같은 `nuh_layer_id`의 PU 열)다. 한 AU의 PU는 `nuh_layer_id` 오름차순이다.',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }],
            refs: [['3', DEF, 719, 'bitstream'], ['3', DEF, 763, 'coded video sequence (CVS)'], ['3', DEF, 685, 'access unit (AU)'], ['3', DEF, 923, 'picture unit (PU)'],
              ['3', DEF, 747, 'coded layer video sequence (CLVS)'], ['7.4.2.4.2', AUC, 10678, 'one or more CVSs'], ['7.4.2.4.3', AUO, 10688, 'increasing order of nuh_layer_id']] },
          { id: 't-pu', name: 'PU의 구성 — 그림의 첫 VCL과 딸린 non-VCL', ko: '7.4.2.4.4 · associated VCL NAL unit',
            text: 'PU는 PH NAL unit 0개 또는 1개, VCL NAL unit 하나 이상으로 된 부호화 그림 하나, 그 밖 non-VCL 0개 이상이다. 그림의 VCL NAL unit이 둘 이상이면 PH NAL unit이 있어야 한다. `sh_picture_header_in_slice_header_flag`가 1인 VCL NAL unit, 또는 PH NAL unit 뒤의 첫 VCL NAL unit이 그림의 첫 VCL NAL unit이다. non-VCL NAL unit의 associated VCL NAL unit은 유형이 EOS·EOB·접미 APS·접미 SEI·FD·RSV_NVCL_27·UNSPEC_30·UNSPEC_31이면 앞의 VCL, 그 밖이면 뒤의 VCL이다.',
            check: '3절의 PU 정의는 묶는 기준을 "specified classification rule"이라고만 적는다. 그림 3은 non-VCL을 associated VCL NAL unit의 그림에 넣어 PU를 나눴다(7.4.2.4.4의 순서 제약과 맞물리는 읽기).',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }],
            refs: [['7.4.2.4.4', PUO, 10738, 'zero or one PH NAL unit'], ['7.4.2.4.4', PUO, 10740, 'more than one VCL NAL unit'], ['7.4.2.4.4', PUO, 10742, 'sh_picture_header_in_slice_header_flag'],
              ['3', DEF, 923, 'classification rule'], ['3', DEF, 705, 'associated VCL NAL unit'], ['3', DEF, 703, 'associated non-VCL NAL unit']] },
          { id: 't-aufirst', name: 'AU의 첫 VCL과 AU의 시작', ko: '7.4.2.4.3',
            text: '그림의 첫 VCL NAL unit이 다음 가운데 하나에 해당하면 AU의 첫 VCL NAL unit이다: `nuh_layer_id`가 앞 그림 이하, `ph_pic_order_cnt_lsb`가 앞 그림과 다름, PicOrderCntVal이 앞 그림과 다름. 그 VCL(firstVclNalUnitInAu)과 그 앞 마지막 VCL 사이에서 AUD·OPI·DCI·VPS·SPS·PPS·접두 APS·PH·접두 SEI·RSV_NVCL_26·UNSPEC28..29 가운데 처음 나오는 것이 새 AU의 시작이다(그 사이의 첫 NAL unit이 늘 이 가운데 하나다 — NOTE).',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }],
            refs: [['7.4.2.4.3', AUO, 10700, 'first VCL NAL unit of an AU'], ['7.4.2.4.3', AUO, 10702, 'less than or equal to'], ['7.4.2.4.3', AUO, 10704, 'ph_pic_order_cnt_lsb'], ['7.4.2.4.3', AUO, 10706, 'PicOrderCntVal'],
              ['7.4.2.4.3', AUO, 10708, 'firstVclNalUnitInAu'], ['7.4.2.4.3', AUO, 10728, 'RSV_NVCL_26'], ['7.4.2.4.3', AUO, 10730, 'UNSPEC28..UNSPEC29'], ['7.4.2.4.3', AUO, 10732, 'NOTE']] },
          { id: 't-order', name: 'PU·AU 안의 순서', ko: '7.4.2.4.3 · 7.4.2.4.4',
            text: 'PU 안에서: PH NAL unit은 첫 VCL 앞, DCI·VPS·SPS·PPS는 PH(있으면)와 첫 VCL 앞이고, DCI·VPS·SPS·PPS·접두 SEI·RSV_NVCL_26·UNSPEC_28..29는 마지막 VCL 뒤에 오지 않고, 접미 SEI·FD·RSV_NVCL_27·UNSPEC_30..31은 첫 VCL 앞에 오지 않는다. 접두 APS는 첫 VCL 앞, 접미 APS는 마지막 VCL 뒤다. EOS는 다른 EOS·EOB를 빼면 PU의 마지막이다. AU에 AUD는 하나까지이고 있으면 AU의 첫 NAL unit, `vps_max_layers_minus1` > 0이면 IRAP·GDR AU마다 꼭 하나다. OPI는 하나까지이고 AUD 바로 뒤(없으면 AU의 처음), EOB는 하나까지이고 AU의 마지막이다. EOS 다음 같은 층의 PU는 IRAP 또는 GDR PU다.',
            links: [{ href: '#vt-nonvcl', label: 'non-VCL 표 →' }, { href: '#fig-units', label: '묶기 그림 →' }],
            refs: [['7.4.2.4.4', PUO, 10746, 'PH NAL unit'], ['7.4.2.4.4', PUO, 10748, 'last VCL NAL unit'], ['7.4.2.4.4', PUO, 10750, 'shall precede the PH NAL unit'], ['7.4.2.4.4', PUO, 10752, 'SUFFIX_SEI_NUT'],
              ['7.4.2.4.4', PUO, 10754, 'prefix APS'], ['7.4.2.4.4', PUO, 10756, 'suffix APS'], ['7.4.2.4.4', PUO, 10758, 'EOS NAL unit'], ['7.4.2.4.3', AUO, 10690, 'AUD NAL unit'],
              ['7.4.2.4.3', AUO, 10692, 'vps_max_layers_minus1'], ['7.4.2.4.3', AUO, 10694, 'OPI NAL unit'], ['7.4.2.4.3', AUO, 10698, 'EOB NAL unit'], ['7.4.2.4.3', AUO, 10734, 'IRAP or GDR PU']] },
          { id: 't-cvsstart', name: 'CVS의 시작 — CLVSS · CVSS', ko: 'NoOutputBeforeRecoveryFlag',
            text: 'CVS의 첫 AU는 CVSS AU이고, 그 PU는 모두 CLVSS PU — NoOutputBeforeRecoveryFlag가 1인 IRAP 또는 GDR PU — 다. 8.1.1은 층의 첫 그림, IDR, 같은 층 EOS 다음 첫 그림인 IRAP과, 층의 첫 그림·EOS 다음 첫 그림인 GDR에 1을 주고, 그 밖의 CRA·GDR은 외부 수단이 주는 HandleCraAsClvsStartFlag·HandleGdrAsClvsStartFlag를 따른다(없으면 0). CVSS AU에는 CVS에 있는 층마다 PU가 있고, CVS의 그림은 첫 AU에 있는 층이어야 한다. IRAP·GDR AU의 그림은 `nal_unit_type`이 모두 같다.',
            links: [{ href: '#fig-units', label: '묶기 그림 →' }, { href: 'refs.html#t-nobr', label: '참조 그림 카드 — 출력 생략 →' }],
            refs: [['7.4.2.4.2', AUC, 10682, 'CVSS AU'], ['7.4.2.4.2', AUC, 10684, 'each of the layers'], ['8.1.1', GDP, 15105, 'NoOutputBeforeRecoveryFlag'], ['8.1.1', GDP, 15109, 'HandleCraAsClvsStartFlag'],
              ['8.1.1', GDP, 15113, 'GDR picture'], ['8.1.1', GDP, 15117, 'HandleGdrAsClvsStartFlag'], ['8.1.1', GDP, 15123, 'CVSS AUs'], ['3', DEF, 765, 'CVSS'], ['3', DEF, 753, 'CLVSS'], ['7.4.2.2', NUH, 10560, 'IRAP or GDR AU']] },
          { id: 't-vclorder', name: '그림 안 슬라이스의 차례', ko: '7.4.2.4.5 · `sh_slice_address`',
            text: '한 부호화 그림의 두 coded slice NAL unit A·B는, A의 서브픽처 인덱스가 작거나, 같고 `sh_slice_address`가 작으면 A가 앞이다. `sh_slice_address`는 래스터 스캔 슬라이스 모드면 슬라이스 첫 타일의 래스터 스캔 타일 인덱스, 직사각 모드면 서브픽처 안 슬라이스 인덱스다. 슬라이스·타일·서브픽처로 나누는 법은 분할 카드가 다룬다.',
            links: [{ href: 'partition.html#vt-tiles', label: '분할 카드 — 타일·슬라이스·서브픽처 →' }],
            refs: [['7.4.2.4.5', VCO, 10764, 'subpicIdxA'], ['7.4.2.4.5', VCO, 10768, 'subpicIdxA'], ['7.4.2.4.5', VCO, 10770, 'sliceAddrA'], ['7.4.8', SHS, 13293, 'raster scan tile index'], ['7.4.8', SHS, 13301, 'SubpicLevelSliceIdx']] }
        ] },
        { id: 'g-ps', name: '파라미터 집합과 참조 사슬', ko: '7.4.3.1~7.4.3.6', tools: [
          { id: 't-pschain', name: 'PH → PPS → SPS → VPS', ko: 'id 사슬과 "앞의 가장 가까운 것"',
            text: 'PH(또는 PH를 품은 슬라이스 헤더)의 `ph_pic_parameter_set_id`(0..63)가 PPS를, PPS의 `pps_seq_parameter_set_id`(0..15)가 SPS를, SPS의 `sps_video_parameter_set_id`가 VPS를 가리킨다. 가리킴은 늘 그 PH·슬라이스 자리보다 복호 순서로 앞의, 그 id인 가장 가까운 RBSP다 — SPS·VPS도 PPS 자리가 아니라 PH·슬라이스 자리를 기준으로 찾는다. `sps_video_parameter_set_id`가 0이면 VPS를 참조하지 않고, CVS는 층 하나뿐이며 `vps_max_layers_minus1` = 0, TotalNumOlss = 1 등으로 추론한다.',
            links: [{ href: '#fig-chain', label: '사슬 그림 →' }],
            refs: [['7.4.3.8', PHS, 11995, 'ph_pic_parameter_set_id'], ['7.4.3.5', PPSS, 11685, 'pps_seq_parameter_set_id'], ['7.4.3.4', SPSS, 11122, 'sps_video_parameter_set_id'], ['7.4.3.5', PPSS, 11673, 'previous PPS RBSP'],
              ['7.4.3.4', SPSS, 11110, 'previous SPS RBSP'], ['7.4.3.3', VPSS, 10822, 'previous VPS RBSP'], ['7.4.3.4', SPSS, 11126, 'does not refer to a VPS'], ['7.4.3.4', SPSS, 11130, 'only one layer'], ['7.4.3.4', SPSS, 11136, 'TotalNumOlss']] },
          { id: 't-psavail', name: '언제 있어야 하나 — 가용성과 같은 내용', ko: 'TemporalId 조건 · 같은 id 같은 내용',
            text: 'VPS·SPS RBSP는 TemporalId 0인 AU에 들어 있거나 외부 수단으로 주어져, 참조되기 전에 복호 과정이 쓸 수 있어야 한다. PPS는 그 PPS NAL unit의 TemporalId 이하인 AU에, APS는 그것을 참조하는 슬라이스의 TemporalId 이하인 AU에 들어 있거나 외부 수단으로 주어진다. 같은 id면 VPS·SPS는 한 CVS 안에서, PPS는 한 PU 안에서, APS는 한 PU 안에서(같은 `nal_unit_type`·id·`aps_params_type`) 내용이 같아야 한다 — 그래서 PPS·APS는 PU가 바뀌면 같은 id로 내용을 바꿔 보낼 수 있다.',
            links: [{ href: '#fig-chain', label: '사슬 그림 →' }],
            refs: [['7.4.3.3', VPSS, 10816, 'TemporalId equal to 0'], ['7.4.3.4', SPSS, 11104, 'TemporalId equal to 0'], ['7.4.3.5', PPSS, 11667, 'TemporalId less than or equal'], ['7.4.3.6', APSS, 11917, 'TemporalId less than or equal'],
              ['7.4.3.3', VPSS, 10824, 'same content'], ['7.4.3.4', SPSS, 11112, 'same content'], ['7.4.3.5', PPSS, 11675, 'within a PU'], ['7.4.3.6', APSS, 11935, 'within a PU']] },
          { id: 't-idspace', name: 'id의 값 공간', ko: '층과 상관없이 하나 · APS는 종류마다',
            text: 'VPS·SPS·PPS NAL unit은 `nuh_layer_id`와 상관없이 각자 하나의 id 값 공간을 쓴다. APS는 `aps_params_type`마다 값 공간이 따로이고(접두·접미, 층과 상관없음), ALF·SCALING APS는 0..7, LMCS APS는 0..3이다. `vps_video_parameter_set_id`는 0보다 크다(SPS의 0은 VPS를 참조하지 않는다는 뜻). id 길이는 VPS·SPS id와 `pps_seq_parameter_set_id`가 u(4), `pps_pic_parameter_set_id`가 u(6), `aps_adaptation_parameter_set_id`가 u(5), `ph_pic_parameter_set_id`가 ue(v)다.',
            refs: [['7.4.3.3', VPSS, 10828, 'same value space'], ['7.4.3.3', VPSS, 10826, 'greater than 0'], ['7.4.3.4', SPSS, 11116, 'same value space'], ['7.4.3.5', PPSS, 11679, 'same value space'],
              ['7.4.3.6', APSS, 11949, 'separate values spaces'], ['7.4.3.6', APSS, 11953, '0 to 7'], ['7.4.3.6', APSS, 11955, '0 to 3'], ['7.3.2.3', VPSX, 2453, 'vps_video_parameter_set_id'],
              ['7.3.2.5', PPSX, 3856, 'pps_pic_parameter_set_id'], ['7.3.2.6', APSX, 4382, 'aps_adaptation_parameter_set_id'], ['7.3.2.8', PHX, 4447, 'ph_pic_parameter_set_id']] },
          { id: 't-aps', name: 'APS — 종류 셋, 접두·접미', ko: 'Table 6',
            text: 'APS는 `aps_params_type`으로 ALF(0)·LMCS(1)·SCALING(2) 파라미터 가운데 하나를 싣는다(그 밖의 값은 예약 — 복호기는 그 APS를 무시). APS는 여러 그림이 나눠 쓸 수 있고 한 그림의 슬라이스마다 다른 ALF APS를 쓸 수 있다(NOTE 3). PH가 `ph_alf_aps_id_luma`·`ph_lmcs_aps_id`·`ph_scaling_list_aps_id` 등을, 슬라이스 헤더가 `sh_alf_aps_id_luma` 등을 싣고, 슬라이스마다 그 자리 앞의 같은 id·종류 APS를 찾는다. 접미 APS는 같은 PU의 PH·슬라이스보다 앞에 올 수 없어 그 PU는 쓰지 못하고 뒤 PU가 쓴다(NOTE 1·4).',
            links: [{ href: '#vt-aps', label: 'Table 6 →' }],
            refs: [['7.4.3.6', APSS, 11939, 'aps_params_type'], ['7.4.3.6', APSS, 11941, 'APS parameters type codes'], ['7.4.3.6', APSS, 11961, 'shared across pictures'], ['7.4.3.6', APSS, 11933, 'previous APS RBSP'], ['7.4.3.6', APSS, 11937, 'suffix APS NAL unit'],
              ['7.4.3.6', APSS, 11963, 'not for use in the decoding process'], ['7.3.2.8', PHX, 4511, 'ph_alf_aps_id_luma'], ['7.3.2.8', PHX, 4591, 'ph_lmcs_aps_id'], ['7.3.2.8', PHX, 4623, 'ph_scaling_list_aps_id'], ['7.3.7', SH, 5834, 'sh_alf_aps_id_luma']] }
        ] },
        { id: 'g-ph', name: 'PH와 슬라이스 헤더', ko: '7.3.2.8 · 7.3.7 · 7.4.8', tools: [
          { id: 't-phwhere', name: 'PH를 어디에 — PH NAL unit 또는 슬라이스 헤더', ko: '`sh_picture_header_in_slice_header_flag`',
            text: 'PH 구문 구조 `picture_header_structure( )`는 그림의 모든 슬라이스에 공통인 값을 싣고, PH NAL unit(`picture_header_rbsp( )`) 안에 있거나, 슬라이스 헤더 첫 bit `sh_picture_header_in_slice_header_flag`가 1이면 슬라이스 헤더 안에 있다. 이 플래그는 CLVS의 모든 슬라이스에서 같고, 1이면 그 CLVS에 PH NAL unit이 없으며, 0이면 그림의 슬라이스가 모두 0이고 PU에 PH NAL unit이 있다. 서브픽처 정보가 있거나, 래스터 스캔 슬라이스이거나, PPS의 PH 정보 플래그(RPL·DBF·SAO·ALF·WP·QP delta) 가운데 하나라도 1이면 이 플래그는 0이어야 한다. 그림의 VCL NAL unit이 둘 이상이면 PH NAL unit이 있어야 하므로, PH를 슬라이스 헤더에 넣는 그림은 슬라이스가 하나다.',
            links: [{ href: '#fig-units', label: '묶기 그림 (sh) →' }],
            refs: [['7.3.2.7', PHRX, 4402, 'picture_header_structure'], ['7.3.7', SH, 5752, 'sh_picture_header_in_slice_header_flag'], ['7.3.7', SH, 5760, 'picture_header_structure'], ['7.4.3.8', PHS, 11977, 'common for all slices'],
              ['7.4.8', SHS, 13273, 'same in all coded slices in a CLVS'], ['7.4.8', SHS, 13275, 'PH_NUT'], ['7.4.8', SHS, 13277, 'PH NAL unit'], ['7.4.8', SHS, 13281, 'sps_subpic_info_present_flag'],
              ['7.4.8', SHS, 13283, 'pps_rect_slice_flag'], ['7.4.8', SHS, 13285, 'pps_rpl_info_in_ph_flag'], ['7.4.2.4.4', PUO, 10740, 'more than one VCL NAL unit']] },
          { id: 't-infoinph', name: 'PH와 슬라이스 헤더의 분담', ko: 'PPS의 `pps_*_info_in_ph_flag` 여섯',
            text: 'PPS의 여섯 플래그가 RPL·디블로킹·SAO·ALF·가중 예측·QP delta 정보를 PH에 둘지 슬라이스 헤더에 둘지 정한다. 1이면 그 정보는 PH 구조에 있고(SAO·ALF·WP는 "있을 수 있다") PH를 품지 않은 슬라이스 헤더에는 없다. 0이면 PH에 없고 슬라이스 헤더에 있을 수 있다(QP delta는 "있다"). 여섯 다 `pps_no_pic_partition_flag`가 0일 때만 읽고(없으면 0), `pps_dbf_info_in_ph_flag`는 디블로킹 덮어쓰기가 켜졌을 때, `pps_wp_info_in_ph_flag`는 가중 예측이 켜지고 `pps_rpl_info_in_ph_flag`가 1일 때만 읽는다.',
            refs: [['7.4.3.5', PPSS, 11889, 'pps_dbf_info_in_ph_flag'], ['7.4.3.5', PPSS, 11897, 'pps_rpl_info_in_ph_flag'], ['7.4.3.5', PPSS, 11899, 'pps_sao_info_in_ph_flag'], ['7.4.3.5', PPSS, 11901, 'pps_alf_info_in_ph_flag'],
              ['7.4.3.5', PPSS, 11903, 'pps_wp_info_in_ph_flag'], ['7.4.3.5', PPSS, 11905, 'is present in slice headers'], ['7.3.2.5', PPSX, 4257, 'pps_deblocking_filter_override_enabled_flag'], ['7.3.2.5', PPSX, 4309, 'pps_no_pic_partition_flag'],
              ['7.3.2.5', PPSX, 4326, 'pps_rpl_info_in_ph_flag'], ['7.3.2.5', PPSX, 4334, 'pps_qp_delta_info_in_ph_flag']] },
          { id: 't-phhead', name: 'PH의 앞자리', ko: 'IRAP·GDR 표지 · PPS id · POC LSB',
            text: 'PH는 `ph_gdr_or_irap_pic_flag`, `ph_non_ref_pic_flag`, (앞이 1이면) `ph_gdr_pic_flag`, `ph_inter_slice_allowed_flag`, (그것이 1이면) `ph_intra_slice_allowed_flag`, `ph_pic_parameter_set_id`, `ph_pic_order_cnt_lsb`, (GDR이면) `ph_recovery_poc_cnt`, `ph_extra_bit`[ i ] 차례로 시작한다. `ph_gdr_or_irap_pic_flag` 1과 `ph_gdr_pic_flag` 0이면 IRAP 그림이고(NOTE 1), 독립 층의 IRAP이면 `ph_inter_slice_allowed_flag`는 0이다. POC와 GDR 회복 지점의 뜻은 참조 그림 카드가 다룬다.',
            links: [{ href: 'refs.html#t-poc-lsb', label: '참조 그림 카드 — POC →' }],
            refs: [['7.3.2.8', PHX, 4419, 'ph_gdr_or_irap_pic_flag'], ['7.3.2.8', PHX, 4423, 'ph_non_ref_pic_flag'], ['7.3.2.8', PHX, 4431, 'ph_gdr_pic_flag'], ['7.3.2.8', PHX, 4435, 'ph_inter_slice_allowed_flag'],
              ['7.3.2.8', PHX, 4443, 'ph_intra_slice_allowed_flag'], ['7.3.2.8', PHX, 4447, 'ph_pic_parameter_set_id'], ['7.3.2.8', PHX, 4451, 'ph_pic_order_cnt_lsb'], ['7.3.2.8', PHX, 4459, 'ph_recovery_poc_cnt'],
              ['7.3.2.8', PHX, 4467, 'ph_extra_bit'], ['7.4.3.8', PHS, 11985, 'the current picture is an IRAP picture'], ['7.4.3.8', PHS, 11989, 'ph_inter_slice_allowed_flag']] },
          { id: 't-shhead', name: '슬라이스 헤더의 앞자리와 끝', ko: '`sh_subpic_id` · `sh_slice_address` · 엔트리 포인트',
            text: '슬라이스 헤더는 `sh_picture_header_in_slice_header_flag`(1이면 PH 구조가 뒤따름) 다음에 (서브픽처 정보가 있으면) `sh_subpic_id`(길이 `sps_subpic_id_len_minus1` + 1), (서브픽처 안 슬라이스 또는 그림의 타일이 둘 이상이면) `sh_slice_address`, `sh_extra_bit`[ i ], (래스터 스캔이고 남은 타일이 둘 이상이면) `sh_num_tiles_in_slice_minus1`, (인터 슬라이스를 허용하면) `sh_slice_type`을 싣는다. 한 그림 안에서 `sh_slice_address`(서브픽처 정보와 직사각 모드면 `sh_subpic_id`와의 짝)는 슬라이스마다 다르다. 끝에는 확장 바이트, 엔트리 포인트(`sh_entry_point_offset_minus1`[ i ] — 슬라이스 데이터의 에뮬레이션 방지 바이트도 세는 바이트 수), `byte_alignment( )`가 온다.',
            links: [{ href: 'entropy.html#t-entry', label: '엔트로피 카드 — 엔트리 포인트 →' }],
            refs: [['7.3.7', SH, 5764, 'sps_subpic_info_present_flag'], ['7.3.7', SH, 5768, 'sh_subpic_id'], ['7.3.7', SH, 5772, 'NumSlicesInSubpic'], ['7.3.7', SH, 5777, 'sh_slice_address'],
              ['7.3.7', SH, 5785, 'sh_extra_bit'], ['7.3.7', SH, 5789, 'NumTilesInPic'], ['7.3.7', SH, 5797, 'ph_inter_slice_allowed_flag'], ['7.3.7', SH, 5801, 'sh_slice_type'],
              ['7.4.8', SHS, 13287, 'sps_subpic_id_len_minus1'], ['7.4.8', SHS, 13309, 'sh_slice_address'], ['7.4.8', SHS, 13311, 'sh_subpic_id'], ['7.3.7', SH, 6177, 'sh_slice_header_extension_length'],
              ['7.3.7', SH, 6205, 'sh_entry_point_offset_minus1'], ['7.4.8', SHS, 13639, 'emulation prevention bytes'], ['7.3.7', SH, 6213, 'byte_alignment']] }
        ] },
        { id: 'g-layer', name: '층 · OLS · 동작점 · 추출', ko: '7.4.3.3 · 8.1.1 · C.6', tools: [
          { id: 't-layers', name: '층과 의존 관계', ko: '`vps_layer_id` · 식 28·29',
            text: 'VPS는 `vps_max_layers_minus1` + 1개 층의 `vps_layer_id`[ i ](i가 클수록 큼)를 적고, `vps_all_independent_layers_flag`가 0이면 층마다 `vps_independent_layer_flag`[ i ]와, 독립이 아닌 층의 `vps_direct_ref_layer_flag`[ i ][ j ](j < i)를 적는다. 식 28이 직접·간접 참조를 모아 DirectRefLayerIdx·ReferenceLayerIdx·LayerUsedAsRefLayerFlag를, 식 29가 GeneralLayerIdx[ `nuh_layer_id` ]를 만든다. 층 i가 층 j를 직접 또는 간접으로 참조하면(dependencyFlag 1) 두 층에 적용되는 `sps_chroma_format_idc`·`sps_bitdepth_minus8`이 같아야 한다. 층 사이 참조 그림(ILRP)을 쓰는 쪽은 참조 그림 카드에 있다.',
            links: [{ href: '#fig-ols', label: 'OLS 그림 →' }, { href: 'refs.html#t-ilrp', label: '참조 그림 카드 — ILRP →' }],
            refs: [['3', DEF, 855, 'layer'], ['7.4.3.3', VPSS, 10830, 'vps_max_layers_minus1'], ['7.4.3.3', VPSS, 10836, 'vps_all_independent_layers_flag'], ['7.4.3.3', VPSS, 10838, 'vps_layer_id'],
              ['7.4.3.3', VPSS, 10840, 'vps_independent_layer_flag'], ['7.4.3.3', VPSS, 10844, 'vps_direct_ref_layer_flag'], ['7.4.3.3', VPSS, 10858, '(28)'], ['7.4.3.3', VPSS, 10872, '(29)'], ['7.4.3.3', VPSS, 10875, 'sps_chroma_format_idc']] },
          { id: 't-sublayer', name: 'sublayer와 층 사이 TemporalId 한도', ko: '`vps_max_sublayers_minus1` · `vps_max_tid_il_ref_pics_plus1`',
            text: 'sublayer는 TemporalId가 같은 VCL NAL unit과 그 associated non-VCL NAL unit이고, sublayer representation은 어느 sublayer와 그 아래 sublayer들이다. VPS는 층마다 둘 수 있는 sublayer 수(`vps_max_sublayers_minus1` + 1, 최대 7)를, SPS는 CLVS의 수(`sps_max_sublayers_minus1` — VPS를 참조하면 `vps_max_sublayers_minus1` 이하, 아니면 0..6)를 적는다. `vps_max_tid_il_ref_pics_plus1`[ i ][ j ]가 0이면 층 j의 그림 가운데 IRAP도 `ph_recovery_poc_cnt` 0인 GDR도 아닌 것은 층 i의 ILRP가 되지 못하고, 0보다 크면 층 i를 복호할 때 TemporalId가 그 값 − 1보다 큰 층 j의 그림은 ILRP로 쓰이지 않고 그런 층 j의 APS는 참조되지 않는다(없으면 `vps_max_sublayers_minus1` + 1).',
            refs: [['3', DEF, 1011, 'sublayer'], ['3', DEF, 1013, 'sublayer representation'], ['7.4.3.3', VPSS, 10832, 'vps_max_sublayers_minus1'], ['7.4.3.4', SPSS, 11144, 'sps_max_sublayers_minus1'],
              ['7.4.3.4', SPSS, 11146, 'vps_max_sublayers_minus1'], ['7.4.3.3', VPSS, 10877, 'vps_max_tid_il_ref_pics_plus1']] },
          { id: 't-ols', name: 'OLS — 세 모드', ko: '`vps_each_layer_is_an_ols_flag` · `vps_ols_mode_idc` · 식 30~33',
            text: 'OLS는 출력 층을 하나 이상 정한 층 집합이다. 모든 층이 독립이고 `vps_each_layer_is_an_ols_flag`가 1이면 층마다 그 층 하나만 든 OLS다(olsModeIdc 4). 그 밖에 `vps_ols_mode_idc` 0은 OLS i가 층 0..i이고 가장 높은 층만 출력, 1은 층 0..i가 모두 출력, 2는 OLS 수(`vps_num_output_layer_sets_minus2` + 2)와 OLS마다 출력 층(`vps_ols_output_layer_flag`)을 적고 출력 층의 직접·간접 참조 층을 더한다. 모든 층이 독립인데 층마다 OLS가 아니면 모드 2로 추론한다. OLS 0은 늘 가장 낮은 층 하나이고 그것이 출력이다(NOTE 1).',
            links: [{ href: '#fig-ols', label: 'OLS 그림 →' }],
            refs: [['3', DEF, 897, 'output layer set (OLS)'], ['7.4.3.3', VPSS, 10879, 'vps_each_layer_is_an_ols_flag'], ['7.4.3.3', VPSS, 10881, 'equal to 0 specifies that the total number of OLSs'], ['7.4.3.3', VPSS, 10883, 'equal to 1'],
              ['7.4.3.3', VPSS, 10885, 'equal to 2'], ['7.4.3.3', VPSS, 10889, 'inferred to be equal to 2'], ['7.4.3.3', VPSS, 10896, '(30)'], ['7.4.3.3', VPSS, 10903, '(31)'],
              ['7.4.3.3', VPSS, 10952, '(32)'], ['7.4.3.3', VPSS, 10992, '(33)'], ['7.4.3.3', VPSS, 11009, 'contains only the lowest layer']] },
          { id: 't-olsrule', name: 'OLS의 제약과 층마다 남는 sublayer', ko: 'NumSubLayersInLayerInOLS',
            text: '어느 층이든 어떤 OLS의 출력 층이거나 다른 층의 직접 참조 층이어야 하고, OLS마다 출력 층이 하나 이상이며, OLS의 가장 낮은 층은 독립 층이고, 층마다 어떤 OLS에 든다. 식 32는 출력 층에 `vps_ptl_max_tid` + 1을, 출력이 아닌 참조 층에는 그 층을 직접 참조하는 위 층들 각각의 값과 `vps_max_tid_il_ref_pics_plus1`의 작은 쪽 가운데 가장 큰 값을 NumSubLayersInLayerInOLS로 준다. 부분 비트스트림 추출(C.6)은 그 층에서 TemporalId가 이 값 이상인 TRAIL·STSA·RADL·RASL 그림과 `ph_recovery_poc_cnt` > 0인 GDR 그림(그리고 APS)을 지운다 — IRAP과 `ph_recovery_poc_cnt` 0인 GDR은 남는다.',
            check: '식 32의 둘째 첨자는 갈래마다 뜻이 다르다 — 층마다 OLS인 갈래는 [ i ][ 0 ](OLS 안 층 번호)을 쓰고, 모드 2 갈래는 [ i ][ k ](VPS의 층 번호 k — OLS가 층 일부만 담으면 OLS 안 번호와 다름)를 쓰는데, 변수 설명은 "i번째 OLS의 j번째 층"이라 하고 C.6은 GeneralLayerIdx로 읽는다. 모드 0·1은 OLS i가 층 0..i라 두 번호가 같다.',
            links: [{ href: '#fig-ols', label: 'OLS 그림 →' }],
            refs: [['7.4.3.3', VPSS, 10980, 'LayerUsedAsRefLayerFlag'], ['7.4.3.3', VPSS, 10982, 'at least one layer that is an output layer'], ['7.4.3.3', VPSS, 11011, 'independent layer'], ['7.4.3.3', VPSS, 11013, 'at least one OLS'],
              ['7.4.3.3', VPSS, 10909, 'NumSubLayersInLayerInOLS'], ['7.4.3.3', VPSS, 10926, 'NumSubLayersInLayerInOLS'], ['7.4.3.3', VPSS, 10932, 'maxSublayerNeeded'], ['C.6', C6, 42555, 'GeneralLayerIdx']] },
          { id: 't-op', name: '동작점과 목표 정하기 — OPI', ko: 'TargetOlsIdx · Htid · `opi_ols_idx` · `opi_htid_plus1`',
            text: '동작점(OP)은 OLS 인덱스와 가장 높은 TemporalId로 정한 OLS의 시간 부분집합이다. 8.1.1은 비트스트림 첫 AU에서 TargetOlsIdx를 외부 수단 → OPI의 `opi_ols_idx` → "층 수가 가장 많은 OLS들 가운데 출력 층이 가장 많은 것의 가장 낮은 번호" 차례로, Htid를 외부 수단 → `opi_htid_plus1`(0이면 0, 아니면 값 − 1) → `vps_ptl_max_tid`[ `vps_ols_ptl_idx`[ TargetOlsIdx ] ] 차례로 정한다. 뒤 CVS의 첫 AU에서는 외부 수단과 OPI만 본다. OPI의 `opi_ols_idx`는 그 CVS부터 다음 값이 오기 전까지 그 OLS의 층만 있다는 뜻, `opi_htid_plus1`은 TemporalId가 그 값보다 작다(0이면 모두 IRAP 또는 `ph_recovery_poc_cnt` 0인 GDR)는 뜻이다. OPI는 IDR_W_RADL..RSV_IRAP_11 VCL이 있는 AU에만 오고 한 CVS 안에서 내용이 같다.',
            links: [{ href: '#fig-ols', label: 'OLS 그림 →' }],
            refs: [['3', DEF, 893, 'operation point (OP)'], ['8.1.1', GDP, 15129, 'external means'], ['8.1.1', GDP, 15131, 'opi_ols_idx'], ['8.1.1', GDP, 15133, 'largest number of layers'],
              ['8.1.1', GDP, 15137, 'not the first AU'], ['8.1.1', GDP, 15149, 'opi_htid_plus1'], ['8.1.1', GDP, 15151, 'vps_ptl_max_tid'], ['7.4.3.2', OPIS, 10798, 'IDR_W_RADL to RSV_IRAP_11'],
              ['7.4.3.2', OPIS, 10804, 'opi_ols_idx'], ['7.4.3.2', OPIS, 10806, 'opi_htid_plus1'], ['7.4.3.2', OPIS, 10810, 'One or more']] },
          { id: 't-extract', name: '부분 비트스트림 추출', ko: 'C.6 — targetOlsIdx · tIdTarget',
            text: 'C.6은 입력을 그대로 복사한 뒤 (2) TemporalId > tIdTarget인 NAL unit, (3) `nuh_layer_id`가 LayerIdInOls[ targetOlsIdx ]에 없는 NAL unit(DCI·OPI·VPS·AUD·EOB와, payloadType 0·1·130·203의 비중첩 SEI를 담은 SEI NAL unit은 남김), (4) TRAIL·STSA·RADL·RASL(그리고 `ph_recovery_poc_cnt` > 0인 GDR)·APS 가운데 TemporalId ≥ NumSubLayersInLayerInOLS[ targetOlsIdx ][ GeneralLayerIdx[ `nuh_layer_id` ] ]인 것과 그 VCL의 PH·FD·(BP·PT·DUI·SLI가 아닌) SEI를 지운다. (5) VCL이 모두 지워진 AU의 AUD·OPI를 지우고, (6) OPI 값을 tIdTarget·targetOlsIdx로 고쳐 쓰고, (7) IRAP·GDR AU가 된 AU의 `aud_irap_or_gdr_flag`를 1로 하고, (8) 목표 OLS에 맞지 않는 scalable nesting SEI를 지우고, (9) 목표 OLS가 모든 층을 담지 않으면 비중첩 BP·DUI·SLI(조건에 따라 PT) SEI를 지우고 중첩된 것을 꺼낸다.',
            links: [{ href: '#fig-ols', label: '추출 격자 →' }],
            refs: [['C.6', C6, 42527, 'tIdTarget'], ['C.6', C6, 42547, 'tIdTarget'], ['C.6', C6, 42549, 'LayerIdInOls'], ['C.6', C6, 42551, 'PH_NUT or FD_NUT'], ['C.6', C6, 42553, 'ph_recovery_poc_cnt'],
              ['C.6', C6, 42555, 'NumSubLayersInLayerInOLS'], ['C.6', C6, 42557, 'AUD or OPI'], ['C.6', C6, 42559, 'opi_htid_plus1'], ['C.6', C6, 42561, 'aud_irap_or_gdr_flag'], ['C.6', C6, 42563, 'sn_ols_flag'],
              ['C.6', C6, 42569, '0 (BP)'], ['C.6', C6, 42571, '1 (PT)'], ['C.6', C6, 42573, 'seiNalUnitB']] },
          { id: 't-extconf', name: '추출 결과의 적합성 — 서브픽처 추출', ko: 'C.6 · C.7',
            text: 'C.6을 VPS가 정한 OLS 인덱스와 0..`vps_ptl_max_tid`[ `vps_ols_ptl_idx`[ targetOlsIdx ] ]의 tIdTarget으로 돌린 결과가 목표 OLS의 층마다 VCL NAL unit을 하나 이상, TemporalId = tIdTarget인 VCL NAL unit을 하나 이상 담으면, 그 결과는 적합한 비트스트림이어야 한다. 적합한 비트스트림에는 TemporalId 0인 coded slice NAL unit이 있지만 `nuh_layer_id` 0인 것은 없을 수도 있다(NOTE). C.7은 C.6 결과에서 층마다 고른 서브픽처(`sps_subpic_treated_as_pic_flag` 1)의 VCL NAL unit만 남기고, 외부 수단이 없으면 참조되는 SPS·PPS를 그 서브픽처 하나짜리로 고쳐 쓴다.',
            refs: [['C.6', C6, 42533, 'conforming bitstream'], ['C.6', C6, 42535, 'vps_ptl_max_tid'], ['C.6', C6, 42537, 'LayerIdInOls'], ['C.6', C6, 42539, 'tIdTarget'], ['C.6', C6, 42541, 'NOTE'],
              ['C.7', C7, 42577, 'subpicIdxTarget'], ['C.7', C7, 42587, 'sps_subpic_treated_as_pic_flag'], ['C.7', C7, 42603, 'clause C.6'], ['C.7', C7, 42605, 'sh_subpic_id'], ['C.7', C7, 42611, 'replacement parameter sets'], ['C.7', C7, 42621, 'rewriting']] }
        ] },
        { id: 'g-misc', name: '구분 · 끝 · 채움 NAL과 DCI', ko: '7.4.3.1 · 7.4.3.10~13', tools: [
          { id: 't-aud', name: 'AUD — AU 구분자', ko: '`aud_irap_or_gdr_flag` · `aud_pic_type`',
            text: 'AUD는 AU의 시작과, 그 AU가 IRAP·GDR AU인지(`aud_irap_or_gdr_flag`), AU의 그림들에 어떤 `sh_slice_type`이 올 수 있는지(`aud_pic_type` 0 = I, 1 = P·I, 2 = B·P·I, 그 밖은 예약 — 복호기는 무시)를 알린다. 층이 하나뿐인 비트스트림에서는 AUD에 딸린 규범 복호 과정이 없다. C.6으로 뽑은 부분 비트스트림의 적합성 요구 때문에, 층이 둘 이상인 OLS의 층들에 IRAP·GDR 그림만 든 AU에는 AUD가 있게 된다(NOTE).',
            links: [{ href: '#vt-aud', label: 'Table 7 →' }],
            refs: [['7.4.3.10', AUDS, 12311, 'start of an AU'], ['7.4.3.10', AUDS, 12313, 'aud_irap_or_gdr_flag'], ['7.4.3.10', AUDS, 12315, 'NOTE'], ['7.4.3.10', AUDS, 12317, 'aud_pic_type'],
              ['7.4.3.10', AUDS, 12319, 'Interpretation of aud_pic_type'], ['7.3.2.10', AUDX, 5134, 'aud_irap_or_gdr_flag'], ['7.3.2.10', AUDX, 5135, 'aud_pic_type']] },
          { id: 't-eos', name: 'EOS · EOB · FD', ko: '빈 RBSP와 채움 바이트',
            text: 'EOS와 EOB의 RBSP는 비어 있다. EOS는 그 `nuh_layer_id`의 층에 속하고, 같은 층의 다음 PU가 IRAP 또는 GDR PU임을 알린다 — 8.1.1은 EOS 다음 그 층의 첫 IRAP·GDR 그림에 NoOutputBeforeRecoveryFlag 1을 주고, 그 층을 참조 층으로 쓰는 층도 다음 AU의 첫 그림이 CLVSS 그림이어야 한다. EOB는 그 뒤에 NAL unit이 없음을 알리고 AU의 마지막이다. FD(filler data)의 RBSP는 0xFF인 `fd_ff_byte`들과 `rbsp_trailing_bits( )`이고 규범 복호 과정이 없다. HRD의 Type I 비트스트림은 VCL·PH와 함께 FD NAL unit을 담는다.',
            refs: [['7.4.3.11', EOSS, 12330, 'nuh_layer_id'], ['7.4.3.11', EOSS, 12332, 'IRAP or GDR PU'], ['7.4.3.11', EOSS, 12334, 'CLVSS picture'], ['7.4.3.12', EOBS, 12338, 'no additional NAL units'],
              ['7.4.3.13', FDS, 12342, '0xFF'], ['7.3.2.13', FDX, 5159, 'fd_ff_byte'], ['8.1.1', GDP, 15105, 'EOS NAL unit'], ['C.1', C1, 41884, 'Type I bitstream']] },
          { id: 't-dci', name: 'DCI — 복호 능력 정보', ko: '`dci_num_ptls_minus1`',
            text: 'DCI는 비트스트림을 복호하는 데 필요한 능력을 `profile_tier_level( 1, 0 )` 구조 1..15개로 알린다. 비트스트림 각 CVS의 각 OLS는 그 가운데 하나 이상을 따라야 하고, 한 구조가 여러 OLS에 함께 적용될 수 있다(NOTE 2). 비트스트림에 있으면 적어도 첫 AU에 들고 모든 DCI NAL unit의 내용이 같다. 2..9절의 복호 과정에는 필요 없다(NOTE 1).',
            refs: [['7.3.2.1', DCIX, 2411, 'dci_num_ptls_minus1'], ['7.3.2.1', DCIX, 2413, 'profile_tier_level( 1, 0 )'], ['7.4.3.1', DCIS, 10776, 'first AU'], ['7.4.3.1', DCIS, 10778, 'not necessary for operation'],
              ['7.4.3.1', DCIS, 10780, 'same content'], ['7.4.3.1', DCIS, 10784, '0 to 14'], ['7.4.3.1', DCIS, 10786, 'at least one'], ['7.4.3.1', DCIS, 10788, 'applies collectively to multiple OLSs']] }
        ] },
        { id: 'g-sei', name: 'SEI · VUI · 프로필 · HRD', ko: '7.3.6 · 부록 A · C · D', tools: [
          { id: 't-seimsg', name: 'SEI NAL unit과 SEI 메시지', ko: '`payload_type_byte` · `payload_size_byte`',
            text: 'SEI RBSP는 SEI 메시지를 하나 이상 담고(`more_rbsp_data( )`가 참인 동안 되풀이), 메시지마다 payloadType과 payloadSize를 바이트의 합으로 적는다 — 바이트가 0xFF면 255를 더하고 다음 바이트를 읽는다. payloadSize는 RBSP 바이트 수라 에뮬레이션 방지 바이트는 세지 않는다(NOTE). SEI는 VCL NAL unit에서 부호화 그림의 샘플을 복호하는 데 필요 없는 정보다. 다만 BP·PT·DUI 같은 일부는 비트스트림 적합성 검사와 출력 시각 복호기 적합성에 쓰인다.',
            links: [{ href: '#fig-nal', label: '풀이기 (SEI 프리셋) →' }],
            refs: [['7.3.2.9', SEIRX, 5106, 'sei_message'], ['7.3.2.9', SEIRX, 5112, 'more_rbsp_data'], ['7.3.6', SEIX, 5728, 'payload_type_byte'], ['7.3.6', SEIX, 5730, '0xFF'],
              ['7.3.6', SEIX, 5733, 'payload_size_byte'], ['7.4.7', SEIMS, 13259, 'RBSP bytes'], ['7.4.7', SEIMS, 13261, 'NOTE'], ['7.4.3.9', SEIRS, 12307, 'not necessary'], ['D.1', D1, 42756, 'conformance']] },
          { id: 't-seiwhere', name: '어느 SEI가 어디에 정의되나', ko: '부록 D · H.274 · 접두/접미',
            text: '`sei_payload( )`의 갈래(D.2.1)가 payloadType마다 구문 구조를 정한다. 이 규격의 부록 D가 직접 정하는 것은 BP(0)·PT(1)·DUI(130)·scalable nesting(133)·SEI manifest(200)·SEI prefix indication(201)·SLI(203)·CREI(207)이고, 나머지는 H.274(VSEI)가 — 56은 ISO/IEC 23001-11, 209는 ISO/IEC 23090-13이 — 정한다. 접두 SEI NAL unit과 접미 SEI NAL unit의 갈래가 다르다: 예를 들어 decoded picture hash(132)는 접미에만, BP·PT는 접두에만 있다. 갈래에 없는 값은 `reserved_message( )`다. 같은 payloadType이면 접두·접미 어느 쪽이든 같은 SEI 메시지다(NOTE 1).',
            links: [{ href: '#vt-sei', label: 'payloadType 표 →' }],
            refs: [['D.2.1', D21, 42766, 'sei_payload'], ['D.2.1', D21, 42768, 'PREFIX_SEI_NUT'], ['D.2.1', D21, 42879, 'SUFFIX_SEI_NUT'], ['D.2.1', D21, 42878, 'reserved_message'],
              ['D.2.1', D21, 42886, '132'], ['D.1', D1, 42752, 'H.274'], ['D.12.1', D121, 44341, 'ISO/IEC 23001-11'], ['D.2.2', D22, 42929, 'conceptually the same SEI message']] },
          { id: 't-seirules', name: 'SEI 담기 · 층 · 반복 제약', ko: 'D.2.2',
            text: 'BP·PT·DUI·SLI를 비중첩으로 담은 SEI NAL unit에는 그 넷 말고 다른 메시지가 없고, filler payload(3)를 담은 SEI NAL unit에는 다른 메시지가 없다. scalable nesting은 filler payload·scalable nesting·179·180·208을 담지 못한다. 비중첩 BP·PT·DUI·SLI는 CVS의 모든 층으로 된 OLS에 적용되고(그런 OLS가 없으면 쓸 수 없음), VclAssociatedSeiList에 든 메시지를 비중첩으로 담은 SEI NAL unit은 `nuh_layer_id`가 딸린 VCL과 같다. PicUnitRepConSeiList의 값마다 한 PU에 같은 `sei_payload( )`가 넷까지다. 같은 OLS에 적용되면 AU 안에서 SLI가 BP보다, BP가 PT·DUI보다, PT가 DUI보다 앞이다.',
            links: [{ href: '#vt-sei', label: 'payloadType 표 →' }],
            refs: [['D.2.2', D22, 42962, '0 (BP)'], ['D.2.2', D22, 42966, 'filler payload'], ['D.2.2', D22, 42970, '133 (scalable nesting)'], ['D.2.2', D22, 42976, 'all layers'],
              ['D.2.2', D22, 42982, 'VclAssociatedSeiList'], ['D.2.2', D22, 42952, 'VclAssociatedSeiList'], ['D.2.2', D22, 42954, 'PicUnitRepConSeiList'], ['D.2.2', D22, 42990, 'less than or equal to 4'],
              ['D.2.2', D22, 43012, 'SLI SEI messages'], ['D.2.2', D22, 43014, 'BP SEI messages'], ['D.2.2', D22, 43018, 'PT SEI messages']] },
          { id: 't-vui', name: 'VUI — SPS의 `vui_payload( )`', ko: '`sps_vui_payload_size_minus1` · H.274',
            text: 'VUI 파라미터의 구문·뜻은 H.274가 정하고, 이 규격은 SPS의 `sps_vui_parameters_present_flag`가 1이면 `sps_vui_payload_size_minus1` + 1(1..1024) RBSP 바이트의 `vui_payload( )` 안에 H.274의 `vui_parameters( )`를 담게 하고 PayloadBits를 그 파서에 넘긴다. SPS에 VUI가 없으면 D.11이 값을 추론한다(외부 수단이 정하지 않는 한): `vui_colour_primaries`·`vui_transfer_characteristics`·`vui_matrix_coeffs` 2(지정 없음), `vui_full_range_flag` 0, 크로마 샘플 자리 6 등.',
            refs: [['7.4.3.4', SPSS, 11647, 'sps_vui_parameters_present_flag'], ['7.4.3.4', SPSS, 11651, '0 to 1023'], ['7.3.2.4', SPSX, 3773, 'sps_vui_payload_size_minus1'], ['7.3.2.21', VUIX, 5417, 'vui_parameters'],
              ['7.4.3.21', VUIS, 12845, 'PayloadBits'], ['D.11', D11, 44309, 'vui_payload'], ['D.11', D11, 44313, 'sps_vui_parameters_present_flag'], ['D.11', D11, 44325, 'vui_colour_primaries'],
              ['D.11', D11, 44331, 'vui_full_range_flag'], ['D.11', D11, 44333, 'equal to 6']] },
          { id: 't-ptl', name: '프로필 · tier · 레벨', ko: '`profile_tier_level( )` · 부록 A',
            text: '`profile_tier_level( )`은 `general_level_idc`·sublayer별 `sublayer_level_idc`를 늘 싣고, `profileTierPresentFlag`가 1인 자리면 `general_profile_idc` u(7)·`general_tier_flag`·general constraints 정보·sub-profile도 싣고, 그 구조가 적용되는 OlsInScope가 그 값을 따른다고 알린다. DCI(여러 OLS에 함께), VPS(`vps_ols_ptl_idx`로 OLS마다), SPS(그 SPS를 참조하는 층 가운데 가장 낮은 독립 층 하나만 든 OLS)에 있다. 동작점(TargetOlsIdx, Htid)의 프로필·tier·레벨은 그 OLS에 적용되는 VPS 구조의 `general_profile_idc`·`general_tier_flag`·`sublayer_level_idc`[ Htid ]다. `general_tier_flag` 0이 Main tier, 1이 High tier다. 층 하나인 OLS는 VPS의 구조와 SPS의 구조가 같아야 한다.',
            links: [{ href: '#vt-profiles', label: '프로필 표 →' }],
            refs: [['7.3.3.1', PTLX, 5447, 'profileTierPresentFlag'], ['7.3.3.1', PTLX, 5448, 'general_profile_idc'], ['7.3.3.1', PTLX, 5451, 'general_level_idc'], ['7.3.3.1', PTLX, 5462, 'sublayer_level_idc'],
              ['7.4.4.1', PTLS, 12871, 'OlsInScope'], ['7.4.4.1', PTLS, 12873, 'OlsInScope'], ['7.4.4.1', PTLS, 12875, 'general_profile_idc'], ['A.1', A1, 40609, 'sublayer_level_idc'], ['A.4.1', A41, 40945, 'Main tier'], ['7.4.3.3', VPSS, 11031, 'identical']] },
          { id: 't-hrd', name: 'HRD — 적합성 검사의 얼개', ko: '부록 C · BP·PT·DUI SEI',
            text: 'HRD는 두 종류를 검사한다: VCL·PH·FD NAL unit만 든 Type I 비트스트림과, 그 밖의 non-VCL이나 바이트열 요소(`leading_zero_8bits`·`zero_byte`·start code·`trailing_zero_8bits`)까지 든 Type II다. 검사할 동작점(opOlsIdx·opTid)마다 C.6으로 BitstreamToDecode를 뽑고(모든 층·가장 높은 TemporalId면 그대로), TargetOlsIdx·Htid를 정하고, HRD 파라미터를 층 하나인 OLS면 SPS에서, 아니면 VPS의 `vps_ols_timing_hrd_idx`[ MultiLayerOlsIdx[ TargetOlsIdx ] ]번째 구조에서 고른다. BP SEI가 붙은 AU를 초기화 지점(AU 0)으로 삼고, AU마다 BP·PT(DU 단위면 DUI) SEI를 골라 CPB·DPB를 돌린다. DPB의 출력·제거는 참조 그림 카드가 다룬다.',
            links: [{ href: 'refs.html#t-dpbout', label: '참조 그림 카드 — DPB 출력 →' }],
            refs: [['C.1', C1, 41884, 'Type I'], ['C.1', C1, 41888, 'leading_zero_8bits'], ['C.1', C1, 41898, 'HRD parameters'], ['C.1', C1, 41904, 'opOlsIdx'], ['C.1', C1, 41920, 'identical to entireBitstream'],
              ['C.1', C1, 41926, 'TargetOlsIdx and Htid'], ['C.1', C1, 41930, 'vps_ols_timing_hrd_idx'], ['C.1', C1, 41934, 'BP SEI message'], ['C.1', C1, 41938, 'PT SEI message']] }
        ] }
      ],
      after: '그림의 경계와 파라미터가 정해지면 8.1.2가 그림마다 8.3(POC·RPL·marking)과 8.4~8.8(예측·잔차·루프 필터)을 부른다. 슬라이스 데이터의 CABAC 복호는 엔트로피 카드, 참조 그림 관리와 DPB 출력은 참조 그림 카드에 있다.'
    },

    figure: {
      lead: '규격의 구문 표와 과정을 그대로 따라 계산하는 그림 다섯 개입니다. 표 값(Table 5·6·7, D.2.1의 payloadType 갈래, 부록 A의 `general_profile_idc`)은 규격에서 스크립트로 옮겼습니다.',
      notes: [
        { text: '풀이기는 RBSP의 앞 구문 요소만 읽는다 — PH·슬라이스는 `ph_pic_order_cnt_lsb` 길이가 SPS에 있어 `ph_pic_parameter_set_id`에서 멈추고, SEI는 메시지 머리(payloadType·payloadSize)만 읽는다. 바이트열 끝의 0x00은 `trailing_zero_8bits`로 본다(NAL unit의 마지막 바이트는 0x00일 수 없음). `zero_byte`의 "AU의 첫 NAL unit" 조건은 AU 경계를 모르므로 알리기만 한다.',
          refs: [['7.4.2.1', NUS, 10301, 'last byte'], ['B.2.2', B22, 41825, 'first NAL unit of an AU']] },
        { text: '묶기 그림은 PicOrderCntVal을 직접 받고 `ph_pic_order_cnt_lsb`는 그 값을 MaxPicOrderCntLsb로 나눈 나머지로 본다. `vps_max_layers_minus1` > 0은 층 id가 둘 이상 적혔을 때로 본다. leading 그림 규칙, `pps_mixed_nalu_types_in_pic_flag` 조건, 서브픽처 차례, EOS가 그 층을 참조하는 층에 주는 제약(7.4.3.11)은 검사하지 않는다.',
          refs: [['7.4.2.4.3', AUO, 10704, 'ph_pic_order_cnt_lsb'], ['7.4.3.11', EOSS, 12334, 'reference layer']] },
        { text: '사슬 그림은 꼬리표(#x)로 RBSP 내용을 대신한다. OLS 조건(참조하는 파라미터 집합의 층이 그 VCL의 층을 담은 모든 OLS에 들 것), 외부 수단, `vps_max_tid_il_ref_pics_plus1`의 APS 조건은 넣지 않았고, TemporalId 가용성은 찾은 NAL unit이 든 AU만 본다(같은 내용이 더 앞에 있었는지는 보지 않음).',
          refs: [['7.4.3.5', PPSS, 11681, 'ppsLayerId'], ['7.4.3.3', VPSS, 10877, 'APS']] },
        { text: 'OLS 그림의 VPS는 층 4개까지이고 `vps_layer_id`[ i ] = i로 둔다. PTL 구조는 하나(모든 OLS가 0번)이거나 OLS마다 하나(`vps_ols_ptl_idx`[ i ] = i)다. 모형 비트스트림은 AU마다 모든 층에 그림 하나(IDR_N_LP 또는 TRAIL)를 두고, GDR·OPI·scalable nesting SEI는 없다.',
          refs: [['7.4.3.3', VPSS, 11029, 'vps_ols_ptl_idx'], ['C.6', C6, 42563, 'sn_ols_flag']] },
        { text: '`vps_each_layer_is_an_ols_flag` = 1일 때 식 32는 OLS i의 NumSubLayersInLayerInOLS를 [ i ][ 0 ]에 두지만 C.6 4단계는 [ i ][ GeneralLayerIdx[ `nuh_layer_id` ] ] = [ i ][ i ]를 읽는다. i > 0이면 글자 그대로는 C.6이 읽는 값이 유도되지 않는다 — OLS 그림은 [ i ][ 0 ]을 그 층의 값으로 읽고 결과에 그렇게 적는다.',
          check: '식 32(7.4.3.3)와 C.6 4단계의 첨자가 맞지 않음 — 어느 쪽이 의도인지 규격 문장만으로는 정해지지 않는다',
          refs: [['7.4.3.3', VPSS, 10926, 'NumSubLayersInLayerInOLS'], ['C.6', C6, 42555, 'GeneralLayerIdx']] },
        { text: '규격 문장끼리 어긋나는 곳(카드는 한쪽을 고르지 않았다): 7.4.3.6은 `aps_extension_flag`의 뜻 안에서 "`aps_extension_data_flag`는 0이어야 한다"고 적고 바로 뒤에서 "`aps_extension_data_flag`는 어떤 값이든 될 수 있다"고 적는다. D.2.1 구문은 `sei_payload_bit_equal_to_one`·`_zero`인데 D.2.2 의미는 `payload_bit_equal_to_one`·`_zero`를 정의한다. VPS의 `vps_sublayer_dpb_params_present_flag` 의미는 없을 때 `vps_sub_dpb_params_info_present_flag`를 추론한다고 적는다. `ols_timing_hrd_parameters( )`가 참조돼야 하는 i의 범위는 1..NumMultiLayerOlss − 1로, DPB 쪽(0..)과 다르다. 7.4.2.4.3은 UNSPEC28..UNSPEC29, 7.4.2.4.4는 UNSPEC_28..UNSPEC_29로 적는다.',
          check: '이름·범위가 서로 다르게 적힌 규격 문장 — 원문 대조 필요',
          refs: [['7.4.3.6', APSS, 11967, 'aps_extension_data_flag shall be equal to 0'], ['7.4.3.6', APSS, 11969, 'could have any value'], ['D.2.1', D21, 42913, 'sei_payload_bit_equal_to_one'], ['D.2.2', D22, 42925, 'payload_bit_equal_to_one'],
            ['7.4.3.3', VPSS, 11044, 'vps_sub_dpb_params_info_present_flag'], ['7.4.3.3', VPSS, 11096, 'range of 1 to'], ['7.4.3.3', VPSS, 11070, 'range of 0 to'], ['7.4.2.4.3', AUO, 10730, 'UNSPEC28..UNSPEC29'], ['7.4.2.4.4', PUO, 10748, 'UNSPEC_28..UNSPEC_29']] }
      ],
      tables: [
        { id: 'vt-nut', title: 'NAL unit 유형 (Table 5)',
          lead: '값·이름·내용·RBSP 구조·분류를 Table 5에서 옮겼다. 내용 칸의 별표(*)는 `pps_mixed_nalu_types_in_pic_flag`가 0이면 그림, 1이면 서브픽처의 성질이라는 뜻이다.',
          columns: ['nal_unit_type', '이름', '내용 · RBSP 구조', '분류'],
          rows: TB.NUT.map(function (r, k) {
            var o = { cells: [nutCell(r), '`' + r[2].replace(/\.\./, '`..`') + '`', r[3] + (r[6] ? '*' : '') + (r[4] ? ' · `' + r[4] + '`' : ''), r[5]] };
            if (k === 0) { o.refs = [['7.4.2.2', NUH, 10356, 'NAL unit type codes'], ['7.4.2.2', NUH, 10535, 'pps_mixed_nalu_types_in_pic_flag']]; }
            return o;
          }) },
        { id: 'vt-nonvcl', title: 'non-VCL NAL unit — TemporalId · nuh_layer_id · 자리',
          lead: '7.4.2.2(TemporalId·`nuh_layer_id`), 7.4.2.4.3·7.4.2.4.4(자리), 3절(딸리는 VCL), 부록 B(`zero_byte`)를 유형마다 모았다.',
          columns: ['유형', 'TemporalId', '`nuh_layer_id`', '자리', '딸리는 VCL'],
          rows: [
            { cells: ['DCI', '0 (든 AU도 0)', '제약 없음', 'PH·첫 VCL 앞, 마지막 VCL 뒤에 오지 않음 · `zero_byte` 필수', '뒤'], refs: [['7.4.2.2', NUH, 10620, 'DCI_NUT'], ['7.4.2.2', NUH, 10335, 'DCI'], ['7.4.2.4.4', PUO, 10750, 'DCI NAL units']] },
            { cells: ['OPI', '0 (든 AU도 0)', '제약 없음', 'AU에 하나까지 · AUD 바로 뒤(없으면 AU의 처음) · IRAP 범위 VCL이 있는 AU에만 · `zero_byte` 필수', '뒤'], refs: [['7.4.2.4.3', AUO, 10694, 'OPI NAL unit'], ['7.4.3.2', OPIS, 10798, 'RSV_IRAP_11']] },
            { cells: ['VPS', '0 (든 AU도 0)', '제약 없음', 'PH·첫 VCL 앞 · `zero_byte` 필수', '뒤'], refs: [['7.4.2.2', NUH, 10620, 'VPS_NUT'], ['7.4.2.4.4', PUO, 10750, 'VPS NAL units']] },
            { cells: ['SPS', '0 (든 AU도 0)', 'VCL 이하(OLS 조건) · 독립 층이면 그 층', 'PH·첫 VCL 앞 · `zero_byte` 필수', '뒤'], refs: [['7.4.3.4', SPSS, 11118, 'spsLayerId'], ['7.4.3.4', SPSS, 11140, 'nuhLayerId']] },
            { cells: ['PPS', 'PU 이상', 'VCL 이하(OLS 조건)', 'PH·첫 VCL 앞 · `zero_byte` 필수', '뒤'], refs: [['7.4.2.2', NUH, 10628, 'PPS_NUT'], ['7.4.3.5', PPSS, 11681, 'ppsLayerId']] },
            { cells: ['접두 APS', 'PU 이상', 'VCL 이하(OLS 조건)', '첫 VCL 앞 · `zero_byte` 필수', '뒤'], refs: [['7.4.2.4.4', PUO, 10754, 'prefix APS'], ['7.4.3.6', APSS, 11957, 'apsLayerId']] },
            { cells: ['접미 APS', 'PU 이상', 'VCL 이하(OLS 조건)', '마지막 VCL 뒤 · `zero_byte` 필수', '앞'], refs: [['7.4.2.4.4', PUO, 10756, 'suffix APS'], ['B.2.2', B22, 41823, 'SUFFIX_APS_NUT']] },
            { cells: ['PH', 'PU와 같음', '딸린 VCL과 같음', 'PU에 0·1개, 첫 VCL 앞', '뒤'], refs: [['7.4.2.2', NUH, 10622, 'PH_NUT'], ['7.4.2.2', NUH, 10331, 'PH_NUT'], ['7.4.2.4.4', PUO, 10746, 'PH NAL unit']] },
            { cells: ['AUD', 'AU와 같음', '제약 없음', 'AU에 하나까지, AU의 첫 NAL unit', '뒤'], refs: [['7.4.2.2', NUH, 10626, 'AUD_NUT'], ['7.4.2.4.3', AUO, 10690, 'first NAL unit of the AU']] },
            { cells: ['EOS', '0', 'CVS에 있는 층', 'PU의 마지막(다른 EOS·EOB 빼고)', '앞'], refs: [['7.4.2.2', NUH, 10624, 'EOS_NUT'], ['7.4.2.2', NUH, 10333, 'EOS_NUT'], ['7.4.2.4.4', PUO, 10758, 'EOS NAL unit']] },
            { cells: ['EOB', '0', '제약 없음', 'AU에 하나까지, AU의 마지막', '앞'], refs: [['7.4.2.4.3', AUO, 10698, 'last NAL unit of the AU']] },
            { cells: ['접두 SEI', 'AU와 같음', '메시지에 따라(VclAssociatedSeiList면 딸린 VCL과 같음)', '마지막 VCL 뒤에 오지 않음', '뒤'], refs: [['7.4.2.2', NUH, 10626, 'PREFIX_SEI_NUT'], ['D.2.2', D22, 42982, 'VclAssociatedSeiList']] },
            { cells: ['접미 SEI', 'AU와 같음', '메시지에 따라', '첫 VCL 앞에 오지 않음', '앞'], refs: [['7.4.2.4.4', PUO, 10752, 'SUFFIX_SEI_NUT'], ['3', DEF, 705, 'SUFFIX_SEI_NUT']] },
            { cells: ['FD', 'AU와 같음', '딸린 VCL과 같음', '첫 VCL 앞에 오지 않음', '앞'], refs: [['7.4.2.2', NUH, 10331, 'FD_NUT'], ['7.4.2.4.4', PUO, 10752, 'FD_NUT']] }
          ] },
        { id: 'vt-aps', title: 'APS 종류 (Table 6)', lead: 'id 범위는 7.4.3.6의 문장에서 덧붙였다.',
          columns: ['aps_params_type', '이름', '파라미터', 'id 범위'],
          rows: TB.APS.map(function (a, k) {
            var o = { cells: [String(a[0]), '`' + a[1] + '`', a[2], a[1] === 'LMCS_APS' ? '0..3' : '0..7'] };
            if (k === 0) { o.refs = [['7.4.3.6', APSS, 11941, 'APS parameters type codes'], ['7.4.3.6', APSS, 11953, '0 to 7'], ['7.4.3.6', APSS, 11955, '0 to 3']]; }
            return o;
          }) },
        { id: 'vt-aud', title: 'aud_pic_type (Table 7)',
          columns: ['aud_pic_type', 'AU에 있을 수 있는 sh_slice_type'],
          rows: TB.AUD.map(function (a, k) {
            var o = { cells: [String(a[0]), a[1].join(', ')] };
            if (k === 0) { o.refs = [['7.4.3.10', AUDS, 12319, 'Interpretation of aud_pic_type']]; }
            return o;
          }) },
        { id: 'vt-sei', title: 'SEI payloadType — sei_payload( )의 갈래 (D.2.1)',
          lead: 'D.2.1 구문 표의 갈래를 옮겼다. 접두·접미 칸은 그 NAL unit 유형의 갈래에 그 값이 있는지다. 층 맞춤 칸은 D.2.2의 VclAssociatedSeiList, PU 반복 칸은 PicUnitRepConSeiList에 드는지다. 지속 범위(참고)는 Table D.1에 있는 것만 적었다.',
          columns: ['payloadType', '구문 구조', '접두', '접미', '정의 문서', '층 맞춤', 'PU 반복 ≤ 4', '지속 범위 (Table D.1)'],
          rows: (function () {
            var PERS = { 0: 0, 1: 1, 130: 2, 133: 3, 200: 4, 201: 5, 203: 6, 207: 7 };
            return TB.SEI.map(function (s, k) {
              var p = PERS[s[0]] !== undefined ? TB.SEI_PERSIST[PERS[s[0]]][1] : '';
              var o = { cells: [String(s[0]), '`' + s[1] + '`', s[2] ? '○' : '', s[3] ? '○' : '', seiSpec(s[4]), TB.VCL_ASSOC.indexOf(s[0]) >= 0 ? '○' : '', TB.PIC_REP.indexOf(s[0]) >= 0 ? '○' : '', p] };
              if (k === 0) { o.refs = [['D.2.1', D21, 42766, 'sei_payload'], ['D.2.2', D22, 42952, 'VclAssociatedSeiList'], ['D.2.2', D22, 42954, 'PicUnitRepConSeiList'], ['D.2.2', D22, 42937, 'Persistence scope of SEI messages']]; }
              return o;
            });
          })() },
        { id: 'vt-profiles', title: '프로필과 general_profile_idc (부록 A.3)',
          lead: '부록 A.3 각 절의 "Conformance of a bitstream to the … profile is indicated by `general_profile_idc` being equal to N" 문장에서 옮겼다.',
          columns: ['프로필', 'general_profile_idc'],
          rows: TB.PROFILES.map(function (p) { return { cells: [p[0], String(p[1])], refs: [profRef(p[2])] }; }) }
      ]
    },

    trace: {
      lead: '비트스트림 구조의 구문 요소와 유도 변수입니다. 위 단추로 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건(변수는 유도식), ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-nuh_layer_id`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'nal', label: '헤더' }, { id: 'rbsp', label: '바이트열' }, { id: 'ps', label: '파라미터 집합' },
        { id: 'ph', label: 'PH·SH' }, { id: 'layer', label: '층·OLS' }, { id: 'sei', label: 'AUD·SEI·PTL' }
      ],
      groups: [
        { title: 'NAL unit 헤더', items: [
          { id: 'forbidden_zero_bit', name: 'forbidden_zero_bit', where: '`nal_unit_header( )`', short: '늘 0', tags: ['nal'],
            syntax: { text: '헤더의 첫 bit, f(1).', refs: [['7.3.1.2', NHX, 2396, 'forbidden_zero_bit']] },
            semantics: { text: '0이어야 한다.', refs: [['7.4.2.2', NUH, 10323, 'forbidden_zero_bit']] },
            process: { text: '0이 아니면 비트스트림 오류다. B.4(참고)는 복호기가 이것을 바이트 정렬을 잃은 표시로 보고 다음 정렬 지점까지 데이터를 버릴 수 있다고 적는다.', refs: [['B.4', B4, 41871, 'forbidden_zero_bit']] } },
          { id: 'nuh_reserved_zero_bit', name: 'nuh_reserved_zero_bit', where: '`nal_unit_header( )`', short: '예약 bit — 0', tags: ['nal'],
            syntax: { text: 'u(1).', refs: [['7.3.1.2', NHX, 2397, 'nuh_reserved_zero_bit']] },
            semantics: { text: '이 판에서는 0이어야 한다. 1은 앞으로 쓸 값으로 남겨 두었다.', refs: [['7.4.2.2', NUH, 10325, 'in the future']] },
            process: { text: '복호기는 1인 NAL unit을 지우고 버린다.', refs: [['7.4.2.2', NUH, 10325, 'remove from the bitstream and discard']] } },
          { id: 'nuh_layer_id', name: 'nuh_layer_id', where: '`nal_unit_header( )`', short: '층 id (0..55)', tags: ['nal', 'layer'],
            syntax: { text: 'u(6).', refs: [['7.3.1.2', NHX, 2398, 'nuh_layer_id']] },
            semantics: { text: 'VCL NAL unit이 속한 층, non-VCL NAL unit이 적용되는 층의 id. 0..55이고 그보다 큰 값의 NAL unit은 복호기가 무시한다. 한 부호화 그림의 VCL은 같은 값이고 그것이 그림·PU의 값이다.', refs: [['7.4.2.2', NUH, 10327, 'range of 0 to 55'], ['7.4.2.2', NUH, 10329, 'same for all VCL NAL units']] },
            process: { text: 'AU의 첫 VCL 판정(앞 그림 이하이면 새 AU), GeneralLayerIdx(식 29), C.6 3단계(LayerIdInOls에 없는 층 지움).', refs: [['7.4.2.4.3', AUO, 10702, 'nuh_layer_id'], ['7.4.3.3', VPSS, 10872, '(29)'], ['C.6', C6, 42549, 'nuh_layer_id']] } },
          { id: 'nal_unit_type', name: 'nal_unit_type', where: '`nal_unit_header( )`', short: 'NAL unit 유형 (Table 5)', tags: ['nal'],
            syntax: { text: 'u(5).', refs: [['7.3.1.2', NHX, 2399, 'nal_unit_type']] },
            semantics: { text: 'NAL unit에 든 RBSP 구조의 종류(Table 5). 예약 값이면 복호기가 내용을 무시하고, 28..31은 복호 과정에 영향을 주지 않는다.', refs: [['7.4.2.2', NUH, 10337, 'type of RBSP data structure'], ['7.4.2.2', NUH, 10339, 'UNSPEC_28..UNSPEC_31'], ['7.4.2.2', NUH, 10343, 'reserved values']] },
            process: { text: 'AU를 여는 유형(7.4.2.4.3), 부록 B의 `zero_byte` 조건, C.6 4단계가 지울 수 있는 유형.', refs: [['7.4.2.4.3', AUO, 10708, 'firstVclNalUnitInAu'], ['B.2.2', B22, 41823, 'nal_unit_type'], ['C.6', C6, 42553, 'TRAIL_NUT']] } },
          { id: 'nuh_temporal_id_plus1', name: 'nuh_temporal_id_plus1', where: '`nal_unit_header( )`', short: 'TemporalId + 1', tags: ['nal'],
            syntax: { text: 'u(3).', refs: [['7.3.1.2', NHX, 2400, 'nuh_temporal_id_plus1']] },
            semantics: { text: '값 − 1이 TemporalId. 0이면 안 된다.', refs: [['7.4.2.2', NUH, 10604, 'nuh_temporal_id_plus1'], ['7.4.2.2', NUH, 10606, 'shall not be equal to 0']] },
            process: { text: 'TemporalId(식 27).', refs: [['7.4.2.2', NUH, 10610, '(27)']] } },
          { id: 'TemporalId', name: 'TemporalId', kind: 'var', where: '7.4.2.2', short: 'NAL unit의 시간 계층', tags: ['nal', 'layer'],
            derive: { text: 'TemporalId = `nuh_temporal_id_plus1` − 1(식 27).', refs: [['7.4.2.2', NUH, 10610, '(27)']] },
            semantics: { text: 'IDR_W_RADL..RSV_IRAP_11은 0, 한 AU의 VCL은 같은 값, non-VCL은 유형마다 제약(DCI·OPI·VPS·SPS·EOS·EOB는 0 등).', refs: [['7.4.2.2', NUH, 10612, 'TemporalId shall be equal to 0'], ['7.4.2.2', NUH, 10616, 'same for all VCL NAL units of an AU'], ['7.4.2.2', NUH, 10620, 'DCI_NUT']] },
            process: { text: '복호할 비트스트림에 Htid보다 큰 값이 없다(8.1.1), C.6 2단계(tIdTarget 초과 지움), PPS·APS 가용성 조건.', refs: [['8.1.1', GDP, 15161, 'Htid'], ['C.6', C6, 42547, 'TemporalId greater than tIdTarget'], ['7.4.3.5', PPSS, 11667, 'TemporalId']] } }
        ] },
        { title: 'RBSP · 바이트열', items: [
          { id: 'NumBytesInNalUnit', name: 'NumBytesInNalUnit', kind: 'var', where: '7.4.2.1', short: 'NAL unit 크기 (바이트)', tags: ['rbsp'],
            derive: { text: '바깥이 정한다 — 바이트열이면 B.3 3단계가 다음 0x000000·0x000001 앞까지로 정한다.', refs: [['7.4.2.1', NUS, 10271, 'demarcation'], ['B.3', B3, 41845, 'NumBytesInNalUnit']] },
            semantics: { text: 'NAL unit의 바이트 수. 복호에 필요하다.', refs: [['7.4.2.1', NUS, 10271, 'NumBytesInNalUnit']] },
            process: { text: '`nal_unit( )` 고리의 끝, 그림의 VCL 바이트 합 NumBytesInPicVclNalUnits(bin 수 한도).', refs: [['7.3.1.1', NSX, 2381, 'NumBytesInNalUnit'], ['7.4.3.15', TRLS, 12354, 'NumBytesInPicVclNalUnits']] } },
          { id: 'emulation_prevention_three_byte', name: 'emulation_prevention_three_byte', where: '`nal_unit( )`', short: '0x03 — 버림', tags: ['rbsp'],
            syntax: { text: 'i + 2 < NumBytesInNalUnit이고 다음 세 바이트가 0x000003일 때, `rbsp_byte` 둘 뒤에 f(8).', refs: [['7.3.1.1', NSX, 2382, '0x000003'], ['7.3.1.1', NSX, 2386, 'emulation_prevention_three_byte']] },
            semantics: { text: '0x03이고 복호 과정이 버린다.', refs: [['7.4.2.1', NUS, 10299, 'emulation_prevention_three_byte']] },
            process: { text: 'SEI의 payloadSize는 RBSP 바이트라 이 바이트를 세지 않고, 슬라이스 엔트리 포인트 오프셋은 슬라이스 데이터 안의 이 바이트를 센다.', refs: [['7.4.7', SEIMS, 13261, 'emulation prevention bytes'], ['7.4.8', SHS, 13639, 'emulation prevention bytes']] } },
          { id: 'rbsp_stop_one_bit', name: 'rbsp_stop_one_bit', where: '`rbsp_trailing_bits( )`', short: 'RBSP 끝 표시 1', tags: ['rbsp'],
            syntax: { text: 'f(1). 뒤로 바이트 경계까지 `rbsp_alignment_zero_bit`.', refs: [['7.3.2.16', RTB, 5188, 'rbsp_stop_one_bit'], ['7.3.2.16', RTB, 5190, 'rbsp_alignment_zero_bit']] },
            semantics: { text: '1이어야 한다. RBSP의 마지막 1 bit라 끝에서부터 찾으면 SODB의 끝을 안다.', refs: [['7.4.3.16', RTBS, 12373, 'rbsp_stop_one_bit'], ['7.4.2.1', NUS, 10297, 'rbsp_stop_one_bit']] },
            process: { text: '`more_rbsp_data( )`는 이 bit 앞에 데이터가 더 있는지로 정한다.', refs: [['7.2', FN, 2328, 'rbsp_stop_one_bit']] } },
          { id: 'rbsp_cabac_zero_word', name: 'rbsp_cabac_zero_word', where: '`rbsp_slice_trailing_bits( )`', short: '슬라이스 끝 0x0000', tags: ['rbsp'],
            syntax: { text: '`rbsp_trailing_bits( )` 뒤, `more_rbsp_trailing_data( )`가 참인 동안 f(16).', refs: [['7.3.2.15', TRL, 5179, 'more_rbsp_trailing_data'], ['7.3.2.15', TRL, 5180, 'rbsp_cabac_zero_word']] },
            semantics: { text: '바이트 경계의 0x0000 두 바이트.', refs: [['7.4.3.15', TRLS, 12352, 'rbsp_cabac_zero_word']] },
            process: { text: '그림의 bin 수 한도(A.4.1 8번)를 맞추려고 덧붙일 수 있다(NOTE 3). RBSP가 이것으로 끝나면 부호화기는 NAL unit 끝에 0x03을 덧붙인다(7.4.2.3).', refs: [['A.4.1', A41, 40981, 'BinCountsInPicNalUnits'], ['A.4.1', A41, 40985, 'maximum number of bins'], ['7.4.2.3', ENC, 10654, 'rbsp_cabac_zero_word']] } },
          { id: 'zero_byte', name: 'zero_byte', where: '`byte_stream_nal_unit( )`', short: 'start code 앞 0x00', tags: ['rbsp'],
            syntax: { text: '다음 세 바이트가 0x000001이 아니면(곧 0x00000001이면) f(8).', refs: [['B.2.1', B21, 41780, '!= 0x000001'], ['B.2.1', B21, 41784, 'zero_byte']] },
            semantics: { text: '0x00 한 바이트. DCI·OPI·VPS·SPS·PPS·접두/접미 APS NAL unit과 AU의 첫 NAL unit 앞에는 꼭 있다.', refs: [['B.2.2', B22, 41819, 'zero_byte'], ['B.2.2', B22, 41823, 'DCI_NUT'], ['B.2.2', B22, 41825, 'first NAL unit of an AU']] },
            process: { text: 'B.3 1단계 — 다음 네 바이트가 0x00000001이면 버린다.', refs: [['B.3', B3, 41841, 'zero_byte']] } },
          { id: 'start_code_prefix_one_3bytes', name: 'start_code_prefix_one_3bytes', where: '`byte_stream_nal_unit( )`', short: 'start code 0x000001', tags: ['rbsp'],
            syntax: { text: 'f(24).', refs: [['B.2.1', B21, 41788, 'start_code_prefix_one_3bytes']] },
            semantics: { text: '0x000001 세 바이트. start code prefix라 부른다.', refs: [['B.2.2', B22, 41827, 'start code prefix'], ['3', DEF, 995, 'start code prefix']] },
            process: { text: 'B.3 2단계가 버리고, 그 뒤가 NAL unit의 시작이다.', refs: [['B.3', B3, 41843, 'start_code_prefix_one_3bytes']] } },
          { id: 'trailing_zero_8bits', name: 'trailing_zero_8bits', where: '`byte_stream_nal_unit( )`', short: 'NAL unit 뒤 0x00 (· `leading_zero_8bits`)', tags: ['rbsp'],
            syntax: { text: '`nal_unit( )` 뒤, 바이트열이 이어지고 다음 셋·넷 바이트가 start code가 아닌 동안 f(8). 첫 바이트열 NAL unit 앞의 0x00은 `leading_zero_8bits`.', refs: [['B.2.1', B21, 41796, 'more_data_in_byte_stream'], ['B.2.1', B21, 41801, 'trailing_zero_8bits'], ['B.2.1', B21, 41776, 'leading_zero_8bits']] },
            semantics: { text: '0x00. 0x00000001 앞의 0x00들은 앞 NAL unit의 이것으로 읽힌다 — 그래서 `leading_zero_8bits`는 첫 NAL unit에만 있다.', refs: [['B.2.2', B22, 41829, 'trailing_zero_8bits'], ['B.2.2', B22, 41817, 'NOTE']] },
            process: { text: 'B.3 5단계가 버린다. HRD Type II 비트스트림에는 든다.', refs: [['B.3', B3, 41855, 'trailing_zero_8bits'], ['C.1', C1, 41888, 'trailing_zero_8bits']] } }
        ] },
        { title: '파라미터 집합 id', items: [
          { id: 'vps_video_parameter_set_id', name: 'vps_video_parameter_set_id', where: 'VPS', short: 'VPS id (0보다 큼)', tags: ['ps'],
            syntax: { text: 'VPS의 첫 구문 요소, u(4).', refs: [['7.3.2.3', VPSX, 2453, 'vps_video_parameter_set_id']] },
            semantics: { text: '0보다 크다. 층과 상관없이 하나의 값 공간이고, 같은 id면 한 CVS 안에서 내용이 같다.', refs: [['7.4.3.3', VPSS, 10826, 'greater than 0'], ['7.4.3.3', VPSS, 10828, 'same value space'], ['7.4.3.3', VPSS, 10824, 'same content']] },
            process: { text: 'SPS의 `sps_video_parameter_set_id`가 가리킨다 — PH·슬라이스 자리 앞의 그 id인 가장 가까운 VPS.', refs: [['7.4.3.4', SPSS, 11122, 'vps_video_parameter_set_id'], ['7.4.3.3', VPSS, 10822, 'previous VPS RBSP']] } },
          { id: 'sps_video_parameter_set_id', name: 'sps_video_parameter_set_id', where: 'SPS', short: 'SPS가 가리키는 VPS (0 = 없음)', tags: ['ps', 'layer'],
            syntax: { text: 'SPS의 둘째 구문 요소, u(4).', refs: [['7.3.2.4', SPSX, 2836, 'sps_video_parameter_set_id']] },
            semantics: { text: '0보다 크면 VPS id. 0이면 VPS를 참조하지 않고 CVS는 층 하나이며 `vps_max_layers_minus1` = 0, TotalNumOlss = 1 등으로 추론한다. 한 CVS의 CLVS가 참조하는 SPS는 이 값이 같다.', refs: [['7.4.3.4', SPSS, 11122, 'greater than 0'], ['7.4.3.4', SPSS, 11128, 'vps_max_layers_minus1'], ['7.4.3.4', SPSS, 11130, 'only one layer'], ['7.4.3.4', SPSS, 11142, 'same in all SPSs']] },
            process: { text: '다층 구문의 조건(예: `sps_inter_layer_prediction_enabled_flag`), VPS를 찾는 사슬의 마지막 고리.', refs: [['7.3.2.4', SPSX, 3351, 'sps_video_parameter_set_id'], ['7.4.3.3', VPSS, 10818, 'sps_video_parameter_set_id']] } },
          { id: 'pps_seq_parameter_set_id', name: 'pps_seq_parameter_set_id', where: 'PPS', short: 'PPS가 가리키는 SPS (0..15)', tags: ['ps'],
            syntax: { text: 'PPS의 둘째 구문 요소, u(4).', refs: [['7.3.2.5', PPSX, 3860, 'pps_seq_parameter_set_id']] },
            semantics: { text: '0..15. 한 CLVS의 그림이 참조하는 PPS는 이 값이 같다.', refs: [['7.4.3.5', PPSS, 11685, '0 to 15']] },
            process: { text: '그 SPS를 PH·슬라이스 자리 앞에서 찾는다.', refs: [['7.4.3.4', SPSS, 11106, 'pps_seq_parameter_set_id'], ['7.4.3.4', SPSS, 11110, 'previous SPS RBSP']] } },
          { id: 'ph_pic_parameter_set_id', name: 'ph_pic_parameter_set_id', where: 'PH', short: 'PH가 쓰는 PPS (0..63)', tags: ['ps', 'ph'],
            syntax: { text: 'ue(v).', refs: [['7.3.2.8', PHX, 4447, 'ph_pic_parameter_set_id']] },
            semantics: { text: '쓰는 PPS의 `pps_pic_parameter_set_id`. 0..63.', refs: [['7.4.3.8', PHS, 11995, '0 to 63']] },
            process: { text: '사슬의 시작 — 그 id의 PPS를 PH(또는 PH를 품은 슬라이스) 자리 앞에서 찾는다.', refs: [['7.4.3.5', PPSS, 11669, 'ph_pic_parameter_set_id'], ['7.4.3.5', PPSS, 11673, 'previous PPS RBSP']] } },
          { id: 'aps_params_type', name: 'aps_params_type', where: 'APS', short: 'APS 종류 (Table 6)', tags: ['ps'],
            syntax: { text: 'APS의 첫 구문 요소, u(3).', refs: [['7.3.2.6', APSX, 4381, 'aps_params_type']] },
            semantics: { text: '0 ALF, 1 LMCS, 2 SCALING. 그 밖은 예약 — 복호기는 그 APS를 무시. 종류마다 id 값 공간이 따로다.', refs: [['7.4.3.6', APSS, 11939, 'reserved'], ['7.4.3.6', APSS, 11949, 'separate values spaces']] },
            process: { text: 'APS 구문의 갈래(`alf_data( )`·`lmcs_data( )`·`scaling_list_data( )`), 참조를 찾는 열쇠의 하나.', refs: [['7.3.2.6', APSX, 4384, 'ALF_APS'], ['7.4.3.6', APSS, 11933, 'aps_params_type']] } },
          { id: 'aps_adaptation_parameter_set_id', name: 'aps_adaptation_parameter_set_id', where: 'APS', short: 'APS id', tags: ['ps'],
            syntax: { text: 'u(5).', refs: [['7.3.2.6', APSX, 4382, 'aps_adaptation_parameter_set_id']] },
            semantics: { text: 'ALF·SCALING은 0..7, LMCS는 0..3. 한 PU 안에서 같은 `nal_unit_type`·id·종류면 내용이 같다.', refs: [['7.4.3.6', APSS, 11953, '0 to 7'], ['7.4.3.6', APSS, 11955, '0 to 3'], ['7.4.3.6', APSS, 11935, 'within a PU']] },
            process: { text: 'PH·슬라이스 헤더의 `ph_alf_aps_id_luma`·`sh_alf_aps_id_luma` 등이 슬라이스 자리 앞의 같은 id·종류 APS를 가리킨다.', refs: [['7.4.3.6', APSS, 11919, 'ph_alf_aps_id_luma'], ['7.4.3.6', APSS, 11925, 'sh_alf_aps_id_luma'], ['7.4.3.6', APSS, 11933, 'previous APS RBSP']] } }
        ] },
        { title: 'PH · 슬라이스 헤더', items: [
          { id: 'sh_picture_header_in_slice_header_flag', name: 'sh_picture_header_in_slice_header_flag', where: '슬라이스 헤더', short: 'PH 구조를 슬라이스 헤더에', tags: ['ph'],
            syntax: { text: '슬라이스 헤더의 첫 bit, u(1). 1이면 `picture_header_structure( )`가 뒤따른다.', refs: [['7.3.7', SH, 5752, 'sh_picture_header_in_slice_header_flag'], ['7.3.7', SH, 5760, 'picture_header_structure']] },
            semantics: { text: 'CLVS의 모든 슬라이스에서 같다. 1이면 CLVS에 PH NAL unit이 없고, 0이면 PU에 PH NAL unit이 있다. 서브픽처 정보·래스터 스캔 슬라이스·PPS의 PH 정보 플래그 가운데 하나라도 있으면 0이어야 한다.', refs: [['7.4.8', SHS, 13273, 'same in all coded slices in a CLVS'], ['7.4.8', SHS, 13275, 'PH_NUT'], ['7.4.8', SHS, 13277, 'PH NAL unit'], ['7.4.8', SHS, 13279, 'shall be equal to 0']] },
            process: { text: '그림의 첫 VCL 판정(7.4.2.4.4), APS 참조의 조건.', refs: [['7.4.2.4.4', PUO, 10742, 'sh_picture_header_in_slice_header_flag'], ['7.4.3.6', APSS, 11927, 'sh_picture_header_in_slice_header_flag']] } },
          { id: 'pps_rpl_info_in_ph_flag', name: 'pps_rpl_info_in_ph_flag', where: 'PPS', short: 'RPL 정보를 PH에', tags: ['ph', 'ps'],
            syntax: { text: '`pps_no_pic_partition_flag` = 0일 때 u(1).', refs: [['7.3.2.5', PPSX, 4309, 'pps_no_pic_partition_flag'], ['7.3.2.5', PPSX, 4313, 'pps_rpl_info_in_ph_flag']] },
            semantics: { text: '1이면 RPL 정보가 PH 구조에 있고 PH를 품지 않은 슬라이스 헤더에는 없다. 0이면 PH에 없고 슬라이스 헤더에 있을 수 있다. 없으면 0.', refs: [['7.4.3.5', PPSS, 11897, 'pps_rpl_info_in_ph_flag']] },
            process: { text: 'PH의 `ref_pic_lists( )` 유무, 슬라이스 헤더에 PH를 넣지 못하는 조건, IDR에서 8.3.4를 부르는 조건.', refs: [['7.3.2.8', PHX, 4687, 'ref_pic_lists'], ['7.4.8', SHS, 13285, 'pps_rpl_info_in_ph_flag'], ['8.1.2', DPC, 15197, 'pps_rpl_info_in_ph_flag']] } },
          { id: 'sh_slice_address', name: 'sh_slice_address', where: '슬라이스 헤더', short: '슬라이스 주소', tags: ['ph'],
            syntax: { text: '(직사각 모드이고 서브픽처 안 슬라이스가 둘 이상) 또는 (래스터 스캔이고 그림의 타일이 둘 이상)일 때 u(v).', refs: [['7.3.7', SH, 5772, 'pps_rect_slice_flag'], ['7.3.7', SH, 5777, 'sh_slice_address']] },
            semantics: { text: '없으면 0. 래스터 스캔이면 첫 타일의 래스터 스캔 타일 인덱스(Ceil( Log2( NumTilesInPic ) ) bit), 직사각이면 서브픽처 안 슬라이스 인덱스. 한 그림 안에서 슬라이스마다 다르다(서브픽처 정보와 직사각 모드면 `sh_subpic_id`와의 짝으로).', refs: [['7.4.8', SHS, 13289, 'inferred to be equal to 0'], ['7.4.8', SHS, 13295, 'NumTilesInPic'], ['7.4.8', SHS, 13301, 'SubpicLevelSliceIdx'], ['7.4.8', SHS, 13309, 'sh_slice_address'], ['7.4.8', SHS, 13311, 'sh_subpic_id']] },
            process: { text: '그림 안 VCL NAL unit의 차례(7.4.2.4.5).', refs: [['7.4.2.4.5', VCO, 10764, 'sh_slice_address']] } }
        ] },
        { title: '층 · OLS · 동작점', items: [
          { id: 'vps_max_layers_minus1', name: 'vps_max_layers_minus1', where: 'VPS', short: '층 수 − 1', tags: ['layer'],
            syntax: { text: 'u(6).', refs: [['7.3.2.3', VPSX, 2457, 'vps_max_layers_minus1']] },
            semantics: { text: '값 + 1이 VPS가 정한 층 수 — 그 VPS를 참조하는 CVS의 최대 층 수.', refs: [['7.4.3.3', VPSS, 10830, 'vps_max_layers_minus1']] },
            process: { text: '0보다 크면 IRAP·GDR AU마다 AUD가 하나, 0이면 `vps_each_layer_is_an_ols_flag` = 1로 추론.', refs: [['7.4.2.4.3', AUO, 10692, 'vps_max_layers_minus1'], ['7.4.3.3', VPSS, 10879, 'vps_max_layers_minus1']] } },
          { id: 'vps_layer_id', name: 'vps_layer_id', where: 'VPS', short: '층 i의 `nuh_layer_id`', tags: ['layer'],
            syntax: { text: '층마다 u(6).', refs: [['7.3.2.3', VPSX, 2485, 'vps_layer_id']] },
            semantics: { text: '층 i의 `nuh_layer_id`. m < n이면 `vps_layer_id`[ m ] < `vps_layer_id`[ n ].', refs: [['7.4.3.3', VPSS, 10838, 'vps_layer_id']] },
            process: { text: 'GeneralLayerIdx[ `vps_layer_id`[ i ] ] = i(식 29), LayerIdInOls·OutputLayerIdInOls의 값.', refs: [['7.4.3.3', VPSS, 10872, '(29)'], ['7.4.3.3', VPSS, 10912, 'vps_layer_id']] } },
          { id: 'vps_independent_layer_flag', name: 'vps_independent_layer_flag', where: 'VPS', short: '층 사이 예측을 안 씀', tags: ['layer'],
            syntax: { text: 'i > 0이고 `vps_all_independent_layers_flag` = 0일 때 u(1).', refs: [['7.3.2.3', VPSX, 2493, 'vps_independent_layer_flag']] },
            semantics: { text: '1이면 층 i는 층 사이 예측을 쓰지 않고, 0이면 쓸 수 있으며 `vps_direct_ref_layer_flag`[ i ][ j ]가 있다. 없으면 1.', refs: [['7.4.3.3', VPSS, 10840, 'vps_independent_layer_flag']] },
            process: { text: 'OLS의 가장 낮은 층은 독립 층, 독립 층의 CLVS가 참조하는 SPS는 그 층 id, 독립 층 STSA는 TemporalId > 0.', refs: [['7.4.3.3', VPSS, 11011, 'vps_independent_layer_flag'], ['7.4.3.4', SPSS, 11140, 'vps_independent_layer_flag'], ['7.4.2.2', NUH, 10614, 'vps_independent_layer_flag']] } },
          { id: 'vps_direct_ref_layer_flag', name: 'vps_direct_ref_layer_flag', where: 'VPS', short: '층 j가 층 i의 직접 참조 층', tags: ['layer'],
            syntax: { text: '독립이 아닌 층 i의 j < i마다 u(1).', refs: [['7.3.2.3', VPSX, 2509, 'vps_direct_ref_layer_flag']] },
            semantics: { text: '없으면 0. 독립이 아닌 층은 1인 j가 하나 이상 있다.', refs: [['7.4.3.3', VPSS, 10844, 'vps_direct_ref_layer_flag']] },
            process: { text: '식 28(dependencyFlag → DirectRefLayerIdx·ReferenceLayerIdx·LayerUsedAsRefLayerFlag), 모드 2 OLS의 참조 층 포함, NumSubLayersInLayerInOLS.', refs: [['7.4.3.3', VPSS, 10850, 'vps_direct_ref_layer_flag'], ['7.4.3.3', VPSS, 10858, '(28)'], ['7.4.3.3', VPSS, 10965, 'ReferenceLayerIdx']] } },
          { id: 'vps_max_tid_il_ref_pics_plus1', name: 'vps_max_tid_il_ref_pics_plus1', where: 'VPS', short: '층 사이 참조의 TemporalId 한도 + 1', tags: ['layer'],
            syntax: { text: '`vps_max_tid_ref_present_flag`[ i ]와 `vps_direct_ref_layer_flag`[ i ][ j ]가 1일 때 u(3).', refs: [['7.3.2.3', VPSX, 2517, 'vps_max_tid_il_ref_pics_plus1']] },
            semantics: { text: '0이면 층 j의 IRAP도 `ph_recovery_poc_cnt` 0인 GDR도 아닌 그림은 층 i의 ILRP가 아니다. 0보다 크면 층 i를 복호할 때 TemporalId가 값 − 1보다 큰 층 j의 그림은 ILRP로 쓰이지 않고 그런 APS는 참조되지 않는다. 없으면 `vps_max_sublayers_minus1` + 1.', refs: [['7.4.3.3', VPSS, 10877, 'vps_max_tid_il_ref_pics_plus1']] },
            process: { text: 'NumSubLayersInLayerInOLS(식 32의 maxSublayerNeeded), ILRP 조건(8.3.2), 혼합 NAL 유형 그림의 `nal_unit_type` 제약.', refs: [['7.4.3.3', VPSS, 10932, 'maxSublayerNeeded'], ['8.3.2', RPLC, 15480, 'vps_max_tid_il_ref_pics_plus1'], ['7.4.2.2', NUH, 10562, 'vps_max_tid_il_ref_pics_plus1']] } },
          { id: 'vps_each_layer_is_an_ols_flag', name: 'vps_each_layer_is_an_ols_flag', where: 'VPS', short: '층마다 OLS 하나', tags: ['layer'],
            syntax: { text: '층이 둘 이상이고 `vps_all_independent_layers_flag` = 1일 때 u(1).', refs: [['7.3.2.3', VPSX, 2545, 'vps_each_layer_is_an_ols_flag']] },
            semantics: { text: '1이면 OLS마다 층 하나이고 그 층이 출력. 층이 하나면 1로, `vps_all_independent_layers_flag`가 0이면 0으로 추론.', refs: [['7.4.3.3', VPSS, 10879, 'vps_each_layer_is_an_ols_flag']] },
            process: { text: 'olsModeIdc = 4(식 30), VpsNumDpbParams = 0(식 34).', refs: [['7.4.3.3', VPSS, 10896, '(30)'], ['7.4.3.3', VPSS, 11040, '(34)']] } },
          { id: 'vps_ols_mode_idc', name: 'vps_ols_mode_idc', where: 'VPS', short: 'OLS 모드 0·1·2', tags: ['layer'],
            syntax: { text: '`vps_each_layer_is_an_ols_flag` = 0이고 `vps_all_independent_layers_flag` = 0일 때 u(2).', refs: [['7.3.2.3', VPSX, 2557, 'vps_ols_mode_idc']] },
            semantics: { text: '0 — OLS i는 층 0..i, 가장 높은 층만 출력. 1 — 모두 출력. 2 — OLS 수와 출력 층을 적음. 3은 예약. 모든 층이 독립인데 층마다 OLS가 아니면 2로 추론.', refs: [['7.4.3.3', VPSS, 10881, 'equal to 0'], ['7.4.3.3', VPSS, 10883, 'equal to 1'], ['7.4.3.3', VPSS, 10885, 'equal to 2'], ['7.4.3.3', VPSS, 10887, 'value 3'], ['7.4.3.3', VPSS, 10889, 'inferred to be equal to 2']] },
            process: { text: '식 30~33.', refs: [['7.4.3.3', VPSS, 10896, '(30)'], ['7.4.3.3', VPSS, 10903, '(31)'], ['7.4.3.3', VPSS, 10952, '(32)'], ['7.4.3.3', VPSS, 10992, '(33)']] } },
          { id: 'TotalNumOlss', name: 'TotalNumOlss', kind: 'var', where: '7.4.3.3', short: 'OLS 수', tags: ['layer'],
            derive: { text: 'olsModeIdc가 4·0·1이면 `vps_max_layers_minus1` + 1, 2면 `vps_num_output_layer_sets_minus2` + 2(식 31).', refs: [['7.4.3.3', VPSS, 10903, '(31)']] },
            semantics: { text: 'VPS가 정한 OLS의 수.', refs: [['7.4.3.3', VPSS, 10900, 'TotalNumOlss']] },
            process: { text: '`vps_ols_ptl_idx` 고리, `vps_num_ptls_minus1` < TotalNumOlss, HRD가 검사할 OLS 범위.', refs: [['7.3.2.3', VPSX, 2639, 'TotalNumOlss'], ['7.4.3.3', VPSS, 11015, 'TotalNumOlss'], ['C.1', C1, 41900, 'TotalNumOlss']] } },
          { id: 'LayerIdInOls', name: 'NumLayersInOls · LayerIdInOls', kind: 'var', where: '7.4.3.3', short: 'OLS의 층 목록', tags: ['layer'],
            derive: { text: '식 33 — 층마다 OLS면 층 i 하나, 모드 0·1이면 층 0..i, 모드 2면 출력 층과 그 참조 층.', refs: [['7.4.3.3', VPSS, 10992, '(33)'], ['7.4.3.3', VPSS, 10994, 'NumLayersInOls'], ['7.4.3.3', VPSS, 10999, 'layerIncludedInOlsFlag']] },
            semantics: { text: 'OLS i의 층 수와 j번째 층의 `nuh_layer_id`. OLS 0은 가장 낮은 층 하나(NOTE 1).', refs: [['7.4.3.3', VPSS, 10984, 'LayerIdInOls'], ['7.4.3.3', VPSS, 11009, 'contains only the lowest layer']] },
            process: { text: 'C.6 3단계(목록에 없는 층을 지움), 기본 TargetOlsIdx(층 수가 가장 많은 OLS), 다층 OLS의 DPB·HRD 구조 고르기.', refs: [['C.6', C6, 42549, 'LayerIdInOls'], ['8.1.1', GDP, 15133, 'largest number of layers'], ['C.1', C1, 41930, 'NumLayersInOls']] } },
          { id: 'NumSubLayersInLayerInOLS', name: 'NumSubLayersInLayerInOLS', kind: 'var', where: '7.4.3.3', short: 'OLS 안 층마다 남는 sublayer 수', tags: ['layer'],
            derive: { text: '식 32 — 출력 층은 `vps_ptl_max_tid` + 1, 출력 아닌 참조 층은 직접 참조하는 위 층의 값과 `vps_max_tid_il_ref_pics_plus1`의 작은 쪽 가운데 가장 큰 값.', refs: [['7.4.3.3', VPSS, 10913, 'NumSubLayersInLayerInOLS'], ['7.4.3.3', VPSS, 10932, 'maxSublayerNeeded'], ['7.4.3.3', VPSS, 10959, 'NumSubLayersInLayerInOLS'], ['7.4.3.3', VPSS, 10972, 'maxSublayerNeeded']] },
            semantics: { text: 'i번째 OLS의 j번째 층의 sublayer 수.', check: '설명은 "OLS 안 j번째 층"인데 식 32의 모드 2 갈래와 C.6은 VPS의 층 번호로 쓰고, 층마다 OLS인 갈래는 [ i ][ 0 ]에 둔다', refs: [['7.4.3.3', VPSS, 10909, 'NumSubLayersInLayerInOLS']] },
            process: { text: 'C.6 4단계 — TemporalId가 이 값 이상인 TRAIL·STSA·RADL·RASL·(`ph_recovery_poc_cnt` > 0인) GDR 그림과 APS를 지운다. D.2.2의 SEI 내용 같음 조건.', refs: [['C.6', C6, 42555, 'NumSubLayersInLayerInOLS'], ['D.2.2', D22, 42994, 'NumSubLayersInLayerInOLS']] } },
          { id: 'opi_ols_idx', name: 'opi_ols_idx', where: 'OPI', short: 'OPI가 알리는 OLS', tags: ['layer'],
            syntax: { text: '`opi_ols_info_present_flag` = 1일 때 ue(v).', refs: [['7.3.2.2', OPIX, 2429, 'opi_ols_idx']] },
            semantics: { text: '이 CVS부터 다음에 `opi_ols_idx`를 주는 CVS 앞까지, 그 OLS에 든 층 말고는 없다.', refs: [['7.4.3.2', OPIS, 10804, 'opi_ols_idx']] },
            process: { text: '외부 수단이 없을 때 TargetOlsIdx가 된다(8.1.1). C.6 6단계는 targetOlsIdx로 고쳐 쓴다.', refs: [['8.1.1', GDP, 15131, 'opi_ols_idx'], ['C.6', C6, 42559, 'opi_ols_idx']] } },
          { id: 'opi_htid_plus1', name: 'opi_htid_plus1', where: 'OPI', short: 'OPI가 알리는 Htid + 1', tags: ['layer'],
            syntax: { text: '`opi_htid_info_present_flag` = 1일 때 u(3).', refs: [['7.3.2.2', OPIX, 2431, 'opi_htid_plus1']] },
            semantics: { text: '0이면 그 범위의 그림이 모두 IRAP 또는 `ph_recovery_poc_cnt` 0인 GDR, 0보다 크면 TemporalId가 그 값보다 작다.', refs: [['7.4.3.2', OPIS, 10806, 'opi_htid_plus1']] },
            process: { text: 'Htid = ( `opi_htid_plus1` > 0 ) ? 값 − 1 : 0(8.1.1). C.6 6단계는 tIdTarget + 1로 고쳐 쓴다.', refs: [['8.1.1', GDP, 15149, 'opi_htid_plus1'], ['C.6', C6, 42559, 'tIdTarget + 1']] } },
          { id: 'TargetOlsIdx', name: 'TargetOlsIdx', kind: 'var', where: '8.1.1', short: '목표 OLS', tags: ['layer'],
            derive: { text: '첫 AU: 외부 수단 → `opi_ols_idx` → 층 수가 가장 많은 OLS들 가운데 출력 층이 가장 많은 것의 가장 낮은 번호. 뒤 CVS의 첫 AU: 외부 수단 → `opi_ols_idx`.', refs: [['8.1.1', GDP, 15129, 'TargetOlsIdx'], ['8.1.1', GDP, 15131, 'opi_ols_idx'], ['8.1.1', GDP, 15133, 'largest number of output layers'], ['8.1.1', GDP, 15141, 'opi_ols_idx']] },
            semantics: { text: '복호할 목표 OLS의 인덱스.', refs: [['8.1.1', GDP, 15125, 'TargetOlsIdx']] },
            process: { text: 'PictureOutputFlag(출력 층이 아니면 0), HRD 파라미터 고르기, 부록 A의 동작점 PTL.', refs: [['8.1.2', DPC, 15207, 'OutputLayerIdInOls'], ['C.1', C1, 41930, 'TargetOlsIdx'], ['A.1', A1, 40609, 'TargetOlsIdx']] } },
          { id: 'Htid', name: 'Htid', kind: 'var', where: '8.1.1', short: '복호할 가장 높은 TemporalId', tags: ['layer'],
            derive: { text: '첫 AU: 외부 수단 → `opi_htid_plus1` → `vps_ptl_max_tid`[ `vps_ols_ptl_idx`[ TargetOlsIdx ] ]. 뒤 CVS의 첫 AU: 외부 수단 → `opi_htid_plus1`.', refs: [['8.1.1', GDP, 15147, 'external means'], ['8.1.1', GDP, 15149, 'opi_htid_plus1'], ['8.1.1', GDP, 15151, 'vps_ptl_max_tid'], ['8.1.1', GDP, 15159, 'opi_htid_plus1']] },
            semantics: { text: '복호할 가장 높은 시간 sublayer.', refs: [['8.1.1', GDP, 15143, 'highest temporal sublayer']] },
            process: { text: '복호할 비트스트림에 Htid보다 큰 TemporalId가 없다, DPB 크기 `dpb_max_dec_pic_buffering_minus1`[ Htid ], 부록 A의 `sublayer_level_idc`[ Htid ].', refs: [['8.1.1', GDP, 15161, 'Htid'], ['7.4.5', DPBS, 13073, 'Htid is equal to i'], ['A.1', A1, 40609, 'sublayer_level_idc']] } }
        ] },
        { title: 'AUD · SEI · VUI · PTL', items: [
          { id: 'aud_irap_or_gdr_flag', name: 'aud_irap_or_gdr_flag', where: 'AUD', short: 'IRAP·GDR AU 표지', tags: ['sei'],
            syntax: { text: 'AUD의 첫 구문 요소, u(1). 뒤에 `aud_pic_type` u(3).', refs: [['7.3.2.10', AUDX, 5134, 'aud_irap_or_gdr_flag'], ['7.3.2.10', AUDX, 5135, 'aud_pic_type']] },
            semantics: { text: '1이면 AUD가 든 AU가 IRAP 또는 GDR AU, 0이면 아니다. `aud_pic_type`은 AU 그림들의 `sh_slice_type` 집합(Table 7).', refs: [['7.4.3.10', AUDS, 12313, 'aud_irap_or_gdr_flag'], ['7.4.3.10', AUDS, 12317, 'aud_pic_type']] },
            process: { text: '층이 하나면 규범 복호 과정이 없다. C.6 7단계가 IRAP·GDR AU가 된 AU에서 1로 고쳐 쓴다.', refs: [['7.4.3.10', AUDS, 12311, 'no normative decoding process'], ['C.6', C6, 42561, 'aud_irap_or_gdr_flag']] } },
          { id: 'payload_type_byte', name: 'payload_type_byte', where: '`sei_message( )`', short: 'SEI payloadType의 바이트 (· `payload_size_byte`)', tags: ['sei'],
            syntax: { text: 'payloadType = 0에서 시작해 이 바이트를 더하고 0xFF면 되풀이, u(8). payloadSize도 같은 꼴의 `payload_size_byte`.', refs: [['7.3.6', SEIX, 5726, 'payloadType = 0'], ['7.3.6', SEIX, 5728, 'payload_type_byte'], ['7.3.6', SEIX, 5730, '0xFF'], ['7.3.6', SEIX, 5733, 'payload_size_byte']] },
            semantics: { text: 'SEI 메시지 payloadType의 한 바이트. payloadSize는 RBSP 바이트 수.', refs: [['7.4.7', SEIMS, 13263, 'payload_type_byte'], ['7.4.7', SEIMS, 13259, 'RBSP bytes']] },
            process: { text: '`sei_payload( )`의 갈래(접두·접미 NAL unit마다 다름), D.2.2의 담기·반복 제약.', refs: [['D.2.1', D21, 42768, 'PREFIX_SEI_NUT'], ['D.2.2', D22, 42962, 'payloadType']] } },
          { id: 'sps_vui_payload_size_minus1', name: 'sps_vui_payload_size_minus1', where: 'SPS', short: 'VUI 크기 − 1 (바이트)', tags: ['sei'],
            syntax: { text: '`sps_vui_parameters_present_flag` = 1일 때 ue(v). 바이트 경계까지 `sps_vui_alignment_zero_bit` 뒤에 `vui_payload( )`.', refs: [['7.3.2.4', SPSX, 3769, 'sps_vui_parameters_present_flag'], ['7.3.2.4', SPSX, 3773, 'sps_vui_payload_size_minus1'], ['7.3.2.4', SPSX, 3785, 'vui_payload']] },
            semantics: { text: '값 + 1이 `vui_payload( )`의 RBSP 바이트 수. 0..1023.', refs: [['7.4.3.4', SPSS, 11651, 'sps_vui_payload_size_minus1']] },
            process: { text: '`more_data_in_payload( )`의 끝과 PayloadBits(H.274 VUI 파서로 넘김).', refs: [['7.2', FN, 2320, 'vui_payload'], ['7.4.3.21', VUIS, 12845, 'PayloadBits'], ['D.11', D11, 44311, 'PayloadBits']] } },
          { id: 'general_profile_idc', name: 'general_profile_idc', where: '`profile_tier_level( )`', short: '프로필 번호', tags: ['sei'],
            syntax: { text: '`profileTierPresentFlag`가 1일 때 u(7).', refs: [['7.3.3.1', PTLX, 5447, 'profileTierPresentFlag'], ['7.3.3.1', PTLX, 5448, 'general_profile_idc']] },
            semantics: { text: 'OlsInScope가 따르는 부록 A의 프로필. 부록 A에 없는 값은 예약이고 복호기는 그 값의 OLS를 무시한다.', refs: [['7.4.4.1', PTLS, 12875, 'general_profile_idc']] },
            process: { text: '프로필마다 정해진 값(예: Main 10은 1), 동작점의 프로필.', refs: [['A.3.1', 'Main 10 and Main 10 Still Picture profiles', 40645, 'general_profile_idc'], ['A.1', A1, 40609, 'general_profile_idc']] } }
        ] }
      ]
    },

    quiz: [
      { q: 'NAL unit 헤더 두 바이트가 0x40 0x01이다. 필드 값과, 복호기가 이 NAL unit을 어떻게 다루는지는?',
        a: '0x40 = 0100 0000 → `forbidden_zero_bit` 0, `nuh_reserved_zero_bit` 1, `nuh_layer_id` 0. 0x01 = 00000 001 → `nal_unit_type` 0(TRAIL_NUT), `nuh_temporal_id_plus1` 1 → TemporalId 0. `nuh_reserved_zero_bit`가 1이라 이 판의 복호기는 이 NAL unit을 지우고 버린다.',
        refs: [['7.3.1.2', NHX, 2397, 'nuh_reserved_zero_bit'], ['7.4.2.2', NUH, 10325, 'nuh_reserved_zero_bit'], ['7.4.2.2', NUH, 10610, '(27)']] },
      { q: '헤더가 0x00 0x52인 NAL unit은 규격에 맞는가?',
        a: '0x52 = 01010 010 → `nal_unit_type` 10(GDR_NUT), `nuh_temporal_id_plus1` 2 → TemporalId 1. GDR_NUT는 IDR_W_RADL..RSV_IRAP_11 범위라 TemporalId가 0이어야 하므로 맞지 않는다.',
        refs: [['7.4.2.2', NUH, 10356, 'NAL unit type codes'], ['7.4.2.2', NUH, 10612, 'RSV_IRAP_11']] },
      { q: 'RBSP가 00 00 01 00 00 00 80이다. 7.4.2.3의 절차로 만든 NAL unit 내용(헤더 뒤)은?',
        a: '00 00 다음 01(≤ 03) 앞에 03 → 00 00 03 01. 이어서 00 00 다음 00 앞에 03 → 00 00 03 00. 결과 00 00 03 01 00 00 03 00 80. 끼운 뒤의 그 00은 다음 패턴 찾기에 다시 세지만, 그 뒤가 바로 80이라 00 00이 되지 않는다. RBSP가 0x00으로 끝나지 않으므로 덧붙임은 없다.',
        refs: [['7.4.2.3', ENC, 10648, '000000xx'], ['7.4.2.3', ENC, 10654, 'last zero byte']] },
      { q: 'NAL unit이 00 81 00 00 03 03 80이다. RBSP는?',
        a: '헤더 00 81(PPS_NUT, TemporalId 0) 뒤 i = 2에서 00 00 03을 만나 `rbsp_byte` 00·00을 읽고 0x03 하나를 버린다. 다음 바이트 03은 앞에 00 00이 없어 `rbsp_byte`다. RBSP = 00 00 03 80 — 버리는 것은 첫 0x03 하나뿐이다.',
        refs: [['7.3.1.1', NSX, 2382, '0x000003'], ['7.3.1.1', NSX, 2386, 'emulation_prevention_three_byte'], ['7.4.2.1', NUS, 10319, '0x00000303']] },
      { q: '바이트열에서 PH NAL unit 앞에 `zero_byte`가 꼭 있어야 하는가? SPS는?',
        a: 'PH는 그 PH가 AU의 첫 NAL unit일 때만 꼭 있다(예: AUD·파라미터 집합·접두 SEI 없이 PH로 AU가 열릴 때). SPS는 DCI·OPI·VPS·SPS·PPS·APS에 해당하므로 늘 있어야 한다.',
        refs: [['B.2.2', B22, 41823, 'SPS_NUT'], ['B.2.2', B22, 41825, 'first NAL unit of an AU'], ['7.4.2.4.3', AUO, 10724, 'PH NAL unit']] },
      { q: '두 층 비트스트림의 차례가 PH@0(POC 4), VCL@0, PH@1(POC 4), VCL@1, PH@0(POC 5), VCL@0이다. 새 AU는 어디서 열리나?',
        a: '첫 VCL@0은 첫 그림이라 AU 0. VCL@1의 그림은 층 1 > 0이고 POC가 같아 AU의 첫 VCL이 아니다 — 같은 AU의 둘째 PU. 셋째 그림은 층 0 ≤ 1(그리고 POC도 다름)이라 AU의 첫 VCL이고, 그 앞 마지막 VCL(VCL@1) 뒤의 첫 AU 시작 유형인 PH@0(POC 5)에서 AU 1이 열린다.',
        refs: [['7.4.2.4.3', AUO, 10700, 'first VCL NAL unit of an AU'], ['7.4.2.4.3', AUO, 10702, 'less than or equal to'], ['7.4.2.4.3', AUO, 10708, 'firstVclNalUnitInAu'], ['7.4.2.4.3', AUO, 10724, 'PH NAL unit']] },
      { q: '차례가 IDR, 접미 SEI, AUD, PH, TRAIL이다. 접미 SEI와 AUD는 어느 AU·PU에 드나?',
        a: '접미 SEI의 associated VCL은 앞의 VCL(IDR)이라 IDR의 PU·AU에 든다(첫 VCL 앞에 오면 안 되는 유형이고 IDR 뒤에 있음). TRAIL이 AU의 첫 VCL이면, IDR 뒤 TRAIL 앞에서 처음 나오는 AU 시작 유형이 AUD이므로 AUD에서 새 AU가 열리고, AUD는 뒤 VCL(TRAIL)의 PU에 든다.',
        refs: [['3', DEF, 705, 'SUFFIX_SEI_NUT'], ['7.4.2.4.3', AUO, 10710, 'AUD NAL unit'], ['7.4.2.4.4', PUO, 10752, 'SUFFIX_SEI_NUT']] },
      { q: 'VPS1, SPS0(→VPS1), PPS0(→SPS0), SPS3(→VPS1), PPS2(→SPS3), PH(→PPS2) 차례다. 이 그림이 쓰는 SPS와 VPS는? 같은 CVS 뒤쪽에 내용이 다른 SPS3이 오면?',
        a: 'PH → PPS2 → SPS3 → VPS1. SPS·VPS는 PH 자리 앞에서 그 id의 가장 가까운 것을 찾는다. 같은 `sps_seq_parameter_set_id`의 SPS는 한 CVS 안에서 내용이 같아야 하므로, 같은 CVS에 내용이 다른 SPS3이 오면 규격 위반이다(PPS라면 PU가 다르면 내용이 달라도 된다).',
        refs: [['7.4.3.5', PPSS, 11673, 'previous PPS RBSP'], ['7.4.3.4', SPSS, 11110, 'previous SPS RBSP'], ['7.4.3.4', SPSS, 11112, 'same content'], ['7.4.3.5', PPSS, 11675, 'within a PU']] },
      { q: '세 층, 모드 0, 층 1은 층 0을, 층 2는 층 1을 직접 참조한다. `vps_ptl_max_tid` = 2, `vps_max_tid_il_ref_pics_plus1`[ 2 ][ 1 ] = 1, [ 1 ][ 0 ]은 없음(`vps_max_sublayers_minus1` = 2). OLS 2의 NumSubLayersInLayerInOLS는?',
        a: '층 2(출력) = 2 + 1 = 3. 층 1: m = 2에서 Min( 3, 1 ) = 1 → 1. 층 0: m = 1에서 Min( 1, 3 ) = 1(없는 값은 2 + 1 = 3으로 추론), m = 2는 직접 참조가 아님 → 1. 그래서 OLS 2를 뽑으면 층 0·1에서는 TemporalId 0과 IRAP 그림만 남는다.',
        refs: [['7.4.3.3', VPSS, 10928, 'NumSubLayersInLayerInOLS'], ['7.4.3.3', VPSS, 10932, 'maxSublayerNeeded'], ['7.4.3.3', VPSS, 10877, 'inferred'], ['C.6', C6, 42555, 'NumSubLayersInLayerInOLS']] },
      { q: '모드 2에서 OLS 1 = 층 {0, 1}·출력 {1}, OLS 2 = 층 {0, 1}·출력 {0, 1}이다(그 밖 OLS 0). 외부 수단·OPI가 없으면 TargetOlsIdx는?',
        a: '층 수가 가장 많은 OLS는 1과 2(둘 다 2층). 그 가운데 출력 층이 가장 많은 것은 OLS 2(출력 2개)라 TargetOlsIdx = 2.',
        refs: [['8.1.1', GDP, 15133, 'largest number of output layers']] },
      { q: 'OPI의 `opi_htid_plus1`이 0이다. Htid와 그 CVS의 그림에 대해 무엇을 알 수 있나?',
        a: 'Htid = 0(값이 0이면 0, 아니면 값 − 1). 또 그 CVS부터 다음에 `opi_htid_plus1`을 주는 CVS 앞까지의 그림은 모두 IRAP 또는 `ph_recovery_poc_cnt` 0인 GDR이다.',
        refs: [['8.1.1', GDP, 15149, 'opi_htid_plus1'], ['7.4.3.2', OPIS, 10806, 'IRAP pictures or GDR pictures']] },
      { q: 'payloadType 300인 SEI 메시지의 `payload_type_byte`는?',
        a: '0xFF(255를 더하고 계속) 다음 0x2D(45). 255 + 45 = 300.',
        refs: [['7.3.6', SEIX, 5728, 'payload_type_byte'], ['7.3.6', SEIX, 5730, '0xFF']] },
      { q: '어느 CLVS가 슬라이스 헤더에 PH를 넣는다(`sh_picture_header_in_slice_header_flag` = 1). 그 CLVS의 그림 하나가 슬라이스 둘이 될 수 있나?',
        a: '없다. 이 플래그가 1이면 CLVS에 PH NAL unit이 없어야 하는데, 그림의 VCL NAL unit이 둘 이상이면 PU에 PH NAL unit이 있어야 한다. 그래서 그 그림은 슬라이스 하나다.',
        refs: [['7.4.8', SHS, 13275, 'PH_NUT'], ['7.4.2.4.4', PUO, 10740, 'more than one VCL NAL unit']] }
    ],

    ecm: {
      text: 'ECM(JVET-AP2025)의 알고리즘 설명에는 NAL unit·바이트열·파라미터 집합·SEI 구조를 다루는 절이 없다. 가까운 것은 GDR(4.7 — 회복 기간의 그림을 refreshed·non-refreshed 영역으로 가르는 가상 경계, refreshed 영역의 CU가 non-refreshed 영역의 정보를 쓰지 않아 회복 지점에서 "exact match"를 얻는 제약, 비대칭 디블로킹)과, 화면 콘텐츠면 SPS 플래그로 일부 인트라 방법을 끄는 상위 수준 제어(4.1.18)다.',
      refs: [['4.7', 'Gradual decoding refresh (GDR)', 4136, '', 'ecm'], ['4.7', 'Gradual decoding refresh (GDR)', 4146, 'virtual boundary', 'ecm'], ['4.7', 'Gradual decoding refresh (GDR)', 4149, 'exact match', 'ecm'],
        ['4.7', 'Gradual decoding refresh (GDR)', 4168, 'Asymmetric deblocking', 'ecm'], ['4.1.18', 'High-level control of intra prediction methods', 1473, '', 'ecm'], ['4.1.18', 'High-level control of intra prediction methods', 1475, 'SPS flags', 'ecm']]
    }
  };

})();
