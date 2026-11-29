/* AV2 루프 필터 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름을 넣는다.
   문서 키 'vvc'는 VVC 규격서(VVC 대응 표의 대조 근거)다. 문서 키 'av2tables'는 규격 9절이 header 파일로 가리키는 첨부 표 묶음이며,
   그 refs는 [가리키는 절, header 이름, all_tables.h 행, 그 행의 표 이름, 'av2tables']다.
   툴 앵커(t-…)와 묶음 앵커(g-…), 그림 앵커(fig-…), 표 앵커(at-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다.
   표 값은 loopfilter.tables.js(규격 표에서 스크립트로 옮긴 값)에서 만든다. */
(function () {
  'use strict';
  var TB = window.AV2_LF_TABLES;
  var SYM = 'Symbols', SEQ = 'General sequence header OBU syntax', SFC = 'Sequence filter config syntax', SFCS = 'Sequence filter config semantics';
  var SIC = 'Sequence intra config syntax', SICS = 'Sequence intra config semantics', SINC = 'Sequence inter config syntax', SINCS = 'Sequence inter config semantics';
  var MFH = 'Multi frame header OBU syntax', MFHS = 'Multi frame header OBU semantics', FH = 'Frame header info syntax', FHS = 'Frame header info semantics';
  var DFP = 'Deblocking filter params syntax', DFPS = 'Deblocking filter params semantics', GDFP = 'GDF params syntax', GDFPS = 'GDF params semantics';
  var CDP = 'CDEF params syntax', CDPS = 'CDEF params semantics', LRP = 'Loop restoration params syntax', LRPS = 'Loop restoration params semantics';
  var CCP = 'CCSO params syntax', CCPS = 'CCSO params semantics', DT = 'Decode tile syntax', DP = 'Decode partition syntax', DB = 'Decode block syntax';
  var BRUM = 'BRU mode info syntax', IFM = 'Intra frame mode info syntax', XFM = 'Inter frame mode info syntax', TBS = 'Transform block syntax';
  var IFR = 'Is inside filter region function', RC = 'Read CDEF syntax', RCC = 'Read CCSO syntax', RG = 'Read GDF syntax', RL = 'Read loop restoration syntax';
  var RLU = 'Read loop restoration unit syntax', RW = 'Read Wiener NS syntax', RCS = 'Read CDEF semantics', RCCS = 'Read CCSO semantics', RGS = 'Read GDF semantics';
  var RLUS = 'Read loop restoration unit semantics', RWS = 'Read Wiener NS semantics', IBCS = 'Intra block copy params semantics';
  var WR = 'Decode frame wrapup process', TIPD = 'Deblocking filter for TIP process', DG = 'General', DE = 'Edge deblocking filter process', DMW = 'Filter maximum width process';
  var DFS = 'Filter size process', DAS = 'Adaptive filter strength process', DSS = 'Adaptive filter strength selection process', DSF = 'General', DFC = 'Filter choice process';
  var CP = 'CDEF process', CB = 'CDEF block process', CD = 'CDEF direction process', CF = 'CDEF filter process', CCO = 'CCSO process', CCA = 'Apply CCSO filter process';
  var LRO = 'Loop restoration process', LRB = 'Loop restore block process', GSS = 'Get source sample process', WNS = 'Non-separable Wiener filter process';
  var PCW = 'Pixel classified Wiener filter process', GDF = 'Apply GDF filter process', OUT = 'Output process', RFU = 'Reference frame update process', DQF = 'Dequantization functions';
  var CONV = 'Conversion tables', LRT = 'Loop restoration tables', MATH = 'Mathematical functions', SEQS = 'General sequence header OBU semantics';
  // VVC 규격서 절 제목
  var V_GEN = 'General', V_SPS = 'Sequence parameter set RBSP syntax', V_SPSS = 'Sequence parameter set RBSP semantics', V_PPSS = 'Picture parameter set RBSP semantics';
  var V_SHS = 'Slice header semantics', V_CTU = 'Coding tree unit syntax', V_SAO = 'Sample adaptive offset syntax', V_SAOS = 'Sample adaptive offset semantics';
  var V_LMS = 'Luma mapping with chroma scaling data semantics', V_INV2 = 'Inverse mapping process for a luma sample', V_DB1 = 'Deblocking filter process for one direction';
  var V_TBB = 'Derivation process of transform block boundary', V_BSD = 'Derivation process of boundary filtering strength', V_DLE = 'Decision process for luma block edges';
  var V_FSH = 'Filtering process for a luma sample using short filters', V_FLO = 'Filtering process for a luma sample using long filters', V_CTBM = 'CTB modification process';
  var V_ALFL = 'Coding tree block filtering process for luma samples', V_ALFT = 'Derivation process for ALF transpose and filter index for luma samples';
  var V_ALFS = 'Adaptive loop filter data semantics', V_BPD = 'ALF boundary position derivation process', V_CCF = 'Cross-component filtering process', V_CTUS = 'Coding tree unit semantics';

  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }
  // 표 보기용 — 7.14.2 qlookup·get_q와 7.17.5 식(그림 엔진과 같은 식).
  function qlookup(q) { return q < 25 ? TB.Ac_Qlookup[q] : TB.Ac_Qlookup[((q - 1) % 24) + 1] * Math.pow(2, Math.floor((q - 1) / 24)); }
  function thr(lvl, bd) {
    var mx = bd === 8 ? 255 : 303, q = lvl === 0 ? TB.Ac_Qlookup[0] : qlookup(Math.min(mx, Math.max(1, lvl)));
    var qInd = Math.min(295, Math.max(0, lvl - 24 * (bd - 8)));
    return [Math.floor(Math.floor((q + 4) / 8) / 64), Math.floor(Math.max(TB.Side_Thresholds[qInd] + Math.pow(2, 12 - bd), 0) / Math.pow(2, 13 - bd))];
  }

  window.CARD = {
    stage: 'loopfilter',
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
      lead: '타일 복호가 모두 끝나면 7.2(decode frame wrapup)가 프레임 수준 필터를 부릅니다: Deblocking → CDEF → CCSO → Loop restoration. 결과 LrFrame이 참조 프레임 저장(7.23)과 출력(7.21)에 쓰입니다. 아래 흐름 그림이 각 과정의 입력·출력 배열이고 — VVC와 달리 뒤 과정들이 deblocking 결과 CurrFrame을 다시 읽습니다 — 그 밑에 툴을 여섯 묶음으로, 맨 아래에 관련 구문이 놓인 자리를 정리했습니다. 툴 칸마다 앵커(`#t-cdefdir`처럼)가 있습니다. GDF는 규격에서 Loop restoration 과정(7.20.1) 안의 한 단계지만 툴이 따로라 묶음을 나눴습니다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — 시퀀스 헤더에서 블록까지',
        lead: '시퀀스 헤더가 툴을 켜고, 프레임 헤더가 프레임마다 켜고 세기·표를 보내고, 타일 안 블록 구문이 64×64·CCSO 블록·GDF 블록·복원 단위마다 고른다. VVC의 APS 같은 따로 오는 필터 파라미터 OBU는 없다(Wiener 계수는 프레임 헤더나 타일 안 복원 단위에 실린다).',
        nodes: [
          { cond: '시퀀스 헤더 `sequence_filter_config( )`', what: '`disable_loopfilters_across_tiles` · `enable_cdef` · `enable_gdf`(→ `gdf_unit_matches_sb_size`) · `enable_restoration`(→ `lr_tools_disable`) · `enable_ccso`(→ `ccso_unit_matches_sb_size`) · CDEF의 skip 블록 처리 · `df_par_bits_minus_2`', to: 't-enable', toLabel: '켜는 조건 보기', kids: [
            { cond: '`sequence_inter_config( )`', what: '`enable_df_sub_pu` — 프레임 헤더의 `allow_df_sub_pu` 유무', to: 't-subpu', toLabel: '서브블록 모서리 보기' },
            { cond: '`sequence_intra_config( )`', what: '`cfl_ds_filter_index` — 크로마 Wiener의 루마 내림 방식도 정함', to: 't-wienerns', toLabel: 'Wiener 보기' }
          ] },
          { cond: '멀티 프레임 헤더 OBU', what: '`mfh_deblocking_filter_update` → `mfh_apply_deblocking_filter`[ 0..3 ] (프레임 헤더가 물려받음)', to: 't-dfparams', toLabel: '디블로킹 구문 보기' },
          { cond: '프레임 헤더 `frame_header_info( )`', what: 'TIP 출력 프레임이면 필터 구문은 `allow_df_sub_pu` → `apply_deblocking_filter_tip`뿐이고 다섯 필터 구문 앞에서 끝남. 아니면 양자화·세그먼트 뒤 다섯 구문을 차례로', to: 't-tipout', toLabel: 'TIP 경로 보기', kids: [
            { cond: '`deblocking_filter_params( )`', what: '`allow_df_sub_pu` · `apply_deblocking_filter`[ 0..3 ] · `df_delta_q_present` → `df_delta_q`', to: 't-dfparams', toLabel: '디블로킹 구문 보기' },
            { cond: '`gdf_params( )`', what: '`gdf_frame_enable` → `gdf_per_block` · `gdf_pic_qc_idx` · `gdf_pic_scale_idx`', to: 't-gdfon', toLabel: 'GDF 켜기 보기' },
            { cond: '`cdef_params( )`', what: '`cdef_frame_enable` → `cdef_damping_minus_3` · `cdef_strengths_minus_1` · 세기 1..8벌', to: 't-cdefsyntax', toLabel: 'CDEF 구문 보기' },
            { cond: '`lr_params( )`', what: '평면마다 `tool_index`(→ FrameRestorationType) · `frame_filters_on` · 복원 단위 크기 · 프레임 Wiener 계수', to: 't-lrtypes', toLabel: '복원 유형 보기' },
            { cond: '`ccso_params( )`', what: '`ccso_frame_flag` → 평면마다 `ccso_planes` · 재사용 · 분류 설정 · 오프셋 표', to: 't-ccsooffset', toLabel: 'CCSO 표 보기' }
          ] },
          { cond: '타일 `decode_partition( )` — 슈퍼블록 첫머리', what: '`read_lr( )` → 새로 덮는 복원 단위마다 `read_lr_unit( )`(→ `read_wienerns_filter( )`)', to: 't-lrunit', toLabel: '복원 단위 보기' },
          { cond: '블록 모드 정보(루마 나무)', what: '`read_gdf( )` · `read_cdef( )` · `read_ccso( )` — 각자 정한 단위의 첫 블록에서만 읽음 (BRU 블록은 `read_gdf( )` · `read_ccso( )`)', to: 't-cdefsyntax', toLabel: '블록 구문 보기' }
        ],
        refs: [['5.4.1', SEQ, 1632, 'sequence_filter_config'], ['5.4.10', SFC, 1983, 'disable_loopfilters_across_tiles'], ['5.4.6', SINC, 1817, 'enable_df_sub_pu'], ['5.4.5', SIC, 1715, 'cfl_ds_filter_index'],
          ['5.7', MFH, 2170, 'mfh_apply_deblocking_filter'], ['5.18.2', FH, 3721, 'apply_deblocking_filter_tip'], ['5.18.2', FH, 3881, 'deblocking_filter_params'], ['5.18.2', FH, 3885, 'ccso_params'],
          ['5.20.3.1', DP, 5812, 'read_lr'], ['5.20.5.3', IFM, 6958, 'read_cdef'], ['5.20.7.1', XFM, 7727, 'read_cdef'], ['5.20.5.2', BRUM, 6917, 'read_ccso']]
      },
      groups: [
        { id: 'g-chain', name: '필터 체인과 순서', ko: '7.2 · 켜기 · 경계', tools: [
          { id: 't-order', name: '네 과정의 차례', ko: '7.2',
            text: '7.2는 TipFrameMode가 TIP_FRAME_AS_OUTPUT도 아니고 `bru_inactive`도 아니며 ShowExistingFrame = 0이면 차례대로 부른다: ① `apply_deblocking_filter`[ 0 ] 또는 [ 1 ] ≠ 0이면 deblocking(7.17), ② CDEF(7.18), ③ CCSO(7.19), ④ loop restoration(7.20). GDF는 ④ 안에서 4×4 블록마다 Wiener 다음에 걸린다(7.20.1). 그다음 세그먼트 지도 처리, 참조 프레임 갱신(7.23)이 LrFrame을 저장한다.',
            links: [{ href: '#fig-chain', label: '흐름 그림 →' }, { href: '#at-chain', label: '표 →' }],
            refs: [['7.2', WR, 15400, 'ShowExistingFrame'], ['7.2', WR, 15402, 'apply_deblocking_filter'], ['7.2', WR, 15403, 'CDEF'], ['7.2', WR, 15404, 'CCSO'], ['7.2', WR, 15405, 'loop restoration'],
              ['7.20.1', LRB, 24943, 'gdf_frame_enable'], ['7.23', RFU, 26425, 'LrFrame']] },
          { id: 't-io', name: '과정 사이의 배열', ko: 'CurrFrame · CdefFrame · LrFrame',
            text: 'deblocking은 CurrFrame을 그 자리에서 고친다. CDEF는 CurrFrame을 읽어 새 배열 CdefFrame을 만든다. CCSO는 CurrFrame 루마(CDEF 전)로 분류해 CdefFrame에 오프셋을 더한다 — CDEF와 CCSO는 같은 deblocking 결과에서 갈라져 CdefFrame에서 합쳐진다. Loop restoration은 LrFrame을 CdefFrame 복사로 시작하고, 거를 샘플을 stripe 안은 CdefFrame(CDEF·CCSO 뒤)에서, stripe 밖은 CurrFrame(deblocking 뒤)에서 읽는다. GDF도 같은 읽기 함수로 읽은 샘플로 보정값을 만들어 LrFrame(Wiener가 쓴 값)에 더한다.',
            links: [{ href: '#fig-chain', label: '흐름 그림 →' }],
            refs: [['7.17.1', DG, 23773, 'CurrFrame'], ['7.18', CP, 24315, 'CdefFrame'], ['7.19', CCO, 24629, 'CdefFrame'], ['7.19.1', CCA, 24742, 'before CDEF filtering'], ['7.20', LRO, 24798, 'CurrFrame'],
              ['7.20', LRO, 24800, 'LrFrame'], ['7.20.2', GSS, 24986, 'CDEF'], ['7.20.5', GDF, 25350, 'get_luma_source_sample'], ['7.20.5', GDF, 25452, 'LrFrame']] },
          { id: 't-enable', name: '켜는 조건', ko: '`enable_*` · `*_frame_enable` · CodedLossless',
            text: '시퀀스 헤더의 `enable_cdef`·`enable_gdf`·`enable_restoration`·`enable_ccso`가 0이거나 프레임이 CodedLossless면 그 프레임의 CDEF·GDF·복원·CCSO 구문은 읽지 않고 끈다(deblocking도 CodedLossless면 `apply_deblocking_filter`[ 0·1 ] = 0). 켜져 있으면 프레임마다 `cdef_frame_enable`·`gdf_frame_enable`·`ccso_frame_flag`를 읽는다 — 단일 그림 헤더(`single_picture_header_flag`)면 읽지 않고 1. `bru_inactive`·bridge 프레임은 다섯 필터를 모두 끈다. 다섯 파라미터 구문에 `allow_intrabc` 조건은 없다(IntraBC를 써도 필터가 꺼지지 않음). 블록 수준에서는 무손실 세그먼트가 각 필터에서 빠진다.',
            refs: [['5.18.5.2', DFP, 4279, 'CodedLossless'], ['5.18.7.10', CDP, 4818, 'CodedLossless'], ['5.18.7.10', CDP, 4823, 'single_picture_header_flag'], ['5.18.7.9', GDFP, 4772, 'enable_gdf'],
              ['5.18.7.11', LRP, 4873, 'enable_restoration'], ['5.18.7.12', CCP, 5047, 'enable_ccso'], ['5.18.2', FH, 3761, 'bru_inactive'], ['5.18.2', FH, 3764, 'cdef_frame_enable'], ['6.17.3.3', IBCS, 13643, 'allow_intrabc'],
              ['5.18.5.2', DFP, 4275, ''], ['5.18.7.9', GDFP, 4768, ''], ['5.18.7.10', CDP, 4814, ''], ['5.18.7.11', LRP, 4869, ''], ['5.18.7.12', CCP, 5040, '']] },
          { id: 't-across', name: '타일·프레임 경계', ko: '`disable_loopfilters_across_tiles` · is_inside_filter_region',
            text: '시퀀스 헤더 플래그 하나 `disable_loopfilters_across_tiles`가 모든 루프 필터를 다룬다. 1이면 deblocking은 타일 경계 위 모서리를 거르지 않고, CDEF는 탭이 타일 밖이면 그 탭을 빼고(is_inside_filter_region → is_inside), CCSO·Loop restoration·GDF는 읽는 좌표를 타일 안으로 Clip3한다. 0이면 같은 자리에 프레임 경계를 쓴다. 프레임 경계 위 모서리(x = 0 또는 y = 0)는 거르지 않는다(onScreen = 0). 타일 경계를 넘어 거르더라도 수직 타일 경계는 sbEdge라 P쪽 너비가 줄어든다.',
            refs: [['6.4.10', SFCS, 11630, 'disable_loopfilters_across_tiles'], ['7.17.2', DE, 23844, 'tileVertEdge'], ['7.17.2', DE, 23850, 'onScreen'], ['5.20.9.3', IFR, 10526, 'is_inside'],
              ['7.19.1', CCA, 24698, 'disable_loopfilters_across_tiles'], ['7.20.1', LRB, 24911, 'disable_loopfilters_across_tiles'], ['7.20.2', GSS, 24993, 'LumaStartX'], ['7.17.2', DE, 23841, 'sbEdge']] },
          { id: 't-tipout', name: 'TIP 출력 · BRU 비활성 프레임', ko: 'TIP_FRAME_AS_OUTPUT · `bru_inactive`',
            text: 'TIP 출력 프레임(프레임 전체를 TIP 블록으로 만든 프레임)은 7.2에서 `apply_deblocking_filter_tip` = 1일 때 TIP 디블로킹(7.16)만 하고 LrFrame = CurrFrame. 그 플래그는 `allow_df_sub_pu` = 1일 때만 읽고 아니면 0이다. 프레임 헤더는 TIP 출력이면 다섯 필터 구문 앞에서 끝난다. `bru_inactive` = 1인 프레임은 필터 없이 참조 프레임 `bru_ref`의 복사를 LrFrame으로 쓴다.',
            links: [{ href: '#t-tipdbf', label: 'TIP 디블로킹 →' }],
            refs: [['7.2', WR, 15391, 'TIP_FRAME_AS_OUTPUT'], ['7.2', WR, 15393, 'apply_deblocking_filter_tip'], ['7.2', WR, 15394, 'LrFrame'], ['7.2', WR, 15397, 'bru_ref'],
              ['5.18.2', FH, 3720, 'allow_df_sub_pu'], ['5.18.2', FH, 3824, 'return']] },
          { id: 't-grain', name: 'film grain의 자리', ko: '7.21 — 루프 밖',
            text: 'film grain 합성은 루프 필터가 아니다. 출력 과정(7.21.1)이 내보낼 프레임의 OutY·OutU·OutV(LrFrame에서 잘라 낸 배열)에만 더하고, 참조 프레임 저장(7.23)은 LrFrame을 그대로 저장한다. 그래서 grain은 뒤 프레임의 예측에 들어가지 않는다.',
            refs: [['7.21.1', OUT, 25497, 'film grain'], ['7.23', RFU, 26425, 'LrFrame'], ['7.2', WR, 15409, 'film_grain_model']] }
        ] },
        { id: 'g-dbf', name: 'Deblocking', ko: 'deblocking filter · 7.16 · 7.17', tools: [
          { id: 't-edges', name: '거르는 모서리와 차례', ko: '4×4 격자 · pass 0 → 1',
            text: '평면마다 pass 0(수직 모서리)을 그림 전체에 거른 뒤 pass 1(수평 모서리)을 거른다(루마 → U → V). 모서리 후보는 루마 4×4 격자(크로마는 서브샘플링만큼 건너뜀)이고, isTxEdge(양쪽 변환 블록이 다름) 또는 isSubPuEdge일 때만 거른다. 다시 isBlockEdge(예측 블록 모서리)이거나 현재 블록이 skip이 아니거나 서브블록 모서리여야 한다 — 그러니 skip 블록 안 변환 모서리는 거르지 않는다(크로마는 인트라 영역이거나 인트라 프레임 SDP면 skip을 0으로 본다). 양쪽이 모두 무손실이면 거르지 않고, 한쪽만이면 그쪽 샘플은 바꾸지 않는다.',
            links: [{ href: '#fig-dbf', label: '계산기 →' }],
            refs: [['7.17.1', DG, 23777, 'vertical boundaries'], ['7.17.1', DG, 23782, 'apply_deblocking_filter'], ['7.17.2', DE, 23929, 'isBlockEdge'], ['7.17.2', DE, 23935, 'isTxEdge'], ['7.17.2', DE, 23917, 'INTRA_REGION'],
              ['7.17.2', DE, 23988, 'applyFilter'], ['7.17.2', DE, 23990, 'skip'], ['7.17.2', DE, 24032, 'currLossless'], ['7.17.7.1', DSF, 24201, 'prevLossless']] },
          { id: 't-subpu', name: '서브블록 모서리', ko: '`allow_df_sub_pu` · isSubPuEdge',
            text: '`enable_df_sub_pu`면 인터 프레임(그리고 TIP 출력 프레임)이 `allow_df_sub_pu`를 읽는다. 1이면 예측 단위 안 서브블록 경계(SubPuColBase·SubPuRowBase가 바뀌는 곳)도 거른다. 그때 filt_max_size가 크기를 바꾼다 — 변환 블록이 서브블록보다 작으면 서브블록 모서리로 치지 않고, 변환 모서리가 아니면서 변환이 8이면 4, 변환·서브블록이 16이면 8, 그 밖은 서브블록 크기. 변환 모서리가 아닌 서브블록 모서리는 qThr·side를 >> 3 해 훨씬 약하게 거른다. 예측 블록 모서리 자체는 서브블록 모서리로 치지 않는다.',
            links: [{ href: '#fig-dbf', label: '계산기 →' }],
            refs: [['6.4.6', SINCS, 11531, 'enable_df_sub_pu'], ['5.18.5.2', DFP, 4284, 'enable_df_sub_pu'], ['6.17.2', FHS, 13320, 'allow_df_sub_pu'], ['7.17.2', DE, 23873, 'allow_df_sub_pu'],
              ['7.17.2', DE, 23942, 'filt_max_size'], ['7.17.2', DE, 23945, 'isSubPuEdge'], ['7.17.2', DE, 23958, 'TX_4X4'], ['7.17.2', DE, 24027, 'qThr']] },
          { id: 't-filtsize', name: '필터 너비의 상한', ko: 'filter size · filter maximum width',
            text: 'filterSize = 모서리 양쪽 변환(또는 서브블록) 크기 중 모서리에 수직인 쪽의 작은 값(7.17.4). 루마는 그림 끝까지 16 안 남으면 16, 크로마는 8로 자른다. 상한 maxWidthPos(Q쪽 = 현재 블록 쪽)는 filterSize ≤ 4면 1, 8이면 3, 16이면 루마 6·크로마 4, 32 이상이면 루마 8·크로마 4. maxWidthNeg(P쪽)는 같되, sbEdge(64 루마 줄 격자 위 수평 모서리 또는 수직 타일 경계)면 루마 6·크로마 2를 넘지 않는다. 그래서 한쪽에서 고치는 샘플은 1·2·3·4·6·8개뿐이다(9.2는 너비 5·7이 나오지 않는다고 적는다).',
            links: [{ href: '#fig-dbf', label: '계산기 →' }, { href: '#at-dbfwidth', label: '표 →' }],
            refs: [['7.17.4', DFS, 24085, 'filterSize'], ['7.17.2', DE, 24004, 'filterSize'], ['7.17.2', DE, 24008, 'filterSize'], ['7.17.3', DMW, 24056, 'maxWidthPos'],
              ['7.17.3', DMW, 24060, 'maxWidthPos'], ['7.17.3', DMW, 24062, 'maxWidthPos'], ['7.17.3', DMW, 24065, 'maxWidthNeg'], ['7.17.2', DE, 23840, 'horz64Edge'], ['9.2', CONV, 28123, 'W_Mult']] },
          { id: 't-strength', name: '세기 — qThr와 side', ko: '7.17.5 · 7.17.6',
            text: '세기는 레벨 표가 아니라 양자화 스텝에서 나온다. 모서리 양쪽 블록마다 그 블록의 qindex(LumaQIndex·ChromaQIndex)를 CurrentQIndex로 두고 get_qindex( 0, segment )를 부른 뒤, 크로마는 U·V AC 델타를 더해 q_clamped(1..MaxQ로 자르되 qindex 0이고 델타 ≤ 0이면 0)로 만들고 lvlSeg = qc + DF_DELTA_SCALE(8) × DfDeltaQ[ i ](i = 루마는 pass, 크로마는 plane + 1)를 만든다. qThr = Round2( get_q( lvl, 0 ), 3 ) >> 6, side = Max( Side_Thresholds[ Clip3( 0, 295, lvl − 24 × ( BitDepth − 8 ) ) ] + ( 1 << ( 12 − BitDepth ) ), 0 ) >> ( 13 − BitDepth ). 양쪽 값이 둘 다 0이 아니면 ( a + b + 1 ) >> 1, 아니면 큰 쪽. 세그먼트 델타는 get_qindex로 들어오고, 예측 모드·움직임에 따른 세기 차이는 없다.',
            links: [{ href: '#fig-dbf', label: '계산기 →' }, { href: '#at-side', label: '표 →' }],
            refs: [['7.17.5', DAS, 24105, 'LumaQIndex'], ['7.17.6', DSS, 24130, 'pass'], ['7.17.6', DSS, 24137, 'get_qindex'], ['7.17.6', DSS, 24139, 'DeltaQUAc'], ['7.17.6', DSS, 24146, 'DF_DELTA_SCALE'],
              ['7.17.6', DSS, 24153, 'delta'], ['7.17.5', DAS, 24113, 'QUANT_TABLE_BITS'], ['7.17.5', DAS, 24115, 'Side_Thresholds'], ['7.17.2', DE, 24017, 'currQ'], ['3', SYM, 593, 'DF_DELTA_SCALE']] },
          { id: 't-dfparams', name: '프레임 구문', ko: '`apply_deblocking_filter` · `df_delta_q`',
            text: '`deblocking_filter_params( )`가 `apply_deblocking_filter`[ 0 ](루마 수직 모서리)·[ 1 ](루마 수평)을 읽고, 둘 중 하나라도 1이고 크로마가 있으면 [ 2 ](U)·[ 3 ](V)를 읽는다 — 멀티 프레임 헤더가 `mfh_deblocking_filter_update`로 보낸 값이 있으면 그것을 물려받는다. 켜진 i마다 `df_delta_q_present`[ i ]면 `df_delta_q`[ i ]를 dfParBits(= `df_par_bits_minus_2` + 2)비트로 읽어 DfDeltaQ[ i ] = 값 − ( 1 << ( dfParBits − 1 ) ), 없으면 루마 수평은 루마 수직 값을, 나머지는 0. 세기 오프셋을 루마의 두 방향에 따로 줄 수 있다.',
            refs: [['5.18.5.2', DFP, 4289, 'mfh_deblocking_filter_update'], ['5.18.5.2', DFP, 4301, 'apply_deblocking_filter'], ['5.18.5.2', DFP, 4306, 'apply_deblocking_filter'], ['5.18.5.2', DFP, 4316, 'df_par_bits_minus_2'],
              ['5.18.5.2', DFP, 4318, 'DfDeltaQ'], ['5.18.5.2', DFP, 4320, 'DfDeltaQ'], ['6.17.5.2', DFPS, 13734, 'df_delta_q'], ['6.4.10', SFCS, 11660, 'df_par_bits_minus_2']] },
          { id: 't-choice', name: '너비 고르기', ko: 'filter choice · secondDeriv',
            text: '모서리 한 토막(4샘플 길이)의 첫 줄 s와 마지막 줄 t에서 두 줄 2차 차분의 평균 secondDeriv[ −2..1 ](모서리 둘레 네 자리)을 만든다. 바깥 두 자리가 side를 넘으면 0(거르지 않음), maxWidthPos = 1이면 1, side >> 2 또는 가운데 합 > 4·qThr이면 1, side >> 3 또는 가운데 합 > 3·qThr이면 2, 양쪽 끝 4샘플(거리 3)의 꺾임이 ( side × 3 ) >> 4를 넘으면 2, maxWidthPos = 3이면 3. 그 위로는 dist = 4, 6, 8마다 ( 가운데 합 << 4 ) > qThr × Q_First[ dist − 4 ]이거나 끝 꺾임이 ( side × dist ) >> 4를 넘으면 직전 너비에서 멈춘다. 고른 너비로 네 줄을 모두 거른다.',
            links: [{ href: '#fig-dbf', label: '계산기 →' }],
            refs: [['7.17.7.2', DFC, 24234, 'count'], ['7.17.7.2', DFC, 24262, 'secondDeriv'], ['7.17.7.2', DFC, 24269, 'sideThr'], ['7.17.7.2', DFC, 24273, 'sideThr2'], ['7.17.7.2', DFC, 24277, 'sideThr3'],
              ['7.17.7.2', DFC, 24280, 'endThr'], ['7.17.7.2', DFC, 24289, 'maxWidthPos'], ['7.17.7.2', DFC, 24294, 'Q_First'], ['7.17.2', DE, 24040, 'MI_SIZE']] },
          { id: 't-sample', name: '샘플 필터 식', ko: 'deltaM2 · W_Mult',
            text: '필터는 하나의 꼴이다: deltaM2 = 4 × ( p1 − q1 + 3 × ( q0 − p0 ) )를 ±qThr × Q_Thresh_Mults[ width − 1 ] 안으로 자르고, 쪽마다 W_Mult[ 그쪽 너비 − 1 ]을 곱한 뒤, 모서리에서 i번째 샘플에 Round2( · × ( 너비 − i ), 3 + DF_SHIFT )만큼 — 모서리에서 멀수록 선형으로 작게 — Q쪽은 빼고 P쪽은 더한 뒤 Clip1한다. VVC처럼 강·약·긴 필터가 갈리지 않고 너비만 바뀐다.',
            links: [{ href: '#fig-dbf', label: '계산기 →' }, { href: '#at-dbfmult', label: '표 →' }],
            refs: [['7.17.7.1', DSF, 24177, 'width'], ['7.17.7.1', DSF, 24186, 'Q_Thresh_Mults'], ['7.17.7.1', DSF, 24187, 'deltaM2'], ['7.17.7.1', DSF, 24189, 'Clip3'], ['7.17.7.1', DSF, 24191, 'W_Mult'],
              ['7.17.7.1', DSF, 24193, 'DF_SHIFT'], ['7.17.7.1', DSF, 24199, 'Clip1'], ['7.17.7.1', DSF, 24206, 'diffNeg'], ['3', SYM, 594, 'DF_SHIFT']] },
          { id: 't-tipdbf', name: 'TIP 출력 프레임의 디블로킹', ko: '7.16',
            text: 'TIP 출력 프레임은 변환 블록이 없으므로 tipSize(BLOCK_16X16, `enable_tip_refinemv`이고 TIP 보간 필터가 EIGHTTAP_SHARP면 BLOCK_8X8) 격자 위 모서리를 거른다(크로마는 서브샘플링만큼 줄인 간격). 세기는 블록마다가 아니라 프레임 하나의 baseFilterLevel = `base_q_idx`(크로마는 U·V AC 델타 더함)로 qThr·side를 한 번 정하고, DfDeltaQ·세그먼트·skip·무손실·서브블록 판정이 없다. filterSize는 그 격자 간격이고, 너비 상한·너비 고르기·샘플 필터는 7.17과 같은 과정을 부른다. 수직 모서리는 타일 경계를, 수평 모서리는 64 줄 격자를 sbEdge 자리에 넣는다.',
            links: [{ href: '#fig-dbf', label: '계산기 (TIP) →' }],
            refs: [['7.16', TIPD, 23668, 'tipSize'], ['7.16', TIPD, 23671, 'base_q_idx'], ['7.16', TIPD, 23673, 'DeltaQUAc'], ['7.16', TIPD, 23677, 'qThr'], ['7.16', TIPD, 23683, 'tipSize'],
              ['7.16', TIPD, 23691, 'filter_maximum_width'], ['7.16', TIPD, 23713, 'horz64Edge'], ['7.16', TIPD, 23694, 'disable_loopfilters_across_tiles']] }
        ] },
        { id: 'g-cdef', name: 'CDEF', ko: 'constrained directional enhancement filter · 7.18', tools: [
          { id: 't-cdefunit', name: '단위와 건너뛰기', ko: '64×64 파라미터 · 8×8 필터',
            text: '파라미터(`cdef_idx`, 세기 벌 번호)는 64×64 루마 블록마다 하나, 필터는 8×8 루마 블록마다(크로마는 서브샘플링한 크기) 건다. 먼저 블록을 CdefFrame에 복사하고, `cdef_idx` = −1(그 64×64에 구문이 없음)이면 거기서 끝난다. 8×8 안 4×4 넷이 모두 skip이면 걸지 않는다 — 다만 `cdef_on_skip_txfm_frame_enable` = 1이면 skip도 거른다. 4×4 넷 중 하나라도 무손실 세그먼트면 그 8×8은 루마·크로마 모두 걸지 않고, 크로마 세그먼트만 무손실이면 크로마만 건너뛴다.',
            refs: [['7.18', CP, 24319, '64 by 64'], ['7.18', CP, 24321, '8 by 8'], ['7.18.1', CB, 24372, 'CdefFrame'], ['7.18.1', CB, 24374, 'idx'], ['7.18.1', CB, 24380, 'cdef_on_skip_txfm_frame_enable'],
              ['7.18.1', CB, 24390, 'LosslessArray'], ['7.18.1', CB, 24393, 'skipChroma'], ['7.18.1', CB, 24410, 'skipChroma']] },
          { id: 't-cdefdir', name: '방향 탐색', ko: '7.18.2 — 8방향 비용 · var',
            text: '8×8 루마 샘플을 8비트로 내리고 128을 뺀 x를, 방향마다 그 방향의 선 위에 놓인 샘플끼리 더한다(partial[ 방향 ][ 선 ] — 가로·세로·두 대각과 그 사이 기울기 1/2·2인 넷). 비용은 선마다 합의 제곱을 선 길이로 나눈 값의 합(나눗셈 대신 Div_Table[ 길이 ] = 840 / 길이 곱)이다. 비용이 가장 큰 방향(같으면 앞 번호)이 yDir, var = ( 최대 비용 − 직각 방향 비용 ) >> 10이 방향의 뚜렷함이다. 방향은 루마로만 찾는다.',
            links: [{ href: '#fig-cdef', label: '탐색기 →' }, { href: '#at-cdef', label: '표 →' }],
            refs: [['7.18.2', CD, 24438, 'luma'], ['7.18.2', CD, 24454, 'BitDepth'], ['7.18.2', CD, 24455, 'partial'], ['7.18.2', CD, 24469, 'Div_Table'], ['7.18.2', CD, 24474, 'Div_Table'],
              ['7.18.2', CD, 24493, 'bestCost'], ['7.18.2', CD, 24498, 'var'], ['7.18.2', CD, 24505, '840']] },
          { id: 't-cdefstr', name: '세기와 damping', ko: 'priStr · secStr · var 조정',
            text: '루마: priStr = `cdef_y_pri_strength`[ idx ] << ( BitDepth − 8 ), secStr = `cdef_y_sec_strength`[ idx ](읽은 2비트가 3이면 4) << ( BitDepth − 8 ). priStr = 0이면 dir = 0, 아니면 yDir. 그다음 priStr를 var로 조정한다: varStr = ( var >> 6 ) ? Min( FloorLog2( var >> 6 ), 12 ) : 0, priStr = var ? ( priStr × ( 4 + varStr ) + 8 ) >> 4 : 0 — 방향이 흐린 블록은 primary가 약해진다. damping = CdefDamping(`cdef_damping_minus_3` + 3) + ( BitDepth − 8 ). 크로마는 `cdef_uv_*` 세기를 var 조정 없이 쓰고, 방향은 Cdef_Uv_Dir[ SubsamplingX ][ SubsamplingY ][ yDir ], damping은 1 작다.',
            links: [{ href: '#fig-cdef', label: '탐색기 →' }],
            refs: [['7.18.1', CB, 24403, 'cdef_y_pri_strength'], ['7.18.1', CB, 24404, 'cdef_y_sec_strength'], ['7.18.1', CB, 24405, 'yDir'], ['7.18.1', CB, 24406, 'varStr'], ['7.18.1', CB, 24407, 'priStr'],
              ['7.18.1', CB, 24408, 'CdefDamping'], ['7.18.1', CB, 24413, 'Cdef_Uv_Dir'], ['7.18.1', CB, 24414, 'CdefDamping'], ['5.18.7.10', CDP, 4851, 'cdef_y_sec_strength']] },
          { id: 't-cdeffilter', name: '필터 식', ko: '7.18.3 — primary 4탭 · secondary 8탭 · constrain',
            text: '샘플 x마다 고른 방향 dir로 k = 0·1(거리 1·2)의 앞뒤 자리 4곳(primary)과, dir ± 2 방향의 같은 자리 8곳(secondary)을 읽는다(Cdef_Directions). 이웃마다 constrain( 이웃 − x, 세기, damping ) = 부호 × Clip3( 0, |차|, 세기 − ( |차| >> Max( 0, damping − FloorLog2( 세기 ) ) ) ) — 차가 작으면 그대로, 크면 0으로 줄어 에지를 넘지 않는다. 가중은 primary Cdef_Pri_Taps[ ( priStr >> ( BitDepth − 8 ) ) & 1 ](4·2 또는 3·3), secondary 2·1. 결과 = Clip3( 읽은 샘플들의 min, max, x + ( ( 8 + sum − ( sum < 0 ) ) >> 4 ) ). 필터 영역(타일 또는 프레임) 밖 이웃은 합·min·max에서 뺀다.',
            links: [{ href: '#fig-cdef', label: '탐색기 →' }],
            refs: [['7.18.3', CF, 24545, 'cdef_get_at'], ['7.18.3', CF, 24547, 'Cdef_Pri_Taps'], ['7.18.3', CF, 24553, 'dirOff'], ['7.18.3', CF, 24565, 'Clip3'], ['7.18.3', CF, 24574, '4, 2'],
              ['7.18.3', CF, 24588, 'dampingAdj'], ['7.18.3', CF, 24590, 'Clip3'], ['7.18.3', CF, 24602, 'is_inside_filter_region'], ['7.18.3', CF, 24615, 'Cdef_Directions']] },
          { id: 't-cdefsyntax', name: '구문 — 세기 벌과 블록 고르기', ko: '`cdef_params( )` · `read_cdef( )`',
            text: '프레임 헤더가 `cdef_strengths_minus_1` + 1벌(1..8)의 세기를 보낸다: 벌마다 `cdef_y_pri_zero`가 아니면 `cdef_y_pri_strength`(4비트), `cdef_y_sec_strength`(2비트), 크로마도 같은 꼴. 시퀀스의 CdefOnSkipTxfm이 ADAPTIVE면 프레임이 `cdef_on_skip_txfm_frame_enable`을 읽고, ALWAYS_ON·DISABLED면 1·0으로 정한다. 블록에서는 64×64의 첫 비-skip 블록(또는 skip도 거르는 프레임이면 첫 블록)이 `cdef_index0`·`cdef_index_minus_1`로 `cdef_idx`를 정하고, 벌이 하나면 읽지 않고 0. 블록이 64×64보다 크면 덮는 64×64 모두에 같은 값을 넣는다. 슈퍼블록마다 clear_cdef가 −1로 비운다.',
            refs: [['5.18.7.10', CDP, 4833, 'cdef_strengths_minus_1'], ['5.18.7.10', CDP, 4835, 'CDEF_ON_SKIP_TXFM_ADAPTIVE'], ['5.18.7.10', CDP, 4847, 'cdef_y_pri_strength'], ['5.4.10', SFC, 2013, 'cdef_on_skip_txfm_always_on'],
              ['5.20.10.1', RC, 10577, 'cdef_on_skip_txfm_frame_enable'], ['5.20.10.1', RC, 10589, 'cdef_index0'], ['5.20.10.1', RC, 10595, 'cdef_index_minus_1'], ['5.20.10.1', RC, 10603, 'cdef_idx'], ['5.20.2.1', DT, 5680, 'clear_cdef']] }
        ] },
        { id: 'g-ccso', name: 'CCSO', ko: 'cross component sample offset · 7.19', tools: [
          { id: 't-ccsoin', name: '입력과 단위', ko: 'CurrFrame 루마 → CdefFrame[ plane ]',
            text: '`ccso_planes`[ plane ]인 평면(루마 포함 세 평면 모두 가능)의 CdefFrame 샘플에, 같은 자리의 deblocking 뒤·CDEF 전 루마(CurrFrame[ 0 ])로 정한 오프셋을 더한다 — 루마 평면에 걸면 같은 성분 오프셋이 된다. on/off는 ( 1 << CcsoLumaSizeLog2 ) 루마 정사각마다 `ccso_blk` 하나다. 크기는 `ccso_unit_matches_sb_size`면 슈퍼블록 크기, 아니면 타일 시작 MI 위치(4 루마 샘플 단위)가 모두 64의 배수면 256, 32의 배수면 128, 그 밖 64. 무손실 세그먼트 샘플과 BRU 비활성 슈퍼블록은 고치지 않는다.',
            links: [{ href: '#fig-ccso', label: '분류기 →' }],
            refs: [['7.19', CCO, 24633, 'CcsoLumaSizeLog2'], ['7.19', CCO, 24637, 'ccso_planes'], ['7.19.1', CCA, 24680, 'CcsoBlks'], ['7.19.1', CCA, 24687, 'BRU_ACTIVE'], ['7.19.1', CCA, 24697, 'LosslessArray'],
              ['7.19.1', CCA, 24746, 'CurrFrame'], ['5.18.7.12', CCP, 5057, 'ccso_unit_matches_sb_size'], ['5.18.7.12', CCP, 5060, 'CcsoLumaSizeLog2'], ['5.18.7.12', CCP, 5064, 'CcsoLumaSizeLog2']] },
          { id: 't-ccsoclass', name: '분류 — 밴드와 에지', ko: 'band · ccso_score · Ccso_Pos',
            text: '밴드: band = c >> ( BitDepth − `ccso_max_band_log2` )(c = 같은 자리 루마), 밴드 수 1 << `ccso_max_band_log2`(64 이하). 에지: Ccso_Pos[ `ccso_ext_filter` ]가 주는 ( dy, dx )의 앞뒤 루마 두 자리를 c와 비교한다 — 차가 quantStep보다 크면 2, −quantStep보다 작으면 0, 그 밖 1. quantStep = CCSO_Quant_Sz[ `ccso_scale_idx` ][ `ccso_quant_idx` ](0..256). `ccso_edge_clf` = 1이면 "크다"를 1로 합쳐 클래스가 둘이 된다. `ccso_bo_only`면 에지 분류 없이 밴드만. 이웃 좌표는 타일(차단 시) 또는 프레임 안으로 Clip3한다. 에지 위치는 7종(값 7은 금지).',
            links: [{ href: '#fig-ccso', label: '분류기 →' }, { href: '#at-ccso', label: '표 →' }],
            refs: [['7.19.1', CCA, 24673, 'CCSO_Quant_Sz'], ['7.19.1', CCA, 24674, 'Ccso_Pos'], ['7.19.1', CCA, 24715, 'band'], ['7.19.1', CCA, 24720, 'ccso_score'], ['7.19.1', CCA, 24747, 'Clip3'],
              ['7.19.1', CCA, 24756, 'edgeClassifier'], ['7.19.1', CCA, 24776, 'edgeClassifier'], ['6.17.7.8', CCPS, 14004, 'ccso_ext_filter'], ['6.17.7.8', CCPS, 14008, 'CCSO_BAND_NUM']] },
          { id: 't-ccsooffset', name: '오프셋 표', ko: 'CcsoFilterOffset[ plane ][ band ][ cls0 ][ cls1 ]',
            text: '프레임 헤더가 평면마다 밴드 × 에지 클래스 × 에지 클래스 칸마다 `ccso_offset_idx`(tu(7), 0..7)를 보낸다. 오프셋 = Ccso_Offset[ idx ](0, 1, −1, 3, −3, 7, −7, −10) × ( `ccso_scale_idx` + 1 ). 칸 수는 ( 1 << `ccso_max_band_log2` ) × m × m, m = `ccso_bo_only`면 1, 아니면 CCSO_INPUT_INTERVAL(3) − `ccso_edge_clf`. 적용은 Clip1( CdefFrame + 오프셋 ). 오프셋은 프레임에 한 벌이고 블록은 켜고 끄기만 한다.',
            links: [{ href: '#fig-ccso', label: '분류기 →' }],
            refs: [['5.18.7.12', CCP, 5094, 'ccso_bo_only'], ['5.18.7.12', CCP, 5113, 'CCSO_INPUT_INTERVAL'], ['5.18.7.12', CCP, 5121, 'ccso_offset_idx'], ['5.18.7.12', CCP, 5122, 'Ccso_Offset'],
              ['5.18.7.12', CCP, 5124, 'CcsoFilterOffset'], ['5.18.7.12', CCP, 5137, '-10'], ['7.19.1', CCA, 24731, 'CcsoFilterOffset'], ['3', SYM, 559, 'CCSO_INPUT_INTERVAL']] },
          { id: 't-ccsoreuse', name: '재사용과 블록 구문', ko: '`reuse_ccso` · `sb_reuse_ccso` · `ccso_blk`',
            text: '인트라·스위치 프레임이 아니면 평면마다 `reuse_ccso`(파라미터를 참조 프레임에서)와 `sb_reuse_ccso`(블록 on/off까지)를 읽고, 둘 중 하나면 `ccso_ref_idx`로 참조를 고른다. 블록에서는 CCSO 블록의 첫 4×4 자리 블록이 켜진 평면마다(`sb_reuse_ccso`가 아니면) `ccso_blk`를 읽는다.',
            refs: [['5.18.7.12', CCP, 5081, 'reuse_ccso'], ['5.18.7.12', CCP, 5082, 'sb_reuse_ccso'], ['5.18.7.12', CCP, 5086, 'ccso_ref_idx'], ['6.17.7.8', CCPS, 13975, 'sb_reuse_ccso'],
              ['5.20.10.2', RCC, 10621, 'MiRow'], ['5.20.10.2', RCC, 10627, 'ccso_blk'], ['6.19.9.2', RCCS, 15305, 'ccso_blk']] }
        ] },
        { id: 'g-lr', name: 'Loop restoration', ko: 'loop restoration · 7.20.1~7.20.4', tools: [
          { id: 't-lrtypes', name: '유형', ko: 'RESTORE_NONE · PC_WIENER · WIENER_NONSEP · SWITCHABLE',
            text: '복원 유형은 RESTORE_NONE(0), RESTORE_PC_WIENER(1, 화소 분류 Wiener), RESTORE_WIENER_NONSEP(2, 비분리 Wiener), RESTORE_SWITCHABLE(3) 넷이다. 시퀀스 헤더 `lr_tools_disable`[ 루마·크로마 ][ 유형 ]이 끈 도구를 빼고, 프레임 헤더가 평면마다 `tool_index`(ns( n ))로 FrameRestorationType을 고른다(쓸 도구가 둘 이상일 때만 SWITCHABLE이 후보). 크로마의 PC_WIENER는 늘 꺼져 있다. 복원 단위마다 FrameRestorationType이 단일 도구면 `use_wiener_ns`·`use_pc_wiener`로 쓸지, SWITCHABLE이면 `flex_restoration_type`으로 어느 도구인지 고른다. 분리형(가로·세로) Wiener나 다른 복원 필터는 이 규격본에 없다.',
            refs: [['6.17.7.7', LRPS, 13910, 'RESTORE_NONE'], ['6.17.7.7', LRPS, 13911, 'RESTORE_PC_WIENER'], ['6.17.7.7', LRPS, 13912, 'RESTORE_WIENER_NONSEP'], ['6.17.7.7', LRPS, 13913, 'RESTORE_SWITCHABLE'],
              ['5.4.10', SFC, 1995, 'lr_tools_disable'], ['5.18.7.11', LRP, 4895, 'allowSwitchable'], ['5.18.7.11', LRP, 4897, 'tool_index'], ['5.20.10.5', RLU, 10711, 'use_wiener_ns'], ['5.20.10.5', RLU, 10719, 'flex_restoration_type']] },
          { id: 't-lrunit', name: '복원 단위', ko: 'LoopRestorationSize · `read_lr( )`',
            text: '복원 단위 크기 LoopRestorationSize[ plane ]는 RESTORATION_TILESIZE_MAX(512)를 줄인 값이다. 루마는 `lr_luma_use_half_size`면 256, 슈퍼블록 256이면 512, `lr_luma_use_max_size`면 512, 슈퍼블록 128이면 128, 그 밖에는 `lr_luma_use_quarter_size`로 128 또는 64. 크로마는 512 >> Max( SubsamplingX, SubsamplingY )에서 같은 규칙으로 줄이고(U·V 같음), 64 >> SubsamplingY 이상이어야 한다. 단위 수는 타일 크기를 단위로 반올림해 센다(Max( ( 크기 + 단위 / 2 ) / 단위, 1 )) — 끝 단위가 반 단위 미만이면 앞 단위에 붙는다. 슈퍼블록 첫머리의 `read_lr( )`가 그 슈퍼블록이 새로 덮는 단위마다 `read_lr_unit( )`을 읽는다.',
            links: [{ href: '#at-lrsize', label: '표 →' }],
            refs: [['5.18.7.11', LRP, 4964, 'lr_luma_use_half_size'], ['5.18.7.11', LRP, 4967, 'BLOCK_256X256'], ['5.18.7.11', LRP, 4977, 'lr_luma_use_quarter_size'], ['5.18.7.11', LRP, 4983, 'RESTORATION_TILESIZE_MAX'],
              ['5.18.7.11', LRP, 5003, 'LoopRestorationSize'], ['6.17.7.7', LRPS, 13943, 'SubsamplingY'], ['5.20.10.4', RL, 10702, 'unitSize'], ['5.20.10.4', RL, 10689, 'read_lr_unit'], ['5.20.3.1', DP, 5812, 'read_lr']] },
          { id: 't-stripe', name: 'stripe와 읽는 샘플', ko: 'get source sample · 64줄 · 위로 8',
            text: '복원은 4×4 블록마다 돌지만 64 루마 줄 높이의 stripe 단위로 경계를 둔다 — stripe는 타일 위에서 8줄 올려 시작한다(맨 위 stripe는 잘려 56줄). 거를 샘플은 get_source_sample이 읽는다: stripe 안이면 CdefFrame(CDEF·CCSO 뒤), stripe 위·아래면 CurrFrame(deblocking 뒤, CDEF·CCSO 전)에서 읽되 두 줄까지만 — 셋째 줄 요청은 둘째 줄 값으로 준다. 좌우·위아래는 타일(차단 시) 또는 프레임 안으로 Clip3. 그래서 stripe 경계 밖 CDEF 결과를 기다리지 않아도 된다.',
            links: [{ href: '#at-chain', label: '배열 표 →' }],
            refs: [['7.20', LRO, 24798, 'stripes'], ['7.20.1', LRB, 24880, 'stripeNum'], ['7.20.1', LRB, 24882, 'offset upwards by 8'], ['7.20.1', LRB, 24904, 'unclippedStripeStartY'], ['7.20.1', LRB, 24922, 'LumaStripeStartY'],
              ['7.20.2', GSS, 24986, 'CDEF'], ['7.20.2', GSS, 24998, 'stripeStartY'], ['7.20.2', GSS, 25004, 'CdefFrame'], ['7.20.2', GSS, 25008, 'two lines']] },
          { id: 't-wienerns', name: 'Non-separable Wiener 필터', ko: '7.20.3 — 루마 32탭 · 크로마 12 + 루마 12탭',
            text: '비분리(2차원) 필터다. 루마는 가운데 m 둘레 32자리(가로·세로 4까지, 대각 3까지)의 차분 ( 이웃 − m )에 계수를 곱해 더하고, 대칭인 두 자리가 계수 하나를 같이 써서 계수는 16개다. s = m << 7 + Σ, 결과 Clip1( Round2( s, 7 ) ). 차분에 곱하므로 가운데 계수가 따로 없고 차분을 자르지(clipping) 않는다. 크로마는 크로마 12자리(계수 0..5)에 더해, 같은 배치의 루마 12자리 차분(get_luma_sample — 4:2:0은 `cfl_ds_filter_index`가 0·3이면 2×2 평균, 1이면 왼쪽 두 샘플 평균, 2면 내리지 않고 한 샘플)에 계수 6..17을 하나씩 곱한다 — 교차 성분 탭이다.',
            links: [{ href: '#fig-wiener', label: '탭 배치 →' }],
            refs: [['7.20.3', WNS, 25021, 'non-separable'], ['7.20.3', WNS, 25023, 'luma samples'], ['7.20.3', WNS, 25038, 'WIENER_NS_PREC_BITS'], ['7.20.3', WNS, 25049, 'diff'], ['7.20.3', WNS, 25061, 'i + 6'],
              ['7.20.3', WNS, 25068, 'lumaDiff'], ['7.20.3', WNS, 25073, 'Round2'], ['7.20.3', WNS, 25113, 'cfl_ds_filter_index'], ['7.20.3', WNS, 25085, '{ 1, 0, 0 }'], ['3', SYM, 880, 'WIENER_NS_TAPS_Y']] },
          { id: 't-wienercoef', name: 'Wiener 계수 신호', ko: '`read_wienerns_filter( )` · bank · subset',
            text: '계수는 복원 단위마다 블록 구문에서(`frame_filters_on` = 0), 또는 프레임 헤더에서 프레임 하나에(= 1, 이때 `temporal_pred_flag`면 참조 프레임의 프레임 필터를 그대로 복사) 온다. 단위 계수는 평면·클래스마다 최근 필터 LR_BANK_SIZE(4)개를 담은 bank에서 `use_bank`로 기준 필터를 고르고, `merged_param`이면 그 값을 그대로 쓰며, 아니면 `wiener_ns_length`로 고른 subset의 계수만 기준값 둘레로 부호화된 값으로 읽는다(나머지 0). 크로마는 `wiener_ns_uv_sym`이면 루마 탭 계수를 둘씩 묶어 읽는다. 각 계수 범위는 Wiener_Ns_Taps_Min..Min + 2^K − 1(K = 4..6). 타일 시작에서 bank 첫 칸은 범위의 가운데 값이다.',
            links: [{ href: '#fig-wiener', label: '탭 배치 →' }],
            refs: [['5.18.7.11', LRP, 4913, 'frame_filters_on'], ['5.18.7.11', LRP, 4918, 'temporal_pred_flag'], ['5.20.10.6', RW, 10805, 'merged_param'], ['5.20.10.6', RW, 10812, 'use_bank'], ['5.20.10.6', RW, 10845, 'wiener_ns_length'],
              ['5.20.10.6', RW, 10855, 'wiener_ns_uv_sym'], ['5.20.10.6', RW, 10866, 'Wiener_Ns_Taps_Present'], ['5.20.10.6', RW, 10871, 'decode_signed_4part'], ['5.20.2.1', DT, 5663, 'RefLrWienerNs'], ['3', SYM, 700, 'LR_BANK_SIZE']] },
          { id: 't-pcwiener', name: 'Pixel classified Wiener', ko: '7.20.4 — 고정 필터 · 루마 전용',
            text: '계수를 보내지 않는다. 4×4 블록마다 블록에 사방 한 샘플 테를 두른 6×6 자리(블록 왼쪽 위 기준 dy, dx = −1..4)에서 세로·반대각·대각 2차 차분 절댓값 합과 skip(LrTxSkip) 수를 구해 Pc_Wiener_Normalizer로 늘리고, `base_q_idx`의 스텝과 skip 수에 따른 치우침(get_qval_given_tskip)을 더해 특징 넷을 3비트씩 양자화한다 → 12비트 lutInput → Pc_Wiener_Lut_To_Class(4096 → 256 클래스) → Pc_Wiener_Sub_Classify[ 세트 ][ 클래스 ] → 64개 필터 중 하나. 세트는 `base_q_idx` < 130·190·220으로 넷(get_filter_set_index). 필터는 25탭(가운데 포함, 대칭 쌍이 계수 공유, 계수 13개)이고 차분이 아니라 샘플에 곱한다: Clip1( Round2( m << 7 + Σ 샘플 × 계수, 7 ) ).',
            links: [{ href: '#fig-pcw', label: '분류기 →' }, { href: '#at-pcw', label: '표 →' }],
            refs: [['7.20.4', PCW, 25169, 'base_q_idx'], ['7.20.4', PCW, 25176, 'get_box_features'], ['7.20.4', PCW, 25179, 'get_qval_given_tskip'], ['7.20.4', PCW, 25182, 'lutInput'], ['7.20.4', PCW, 25184, 'Pc_Wiener_Lut_To_Class'],
              ['7.20.4', PCW, 25192, 'Pc_Wiener_Sub_Classify'], ['7.20.4', PCW, 25198, 'Pc_Wiener_Filters'], ['7.20.4', PCW, 25233, 'PC_WIENER_LEAD'], ['5.18.7.11', LRP, 5016, '130'], ['5.4.10', SFC, 1995, 'RESTORE_PC_WIENER']] },
          { id: 't-lrclasses', name: '프레임 Wiener의 클래스', ko: 'NumFilterClasses · SubclassLookup',
            text: '루마에서 `frame_filters_on`이면 `num_filter_classes_idx`로 클래스 수 NumFilterClasses(1, 2, 3, 4, 6, 8, 12, 16)를 정하고, 클래스마다 프레임 Wiener 필터를 하나씩 보낸다. NumFilterClasses > 1이면 복원 블록마다 먼저 PC Wiener 분류만 돌려(skipFilter = 1) 256 클래스를 FilterClass에 두고, SubclassLookup = Pc_Wiener_Sub_Classify2[ 세트 ][ `num_filter_classes_idx` ]로 프레임 필터 번호를 고른다. 프레임 필터는 0 필터, 이미 보낸 클래스, 참조 프레임의 프레임 필터, PC Wiener 고정 필터를 옮긴 것(get_translated_pc_wiener) 중 하나를 기준으로 고른 뒤(matchIndices) 그 둘레로 부호화한다.',
            links: [{ href: '#fig-pcw', label: '분류기 →' }],
            refs: [['5.18.7.11', LRP, 4948, 'num_filter_classes_idx'], ['5.18.7.11', LRP, 4955, 'Pc_Wiener_Sub_Classify2'], ['5.18.7.11', LRP, 5036, '16'], ['7.20.1', LRB, 24935, 'NumFilterClasses'], ['7.20.3', WNS, 25041, 'SubclassLookup'],
              ['5.20.10.6', RW, 10794, 'matchIndices'], ['5.20.10.6', RW, 10951, 'get_translated_pc_wiener'], ['9.8', LRT, 28647, 'Pc_Wiener_Sub_Classify2']] }
        ] },
        { id: 'g-gdf', name: 'GDF', ko: 'guided detail filter · 7.20.5', tools: [
          { id: 't-gdfon', name: '켜기와 단위', ko: '`gdf_frame_enable` · `gdf_per_block` · GdfBlkSize',
            text: '`enable_gdf`이고 CodedLossless가 아니면 프레임 헤더가 `gdf_frame_enable`(단일 그림 헤더면 1)을 읽는다. 켜지면 루마에만, FrameRestorationType과 상관없이 모든 4×4 블록에 걸 수 있다. GDF 블록 크기는 Max( 슈퍼블록 폭, GDF_MIN_SIZE(128) ) — `gdf_unit_matches_sb_size`면 슈퍼블록 폭, 64 슈퍼블록에서 타일 시작이 16 MI 단위 홀수 자리를 쓰면 64. 프레임이 한 블록보다 크거나 타일 경계에서 필터를 끊으면 `gdf_per_block`을 읽고, 1이면 GDF 블록마다 첫 슈퍼블록이 `use_gdf`를 읽는다. `gdf_pic_qc_idx`(2비트)는 표 고르기의 qindex 단계에 더하고, `gdf_pic_scale_idx`가 GdfPixScale = 1 + 값을 정한다.',
            links: [{ href: '#fig-gdf', label: '흐름 →' }],
            refs: [['5.18.7.9', GDFP, 4772, 'CodedLossless'], ['5.18.7.9', GDFP, 4778, 'gdf_frame_enable'], ['5.18.7.9', GDFP, 4783, 'GDF_MIN_SIZE'], ['5.18.7.9', GDFP, 4795, 'gdfBlkSize'], ['5.18.7.9', GDFP, 4803, 'gdf_per_block'],
              ['5.18.7.9', GDFP, 4809, 'GdfPixScale'], ['7.20', LRO, 24811, 'gdf_frame_enable'], ['5.20.10.3', RG, 10656, 'use_gdf'], ['6.17.7.5', GDFPS, 13880, 'gdf_pic_qc_idx']] },
          { id: 't-gdfidx', name: '표 고르기', ko: 'qpIdx · refDstIdx',
            text: '표 묶음은 [ refDstIdx ][ qpIdx ]로 고른다. qpIdx = Clip3( 0, 2, ( `base_q_idx` − qpBase − 24 × ( BitDepth − 8 ) − 37 ) / 25 ) + `gdf_pic_qc_idx`(qpBase는 인트라 85, 그 밖 110) — 0..5. refDstIdx는 인트라 프레임 0, 아니면 앞 두 참조(제한된 참조 제외)까지의 |FrameDistance| 최댓값 maxDist로 0이면 5, 1이면 1, 2면 2, 3..5면 3, 6..10이면 4, 11 이상 5. 인트라(refDstIdx 0)는 양자화 칸 수 scale = 8, 그 밖 5.',
            links: [{ href: '#fig-gdf', label: '흐름 →' }, { href: '#at-gdf', label: '표 →' }],
            refs: [['7.20.1', LRB, 24946, 'qpBase'], ['7.20.1', LRB, 24947, 'qpDiff'], ['7.20.1', LRB, 24948, 'gdf_pic_qc_idx'], ['7.20.1', LRB, 24954, 'RESTRICTED_OH'], ['7.20.1', LRB, 24959, 'refDstIdx'],
              ['7.20.1', LRB, 24969, 'refDstIdx'], ['7.20.5', GDF, 25389, 'scale']] },
          { id: 't-gdfclass', name: '곡률과 분류', ko: 'grad · gdfCls',
            text: 'GDF는 4×4 블록 단위로 부른다(apply_gdf_filter( x, y, …, 4, 4 )). 블록 둘레 6×6 자리마다 네 방향(세로 GDF_VER, 가로 GDF_HOR, 두 대각)의 곡률 | 2b − a − c |를 구하고, 2×2 샘플마다 그 둘레 4×4 곡률 합 str로 클래스 cls = ( 세로 > 가로 ? 0 : 1 ) | ( 대각0 > 대각1 ? 0 : 2 )를 정한다(0..3).',
            links: [{ href: '#fig-gdf', label: '흐름 →' }],
            refs: [['7.20.1', LRB, 24971, 'apply_gdf_filter'], ['7.20.5', GDF, 25318, 'curvature'], ['7.20.5', GDF, 25340, 'grad'], ['7.20.5', GDF, 25360, 'grad_sum'], ['7.20.5', GDF, 25362, 'GDF_VER'],
              ['7.20.5', GDF, 25363, 'GDF_DIAG0'], ['3', SYM, 629, 'GDF_VER']] },
          { id: 't-gdffeat', name: '특징과 표 조회', ko: '22 특징 → 3 가중합 → pos → 오차 표',
            text: '샘플마다 특징 22개를 만든다. k < 18은 Gdf_Coords[ k ]의 앞뒤 두 자리와 가운데의 차를 각각 ±alpha(Gdf_Alpha[ refDstIdx ][ qpIdx ][ k ][ cls ])로 잘라 더하고 ±512 안으로, k = 18..21은 네 방향 곡률 합(8비트는 >> 2, 그 밖 >> 4)을 alpha 이하로. 특징에 Gdf_Weight를 곱해 세 합을 만들고 Gdf_Bias를 더해 Round2Signed( · × scale, 15 )를 −scale..scale − 1로 자른다. 세 값을 2 × scale 진법으로 이어 붙인 pos가 오차 표 자리다 — 인트라 Gdf_Intra_Error[ qpIdx ][ pos ](4096칸), 그 밖 Gdf_Inter_Error[ refDstIdx − 1 ][ qpIdx ][ pos ](1000칸). 필터 계수로 샘플을 섞는 것이 아니라, 특징으로 표 자리를 찾아 보정값을 꺼낸다.',
            links: [{ href: '#fig-gdf', label: '흐름 →' }, { href: '#at-gdf', label: '표 →' }],
            refs: [['7.20.5', GDF, 25407, 'Gdf_Alpha'], ['7.20.5', GDF, 25418, 'alpha'], ['7.20.5', GDF, 25424, 'comb'], ['7.20.5', GDF, 25428, 'BitDepth'], ['7.20.5', GDF, 25433, 'alpha'],
              ['7.20.5', GDF, 25437, 'Gdf_Weight'], ['7.20.5', GDF, 25443, 'Gdf_Bias'], ['7.20.5', GDF, 25445, 'pos'], ['7.20.5', GDF, 25450, 'Gdf_Inter_Error'], ['9.8', LRT, 28637, 'Gdf_Alpha']] },
          { id: 't-gdfapply', name: '보정과 입력', ko: 'GdfPixScale · LrFrame',
            text: 'LrFrame 루마 = Clip1( LrFrame + Round2Signed( err × GdfPixScale, 12 − BitDepth ) ). 더하는 곳은 그 블록에서 Wiener가 이미 쓴 LrFrame이지만, 특징과 곡률은 get_luma_source_sample — stripe 안 CdefFrame(CDEF·CCSO 뒤), stripe 밖 CurrFrame — 에서 읽는다. 그래서 GDF는 Wiener 결과를 입력으로 받지 않고, 같은 입력에서 따로 만든 보정을 그 위에 더하는 병렬 갈래다. 무손실 4×4와 `use_gdf` = 0인 GDF 블록은 건너뛴다.',
            links: [{ href: '#fig-chain', label: '흐름 그림 →' }],
            refs: [['7.20.5', GDF, 25453, 'GdfPixScale'], ['7.20.5', GDF, 25350, 'get_luma_source_sample'], ['7.20.1', LRB, 24940, 'guided detail filter'], ['7.20.1', LRB, 24945, 'GdfBlks'],
              ['7.20.1', LRB, 24842, 'LosslessArray'], ['7.20.2', GSS, 25004, 'CdefFrame']] }
        ] }
      ],
      after: '루프 필터가 끝난 LrFrame이 참조 프레임 슬롯에 저장되고(7.23) 출력 과정이 그 일부를 잘라 OutY·OutU·OutV로 내보낸다(7.21) — film grain은 그 출력 배열에만 더한다.'
    },

    figure: {
      lead: '계산을 규격과 대조할 수 있는 것만 값을 바꿔 보는 그림으로 만들었습니다. Div_Table·Cdef_Directions·CCSO_Quant_Sz·Wiener 탭 배치 같은 본문 표는 규격서에서, Side_Thresholds·W_Mult·Q_First·Q_Thresh_Mults·PC Wiener 표·GDF 표는 첨부 표에서 스크립트로 옮겼습니다.',
      notes: [
        { text: '7.20.5의 get_gdf_sample은 설명 문장이 "현재 stripe에서 샘플을 얻되 stripe 끝에서 반사한다"고 적지만, 함수 본문은 get_luma_source_sample( x, y )를 부를 뿐이고 이 함수(7.20.2)는 반사가 아니라 stripe 밖 두 줄까지 CurrFrame을 읽고 그 너머는 둘째 줄로 고정한다. 또 7.20.5의 입력 stripeEndY(7.20.1이 unclippedStripeEndY를 넘김)는 과정 본문에서 쓰이지 않는다. 그림은 본문(함수) 쪽을 따랐다.', refs: [['7.20.5', GDF, 25346, 'reflection'], ['7.20.5', GDF, 25350, 'get_luma_source_sample'], ['7.20.5', GDF, 25316, 'stripeEndY'], ['7.20.1', LRB, 24971, 'unclippedStripeEndY'], ['7.20.2', GSS, 24998, 'stripeStartY']] },
        { text: 'CDEF의 primary 탭 가중 Cdef_Pri_Taps[ ( priStr >> coeffShift ) & 1 ]과 secondary 가중의 첫 첨자는 var로 조정한 priStr로 고른다(7.18.1 다섯째 단계 뒤에 7.18.3을 부름). 방향 dir를 0으로 둘지는 조정 전 priStr로 정한다. 그림은 이 차례를 그대로 따랐다.', refs: [['7.18.1', CB, 24405, 'priStr'], ['7.18.1', CB, 24407, 'priStr'], ['7.18.3', CF, 24547, 'coeffShift']] },
        { text: 'TIP 디블로킹(7.16)은 수직 모서리의 너비 상한에 vertTileEdge를 sbEdge 자리로 넣는다 — 타일 경계를 넘어 거르는 경우에도 P쪽 너비가 줄어든다. 수평 모서리는 64 줄 격자(horz64Edge)를 넣고, 타일 경계는 차단 여부만 본다. 7.17의 sbEdge도 수직 타일 경계를 포함한다.', refs: [['7.16', TIPD, 23693, 'vertTileEdge'], ['7.16', TIPD, 23716, 'horz64Edge'], ['7.17.2', DE, 23841, 'tileVertEdge']] },
        { text: '이 카드의 qindex는 블록에 저장된 LumaQIndex·ChromaQIndex(블록을 복호할 때의 CurrentQIndex)다. 7.17.6은 그 값을 CurrentQIndex로 둔 채 get_qindex( 0, segment )를 부르므로, `delta_q_present`면 세그먼트 SEG_LVL_ALT_Q가 그 위에 더해지고, 아니면 `base_q_idx`에 더해진다. 계산기의 qindex 칸은 get_qindex의 결과로 보면 된다.', refs: [['5.20.4.1', DB, 6584, 'LumaQIndex'], ['7.17.6', DSS, 24132, 'CurrentQIndex'], ['7.14.2', DQF, 22957, 'CurrentQIndex']] }
      ],
      tables: [
        { id: 'at-chain', title: '과정별 입력·출력 배열 — 7.2 · 7.16~7.20',
          columns: ['과정', '읽는 배열', '쓰는 배열', '켜는 값'],
          rows: [
            { cells: ['Deblocking', 'CurrFrame', 'CurrFrame (제자리)', '`apply_deblocking_filter`[ 0..3 ] — 평면·방향마다'], refs: [['7.17.1', DG, 23773, 'CurrFrame'], ['7.17.1', DG, 23782, 'apply_deblocking_filter']] },
            { cells: ['CDEF', 'CurrFrame', 'CdefFrame (블록마다 복사 뒤 덮음)', '`cdef_frame_enable` → 64×64 `cdef_idx`'], refs: [['7.18', CP, 24315, 'CdefFrame'], ['7.18.1', CB, 24355, 'CdefFrame']] },
            { cells: ['CCSO', 'CurrFrame 루마 (분류) + CdefFrame', 'CdefFrame (더함)', '`ccso_planes`[ plane ] → `ccso_blk`'], refs: [['7.19', CCO, 24629, 'CdefFrame'], ['7.19.1', CCA, 24730, 'CdefFrame']] },
            { cells: ['Wiener NS · PC Wiener', 'stripe 안 CdefFrame · 밖 CurrFrame (두 줄까지)', 'LrFrame (CdefFrame 복사에서 시작)', 'FrameRestorationType → 단위의 LrType'], refs: [['7.20', LRO, 24800, 'LrFrame'], ['7.20.2', GSS, 24999, 'CurrFrame'], ['7.20.3', WNS, 25074, 'LrFrame']] },
            { cells: ['GDF (루마)', '같은 get_source_sample 샘플', 'LrFrame (더함)', '`gdf_frame_enable` → `use_gdf`'], refs: [['7.20.5', GDF, 25350, 'get_luma_source_sample'], ['7.20.5', GDF, 25452, 'LrFrame']] },
            { cells: ['TIP 디블로킹 (TIP 출력 프레임)', 'CurrFrame', 'CurrFrame → LrFrame = CurrFrame', '`apply_deblocking_filter_tip`'], refs: [['7.16', TIPD, 23663, 'CurrFrame'], ['7.2', WR, 15394, 'LrFrame']] }
          ] },
        { id: 'at-dbfwidth', title: 'filterSize → 너비 상한 (7.17.3)',
          columns: ['filterSize', 'maxWidthPos 루마', 'maxWidthPos 크로마', 'sbEdge일 때 maxWidthNeg 루마 · 크로마'],
          rows: [
            { cells: ['4 이하', '1', '1', '1 · 1'], refs: [['7.17.3', DMW, 24056, 'maxWidthPos']] },
            { cells: ['8', '3', '3', '3 · 2'] },
            { cells: ['16', '6', '4', '6 · 2'], refs: [['7.17.3', DMW, 24060, 'maxWidthPos']] },
            { cells: ['32 · 64', '8', '4', '6 · 2'], refs: [['7.17.3', DMW, 24062, 'maxWidthPos'], ['7.17.3', DMW, 24065, 'maxWidthNeg']] }
          ] },
        { id: 'at-dbfmult', title: '너비별 곱수 — Q_Thresh_Mults · W_Mult · Q_First (첨부 표)',
          lead: 'width − 1을 첨자로 쓴다. 9.2는 너비 5·7이 나오지 않아 4·6번 칸은 쓰이지 않는다고 적는다. Q_First는 dist − 4(0·2·4)만 쓴다.',
          columns: ['첨자', 'Q_Thresh_Mults', 'W_Mult', 'Q_First'],
          rows: range(0, 7).map(function (i) {
            var r = { cells: [String(i), String(TB.Q_Thresh_Mults[i]), String(TB.W_Mult[i]), String(TB.Q_First[i])] };
            if (i === 0) { r.refs = [['9.2', 'q_thresh_mults.h', TB.src.Q_Thresh_Mults[1], 'Q_Thresh_Mults', 'av2tables'], ['9.2', 'w_mult.h', TB.src.W_Mult[1], 'W_Mult', 'av2tables'], ['9.2', 'q_first.h', TB.src.Q_First[1], 'Q_First', 'av2tables']]; }
            return r;
          }).concat([{ cells: ['8', '—', '—', String(TB.Q_First[8])] }]) },
        { id: 'at-side', title: 'qindex(lvl) → qThr · side (7.17.5, 한쪽 값)',
          lead: 'DfDeltaQ = 0, 무손실 아님으로 계산한 값입니다(Side_Thresholds는 첨부 표 296칸). 같은 lvl이라도 10비트는 qInd가 48 작고 시프트가 달라 side가 다릅니다. side = 0이면 그 블록 쪽은 거르는 데 기여하지 않습니다.',
          columns: ['lvl', 'get_q', '8비트 qThr · side', '10비트 qThr · side'],
          rows: [0, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 255, 280, 303].map(function (q, k) {
            var a = q <= 255 ? thr(q, 8) : null, b = thr(q, 10);
            var r = { cells: [String(q), String(q === 0 ? TB.Ac_Qlookup[0] : qlookup(q)), a ? a.join(' · ') : '— (MaxQ 255)', b.join(' · ')] };
            if (k === 0) { r.refs = [['7.17.5', DAS, 24113, 'qThr'], ['7.17.5', DAS, 24115, 'side'], ['9.2', 'side_thresholds.h', TB.src.Side_Thresholds[1], 'Side_Thresholds', 'av2tables']]; }
            return r;
          }) },
        { id: 'at-cdef', title: 'CDEF 방향 표 — Cdef_Directions · Cdef_Uv_Dir · 탭 가중',
          lead: '( dy, dx )는 k = 0(거리 1)·k = 1(거리 2)의 + 자리이며, − 자리는 부호를 뒤집는다. 크로마 방향은 4:2:0·4:4:4면 yDir 그대로, 4:2:2(SubsamplingX 1, Y 0)면 표가 바꾼다.',
          columns: ['방향', 'k = 0', 'k = 1', '4:2:2 크로마 방향'],
          rows: range(0, 7).map(function (k) {
            var d = TB.Cdef_Directions[k], r = { cells: [String(k), '( ' + d[0].join(', ') + ' )', '( ' + d[1].join(', ') + ' )', String(TB.Cdef_Uv_Dir[1][0][k])] };
            if (k === 0) { r.refs = [['7.18.3', CF, TB.src.Cdef_Directions[1], 'Cdef_Directions'], ['7.18.1', CB, TB.src.Cdef_Uv_Dir[1], 'Cdef_Uv_Dir']]; }
            return r;
          }).concat([{ cells: ['탭 가중', 'Cdef_Pri_Taps ' + TB.Cdef_Pri_Taps.map(function (t) { return '{ ' + t.join(', ') + ' }'; }).join(' · '), 'Cdef_Sec_Taps ' + TB.Cdef_Sec_Taps.map(function (t) { return '{ ' + t.join(', ') + ' }'; }).join(' · '), '—'],
            refs: [['7.18.3', CF, TB.src.Cdef_Pri_Taps[1], 'Cdef_Pri_Taps'], ['7.18.3', CF, TB.src.Cdef_Sec_Taps[1], 'Cdef_Sec_Taps']] },
            { cells: ['Div_Table[ 1..8 ]', '선 길이 n에 곱하는 840 / n', TB.Div_Table.slice(1).join(', '), '—'], refs: [['7.18.2', CD, 24474, 'Div_Table'], ['7.18.2', CD, TB.src.Div_Table[1], 'Div_Table']] }]) },
        { id: 'at-ccso', title: 'CCSO 표 — CCSO_Quant_Sz · Ccso_Pos · Ccso_Offset',
          columns: ['첨자', 'CCSO_Quant_Sz[ scale ][ 0..3 ]', 'Ccso_Pos ( dy, dx )', 'Ccso_Offset'],
          rows: range(0, 7).map(function (i) {
            var r = { cells: [String(i), i < 4 ? TB.CCSO_Quant_Sz[i].join(', ') : '—', i < 7 ? '( ' + TB.Ccso_Pos[i].join(', ') + ' )' : '— (값 7 금지)', String(TB.Ccso_Offset[i])] };
            if (i === 0) { r.refs = [['7.19.1', CCA, TB.src.CCSO_Quant_Sz[1], 'CCSO_Quant_Sz'], ['7.19.1', CCA, TB.src.Ccso_Pos[1], 'Ccso_Pos'], ['5.18.7.12', CCP, TB.src.Ccso_Offset[1], 'Ccso_Offset']]; }
            return r;
          }) },
        { id: 'at-lrsize', title: '루마 복원 단위 크기 — LoopRestorationSize[ 0 ] (5.18.7.11)',
          lead: '루마 복원을 쓰는 프레임만 읽습니다. 크로마는 512 >> Max( SubsamplingX, SubsamplingY )(4:2:0이면 256)에서 같은 플래그 규칙으로 줄입니다.',
          columns: ['슈퍼블록', 'lr_luma_use_half_size', 'lr_luma_use_max_size', 'lr_luma_use_quarter_size', '크기'],
          rows: [
            { cells: ['아무것', '1', '—', '—', '256'], refs: [['5.18.7.11', LRP, 4966, 'shift']] },
            { cells: ['256×256', '0', '—', '—', '512'], refs: [['5.18.7.11', LRP, 4968, 'shift']] },
            { cells: ['128×128 · 64×64', '0', '1', '—', '512'] },
            { cells: ['128×128', '0', '0', '—', '128'], refs: [['5.18.7.11', LRP, 4974, 'shift']] },
            { cells: ['64×64', '0', '0', '1 · 0', '128 · 64'], refs: [['5.18.7.11', LRP, 4977, 'lr_luma_use_quarter_size']] }
          ] },
        { id: 'at-pcw', title: 'PC Wiener 특징 상수 (7.20.4)',
          lead: '특징 i마다 Normalizer, get_qval_given_tskip의 가중 셋과 오프셋입니다. Normalizer[ 4 ](= 7)는 skip 수에 곱합니다. 필터 세트는 `base_q_idx` < 130 → 0, < 190 → 1, < 220 → 2, 그 밖 3.',
          columns: ['i', '특징', 'Pc_Wiener_Normalizer', 'Mode_Weights', 'Mode_Offsets'],
          rows: range(0, 3).map(function (i) {
            var r = { cells: [String(i), ['0 (늘 0)', '세로 2차 차분', '반대각 2차 차분', '대각 2차 차분'][i], String(TB.Pc_Wiener_Normalizer[i]), TB.Mode_Weights[i].join(', '), String(TB.Mode_Offsets[i])] };
            if (i === 0) { r.refs = [['7.20.4', PCW, TB.src.Pc_Wiener_Normalizer[1], 'Pc_Wiener_Normalizer'], ['7.20.4', PCW, TB.src.Mode_Weights[1], 'Mode_Weights'], ['7.20.4', PCW, TB.src.Mode_Offsets[1], 'Mode_Offsets']]; }
            return r;
          }).concat([{ cells: ['skip', 'LrTxSkip 수', String(TB.Pc_Wiener_Normalizer[4]), '—', '—'], refs: [['7.20.4', PCW, 25245, 'PC_WIENER_NUM_FEATURES']] }]) },
        { id: 'at-gdf', title: 'GDF 표의 차원과 Gdf_Coords',
          lead: '첨부 표의 선언 차원입니다. Gdf_Coords는 ( dy, dx ) 18자리이고 각 자리의 반대편 ( −dy, −dx )도 함께 읽습니다 — 세로 6줄, 가로 6열까지 닿습니다.',
          columns: ['표', '차원', '첨자'],
          rows: [
            { cells: ['Gdf_Alpha', TB.src.Gdf_Alpha[2].join(' × '), '[ refDstIdx ][ qpIdx ][ k ][ cls ]'], refs: [['9.8', 'gdf_alpha.h', TB.src.Gdf_Alpha[1], 'Gdf_Alpha', 'av2tables']] },
            { cells: ['Gdf_Weight', TB.src.Gdf_Weight[2].join(' × '), '[ refDstIdx ][ qpIdx ][ 합 번호 ][ k ][ cls ]'], refs: [['9.8', 'gdf_weight.h', TB.src.Gdf_Weight[1], 'Gdf_Weight', 'av2tables']] },
            { cells: ['Gdf_Bias', TB.src.Gdf_Bias[2].join(' × '), '[ refDstIdx ][ qpIdx ][ 합 번호 ]'], refs: [['9.8', 'gdf_bias.h', TB.src.Gdf_Bias[1], 'Gdf_Bias', 'av2tables']] },
            { cells: ['Gdf_Intra_Error', TB.src.Gdf_Intra_Error[2].join(' × '), '[ qpIdx ][ pos ] — pos < 16³'], refs: [['9.8', 'gdf_intra_error.h', TB.src.Gdf_Intra_Error[1], 'Gdf_Intra_Error', 'av2tables']] },
            { cells: ['Gdf_Inter_Error', TB.src.Gdf_Inter_Error[2].join(' × '), '[ refDstIdx − 1 ][ qpIdx ][ pos ] — pos < 10³'], refs: [['9.8', 'gdf_inter_error.h', TB.src.Gdf_Inter_Error[1], 'Gdf_Inter_Error', 'av2tables']] },
            { cells: ['Gdf_Coords', TB.Gdf_Coords.map(function (c) { return '( ' + c.join(', ') + ' )'; }).join(' '), 'k = 0..17'], refs: [['7.20.5', GDF, TB.src.Gdf_Coords[1], 'Gdf_Coords']] }
          ] }
      ]
    },

    trace: {
      lead: '루프 필터 단계의 구문 요소와 유도 변수입니다. 위 단추로 툴 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건(변수는 유도식), ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-cdef_idx`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'chain', label: '체인·켜기' }, { id: 'dbf', label: 'Deblocking' }, { id: 'cdef', label: 'CDEF' },
        { id: 'ccso', label: 'CCSO' }, { id: 'lr', label: 'Loop restoration' }, { id: 'gdf', label: 'GDF' }
      ],
      groups: [
        { title: '시퀀스 헤더', items: [
          { id: 'disable_loopfilters_across_tiles', name: 'disable_loopfilters_across_tiles', where: '`sequence_filter_config( )`', short: '루프 필터가 다른 타일 샘플을 읽지 않음', tags: ['chain'],
            syntax: { text: '`sequence_filter_config( )`의 첫 요소, f(1).', refs: [['5.4.10', SFC, 1983, 'disable_loopfilters_across_tiles']] },
            semantics: { text: '1이면 루프 필터들이 다른 타일의 샘플에 접근하지 않는다.', refs: [['6.4.10', SFCS, 11630, 'disable_loopfilters_across_tiles']] },
            process: { text: 'deblocking의 타일 경계 모서리 건너뛰기, CDEF의 is_inside_filter_region, CCSO·복원의 좌표 Clip3 범위, GDF 블록 크기 판정.', refs: [['7.17.2', DE, 23844, 'disable_loopfilters_across_tiles'], ['5.20.9.3', IFR, 10525, 'disable_loopfilters_across_tiles'], ['7.19.1', CCA, 24698, 'disable_loopfilters_across_tiles'], ['5.18.7.9', GDFP, 4801, 'disable_loopfilters_across_tiles']] } },
          { id: 'enable_cdef', name: 'enable_cdef', where: '`sequence_filter_config( )`', short: 'CDEF를 켤 수 있음', tags: ['cdef', 'chain'],
            syntax: { text: 'f(1), 늘 읽는다.', refs: [['5.4.10', SFC, 1984, 'enable_cdef']] },
            semantics: { text: '1이면 CDEF를 켤 수 있고 0이면 끈다. CodedLossless 프레임은 저절로 꺼진다.', refs: [['6.4.10', SFCS, 11632, 'enable_cdef'], ['6.4.10', SFCS, 11634, 'CodedLossless']] },
            process: { text: '0이면 `cdef_params( )`가 `cdef_frame_enable` = 0으로 두고 끝난다.', refs: [['5.18.7.10', CDP, 4819, 'enable_cdef']] } },
          { id: 'enable_gdf', name: 'enable_gdf', where: '`sequence_filter_config( )`', short: 'GDF를 켤 수 있음', tags: ['gdf', 'chain'],
            syntax: { text: 'f(1). 1이고 시퀀스 슈퍼블록이 64×64면 `gdf_unit_matches_sb_size`를 읽는다.', refs: [['5.4.10', SFC, 1985, 'enable_gdf'], ['5.4.10', SFC, 1986, 'get_seq_sb_size']] },
            semantics: { text: '1이면 GDF를 켤 수 있고 0이면 끈다.', refs: [['6.4.10', SFCS, 11636, 'enable_gdf']] },
            process: { text: '`gdf_params( )`에서 `gdf_frame_enable`을 읽을지.', refs: [['5.18.7.9', GDFP, 4772, 'enable_gdf']] } },
          { id: 'enable_restoration', name: 'enable_restoration', where: '`sequence_filter_config( )`', short: '루프 복원을 켤 수 있음', tags: ['lr', 'chain'],
            syntax: { text: 'f(1). 1이면 루마 `lr_tools_disable` 둘, `lr_tools_uv_present`(→ 크로마 비분리 Wiener 끄기)를 읽는다.', refs: [['5.4.10', SFC, 1991, 'enable_restoration'], ['5.4.10', SFC, 1993, 'lr_tools_disable']] },
            semantics: { text: '1이면 루프 복원을 켤 수 있고 0이면 끈다.', refs: [['6.4.10', SFCS, 11642, 'enable_restoration']] },
            process: { text: '0이면 `lr_params( )`가 세 평면 RESTORE_NONE, UsesLr = 0.', refs: [['5.18.7.11', LRP, 4873, 'enable_restoration']] } },
          { id: 'lr_tools_disable', name: 'lr_tools_disable', where: '`sequence_filter_config( )`', short: '루마·크로마별 복원 도구 끄기', tags: ['lr'],
            syntax: { text: '루마는 [ 0 ][ RESTORE_PC_WIENER ]·[ 0 ][ RESTORE_WIENER_NONSEP ]을 읽고, 크로마 [ 1 ][ RESTORE_PC_WIENER ]는 늘 1, [ 1 ][ RESTORE_WIENER_NONSEP ]은 `lr_tools_uv_present`면 읽고 아니면 루마 값.', refs: [['5.4.10', SFC, 1994, 'lr_tools_disable'], ['5.4.10', SFC, 1995, 'RESTORE_PC_WIENER'], ['5.4.10', SFC, 2001, 'lr_tools_disable']] },
            semantics: { text: '[ isChroma ][ i ] = 1이면 복원 도구 i를 끈다.', refs: [['6.4.10', SFCS, 11646, 'lr_tools_disable']] },
            process: { text: '`lr_params( )`가 켜진 도구로 `tool_index` 후보 목록을 만든다. 루마 PC Wiener가 꺼져 있으면 프레임 Wiener 기준 후보에서 고정 필터 그룹이 빠진다.', refs: [['5.18.7.11', LRP, 4889, 'lr_tools_disable'], ['5.20.10.6', RW, 10743, 'nopcw']] } },
          { id: 'enable_ccso', name: 'enable_ccso', where: '`sequence_filter_config( )`', short: 'CCSO를 켤 수 있음', tags: ['ccso', 'chain'],
            syntax: { text: 'f(1). 1이면 `ccso_unit_matches_sb_size`를 읽는다.', refs: [['5.4.10', SFC, 2004, 'enable_ccso'], ['5.4.10', SFC, 2006, 'ccso_unit_matches_sb_size']] },
            semantics: { text: '1이면 CCSO를 켤 수 있고 0이면 끈다.', refs: [['6.4.10', SFCS, 11652, 'enable_ccso']] },
            process: { text: '`ccso_params( )`·`read_ccso( )`가 바로 끝나는 조건.', refs: [['5.18.7.12', CCP, 5047, 'enable_ccso'], ['5.20.10.2', RCC, 10614, 'enable_ccso']] } },
          { id: 'CdefOnSkipTxfm', name: 'CdefOnSkipTxfm', kind: 'var', where: '`sequence_filter_config( )`', short: 'skip 블록의 CDEF 처리 방식', tags: ['cdef'],
            derive: { text: '단일 그림 헤더면 ADAPTIVE. 아니면 `cdef_on_skip_txfm_always_on`이 1이면 ALWAYS_ON, 0이면 `cdef_on_skip_txfm_disabled`로 DISABLED 또는 ADAPTIVE.', refs: [['5.4.10', SFC, 2011, 'CDEF_ON_SKIP_TXFM_ADAPTIVE'], ['5.4.10', SFC, 2015, 'CDEF_ON_SKIP_TXFM_ALWAYS_ON'], ['5.4.10', SFC, 2018, 'cdef_on_skip_txfm_disabled']] },
            semantics: { text: 'ALWAYS_ON: skip 블록에도 늘 CDEF. DISABLED: skip 블록에는 늘 끔. ADAPTIVE: 프레임 수준 플래그가 정함.', refs: [['6.4.10', SFCS, 11656, 'cdef_on_skip_txfm_always_on'], ['6.4.10', SFCS, 11658, 'cdef_on_skip_txfm_disabled'], ['3', SYM, 563, 'CDEF_ON_SKIP_TXFM_ADAPTIVE']] },
            process: { text: '`cdef_params( )`가 `cdef_on_skip_txfm_frame_enable`을 읽을지(ADAPTIVE) 1·0으로 둘지.', refs: [['5.18.7.10', CDP, 4835, 'CdefOnSkipTxfm']] } },
          { id: 'df_par_bits_minus_2', name: 'df_par_bits_minus_2', where: '`sequence_filter_config( )`', short: '`df_delta_q` 비트 수 − 2', tags: ['dbf'],
            syntax: { text: 'f(2), 시퀀스 필터 구문의 끝.', refs: [['5.4.10', SFC, 2022, 'df_par_bits_minus_2']] },
            semantics: { text: '+ 2가 `df_delta_q`[ i ]를 읽는 비트 수다.', refs: [['6.4.10', SFCS, 11660, 'df_par_bits_minus_2']] },
            process: { text: 'dfParBits = 값 + 2 — `df_delta_q`의 길이와 DfDeltaQ의 가운데 값 1 << ( dfParBits − 1 ).', refs: [['5.18.5.2', DFP, 4316, 'df_par_bits_minus_2'], ['5.18.5.2', DFP, 4318, 'dfParBits']] } },
          { id: 'enable_df_sub_pu', name: 'enable_df_sub_pu', where: '`sequence_inter_config( )`', short: '프레임의 서브블록 모서리 거르기 플래그 유무', tags: ['dbf'],
            syntax: { text: 'f(1). 1이고 TIP 출력이 가능하면(EnableTipOutput) `enable_tip_explicit_qp`를 읽는다.', refs: [['5.4.6', SINC, 1817, 'enable_df_sub_pu'], ['5.4.6', SINC, 1818, 'EnableTipOutput']] },
            semantics: { text: '1이면 프레임 헤더에 `allow_df_sub_pu`가 있고, 0이면 없어 0으로 추론한다.', refs: [['6.4.6', SINCS, 11531, 'allow_df_sub_pu']] },
            process: { text: '인터 프레임의 `deblocking_filter_params( )`와 TIP 출력 프레임 헤더가 `allow_df_sub_pu`를 읽는 조건.', refs: [['5.18.5.2', DFP, 4284, 'enable_df_sub_pu'], ['5.18.2', FH, 3717, 'enable_df_sub_pu']] } },
          { id: 'cfl_ds_filter_index', name: 'cfl_ds_filter_index', where: '`sequence_intra_config( )`', short: '루마 내림 방식 (CfL과 크로마 Wiener)', tags: ['lr'],
            syntax: { text: '단색(Monochrome)이면 0, 아니면 f(2).', refs: [['5.4.5', SIC, 1715, 'cfl_ds_filter_index']] },
            semantics: { text: 'CfL 예측의 루마 다운샘플 종류를 정하고, 루프 복원의 루마 다운샘플 종류도 정한다. 3은 0과 같다.', refs: [['6.4.5', SICS, 11453, 'loop restoration'], ['6.4.5', SICS, 11455, '3']] },
            process: { text: 'get_luma_sample: 4:2:0이고 값이 0(또는 3)이면 2×2 평균, 1이면 왼쪽 두 샘플 평균(Wiener_Filters_420), 그 밖은 내리지 않고 한 샘플.', refs: [['7.20.3', WNS, 25113, 'cfl_ds_filter_index'], ['7.20.3', WNS, 25117, 'filterIdx'], ['7.20.3', WNS, 25135, 'Wiener_Filters_420']] } }
        ] },
        { title: '프레임 헤더 — deblocking', items: [
          { id: 'apply_deblocking_filter', name: 'apply_deblocking_filter', where: '`deblocking_filter_params( )`', short: '평면·방향별 디블로킹 켜기 [ 0..3 ]', tags: ['dbf', 'chain'],
            syntax: { text: 'CodedLossless면 [ 0 ]·[ 1 ] = 0. 멀티 프레임 헤더 값을 물려받지 않으면 [ 0 ]·[ 1 ]을 f(1)로, 그중 하나가 1이고 크로마가 있으면 [ 2 ]·[ 3 ]을 읽는다.', refs: [['5.18.5.2', DFP, 4280, 'apply_deblocking_filter'], ['5.18.5.2', DFP, 4290, 'mfh_apply_deblocking_filter'], ['5.18.5.2', DFP, 4301, 'apply_deblocking_filter'], ['5.18.5.2', DFP, 4307, 'apply_deblocking_filter']] },
            semantics: { text: '평면과 모서리 방향(수직·수평)마다 디블로킹을 적용하는지를 담은 배열이다.', refs: [['6.17.5.2', DFPS, 13730, 'apply_deblocking_filter']] },
            process: { text: '7.2가 [ 0 ]·[ 1 ] 중 하나가 켜지면 7.17을 부르고, 7.17.1이 평면·pass마다 [ plane = = 0 ? pass : plane + 1 ]을 본다.', refs: [['7.2', WR, 15402, 'apply_deblocking_filter'], ['7.17.1', DG, 23782, 'apply_deblocking_filter']] } },
          { id: 'df_delta_q', name: 'df_delta_q', where: '`deblocking_filter_params( )`', short: '세기 표 첨자에 더하는 오프셋', tags: ['dbf'],
            syntax: { text: '켜진 i마다 `df_delta_q_present`[ i ]가 1이면 f(dfParBits).', refs: [['5.18.5.2', DFP, 4314, 'df_delta_q_present'], ['5.18.5.2', DFP, 4317, 'df_delta_q']] },
            semantics: { text: '디블로킹 임계 표를 고르는 양자화 기반 첨자에 오프셋을 더해 세기를 조정한다. 루마의 수평·수직 경계와 크로마(평면 1·2)에 따로 줄 수 있다.', refs: [['6.17.5.2', DFPS, 13734, 'df_delta_q'], ['6.17.5.2', DFPS, 13732, 'df_delta_q_present']] },
            process: { text: 'DfDeltaQ[ i ]를 거쳐 lvlSeg에 × 8로 더해진다.', refs: [['5.18.5.2', DFP, 4318, 'DfDeltaQ'], ['7.17.6', DSS, 24146, 'DfDeltaQ']] } },
          { id: 'DfDeltaQ', name: 'DfDeltaQ', kind: 'var', where: '`deblocking_filter_params( )`', short: '부호 있는 세기 오프셋', tags: ['dbf'],
            derive: { text: '`df_delta_q`[ i ] − ( 1 << ( dfParBits − 1 ) ). 없으면 i = 1(루마 수평)은 DfDeltaQ[ 0 ], 그 밖 0. 꺼진 i는 0.', refs: [['5.18.5.2', DFP, 4318, 'DfDeltaQ'], ['5.18.5.2', DFP, 4320, 'DfDeltaQ'], ['5.18.5.2', DFP, 4323, 'DfDeltaQ']] },
            semantics: { text: '`df_delta_q`가 나타내는 오프셋(부호 있는 값).', refs: [['6.17.5.2', DFPS, 13734, 'df_delta_q']] },
            process: { text: 'lvlSeg = qc + DF_DELTA_SCALE × DfDeltaQ[ i ].', refs: [['7.17.6', DSS, 24146, 'DF_DELTA_SCALE']] } },
          { id: 'allow_df_sub_pu', name: 'allow_df_sub_pu', where: '`deblocking_filter_params( )` · TIP 출력 프레임 헤더', short: '서브블록 모서리도 거름', tags: ['dbf'],
            syntax: { text: '`enable_df_sub_pu`이고 INTER_FRAME이면 f(1), 아니면 0. TIP 출력 프레임은 `enable_df_sub_pu`면 프레임 헤더 앞쪽에서 읽는다.', refs: [['5.18.5.2', DFP, 4285, 'allow_df_sub_pu'], ['5.18.2', FH, 3718, 'allow_df_sub_pu']] },
            semantics: { text: '1이면 예측 단위 안 서브블록 모서리를 거르고, 0이면 거르지 않는다.', refs: [['6.17.2', FHS, 13320, 'allow_df_sub_pu']] },
            process: { text: 'isSubPuEdge 조건. TIP 출력 프레임에서는 `apply_deblocking_filter_tip`을 읽을지의 조건.', refs: [['7.17.2', DE, 23873, 'allow_df_sub_pu'], ['5.18.2', FH, 3720, 'allow_df_sub_pu']] } },
          { id: 'apply_deblocking_filter_tip', name: 'apply_deblocking_filter_tip', where: 'TIP 출력 프레임 헤더', short: 'TIP 프레임에 디블로킹', tags: ['dbf', 'chain'],
            syntax: { text: 'TipFrameMode = TIP_FRAME_AS_OUTPUT이고 `allow_df_sub_pu`면 f(1), 아니면 0.', refs: [['5.18.2', FH, 3721, 'apply_deblocking_filter_tip'], ['5.18.2', FH, 3723, 'apply_deblocking_filter_tip']] },
            semantics: { text: 'TIP 프레임을 계산한 뒤 디블로킹을 적용하는지를 나타낸다.', refs: [['6.17.2', FHS, 13340, 'apply_deblocking_filter_tip']] },
            process: { text: '7.2: 1이면 7.16을 부른 뒤 LrFrame = CurrFrame. 1이면 프레임 헤더가 tile_info( )를 읽는다.', refs: [['7.2', WR, 15393, 'apply_deblocking_filter_tip'], ['5.18.2', FH, 3741, 'apply_deblocking_filter_tip']] } }
        ] },
        { title: '프레임 헤더 — CDEF · CCSO · 복원 · GDF', items: [
          { id: 'cdef_frame_enable', name: 'cdef_frame_enable', where: '`cdef_params( )`', short: '이 프레임의 CDEF', tags: ['cdef', 'chain'],
            syntax: { text: 'CodedLossless거나 `enable_cdef` = 0이면 0. 단일 그림 헤더면 1, 아니면 f(1).', refs: [['5.18.7.10', CDP, 4820, 'cdef_frame_enable'], ['5.18.7.10', CDP, 4824, 'cdef_frame_enable'], ['5.18.7.10', CDP, 4826, 'cdef_frame_enable']] },
            semantics: { text: '1이면 이 프레임에서 CDEF를 켜고 0이면 끈다.', refs: [['6.17.7.6', CDPS, 13886, 'cdef_frame_enable']] },
            process: { text: '0이면 `read_cdef( )`가 읽지 않아 `cdef_idx`가 −1로 남고, CDEF 과정은 복사만 한다.', refs: [['5.20.10.1', RC, 10578, 'cdef_frame_enable'], ['7.18.1', CB, 24374, 'idx']] } },
          { id: 'cdef_damping_minus_3', name: 'cdef_damping_minus_3', where: '`cdef_params( )`', short: 'damping − 3', tags: ['cdef'],
            syntax: { text: 'f(2) → CdefDamping = 값 + 3 (3..6).', refs: [['5.18.7.10', CDP, 4831, 'cdef_damping_minus_3'], ['5.18.7.10', CDP, 4832, 'CdefDamping']] },
            semantics: { text: '디링잉 필터의 damping 양을 정한다.', refs: [['6.17.7.6', CDPS, 13888, 'cdef_damping_minus_3']] },
            process: { text: '루마 damping = CdefDamping + ( BitDepth − 8 ), 크로마는 그보다 1 작음.', refs: [['7.18.1', CB, 24408, 'CdefDamping'], ['7.18.1', CB, 24414, 'CdefDamping']] } },
          { id: 'cdef_y_pri_strength', name: 'cdef_y_pri_strength', where: '`cdef_params( )`', short: '루마 primary 세기 (UV도 같은 꼴)', tags: ['cdef'],
            syntax: { text: '벌마다 `cdef_y_pri_zero`가 1이면 0, 아니면 f(4). 크로마는 `cdef_uv_pri_zero`·`cdef_uv_pri_strength`.', refs: [['5.18.7.10', CDP, 4843, 'cdef_y_pri_zero'], ['5.18.7.10', CDP, 4847, 'cdef_y_pri_strength'], ['5.18.7.10', CDP, 4858, 'cdef_uv_pri_strength']] },
            semantics: { text: 'primary 필터의 세기. `cdef_y_pri_zero`는 그 값이 0임을 뜻한다.', refs: [['6.17.7.6', CDPS, 13898, 'cdef_y_pri_strength'], ['6.17.7.6', CDPS, 13894, 'cdef_y_pri_zero']] },
            process: { text: 'priStr = 값 << ( BitDepth − 8 ), 루마는 var로 조정.', refs: [['7.18.1', CB, 24403, 'cdef_y_pri_strength'], ['7.18.1', CB, 24407, 'priStr']] } },
          { id: 'cdef_y_sec_strength', name: 'cdef_y_sec_strength', where: '`cdef_params( )`', short: '루마 secondary 세기 (UV도 같은 꼴)', tags: ['cdef'],
            syntax: { text: 'f(2), 읽은 값이 3이면 4로 바꾼다 — 0, 1, 2, 4.', refs: [['5.18.7.10', CDP, 4849, 'cdef_y_sec_strength'], ['5.18.7.10', CDP, 4851, 'cdef_y_sec_strength'], ['5.18.7.10', CDP, 4862, 'cdef_uv_sec_strength']] },
            semantics: { text: 'secondary 필터의 세기.', refs: [['6.17.7.6', CDPS, 13900, 'cdef_y_sec_strength']] },
            process: { text: 'secStr = 값 << ( BitDepth − 8 ) — var 조정 없음.', refs: [['7.18.1', CB, 24404, 'cdef_y_sec_strength']] } },
          { id: 'cdef_on_skip_txfm_frame_enable', name: 'cdef_on_skip_txfm_frame_enable', where: '`cdef_params( )`', short: 'skip 블록에도 CDEF', tags: ['cdef'],
            syntax: { text: 'CdefOnSkipTxfm이 ADAPTIVE면 f(1), ALWAYS_ON이면 1, 그 밖 0.', refs: [['5.18.7.10', CDP, 4836, 'cdef_on_skip_txfm_frame_enable'], ['5.18.7.10', CDP, 4838, 'cdef_on_skip_txfm_frame_enable']] },
            semantics: { text: '1이면 skip 변환 블록에도 CDEF를 켜고, 0이면 skip 블록에는 끈다.', refs: [['6.17.7.6', CDPS, 13892, 'cdef_on_skip_txfm_frame_enable']] },
            process: { text: '`read_cdef( )`가 skip 블록에서 읽을지, CDEF 과정의 skip 판정.', refs: [['5.20.10.1', RC, 10577, 'cdef_on_skip_txfm_frame_enable'], ['7.18.1', CB, 24381, 'cdef_on_skip_txfm_frame_enable']] } },
          { id: 'ccso_planes', name: 'ccso_planes', where: '`ccso_params( )`', short: '평면별 CCSO 켜기', tags: ['ccso', 'chain'],
            syntax: { text: '`ccso_frame_flag`(단일 그림 헤더면 1)가 1이면 평면마다 f(1).', refs: [['5.18.7.12', CCP, 5069, 'ccso_frame_flag'], ['5.18.7.12', CCP, 5075, 'ccso_planes']] },
            semantics: { text: '1이면 그 평면에 CCSO 필터를 켠다.', refs: [['6.17.7.8', CCPS, 13971, 'ccso_planes']] },
            process: { text: '7.19가 평면마다 7.19.1을 부를지, `read_ccso( )`가 `ccso_blk`를 읽을지.', refs: [['7.19', CCO, 24637, 'ccso_planes'], ['5.20.10.2', RCC, 10625, 'ccso_planes']] } },
          { id: 'ccso_ext_filter', name: 'ccso_ext_filter', where: '`ccso_params( )`', short: '에지 분류 이웃 자리 (0..6)', tags: ['ccso'],
            syntax: { text: '`ccso_bo_only` = 0이면 f(3), 1이면 0.', refs: [['5.18.7.12', CCP, 5102, 'ccso_ext_filter'], ['5.18.7.12', CCP, 5098, 'ccso_ext_filter']] },
            semantics: { text: 'CCSO 필터 유형. 7이면 안 된다.', refs: [['6.17.7.8', CCPS, 14002, 'ccso_ext_filter'], ['6.17.7.8', CCPS, 14004, 'ccso_ext_filter']] },
            process: { text: '( dy, dx ) = Ccso_Pos[ 값 ].', refs: [['7.19.1', CCA, 24672, 'ccso_ext_filter'], ['7.19.1', CCA, 24674, 'Ccso_Pos']] } },
          { id: 'ccso_quant_idx', name: 'ccso_quant_idx', where: '`ccso_params( )`', short: '에지 임계 고르기 (`ccso_scale_idx`와 함께)', tags: ['ccso'],
            syntax: { text: '`ccso_scale_idx`는 늘 f(2), `ccso_quant_idx`는 `ccso_bo_only` = 0일 때 f(2). quantStep이 0이 아니면 `ccso_edge_clf`를 읽는다.', refs: [['5.18.7.12', CCP, 5095, 'ccso_scale_idx'], ['5.18.7.12', CCP, 5101, 'ccso_quant_idx'], ['5.18.7.12', CCP, 5108, 'ccso_edge_clf']] },
            semantics: { text: 'CCSO 필터의 양자화 첨자와 배율을 정한다.', refs: [['6.17.7.8', CCPS, 14000, 'ccso_quant_idx']] },
            process: { text: 'quantStep = CCSO_Quant_Sz[ `ccso_scale_idx` ][ `ccso_quant_idx` ], 오프셋 배율 ( `ccso_scale_idx` + 1 ).', refs: [['7.19.1', CCA, 24673, 'ccso_quant_idx'], ['5.18.7.12', CCP, 5123, 'ccso_scale_idx']] } },
          { id: 'ccso_max_band_log2', name: 'ccso_max_band_log2', where: '`ccso_params( )`', short: '밴드 수의 log2', tags: ['ccso'],
            syntax: { text: 'f( 2 + `ccso_bo_only` ).', refs: [['5.18.7.12', CCP, 5111, 'ccso_bo_only'], ['5.18.7.12', CCP, 5112, 'ccso_max_band_log2']] },
            semantics: { text: '밴드 최대 개수의 log2. 1 << 값 ≤ CCSO_BAND_NUM(64).', refs: [['6.17.7.8', CCPS, 14006, 'ccso_max_band_log2'], ['6.17.7.8', CCPS, 14008, 'CCSO_BAND_NUM']] },
            process: { text: 'band = 루마 >> ( BitDepth − 값 ), 오프셋 표의 밴드 수.', refs: [['7.19.1', CCA, 24688, 'maxBandLog2'], ['5.18.7.12', CCP, 5117, 'ccso_max_band_log2']] } },
          { id: 'ccso_offset_idx', name: 'ccso_offset_idx', where: '`ccso_params( )`', short: '오프셋 표 한 칸의 값 번호', tags: ['ccso'],
            syntax: { text: 'd0·d1(에지 클래스)·밴드마다 tu(7).', refs: [['5.18.7.12', CCP, 5121, 'ccso_offset_idx']] },
            semantics: { text: 'Ccso_Offset 표의 첨자로 샘플 오프셋을 계산한다.', refs: [['6.17.7.8', CCPS, 14012, 'ccso_offset_idx']] },
            process: { text: 'CcsoFilterOffset = Ccso_Offset[ 값 ] × ( `ccso_scale_idx` + 1 ).', refs: [['5.18.7.12', CCP, 5124, 'CcsoFilterOffset']] } },
          { id: 'tool_index', name: 'tool_index', where: '`lr_params( )`', short: '평면의 FrameRestorationType', tags: ['lr'],
            syntax: { text: '평면마다 ns( n ), n = 켜진 도구 수 + 1(NONE) + ( 도구가 둘 이상이면 SWITCHABLE ).', refs: [['5.18.7.11', LRP, 4896, 'toolsCount'], ['5.18.7.11', LRP, 4897, 'tool_index']] },
            semantics: { text: '켜진 도구 가운데 하나를 골라 FrameRestorationType을 계산한다.', refs: [['6.17.7.7', LRPS, 13904, 'tool_index']] },
            process: { text: 'FrameRestorationType[ plane ] = indexToTool[ 값 ].', refs: [['5.18.7.11', LRP, 4898, 'FrameRestorationType']] } },
          { id: 'FrameRestorationType', name: 'FrameRestorationType', kind: 'var', where: '`lr_params( )`', short: '평면별 복원 유형', tags: ['lr'],
            derive: { text: 'indexToTool[ `tool_index` ]. CodedLossless·복원 꺼짐·BRU 비활성·bridge 프레임은 RESTORE_NONE.', refs: [['5.18.7.11', LRP, 4898, 'FrameRestorationType'], ['5.18.7.11', LRP, 4874, 'RESTORE_NONE'], ['5.18.2', FH, 3768, 'FrameRestorationType']] },
            semantics: { text: '0 RESTORE_NONE, 1 RESTORE_PC_WIENER, 2 RESTORE_WIENER_NONSEP, 3 RESTORE_SWITCHABLE.', refs: [['6.17.7.7', LRPS, 13906, 'FrameRestorationType']] },
            process: { text: '복원 단위 구문의 갈래, 7.20의 블록 처리 조건, rType.', refs: [['5.20.10.5', RLU, 10710, 'FrameRestorationType'], ['7.20', LRO, 24810, 'FrameRestorationType'], ['7.20.1', LRB, 24929, 'LrType']] } },
          { id: 'frame_filters_on', name: 'frame_filters_on', where: '`lr_params( )`', short: '프레임 수준 Wiener 필터', tags: ['lr'],
            syntax: { text: 'FrameRestorationType이 WIENER_NONSEP·SWITCHABLE이면 f(1). 1이면 참조가 있을 때 `temporal_pred_flag`, 참조가 둘 이상이면 `rst_ref_pic_idx`.', refs: [['5.18.7.11', LRP, 4912, 'RESTORE_WIENER_NONSEP'], ['5.18.7.11', LRP, 4913, 'frame_filters_on'], ['5.18.7.11', LRP, 4922, 'rst_ref_pic_idx']] },
            semantics: { text: 'Wiener 필터를 복원 단위마다가 아니라 프레임 수준에서 지정한다.', refs: [['6.17.7.7', LRPS, 13917, 'frame_filters_on']] },
            process: { text: '1이면 단위 구문이 계수를 읽지 않고(FrameLrWienerNs를 씀), 루마는 클래스별 필터.', refs: [['5.20.10.6', RW, 10739, 'readFrameFilters'], ['7.20.3', WNS, 25051, 'FrameLrWienerNs']] } },
          { id: 'num_filter_classes_idx', name: 'num_filter_classes_idx', where: '`lr_params( )`', short: '프레임 Wiener 클래스 수', tags: ['lr'],
            syntax: { text: '루마 `frame_filters_on`이면, 시간 예측이 아닐 때 f(3); 시간 예측이면 참조의 클래스 수에서 거꾸로 구한다.', refs: [['5.18.7.11', LRP, 4946, 'Encode_Num_Filter_Classes'], ['5.18.7.11', LRP, 4948, 'num_filter_classes_idx']] },
            semantics: { text: 'Decode_Num_Filter_Classes의 첨자 — 프레임 수준 화소 분류 Wiener 필터의 클래스 수.', refs: [['6.17.7.7', LRPS, 13927, 'num_filter_classes_idx']] },
            process: { text: 'NumFilterClasses = Decode_Num_Filter_Classes[ 값 ](1, 2, 3, 4, 6, 8, 12, 16), SubclassLookup = Pc_Wiener_Sub_Classify2[ 세트 ][ 값 ].', refs: [['5.18.7.11', LRP, 4950, 'Decode_Num_Filter_Classes'], ['5.18.7.11', LRP, 4954, 'SubclassLookup']] } },
          { id: 'LoopRestorationSize', name: 'LoopRestorationSize', kind: 'var', where: '`lr_params( )`', short: '평면별 복원 단위 크기', tags: ['lr'],
            derive: { text: '루마: 512 >> shift(`lr_luma_use_half_size`·`_max_size`·`_quarter_size`와 슈퍼블록 크기로 0..3). 크로마: ( 512 >> Max( SubsamplingX, SubsamplingY ) ) >> shift, U = V.', refs: [['5.18.7.11', LRP, 4980, 'LoopRestorationSize'], ['5.18.7.11', LRP, 5001, 'LoopRestorationSize'], ['5.18.7.11', LRP, 5003, 'LoopRestorationSize']] },
            semantics: { text: '현재 평면 샘플 단위의 복원 단위 크기. 크로마 복원을 쓰면 64 >> SubsamplingY 이상이어야 하고, 내부 타일 폭·높이는 가장 큰 복원 단위의 배수여야 한다(check_ru_size).', refs: [['6.17.7.7', LRPS, 13941, 'LoopRestorationSize'], ['6.17.7.7', LRPS, 13943, 'SubsamplingY'], ['6.17.7.7', LRPS, 13947, 'check_ru_size']] },
            process: { text: '`read_lr( )`의 unitSize, 7.20.1의 unitRow·unitCol.', refs: [['5.20.10.4', RL, 10671, 'LoopRestorationSize'], ['7.20.1', LRB, 24835, 'LoopRestorationSize']] } },
          { id: 'gdf_frame_enable', name: 'gdf_frame_enable', where: '`gdf_params( )`', short: '이 프레임의 GDF', tags: ['gdf', 'chain'],
            syntax: { text: 'CodedLossless거나 `enable_gdf` = 0이면 0. 단일 그림 헤더면 1, 아니면 f(1).', refs: [['5.18.7.9', GDFP, 4773, 'gdf_frame_enable'], ['5.18.7.9', GDFP, 4776, 'gdf_frame_enable'], ['5.18.7.9', GDFP, 4778, 'gdf_frame_enable']] },
            semantics: { text: '1이면 이 프레임에 GDF를 켜고 0이면 끈다.', refs: [['6.17.7.5', GDFPS, 13876, 'gdf_frame_enable']] },
            process: { text: '루프 복원 과정을 돌릴 조건(UsesLr와 함께), 루마 블록마다 GDF를 걸 조건.', refs: [['7.20', LRO, 24802, 'gdf_frame_enable'], ['7.20.1', LRB, 24943, 'gdf_frame_enable']] } },
          { id: 'gdf_per_block', name: 'gdf_per_block', where: '`gdf_params( )`', short: 'GDF 블록별 켜기 플래그 유무', tags: ['gdf'],
            syntax: { text: '프레임 폭·높이가 GDF 블록보다 크거나, 타일 경계에서 필터를 끊고 타일이 여럿이면 f(1), 아니면 0.', refs: [['5.18.7.9', GDFP, 4799, 'gdfBlkSize'], ['5.18.7.9', GDFP, 4803, 'gdf_per_block']] },
            semantics: { text: '1이면 블록 수준 켜기 플래그가 있어 블록마다 GDF를 고르고, 0이면 플래그 없이 프레임 전체에 고르게 건다.', refs: [['6.17.7.5', GDFPS, 13878, 'gdf_per_block']] },
            process: { text: '`read_gdf( )`의 조건과 7.20.1의 GdfBlks 확인.', refs: [['5.20.10.3', RG, 10640, 'gdf_per_block'], ['7.20.1', LRB, 24944, 'gdf_per_block']] } },
          { id: 'gdf_pic_qc_idx', name: 'gdf_pic_qc_idx', where: '`gdf_params( )`', short: 'GDF 표의 qindex 단계 조정', tags: ['gdf'],
            syntax: { text: 'f(2).', refs: [['5.18.7.9', GDFP, 4807, 'gdf_pic_qc_idx']] },
            semantics: { text: 'GDF 필터링에 쓰는 양자화기를 조정한다.', refs: [['6.17.7.5', GDFPS, 13880, 'gdf_pic_qc_idx']] },
            process: { text: 'qpIdx = Clip3( 0, 2, … ) + 값.', refs: [['7.20.1', LRB, 24948, 'gdf_pic_qc_idx']] } },
          { id: 'gdf_pic_scale_idx', name: 'gdf_pic_scale_idx', where: '`gdf_params( )`', short: 'GDF 보정 배율', tags: ['gdf'],
            syntax: { text: 'f(2) → GdfPixScale = 1 + 값.', refs: [['5.18.7.9', GDFP, 4808, 'gdf_pic_scale_idx'], ['5.18.7.9', GDFP, 4809, 'GdfPixScale']] },
            semantics: { text: '예측한 보정에 거는 배율을 정한다.', refs: [['6.17.7.5', GDFPS, 13882, 'gdf_pic_scale_idx']] },
            process: { text: 'Round2Signed( err × GdfPixScale, 12 − BitDepth ).', refs: [['7.20.5', GDF, 25453, 'GdfPixScale']] } },
          { id: 'GdfBlkSize', name: 'GdfBlkSize', kind: 'var', where: '`gdf_params( )`', short: 'GDF 켜기 블록 크기', tags: ['gdf'],
            derive: { text: 'Max( 슈퍼블록 폭, GDF_MIN_SIZE(128) ). `gdf_unit_matches_sb_size`면 슈퍼블록 폭. 64 슈퍼블록에서 타일 시작 MI 위치의 OR에 16 비트가 있으면 64.', refs: [['5.18.7.9', GDFP, 4783, 'GDF_MIN_SIZE'], ['5.18.7.9', GDFP, 4784, 'gdf_unit_matches_sb_size'], ['5.18.7.9', GDFP, 4794, 'a & 16'], ['3', SYM, 628, 'GDF_MIN_SIZE']] },
            semantics: { text: '`gdf_unit_matches_sb_size` = 1이면 GDF 크기를 슈퍼블록 크기에서 가져오고, 0이면 타일 정렬로 계산한다.', refs: [['6.4.10', SFCS, 11640, 'gdf_unit_matches_sb_size']] },
            process: { text: '`read_gdf( )`의 sbPerGdf, 7.20.1의 GdfBlks 첨자.', refs: [['5.20.10.3', RG, 10649, 'GdfBlkSize'], ['7.20.1', LRB, 24945, 'GdfBlkSize']] } },
          { id: 'CcsoLumaSizeLog2', name: 'CcsoLumaSizeLog2', kind: 'var', where: '`ccso_params( )`', short: 'CCSO 켜기 블록 크기의 log2', tags: ['ccso'],
            derive: { text: '`ccso_unit_matches_sb_size`면 슈퍼블록 크기의 log2, 아니면 타일 시작의 OR가 63과 겹치지 않으면 8(256), 31과 겹치지 않으면 7(128), 그 밖 6(64).', refs: [['5.18.7.12', CCP, 5058, 'CcsoLumaSizeLog2'], ['5.18.7.12', CCP, 5059, 'a & 63'], ['5.18.7.12', CCP, 5064, 'CcsoLumaSizeLog2']] },
            semantics: { text: '`ccso_unit_matches_sb_size` = 1이면 CCSO 크기를 슈퍼블록 크기에서 가져오고, 0이면 타일 정렬로 계산한다.', refs: [['6.4.10', SFCS, 11654, 'ccso_unit_matches_sb_size']] },
            process: { text: '`read_ccso( )`의 읽는 자리, 7.19.1의 blkW·blkH.', refs: [['5.20.10.2', RCC, 10617, 'CcsoLumaSizeLog2'], ['7.19.1', CCA, 24660, 'CcsoLumaSizeLog2']] } }
        ] },
        { title: '블록 · 복원 단위', items: [
          { id: 'cdef_idx', name: 'cdef_idx', kind: 'var', where: '`read_cdef( )`', short: '64×64의 CDEF 세기 벌 번호', tags: ['cdef'],
            derive: { text: '벌이 하나면 0, 아니면 `cdef_index0`이 1이면 0, 벌이 둘이면 1, 그 밖 `cdef_index_minus_1` + 1. 슈퍼블록 시작에서 −1로 비운다.', refs: [['5.20.10.1', RC, 10587, 'cdef_idx'], ['5.20.10.1', RC, 10593, 'cdef_idx'], ['5.20.10.1', RC, 10596, 'cdef_idx'], ['5.20.9.6', 'Clear CDEF function', 10559, 'cdef_idx']] },
            semantics: { text: '64×64 블록에 어느 CDEF 파라미터를 쓸지. −1이면 그 블록의 CDEF를 끈다.', refs: [['6.19.9.1', RCS, 15297, 'cdef_idx']] },
            process: { text: '7.18이 8×8마다 그 64×64의 값을 cdef_block에 넘긴다.', refs: [['7.18', CP, 24331, 'cdef_idx']] } },
          { id: 'cdef_index0', name: 'cdef_index0', where: '`read_cdef( )`', short: '`cdef_idx` = 0인지', tags: ['cdef'],
            syntax: { text: '64×64의 `cdef_idx`가 아직 −1이고 벌이 둘 이상이면 S(). 0이고 벌이 셋 이상이면 `cdef_index_minus_1`을 S()로.', refs: [['5.20.10.1', RC, 10589, 'cdef_index0'], ['5.20.10.1', RC, 10595, 'cdef_index_minus_1']] },
            semantics: { text: '`cdef_idx`가 0임을 뜻한다. `cdef_index_minus_1` + 1은 `cdef_idx` 값이다.', refs: [['6.19.9.1', RCS, 15299, 'cdef_index0'], ['6.19.9.1', RCS, 15301, 'cdef_index_minus_1']] },
            process: { text: '`cdef_idx`를 정하고, 블록이 덮는 다른 64×64에도 복사.', refs: [['5.20.10.1', RC, 10603, 'cdef_idx']] } },
          { id: 'ccso_blk', name: 'ccso_blk', where: '`read_ccso( )`', short: 'CCSO 블록 켜기', tags: ['ccso'],
            syntax: { text: 'CCSO 블록 왼쪽 위 MI 자리의 블록에서, 켜진 평면마다 `sb_reuse_ccso`가 아니면 S().', refs: [['5.20.10.2', RCC, 10621, 'blkH4'], ['5.20.10.2', RCC, 10627, 'ccso_blk']] },
            semantics: { text: '1이면 그 평면·CCSO 블록에 CCSO를 켜고 0이면 끈다.', refs: [['6.19.9.2', RCCS, 15305, 'ccso_blk']] },
            process: { text: 'CcsoBlks[ plane ][ 행 ][ 열 ] → 7.19.1의 useCcso.', refs: [['5.20.10.2', RCC, 10628, 'CcsoBlks'], ['7.19.1', CCA, 24680, 'useCcso']] } },
          { id: 'use_gdf', name: 'use_gdf', where: '`read_gdf( )`', short: 'GDF 블록 켜기', tags: ['gdf'],
            syntax: { text: '`gdf_frame_enable`·`gdf_per_block`이고, GDF 블록의 첫 슈퍼블록 첫 블록에서 S().', refs: [['5.20.10.3', RG, 10644, 'sbSize4'], ['5.20.10.3', RG, 10656, 'use_gdf']] },
            semantics: { text: '1이면 그 블록에 GDF를 켜고 0이면 끈다.', refs: [['6.19.9.3', RGS, 15309, 'use_gdf']] },
            process: { text: 'GdfBlks → 7.20.1에서 stripe 줄과 x로 찾아 GDF를 걸지 정함.', refs: [['5.20.10.3', RG, 10657, 'GdfBlks'], ['7.20.1', LRB, 24945, 'GdfBlks']] } },
          { id: 'use_wiener_ns', name: 'use_wiener_ns', where: '`read_lr_unit( )`', short: '이 단위에 비분리 Wiener', tags: ['lr'],
            syntax: { text: 'FrameRestorationType이 WIENER_NONSEP이면 S(). PC_WIENER이면 `use_pc_wiener`, SWITCHABLE이면 도구마다 `flex_restoration_type`.', refs: [['5.20.10.5', RLU, 10711, 'use_wiener_ns'], ['5.20.10.5', RLU, 10714, 'use_pc_wiener'], ['5.20.10.5', RLU, 10719, 'flex_restoration_type']] },
            semantics: { text: '1이면 그 복원 단위에 비분리 Wiener 필터를 쓴다.', refs: [['6.19.9.5', RLUS, 15317, 'use_wiener_ns'], ['6.19.9.5', RLUS, 15321, 'flex_restoration_type']] },
            process: { text: 'LrType = 고른 유형. WIENER_NONSEP이면 `read_wienerns_filter( )`.', refs: [['5.20.10.5', RLU, 10726, 'LrType'], ['5.20.10.5', RLU, 10728, 'read_wienerns_filter']] } },
          { id: 'merged_param', name: 'merged_param', where: '`read_wienerns_filter( )`', short: '이전 계수를 그대로', tags: ['lr'],
            syntax: { text: '클래스마다 — 프레임 필터면 f(1), 단위면 L(1). 단위면 이어서 `use_bank`(L(1))로 bank 안 몇 번째인지.', refs: [['5.20.10.6', RW, 10803, 'merged_param'], ['5.20.10.6', RW, 10805, 'merged_param'], ['5.20.10.6', RW, 10812, 'use_bank']] },
            semantics: { text: '1이면 앞서 쓴 파라미터 한 벌을 쓰고, 0이면 이 단위에 새 파라미터를 보낸다.', refs: [['6.19.9.6', RWS, 15331, 'merged_param'], ['6.19.9.6', RWS, 15333, 'use_bank']] },
            process: { text: '0이면 bank 다음 칸에 새 계수를 넣는다(꽉 차면 가장 오래된 칸).', refs: [['5.20.10.6', RW, 10834, 'WienerNsPtr'], ['5.20.10.6', RW, 10838, 'LR_BANK_SIZE']] } },
          { id: 'wiener_ns_length', name: 'wiener_ns_length', where: '`read_wienerns_filter( )`', short: '읽을 계수 subset', tags: ['lr'],
            syntax: { text: '새 계수일 때, 0이 나올 때까지 많아야 subset 수 − 1번(루마 3, 크로마 2) 읽는다 — 프레임 필터 f(1), 단위 S().', refs: [['5.20.10.6', RW, 10840, 'numSubsets'], ['5.20.10.6', RW, 10843, 'wiener_ns_length'], ['5.20.10.6', RW, 10845, 'wiener_ns_length']] },
            semantics: { text: '읽을 계수의 개수를 계산하는 데 쓴다.', refs: [['6.19.9.6', RWS, 15335, 'wiener_ns_length']] },
            process: { text: 'Wiener_Ns_Taps_Present[ 루마·크로마 ][ subset ]이 1인 계수만 읽고 나머지 0.', refs: [['5.20.10.6', RW, 10866, 'Wiener_Ns_Taps_Present'], ['5.20.10.6', RW, 10874, 'v = 0']] } },
          { id: 'wiener_ns_uv_sym', name: 'wiener_ns_uv_sym', where: '`read_wienerns_filter( )`', short: '크로마 필터 대칭', tags: ['lr'],
            syntax: { text: '크로마이고 subset > 0일 때 읽는다(프레임 f(1), 단위 S()). 그 밖 0.', refs: [['5.20.10.6', RW, 10851, 'subset'], ['5.20.10.6', RW, 10855, 'wiener_ns_uv_sym']] },
            semantics: { text: '1이면 크로마 필터가 대칭이라 계수를 덜 보낸다.', refs: [['6.19.9.6', RWS, 15337, 'wiener_ns_uv_sym']] },
            process: { text: 'j ≥ WIENER_NS_SHORT_COEFFS(6)인 계수를 읽으면 j + 1에도 같은 값을 넣고 건너뛴다.', refs: [['5.20.10.6', RW, 10880, 'WIENER_NS_SHORT_COEFFS'], ['5.20.10.6', RW, 10892, 'LrWienerNs'], ['3', SYM, 878, 'WIENER_NS_SHORT_COEFFS']] } },
          { id: 'LrWienerNs', name: 'LrWienerNs', kind: 'var', where: '`read_wienerns_filter( )`', short: '단위별 Wiener 계수', tags: ['lr'],
            derive: { text: '계수 j마다 bank 값을 기준으로 decode_signed_4part( Min, K, 기준 )(wiener_ns_base·wiener_ns_rem)로 읽은 값. 병합이면 bank 값, subset 밖이면 0.', refs: [['5.20.10.6', RW, 10864, 'RefLrWienerNs'], ['5.20.10.6', RW, 10871, 'decode_signed_4part'], ['5.20.10.6', RW, 10885, 'LrWienerNs'], ['5.20.10.6', RW, 10925, 'wiener_ns_base']] },
            semantics: { text: '`wiener_ns_base`는 계수의 기본 크기, `wiener_ns_rem`은 더할 나머지를 준다.', refs: [['6.19.9.6', RWS, 15339, 'wiener_ns_base'], ['6.19.9.6', RWS, 15341, 'wiener_ns_rem']] },
            process: { text: '7.20.3이 `frame_filters_on` = 0일 때 [ plane ][ unitRow ][ unitCol ][ idx ]를 쓴다.', refs: [['7.20.3', WNS, 25053, 'LrWienerNs'], ['7.20.3', WNS, 25063, 'LrWienerNs']] } }
        ] },
        { title: '과정 변수', items: [
          { id: 'CdefFrame', name: 'CdefFrame', kind: 'var', where: '7.18 · 7.19', short: 'CDEF(와 CCSO) 결과 배열', tags: ['chain', 'cdef', 'ccso'],
            derive: { text: 'CDEF가 8×8마다 CurrFrame을 복사한 뒤 거른 값으로 덮고, CCSO가 오프셋을 더한다.', refs: [['7.18.1', CB, 24355, 'CdefFrame'], ['7.18.3', CF, 24564, 'CdefFrame'], ['7.19.1', CCA, 24729, 'CdefFrame']] },
            semantics: { text: 'CDEF 과정의 출력 — 디링잉된 샘플 배열.', refs: [['7.18', CP, 24315, 'CdefFrame']] },
            process: { text: 'LrFrame의 초기값, get_source_sample의 stripe 안 샘플.', refs: [['7.20', LRO, 24800, 'CdefFrame'], ['7.20.2', GSS, 25004, 'CdefFrame']] } },
          { id: 'LrFrame', name: 'LrFrame', kind: 'var', where: '7.20', short: '루프 필터 최종 배열', tags: ['chain', 'lr', 'gdf'],
            derive: { text: 'CdefFrame 복사로 시작해 Wiener NS·PC Wiener가 덮어쓰고 GDF가 루마에 더한다. TIP 출력 프레임은 CurrFrame, BRU 비활성 프레임은 참조 복사.', refs: [['7.20', LRO, 24800, 'LrFrame'], ['7.20.4', PCW, 25202, 'LrFrame'], ['7.20.5', GDF, 25454, 'LrFrame'], ['7.2', WR, 15394, 'LrFrame']] },
            semantics: { text: '루프 복원된 샘플 배열.', refs: [['7.20', LRO, 24796, 'LrFrame']] },
            process: { text: '참조 프레임 저장(FrameStore)과 출력 배열 OutY·U·V.', refs: [['7.23', RFU, 26425, 'LrFrame'], ['7.21.2', 'Intermediate output preparation process', 25538, 'LrFrame']] } },
          { id: 'qThr', name: 'qThr', kind: 'var', where: '7.17.5', short: '디블로킹 양자화 임계', tags: ['dbf'],
            derive: { text: 'Round2( get_q( lvl, 0 ), QUANT_TABLE_BITS ) >> 6, 양쪽 평균(둘 다 0이 아닐 때) 또는 큰 쪽, 서브블록 모서리는 >> 3.', refs: [['7.17.5', DAS, 24113, 'qThr'], ['7.17.2', DE, 24017, 'qThr'], ['7.17.2', DE, 24027, 'qThr']] },
            semantics: { text: '필터 연산에 쓰는 임계값(입력 설명).', refs: [['7.17.7.1', DSF, 24168, 'qThr']] },
            process: { text: '너비 고르기의 가운데 2차 차분 비교, 샘플 필터의 deltaM2 자르기 qThr × Q_Thresh_Mults.', refs: [['7.17.7.2', DFC, 24274, 'qThr'], ['7.17.7.1', DSF, 24186, 'qThr']] } },
          { id: 'side', name: 'side', kind: 'var', where: '7.17.5', short: '디블로킹 바깥 꺾임 임계 (sideThr)', tags: ['dbf'],
            derive: { text: 'Max( Side_Thresholds[ qInd ] + ( 1 << ( 12 − BitDepth ) ), 0 ) >> ( 13 − BitDepth ), qInd = Clip3( 0, MAX_SIDE_TABLE − 1, lvl − 24 × ( BitDepth − 8 ) ).', refs: [['7.17.5', DAS, 24114, 'qInd'], ['7.17.5', DAS, 24115, 'Side_Thresholds'], ['3', SYM, 731, 'MAX_SIDE_TABLE'], ['9.2', 'side_thresholds.h', 34930, 'Side_Thresholds', 'av2tables']] },
            semantics: { text: '필터 판정에 쓰는 임계값(sideThr).', refs: [['7.17.7.2', DFC, 24217, 'sideThr']] },
            process: { text: '너비 고르기: 바깥 2차 차분과 끝 꺾임(endThr) 비교, 0이면 거르지 않음.', refs: [['7.17.7.2', DFC, 24225, 'sideThr'], ['7.17.7.2', DFC, 24280, 'endThr']] } },
          { id: 'yDir', name: 'yDir', kind: 'var', where: '7.18.2', short: 'CDEF 블록 방향', tags: ['cdef'],
            derive: { text: '8방향 비용 cost[ ]가 가장 큰 방향(같으면 앞 번호).', refs: [['7.18.2', CD, 24493, 'bestCost'], ['7.18.2', CD, 24495, 'yDir']] },
            semantics: { text: '이 블록의 방향.', refs: [['7.18.2', CD, 24435, 'yDir']] },
            process: { text: 'dir(primary 세기가 0이면 0), 크로마 방향 Cdef_Uv_Dir의 첨자.', refs: [['7.18.1', CB, 24405, 'yDir'], ['7.18.1', CB, 24413, 'yDir']] } },
          { id: 'var', name: 'var', kind: 'var', where: '7.18.2', short: 'CDEF 방향 뚜렷함', tags: ['cdef'],
            derive: { text: '( bestCost − cost[ ( yDir + 4 ) & 7 ] ) >> 10.', refs: [['7.18.2', CD, 24498, 'var']] },
            semantics: { text: '이 블록의 분산(variance).', refs: [['7.18.2', CD, 24436, 'variance']] },
            process: { text: '루마 primary 세기 조정 varStr·priStr.', refs: [['7.18.1', CB, 24406, 'var'], ['7.18.1', CB, 24407, 'var']] } },
          { id: 'FilterClass', name: 'FilterClass', kind: 'var', where: '7.20.4', short: 'PC Wiener 분류 결과 (4×4)', tags: ['lr'],
            derive: { text: 'Pc_Wiener_Lut_To_Class[ lutInput ] — skipFilter = 1로 부른 분류만 저장한다.', refs: [['7.20.4', PCW, 25184, 'Pc_Wiener_Lut_To_Class'], ['7.20.4', PCW, 25187, 'FilterClass']] },
            semantics: { text: '화소 클래스(0..255).', refs: [['7.20.4', PCW, 25173, 'pixel class']] },
            process: { text: '프레임 Wiener(클래스 > 1)가 SubclassLookup[ FilterClass ]로 필터를 고름.', refs: [['7.20.3', WNS, 25040, 'FilterClass'], ['7.20.3', WNS, 25041, 'SubclassLookup']] } },
          { id: 'qpIdx', name: 'qpIdx', kind: 'var', where: '7.20.1', short: 'GDF 표의 양자화 단계', tags: ['gdf'],
            derive: { text: 'Clip3( 0, 2, ( qpDiff − 37 ) / 25 ) + `gdf_pic_qc_idx`, qpDiff = `base_q_idx` − ( 인트라 85 · 그 밖 110 ) − 24 × ( BitDepth − 8 ).', refs: [['7.20.1', LRB, 24946, 'qpBase'], ['7.20.1', LRB, 24947, 'qpDiff'], ['7.20.1', LRB, 24948, 'qpIdx']] },
            semantics: { text: '어느 표 묶음을 쓸지 정하는 입력(refDstIdx와 함께).', refs: [['7.20.5', GDF, 25314, 'qpIdx']] },
            process: { text: 'Gdf_Alpha·Gdf_Weight·Gdf_Bias·오차 표의 [ qpIdx ].', refs: [['7.20.5', GDF, 25407, 'qpIdx'], ['7.20.5', GDF, 25448, 'qpIdx']] } },
          { id: 'refDstIdx', name: 'refDstIdx', kind: 'var', where: '7.20.1', short: 'GDF 표의 참조 거리 단계', tags: ['gdf'],
            derive: { text: '인트라 0. 아니면 앞 두 참조까지의 |FrameDistance| 최대 maxDist로 0 → 5, < 2 → 1, < 3 → 2, < 6 → 3, < 11 → 4, 그 밖 5.', refs: [['7.20.1', LRB, 24950, 'refDstIdx'], ['7.20.1', LRB, 24955, 'maxDist'], ['7.20.1', LRB, 24959, 'refDstIdx']] },
            semantics: { text: '어느 표 묶음을 쓸지 정하는 입력.', refs: [['7.20.5', GDF, 25314, 'refDstIdx']] },
            process: { text: '표 첨자와 scale(0이면 8, 그 밖 5), 오차 표 갈래(인트라·인터).', refs: [['7.20.5', GDF, 25388, 'refDstIdx'], ['7.20.5', GDF, 25447, 'refDstIdx']] } }
        ] }
      ]
    },

    vvcmap: {
      lead: '두 규격 조문을 행마다 맞대었습니다. "VVC 카드 →"는 VVC 루프 필터 카드의 같은 툴 칸으로 갑니다. 대응이 없는 자리는 그렇게 적었습니다. 근거 칩은 AV2 칩 다음에 VVC 칩이 옵니다.',
      vvcHref: '../vvc/loopfilter.html',
      rows: [
        { aspect: '체인 순서', self: 'Deblocking → CDEF → CCSO → Loop restoration(Wiener NS·PC Wiener, 그 안에 GDF) — 7.2. TIP 출력 프레임은 TIP 디블로킹만.', vvc: 'LMCS 역매핑 → 디블로킹 → SAO → ALF(CC-ALF 포함) — 8.8.1. 프레임 종류에 따른 다른 경로가 없다.', anchor: 't-order',
          refs: [['7.2', WR, 15402, 'apply_deblocking_filter'], ['7.2', WR, 15405, 'loop restoration'], ['7.2', WR, 15391, 'TipFrameMode']], vvcRefs: [['8.8.1', V_GEN, 28417, 'sps_lmcs_enabled_flag', 'vvc'], ['8.8.1', V_GEN, 28429, 'sps_sao_enabled_flag', 'vvc'], ['8.8.1', V_GEN, 28435, 'sps_alf_enabled_flag', 'vvc']] },
        { aspect: '단계 사이의 입력 관계', self: '사슬이 아니다: CDEF와 CCSO가 같은 deblocking 결과(CurrFrame)에서 갈라져 CdefFrame에서 더해지고, 복원은 stripe 밖을 다시 CurrFrame에서 읽으며, GDF는 Wiener 결과가 아니라 같은 입력으로 만든 보정을 LrFrame에 더한다.', vvc: '사슬이다: 각 단계 출력이 복호 그림 S에 들어가 다음 단계 입력이 된다. 예외는 CC-ALF — 루마 입력이 ALF 과정의 입력(루마 ALF 전) recPictureL이고 결과를 크로마 ALF 출력에 더한다.', anchor: 't-io',
          refs: [['7.19.1', CCA, 24742, 'before CDEF filtering'], ['7.20.2', GSS, 24986, 'CDEF'], ['7.20.5', GDF, 25350, 'get_luma_source_sample']], vvcRefs: [['8.8.1', V_GEN, 28421, 'decoded picture', 'vvc'], ['8.8.5.7', V_CCF, 30788, 'recPicture', 'vvc']] },
        { aspect: '루마 매핑 (LMCS)', self: '대응 없음 — 7.2의 프레임 필터와 7.20까지의 복원 과정에 샘플 값 매핑 단계가 없고, 루프 필터 구문에도 매핑 모델이 없다.', vvc: 'LMCS: 16구간 순방향 매핑(인터 예측)과 체인 첫 단계의 역매핑, 크로마 잔차 스케일링.', anchor: 't-lmcsmodel',
          refs: [['7.2', WR, 15402, 'deblocking']], vvcRefs: [['8.8.2.2', V_INV2, 28459, 'sh_lmcs_used_flag', 'vvc'], ['7.4.3.19', V_LMS, 12737, 'OrgCW', 'vvc']] },
        { aspect: '디블로킹 — 모서리 격자와 판정 단위', self: '루마 4×4 격자의 변환 모서리(+ `allow_df_sub_pu`면 서브블록 모서리), 평면마다 수직 전부 → 수평. skip 블록 안 변환 모서리는 거르지 않는다. 너비 판정은 4샘플 토막의 첫 줄·넷째 줄로.', vvc: '변환 블록 모서리는 루마 4·크로마 8 격자, 서브블록 모서리는 루마 8 이상 간격. 루마 전부 → 크로마, 각 성분 수직 → 수평. 루마 결정도 4샘플 토막의 줄 0·줄 3으로.', anchor: 't-edges',
          refs: [['7.17.1', DG, 23777, 'vertical boundaries'], ['7.17.2', DE, 23990, 'skip'], ['7.17.7.2', DFC, 24234, 'count']], vvcRefs: [['8.8.3.3', V_TBB, 28650, 'gridSize', 'vvc'], ['8.8.3.1', V_GEN, 28496, 'vertical', 'vvc']] },
        { aspect: '디블로킹 — 세기 결정', self: 'bS가 없다. 양쪽 블록 qindex + DfDeltaQ × 8로 lvl을 만들어 qThr(양자화 스텝 기반)과 side(Side_Thresholds 표)를 얻고 양쪽 평균. 인트라·움직임·계수 유무는 세기에 들어가지 않는다(거를지만 skip으로 가름).', vvc: 'bS(0·1·2)를 인트라·CIIP·계수·움직임으로 정하고, 양쪽 QpY 평균 + 오프셋으로 Table 43에서 β·tC를 얻는다 — tC는 bS가 2면 커진다.', anchor: 't-bs',
          refs: [['7.17.5', DAS, 24113, 'qThr'], ['7.17.5', DAS, 24115, 'Side_Thresholds'], ['7.17.2', DE, 24017, 'currQ']], vvcRefs: [['8.8.3.5', V_BSD, 28990, 'MODE_INTRA', 'vvc'], ['8.8.3.6.2', V_DLE, 29159, 'qP', 'vvc'], ['8.8.3.6.2', V_DLE, 29389, 'Derivation of threshold variables', 'vvc']] },
        { aspect: '디블로킹 — 세기 오프셋 신호', self: '프레임 헤더 `df_delta_q`[ 0..3 ] — 루마 수직·루마 수평·U·V 넷, 비트 수는 시퀀스 `df_par_bits_minus_2`. 방향별로 따로 줄 수 있다.', vvc: 'PPS·PH·SH의 β·tC 오프셋(`*_beta_offset_div2`·`*_tc_offset_div2`)을 루마·Cb·Cr마다. 방향 구분은 없다. LADF가 루마 밝기로 qpOffset을 더한다.', anchor: 't-dbfctrl',
          refs: [['5.18.5.2', DFP, 4317, 'df_delta_q'], ['6.17.5.2', DFPS, 13734, 'df_delta_q']], vvcRefs: [['7.4.3.5', V_PPSS, 11879, 'pps_deblocking_filter_control_present_flag', 'vvc'], ['8.8.3.6.2', V_DLE, 29163, 'sh_luma_beta_offset_div2', 'vvc']] },
        { aspect: '디블로킹 — 필터 너비·모양', self: '한쪽 1·2·3·4·6·8샘플, 상한은 양쪽 변환 크기의 작은 값(16 → 6, 32 이상 → 8, 크로마 4까지). 64 줄 격자 수평 모서리·타일 수직 경계는 P쪽 6(크로마 2). 필터는 한 꼴 — deltaM2를 W_Mult와 거리로 선형 감쇠.', vvc: '루마 최대 7(32 이상), 3, 1과 서브블록 5·2. CTB 위 경계 P쪽 긴 필터 금지, 크로마 P 1. 필터는 강(3)·약(1~2)·긴(7·5·3) 세 꼴로 갈린다.', anchor: 't-maxlen',
          refs: [['7.17.3', DMW, 24062, 'maxWidthPos'], ['7.17.3', DMW, 24065, 'maxWidthNeg'], ['7.17.7.1', DSF, 24193, 'DF_SHIFT']], vvcRefs: [['8.8.3.3', V_TBB, 28674, 'maxFilterLengthQs', 'vvc'], ['8.8.3.6.7', V_FSH, 29811, '∆', 'vvc'], ['8.8.3.6.8', V_FLO, 29861, 'refMiddle', 'vvc']] },
        { aspect: '디블로킹 — 결정 식', self: '두 줄 2차 차분 평균 secondDeriv와 끝 꺾임을 side·qThr·Q_First에 차례로 대어 너비 0..8을 고른다(7.17.7.2).', vvc: 'dp·dq·sp·sq·spq를 β·tC와 견주어 dE(0·1·2·3)와 dEp·dEq를 정한다(8.8.3.6.2·8.8.3.6.6).', anchor: 't-dbfdecision',
          refs: [['7.17.7.2', DFC, 24262, 'secondDeriv'], ['7.17.7.2', DFC, 24294, 'Q_First']], vvcRefs: [['8.8.3.6.2', V_DLE, 29339, 'dE', 'vvc']] },
        { aspect: '방향성 디링잉 필터', self: 'CDEF — 8×8마다 8방향 중 하나를 찾아 그 방향의 primary 탭과 방향 번호 ±2인 secondary 탭을 constrain으로 거른다. 64×64마다 세기 벌 번호.', vvc: '대응 없음 — 8.8의 네 단계에 방향을 찾아 거는 필터가 없다(ALF 분류의 방향 dir1은 필터 계수 배치를 고를 뿐 방향을 따라 거르지 않는다).', anchor: 't-alfclass',
          refs: [['7.18.2', CD, 24493, 'bestCost'], ['7.18.3', CF, 24547, 'Cdef_Pri_Taps']], vvcRefs: [['8.8.1', V_GEN, 28425, '8.8.3.1', 'vvc'], ['8.8.5.3', V_ALFT, 30488, 'transposeIdx', 'vvc']] },
        { aspect: '샘플 오프셋 — 같은 성분', self: 'CCSO를 루마 평면(`ccso_planes`[ 0 ])에 걸면 같은 성분 오프셋이다: deblocking 뒤 루마로 밴드(최대 64)와 이웃 둘 비교(3×3 또는 2×2 클래스)로 분류, 오프셋은 프레임 한 벌, 켜기는 64~256 블록.', vvc: 'SAO: CTB마다 밴드(32밴드 중 연속 4개) 또는 에지(4방향 중 하나, edgeIdx 0..4) 하나를 고르고 오프셋 4개를 CTB마다(병합 가능) 보낸다.', anchor: 't-saoctb',
          refs: [['7.19', CCO, 24637, 'ccso_planes'], ['7.19.1', CCA, 24715, 'band'], ['5.18.7.12', CCP, 5124, 'CcsoFilterOffset']], vvcRefs: [['8.8.4.2', V_CTBM, 30129, 'bandShift', 'vvc'], ['8.8.4.2', V_CTBM, 30115, 'edgeIdx', 'vvc'], ['7.3.11.3', V_SAO, 6914, 'leftCtbAvailable', 'vvc']] },
        { aspect: '샘플 오프셋 — 분류 방식', self: '밴드와 에지를 함께 쓴다: 표 칸이 [ 밴드 ][ cls0 ][ cls1 ]. 에지 이웃 자리는 7종(Ccso_Pos), 차를 ±quantStep으로 3단계 양자화. 입력은 CDEF 전 루마, 결과는 CDEF 출력에 더함.', vvc: '밴드 또는 에지 하나만: 에지는 가운데와 이웃 두 샘플의 부호 비교(같음 포함 5범주), 밴드는 샘플 >> ( BitDepth − 5 ). 입력·출력 모두 디블로킹 뒤 같은 성분.', anchor: 't-saoedge',
          refs: [['7.19.1', CCA, 24720, 'ccso_score'], ['7.19.1', CCA, 24781, 'Ccso_Pos']], vvcRefs: [['8.8.4.2', V_CTBM, 30120, 'edgeIdx', 'vvc'], ['8.8.4.2', V_CTBM, 30138, 'bandIdx', 'vvc']] },
        { aspect: '교차 성분 필터', self: '두 갈래: ① CCSO를 크로마에 — 루마 분류로 크로마에 오프셋(계수 곱 없음). ② 크로마 비분리 Wiener의 루마 12탭 — 루마 차분에 계수 6..17을 곱해 크로마 필터 합에 넣는다(복원 단위 또는 프레임 계수).', vvc: 'CC-ALF: 루마 7자리 차분에 계수(0과 ±2의 거듭제곱, APS)를 곱해 크로마 ALF 결과에 더한다. CTB마다 필터 번호.', anchor: 't-ccinput',
          refs: [['7.19.1', CCA, 24731, 'CcsoFilterOffset'], ['7.20.3', WNS, 25061, 'i + 6'], ['7.20.3', WNS, 25068, 'lumaDiff']], vvcRefs: [['8.8.5.7', V_CCF, 30804, 'xL', 'vvc'], ['7.4.3.18', V_ALFS, 12697, 'CcAlfApsCoeff', 'vvc']] },
        { aspect: '적응 필터 — 모양과 계수', self: 'Wiener NS: 루마 32탭(계수 16, 대칭 쌍), 크로마 12탭(계수 6) + 루마 12탭. 차분에 계수를 곱하고 자르지 않는다. 정밀도 7비트.', vvc: 'ALF: 루마 7×7 마름모(계수 12), 크로마 5×5(계수 6), 대칭 쌍. 차분을 클리핑 값으로 자른 뒤 곱한다. 시프트 7(가상 경계 옆 10).', anchor: 't-alfshape',
          refs: [['7.20.3', WNS, 25084, 'Wiener_Ns_Config_Y'], ['7.20.3', WNS, 25049, 'diff'], ['3', SYM, 875, 'WIENER_NS_LUMA_COEFFS']], vvcRefs: [['8.8.5.2', V_ALFL, 30222, 'idx', 'vvc'], ['8.8.5.2', V_ALFL, 30260, 'Clip3', 'vvc']] },
        { aspect: '적응 필터 — 클리핑', self: 'Wiener NS·PC Wiener 모두 차분·샘플을 자르지 않는다. 자르는 것은 GDF의 특징(차를 ±alpha로)뿐이다.', vvc: 'ALF 비선형 클리핑 — `alf_luma_clip_idx`로 AlfClip(Table 8)에서 이웃 차를 ±c로 자른다.', anchor: 't-alfclip',
          refs: [['7.20.3', WNS, 25055, 'coeff'], ['7.20.5', GDF, 25418, 'alpha']], vvcRefs: [['7.4.3.18', V_ALFS, 12594, 'AlfClip', 'vvc']] },
        { aspect: '적응 필터 — 분류', self: 'PC Wiener: 4×4마다 6×6 상자의 세 방향 2차 차분 합 + skip 수 + qindex로 12비트 → 256 클래스 → 세트(qindex로 넷)의 64 필터. Wiener NS는 단위마다 한 필터, 프레임 필터일 때만 같은 분류로 클래스(최대 16).', vvc: 'ALF: 4×4마다 8×8 둘레 라플라시안으로 방향·활동도 → 25 클래스와 전치 4종. 클래스마다 APS 필터(병합).', anchor: 't-alfclass',
          refs: [['7.20.4', PCW, 25184, 'Pc_Wiener_Lut_To_Class'], ['7.20.3', WNS, 25041, 'SubclassLookup']], vvcRefs: [['8.8.5.3', V_ALFT, 30494, 'filtIdx', 'vvc']] },
        { aspect: '적응 필터 — 계수 신호 자리', self: '따로 오는 파라미터 OBU가 없다. 복원 단위(루마 64~512, 4:2:0 크로마 32~256)마다 타일 데이터에서 bank(최근 4개) 기준 차로 읽거나, 프레임 헤더에서 프레임 한 벌(참조 프레임에서 복사 가능). 단위마다 유형을 고른다.', vvc: 'APS(`alf_data( )`)가 필터 세트를 싣고 슬라이스가 APS id를 가리킨다. CTB마다 켜기·APS·고정 세트를 고른다.', anchor: 't-alfaps',
          refs: [['5.20.10.6', RW, 10812, 'use_bank'], ['5.18.7.11', LRP, 4913, 'frame_filters_on'], ['5.18.7.11', LRP, 4918, 'temporal_pred_flag']], vvcRefs: [['7.3.11.2', V_CTU, 6650, 'sh_num_alf_aps_ids_luma', 'vvc'], ['8.8.5.2', V_ALFL, 30211, 'sh_alf_aps_id_luma', 'vvc']] },
        { aspect: '고정 필터 세트', self: 'PC Wiener: 첨부 표에 4세트 × 64필터 × 13계수(Pc_Wiener_Filters)와 분류 표. 계수를 보내지 않고 루마만. 프레임 Wiener 기준값으로도 옮겨 쓴다.', vvc: 'ALF 고정 필터 64개(AlfFixFiltCoeff)와 세트 16개의 클래스 대응(AlfClassToFiltMap). CTB가 고정 세트를 고를 수 있다.', anchor: 't-alffixed',
          refs: [['9.8', 'pc_wiener_filters.h', 26030, 'Pc_Wiener_Filters', 'av2tables'], ['5.20.10.6', RW, 10951, 'get_translated_pc_wiener']], vvcRefs: [['7.4.3.18', V_ALFS, 12423, 'AlfFixFiltCoeff', 'vvc'], ['7.4.3.18', V_ALFS, 12507, 'AlfClassToFiltMap', 'vvc']] },
        { aspect: '가상 경계 · 줄 버퍼', self: '복원·GDF는 64줄 stripe(8줄 위로 당김): stripe 밖은 deblocking 뒤 CurrFrame을 두 줄까지만. 디블로킹은 64 줄 격자 수평 모서리에서 P쪽 너비를 6(크로마 2)으로. CDEF·CCSO에는 줄 경계가 없다(타일·프레임만).', vvc: 'ALF·CC-ALF·분류는 CTB 아래 4줄 위(크로마 2 × SubHeightC)의 가상 경계 너머를 대칭으로 채우고 시프트를 키운다. 디블로킹은 CTB 위 경계 P쪽 길이 제한. 그림 수준 가상 경계도 있다.', anchor: 't-alfvb',
          refs: [['7.20.1', LRB, 24882, 'offset upwards by 8'], ['7.20.2', GSS, 25008, 'two lines'], ['7.17.2', DE, 23840, 'horz64Edge']], vvcRefs: [['8.8.5.2', V_ALFL, 30248, 'applyAlfLineBufBoundary', 'vvc'], ['8.8.5.5', V_BPD, 30656, 'clipBottomPos', 'vvc']] },
        { aspect: '표 조회형 디테일 필터', self: 'GDF — 곡률 분류와 잘린 차 특징 22개의 가중합을 양자화해 오차 표(Gdf_Intra_Error·Gdf_Inter_Error)에서 보정값을 꺼내 루마에 더한다. 표 묶음은 qindex 단계와 참조 거리로 고른다.', vvc: '대응 없음 — 8.8의 네 단계에 특징으로 표를 찾아 보정값을 더하는 필터가 없다.', anchor: 't-order',
          refs: [['7.20.5', GDF, 25445, 'pos'], ['7.20.5', GDF, 25448, 'Gdf_Intra_Error'], ['7.20.1', LRB, 24948, 'qpIdx']], vvcRefs: [['8.8.1', V_GEN, 28435, 'sps_alf_enabled_flag', 'vvc']] },
        { aspect: 'TIP 프레임의 디블로킹', self: 'TIP 출력 프레임 전용 7.16 — tipSize 격자, 프레임 하나의 세기.', vvc: '대응 없음 — VVC에는 시간 보간으로 프레임 전체를 만드는 프레임 종류가 없어 이런 디블로킹 경로가 없다.', anchor: 't-order',
          refs: [['7.16', TIPD, 23668, 'tipSize'], ['7.2', WR, 15393, 'apply_deblocking_filter_tip']], vvcRefs: [['8.8.1', V_GEN, 28425, '8.8.3.1', 'vvc']] },
        { aspect: '경계를 넘는 필터 제어', self: '시퀀스 플래그 하나 `disable_loopfilters_across_tiles`(타일만, 모든 필터 공통). 프레임 경계는 늘 차단.', vvc: 'PPS `pps_loop_filter_across_tiles_enabled_flag`·`pps_loop_filter_across_slices_enabled_flag`, SPS 서브픽처별 플래그, 가상 경계 — 디블로킹·SAO·ALF 모두.', anchor: 't-across',
          refs: [['6.4.10', SFCS, 11630, 'disable_loopfilters_across_tiles'], ['5.20.9.3', IFR, 10526, 'is_inside']], vvcRefs: [['7.4.3.5', V_PPSS, 11807, 'pps_loop_filter_across_tiles_enabled_flag', 'vvc'], ['8.8.4.2', V_CTBM, 30099, 'pps_loop_filter_across_slices_enabled_flag', 'vvc']] },
        { aspect: '무손실 영역', self: '세그먼트 단위 무손실(LosslessArray)이 각 필터에서 빠진다: 디블로킹은 그쪽 샘플을 바꾸지 않고, CDEF는 8×8에 하나라도 있으면 건너뛰고, CCSO·복원·GDF는 그 샘플·4×4를 건너뛴다. 프레임 전체가 무손실이면 필터 구문이 모두 꺼진다.', vvc: '대응 없음 — 이 규격본의 루프 필터 절에 무손실(transquant bypass) 조건이 없다. 양쪽 BDPCM 모서리 bS = 0, 팔레트 쪽 샘플 유지가 가장 가까운 예외다.', anchor: 't-special',
          refs: [['7.17.2', DE, 24032, 'currLossless'], ['7.18.1', CB, 24390, 'LosslessArray'], ['7.20.1', LRB, 24842, 'LosslessArray']], vvcRefs: [['8.8.3.5', V_BSD, 28986, 'intra_bdpcm_luma_flag', 'vvc']] }
      ]
    },

    quiz: [
      { q: '10비트 루마 수직 모서리 양쪽 블록 qindex가 200, DfDeltaQ = 0이면 qThr와 side는?',
        a: 'lvl = 200. get_q( 200, 0 ) = Ac_Qlookup[ ( 199 % 24 ) + 1 = 8 ] << ( 199 / 24 = 8 ) = 49 × 256 = 12544 → qThr = Round2( 12544, 3 ) >> 6 = 1568 >> 6 = 24. qInd = 200 − 48 = 152, Side_Thresholds[ 152 ] = 259 → side = Max( 259 + 4, 0 ) >> 3 = 32. 양쪽이 같으니 평균도 24 · 32.',
        refs: [['7.17.5', DAS, 24113, 'qThr'], ['7.17.5', DAS, 24115, 'Side_Thresholds'], ['7.14.2', DQF, 22924, 'Ac_Qlookup'], ['9.2', 'side_thresholds.h', 34930, 'Side_Thresholds', 'av2tables']] },
      { q: '루마 수평 모서리가 64 루마 줄 격자 위에 있고 양쪽 변환이 32×32면 P쪽·Q쪽 너비 상한은? 64 격자가 아니면?',
        a: 'filterSize = 32 → maxWidthPos = 8. sbEdge = 1이라 maxWidthNeg = Min( 8, 6 ) = 6 — 위쪽(P) 6, 아래쪽(Q) 8. 격자가 아니면 둘 다 8.',
        refs: [['7.17.4', DFS, 24086, 'Tx_Height'], ['7.17.3', DMW, 24062, 'maxWidthPos'], ['7.17.3', DMW, 24065, 'maxWidthNeg'], ['7.17.2', DE, 23840, 'horz64Edge']] },
      { q: '10비트에서 `cdef_y_sec_strength`로 3을 읽었다. CDEF 필터가 쓰는 secStr는?',
        a: '구문이 3을 4로 바꾸고(0, 1, 2, 4만 가능), 7.18.1이 << ( BitDepth − 8 ) = << 2 하므로 secStr = 16.',
        refs: [['5.18.7.10', CDP, 4851, 'cdef_y_sec_strength'], ['7.18.1', CB, 24404, 'cdef_y_sec_strength']] },
      { q: 'U 평면 CCSO가 `ccso_bo_only` = 0, `ccso_edge_clf` = 1, `ccso_max_band_log2` = 3이면 프레임 헤더가 보내는 `ccso_offset_idx`는 몇 개인가?',
        a: 'maxEdgeInterval = CCSO_INPUT_INTERVAL − `ccso_edge_clf` = 3 − 1 = 2, 밴드 1 << 3 = 8개 → 2 × 2 × 8 = 32개.',
        refs: [['5.18.7.12', CCP, 5113, 'CCSO_INPUT_INTERVAL'], ['5.18.7.12', CCP, 5117, 'maxBand'], ['5.18.7.12', CCP, 5121, 'ccso_offset_idx'], ['3', SYM, 559, 'CCSO_INPUT_INTERVAL']] },
      { q: '루프 복원이 stripe 바로 위 셋째 줄(stripeStartY − 3)의 샘플을 요청하면 어느 배열의 어느 줄을 받는가?',
        a: 'y < stripeStartY이므로 y = Max( stripeStartY − 2, y ) = stripeStartY − 2로 바꾸고 CurrFrame(deblocking 뒤, CDEF·CCSO 전)에서 읽는다 — 둘째 줄 값이다.',
        refs: [['7.20.2', GSS, 24997, 'stripeStartY'], ['7.20.2', GSS, 24998, 'stripeStartY'], ['7.20.2', GSS, 24999, 'CurrFrame'], ['7.20.2', GSS, 25008, 'two lines']] },
      { q: '10비트 인트라 프레임, `base_q_idx` = 180, `gdf_pic_qc_idx` = 1이면 GDF의 qpIdx·refDstIdx·scale은?',
        a: 'qpDiff = 180 − 85 − 48 = 47 → ( 47 − 37 ) / 25 = 0 → Clip3( 0, 2, 0 ) + 1 = 1. 인트라라 refDstIdx = 0, scale = 8(오차 표는 Gdf_Intra_Error[ 1 ]).',
        refs: [['7.20.1', LRB, 24946, 'qpBase'], ['7.20.1', LRB, 24948, 'gdf_pic_qc_idx'], ['7.20.1', LRB, 24950, 'refDstIdx'], ['7.20.5', GDF, 25389, 'scale']] },
      { q: '슈퍼블록이 128×128이고 루마 복원을 쓰는 프레임이 `lr_luma_use_half_size` = 0, `lr_luma_use_max_size` = 0을 보냈다. 루마 복원 단위 크기는?',
        a: '128 슈퍼블록에서 half·max가 모두 0이면 shift = 2 → 512 >> 2 = 128. (`lr_luma_use_quarter_size`는 64 슈퍼블록일 때만 읽는다.)',
        refs: [['5.18.7.11', LRP, 4973, 'BLOCK_128X128'], ['5.18.7.11', LRP, 4974, 'shift'], ['5.18.7.11', LRP, 4980, 'LoopRestorationSize']] },
      { q: '크로마 평면이 RESTORE_PC_WIENER를 쓸 수 있는가?',
        a: '없다. 시퀀스 구문이 `lr_tools_disable`[ 1 ][ RESTORE_PC_WIENER ] = 1로 정해 크로마의 `tool_index` 후보에 PC Wiener가 없다. 크로마 복원은 비분리 Wiener뿐이다(루마 탭을 포함).',
        refs: [['5.4.10', SFC, 1995, 'RESTORE_PC_WIENER'], ['5.18.7.11', LRP, 4889, 'lr_tools_disable'], ['7.20.3', WNS, 25023, 'luma samples']] }
    ]
  };
})();
