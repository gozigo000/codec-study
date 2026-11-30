/* AV2 인터 예측 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름을 넣는다.
   문서 키 'vvc'는 VVC 규격서(VVC 대응 표의 대조 근거), 'ecm'은 ECM 알고리즘 설명서(헤딩 수준 대조)다. 문서 키 'av2tables'는 규격 9절이
   header 파일로 가리키는 첨부 표 묶음이며, 그 refs는 [가리키는 절, header 이름, all_tables.h 행, 그 행의 표 이름, 'av2tables']다.
   툴 앵커(t-…)와 묶음 앵커(g-…), 그림 앵커(fig-…), 표 앵커(at-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다. */
(function () {
  'use strict';
  var A3 = 'Symbols';
  var A4_2 = 'Arithmetic operators';
  var A4_8 = 'Mathematical functions';
  var A5_4_6 = 'Sequence inter config syntax';
  var A5_18_2 = 'Frame header info syntax';
  var A5_18_3_2 = 'Frame optical flow refine type syntax';
  var A5_18_3_3 = 'Screen content params syntax';
  var A5_18_5_1 = 'Interpolation filter syntax';
  var A5_18_8_2 = 'Skip mode params syntax';
  var A5_18_8_3 = 'Frame reference mode syntax';
  var A5_18_9_1 = 'Global motion params syntax';
  var A5_18_9_2 = 'Global param syntax';
  var A5_20_2_2 = 'Reset reference motion vector bank function';
  var A5_20_4_1 = 'Decode block syntax';
  var A5_20_5_9 = 'Skip mode syntax';
  var A5_20_7_1 = 'Inter frame mode info syntax';
  var A5_20_7_3 = 'Is inter syntax';
  var A5_20_7_6 = 'Inter block mode info syntax';
  var A5_20_7_7 = 'Read warp delta syntax';
  var A5_20_7_8 = 'Read drl idx syntax';
  var A5_20_7_10 = 'Ref frames syntax';
  var A5_20_7_11 = 'Read compound ref syntax';
  var A5_20_7_12 = 'Read single ref syntax';
  var A5_20_7_13 = 'Assign MV syntax';
  var A5_20_7_14 = 'Read motion mode syntax';
  var A5_20_7_15 = 'Read inter intra syntax';
  var A5_20_7_16 = 'Read compound type syntax';
  var A5_20_7_17 = 'Read refine mv syntax';
  var A5_20_7_18 = 'Read wedge mode syntax';
  var A5_20_7_19 = 'Get mode function';
  var A5_20_7_20 = 'MV syntax';
  var A5_20_7_21 = 'MV component syntax';
  var A5_20_7_22 = 'Compute prediction syntax';
  var A5_20_9_1 = 'Is inside function';
  var A5_20_9_4 = 'Clamp MV row function';
  var A6_4_6 = 'Sequence inter config semantics';
  var A6_17_2 = 'Frame header info semantics';
  var A6_17_3_1 = 'Frame optical flow refine type semantics';
  var A6_17_3_2 = 'Screen content params semantics';
  var A6_17_5_1 = 'Interpolation filter semantics';
  var A6_17_8_2 = 'Skip mode params semantics';
  var A6_17_8_3 = 'Frame reference mode semantics';
  var A6_17_9_1 = 'Global motion params semantics';
  var A6_19_5_9 = 'Skip mode semantics';
  var A6_19_7_3 = 'Is inter semantics';
  var A6_19_7_5 = 'Inter block mode info semantics';
  var A6_19_7_6 = 'Read warp delta semantics';
  var A6_19_7_7 = 'Read drl idx semantics';
  var A6_19_7_9 = 'Ref frames semantics';
  var A6_19_7_10 = 'Read compound ref semantics';
  var A6_19_7_11 = 'Read single ref semantics';
  var A6_19_7_12 = 'Assign MV semantics';
  var A6_19_7_13 = 'Read motion mode semantics';
  var A6_19_7_14 = 'Read inter intra semantics';
  var A6_19_7_15 = 'Read compound type semantics';
  var A6_19_7_16 = 'Read refine mv semantics';
  var A6_19_7_17 = 'Read wedge mode semantics';
  var A6_19_7_18 = 'MV semantics';
  var A6_19_7_19 = 'MV component semantics';
  var A7_7 = 'Get ref frames process';
  var A7_8 = 'Get past future cur ref lists process';
  var A7_9_1 = 'General';
  var A7_9_2 = 'Fill trajectory motion vector gap process';
  var A7_9_3 = 'Projection process';
  var A7_9_4 = 'Get MV projection process';
  var A7_9_8 = 'Check block position process';
  var A7_10_1 = 'General';
  var A7_10_2 = 'TIP temporal scale motion field process';
  var A7_10_3 = 'TIP fill motion field holes process';
  var A7_10_4 = 'TIP block average filter motion vector process';
  var A7_10_5 = 'Fill temporal motion vectors sample gap process';
  var A7_10_6 = 'Build TIP process';
  var A7_12_2 = 'Find MV stack process';
  var A7_12_2_1 = 'Setup global MV process';
  var A7_12_2_2 = 'Get warp motion vector process';
  var A7_12_2_3 = 'Generate points from corners process';
  var A7_12_2_5 = 'Scan col process';
  var A7_12_2_6 = 'Scan point process';
  var A7_12_2_7 = 'Temporal scan process';
  var A7_12_2_8 = 'Temporal sample process';
  var A7_12_2_9 = 'Add warp motion vector process';
  var A7_12_2_10 = 'Add reference motion vector process';
  var A7_12_2_12 = 'Search stack process';
  var A7_12_2_13 = 'Compound search stack process';
  var A7_12_2_14 = 'Compound add derived process';
  var A7_12_2_16 = 'Single add derived process';
  var A7_12_2_19 = 'Sorting process';
  var A7_12_2_20 = 'Extra search process';
  var A7_12_2_21 = 'Fill mvp from ref mv bank process';
  var A7_12_2_22 = 'Fill mvp from derived smvp process';
  var A7_12_2_23 = 'Clamping process';
  var A7_12_3_1 = 'General';
  var A7_13_3_1 = 'General';
  var A7_13_3_2 = 'Predict TIP process';
  var A7_13_3_3 = 'Predict refine mv process';
  var A7_13_3_5 = 'Get ref area single process';
  var A7_13_3_6 = 'Search refine mv process';
  var A7_13_3_8 = 'Predict optflow block process';
  var A7_13_3_9 = 'Get optflow based mv process';
  var A7_13_3_12 = 'Compute optflow motion vector process';
  var A7_13_3_13 = 'Make inter predictions process';
  var A7_13_3_14 = 'Predict subblock process';
  var A7_13_3_15 = 'Save subpu size process';
  var A7_13_3_16 = 'Rounding variables derivation process';
  var A7_13_3_17 = 'Motion vector scaling process';
  var A7_13_3_18 = 'Block inter prediction process';
  var A7_13_3_19 = 'Block warp process';
  var A7_13_3_20 = 'Extended block warp process';
  var A7_13_3_21 = 'Setup shear process';
  var A7_13_3_23 = 'Warp estimation process';
  var A7_13_3_24 = 'Extend warp estimation process';
  var A7_13_3_25 = 'Block adaptive weighted prediction process';
  var A7_13_3_26 = 'Build morphological prediction process';
  var A7_13_3_27 = 'Wedge mask process';
  var A7_13_3_28 = 'Difference weight mask process';
  var A7_13_3_29 = 'Intra mode variant mask process';
  var A7_13_3_30 = 'Mask blend process';
  var A7_16 = 'Deblocking filter for TIP process';
  var A7_22 = 'Motion field motion vector storage process';
  var A8_3_2 = 'Cdf selection process';
  var E4_2_1 = 'Local illumination compensation (LIC)';
  var V5_8 = 'Mathematical functions';
  var V7_3_8 = 'Weighted prediction parameters syntax';
  var V7_3_11_5 = 'Coding unit syntax';
  var V7_4_12_5 = 'Coding unit semantics';
  var V7_4_12_7 = 'Merge data semantics';
  var V7_4_12_8 = 'Motion vector difference semantics';
  var V8_3_2 = 'Decoding process for reference picture lists construction';
  var V8_3_5 = 'Decoding process for symmetric motion vector difference reference indices';
  var V8_3_6 = 'Decoding process for collocated picture and no backward prediction';
  var V8_5_1 = 'General decoding process for coding units coded in inter prediction mode';
  var V8_5_2_1 = 'General';
  var V8_5_2_2 = 'Derivation process for luma motion vectors for merge mode';
  var V8_5_2_3 = 'Derivation process for spatial merging candidates';
  var V8_5_2_6 = 'Derivation process for history-based merging candidates';
  var V8_5_2_8 = 'Derivation process for luma motion vector prediction';
  var V8_5_2_11 = 'Derivation process for temporal luma motion vector prediction';
  var V8_5_2_15 = 'Temporal motion buffer compression process for collocated motion vectors';
  var V8_5_2_16 = 'Updating process for the history-based motion vector predictor candidate list';
  var V8_5_3_1 = 'General';
  var V8_5_3_3 = 'Sum of absolute differences calculation process';
  var V8_5_5_2 = 'Derivation process for motion vectors and reference indices in subblock merge mode';
  var V8_5_5_3 = 'Derivation process for subblock-based temporal merging candidates';
  var V8_5_5_9 = 'Derivation process for motion vector arrays from affine control point motion vectors';
  var V8_5_6_1 = 'General';
  var V8_5_6_3_1 = 'General';
  var V8_5_6_3_2 = 'Luma sample interpolation filtering process';
  var V8_5_6_3_4 = 'Chroma sample interpolation process';
  var V8_5_6_4 = 'Prediction refinement with optical flow process';
  var V8_5_6_5 = 'Bi-directional optical flow prediction process';
  var V8_5_6_6_1 = 'General';
  var V8_5_6_6_2 = 'Default weighted sample prediction process';
  var V8_5_6_7 = 'Weighted sample prediction process for combined merge and intra prediction';
  var V8_5_7_1 = 'General';
  var V9_3_3_1 = 'General';
  var V9_3_3_14 = 'Binarization process for abs_mvd_minus2';

  window.CARD = {
    stage: 'inter',
    codecLabel: 'AV2',
    docLabel: 'AV2 Bitstream & Decoding Process Specification v1.0.0 (2026-05-28)',
    docOrg: 'AOMedia',
    docUrl: 'https://av2.aomedia.org/',
    docs: {
      av2tables: { label: 'all_tables.h', file: true, role: '첨부 표',
        title: '같은 사이트 v1.0.0의 "Additional Tables"(all_tables.h — 규격 9절이 가리키는 표 본체)' },
      vvc: { label: 'VVC', role: 'VVC 대응 표의 VVC 쪽', title: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)', org: 'JVET' },
      ecm: { label: 'ECM', role: 'BAWP와 대조한 ECM 절', title: 'JVET-AP2025-v1 (Algorithm description of Enhanced Compression Model 20, 2026-06-19)', org: 'JVET' }
    },

    overview: {
      lead: '인터 블록 하나의 구문이 어느 갈래로 가는지 먼저 나무로 보이고, 그 아래에 툴을 여섯 묶음으로 나눠 정리했습니다. 묶음은 VVC 인터 카드의 여섯 묶음 자리에 맞췄고, 툴 칸마다 앵커(`#t-stack`처럼)가 있어 바로 링크할 수 있습니다. MV는 루마 1/8 샘플 단위 정수이고 [ 0 ]이 행(세로), [ 1 ]이 열(가로)입니다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — inter_block_mode_info( )와 read_ref_frames( )',
        lead: '규격 구문에서 요소가 읽히는 순서 그대로입니다. 참조를 먼저 고르고(`read_ref_frames( )`), 그 참조가 단일인지 복합인지에 따라 YMode를 읽은 뒤 후보 목록을 만들고 나머지를 읽습니다. 괄호 안은 그 갈래에서 더 읽는 구문 요소입니다.',
        nodes: [
          { cond: '`skip_mode` = 1', what: '참조 쌍을 이웃 또는 SkipModeFrame에서 정하고 YMode = NEAR_NEARMV. 후보 목록은 복합으로 만든다', to: 't-skip', toLabel: 'skip mode 보기' },
          { cond: '`tip_mode` = 1', what: 'RefFrame[ 0 ] = TIP_FRAME — `tip_pred_mode`로 NEARMV 또는 NEWMV(`use_amvd`)', to: 't-tip', toLabel: 'TIP 보기' },
          { cond: '`comp_mode` = COMPOUND_REFERENCE (`comp_ref`로 두 참조)', what: '복합 예측', kids: [
            { cond: '두 참조가 같음', what: '`compound_mode_same_refs` → NEAR_NEARMV · NEAR_NEWMV · GLOBAL_GLOBALMV · NEW_NEWMV', to: 't-modes', toLabel: 'YMode 보기' },
            { cond: '`is_joint` = 1', what: 'JOINT_NEWMV — MVD 하나를 두 참조에 나눠 씀(`jmvd_scale_mode`)', to: 't-joint', toLabel: 'JOINT_NEWMV 보기' },
            { cond: '`is_joint` = 0', what: '`compound_mode_non_joint` → NEAR_NEARMV · NEAR_NEWMV · NEW_NEARMV · GLOBAL_GLOBALMV · NEW_NEWMV', to: 't-modes', toLabel: 'YMode 보기' },
            { cond: 'REFINE_SWITCHABLE', what: '`use_optflow`, 그 뒤 `use_amvd`', to: 't-opfl', toLabel: 'optical flow 보기' }
          ] },
          { cond: '단일 참조 (`single_ref`)', what: '단일 예측', kids: [
            { cond: '`is_warp` = 1', what: '`warp_mv` → WARPMV 또는 WARP_NEWMV', to: 't-warp', toLabel: 'warp 보기' },
            { cond: '`is_warp` = 0', what: '`single_mode` → NEARMV · GLOBALMV · NEWMV, `use_amvd`, `use_bawp`(`explicit_bawp`, `use_bawp_chroma`)', to: 't-bawp', toLabel: 'BAWP 보기' }
          ] },
          { cond: '후보 목록 (구문 없음)', what: '`find_mv_stack( )` — NEAR_NEARMV · NEAR_NEWMV는 참조마다 하나씩 두 목록', to: 't-stack', toLabel: 'MV stack 보기' },
          { cond: '`read_motion_mode( )`', what: '`use_extend_warp` · `use_local_warp` · `inter_intra`(`interintra_mode`, `wedge_interintra`)', to: 't-interintra', toLabel: 'inter-intra 보기', kids: [
            { cond: 'WARPMV 또는 DELTAWARP', what: '`warp_idx` (WARPMV는 `warpmv_with_mvd`)', to: 't-warpcand', toLabel: 'warp 후보 보기' }
          ] },
          { cond: 'NEWMV·NEARMV 계열', what: '`jmvd_scale_mode` → `drl_mode` (RefMvIdx) → `use_most_probable_precision`·`pb_mv_precision` → `read_mv( )`', to: 't-drl', toLabel: 'DRL 보기' },
          { cond: '그 뒤', what: '`read_warp_delta( )` → `use_refinemv` → `comp_group_idx`·`compound_type`(wedge·`mask_type`) → `cwp_idx` → `interp_filter`', to: 't-compound', toLabel: '복합 합성 보기' }
        ],
        refs: [['5.20.7.1', A5_20_7_1, 7735, 'inter_block_mode_info'], ['5.20.7.10', A5_20_7_10, 8321, 'tip_mode'], ['5.20.7.10', A5_20_7_10, 8334, 'comp_mode'], ['5.20.7.6', A5_20_7_6, 7912, 'compound_mode_same_refs'], ['5.20.7.6', A5_20_7_6, 7919, 'is_joint'],
          ['5.20.7.6', A5_20_7_6, 7949, 'is_warp'], ['5.20.7.6', A5_20_7_6, 7961, 'single_mode'], ['5.20.7.6', A5_20_7_6, 7987, 'has_second_drl'], ['5.20.7.6', A5_20_7_6, 8007, 'read_motion_mode'], ['5.20.7.6', A5_20_7_6, 8036, 'read_drl_idx'],
          ['5.20.7.6', A5_20_7_6, 8063, 'assign_mv'], ['5.20.7.6', A5_20_7_6, 8071, 'read_compound_type']]
      },
      groups: [
        { id: 'g-motion', name: '참조와 움직임 정보', ko: '참조 · MV · 저장', tools: [
          { id: 't-refs', name: '참조 프레임 순위·목록', ko: 'get ref frames',
            text: '참조 슬롯마다 표시 순서 거리와 양자화(base_q_idx)로 점수를 매겨 정렬하고, 앞에서부터 NumTotalRefs(최대 REFS_PER_FRAME = 7)개를 ref_frame_idx[ 0.. ]에 둔다(명시 모드면 `ref_frame_idx`를 직접 읽음). 참조는 이 한 줄 순위로 0..6 번호를 받고 두 목록으로 나뉘지 않는다. 7.8이 그 안에서 가장 가까운 과거·미래(ClosestPast·ClosestFuture)와 과거·미래 참조 수를 센다.',
            links: [{ href: '#at-refs', label: '표 →' }, { href: 'refs.html#fig-reflist', label: '참조 프레임 카드 구성기 →' }, { href: '../vvc/inter.html#t-rpl', label: 'VVC 참조 리스트 →' }],
            refs: [['7.7', A7_7, 16105, 'score'], ['7.7', A7_7, 16212, 'NumTotalRefs'], ['5.4.6', A5_4_6, 1795, 'ActiveNumRefFrames'], ['7.8', A7_8, 16283, 'ClosestPast']] },
          { id: 't-refsel', name: '단일·복합 참조 고르기', ko: 'single_ref · comp_ref',
            text: '프레임 헤더 `reference_select`가 1이면 블록이 `comp_mode`로 단일·복합을 고른다. 단일은 `single_ref`를 순위 0부터 읽어 처음 1이 나온 번호를, 복합은 `comp_ref`로 두 번호를 고른다. 복합의 첫 참조는 순위 0..2 안에서 정해지고, 순위가 NumSameRefCompound보다 작은 참조는 두 번 고를 수 있다(같은 참조 복합).',
            links: [{ href: '#at-refs', label: '표 →' }],
            refs: [['5.20.7.10', A5_20_7_10, 8333, 'reference_select'], ['5.20.7.12', A5_20_7_12, 8402, 'single_ref'], ['5.20.7.11', A5_20_7_11, 8377, 'nFound'], ['5.20.7.11', A5_20_7_11, 8389, 'NumSameRefCompound'], ['6.4.6', A6_4_6, 11511, 'num_same_ref_compound']] },
          { id: 't-mv', name: 'MV 단위와 정밀도', ko: '1/8 샘플',
            text: 'MV는 1/8 샘플 단위 정수이고 성분은 MV_LOW = −2^16보다 크고 MV_UPP = 2^16보다 작다(±8192 샘플 안). 프레임 기본 정밀도 FrameMvPrecision은 `force_integer_mv`(1 샘플), `use_qtr_precision_mv`(1/4), `allow_high_precision_mv`(1/8 또는 1/2)로 정하고, NEWMV 계열 블록은 `pb_mv_precision`으로 더 거칠게 바꿀 수 있다.',
            links: [{ href: '#fig-mvd', label: 'MVD 계산기 →' }],
            refs: [['3', A3, 752, 'MV_LOW'], ['3', A3, 754, 'MV_UPP'], ['5.18.2', A5_18_2, 3689, 'use_qtr_precision_mv'], ['5.18.2', A5_18_2, 3694, 'FrameMvPrecision'], ['6.17.2', A6_17_2, 13311, 'MV_PRECISION_EIGHTH_PEL']] },
          { id: 't-storage', name: '움직임 저장', ko: 'motion field MV storage', mini: 'compress',
            text: '블록이 끝나면 8×8마다 리스트 두 개의 MV와 참조를 MfMvs·MfRefFrames에 남긴다. 성분 크기가 REFMVS_LIMIT(2047)를 넘는 MV, wedge 복합에서 한쪽 마스크가 8×8의 60샘플 이상을 차지하는 쪽의 반대 리스트는 버리고, 한 리스트만 있으면 양쪽에 복사하며, 거리 관계에 따라 두 리스트를 바꾼다. 값은 compression_mv(가수 16단계 + 지수)로 줄여 저장한다.',
            links: [{ href: '#at-storage', label: '표 →' }],
            refs: [['7.22', A7_22, 26097, ''], ['7.22', A7_22, 26218, 'REFMVS_LIMIT'], ['7.22', A7_22, 26154, 'count0'], ['7.22', A7_22, 26251, 'toSwitch'], ['7.22', A7_22, 26360, 'stepLog2']] }
        ] },
        { id: 'g-merge', name: '후보 목록과 인터 모드', ko: 'MV stack · DRL · 모드', lead: 'VVC의 merge·AMVP 두 목록 자리를 AV2는 한 목록(RefStackMv)으로 채우고, YMode가 그 후보를 그대로 쓸지(NEAR), MVD를 더할지(NEW), 전역 움직임을 쓸지(GLOBAL), warp를 쓸지 정합니다.', tools: [
          { id: 't-modes', name: '인터 모드 (YMode 14..24)', ko: 'NEAR · NEW · GLOBAL · WARP · JOINT',
            text: '단일 참조 NEARMV(14)·GLOBALMV(15)·NEWMV(16)·WARPMV(17)·WARP_NEWMV(18), 복합 NEAR_NEARMV(19)·NEAR_NEWMV(20)·NEW_NEARMV(21)·GLOBAL_GLOBALMV(22)·NEW_NEWMV(23)·JOINT_NEWMV(24)의 11가지다. 복합 모드의 리스트별 동작은 get_mode가 NEWMV·NEARMV·GLOBALMV 중 하나로 풀고, JOINT_NEWMV는 먼 쪽(baseList)이 NEWMV, 다른 쪽이 NEARMV다.',
            links: [{ href: '#at-modes', label: '표 →' }],
            refs: [['6.19.7.5', A6_19_7_5, 14696, 'NEARMV'], ['6.19.7.5', A6_19_7_5, 14706, 'JOINT_NEWMV'], ['5.20.7.19', A5_20_7_19, 8914, 'baseList'], ['5.20.7.6', A5_20_7_6, 8209, 'Tip_Pred_Index_To_Mode']] },
          { id: 't-stack', name: 'MV stack 구성', ko: 'find_mv_stack · RefStackMv', mini: 'stack',
            text: '전역 MV, warp 모서리 후보를 먼저 준비하고, 이웃 위치 일곱 곳(왼쪽 맨 아래 → 위 맨 오른쪽 → 왼쪽 맨 위 → 위 맨 왼쪽 → 왼쪽 아래 → 오른쪽 위 → 왼쪽 위 모서리)과 시간 표본(앞 또는 중간), 왼쪽 세 번째 열을 4×4 단위로 훑어 같은 참조의 MV를 최대 6개 RefStackMv에 쌓는다. 같은 MV는 가중치만 더한다. 정렬은 가중치가 가장 큰 하나를 맨 앞으로 옮기는 것뿐이고, 이어 유도 후보·ref MV bank·전역 MV·(32 초과 블록) 행·열을 섞은 후보로 채운다.',
            links: [{ href: '#fig-stack', label: '탐색기 →' }, { href: '#at-stack', label: '표 →' }],
            refs: [['7.12.2', A7_12_2, 17614, ''], ['7.12.2', A7_12_2, 17690, 'bh4'], ['7.12.2', A7_12_2, 17697, 'isSbBorder'], ['7.12.2.12', A7_12_2_12, 18176, 'WeightStack'], ['7.12.2.19', A7_12_2_19, 18559, 'maxWeightIdx'], ['3', A3, 727, 'MAX_REF_MV_STACK_SIZE']] },
          { id: 't-derived', name: '유도 후보 (derived SMVP)', ko: 'DerivedStackMv',
            text: '이웃 블록이 다른 참조를 쓰면 버리지 않고 유도 후보 재료로 쓴다. 단일 예측은 이웃 MV를 프레임 거리 비로 늘인다(두 참조가 현재 프레임의 같은 쪽일 때, `enable_mv_traj`면 궤적 MV 차로). 복합 예측은 이웃에서 모은 참조별 단일 MV를 짝지어 쌍을 만든다. 최대 MAX_DR_STACK_SIZE = 4개이고, 단일은 ref MV bank 뒤, 복합은 그 앞에 넣는다.',
            refs: [['7.12.2.16', A7_12_2_16, 18413, ''], ['7.12.2.16', A7_12_2_16, 18451, 'projCandMv'], ['7.12.2.14', A7_12_2_14, 18309, 'SingleRefFrame'], ['3', A3, 716, 'MAX_DR_STACK_SIZE'], ['7.12.2.22', A7_12_2_22, 18816, '']] },
          { id: 't-bank', name: 'ref MV bank', ko: '최근 MV 은행', mini: 'bank',
            text: '`enable_refmvbank`이면 블록을 끝낼 때마다 그 참조 조합(단일 참조 0..5는 따로, 복합 ( 0, 0 )·( 0, 1 )·그 밖 셋)의 은행 9개(BANK_REFS_PER_FRAME) 중 하나에 MV를 넣는다. 은행마다 REF_MV_BANK_SIZE = 4개, 같은 값이 있으면 맨 뒤로 옮긴다. superblock 행마다 비우고, superblock을 시작할 때 위 superblock 행의 블록 최대 4개로 미리 채운다. 후보 목록에서는 정렬 뒤 최신 것부터 그림 안을 가리키는 것만 더한다.',
            links: [{ href: '../vvc/inter.html#t-hmvp', label: 'VVC HMVP →' }],
            refs: [['7.12.2.21', A7_12_2_21, 18742, 'get_rmb_list_index'], ['7.12.2.21', A7_12_2_21, 18806, 'refFrames'], ['5.20.4.1', A5_20_4_1, 6757, 'REF_MV_BANK_SIZE'], ['5.20.2.2', A5_20_2_2, 5731, 'rowHits'], ['7.12.2.21', A7_12_2_21, 18785, 'refX'], ['3', A3, 550, 'BANK_REFS_PER_FRAME']] },
          { id: 't-drl', name: 'DRL 인덱스', ko: 'drl_mode · RefMvIdx', mini: 'drl',
            text: 'NEW·NEAR 계열 모드에서 `drl_mode`를 최대 max_drl_bits_minus_1 + 1번 읽어 처음 0이 나온 번호를 RefMvIdx로 쓴다(DRL = Dynamic Reference List). NEAR_NEARMV·NEAR_NEWMV(skip mode·optical flow 아님)는 두 참조 각각의 단일 목록(RefStack0Mvs·RefStack1Mvs)에서 번호를 따로 읽고, 두 참조가 같은 NEAR_NEARMV면 두 번째 번호는 첫 번호 + 1부터 센다.',
            links: [{ href: '#fig-stack', label: '탐색기 →' }],
            refs: [['5.20.7.8', A5_20_7_8, 8281, 'drl_mode'], ['5.20.7.6', A5_20_7_6, 8029, 'm'], ['5.20.7.6', A5_20_7_6, 8175, 'NEAR_NEARMV'], ['5.20.7.6', A5_20_7_6, 8033, 'RefMvIdx0'], ['6.19.7.7', A6_19_7_7, 14760, 'drl_mode']] },
          { id: 't-skip', name: 'skip mode', ko: 'skip_mode',
            text: '프레임이 `skip_mode_present`를 켜면 블록마다 `skip_mode`를 읽는다. 1이면 참조 쌍을 이웃 블록에서 가져오거나(TIP 이웃이면 ClosestPast·ClosestFuture, 복합 이웃이면 그 쌍) 프레임의 SkipModeFrame(순위 0과, 거리 차가 1 이하면 순위 1 — 아니면 순위 0 두 번)으로 정하고 YMode = NEAR_NEARMV, CwpIdx는 고른 후보의 값, 보간은 EIGHTTAP_SHARP다. 잔차 유무를 정하는 `skip_flag`는 따로 읽는다.',
            refs: [['5.20.5.9', A5_20_5_9, 7421, 'skip_mode'], ['5.20.7.10', A5_20_7_10, 8359, 'NRefFrame'], ['5.18.8.2', A5_18_8_2, 5181, 'curToRef0'], ['5.20.7.6', A5_20_7_6, 8075, 'CwpIdx'], ['5.20.7.1', A5_20_7_1, 7717, 'read_skip']] },
          { id: 't-global', name: 'global motion', ko: 'gm_params',
            text: '프레임 헤더가 참조마다 IDENTITY·ROTZOOM·AFFINE 모델(`is_global`·`is_rot_zoom`)과 파라미터를 보낸다. 파라미터는 이전 참조가 저장한 모델을 거리 비로 늘인 값(PrevGmParams)에 대한 차로 부호화한다. GLOBALMV·GLOBAL_GLOBALMV는 블록 가운데를 모델로 옮긴 MV를 예측자로 쓰고, 8×8 이상 블록은 모델 전체로 block warp 예측을 한다.',
            refs: [['5.18.9.1', A5_18_9_1, 5260, 'is_global'], ['5.18.9.1', A5_18_9_1, 5257, 'params'], ['7.12.2.2', A7_12_2_2, 17738, 'xc'], ['7.13.3.14', A7_13_3_14, 20927, 'useWarp']] },
          { id: 't-warpcand', name: 'warp 후보 (WarpParamStack)', ko: 'warp_idx',
            text: 'DeriveWrl(skip mode·복합·TIP 아님, 8×8 이상)이면 MV stack을 만들면서 warp 모델 후보도 최대 MAX_WARP_REF_CANDIDATES = 4개 모은다. 순서는 세 모서리 MV로 만든 모델, 스캔 중 만난 warp 이웃의 모델, warp 은행, 그 참조의 gm_params, 항등 모델이다. WARPMV와 DELTAWARP는 `warp_idx`로 그중 하나(RefWarpIdx)를 고른다.',
            refs: [['5.20.7.6', A5_20_7_6, 7900, 'DeriveWrl'], ['7.12.2.3', A7_12_2_3, 17808, 'wmmat'], ['7.12.2.9', A7_12_2_9, 18091, 'LOCALWARP'], ['7.12.2.20', A7_12_2_20, 18696, 'insert_warp_candidate'], ['5.20.7.6', A5_20_7_6, 8011, 'warp_idx'], ['3', A3, 736, 'MAX_WARP_REF_CANDIDATES']] }
        ] },
        { id: 'g-amvp', name: 'MV 차 부호화', ko: 'shell · AMVD · JOINT', lead: 'VVC AMVP가 성분마다 크기를 보내는 자리에서, AV2는 두 성분 크기의 합(shell)과 나눔을 보내고, 정해진 크기 표만 쓰는 AMVD와 한 MVD로 두 참조를 움직이는 JOINT_NEWMV를 둡니다.', tools: [
          { id: 't-mvd', name: 'MVD — shell 부호화', ko: 'read_mv', mini: 'shell',
            text: '두 성분 크기의 합 shellIndex를 클래스(`shell_set`·`shell_class`, 1/8 정밀도의 마지막 두 클래스는 `joint_shell_last_two_classes`)와 그 안의 offset으로 보내고, 작은 성분 col을 절삭 단항(`col_mv_greater` 최대 2번) + `col_remainder`로, 어느 성분이 작은지를 `col_mv_index`로 보낸다. 두 성분이 같으면 `col_mv_index`를 읽지 않는다. 얻은 크기는 MvPrecision 단위라 ( 6 − MvPrecision )만큼 왼쪽으로 밀어 1/8 단위로 만든다.',
            links: [{ href: '#fig-mvd', label: '계산기 →' }, { href: '../vvc/inter.html#t-mvd', label: 'VVC MVD →' }],
            refs: [['5.20.7.20', A5_20_7_20, 8962, 'shell_set'], ['5.20.7.20', A5_20_7_20, 8966, 'shellClass'], ['5.20.7.20', A5_20_7_20, 9001, 'maxIdxBits'], ['5.20.7.20', A5_20_7_20, 9016, 'skipCodingColBit'], ['5.20.7.20', A5_20_7_20, 9029, 'shift'], ['6.19.7.18', A6_19_7_18, 15060, 'shellIndex']] },
          { id: 't-sign', name: 'MVD 부호 유도', ko: 'enable_mvd_sign_derive',
            text: '조건이 맞으면 마지막 0 아닌 성분의 부호를 읽지 않고, 0 아닌 성분 크기(정밀도 단위)의 합 lastSign의 짝·홀로 정한다. 조건은 `enable_mvd_sign_derive`, SIMPLE 움직임, AMVD·skip mode·화면 내용 툴 아님, FrameMvPrecision ≤ 1/4이고 블록 MvPrecision < 1/4, NEARMV 계열 아님이며, NEW_NEWMV는 0 아닌 성분 4개, 복합은 RefMvIdx = 0이 더 필요하다.',
            links: [{ href: '#fig-mvd', label: '계산기 →' }],
            refs: [['5.20.7.13', A5_20_7_13, 8494, 'lastSign'], ['5.20.7.13', A5_20_7_13, 8487, 'thresh'], ['5.20.7.13', A5_20_7_13, 8555, 'enable_mvd_sign_derive'], ['5.20.7.13', A5_20_7_13, 8559, 'FrameMvPrecision']] },
          { id: 't-precision', name: '블록 MV 정밀도', ko: 'pb_mv_precision', mini: 'precision',
            text: '`enable_flex_mvres`이고 NEWMV 계열이면 `use_most_probable_precision` = 0일 때 `pb_mv_precision`(3값)으로 프레임 기본보다 거친 정밀도를 고른다: 프레임 1/8이면 1/2·1·4 샘플, 1/4 또는 1/2이면 1·4·8 샘플. 정밀도가 1/2보다 거칠면 MVD를 더하기 전에 예측자도 그 단위로 낮춘다(lower_mv_precision).',
            links: [{ href: '#at-mvd', label: '표 →' }],
            refs: [['5.20.7.6', A5_20_7_6, 8049, 'pb_mv_precision'], ['5.20.7.6', A5_20_7_6, 8050, 'adjustedPrecision'], ['5.20.7.6', A5_20_7_6, 8054, 'MvPrecision'], ['5.20.7.13', A5_20_7_13, 8462, 'lower_mv_precision'], ['6.19.7.5', A6_19_7_5, 14726, 'pb_mv_precision']] },
          { id: 't-amvd', name: 'AMVD (adaptive MVD)', ko: 'use_amvd', mini: 'amvd',
            text: '`enable_adaptive_mvd`이고 NEW 계열(TIP의 NEWMV 포함)이면 `use_amvd`를 읽는다. 1이면 MVD를 `mv_joint`(0 아닌 성분)와 성분마다 `amvd_index`(8값)로 보내고 크기는 Amvd_Index_To_Mvd = { 2, 4, 6, 8, 16, 32, 64, 128 }(1/8 단위 — 1/4..16 샘플)에서 바로 가져온다. 정밀도는 프레임 기본이고 예측자를 낮추지 않으며 부호 유도도 하지 않는다. 의미 절은 `use_amvd`를 "asymmetric motion vector difference"라 부르고, 시퀀스 요소·변수 이름은 adaptive(`enable_adaptive_mvd`, IsAdaptiveMvd)다.',
            links: [{ href: '#fig-mvd', label: '계산기 →' }],
            refs: [['5.20.7.6', A5_20_7_6, 8039, 'enable_adaptive_mvd'], ['5.20.7.20', A5_20_7_20, 8954, 'mv_joint'], ['5.20.7.21', A5_20_7_21, 9043, 'Amvd_Index_To_Mvd'], ['6.19.7.5', A6_19_7_5, 14690, 'use_amvd'], ['6.4.6', A6_4_6, 11554, 'enable_adaptive_mvd']] },
          { id: 't-joint', name: 'JOINT_NEWMV', ko: '한 MVD로 두 참조', mini: 'joint',
            text: '두 참조 중 현재 프레임에서 먼 쪽(baseList)의 MVD만 읽고, 가까운 쪽 MVD는 그것을 거리 비로 늘인다: projMv = Round2Signed( MVD × secondDist × Div_Mult[ firstDist ], 14 ). firstDist·secondDist는 두 참조까지의 |OrderHint 차|(먼 쪽이 first)이고 두 참조가 현재의 반대쪽이면 secondDist에 −를 붙인다. `jmvd_scale_mode`는 AMVD가 아니면 한 성분을 ×2 또는 /2(5값), AMVD면 두 성분을 함께 ×2 또는 /2(3값) 한다.',
            links: [{ href: '#fig-mvd', label: '계산기 →' }, { href: '../vvc/inter.html#t-smvd', label: 'VVC SMVD →' }],
            refs: [['5.20.7.13', A5_20_7_13, 8427, 'firstDist'], ['5.20.7.13', A5_20_7_13, 8432, 'secondDist'], ['5.20.7.13', A5_20_7_13, 8505, 'projMv'], ['5.20.7.13', A5_20_7_13, 8515, 'jmvd_scale_mode'], ['7.9.4', A7_9_4, 16963, 'scaled'], ['3', A3, 686, 'JOINT_NEWMV_SCALE_FACTOR_CNT']] },
          { id: 't-warpdelta', name: 'warp delta 부호화', ko: 'read_warp_delta',
            text: 'DELTAWARP 블록은 고른 warp 후보를 시작값으로 쓴다. WARP_NEWMV이고 후보 0번(또는 `enable_six_param_warp_delta`면서 1번)이면 `warp_delta_precision`과 `warp_delta_param_low`·`_high`·`_sign`으로 params[ 2 ]·[ 3 ](6-파라미터면 [ 4 ]·[ 5 ]도)에 차를 더한다. 한 단계는 2^11(정밀 모드 2^10) / 2^16이고, 4-파라미터면 [ 4 ] = −[ 3 ], [ 5 ] = [ 2 ]로 회전·확대 꼴을 만든다.',
            refs: [['5.20.7.7', A5_20_7_7, 8235, 'useSixParam'], ['5.20.7.7', A5_20_7_7, 8237, 'warp_delta_precision'], ['5.20.7.7', A5_20_7_7, 8246, 'params'], ['5.20.7.7', A5_20_7_7, 8272, 'WARP_DELTA_STEP_BITS'], ['6.19.7.6', A6_19_7_6, 14748, 'warp_delta_precision']] }
        ] },
        { id: 'g-refine', name: '복호기 측 보정과 TIP', ko: 'refine MV · optical flow · TIP', tools: [
          { id: 't-refinemv', name: 'refine MV', ko: 'use_refinemv', mini: 'refinemv',
            text: '복합 블록(폭·높이 ≥ 8, 하나는 ≥ 16)에서 두 참조가 현재의 반대쪽에 같은 거리(d0 = −d1)이면 쓸 수 있다. NEAR_NEARMV는 읽지 않고 켜며, 그 밖은 `use_refinemv`로 고른다. 16×16 이하 단위마다 두 MV에 정수 오프셋 ( dx, dy )를 L0에 더하고 L1에서 빼는(대칭) 5×5 범위 24곳을 BILINEAR 예측 2샘플 확장 영역의 SAD(두 줄에 한 줄)로 비교한다. 부분 샘플 보정은 없다.',
            links: [{ href: '#fig-refine', label: '판정기 →' }, { href: '../vvc/inter.html#t-dmvr', label: 'VVC DMVR →' }],
            refs: [['5.20.7.17', A5_20_7_17, 8815, 'is_refinemv_allowed_reference'], ['5.20.7.17', A5_20_7_17, 8858, 'd0'], ['7.13.3.1', A7_13_3_1, 20176, 'tw'], ['7.13.3.3', A7_13_3_3, 20318, 'dstMvs'], ['7.13.3.6', A7_13_3_6, 20427, 'Refinemv_Neighbors'], ['7.13.3.6', A7_13_3_6, 20471, 'get_sad'], ['7.13.3.13', A7_13_3_13, 20881, 'BILINEAR']] },
          { id: 't-opfl', name: 'optical flow', ko: 'use_optflow', mini: 'opfl',
            text: '복합 블록의 두 참조가 현재의 반대쪽이면(거리는 같지 않아도 됨) REFINE_SWITCHABLE은 `use_optflow`로, REFINE_ALL은 조건이 맞으면 자동으로 켠다. BILINEAR로 만든 두 예측의 차와 기울기로 n×n(8×8 이하 블록 4, 그 밖 8)마다 2×2 연립식을 풀어 MV 보정량(±1 샘플, 1/16 단위)을 구하고, 그 1/16 MV로 EIGHTTAP_SHARP 보상을 다시 한다.',
            links: [{ href: '#fig-refine', label: '판정기 →' }, { href: '../vvc/inter.html#t-bdof', label: 'VVC BDOF →' }],
            refs: [['5.20.7.6', A5_20_7_6, 8202, 'd0'], ['7.13.3.8', A7_13_3_8, 20561, 'lumaN'], ['7.13.3.12', A7_13_3_12, 20787, 'det'], ['7.13.3.12', A7_13_3_12, 20806, 'OPFL_MV_DELTA_LIMIT'], ['7.13.3.12', A7_13_3_12, 20814, 'newComp'], ['7.13.3.14', A7_13_3_14, 20974, 'useOptflowRefinement']] },
          { id: 't-tip', name: 'TIP (Temporal Interpolated Prediction)', ko: 'tip_mode · TipFrameMode', mini: 'tip',
            text: '가장 가까운 두 참조(ClosestPast·ClosestFuture — 미래 참조가 없으면 두 번째로 가까운 과거) 사이의 움직임 필드를 현재 프레임으로 투영한다. TIP_FRAME_AS_REF면 블록이 `tip_mode`로 TIP_FRAME을 참조로 골라 8×8(또는 16×16) 단위로 필드의 두 MV(+ 블록 MV)를 쓴 복합 예측을 하고, TIP_FRAME_AS_OUTPUT(TIP OBU)이면 타일 데이터 없이 프레임 전체를 TIP 블록으로 만든다. 두 예측 가중치는 `tip_global_wtd_index`의 Tip_Weighting_Factor(16이면 과거 하나만)다.',
            links: [{ href: '#at-tip', label: '표 →' }, { href: '#fig-refine', label: '판정기 →' }],
            refs: [['7.9.1', A7_9_1, 16445, 'future'], ['5.20.7.10', A5_20_7_10, 8321, 'tip_mode'], ['6.17.2', A6_17_2, 13332, 'TIP_FRAME_AS_REF'], ['5.18.2', A5_18_2, 3640, 'TipFrameMode'], ['7.13.3.2', A7_13_3_2, 20229, 'candMvs'], ['7.22', A7_22, 26302, 'candMvs'], ['7.13.3.1', A7_13_3_1, 20094, 'Tip_Weighting_Factor']] }
        ] },
        { id: 'g-mc', name: '움직임 보상과 예측 합성', ko: '보간 · warp · 복합 · BAWP', tools: [
          { id: 't-interp', name: '보간 필터', ko: 'Subpel_Filters', mini: 'interp',
            text: '1/1024 단위 위치의 ( p >> 6 ) & 15로 16위상을 고르고 가로 → 세로 두 번 8탭 배열로 거른다. 종류는 EIGHTTAP·EIGHTTAP_SMOOTH·EIGHTTAP_SHARP·BILINEAR이고, 폭(높이)이 4 이하면 그 방향은 4탭판(EIGHTTAP·SHARP → 4, SMOOTH → 5)을 쓴다. 프레임이 `interpolation_filter`로 정하거나 SWITCHABLE이면 블록 `interp_filter`(3값)를 읽는다. skip mode·optical flow·refine MV·TIP 블록은 EIGHTTAP_SHARP로 고정한다.',
            links: [{ href: '#fig-filter', label: '표 보기 →' }, { href: '#at-mc', label: '표 →' }],
            refs: [['7.13.3.18', A7_13_3_18, 21214, 'Subpel_Filters'], ['7.13.3.18', A7_13_3_18, 21204, 'interpFilter'], ['5.18.5.1', A5_18_5_1, 4266, 'is_filter_switchable'], ['5.20.7.6', A5_20_7_6, 8102, 'interp_filter'], ['3', A3, 662, 'INTERP_FILTERS']] },
          { id: 't-scale', name: '참조 스케일링', ko: 'motion vector scaling', mini: 'scale',
            text: '참조 프레임 크기가 다르면 xScale = ( ( RefFrameWidth << 14 ) + FrameWidth / 2 ) / FrameWidth로 위치를 옮기고 한 샘플 간격(stepX)을 1/1024 단위로 늘인다. 참조는 현재의 2배 이하, 1/16 이상 크기여야 한다. 따로 고른 축소용 필터 표는 없고 같은 Subpel_Filters를 샘플마다 다른 위상으로 쓴다. 스케일된 참조에는 BAWP·optical flow·refine MV·block warp를 쓰지 않는다.',
            links: [{ href: '../vvc/inter.html#t-rpr', label: 'VVC RPR →' }],
            refs: [['7.13.3.17', A7_13_3_17, 21099, 'xScale'], ['7.13.3.17', A7_13_3_17, 21140, 'stepX'], ['6.17.2', A6_17_2, 13292, 'FrameWidth'], ['7.13.3.18', A7_13_3_18, 21212, 'xStep'], ['5.20.7.6', A5_20_7_6, 7966, 'is_scaled']] },
          { id: 't-blockmc', name: '블록 인터 예측과 예측 단위', ko: 'block_inter_prediction',
            text: '가로 거름 뒤 InterRound0 = 3, 세로 거름 뒤 InterRound1 = 7(복합) 또는 11만큼 반올림해 줄이고, 마지막에 InterPostRound로 합친다. 블록 하나를 여러 단위로 나눠 예측할 수 있다: refine MV 16×16, optical flow 4×4·8×8, TIP 8×8·16×16, block warp 8×8, 확장 warp 4×4. 블록보다 작은 단위로 예측하면 그 크기를 SubPuSize에 남겨 디블로킹이 쓴다.',
            links: [{ href: '#at-refine', label: '표 →' }],
            refs: [['7.13.3.16', A7_13_3_16, 21078, 'InterRound1'], ['7.13.3.16', A7_13_3_16, 21079, 'InterPostRound'], ['7.13.3.18', A7_13_3_18, 21217, 'intermediate'], ['7.13.3.15', A7_13_3_15, 21066, 'SubPuSize']] },
          { id: 't-warp', name: 'warp 예측', ko: 'motion_mode LOCALWARP · DELTAWARP · EXTENDWARP', mini: 'warp',
            text: 'motion_mode는 SIMPLE·INTERINTRA·LOCALWARP·DELTAWARP·EXTENDWARP다. LOCALWARP는 이웃 블록 가운데 점과 MV 표본 최대 8개로 최소제곱 모델을 풀고(단일 WARP_NEWMV 또는 복합 NEW_NEWMV), DELTAWARP는 warp 후보에 delta를 더하며(WARPMV는 늘 DELTAWARP), EXTENDWARP는 이웃 모델을 현재 블록 MV로 늘인다. 예측은 8×8마다 6-파라미터 모델로 옮긴 위치에서 shear 네 값(alpha·beta·gamma·delta)으로 샘플마다 위상이 다른 8탭 필터를 쓰고, shear가 유효하지 않거나 블록이 8보다 작으면 4×4마다 고정 위상 6탭(확장 warp)으로 예측한다.',
            links: [{ href: '#fig-warp', label: '탐색기 →' }, { href: '#at-warp', label: '표 →' }, { href: '../vvc/inter.html#t-affine-merge', label: 'VVC affine →' }],
            refs: [['5.20.7.14', A5_20_7_14, 8628, 'use_local_warp'], ['5.20.7.14', A5_20_7_14, 8691, 'AllowedMotionModes'], ['7.13.3.23', A7_13_3_23, 21751, 'A'], ['3', A3, 687, 'LEAST_SQUARES_SAMPLES_MAX'], ['7.13.3.24', A7_13_3_24, 21923, 'extendWarpParams'], ['7.13.3.19', A7_13_3_19, 21450, 'sx'], ['7.13.3.21', A7_13_3_21, 21675, 'warpValid'], ['7.13.3.14', A7_13_3_14, 20949, 'skipPred']] },
          { id: 't-compound', name: '복합 평균 · CWP · 암묵 마스크', ko: 'COMPOUND_AVERAGE · cwp_idx', mini: ['cwp', 'impmask'],
            text: '평균 복합은 ( CwpIdx × P0 + ( 16 − CwpIdx ) × P1 )이다. `enable_cwp`이고 NEAR_NEARMV 또는 `jmvd_scale_mode` 0인 JOINT_NEWMV(refine MV·optical flow·마스크·warp 아님)면 `cwp_idx`(최대 4번)로 Cwp_Weighting_Factor[ is_same_side ]에서 고른다: 반대쪽 { 8, 12, 4, 10, 6 }, 같은 쪽 { 8, 12, 4, 20, −4 }. `enable_imp_msk_bld`이면 같은 가중 평균 블록에서 참조 위치가 그림 밖인 쪽을 빼고 다른 쪽만 쓰는 샘플별 마스크(get_mask)를 쓴다.',
            links: [{ href: '#at-compound', label: '표 →' }, { href: '../vvc/inter.html#t-bcw', label: 'VVC BCW →' }],
            refs: [['5.20.7.6', A5_20_7_6, 8082, 'cwp_idx'], ['5.20.7.6', A5_20_7_6, 8087, 'CwpIdx'], ['5.20.7.6', A5_20_7_6, 8185, 'Cwp_Weighting_Factor'], ['7.13.3.14', A7_13_3_14, 21016, 'cwpWeight'], ['7.13.3.14', A7_13_3_14, 21015, 'get_mask'], ['7.13.3.14', A7_13_3_14, 21033, 'ref0Onscreen']] },
          { id: 't-wedge', name: 'wedge · 차이 가중 마스크', ko: 'COMPOUND_WEDGE · COMPOUND_DIFFWTD', mini: 'wedge',
            text: '`enable_masked_compound`이고 `comp_group_idx` = 1이면 `compound_type`으로 wedge 또는 차이 가중을 고른다(Wedge_Bits가 0인 크기는 차이 가중만). wedge는 20각도 × 거리로 68가지(WedgeIndex)이고 128×128 MasterMask에서 블록 크기만큼 잘라 쓴다(16×16 이하는 경계가 날카롭게). 차이 가중은 샘플마다 m = Clip3( 0, 64, 38 + diff / 16 )이다. 두 예측을 m : 64 − m으로 섞고 크로마는 루마 마스크를 평균해 쓴다.',
            links: [{ href: '#fig-mask', label: '마스크 보기 →' }, { href: '../vvc/inter.html#t-gpm', label: 'VVC GPM →' }],
            refs: [['5.20.7.16', A5_20_7_16, 8773, 'comp_group_idx'], ['5.20.7.16', A5_20_7_16, 8783, 'compound_type'], ['5.20.7.18', A5_20_7_18, 8878, 'WedgeIndex'], ['3', A3, 871, 'WEDGE_TYPES'], ['7.13.3.27', A7_13_3_27, 22221, 'boundary'], ['7.13.3.28', A7_13_3_28, 22315, 'm'], ['7.13.3.30', A7_13_3_30, 22392, 'm'], ['9.2', 'wedge_bits.h', 35620, 'Wedge_Bits', 'av2tables']] },
          { id: 't-interintra', name: 'inter-intra', ko: 'INTERINTRA', mini: 'interintra',
            text: '단일 참조, 8×8 이상 64×64 이하 블록(BAWP·TIP·skip mode 아님)에서 `inter_intra`로 켜고 `interintra_mode`로 II_DC·II_V·II_H·II_SMOOTH 인트라 예측(각각 DC·V·H·SMOOTH_PRED)을 만든다. 섞는 마스크는 `wedge_interintra`면 wedge(부호 0), 아니면 모드별 Ii_Weights_1d(위·왼쪽 가장자리에서 멀수록 인트라 비중이 줄어듦, II_DC는 32)다. WARPMV 블록도 `warp_inter_intra`로 쓸 수 있다.',
            links: [{ href: '#fig-mask', label: '마스크 보기 →' }, { href: '../vvc/inter.html#t-ciip', label: 'VVC CIIP →' }],
            refs: [['5.20.7.14', A5_20_7_14, 8676, 'AllowedMotionModes'], ['5.20.7.15', A5_20_7_15, 8741, 'interintra_mode'], ['5.20.7.22', A5_20_7_22, 9087, 'mode'], ['7.13.3.29', A7_13_3_29, 22344, 'Ii_Weights_1d'], ['7.13.3.30', A7_13_3_30, 22396, 'pred0'], ['5.20.7.15', A5_20_7_15, 8732, 'warp_inter_intra']] },
          { id: 't-bawp', name: 'BAWP', ko: 'block adaptive weighted prediction', mini: 'bawp',
            text: '단일 참조 NEARMV·NEWMV(8×8 이상, 스케일 참조·스위치 프레임·GLOBALMV 아님)에서 `use_bawp`로 켠다. 블록 위 줄·왼쪽 열의 복원 샘플과 정수 MV로 옮긴 참조 쪽 같은 자리 샘플(루마 최대 16 + 16)로 alpha(1/256)·beta를 최소제곱에 가깝게 구해 예측을 ( P × alpha + beta ) >> 8로 고친다. `explicit_bawp`면 alpha를 256 ± 16 × scale(모드·거리로 정함)로 둔다. 크로마는 `use_bawp_chroma`면 루마 alpha로 고친다. IntraBC의 morphological prediction도 같은 과정을 현재 프레임에 쓴다.',
            links: [{ href: '#at-bawp', label: '표 →' }, { href: '../vvc/inter.html#t-wp', label: 'VVC WP →' }],
            refs: [['5.20.7.6', A5_20_7_6, 7969, 'use_bawp'], ['7.13.3.25', A7_13_3_25, 22098, 'alpha'], ['7.13.3.25', A7_13_3_25, 22093, 'alpha'], ['7.13.3.25', A7_13_3_25, 22107, 'beta'], ['7.13.3.25', A7_13_3_25, 22155, 'Clip1'], ['7.13.3.26', A7_13_3_26, 22172, 'morphPred']] }
        ] },
        { id: 'g-temporal', name: '시간 움직임', ko: '움직임 필드 · 궤적 · TIP 필드', tools: [
          { id: 't-mfe', name: 'motion field estimation', ko: '선형 투영', mini: 'mfe',
            text: '`use_ref_frame_mvs`이면 프레임 헤더 단계에서 참조 프레임들이 저장한 8×8 MV를 현재 프레임 쪽으로 선형 투영해 MotionFieldMvs(와 그 MV가 덮는 거리 MotionFieldOffset)를 만든다. 투영 순서는 TIP 쌍 → 가까운 과거·미래 → 위상 정렬된 나머지이고, 거리 31(MAX_FRAME_DISTANCE)을 넘거나 크기·종류가 맞지 않는 참조는 뺀다. `reduced_ref_frame_mvs_mode`면 한 참조만 투영한다. ProjStep 2면 한 칸 건너 투영하고 빈칸을 평균으로 채운다.',
            links: [{ href: '#at-mfe', label: '표 →' }, { href: '../vvc/inter.html#t-tmvp', label: 'VVC TMVP →' }],
            refs: [['7.9.1', A7_9_1, 16314, ''], ['7.9.3', A7_9_3, 16809, 'projMv'], ['7.9.1', A7_9_1, 16597, 'refToCur'], ['7.9.1', A7_9_1, 16626, 'processCount'], ['5.18.2', A5_18_2, 3597, 'ProjStep'], ['7.10.5', A7_10_5, 17273, '']] },
          { id: 't-traj', name: 'MV 궤적', ko: 'enable_mv_traj · TrajMv',
            text: '`enable_mv_traj`이면 투영하면서 한 위치를 지나는 MV를 참조 프레임별 궤적(TrajMv)으로 잇는다. 시간 후보는 궤적이 있으면 투영 대신 그 값을 쓰고, 유도 후보는 두 참조의 궤적 MV 차로 이웃 MV를 옮긴다.',
            refs: [['6.4.6', A6_4_6, 11521, 'enable_mv_traj'], ['7.9.3', A7_9_3, 16794, 'check_traj_intersect'], ['7.12.2.8', A7_12_2_8, 18073, 'TrajValid'], ['7.12.2.16', A7_12_2_16, 18445, 'trajCurMv']] },
          { id: 't-tmvp', name: '시간 후보 표본', ko: 'temporal scan', mini: 'tsample',
            text: 'MV stack은 블록 위 왼쪽 64×64 안에서 표본을 많아야 두 곳 본다: ( min( bh4, 16 ) − 간격, min( bw4, 16 ) − 간격 )(간격은 16 이상이면 4, 아니면 2 — 4×4 단위), 그곳에서 아무것도 못 얻었고 블록이 충분히 크면 가운데. 그 8×8 칸의 필드 MV를 참조까지 거리로 투영하고, 단일 예측은 거리 2 이하면 가중치 2를 준다. 참조 거리가 2 이하이고 한쪽 참조만 있으면 공간 스캔보다 먼저 본다.',
            links: [{ href: '#fig-stack', label: '탐색기 →' }],
            refs: [['7.12.2.7', A7_12_2_7, 17972, 'stepW4'], ['7.12.2.7', A7_12_2_7, 17989, 'add_tpl_ref_mv'], ['7.12.2.8', A7_12_2_8, 18079, 'get_mv_projection'], ['7.12.2.8', A7_12_2_8, 18034, 'weight'], ['7.12.2', A7_12_2, 17670, 'useTemporalFirst']] },
          { id: 't-tipfield', name: 'TIP 움직임 필드', ko: 'setup TIP motion field',
            text: 'TipFrameMode가 꺼지지 않았으면 투영된 필드를 TIP 두 참조 사이 거리로 다시 늘이고(7.10.2), `allow_tip_hole_fill`이면 superblock(256이면 128) 안에서 상하좌우로 빈칸을 채운 뒤 5점 평균으로 다듬는다. TIP 블록의 두 MV는 이 필드를 과거·미래 거리로 투영하고 블록 MV(TIP 프레임이면 TipGlobalMv)를 더한 값이다.',
            links: [{ href: '#at-tip', label: '표 →' }],
            refs: [['7.10.1', A7_10_1, 17096, ''], ['7.10.2', A7_10_2, 17145, 'MotionFieldMvs'], ['7.10.3', A7_10_3, 17182, 'MotionFieldValid'], ['7.10.4', A7_10_4, 17245, 'Weight_Div_Mult'], ['7.10.6', A7_10_6, 17401, 'BlockMvs']] }
        ] }
      ],
      after: 'IntraBC는 `use_intrabc` = 1이면 is_inter를 1로 바꾸고 `read_intrabc_info( )`로 같은 프레임의 블록 벡터를 쓰는 화면 내용 툴이라, MV stack·MVD 구문 일부를 함께 쓰지만 아래 표 "IntraBC의 자리" 한 칸에서 위치만 짚습니다.'
    },

    figure: {
      lead: '계산을 규격과 대조할 수 있는 것은 값을 바꿔 보는 그림으로, 과정 흐름(참조 순위·필드 투영·TIP·BAWP 등)은 아래 표로 정리했습니다. MV 값은 모두 루마 1/8 샘플 단위 정수입니다(8이 한 샘플). VVC 인터 카드는 1/16 단위라 수치를 맞대어 볼 때는 2배 차이를 생각해야 합니다.',
      notes: [
        { text: '그림의 표 값(Subpel_Filters, Wedge_Codebook·Wedge_Cos_Lut·Wedge_Sin_Lut·Pos/Neg_Dist_2_Bld_Weight, Wedge_Angle_Dist_2_Index, Div_Lut, Div_Mult, Ii_Weights_1d, Cwp_Weighting_Factor, Tip_Weighting_Factor, Refinemv_Neighbors, Amvd_Index_To_Mvd)은 규격 본문에서, Warped_Filters·Ext_Warped_Filters·Wedge_Bits·Num_4x4_Blocks_Wide/High는 첨부 표에서 그대로 옮겼습니다. "/"는 0 쪽으로 버리는 정수 나눗셈, Round2는 반올림 시프트, Round2Signed는 크기를 반올림하고 부호를 붙입니다.',
          refs: [['4.2', A4_2, 908, 'Integer'], ['4.8', A4_8, 976, 'Round2Signed'], ['9.5', 'warped_filters.h', 35379, 'Warped_Filters', 'av2tables'], ['9.2', 'num_4x4_blocks_wide.h', 25834, 'Num_4x4_Blocks_Wide', 'av2tables']] },
        { text: 'MV stack 탐색기는 이웃이 이미 복호됐는지·인터인지·참조가 같은지를 직접 고르게 두고, 위치에서 정해지는 조건(타일 밖, superblock 위 경계의 짝수 열 맞춤, 블록 크기 조건)은 식으로 계산합니다. 후보 MV가 서로 같으면 새 칸 대신 가중치만 더해지지만, 탐색기는 모두 다르다고 둡니다.',
          refs: [['5.20.9.1', A5_20_9_1, 10499, 'candidateC'], ['7.12.2.6', A7_12_2_6, 17944, 'isSbBorder'], ['7.12.2.12', A7_12_2_12, 18182, 'candMvFound']] }
      ],
      tables: [
        { id: 'at-refs', title: '참조 체계 — 순위, 단일·복합 고르기, 쌍',
          columns: ['항목', '규격 내용'],
          rows: [
            { cells: ['순위 점수', '서로 다른 참조 슬롯마다 tDist = |거리| + 층 차를 구해, 미래 참조가 있으면 score = ( tDist << 6 ) + base_q_idx, 없으면 Dist_Score_Lookup[ Min( tDist, 6 ) ] + …로 매기고 해상도 로그 × 32를 뺀다. 점수가 낮을수록 앞이다.'], refs: [['7.7', A7_7, 16103, 'tDist'], ['7.7', A7_7, 16105, 'score'], ['7.7', A7_7, 16111, 'score']] },
            { cells: ['참조 수', 'NumTotalRefs = Min( NRanked, ActiveNumRefFrames ), ActiveNumRefFrames = Min( REFS_PER_FRAME 7, NumRefFrames ). 너무 많으면 q가 높은 쪽에서 가장 먼 참조 하나를 뒤로 보내고, restricted 참조(OrderHint RESTRICTED_OH)는 맨 뒤에 붙인다.'], refs: [['7.7', A7_7, 16212, 'NumTotalRefs'], ['7.7', A7_7, 16160, 'unmappedIdx'], ['7.7', A7_7, 16258, 'ref_frame_idx']] },
            { cells: ['과거·미래', '7.8: 거리 > 0이면 과거, < 0이면 미래로 세어 NumPastRefs·NumFutureRefs, 가장 가까운 ClosestPast·ClosestFuture를 고른다. TIP을 쓰는 프레임에서는 7.9.1이 ClosestPast·ClosestFuture를 TIP 쌍으로 다시 정한다(미래가 없으면 두 번째 과거).'], refs: [['7.8', A7_8, 16281, 'NumPastRefs'], ['7.9.1', A7_9_1, 16452, 'ClosestPast'], ['7.9.1', A7_9_1, 16445, 'future']] },
            { cells: ['단일 참조', '`single_ref`를 ref 0부터 읽어 처음 1인 번호. 끝까지 0이면 NumTotalRefs − 1.'], refs: [['5.20.7.12', A5_20_7_12, 8402, 'single_ref'], ['5.20.7.12', A5_20_7_12, 8407, 'NumTotalRefs']] },
            { cells: ['복합 참조', '`comp_ref`로 두 번호를 순서대로 찾는다. 첫 번호는 ref 2에서 1로 정해져(0..2 안), 순위 < NumSameRefCompound인 참조는 다시 고를 수 있다. 두 참조가 같으면 `compound_mode_same_refs`(NEW_NEARMV 없음)를 읽는다.'], refs: [['5.20.7.11', A5_20_7_11, 8377, 'nFound'], ['5.20.7.11', A5_20_7_11, 8390, 'ref'], ['5.20.7.6', A5_20_7_6, 7912, 'compound_mode_same_refs']] },
            { cells: ['skip mode 쌍', 'SkipModeFrame[ 0 ] = 0, SkipModeFrame[ 1 ] = 1(참조가 둘 이상이고 두 참조 거리 차 ≤ 1) 아니면 0. 블록은 왼쪽·위 이웃 둘까지 보아 TIP 이웃이면 ( Min, Max )( ClosestPast, ClosestFuture ), 복합 이웃이면 그 쌍, 단일 인터 이웃을 만나면 멈추고 SkipModeFrame을 쓴다.'], refs: [['5.18.8.2', A5_18_8_2, 5169, 'SkipModeFrame'], ['5.20.7.10', A5_20_7_10, 8354, 'ClosestFuture'], ['5.20.4.1', A5_20_4_1, 6449, 'add_neighbor']] },
            { cells: ['참조 번호 이름', 'RefFrame 값 0..6은 이름 없는 참조 번호, 7은 TIP_FRAME, 8은 INTRA_FRAME(RefFrame[ 1 ]에서는 inter-intra), −1은 NONE(단일 예측)이다.'], refs: [['6.19.7.9', A6_19_7_9, 14787, 'TIP_FRAME'], ['6.19.7.9', A6_19_7_9, 14797, 'INTRA_FRAME']] }
          ] },
        { id: 'at-modes', title: '인터 YMode와 리스트별 동작 (get_mode)',
          columns: ['YMode', '참조', 'L0', 'L1'],
          rows: [
            { cells: ['NEARMV (14)', '단일 · TIP', 'stack 후보 그대로', '—'], refs: [['6.19.7.5', A6_19_7_5, 14696, 'NEARMV']] },
            { cells: ['GLOBALMV (15)', '단일', 'GlobalMvs', '—'], refs: [['5.20.7.13', A5_20_7_13, 8444, 'GlobalMvs']] },
            { cells: ['NEWMV (16)', '단일 · TIP', '후보 + MVD', '—'], refs: [['5.20.7.13', A5_20_7_13, 8464, 'read_mv']] },
            { cells: ['WARPMV (17)', '단일', 'warp 후보 가운데 MV(+ `warpmv_with_mvd`면 MVD)', '—'], refs: [['5.20.7.13', A5_20_7_13, 8446, 'get_warp_motion_vector']] },
            { cells: ['WARP_NEWMV (18)', '단일', '후보 + MVD, motion_mode EXTEND·LOCAL·DELTAWARP', '—'], refs: [['5.20.7.14', A5_20_7_14, 8616, 'DELTAWARP']] },
            { cells: ['NEAR_NEARMV (19)', '복합', 'NEARMV', 'NEARMV'], refs: [['5.20.7.19', A5_20_7_19, 8924, 'NEAR_NEARMV']] },
            { cells: ['NEAR_NEWMV (20)', '복합', 'NEARMV', 'NEWMV'], refs: [['5.20.7.19', A5_20_7_19, 8930, 'NEAR_NEWMV']] },
            { cells: ['NEW_NEARMV (21)', '복합(서로 다른 참조)', 'NEWMV', 'NEARMV'], refs: [['5.20.7.19', A5_20_7_19, 8920, 'NEW_NEARMV']] },
            { cells: ['GLOBAL_GLOBALMV (22)', '복합', 'GLOBALMV', 'GLOBALMV'], refs: [['5.20.7.19', A5_20_7_19, 8927, 'compMode']] },
            { cells: ['NEW_NEWMV (23)', '복합', 'NEWMV', 'NEWMV'], refs: [['6.19.7.5', A6_19_7_5, 14705, 'NEW_NEWMV']] },
            { cells: ['JOINT_NEWMV (24)', '복합(서로 다른 참조)', 'baseList면 NEWMV, 아니면 NEARMV + 투영 MVD', '같음'], refs: [['5.20.7.19', A5_20_7_19, 8914, 'baseList']] }
          ] },
        { id: 'at-stack', title: 'MV stack이 차는 순서 (7.12.2의 23단계 요약)',
          columns: ['단계', '내용'],
          rows: [
            { cells: ['2~5', 'GlobalMvs 준비, DeriveWrl이면 warp 모서리 모델(두 번째 시도는 폭 ≤ 64에서만).'], refs: [['7.12.2', A7_12_2, 17685, 'GlobalMvs'], ['7.12.2', A7_12_2, 17688, 'DeriveWrl']] },
            { cells: ['6·13', '시간 스캔 — useTemporalFirst면 공간보다 먼저(6), 아니면 12번 뒤(13).'], refs: [['7.12.2', A7_12_2, 17689, 'useTemporal'], ['7.12.2', A7_12_2, 17696, 'useTemporal']] },
            { cells: ['7~12·14', '공간 위치 일곱 곳(4×4 단위 ( deltaRow, deltaCol )): ( bh4 − 1, −1 ), ( −1, Max( 0, bw4 − 1 − isSbBorder ) ), ( 0, −1 )(bh4 ≥ 2), ( −1, 0 )(bw4 ≥ 2, 위 경계면 4), ( bh4, −1 )(bh4 ≤ 16), ( −1, bw4 )(bw4 ≤ 16, 위 경계면 Max( 2, bw4 )), ( −1, −1 − isSbBorder ).'], refs: [['7.12.2', A7_12_2, 17690, 'bh4'], ['7.12.2', A7_12_2, 17693, 'bw4'], ['7.12.2', A7_12_2, 17695, 'bw4']] },
            { cells: ['16', '왼쪽 세 번째 열(deltaCol −3) 맨 아래·맨 위 — −1열과 다른 블록일 때만, 가중치 0.'], refs: [['7.12.2.5', A7_12_2_5, 17919, 'MiColBase'], ['7.12.2.6', A7_12_2_6, 17953, 'weight']] },
            { cells: ['17·18', 'useSort면 처음 numNearest개 중 가중치 최대 하나를 맨 앞으로(DRL_REORDER_ALWAYS, 또는 CONSTRAINT이고 시간 먼저가 아니며 numNearest ≥ 4).'], refs: [['7.12.2', A7_12_2, 17700, 'useSort'], ['7.12.2.19', A7_12_2_19, 18554, 'maxWeight']] },
            { cells: ['19~21', '복합은 유도 후보 → ref MV bank, 단일은 ref MV bank → 유도 후보. 둘 다 max_drl_bits_minus_1 + 2개까지만.'], refs: [['7.12.2', A7_12_2, 17704, 'isCompound'], ['7.12.2.22', A7_12_2_22, 18828, 'maxRefMvCount']] },
            { cells: ['22', 'extra search: clamp, GlobalMvs(없으면), 폭·높이 > 32이면 행 성분·열 성분을 섞은 후보 ( 0, 1 ), ( 1, 0 ), ( 0, 2 ), ( 2, 0 ), ( 1, 2 ), ( 2, 1 ). DeriveWrl이면 warp 은행·gm_params·항등 모델로 warp 후보를 채운다.'], refs: [['7.12.2.20', A7_12_2_20, 18630, 'GlobalMvs'], ['7.12.2.20', A7_12_2_20, 18639, 'Block_Width'], ['7.12.2.20', A7_12_2_20, 18698, 'insert_warp_candidate']] },
            { cells: ['23', 'clamp — 블록이 그림 밖으로 MV_BORDER(1/8 단위 128 = 16 샘플)보다 더 나가지 않게 자른다.'], refs: [['7.12.2.23', A7_12_2_23, 18887, 'clamp_mv_row'], ['5.20.9.4', A5_20_9_4, 10538, 'low']] }
          ] },
        { id: 'at-mvd', title: 'MV 정밀도와 shell 클래스 범위',
          lead: '정밀도 단위의 MVD 크기 합(shellIndex)이 클래스 c면 2^c..2^( c+1 ) − 1(c = 0은 0..1)이다. shell_set 0은 클래스 0..T − 1, shell_set 1은 T부터이고 T = ( 11 + MvPrecision ) >> 1이다. 심볼 수는 첨부 표 CDF 배열 크기에서 셌다.',
          columns: ['MvPrecision', '1 단위', 'T', 'shell_set 0', 'shell_set 1', '닿는 곳'],
          rows: [
            { cells: ['6 EIGHTH_PEL', '1/8 샘플', '8', '0..7', '8..15, + `joint_shell_last_two_classes`로 16', '프레임 1/8'], refs: [['5.20.7.20', A5_20_7_20, 8968, 'joint_shell_last_two_classes'], ['9.3', 'default_joint_shell6_class1_cdf.h', 7582, 'Default_Joint_Shell6_Class1_Cdf', 'av2tables']] },
            { cells: ['5 QUARTER_PEL', '1/4', '8', '0..7', '8..15', '프레임 1/4'], refs: [['9.3', 'default_joint_shell5_class1_cdf.h', 7566, 'Default_Joint_Shell5_Class1_Cdf', 'av2tables']] },
            { cells: ['4 HALF_PEL', '1/2', '7', '0..6', '7..14', '프레임 1/2, 프레임 1/8 + `pb_mv_precision` 0'], refs: [['9.3', 'default_joint_shell4_class1_cdf.h', 7550, 'Default_Joint_Shell4_Class1_Cdf', 'av2tables']] },
            { cells: ['3 ONE_PEL', '1', '7', '0..6', '7..13', 'force_integer_mv, 또는 `pb_mv_precision`'], refs: [['9.3', 'default_joint_shell3_class1_cdf.h', 7534, 'Default_Joint_Shell3_Class1_Cdf', 'av2tables']] },
            { cells: ['1 FOUR_PEL', '4', '6', '0..5', '6..11', '`pb_mv_precision`'], refs: [['9.3', 'default_joint_shell1_class1_cdf.h', 7518, 'Default_Joint_Shell1_Class1_Cdf', 'av2tables']] },
            { cells: ['0 EIGHT_PEL', '8', '5', '0..4', '5..10', '프레임 1/4·1/2 + `pb_mv_precision` 2'], refs: [['9.3', 'default_joint_shell0_class1_cdf.h', 7502, 'Default_Joint_Shell0_Class1_Cdf', 'av2tables'], ['8.3.2', A8_3_2, 27464, 'MvPrecision']] }
          ] },
        { id: 'at-warp', title: 'warp 종류',
          columns: ['종류', '모델을 얻는 곳', '구문'],
          rows: [
            { cells: ['GLOBALMV · GLOBAL_GLOBALMV', '프레임 헤더 gm_params (IDENTITY·ROTZOOM·AFFINE). 8×8 이상이면 block warp.', '`is_global`, `is_rot_zoom`'], refs: [['5.18.9.1', A5_18_9_1, 5262, 'is_rot_zoom'], ['7.13.3.14', A7_13_3_14, 20927, 'useWarp']] },
            { cells: ['WARPMV', 'warp 후보(`warp_idx`) 그대로 — motion_mode는 DELTAWARP, delta 없음. 예측자 MV는 후보 모델의 가운데 MV.', '`warp_idx`, `warpmv_with_mvd`(RefWarpIdx < 2)'], refs: [['5.20.7.14', A5_20_7_14, 8616, 'DELTAWARP'], ['5.20.7.6', A5_20_7_6, 8020, 'warpmv_with_mvd']] },
            { cells: ['WARP_NEWMV + DELTAWARP', 'warp 후보 + `warp_delta_param`(후보 0번, 6-파라미터면 1번도).', '`warp_idx`, `warp_delta_precision`, `warp_delta_param_*`'], refs: [['5.20.7.7', A5_20_7_7, 8235, 'useSixParam']] },
            { cells: ['LOCALWARP', '이웃 블록 가운데 점과 그 MV 표본(위 줄·왼쪽 열·모서리, 최대 8개)의 최소제곱. 복합 NEW_NEWMV면 참조마다.', '`use_local_warp`'], refs: [['7.12.3.1', A7_12_3_1, 18896, ''], ['7.13.3.1', A7_13_3_1, 20160, 'LOCALWARP']] },
            { cells: ['EXTENDWARP', '고른 후보(위·왼쪽 바로 옆이 아니면 처음 찾은 warp 이웃)의 모델(또는 gm_params, 평행 이동 MV)을 현재 블록 가운데와 이웃 경계 사이 MV 변화로 늘림.', '`use_extend_warp`'], refs: [['7.13.3.24', A7_13_3_24, 21871, 'deltaRow'], ['7.13.3.24', A7_13_3_24, 21912, 'extendWarpParams']] }
          ] },
        { id: 'at-compound', title: '두 예측을 섞는 방식',
          columns: ['방식', '식 · 가중치', '쓰는 곳'],
          rows: [
            { cells: ['COMPOUND_AVERAGE', '( cwpWeight × P0 + ( 16 − cwpWeight ) × P1 ) >> ( 4 + InterPostRound ), cwpWeight = CwpIdx (TIP은 Tip_Weighting_Factor)', '기본'], refs: [['7.13.3.14', A7_13_3_14, 21016, 'cwpWeight'], ['7.13.3.14', A7_13_3_14, 21004, 'cwpWeight']] },
            { cells: ['CWP (반대쪽 참조)', 'CwpIdx ∈ { 8, 12, 4, 10, 6 } / 16', 'NEAR_NEARMV, JOINT_NEWMV(`jmvd_scale_mode` 0)'], refs: [['5.20.7.6', A5_20_7_6, 8185, 'Cwp_Weighting_Factor'], ['5.20.7.6', A5_20_7_6, 8080, 'jmvd_scale_mode']] },
            { cells: ['CWP (같은 쪽 참조)', 'CwpIdx ∈ { 8, 12, 4, 20, −4 } / 16 — 바깥으로 늘이는 가중도 있다', '같음'], refs: [['5.20.7.6', A5_20_7_6, 8087, 'is_same_side']] },
            { cells: ['TIP', 'Tip_Weighting_Factor = { 8, 12, 16, 18, 20, 4, 6, −4 }[ `tip_global_wtd_index` ] — 16이면 ClosestPast 하나만', 'TIP 블록·TIP 프레임'], refs: [['7.13.3.1', A7_13_3_1, 20094, 'Tip_Weighting_Factor'], ['7.13.3.1', A7_13_3_1, 20086, 'refFrames']] },
            { cells: ['암묵 마스크', 'm ∈ { 0, 1, 2 } — 참조 위치가 그림 안인 쪽만: Round2( m × P0 + ( 2 − m ) × P1, 1 + InterPostRound )', '`enable_imp_msk_bld`, 평균·CWP 8·GLOBAL_GLOBALMV 아님·스케일 아님·복합 LOCALWARP 아님'], refs: [['7.13.3.14', A7_13_3_14, 21015, 'get_mask']] },
            { cells: ['COMPOUND_WEDGE', 'Mask ∈ 0..64 (WedgeMasks)', '`comp_group_idx` 1, Wedge_Bits > 0'], refs: [['7.13.3.14', A7_13_3_14, 20998, 'COMPOUND_WEDGE']] },
            { cells: ['COMPOUND_DIFFWTD', 'Mask = Clip3( 0, 64, 38 + diff / 16 ) (`mask_type` 1이면 64 − m)', '`comp_group_idx` 1'], refs: [['7.13.3.28', A7_13_3_28, 22315, 'm']] },
            { cells: ['inter-intra', 'Round2( m × 인트라 + ( 64 − m ) × 인터, 6 )', 'motion_mode INTERINTRA, WARPMV + `warp_inter_intra`'], refs: [['7.13.3.30', A7_13_3_30, 22399, 'Round2']] }
          ] },
        { id: 'at-refine', title: '복호기 측 보정과 예측 단위',
          columns: ['툴', '쓰는 조건', '단위', '필터'],
          rows: [
            { cells: ['refine MV', '복합, 폭·높이 ≥ 8 그리고 한쪽 ≥ 16, d0 = −d1 ≠ 0, SIMPLE, 스케일·스위치 아님', '16×16 이하 — 정수 ±2 대칭 탐색(SAD, 두 줄에 한 줄)', '탐색 BILINEAR, 예측 EIGHTTAP_SHARP'], refs: [['5.20.7.17', A5_20_7_17, 8812, 'Block_Width'], ['7.13.3.1', A7_13_3_1, 20176, 'tw'], ['7.13.3.6', A7_13_3_6, 20471, 'get_sad']] },
            { cells: ['optical flow', '복합, 두 참조가 반대쪽(거리 같지 않아도 됨), 폭·높이 ≥ 8, GLOBAL_GLOBALMV 아님', '4×4(블록 ≤ 8×8) 또는 8×8마다 MV 보정 ±1 샘플(1/16 단위)', '추정 BILINEAR, 다시 보상 EIGHTTAP_SHARP'], refs: [['7.13.3.8', A7_13_3_8, 20561, 'lumaN'], ['3', A3, 771, 'OPFL_MV_DELTA_LIMIT']] },
            { cells: ['TIP 블록', '`tip_mode` = 1(8×8 이상)', '8×8, `enable_tip_refinemv` 없으면 16×16 이상 블록은 16×16, 있으면 256×256 블록만 16×16', 'EIGHTTAP_SHARP'], refs: [['7.13.3.1', A7_13_3_1, 20120, 'tipSize'], ['5.20.7.6', A5_20_7_6, 7940, 'RefFrame']] },
            { cells: ['TIP 블록의 refine·optical flow', 'refine: 과거·미래 참조가 다 있고 `enable_refinemv`·`enable_tip_refinemv`(탐색은 거리 대칭일 때). optical flow: Tip_Weighting_Factor 8, 반대쪽, `enable_tip_refinemv`, 16×16 단위가 아닐 때', 'TIP 단위 안', '—'], refs: [['7.13.3.1', A7_13_3_1, 20146, 'useRefinemv'], ['7.13.3.2', A7_13_3_2, 20236, 'useSearch'], ['7.13.3.1', A7_13_3_1, 20121, 'LumaUseOptflowRefinement']] },
            { cells: ['warp', 'LOCALWARP·DELTAWARP·EXTENDWARP·global', 'block warp 8×8 · 확장 warp 4×4', 'Warped_Filters 8탭 · Ext_Warped_Filters 6탭'], refs: [['7.13.3.19', A7_13_3_19, 21454, 'Warped_Filters'], ['3', A3, 614, 'EXT_WARP_TAPS']] }
          ] },
        { id: 'at-mc', title: '움직임 보상 — 필터를 고르는 규칙',
          columns: ['경우', '필터'],
          rows: [
            { cells: ['일반 블록', '`interp_filter`(블록) 또는 프레임 `interpolation_filter`. SWITCHABLE이어도 warp 계열, 8×8 이상 GLOBALMV·GLOBAL_GLOBALMV는 읽지 않고 EIGHTTAP.'], refs: [['5.20.7.6', A5_20_7_6, 8104, 'needs_interp_filter'], ['5.20.7.6', A5_20_7_6, 8143, 'motion_mode']] },
            { cells: ['skip mode · optical flow · refine MV(포기 포함) · TIP 블록', 'EIGHTTAP_SHARP'], refs: [['5.20.7.6', A5_20_7_6, 7940, 'TIP_FRAME']] },
            { cells: ['TIP 프레임', '`tip_sharp`·`tip_regular`로 EIGHTTAP_SHARP · EIGHTTAP · EIGHTTAP_SMOOTH'], refs: [['5.18.2', A5_18_2, 3661, 'TipInterpFilter']] },
            { cells: ['refine 탐색 · optical flow 추정 예측', 'BILINEAR'], refs: [['7.13.3.13', A7_13_3_13, 20881, 'BILINEAR']] },
            { cells: ['폭(높이) ≤ 4', '그 방향만 4탭판: EIGHTTAP·EIGHTTAP_SHARP → 4, EIGHTTAP_SMOOTH → 5'], refs: [['7.13.3.18', A7_13_3_18, 21204, 'interpFilter'], ['7.13.3.18', A7_13_3_18, 21359, 'filter']] },
            { cells: ['참조 샘플 좌표', 'Clip3로 참조 그림 안([ 0, lastX ]·[ 0, lastY ])에 잘라 가장자리를 반복. refine·TIP는 참조 영역(RefFirstX..RefLastX)으로 더 좁힌다.'], refs: [['7.13.3.18', A7_13_3_18, 21185, 'lastX'], ['7.13.3.5', A7_13_3_5, 20366, 'RefFirstX']] }
          ] },
        { id: 'at-mfe', title: 'motion field estimation — 투영 흐름',
          columns: ['단계', '내용'],
          rows: [
            { cells: ['준비', '8×8 격자 w8 × h8를 무효로 비우고, 참조를 OrderHint 순으로 정렬해 현재 바로 앞 위치 curIdx를 찾고, 참조들의 참조 관계로 위상 정렬한다.'], refs: [['7.9.1', A7_9_1, 16335, 'MotionFieldValid'], ['7.9.1', A7_9_1, 16370, 'curIdx'], ['7.9.1', A7_9_1, 16389, 'topo_sort_refs']] },
            { cells: ['투영 기록', 'TIP 쌍(`enable_tip`) → 앞뒤 두 무리(가까운 보간 참조 거리 순) → curIdx·curIdx − 1 → 위상 순 나머지. 참조마다 정방향·역방향 한 번씩, 많아야 TIP_MFMV_STACK_SIZE(3)개 또는 MFMV_STACK_SIZE(4)개.'], refs: [['7.9.1', A7_9_1, 16448, 'processCount'], ['7.9.1', A7_9_1, 16501, 'record_projection_with_type'], ['3', A3, 829, 'TIP_MFMV_STACK_SIZE']] },
            { cells: ['한 참조 투영', '참조의 저장 MV(압축 해제)를 그 MV가 덮는 거리 refOffset으로 나눠 현재까지 거리로 곱한 projMv만큼 옮긴 8×8 칸에 MV와 refOffset을 적는다. 칸이 현재 TMVP 단위(64 또는 128)에서 너무 멀면 버린다.'], refs: [['7.9.3', A7_9_3, 16809, 'projMv'], ['7.9.3', A7_9_3, 16822, 'MotionFieldOffset'], ['7.9.8', A7_9_8, 17080, 'maxOff8']] },
            { cells: ['쓸 때', '시간 후보는 칸의 ( MV, refOffset )을 원하는 참조까지 거리로 다시 투영한다(get_motion_field_mv). TIP은 7.10에서 필드를 TIP 쌍 거리로 고쳐 쓴다.'], refs: [['7.12.2.8', A7_12_2_8, 18078, 'refToDst'], ['7.10.2', A7_10_2, 17149, 'MotionFieldOffset']] },
            { cells: ['투영 식', 'Round2Signed( mv × Clip3( −31, 31, 분자 ) × Div_Mult[ Min( 31, 분모 ) ], 14 ) — Div_Mult[ d ] ≈ 2^14 / d.'], refs: [['7.9.4', A7_9_4, 16963, 'scaled'], ['7.9.4', A7_9_4, 16972, 'Div_Mult']] }
          ] },
        { id: 'at-tip', title: 'TIP — 필드에서 예측까지',
          columns: ['단계', '내용'],
          rows: [
            { cells: ['쓸 수 있을 때', '시퀀스 `enable_tip`, 프레임 `use_ref_frame_mvs`이고 NumTotalRefs ≥ 2. TIP OBU 프레임은 TIP_FRAME_AS_OUTPUT, 그 밖은 `tip_frame_mode`로 꺼짐·AS_REF.'], refs: [['5.18.2', A5_18_2, 3614, 'use_ref_frame_mvs'], ['5.18.2', A5_18_2, 3620, 'TipFrameMode']] },
            { cells: ['필드', '7.10.2 TIP 쌍 거리로 다시 투영 → (`allow_tip_hole_fill`) 빈칸 채움·5점 평균 → ProjStep 2면 빈 칸 채움.'], refs: [['7.10.1', A7_10_1, 17116, 'allow_tip_hole_fill'], ['7.10.3', A7_10_3, 17175, 'dir']] },
            { cells: ['블록 MV', 'get_tip_cand: 필드 MV를 pastOffset·futureOffset으로 투영한 두 MV에 블록의 Mvs를 더한다(TIP 프레임은 TipGlobalMv).'], refs: [['7.22', A7_22, 26296, 'pastOffset'], ['7.10.6', A7_10_6, 17401, 'BlockMvs']] },
            { cells: ['TIP 프레임 (AS_OUTPUT)', '8×8(또는 16×16) 블록마다 ClosestPast·ClosestFuture 복합 예측, 가중치 Tip_Weighting_Factor, optical flow는 EIGHTTAP_SHARP·`enable_tip_refinemv`일 때. 양자화 값은 따로 보내거나 두 참조 평균, 디블로킹은 7.16을 고를 수 있다.'], refs: [['7.10.6', A7_10_6, 17376, 'TipInterpFilter'], ['7.10.6', A7_10_6, 17372, 'enable_tip_refinemv'], ['5.18.2', A5_18_2, 3792, 'base_q_idx'], ['7.16', A7_16, 23659, '']] },
            { cells: ['참조로 쓸 때 (AS_REF)', '블록이 `tip_mode`로 TIP_FRAME을 고르면 `tip_pred_mode`로 NEARMV·NEWMV, 후보 목록은 이웃 TIP 블록과 일반 복합 블록에서 만든다.'], refs: [['5.20.7.6', A5_20_7_6, 7941, 'tip_pred_mode'], ['7.12.2.10', A7_12_2_10, 18109, 'TIP_FRAME']] }
          ] },
        { id: 'at-bawp', title: 'BAWP 파라미터',
          columns: ['항목', '규격 내용'],
          rows: [
            { cells: ['표본', '루마는 Min( 16, bw ) × Min( 16, bh )(12면 8) 크기를 기준으로 위·왼쪽이 모두 있으면 16·16, 8·8, 4·4, 한쪽만 있으면 그쪽만. 현재 프레임 복원값 recon과 정수 MV(to_fullmv)로 옮긴 참조 값 ref를 짝짓는다.'], refs: [['7.13.3.25', A7_13_3_25, 22034, 'numUp'], ['7.13.3.25', A7_13_3_25, 21984, 'dy']] },
            { cells: ['alpha', 'nor = ΣXY − ΣX ΣY / n, der = ΣXX − ΣX² / n로 alpha = ( nor << 8 ) / der(근사 나눗셈). 0이면 256. explicit_bawp면 256 + 16 × scale.'], refs: [['7.13.3.25', A7_13_3_25, 22095, 'nor'], ['7.13.3.25', A7_13_3_25, 22093, 'alpha']] },
            { cells: ['beta', 'beta = ( ( ΣY << 8 ) − ΣX × alpha ) / n. 표본이 없으면 alpha 256, beta −128.'], refs: [['7.13.3.25', A7_13_3_25, 22107, 'beta'], ['7.13.3.25', A7_13_3_25, 22015, 'beta']] },
            { cells: ['적용', '예측 샘플마다 Clip1( ( P × alpha + beta ) >> 8 ). 크로마는 루마 alpha(BawpAlpha)를 쓰고 beta는 크로마 표본으로 구한다.'], refs: [['7.13.3.25', A7_13_3_25, 22155, 'Clip1'], ['7.13.3.25', A7_13_3_25, 22077, 'alpha']] },
            { cells: ['explicit scale', 'NEARMV 1, AMVD NEWMV 2, 그 밖 3, 첫 참조까지 거리 > 4면 + 1, `explicit_bawp_scale` 0이면 부호 −.'], refs: [['7.13.3.25', A7_13_3_25, 22084, 'listIndex'], ['7.13.3.25', A7_13_3_25, 22087, 'firstRefDist']] }
          ] },
        { id: 'at-storage', title: '움직임 저장 (7.22)',
          columns: ['항목', '규격 내용'],
          rows: [
            { cells: ['격자', '블록 안 8×8마다 MfMvs[ y8 ][ x8 ][ 리스트 ]·MfRefFrames. `enable_ref_frame_mvs`가 0이면 저장하지 않는다.'], refs: [['7.22', A7_22, 26107, 'enable_ref_frame_mvs'], ['7.22', A7_22, 26267, 'MfMvs']] },
            { cells: ['어떤 MV', 'TIP 블록은 TIP 후보, warp 블록·global 블록은 8×8 가운데의 모델 MV, 그 밖은 Mvs. refine·optical flow·TIP 프레임은 보정한 MV(RefineMvs + MvDeltas)를 쓸 수 있다.'], refs: [['7.22', A7_22, 26203, 'get_sub_block_warp_mv'], ['7.22', A7_22, 26176, 'RefineMvs']] },
            { cells: ['버림·복사', '|성분| > REFMVS_LIMIT(2047)면 버리고, wedge 복합에서 8×8 64샘플 중 60 이상이 한쪽(m > 60 또는 m < 4)이면 반대 리스트를 버린다. 한 리스트만 남으면 다른 리스트에 복사한다.'], refs: [['3', A3, 796, 'REFMVS_LIMIT'], ['7.22', A7_22, 26156, 'count1'], ['7.22', A7_22, 26234, 'refs']] },
            { cells: ['압축', 'compression_mv: a = |v|, stepLog2 = Max( 0, GetMsb( a ) − 4 ), c = ( a >> stepLog2 ) + ( stepLog2 << 4 ) — 상위 5비트만 남긴다. 투영할 때 uncompression_mv로 되돌린다.'], refs: [['7.22', A7_22, 26360, 'stepLog2'], ['7.9.3', A7_9_3, 16807, 'uncompression_mv']] }
          ] },
        { id: 'at-ibc', title: 'IntraBC의 자리',
          columns: ['항목', '규격 내용'],
          rows: [
            { cells: ['구문', '인트라 블록이 `allow_intrabc`이고 64×64 미만이며 MIXED_REGION이면 `use_intrabc`를 읽고, 1이면 is_inter = 1로 바꾸어 `read_intrabc_info( )`로 간다.'], refs: [['5.20.7.3', A5_20_7_3, 7815, 'use_intrabc'], ['5.20.7.1', A5_20_7_1, 7733, 'read_intrabc_info']] },
            { cells: ['인터와 겹치는 것', 'MV stack(블록 벡터 후보 최대 MAX_REF_BV_STACK_SIZE 4, 기본 후보 add_to_ref_bv), `read_mv`(MvCtx = MV_INTRABC_CONTEXT), 블록 인터 예측 과정(refIdx −1 = 현재 프레임)을 함께 쓴다.'], refs: [['7.12.2.20', A7_12_2_20, 18715, 'add_to_ref_bv'], ['5.20.7.20', A5_20_7_20, 8949, 'MvCtx'], ['7.13.3.18', A7_13_3_18, 21163, 'ref']] }
          ] }
      ]
    },

    trace: {
      lead: '인터 단계의 구문 요소와 유도 변수입니다. 위 단추로 툴 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건, ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호·파싱 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-drl_mode`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'motion', label: '참조·MV·저장' }, { id: 'cand', label: '후보·모드' }, { id: 'mvd', label: 'MV 차 부호화' },
        { id: 'refine', label: '보정·TIP' }, { id: 'mc', label: '보상·합성' }, { id: 'temporal', label: '시간 움직임' }
      ],
      groups: [
        { title: '시퀀스 헤더 — sequence_inter_config( )', items: [
          { id: 'seq_enabled_motion_modes', name: 'seq_enabled_motion_modes', where: '`sequence_inter_config( )`', short: 'INTERINTRA·LOCALWARP·DELTAWARP·EXTENDWARP 켜기', tags: ['cand', 'mc'],
            syntax: { text: 'mode = INTERINTRA..EXTENDWARP 네 개마다 f(1). 하나라도 켜면 `seq_frame_motion_modes_present_flag`를 읽는다.', refs: [['5.4.6', A5_4_6, 1756, 'seq_enabled_motion_modes'], ['5.4.6', A5_4_6, 1760, 'seq_frame_motion_modes_present_flag']] },
            semantics: { text: '어떤 움직임 모드를 쓸 수 있는지 나타낸다. present 플래그가 1이면 프레임 헤더가 프레임마다 다시 정할 수 있다.', refs: [['6.4.6', A6_4_6, 11465, 'seq_enabled_motion_modes'], ['6.4.6', A6_4_6, 11467, 'seq_frame_motion_modes_present_flag']] },
            process: { text: '프레임의 `frame_enabled_motion_modes`가 되고, `read_motion_mode`가 AllowedMotionModes와 함께 본다. DELTAWARP가 켜져야 `allow_warpmv_mode`를 읽는다.', refs: [['5.18.2', A5_18_2, 3704, 'seq_enabled_motion_modes'], ['5.20.7.14', A5_20_7_14, 8614, 'frame_enabled_motion_modes'], ['5.18.2', A5_18_2, 3895, 'allow_warpmv_mode']] } },
          { id: 'enable_six_param_warp_delta', name: 'enable_six_param_warp_delta', where: '`sequence_inter_config( )`', short: '6-파라미터 warp delta 허용', tags: ['mvd', 'mc'],
            syntax: { text: 'DELTAWARP가 켜졌을 때 f(1), 아니면 0.', refs: [['5.4.6', A5_4_6, 1765, 'enable_six_param_warp_delta']] },
            semantics: { text: '1이면 warp delta에 6개 또는 4개 파라미터를, 0이면 4개만 쓴다.', refs: [['6.4.6', A6_4_6, 11469, 'enable_six_param_warp_delta']] },
            process: { text: '`read_warp_delta`에서 RefWarpIdx = 1이면 useSixParam = 1 — params[ 4 ]·[ 5 ]도 차를 읽는다.', refs: [['5.20.7.7', A5_20_7_7, 8235, 'useSixParam']] } },
          { id: 'enable_masked_compound', name: 'enable_masked_compound', where: '`sequence_inter_config( )`', short: 'wedge·차이 가중 복합 허용', tags: ['mc'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1769, 'enable_masked_compound']] },
            semantics: { text: '1이면 인터 블록 mode info에 `compound_type`이 있을 수 있다.', refs: [['6.4.6', A6_4_6, 11471, 'enable_masked_compound']] },
            process: { text: '1이고 얇은 블록(4×16 이상·16×4 이상)이 아니면 `comp_group_idx`를 읽는다.', refs: [['5.20.7.16', A5_20_7_16, 8772, 'enable_masked_compound']] } },
          { id: 'enable_ref_frame_mvs', name: 'enable_ref_frame_mvs', where: '`sequence_inter_config( )`', short: '시간 움직임 허용', tags: ['temporal'],
            syntax: { text: 'f(1). 1이면 `reduced_ref_frame_mvs_mode`(f(1))를 읽는다.', refs: [['5.4.6', A5_4_6, 1770, 'enable_ref_frame_mvs'], ['5.4.6', A5_4_6, 1772, 'reduced_ref_frame_mvs_mode']] },
            semantics: { text: '프레임 헤더에 `use_ref_frame_mvs`가 있을 수 있는지 나타낸다. reduced 모드는 많아야 한 참조의 필드만 처리한다.', refs: [['6.4.6', A6_4_6, 11473, 'enable_ref_frame_mvs'], ['6.4.6', A6_4_6, 11475, 'reduced_ref_frame_mvs_mode']] },
            process: { text: '0이면 `use_ref_frame_mvs` = 0이고 움직임 저장(7.22)도 하지 않는다.', refs: [['5.18.2', A5_18_2, 3589, 'enable_ref_frame_mvs'], ['7.22', A7_22, 26107, 'enable_ref_frame_mvs']] } },
          { id: 'enable_refmvbank', name: 'enable_refmvbank', where: '`sequence_inter_config( )`', short: 'ref MV bank 쓰기', tags: ['cand'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1736, 'enable_refmvbank']] },
            semantics: { text: '1이면 최근 쓴 MV 은행을 MV 예측에 쓴다.', refs: [['6.4.6', A6_4_6, 11481, 'enable_refmvbank']] },
            process: { text: '7.12.2 20단계에서 은행 후보를 넣고, 블록이 끝날 때 은행을 갱신한다.', refs: [['7.12.2', A7_12_2, 17703, 'enable_refmvbank'], ['5.20.4.1', A5_20_4_1, 6545, 'enable_refmvbank']] } },
          { id: 'disable_drl_reorder', name: 'disable_drl_reorder', where: '`sequence_inter_config( )`', short: 'DrlReorder 정하기', tags: ['cand'],
            syntax: { text: 'f(1). 0이면 `constrain_drl_reorder`(f(1))를 읽는다.', refs: [['5.4.6', A5_4_6, 1737, 'disable_drl_reorder'], ['5.4.6', A5_4_6, 1784, 'DrlReorder']] },
            semantics: { text: '두 요소로 DrlReorder를 정한다: 0 DISABLED, 1 CONSTRAINT, 2 ALWAYS.', refs: [['6.4.6', A6_4_6, 11491, 'DRL_REORDER_ALWAYS']] },
            process: { text: 'MV stack의 정렬(useSort)과 시간 스캔을 먼저 할지(useTemporalFirst)를 가른다.', refs: [['7.12.2', A7_12_2, 17700, 'useSort'], ['7.12.2', A7_12_2, 17670, 'useTemporalFirst']] } },
          { id: 'seq_max_drl_bits_minus_1', name: 'seq_max_drl_bits_minus_1', where: '`sequence_inter_config( )`', short: 'drl_mode 최대 횟수 − 1', tags: ['cand'],
            syntax: { text: 'ns( MAX_REF_MV_STACK_SIZE − 1 ). 프레임이 `change_drl`로 바꿀 수 있게 `allow_frame_max_drl_bits`를 함께 읽는다.', refs: [['5.4.6', A5_4_6, 1798, 'seq_max_drl_bits_minus_1'], ['5.4.6', A5_4_6, 1799, 'allow_frame_max_drl_bits']] },
            semantics: { text: '인터 블록에서 drl 번호를 읽는 비트 수를 정한다.', refs: [['6.4.6', A6_4_6, 11503, 'seq_max_drl_bits_minus_1']] },
            process: { text: '프레임의 max_drl_bits_minus_1 기본값이 된다.', refs: [['5.18.2', A5_18_2, 3674, 'max_drl_bits_minus_1']] } },
          { id: 'num_same_ref_compound', name: 'num_same_ref_compound', where: '`sequence_inter_config( )`', short: '같은 참조 복합에 쓸 참조 수', tags: ['motion'],
            syntax: { text: 'f(2).', refs: [['5.4.6', A5_4_6, 1803, 'num_same_ref_compound']] },
            semantics: { text: '두 참조가 같은 참조 프레임인 복합 예측에 쓸 수 있는 참조 수다.', refs: [['6.4.6', A6_4_6, 11511, 'num_same_ref_compound']] },
            process: { text: 'NumSameRefCompound = Min( 이 값, NumTotalRefs ). `read_compound_ref`에서 그보다 앞 순위의 참조는 두 번 고를 수 있다.', refs: [['5.18.2', A5_18_2, 3572, 'NumSameRefCompound'], ['5.20.7.11', A5_20_7_11, 8389, 'NumSameRefCompound']] } },
          { id: 'enable_tip', name: 'enable_tip', where: '`sequence_inter_config( )`', short: 'TIP 허용', tags: ['refine', 'temporal'],
            syntax: { text: 'f(1). 1이면 `disable_tip_output`, `enable_tip_hole_fill`을 읽는다.', refs: [['5.4.6', A5_4_6, 1804, 'enable_tip'], ['5.4.6', A5_4_6, 1806, 'disable_tip_output']] },
            semantics: { text: '1이면 시퀀스에서 TIP을 쓸 수 있다. `disable_tip_output`은 TIP_FRAME_AS_OUTPUT을 막는다.', refs: [['6.4.6', A6_4_6, 11513, 'enable_tip'], ['6.4.6', A6_4_6, 11515, 'disable_tip_output']] },
            process: { text: '프레임이 `use_ref_frame_mvs`이고 참조가 둘 이상이면 TipFrameMode를 정한다. 7.9.1이 TIP 쌍을 먼저 투영한다.', refs: [['5.18.2', A5_18_2, 3614, 'use_ref_frame_mvs'], ['7.9.1', A7_9_1, 16440, 'NumFutureRefs']] } },
          { id: 'enable_mv_traj', name: 'enable_mv_traj', where: '`sequence_inter_config( )`', short: 'MV 궤적 쓰기', tags: ['temporal'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1813, 'enable_mv_traj']] },
            semantics: { text: '1이면 MV 궤적 분석을 쓴다.', refs: [['6.4.6', A6_4_6, 11521, 'enable_mv_traj']] },
            process: { text: '투영 중 궤적을 잇고(7.9.3), 유도 후보가 궤적 MV 차를 쓴다(7.12.2.14·7.12.2.16).', refs: [['7.9.3', A7_9_3, 16794, 'check_traj_intersect'], ['7.12.2.14', A7_12_2_14, 18259, 'enable_mv_traj']] } },
          { id: 'enable_bawp', name: 'enable_bawp', where: '`sequence_inter_config( )`', short: 'BAWP 허용', tags: ['mc'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1748, 'enable_bawp']] },
            semantics: { text: '1이면 인터 프레임 헤더에 `allow_bawp`가 있을 수 있고, 화면 내용 툴을 쓰는 인트라 프레임은 `morph_pred`를 쓸 수 있다.', refs: [['6.4.6', A6_4_6, 11523, 'enable_bawp']] },
            process: { text: '인터 프레임이면 `allow_bawp`를 읽는다.', refs: [['5.18.2', A5_18_2, 3890, 'allow_bawp']] } },
          { id: 'enable_cwp', name: 'enable_cwp', where: '`sequence_inter_config( )`', short: '복합 가중 예측 허용', tags: ['mc'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1815, 'enable_cwp']] },
            semantics: { text: '1이면 compound weighted prediction을 쓸 수 있다.', refs: [['6.4.6', A6_4_6, 11527, 'enable_cwp']] },
            process: { text: '블록의 CwpIdx를 skip mode는 후보에서, NEAR_NEARMV·JOINT_NEWMV는 `cwp_idx`로 정한다.', refs: [['5.20.7.6', A5_20_7_6, 8073, 'enable_cwp']] } },
          { id: 'enable_imp_msk_bld', name: 'enable_imp_msk_bld', where: '`sequence_inter_config( )`', short: '암묵 마스크 혼합', tags: ['mc'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1816, 'enable_imp_msk_bld']] },
            semantics: { text: '1이면 implicit mask blending을 쓴다.', refs: [['6.4.6', A6_4_6, 11529, 'enable_imp_msk_bld']] },
            process: { text: '같은 가중 평균 복합에서 get_mask로 그림 밖 참조 샘플을 뺀다.', refs: [['7.13.3.14', A7_13_3_14, 21015, 'get_mask']] } },
          { id: 'enable_opfl_refine', name: 'enable_opfl_refine', where: '`sequence_inter_config( )`', short: 'optical flow 방식', tags: ['refine'],
            syntax: { text: 'f(2).', refs: [['5.4.6', A5_4_6, 1823, 'enable_opfl_refine']] },
            semantics: { text: '0 REFINE_NONE(안 씀), 1 REFINE_SWITCHABLE(블록마다 `use_optflow`), 2 REFINE_ALL(되는 곳 모두), 3 REFINE_AUTO(프레임마다 `opfl_refine_type`).', refs: [['6.4.6', A6_4_6, 11544, 'REFINE_AUTO'], ['6.4.6', A6_4_6, 11546, 'REFINE_SWITCHABLE']] },
            process: { text: '`frame_opfl_refine_type`이 프레임의 `opfl_refine_type`을 정한다.', refs: [['5.18.3.2', A5_18_3_2, 4126, 'opfl_refine_type']] } },
          { id: 'enable_refinemv', name: 'enable_refinemv', where: '`sequence_inter_config( )`', short: 'refine MV 허용', tags: ['refine'],
            syntax: { text: 'f(1). `enable_tip`이고 optical flow나 refine MV가 켜졌으면 `enable_tip_refinemv`(f(1))를 읽는다.', refs: [['5.4.6', A5_4_6, 1824, 'enable_refinemv'], ['5.4.6', A5_4_6, 1826, 'enable_tip_refinemv']] },
            semantics: { text: '1이면 MV refinement를 쓸 수 있다. `enable_tip_refinemv`는 TIP 예측에서 refine MV와 optical flow를 허용한다.', refs: [['6.4.6', A6_4_6, 11515, 'enable_refinemv'], ['6.4.6', A6_4_6, 11515, 'enable_tip_refinemv']] },
            process: { text: '`read_refinemv`의 첫 조건이고, TIP 블록의 useRefinemv·useSearch 조건이다.', refs: [['5.20.7.17', A5_20_7_17, 8810, 'enable_refinemv'], ['7.13.3.1', A7_13_3_1, 20146, 'useRefinemv']] } },
          { id: 'enable_adaptive_mvd', name: 'enable_adaptive_mvd', where: '`sequence_inter_config( )`', short: 'AMVD 허용', tags: ['mvd'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1831, 'enable_adaptive_mvd']] },
            semantics: { text: '1이면 adaptive MVD를 쓸 수 있다.', refs: [['6.4.6', A6_4_6, 11554, 'enable_adaptive_mvd']] },
            process: { text: 'allow_amvd_mode가 참일 때 `use_amvd`를 읽고, IsAdaptiveMvd = 이 값 && `use_amvd`.', refs: [['5.20.7.6', A5_20_7_6, 8039, 'enable_adaptive_mvd'], ['5.20.7.6', A5_20_7_6, 8039, 'IsAdaptiveMvd']] } },
          { id: 'enable_mvd_sign_derive', name: 'enable_mvd_sign_derive', where: '`sequence_inter_config( )`', short: 'MVD 부호 유도 허용', tags: ['mvd'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1832, 'enable_mvd_sign_derive']] },
            semantics: { text: '1이면 MV 부호를 보내지 않고 유도할 수 있다.', refs: [['6.4.6', A6_4_6, 11556, 'enable_mvd_sign_derive']] },
            process: { text: 'is_mvd_sign_derive_allowed의 조건이다.', refs: [['5.20.7.13', A5_20_7_13, 8555, 'enable_mvd_sign_derive']] } },
          { id: 'enable_flex_mvres', name: 'enable_flex_mvres', where: '`sequence_inter_config( )`', short: '블록 MV 정밀도 허용', tags: ['mvd', 'motion'],
            syntax: { text: 'f(1).', refs: [['5.4.6', A5_4_6, 1833, 'enable_flex_mvres']] },
            semantics: { text: '1이면 블록마다 MV 정밀도를 정할 수 있다.', refs: [['6.4.6', A6_4_6, 11558, 'enable_flex_mvres']] },
            process: { text: 'force_integer_mv가 아닌 프레임에서 UsePerBlockMvPrecision이 되고, NEWMV 계열 블록이 `use_most_probable_precision`을 읽는다.', refs: [['5.18.2', A5_18_2, 3697, 'UsePerBlockMvPrecision'], ['5.20.7.6', A5_20_7_6, 8043, 'enable_flex_mvres']] } },
          { id: 'enable_global_motion', name: 'enable_global_motion', where: '`sequence_inter_config( )`', short: 'global motion 허용', tags: ['cand'],
            syntax: { text: '`single_picture_header_flag`가 아니면 f(1).', refs: [['5.4.6', A5_4_6, 1837, 'enable_global_motion']] },
            semantics: { text: '1이면 global motion을 쓸 수 있다.', refs: [['6.4.6', A6_4_6, 11560, 'enable_global_motion']] },
            process: { text: '0이거나 인트라 프레임이면 `global_motion_params`가 모든 참조를 IDENTITY로 두고 끝낸다.', refs: [['5.18.9.1', A5_18_9_1, 5219, 'enable_global_motion']] } }
        ] },
        { title: '프레임 헤더 — frame_header_info( )', items: [
          { id: 'ref_frame_idx', name: 'ref_frame_idx', where: '`frame_header_info( )`', short: '참조 번호 → 참조 슬롯', tags: ['motion'],
            syntax: { text: '명시 모드(`explicit_ref_frame_map`의 프레임 플래그, 스위치·bridge 프레임)면 `num_total_refs`(f(3))와 참조마다 f( CeilLog2( NumRefFrames ) ). 아니면 get_ref_frames가 채운다.', refs: [['5.18.2', A5_18_2, 3549, 'num_total_refs'], ['5.18.2', A5_18_2, 3559, 'ref_frame_idx'], ['5.18.2', A5_18_2, 3552, 'get_ref_frames']] },
            semantics: { text: '인터 프레임이 쓰는 참조 프레임 슬롯이다. 구문 요소는 참조 번호(0..6)를 가리키고 이 배열로 실제 슬롯을 찾는다. 값이 서로 달라야 할 필요는 없다.', refs: [['6.17.2', A6_17_2, 13265, 'ref_frame_idx'], ['6.17.2', A6_17_2, 13276, 'ref_frame_idx']] },
            process: { text: '7.7이 점수 순위로 채운다. 블록 예측은 ref_frame_idx[ RefFrame ]로 FrameStore를 찾는다.', refs: [['7.7', A7_7, 16214, 'ref_frame_idx'], ['7.13.3.14', A7_13_3_14, 20932, 'refIdx']] } },
          { id: 'use_ref_frame_mvs', name: 'use_ref_frame_mvs', where: '`frame_header_info( )`', short: '이 프레임에서 시간 움직임 쓰기', tags: ['temporal'],
            syntax: { text: '스위치·bridge 프레임, `enable_ref_frame_mvs` 0, `bru_inactive`가 아니면 f(1).', refs: [['5.18.2', A5_18_2, 3593, 'use_ref_frame_mvs']] },
            semantics: { text: '1이면 이전 프레임의 MV 정보를 현재 프레임 복호에 쓸 수 있다.', refs: [['6.17.2', A6_17_2, 13316, 'use_ref_frame_mvs']] },
            process: { text: '1이면 motion_field_estimation을 부르고, MV stack의 useTemporal 조건이 된다. TIP의 전제이기도 하다.', refs: [['5.18.2', A5_18_2, 3787, 'motion_field_estimation'], ['7.12.2', A7_12_2, 17667, 'useTemporal']] } },
          { id: 'tmvp_sample_step_minus_1', name: 'tmvp_sample_step_minus_1', where: '`frame_header_info( )`', short: '필드 투영 간격', tags: ['temporal'],
            syntax: { text: '`use_ref_frame_mvs`, 참조 둘 이상, superblock이 64×64가 아닐 때 f(1). 아니면 ProjStep = 1.', refs: [['5.18.2', A5_18_2, 3596, 'tmvp_sample_step_minus_1']] },
            semantics: { text: '+ 1이 시간 MV 예측의 간격이다. 클수록 투영 위치가 적고 건너뛴 곳은 보간한다.', refs: [['6.17.2', A6_17_2, 13318, 'tmvp_sample_step_minus_1']] },
            process: { text: 'ProjStep으로 투영 루프를 건너뛰고, 2면 7.10.5가 빈칸을 채운다. TMVP 단위(get_tmvp_shift)도 바꾼다.', refs: [['7.9.3', A7_9_3, 16785, 'ProjStep'], ['7.10.5', A7_10_5, 17279, 'ProjStep'], ['7.9.2', A7_9_2, 16642, 'ProjStep']] } },
          { id: 'tip_frame_mode', name: 'tip_frame_mode', where: '`frame_header_info( )`', short: 'TIP을 참조로 쓸지', tags: ['refine', 'temporal'],
            syntax: { text: 'TIP 조건이 맞고 TIP OBU가 아니면 f(1). TIP OBU면 TipFrameMode = TIP_FRAME_AS_OUTPUT.', refs: [['5.18.2', A5_18_2, 3622, 'tip_frame_mode'], ['5.18.2', A5_18_2, 3620, 'TipFrameMode']] },
            semantics: { text: '1이면 TipFrameMode = TIP_FRAME_AS_REF(블록이 TIP을 고를 수 있음), 0이면 TIP_FRAME_DISABLED. AS_OUTPUT은 프레임 전체를 TIP 블록으로 만든다.', refs: [['6.17.2', A6_17_2, 13334, 'tip_frame_mode'], ['6.17.2', A6_17_2, 13332, 'TIP_FRAME_AS_REF']] },
            process: { text: '꺼지지 않았으면 setup_tip_motion_field(7.10)를 부르고, 블록은 `tip_mode`를 읽을 수 있다.', refs: [['5.18.2', A5_18_2, 3821, 'setup_tip_motion_field'], ['5.20.7.10', A5_20_7_10, 8318, 'TipFrameMode']] } },
          { id: 'opfl_refine_type', name: 'opfl_refine_type', where: '`frame_opfl_refine_type( )`', short: '프레임의 optical flow 방식', tags: ['refine'],
            syntax: { text: 'TIP 프레임은 REFINE_NONE 또는 REFINE_ALL로 정하고, REFINE_AUTO면 f(1) + `opfl_refine_all`, 그 밖은 `enable_opfl_refine` 그대로.', refs: [['5.18.3.2', A5_18_3_2, 4120, 'opfl_refine_type'], ['5.18.3.2', A5_18_3_2, 4122, 'opfl_refine_all']] },
            semantics: { text: '`enable_opfl_refine`과 같은 뜻으로 optical flow 신호 방식을 나타낸다.', refs: [['6.17.3.1', A6_17_3_1, 13629, 'opfl_refine_type']] },
            process: { text: '`use_optflow` 읽기(SWITCHABLE)와 자동 켜기(ALL), refine MV 조건, LOCALWARP 허용에 쓰인다.', refs: [['5.20.7.6', A5_20_7_6, 7927, 'opfl_refine_type'], ['5.20.7.6', A5_20_7_6, 8091, 'opfl_refine_type'], ['5.20.7.14', A5_20_7_14, 8693, 'opfl_refine_type']] } },
          { id: 'allow_tip_hole_fill', name: 'allow_tip_hole_fill', where: '`frame_header_info( )`', short: 'TIP 필드 빈칸 채우기', tags: ['temporal'],
            syntax: { text: 'TIP이 켜졌고 `enable_tip_hole_fill`이면 f(1).', refs: [['5.18.2', A5_18_2, 3628, 'allow_tip_hole_fill']] },
            semantics: { text: '1이면 TIP 움직임 필드의 빈칸을 보간으로 채운다.', refs: [['6.17.2', A6_17_2, 13338, 'allow_tip_hole_fill']] },
            process: { text: '7.10.3 빈칸 채움과 7.10.4 평균을 부른다.', refs: [['7.10.1', A7_10_1, 17116, 'allow_tip_hole_fill']] } },
          { id: 'tip_global_wtd_index', name: 'tip_global_wtd_index', where: '`frame_header_info( )`', short: 'TIP 두 참조 가중치', tags: ['refine', 'mc'],
            syntax: { text: 'TIP이 켜졌고 같은 가중을 강제하지 않을 때(usesEqualWeight 0) f(3). 아니면 0.', refs: [['5.18.2', A5_18_2, 3638, 'tip_global_wtd_index'], ['5.18.2', A5_18_2, 3632, 'usesEqualWeight']] },
            semantics: { text: 'TIP의 두 참조 가중치를 고르는 번호다.', refs: [['6.17.2', A6_17_2, 13342, 'tip_global_wtd_index']] },
            process: { text: 'Tip_Weighting_Factor[ 이 값 ]이 cwpWeight가 된다. 16이면 ClosestPast 하나로 예측한다.', refs: [['7.13.3.14', A7_13_3_14, 21004, 'cwpWeight'], ['7.13.3.1', A7_13_3_1, 20086, 'refFrames']] } },
          { id: 'tip_mv_row', name: 'tip_mv_row', where: '`frame_header_info( )`', short: 'TIP 프레임 전역 오프셋', tags: ['refine'],
            syntax: { text: 'TIP_FRAME_AS_OUTPUT이고 `tip_mv_zero` = 0이면 `tip_mv_row`·`tip_mv_col` f(4)와 부호.', refs: [['5.18.2', A5_18_2, 3643, 'tip_mv_row'], ['5.18.2', A5_18_2, 3641, 'tip_mv_zero']] },
            semantics: { text: 'TIP 전역 MV(TipGlobalMv)의 크기다. TipGlobalMv는 보통 TIP MV에 더하는 오프셋이다.', refs: [['6.17.2', A6_17_2, 13348, 'tip_mv_row'], ['6.17.2', A6_17_2, 13344, 'TipGlobalMv']] },
            process: { text: 'TIP 프레임을 만들 때 블록 MV 두 개에 더한다.', refs: [['7.10.6', A7_10_6, 17401, 'BlockMvs']] } },
          { id: 'max_drl_bits_minus_1', name: 'max_drl_bits_minus_1', where: '`frame_header_info( )`', short: '프레임의 drl_mode 최대 횟수 − 1', tags: ['cand'],
            syntax: { text: '기본은 시퀀스 값. `allow_frame_max_drl_bits`면 `change_drl`(f(1)) 뒤 ns( MAX_REF_MV_STACK_SIZE − 2 )로 다른 값을 고른다.', refs: [['5.18.2', A5_18_2, 3676, 'change_drl'], ['5.18.2', A5_18_2, 3679, 'max_drl_bits_minus_1']] },
            semantics: { text: '+ 1이 `read_drl_idx`에서 `drl_mode`를 읽는 최대 횟수다.', refs: [['6.17.2', A6_17_2, 13216, 'max_drl_bits_minus_1']] },
            process: { text: 'm = max_drl_bits_minus_1 + 1로 DRL을 읽고, 유도·은행 후보는 + 2개까지만 채운다.', refs: [['5.20.7.6', A5_20_7_6, 8029, 'm'], ['7.12.2.21', A7_12_2_21, 18748, 'maxRefMvCount']] } },
          { id: 'use_qtr_precision_mv', name: 'use_qtr_precision_mv', where: '`frame_header_info( )`', short: '1/4 정밀도', tags: ['motion', 'mvd'],
            syntax: { text: '`force_integer_mv`가 아니면 f(1). 0이면 `allow_high_precision_mv`(f(1))를 읽는다.', refs: [['5.18.2', A5_18_2, 3689, 'use_qtr_precision_mv'], ['5.18.2', A5_18_2, 3693, 'allow_high_precision_mv']] },
            semantics: { text: '1이면 MV를 1/4 정밀도로 나타낸다. `allow_high_precision_mv` 0은 1/2, 1은 1/8이다.', refs: [['6.17.2', A6_17_2, 13295, 'use_qtr_precision_mv'], ['6.17.2', A6_17_2, 13297, 'allow_high_precision_mv']] },
            process: { text: 'FrameMvPrecision(QUARTER·HALF·EIGHTH)을 정한다.', refs: [['5.18.2', A5_18_2, 3691, 'FrameMvPrecision'], ['5.18.2', A5_18_2, 3694, 'FrameMvPrecision']] } },
          { id: 'force_integer_mv', name: 'force_integer_mv', where: '`screen_content_params( )`', short: '정수 MV 강제', tags: ['motion'],
            syntax: { text: '`allow_screen_content_tools`일 때 SELECT면 f(1), 아니면 시퀀스 값. 화면 내용 툴이 아니면 0.', refs: [['5.18.3.3', A5_18_3_3, 4142, 'force_integer_mv']] },
            semantics: { text: '1이면 MV가 늘 정수다.', refs: [['6.17.3.2', A6_17_3_2, 13639, 'force_integer_mv']] },
            process: { text: 'FrameMvPrecision = ONE_PEL, 블록 정밀도 끔. warp·global 예측(useWarp)을 쓰지 않고, WARPMV면 `warp_mv`를 읽지 않고 1.', refs: [['5.18.2', A5_18_2, 3687, 'UsePerBlockMvPrecision'], ['7.13.3.14', A7_13_3_14, 20918, 'force_integer_mv'], ['5.20.7.6', A5_20_7_6, 7955, 'warp_mv']] } },
          { id: 'interpolation_filter', name: 'interpolation_filter', where: '`read_interpolation_filter( )`', short: '프레임 보간 필터', tags: ['mc'],
            syntax: { text: '`is_filter_switchable`(f(1))이 1이면 SWITCHABLE, 아니면 f(2).', refs: [['5.18.5.1', A5_18_5_1, 4266, 'is_filter_switchable'], ['5.18.5.1', A5_18_5_1, 4270, 'interpolation_filter']] },
            semantics: { text: '0 EIGHTTAP, 1 EIGHTTAP_SMOOTH, 2 EIGHTTAP_SHARP, 3 BILINEAR, 4 SWITCHABLE(블록마다).', refs: [['6.17.5.1', A6_17_5_1, 13726, 'SWITCHABLE'], ['6.17.5.1', A6_17_5_1, 13716, 'is_filter_switchable']] },
            process: { text: 'SWITCHABLE이면 블록이 `interp_filter`를 읽고, 아니면 이 값이 블록 필터가 된다.', refs: [['5.20.7.6', A5_20_7_6, 8103, 'interpolation_filter'], ['5.20.7.6', A5_20_7_6, 8110, 'interp_filter']] } },
          { id: 'frame_enabled_motion_modes', name: 'frame_enabled_motion_modes', where: '`frame_header_info( )`', short: '프레임의 움직임 모드 켜기', tags: ['cand', 'mc'],
            syntax: { text: '시퀀스가 present를 켰고 그 모드가 켜졌으면 모드마다 f(1). 아니면 시퀀스 값.', refs: [['5.18.2', A5_18_2, 3706, 'frame_enabled_motion_modes']] },
            semantics: { text: '이 프레임에서 쓸 수 있는 움직임 모드다.', refs: [['6.17.2', A6_17_2, 13314, 'frame_enabled_motion_modes']] },
            process: { text: '`read_motion_mode`가 INTERINTRA·LOCALWARP·EXTENDWARP를 읽을지 정하고, DELTAWARP면 `allow_warpmv_mode`를 읽는다.', refs: [['5.20.7.14', A5_20_7_14, 8636, 'frame_enabled_motion_modes'], ['5.18.2', A5_18_2, 3894, 'frame_enabled_motion_modes']] } },
          { id: 'reference_select', name: 'reference_select', where: '`frame_reference_mode( )`', short: '복합 예측 허용', tags: ['motion'],
            syntax: { text: '인터 프레임이면 f(1).', refs: [['5.18.8.3', A5_18_8_3, 5201, 'reference_select']] },
            semantics: { text: '1이면 블록이 `comp_mode`로 단일·복합을 고르고, 0이면 모든 인터 블록이 단일 예측이다.', refs: [['6.17.8.3', A6_17_8_3, 14042, 'reference_select']] },
            process: { text: '1이고 블록이 is_comp_ref_allowed면 `comp_mode`를 읽는다.', refs: [['5.20.7.10', A5_20_7_10, 8333, 'reference_select']] } },
          { id: 'skip_mode_present', name: 'skip_mode_present', where: '`skip_mode_params( )`', short: 'skip mode 허용', tags: ['cand'],
            syntax: { text: '인트라·스위치 프레임이 아니면 f(1). 함께 SkipModeFrame[ 0 ]·[ 1 ]을 정한다.', refs: [['5.18.8.2', A5_18_8_2, 5187, 'skip_mode_present'], ['5.18.8.2', A5_18_8_2, 5169, 'SkipModeFrame']] },
            semantics: { text: '1이면 블록에 `skip_mode`가 있을 수 있다. SkipModeFrame은 skip mode 복합의 처음 참조다(후보를 고르면 바뀔 수 있음).', refs: [['6.17.8.2', A6_17_8_2, 14038, 'skip_mode_present'], ['6.17.8.2', A6_17_8_2, 14036, 'SkipModeFrame']] },
            process: { text: '0이면 `read_skip_mode`가 `skip_mode` = 0.', refs: [['5.20.5.9', A5_20_5_9, 7416, 'skip_mode_present']] } },
          { id: 'allow_bawp', name: 'allow_bawp', where: '`frame_header_info( )`', short: '프레임 BAWP', tags: ['mc'],
            syntax: { text: '인터 프레임이고 `enable_bawp`면 f(1).', refs: [['5.18.2', A5_18_2, 3890, 'allow_bawp']] },
            semantics: { text: '1이면 `use_bawp`가 있을 수 있다.', refs: [['6.17.2', A6_17_2, 13383, 'allow_bawp']] },
            process: { text: '단일 비 warp 블록의 `use_bawp` 조건이다.', refs: [['5.20.7.6', A5_20_7_6, 7966, 'allow_bawp']] } },
          { id: 'allow_warpmv_mode', name: 'allow_warpmv_mode', where: '`frame_header_info( )`', short: 'warp 모드 허용', tags: ['cand', 'mc'],
            syntax: { text: '인터 프레임이고 DELTAWARP가 켜졌으면 f(1).', refs: [['5.18.2', A5_18_2, 3895, 'allow_warpmv_mode']] },
            semantics: { text: '1이면 `warp_mv`가 있을 수 있다(0이면 YMode가 WARPMV가 될 수 없다).', refs: [['6.17.2', A6_17_2, 13385, 'allow_warpmv_mode']] },
            process: { text: '단일 블록(8×8 이상)이 `is_warp`를 읽는 조건이다.', refs: [['5.20.7.6', A5_20_7_6, 7947, 'allow_warpmv_mode']] } },
          { id: 'is_global', name: 'is_global', where: '`global_motion_params( )`', short: '참조별 global 모델 있음', tags: ['cand'],
            syntax: { text: '`use_global_motion` = 1이면 참조마다(거리 0·restricted 제외) f(1), 1이면 `is_rot_zoom`(f(1)). 파라미터는 `read_global_param`이 PrevGmParams에 대한 차로 읽는다.', refs: [['5.18.9.1', A5_18_9_1, 5222, 'use_global_motion'], ['5.18.9.1', A5_18_9_1, 5260, 'is_global'], ['5.18.9.2', A5_18_9_2, 5349, 'decode_signed_subexp_with_ref']] },
            semantics: { text: '1이면 그 참조에 global motion 파라미터가 있다. `is_rot_zoom`은 회전·확대(1)와 일반 affine(0)을 가른다.', refs: [['6.17.9.1', A6_17_9_1, 14058, 'is_global'], ['6.17.9.1', A6_17_9_1, 14060, 'is_rot_zoom']] },
            process: { text: 'GmType을 정하고, 블록의 GlobalMvs(7.12.2.1)와 global block warp에 쓰인다.', refs: [['5.18.9.1', A5_18_9_1, 5271, 'GmType'], ['7.12.2.1', A7_12_2_1, 17718, 'gm_params']] } }
        ] },
        { title: '블록 — 참조와 모드', items: [
          { id: 'skip_mode', name: 'skip_mode', where: '`read_skip_mode( )`', short: 'skip mode 블록인가', tags: ['cand'],
            syntax: { text: '세그먼트 SKIP·GLOBALMV가 아니고 `skip_mode_present`, is_comp_ref_allowed, INTRA_REGION이 아닐 때 S().', refs: [['5.20.5.9', A5_20_5_9, 7421, 'skip_mode'], ['5.20.5.9', A5_20_5_9, 7432, 'is_thin_4xn_nx4_block']] },
            semantics: { text: '1이면 복합 예측에 해당하는 기본 설정을 써서 mode info 대부분을 건너뛴다.', refs: [['6.19.5.9', A6_19_5_9, 14570, 'skip_mode']] },
            process: { text: '1이면 is_inter = 1, 참조는 skip_mode_frames, YMode = NEAR_NEARMV, 후보 목록은 복합으로 만든다.', refs: [['5.20.7.3', A5_20_7_3, 7802, 'is_inter'], ['5.20.7.10', A5_20_7_10, 8313, 'skip_mode_frames'], ['5.20.7.6', A5_20_7_6, 7904, 'YMode']] } },
          { id: 'is_inter', name: 'is_inter', where: '`read_is_inter( )`', short: '인터 블록인가', tags: ['motion'],
            syntax: { text: 'INTRA_REGION이면 0, skip mode·세그먼트 GLOBALMV·(공유 나무에서 루마·크로마 크기가 다른 블록)이면 1, 아니면 S().', refs: [['5.20.7.3', A5_20_7_3, 7808, 'is_inter']] },
            semantics: { text: '0이면 인트라, 1이면 인터 블록이다. IntraBC는 0으로 읽은 뒤 1로 바꾼다.', refs: [['6.19.7.3', A6_19_7_3, 14670, 'is_inter']] },
            process: { text: '1이면 `inter_block_mode_info( )`를 읽는다.', refs: [['5.20.7.1', A5_20_7_1, 7735, 'inter_block_mode_info']] } },
          { id: 'tip_mode', name: 'tip_mode', where: '`read_ref_frames( )`', short: 'TIP 블록인가', tags: ['refine', 'motion'],
            syntax: { text: 'TipFrameMode가 꺼지지 않았고 skip mode가 아니며 8×8 이상, MiSize = ChromaMiSize일 때 S().', refs: [['5.20.7.10', A5_20_7_10, 8321, 'tip_mode']] },
            semantics: { text: '1이면 이 블록에 TIP을 쓰고, 0이면 일반 인터 예측이다.', refs: [['6.19.7.9', A6_19_7_9, 14770, 'tip_mode']] },
            process: { text: '1이면 RefFrame[ 0 ] = TIP_FRAME, `tip_pred_mode`로 YMode를 정하고 예측은 7.13.3.2가 한다.', refs: [['5.20.7.10', A5_20_7_10, 8323, 'RefFrame'], ['7.13.3.1', A7_13_3_1, 20171, 'predict_tip']] } },
          { id: 'comp_mode', name: 'comp_mode', where: '`read_ref_frames( )`', short: '단일 · 복합', tags: ['motion'],
            syntax: { text: '`reference_select`이고 is_comp_ref_allowed면 S(), 아니면 SINGLE_REFERENCE.', refs: [['5.20.7.10', A5_20_7_10, 8334, 'comp_mode']] },
            semantics: { text: '1(COMPOUND_REFERENCE)이면 두 참조 예측을 섞고, 0이면 단일 참조다.', refs: [['6.19.7.9', A6_19_7_9, 14772, 'comp_mode']] },
            process: { text: '복합이면 `read_compound_ref`, 아니면 `read_single_ref`.', refs: [['5.20.7.10', A5_20_7_10, 8339, 'read_compound_ref']] } },
          { id: 'comp_ref', name: 'comp_ref', where: '`read_compound_ref( )`', short: '이 순위 참조를 복합에 쓰나', tags: ['motion'],
            syntax: { text: 'ref = 0..NumTotalRefs − 2를 두 개 찾을 때까지 S(). 첫 참조가 ref 2까지 안 나오면 1로 정하고, 마지막 하나 남은 경우도 1로 정한다.', refs: [['5.20.7.11', A5_20_7_11, 8384, 'comp_ref'], ['5.20.7.11', A5_20_7_11, 8377, 'nFound']] },
            semantics: { text: '1이면 참조 ref를 이 블록의 인터 예측에 쓴다.', refs: [['6.19.7.10', A6_19_7_10, 14805, 'comp_ref']] },
            process: { text: 'RefFrame[ nFound ] = ref. NumSameRefCompound보다 앞이면 같은 ref를 다시 볼 수 있다(ref−−).', refs: [['5.20.7.11', A5_20_7_11, 8387, 'RefFrame'], ['5.20.7.11', A5_20_7_11, 8390, 'ref']] } },
          { id: 'single_ref', name: 'single_ref', where: '`read_single_ref( )`', short: '이 순위 참조를 쓰나', tags: ['motion'],
            syntax: { text: 'ref = 0..NumTotalRefs − 2마다 S(), 1이 나오면 그 번호.', refs: [['5.20.7.12', A5_20_7_12, 8402, 'single_ref']] },
            semantics: { text: '1이면 참조 ref를 이 블록의 인터 예측에 쓴다.', refs: [['6.19.7.11', A6_19_7_11, 14811, 'single_ref']] },
            process: { text: '모두 0이면 NumTotalRefs − 1.', refs: [['5.20.7.12', A5_20_7_12, 8407, 'NumTotalRefs']] } },
          { id: 'compound_mode_same_refs', name: 'compound_mode_same_refs', where: '`inter_block_mode_info( )`', short: '같은 참조 복합의 YMode', tags: ['cand'],
            syntax: { text: '복합이고 RefFrame[ 0 ] = RefFrame[ 1 ]이면 S() (4값).', refs: [['5.20.7.6', A5_20_7_6, 7912, 'compound_mode_same_refs']] },
            semantics: { text: 'YMode를 정하는 오프셋이다.', refs: [['6.19.7.5', A6_19_7_5, 14692, 'compound_mode_same_refs']] },
            process: { text: '< 2면 NEAR_NEARMV + 값, 아니면 + 1을 더해 NEW_NEARMV를 건너뛴다 → NEAR_NEARMV·NEAR_NEWMV·GLOBAL_GLOBALMV·NEW_NEWMV.', refs: [['5.20.7.6', A5_20_7_6, 7916, 'YMode']] } },
          { id: 'is_joint', name: 'is_joint', where: '`inter_block_mode_info( )`', short: 'JOINT_NEWMV인가', tags: ['cand', 'mvd'],
            syntax: { text: '복합이고 두 참조가 다르면 S().', refs: [['5.20.7.6', A5_20_7_6, 7919, 'is_joint']] },
            semantics: { text: 'YMode를 정하는 요소다.', refs: [['6.19.7.5', A6_19_7_5, 14692, 'is_joint']] },
            process: { text: '1이면 YMode = JOINT_NEWMV, 0이면 `compound_mode_non_joint`.', refs: [['5.20.7.6', A5_20_7_6, 7921, 'YMode']] } },
          { id: 'compound_mode_non_joint', name: 'compound_mode_non_joint', where: '`inter_block_mode_info( )`', short: '복합 YMode', tags: ['cand'],
            syntax: { text: '`is_joint` = 0이면 S() (5값).', refs: [['5.20.7.6', A5_20_7_6, 7923, 'compound_mode_non_joint'], ['9.3', 'default_compound_mode_non_joint_cdf.h', 5999, 'Default_Compound_Mode_Non_Joint_Cdf', 'av2tables']] },
            semantics: { text: 'YMode를 정하는 오프셋이다.', refs: [['6.19.7.5', A6_19_7_5, 14692, 'compound_mode_non_joint']] },
            process: { text: 'YMode = NEAR_NEARMV + 값 → NEAR_NEARMV·NEAR_NEWMV·NEW_NEARMV·GLOBAL_GLOBALMV·NEW_NEWMV.', refs: [['5.20.7.6', A5_20_7_6, 7924, 'YMode']] } },
          { id: 'single_mode', name: 'single_mode', where: '`inter_block_mode_info( )`', short: '단일 YMode', tags: ['cand'],
            syntax: { text: '단일, TIP·warp가 아니면 S() (3값, 문맥 NewMvContext).', refs: [['5.20.7.6', A5_20_7_6, 7961, 'single_mode'], ['8.3.2', A8_3_2, 27195, 'single_mode']] },
            semantics: { text: 'YMode를 정하는 오프셋이다.', refs: [['6.19.7.5', A6_19_7_5, 14692, 'single_mode']] },
            process: { text: 'YMode = NEARMV + 값 → NEARMV·GLOBALMV·NEWMV.', refs: [['5.20.7.6', A5_20_7_6, 7962, 'YMode']] } },
          { id: 'tip_pred_mode', name: 'tip_pred_mode', where: '`inter_block_mode_info( )`', short: 'TIP 블록의 YMode', tags: ['refine', 'cand'],
            syntax: { text: 'RefFrame[ 0 ] = TIP_FRAME이면 S().', refs: [['5.20.7.6', A5_20_7_6, 7941, 'tip_pred_mode']] },
            semantics: { text: 'TIP을 쓸 때 YMode를 정한다.', refs: [['6.19.7.5', A6_19_7_5, 14684, 'tip_pred_mode']] },
            process: { text: 'Tip_Pred_Index_To_Mode = { NEARMV, NEWMV }. NEWMV면 `use_amvd`를 읽을 수 있다.', refs: [['5.20.7.6', A5_20_7_6, 8209, 'Tip_Pred_Index_To_Mode']] } },
          { id: 'is_warp', name: 'is_warp', where: '`inter_block_mode_info( )`', short: 'WARPMV · WARP_NEWMV인가', tags: ['cand', 'mc'],
            syntax: { text: '단일 비 TIP이고 `allow_warpmv_mode`, Min( 폭, 높이 ) ≥ 8이면 S(). 1이면 `warp_mv`(force_integer_mv면 1로 정함).', refs: [['5.20.7.6', A5_20_7_6, 7949, 'is_warp'], ['5.20.7.6', A5_20_7_6, 7957, 'warp_mv']] },
            semantics: { text: '`is_warp`는 YMode가 WARPMV 또는 WARP_NEWMV임을, `warp_mv`는 WARPMV임을 나타낸다.', refs: [['6.19.7.5', A6_19_7_5, 14686, 'is_warp'], ['6.19.7.5', A6_19_7_5, 14688, 'warp_mv']] },
            process: { text: 'YMode = `warp_mv` ? WARPMV : WARP_NEWMV. WARPMV는 motion_mode DELTAWARP로 간다.', refs: [['5.20.7.6', A5_20_7_6, 7959, 'YMode'], ['5.20.7.14', A5_20_7_14, 8616, 'DELTAWARP']] } },
          { id: 'drl_mode', name: 'drl_mode', where: '`read_drl_idx( )`', short: '이 후보를 쓰나', tags: ['cand'],
            syntax: { text: 'has_newmv 또는 has_nearmv인 YMode에서 idx = start..m − 1마다 S(), 0이면 그 idx. m = max_drl_bits_minus_1 + 1.', refs: [['5.20.7.8', A5_20_7_8, 8281, 'drl_mode'], ['5.20.7.6', A5_20_7_6, 8028, 'has_newmv']] },
            semantics: { text: '0이면 지금 idx를 쓰고, 1이면 계속 찾는다. RefMvIdx(·0·1)가 고른 후보다.', refs: [['6.19.7.7', A6_19_7_7, 14760, 'drl_mode'], ['6.19.7.7', A6_19_7_7, 14754, 'RefMvIdx']] },
            process: { text: 'TIP·skip mode·그 밖에 따라 문맥 배열이 다르다. 고른 후보가 PredMvs가 된다.', refs: [['8.3.2', A8_3_2, 27254, 'drl_mode'], ['5.20.7.13', A5_20_7_13, 8457, 'PredMvs']] } },
          { id: 'warp_idx', name: 'warp_idx', where: '`inter_block_mode_info( )`', short: 'warp 후보 번호', tags: ['cand', 'mc'],
            syntax: { text: 'YMode = WARPMV 또는 motion_mode = DELTAWARP이면 최대 MAX_WARP_REF_CANDIDATES − 1번 S(), 0이 나오면 그 번호.', refs: [['5.20.7.6', A5_20_7_6, 8011, 'warp_idx']] },
            semantics: { text: '0이면 그 warp 후보로 warp 파라미터를 계산한다.', refs: [['6.19.7.5', A6_19_7_5, 14720, 'warp_idx']] },
            process: { text: 'RefWarpIdx로 WarpParamStack에서 시작 모델을 고른다(WARPMV 예측자, warp delta 시작값).', refs: [['5.20.7.7', A5_20_7_7, 8233, 'WarpParamStack'], ['5.20.7.13', A5_20_7_13, 8447, 'WarpParamStack']] } },
          { id: 'warpmv_with_mvd', name: 'warpmv_with_mvd', where: '`inter_block_mode_info( )`', short: 'WARPMV에 MVD', tags: ['mvd', 'mc'],
            syntax: { text: 'YMode = WARPMV이고 RefWarpIdx < 2면 S(), 아니면 0.', refs: [['5.20.7.6', A5_20_7_6, 8020, 'warpmv_with_mvd']] },
            semantics: { text: 'warp 파라미터 계산에 쓰는 MVD가 있음을 나타낸다.', refs: [['6.19.7.5', A6_19_7_5, 14722, 'warpmv_with_mvd']] },
            process: { text: '1이면 `read_mv`로 MVD를 더하고, 예측자 MV는 FrameMvPrecision으로 구한다(아니면 1/8).', refs: [['5.20.7.13', A5_20_7_13, 8448, 'warpmv_with_mvd']] } },
          { id: 'use_bawp', name: 'use_bawp', where: '`inter_block_mode_info( )`', short: '루마 BAWP', tags: ['mc'],
            syntax: { text: '단일 NEARMV·NEWMV(GLOBALMV 아님), `allow_bawp`, 스케일 아님, Min( 폭, 높이 ) ≥ 8, 스위치 프레임 아님일 때 S(). 1이면 `explicit_bawp`(·`explicit_bawp_scale`), 크로마가 있으면 `use_bawp_chroma`.', refs: [['5.20.7.6', A5_20_7_6, 7969, 'use_bawp'], ['5.20.7.6', A5_20_7_6, 7971, 'explicit_bawp'], ['5.20.7.6', A5_20_7_6, 7979, 'use_bawp_chroma']] },
            semantics: { text: '1이면 루마에 BAWP를 쓴다. `explicit_bawp` 1은 스케일을 OrderHint로, `explicit_bawp_scale`은 그 부호, `use_bawp_chroma`는 크로마 적용이다.', refs: [['6.19.7.5', A6_19_7_5, 14712, 'use_bawp'], ['6.19.7.5', A6_19_7_5, 14714, 'explicit_bawp'], ['6.19.7.5', A6_19_7_5, 14718, 'use_bawp_chroma']] },
            process: { text: '예측 뒤 7.13.3.25를 부른다. 1이면 motion_mode는 SIMPLE로만 남는다.', refs: [['7.13.3.1', A7_13_3_1, 20205, 'use_bawp'], ['5.20.7.14', A5_20_7_14, 8669, 'use_bawp']] } },
          { id: 'use_extend_warp', name: 'use_extend_warp', where: '`read_motion_mode( )`', short: 'EXTENDWARP', tags: ['mc'],
            syntax: { text: 'WARP_NEWMV이고 EXTENDWARP가 허용(WarpSampleFound[ 0 ])·켜졌으면 S(). 0이면 `use_local_warp`를 본다.', refs: [['5.20.7.14', A5_20_7_14, 8622, 'use_extend_warp']] },
            semantics: { text: '1이면 EXTENDWARP를 쓴다.', refs: [['6.19.7.13', A6_19_7_13, 14945, 'use_extend_warp']] },
            process: { text: '예측 전에 7.13.3.24가 이웃 모델을 현재 MV로 늘인다.', refs: [['7.13.3.1', A7_13_3_1, 20161, 'EXTENDWARP']] } },
          { id: 'use_local_warp', name: 'use_local_warp', where: '`read_motion_mode( )`', short: 'LOCALWARP', tags: ['mc'],
            syntax: { text: 'WARP_NEWMV(EXTEND 아님) 또는 비 warp 모드에서 LOCALWARP가 허용·켜졌으면 S().', refs: [['5.20.7.14', A5_20_7_14, 8628, 'use_local_warp']] },
            semantics: { text: '1이면 LOCALWARP를 쓴다.', refs: [['6.19.7.13', A6_19_7_13, 14947, 'use_local_warp']] },
            process: { text: '비 warp 모드에서 허용은 NEW_NEWMV 복합(두 참조 표본 있음, optical flow·REFINE_ALL 아님)뿐이다. 예측 전 7.13.3.23이 최소제곱으로 모델을 푼다.', refs: [['5.20.7.14', A5_20_7_14, 8691, 'AllowedMotionModes'], ['7.13.3.1', A7_13_3_1, 20159, 'LOCALWARP']] } },
          { id: 'inter_intra', name: 'inter_intra', where: '`read_interintra_mode( )`', short: 'inter-intra', tags: ['mc'],
            syntax: { text: 'INTERINTRA가 허용(단일, 8×8 이상 64×64 이하)·켜졌으면 S(). WARPMV는 `warp_inter_intra`(64×64 이하)를 읽는다.', refs: [['5.20.7.15', A5_20_7_15, 8738, 'inter_intra'], ['5.20.7.15', A5_20_7_15, 8732, 'warp_inter_intra']] },
            semantics: { text: '1이면 인터 예측과 인트라 예측을 섞는다.', refs: [['6.19.7.14', A6_19_7_14, 14951, 'inter_intra'], ['6.19.7.14', A6_19_7_14, 14953, 'warp_inter_intra']] },
            process: { text: 'RefFrame[ 1 ] = INTRA_FRAME, 각도 delta 0, UVMode = DC_PRED로 둔다. compute_prediction이 인트라를 먼저 예측해 섞는다.', refs: [['5.20.7.15', A5_20_7_15, 8742, 'RefFrame'], ['5.20.7.22', A5_20_7_22, 9080, 'isInterIntra']] } },
          { id: 'interintra_mode', name: 'interintra_mode', where: '`read_interintra_mode( )`', short: 'inter-intra의 인트라 모드', tags: ['mc'],
            syntax: { text: '`inter_intra` = 1이면 S() (4값). Wedge_Bits > 0이면 `wedge_interintra`(S())도.', refs: [['5.20.7.15', A5_20_7_15, 8741, 'interintra_mode'], ['5.20.7.15', A5_20_7_15, 8749, 'wedge_interintra']] },
            semantics: { text: '0 II_DC_PRED, 1 II_V_PRED, 2 II_H_PRED, 3 II_SMOOTH_PRED. `wedge_interintra` 1은 wedge 혼합, 0은 인트라 혼합이다.', refs: [['6.19.7.14', A6_19_7_14, 14964, 'II_SMOOTH_PRED'], ['6.19.7.14', A6_19_7_14, 14966, 'wedge_interintra']] },
            process: { text: '모드를 DC·V·H·SMOOTH_PRED로 바꿔 인트라 예측하고, 마스크는 wedge 또는 7.13.3.29.', refs: [['5.20.7.22', A5_20_7_22, 9087, 'mode'], ['5.20.7.22', A5_20_7_22, 9141, 'intra_mode_variant_mask']] } }
        ] },
        { title: '블록 — MV 차 부호화', items: [
          { id: 'use_amvd', name: 'use_amvd', where: '`inter_block_mode_info( )`', short: 'AMVD 쓰기', tags: ['mvd'],
            syntax: { text: 'allow_amvd_mode( YMode )(enable_adaptive_mvd이고 NEW 계열)일 때 S().', refs: [['5.20.7.6', A5_20_7_6, 7936, 'use_amvd'], ['5.20.7.6', A5_20_7_6, 8039, 'enable_adaptive_mvd']] },
            semantics: { text: 'asymmetric motion vector difference를 쓴다고 나타낸다(의미 절 표현 그대로 — 시퀀스 요소 이름은 adaptive).', refs: [['6.19.7.5', A6_19_7_5, 14690, 'use_amvd']] },
            process: { text: 'IsAdaptiveMvd = `enable_adaptive_mvd` && 이 값. MVD를 `mv_joint`·`amvd_index`로 읽고, JOINT_NEWMV면 compound_type을 AVERAGE로 둔다.', refs: [['5.20.7.6', A5_20_7_6, 8039, 'IsAdaptiveMvd'], ['5.20.7.16', A5_20_7_16, 8765, 'use_amvd']] } },
          { id: 'use_most_probable_precision', name: 'use_most_probable_precision', where: '`inter_block_mode_info( )`', short: '프레임 기본 정밀도 쓰기', tags: ['mvd'],
            syntax: { text: 'IsAdaptiveMvd가 아니고 `enable_flex_mvres`·UsePerBlockMvPrecision이며 has_newmv면 S(). 그 밖은 1로 둔다.', refs: [['5.20.7.6', A5_20_7_6, 8045, 'use_most_probable_precision']] },
            semantics: { text: '1이면 프레임 정밀도를, 0이면 `pb_mv_precision`을 읽어 정밀도를 정한다.', refs: [['6.19.7.5', A6_19_7_5, 14726, 'use_most_probable_precision']] },
            process: { text: '1이면 MvPrecision = FrameMvPrecision.', refs: [['5.20.7.6', A5_20_7_6, 7894, 'MvPrecision']] } },
          { id: 'pb_mv_precision', name: 'pb_mv_precision', where: '`inter_block_mode_info( )`', short: '블록 정밀도', tags: ['mvd'],
            syntax: { text: '`use_most_probable_precision` = 0이면 S() (3값, CDF는 FrameMvPrecision − HALF_PEL로 고름).', refs: [['5.20.7.6', A5_20_7_6, 8049, 'pb_mv_precision'], ['8.3.2', A8_3_2, 27208, 'pb_mv_precision']] },
            semantics: { text: 'MV 정밀도를 계산하는 데 쓴다.', refs: [['6.19.7.5', A6_19_7_5, 14726, 'pb_mv_precision']] },
            process: { text: 'adjustedPrecision = Max( ONE_PEL, FrameMvPrecision − 2 ) − 값, TWO_PEL 이하면 1을 더 빼 MvPrecision.', refs: [['5.20.7.6', A5_20_7_6, 8050, 'adjustedPrecision'], ['5.20.7.6', A5_20_7_6, 8054, 'MvPrecision']] } },
          { id: 'jmvd_scale_mode', name: 'jmvd_scale_mode', where: '`inter_block_mode_info( )`', short: 'JOINT MVD 늘이기', tags: ['mvd'],
            syntax: { text: 'YMode = JOINT_NEWMV면 S() — AMVD면 3값, 아니면 5값.', refs: [['5.20.7.6', A5_20_7_6, 8025, 'jmvd_scale_mode'], ['8.3.2', A8_3_2, 27219, 'jmvd_scale_mode']] },
            semantics: { text: 'joint 모드에서 MV를 늘이는 데 쓰는 값이다.', refs: [['6.19.7.5', A6_19_7_5, 14724, 'jmvd_scale_mode']] },
            process: { text: '투영한 MVD에 AMVD면 1: ×2, 2: /2(두 성분), 아니면 ( 값 − 1 ) & 1 성분에 1·2: ×2, 3·4: /2. 0이면 `cwp_idx`를 읽을 수 있다.', refs: [['5.20.7.13', A5_20_7_13, 8508, 'jmvd_scale_mode'], ['5.20.7.13', A5_20_7_13, 8515, 'jmvd_scale_mode'], ['5.20.7.6', A5_20_7_6, 8080, 'jmvd_scale_mode']] } },
          { id: 'shell_set', name: 'shell_set', where: '`read_mv( )`', short: '클래스 앞·뒤 묶음', tags: ['mvd'],
            syntax: { text: 'AMVD가 아니면 MVD마다 먼저 S().', refs: [['5.20.7.20', A5_20_7_20, 8962, 'shell_set']] },
            semantics: { text: '`shell_class`·`joint_shell_last_two_classes`와 함께 MVD의 클래스를 정한다. 클래스가 높을수록 큰 변화다.', refs: [['6.19.7.18', A6_19_7_18, 15048, 'shell_set']] },
            process: { text: '1이면 shellClass에 ( 11 + MvPrecision ) >> 1을 더한다.', refs: [['5.20.7.20', A5_20_7_20, 8966, 'shellClass']] } },
          { id: 'shell_class', name: 'shell_class', where: '`read_mv( )`', short: 'MVD 크기 클래스', tags: ['mvd'],
            syntax: { text: '`shell_set` 다음 S(). CDF는 MvPrecision·`shell_set`마다 따로다. 1/8 정밀도에서 `shell_set` 1·값 7이면 `joint_shell_last_two_classes`(S())를 더 읽는다.', refs: [['5.20.7.20', A5_20_7_20, 8963, 'shell_class'], ['5.20.7.20', A5_20_7_20, 8968, 'joint_shell_last_two_classes'], ['8.3.2', A8_3_2, 27462, 'shell_class']] },
            semantics: { text: 'MVD 클래스를 정한다(`shell_set`과 함께).', refs: [['6.19.7.18', A6_19_7_18, 15048, 'shell_class']] },
            process: { text: 'shellClassBaseIndex = class 0이면 0, 아니면 1 << class. shellIndex = 기준 + offset.', refs: [['5.20.7.20', A5_20_7_20, 8995, 'shellClassBaseIndex'], ['5.20.7.20', A5_20_7_20, 8996, 'shellIndex']] } },
          { id: 'shell_offset_other_class', name: 'shell_offset_other_class', where: '`read_mv( )`', short: '클래스 안 위치', tags: ['mvd'],
            syntax: { text: '클래스 0·1은 `shell_offset_low_class`(S()), 2는 `shell_offset_class2`(S()) + `shell_offset_class2_high`(L(1)) 최대 2번, 3 이상은 class개 비트를 이것(S())으로 낮은 비트부터.', refs: [['5.20.7.20', A5_20_7_20, 8974, 'shell_offset_low_class'], ['5.20.7.20', A5_20_7_20, 8982, 'shell_offset_class2_high'], ['5.20.7.20', A5_20_7_20, 8991, 'shell_offset_other_class']] },
            semantics: { text: '각각 해당 클래스에서 shellClassOffset을 계산한다.', refs: [['6.19.7.18', A6_19_7_18, 15054, 'shell_offset_other_class'], ['6.19.7.18', A6_19_7_18, 15050, 'shell_offset_low_class']] },
            process: { text: 'shellClassOffset |= 비트 << i.', refs: [['5.20.7.20', A5_20_7_20, 8992, 'shellClassOffset']] } },
          { id: 'col_mv_greater', name: 'col_mv_greater', where: '`read_mv( )`', short: '작은 성분 col 단항', tags: ['mvd'],
            syntax: { text: 'shellIndex > 1이면 최대 Min( maximumPairIndex, 2 )번 S(). 최대값에 닿고 maximumPairIndex > 2면 `col_remainder` NS( maximumPairIndex − 1 ).', refs: [['5.20.7.20', A5_20_7_20, 9003, 'col_mv_greater'], ['5.20.7.20', A5_20_7_20, 9012, 'col_remainder']] },
            semantics: { text: '변수 col의 절삭 단항 부호의 일부다. `col_remainder`는 단항이 최대일 때 col을 늘린다.', refs: [['6.19.7.18', A6_19_7_18, 15056, 'col_mv_greater'], ['6.19.7.18', A6_19_7_18, 15058, 'col_remainder']] },
            process: { text: 'maximumPairIndex = shellIndex >> 1, col은 0..maximumPairIndex.', refs: [['5.20.7.20', A5_20_7_20, 8999, 'maximumPairIndex']] } },
          { id: 'col_mv_index', name: 'col_mv_index', where: '`read_mv( )`', short: '어느 성분이 col인가', tags: ['mvd'],
            syntax: { text: 'col = maximumPairIndex이고 shellIndex가 짝수(두 성분이 같음)가 아니면 S().', refs: [['5.20.7.20', A5_20_7_20, 9021, 'col_mv_index'], ['5.20.7.20', A5_20_7_20, 9016, 'skipCodingColBit']] },
            semantics: { text: '합을 아는 상태에서 어느 성분을 계산할지 정한다. 다른 성분은 col이 된다.', refs: [['6.19.7.18', A6_19_7_18, 15062, 'col_mv_index']] },
            process: { text: '0이면 diffMv[ 1 ] = col, 1이면 shellIndex − col. diffMv[ 0 ] = shellIndex − diffMv[ 1 ]. 둘 다 ( 6 − MvPrecision )만큼 민다.', refs: [['5.20.7.20', A5_20_7_20, 9028, 'diffMv'], ['5.20.7.20', A5_20_7_20, 9030, 'diffMv']] } },
          { id: 'mv_sign', name: 'mv_sign', where: '`assign_mv( )`', short: 'MVD 성분 부호', tags: ['mvd'],
            syntax: { text: '읽은 MVD의 0 아닌 성분마다 L(1). 부호 유도가 허용되면 마지막 0 아닌 성분은 읽지 않는다.', refs: [['5.20.7.13', A5_20_7_13, 8496, 'mv_sign'], ['5.20.7.13', A5_20_7_13, 8494, 'mv_sign']] },
            semantics: { text: '0이면 양수, 1이면 음수다.', refs: [['6.19.7.12', A6_19_7_12, 14815, 'mv_sign']] },
            process: { text: '부호를 붙인 diffMvs를 PredMvs에 더해 BlockMvs를 만든다(넘치면 mv_clamp_to_integer).', refs: [['5.20.7.13', A5_20_7_13, 8532, 'PredMvs']] } },
          { id: 'mv_joint', name: 'mv_joint', where: '`read_mv( )`', short: 'AMVD의 0 아닌 성분', tags: ['mvd'],
            syntax: { text: 'IsAdaptiveMvd일 때 S().', refs: [['5.20.7.20', A5_20_7_20, 8954, 'mv_joint']] },
            semantics: { text: '0 MV_JOINT_ZERO, 1 HNZVZ(열만), 2 HZVNZ(행만), 3 HNZVNZ(둘 다).', refs: [['6.19.7.18', A6_19_7_18, 15044, 'MV_JOINT_HNZVNZ']] },
            process: { text: '0 아닌 성분마다 `read_mv_component`.', refs: [['5.20.7.20', A5_20_7_20, 8959, 'diffMv']] } },
          { id: 'amvd_index', name: 'amvd_index', where: '`read_mv_component( )`', short: 'AMVD 크기 번호', tags: ['mvd'],
            syntax: { text: 'S() (MAX_AMVD_INDEX = 8값).', refs: [['5.20.7.21', A5_20_7_21, 9042, 'amvd_index'], ['3', A3, 707, 'MAX_AMVD_INDEX']] },
            semantics: { text: '표에서 MVD 크기를 찾는 번호다.', refs: [['6.19.7.19', A6_19_7_19, 15066, 'amvd_index']] },
            process: { text: 'Amvd_Index_To_Mvd = { 2, 4, 6, 8, 16, 32, 64, 128 } — 1/8 단위 그대로 쓴다.', refs: [['5.20.7.21', A5_20_7_21, 9043, 'Amvd_Index_To_Mvd'], ['5.20.7.21', A5_20_7_21, 9050, 'Amvd_Index_To_Mvd']] } },
          { id: 'warp_delta_param_low', name: 'warp_delta_param_low', where: '`read_warp_delta( )`', short: 'warp 파라미터 차', tags: ['mvd', 'mc'],
            syntax: { text: 'WARP_NEWMV이고 후보 0번(또는 6-파라미터 1번)이면 `warp_delta_precision`(S()) 뒤 파라미터마다 S(). 정밀 모드에서 최대값(7)이면 `warp_delta_param_high`, 0이 아니면 `warp_delta_param_sign`.', refs: [['5.20.7.7', A5_20_7_7, 8237, 'warp_delta_precision'], ['5.20.7.7', A5_20_7_7, 8260, 'warp_delta_param_low'], ['5.20.7.7', A5_20_7_7, 8263, 'warp_delta_param_high']] },
            semantics: { text: '예측값에 대한 오프셋으로 warp 파라미터를 계산한다. `warp_delta_precision` 1은 높은 정밀도다.', refs: [['6.19.7.6', A6_19_7_6, 14750, 'warp_delta_param_low'], ['6.19.7.6', A6_19_7_6, 14748, 'warp_delta_precision']] },
            process: { text: '값 << ( WARP_DELTA_STEP_BITS + 1 − highPrec )를 더하고, reduce_warp_model·get_warp_translation으로 LocalWarpParams[ 0 ]을 만든다.', refs: [['5.20.7.7', A5_20_7_7, 8272, 'WARP_DELTA_STEP_BITS'], ['5.20.7.7', A5_20_7_7, 8250, 'LocalWarpParams']] } }
        ] },
        { title: '블록 — 복합 합성 · 보정 · 필터', items: [
          { id: 'use_optflow', name: 'use_optflow', where: '`inter_block_mode_info( )`', short: 'optical flow', tags: ['refine'],
            syntax: { text: 'REFINE_SWITCHABLE이고 opfl_allowed_for_refs, 8×8 이상, GLOBAL_GLOBALMV 아닌 복합이면 S(). REFINE_ALL이면 조건이 맞을 때 1로 정한다.', refs: [['5.20.7.6', A5_20_7_6, 7931, 'use_optflow'], ['5.20.7.6', A5_20_7_6, 8098, 'use_optflow']] },
            semantics: { text: '이 블록에 optical flow를 쓴다.', refs: [['6.19.7.5', A6_19_7_5, 14710, 'use_optflow']] },
            process: { text: 'LumaUseOptflowRefinement가 되어 7.13.3.8로 예측한다. has_second_drl을 끄고, compound_type을 AVERAGE로 두며 보간을 EIGHTTAP_SHARP로 고정한다.', refs: [['7.13.3.1', A7_13_3_1, 20126, 'LumaUseOptflowRefinement'], ['5.20.7.6', A5_20_7_6, 8078, 'use_optflow'], ['5.20.7.16', A5_20_7_16, 8764, 'use_optflow']] } },
          { id: 'use_refinemv', name: 'use_refinemv', where: '`read_refinemv( )`', short: 'refine MV', tags: ['refine'],
            syntax: { text: '`enable_refinemv`, 복합, 폭 또는 높이 ≥ 16, 둘 다 ≥ 8, 허용 모드·참조일 때 — switchable이면 S(), 아니면 1.', refs: [['5.20.7.17', A5_20_7_17, 8818, 'use_refinemv'], ['5.20.7.17', A5_20_7_17, 8820, 'use_refinemv']] },
            semantics: { text: '이 블록에 MV refinement를 쓴다. DecidedAgainstRefinemv는 1로 읽혔다가 복합 가중과 맞지 않아 지운 경우로, refine은 안 하지만 다른 보간 필터를 쓴다.', refs: [['6.19.7.16', A6_19_7_16, 14994, 'use_refinemv'], ['6.19.7.16', A6_19_7_16, 14996, 'DecidedAgainstRefinemv']] },
            process: { text: '1이면 7.13.3.3으로 16×16 이하 단위 탐색. switchable이면 compound_type이 AVERAGE로 정해진다.', refs: [['7.13.3.1', A7_13_3_1, 20182, 'useOptflowRefinement'], ['5.20.7.16', A5_20_7_16, 8766, 'use_refinemv']] } },
          { id: 'comp_group_idx', name: 'comp_group_idx', where: '`read_compound_type( )`', short: '마스크 복합인가', tags: ['mc'],
            syntax: { text: 'AVERAGE로 정해지는 경우(skip mode, optical flow, AMVD JOINT, switchable refine)가 아니고 복합, `enable_masked_compound`, 얇은 블록 아님이면 S().', refs: [['5.20.7.16', A5_20_7_16, 8773, 'comp_group_idx']] },
            semantics: { text: '0이면 `compound_type`이 없고 평균, 1이면 `compound_type`이 있다.', refs: [['6.19.7.15', A6_19_7_15, 14970, 'comp_group_idx']] },
            process: { text: '1인데 `use_refinemv`가 1이면 DecidedAgainstRefinemv = 1, `use_refinemv` = 0.', refs: [['5.20.7.16', A5_20_7_16, 8775, 'DecidedAgainstRefinemv']] } },
          { id: 'compound_type', name: 'compound_type', where: '`read_compound_type( )`', short: '두 예측 섞는 방식', tags: ['mc'],
            syntax: { text: '`comp_group_idx` = 1이고 Wedge_Bits > 0이면 S(), Wedge_Bits 0이면 COMPOUND_DIFFWTD. WEDGE면 `read_wedge_mode` + `wedge_sign`(L(1)), DIFFWTD면 `mask_type`(L(1)).', refs: [['5.20.7.16', A5_20_7_16, 8785, 'compound_type'], ['5.20.7.16', A5_20_7_16, 8790, 'wedge_sign'], ['5.20.7.16', A5_20_7_16, 8792, 'mask_type']] },
            semantics: { text: '0 COMPOUND_WEDGE, 1 COMPOUND_DIFFWTD, 2 COMPOUND_AVERAGE, 3 COMPOUND_INTRA — 뒤 둘은 다른 요소에서 추론한다. `mask_type` 0 UNIFORM_45, 1 UNIFORM_45_INV.', refs: [['6.19.7.15', A6_19_7_15, 14979, 'COMPOUND_INTRA'], ['6.19.7.15', A6_19_7_15, 14990, 'UNIFORM_45_INV']] },
            process: { text: 'predict_subblock이 루마에서 wedge·차이 마스크를 만들고 mask blend로 섞는다. inter-intra 블록은 WEDGE 또는 INTRA로 정한다.', refs: [['7.13.3.14', A7_13_3_14, 20999, 'COMPOUND_DIFFWTD'], ['5.20.7.16', A5_20_7_16, 8796, 'compound_type']] } },
          { id: 'wedge_angle', name: 'wedge_angle', where: '`read_wedge_mode( )`', short: 'wedge 각도', tags: ['mc'],
            syntax: { text: '`wedge_quad`(S(), 4값) 뒤 S() (5값). wedgeAngle ≥ 10 또는 WEDGE_0·WEDGE_90이면 `wedge_dist2`(거리 1..3), 아니면 `wedge_dist1`(0..3).', refs: [['5.20.7.18', A5_20_7_18, 8867, 'wedge_angle'], ['5.20.7.18', A5_20_7_18, 8872, 'wedge_dist2'], ['9.3', 'default_wedge_angle_cdf.h', 9362, 'Default_Wedge_Angle_Cdf', 'av2tables']] },
            semantics: { text: '`wedge_quad`·`wedge_angle`이 각도를, dist1은 거리 0이 되는 각도의 거리, dist2는 거리 0이 없는 각도의 거리다. wedgeAngle 0..19는 WEDGE_0..WEDGE_346.', refs: [['6.19.7.17', A6_19_7_17, 15000, 'wedge_angle'], ['6.19.7.17', A6_19_7_17, 15004, 'wedge_dist2'], ['6.19.7.17', A6_19_7_17, 15031, 'WEDGE_346']] },
            process: { text: 'WedgeIndex = Wedge_Angle_Dist_2_Index[ wedgeAngle ][ wedgeDist ] → Wedge_Codebook으로 마스크 위치.', refs: [['5.20.7.18', A5_20_7_18, 8878, 'WedgeIndex'], ['7.13.3.27', A7_13_3_27, 22225, 'xoff']] } },
          { id: 'cwp_idx', name: 'cwp_idx', where: '`inter_block_mode_info( )`', short: '복합 가중치 번호', tags: ['mc'],
            syntax: { text: '`enable_cwp`, 복합, refine·optical flow 아님, AVERAGE, SIMPLE, NEAR_NEARMV 또는 `jmvd_scale_mode` 0 JOINT_NEWMV면 최대 MAX_CWP_NUM − 1번 S().', refs: [['5.20.7.6', A5_20_7_6, 8082, 'cwp_idx']] },
            semantics: { text: '복합 가중 인자를 계산하는 데 쓴다.', refs: [['6.19.7.5', A6_19_7_5, 14730, 'cwp_idx']] },
            process: { text: 'CwpIdx = Cwp_Weighting_Factor[ is_same_side( ) ][ idx ]. CWP_EQUAL(8)이 아니면 REFINE_ALL optical flow가 켜지지 않는다.', refs: [['5.20.7.6', A5_20_7_6, 8087, 'CwpIdx'], ['5.20.7.6', A5_20_7_6, 8095, 'CwpIdx']] } },
          { id: 'interp_filter', name: 'interp_filter', where: '`inter_block_mode_info( )`', short: '블록 보간 필터', tags: ['mc'],
            syntax: { text: 'SHARP로 고정되는 경우가 아니고 프레임이 SWITCHABLE이며 needs_interp_filter면 S() (INTERP_FILTERS = 3값). 아니면 EIGHTTAP 또는 프레임 값.', refs: [['5.20.7.6', A5_20_7_6, 8105, 'interp_filter'], ['3', A3, 662, 'INTERP_FILTERS']] },
            semantics: { text: '인터 예측에 쓰는 필터 종류로 `interpolation_filter`와 같은 해석이다.', refs: [['6.19.7.5', A6_19_7_5, 14732, 'interp_filter']] },
            process: { text: 'InterpFilters에 저장되어 BlockInterp가 되고 7.13.3.18의 Subpel_Filters 종류를 고른다.', refs: [['7.13.3.1', A7_13_3_1, 20097, 'BlockInterp'], ['7.13.3.14', A7_13_3_14, 20977, 'interp']] } }
        ] },
        { title: '유도 변수', items: [
          { id: 'YMode', name: 'YMode', kind: 'var', where: '인터 14..24', short: '블록의 인터 모드', tags: ['cand'],
            derive: { text: 'skip mode면 NEAR_NEARMV, 세그먼트 SKIP·GLOBALMV면 GLOBALMV, 그 밖은 모드 구문 + 오프셋.', refs: [['5.20.7.6', A5_20_7_6, 7904, 'YMode'], ['5.20.7.6', A5_20_7_6, 7908, 'YMode']] },
            semantics: { text: '인트라 모드가 0..13이라 인터 값은 14부터다.', refs: [['6.19.7.5', A6_19_7_5, 14708, 'YMode']] },
            process: { text: 'get_mode가 리스트별 NEARMV·NEWMV·GLOBALMV로 풀고, 문맥·후보·보정 조건 곳곳에서 본다.', refs: [['5.20.7.19', A5_20_7_19, 8922, 'NEAR_NEARMV']] } },
          { id: 'RefFrame', name: 'RefFrame', kind: 'var', where: '`read_ref_frames( )`', short: '블록의 참조 두 칸', tags: ['motion'],
            derive: { text: 'skip mode 쌍, TIP_FRAME, 세그먼트의 SkipSegFrame, 또는 `single_ref`·`comp_ref`로 정한다.', refs: [['5.20.7.10', A5_20_7_10, 8330, 'RefFrame'], ['5.20.7.10', A5_20_7_10, 8341, 'RefFrame']] },
            semantics: { text: '[ 0 ]: 0..6 참조, 7 TIP_FRAME, 8 INTRA_FRAME. [ 1 ]: −1 NONE(단일), 8 INTRA_FRAME(inter-intra), 0..6 복합.', refs: [['6.19.7.9', A6_19_7_9, 14787, 'TIP_FRAME'], ['6.19.7.9', A6_19_7_9, 14796, 'NONE']] },
            process: { text: '블록 예측은 ref_frame_idx[ RefFrame ]의 FrameStore를 쓴다.', refs: [['7.13.3.14', A7_13_3_14, 20932, 'refIdx']] } },
          { id: 'RefStackMv', name: 'RefStackMv', kind: 'var', where: '7.12.2', short: 'MV 후보 목록', tags: ['cand'],
            derive: { text: 'find_mv_stack이 [ idx ][ list ][ comp ]로 최대 6개를 만든다. comp 0은 y, 1은 x.', refs: [['7.12.2', A7_12_2, 17626, 'RefStackMv']] },
            semantics: { text: 'RefMvIdx가 이 목록의 후보를 가리킨다.', refs: [['6.19.7.7', A6_19_7_7, 14754, 'RefMvIdx']] },
            process: { text: 'assign_mv의 예측자, skip mode의 CwpIdx(RefStackCwp), EXTENDWARP의 이웃 위치(RefStackRowOffset)에 쓰인다.', refs: [['5.20.7.13', A5_20_7_13, 8457, 'PredMvs'], ['7.13.3.24', A7_13_3_24, 21868, 'RefStackRowOffset']] } },
          { id: 'WeightStack', name: 'WeightStack', kind: 'var', where: '7.12.2', short: '후보 가중치', tags: ['cand'],
            derive: { text: '공간 후보는 1(왼쪽 위 모서리·세 번째 열은 0), 시간 후보는 단일 2(거리 ≤ 2)·1, 복합 1. 같은 MV면 더한다.', refs: [['7.12.2.6', A7_12_2_6, 17954, 'weight'], ['7.12.2.8', A7_12_2_8, 18034, 'weight'], ['7.12.2.12', A7_12_2_12, 18176, 'WeightStack']] },
            semantics: { text: '정렬 과정이 가장 큰 가중치 항목을 맨 앞으로 옮긴다.', refs: [['7.12.2.19', A7_12_2_19, 18551, 'maxWeight']] },
            process: { text: 'useSort일 때만 쓰인다.', refs: [['7.12.2', A7_12_2, 17701, 'useSort']] } },
          { id: 'MvPrecision', name: 'MvPrecision', kind: 'var', where: '`inter_block_mode_info( )`', short: '블록 MV 정밀도', tags: ['mvd', 'motion'],
            derive: { text: 'AMVD·most probable이면 FrameMvPrecision, 아니면 `pb_mv_precision`으로 낮춘 값.', refs: [['5.20.7.6', A5_20_7_6, 7894, 'MvPrecision'], ['5.20.7.6', A5_20_7_6, 8054, 'MvPrecision']] },
            semantics: { text: 'FrameMvPrecision과 같은 이름 표(0 EIGHT_PEL .. 6 EIGHTH_PEL)를 쓴다.', refs: [['6.17.2', A6_17_2, 13305, 'MV_PRECISION_EIGHT_PEL']] },
            process: { text: 'MVD 시프트, shell 클래스 경계, 예측자 낮춤, 부호 유도 조건에 쓰인다.', refs: [['5.20.7.20', A5_20_7_20, 9029, 'shift'], ['5.20.7.13', A5_20_7_13, 8460, 'MvPrecision']] } },
          { id: 'BlockMvs', name: 'BlockMvs', kind: 'var', where: '`assign_mv( )`', short: '블록의 최종 MV', tags: ['motion'],
            derive: { text: 'PredMvs + diffMvs(JOINT는 다른 쪽에 projMv), 넘치면 정수 위치로 자름.', refs: [['5.20.7.13', A5_20_7_13, 8532, 'PredMvs'], ['5.20.7.13', A5_20_7_13, 8598, 'MV_LOW']] },
            semantics: { text: 'MVD를 PredMvs에 더해 BlockMvs를 만든다.', refs: [['6.19.7.18', A6_19_7_18, 15046, 'BlockMvs']] },
            process: { text: 'Mvs에 저장되어 예측·저장·은행·warp 평행 이동에 쓰인다.', refs: [['5.20.4.1', A5_20_4_1, 6549, 'update_ref_mv_bank'], ['7.13.3.23', A7_13_3_23, 21824, 'BlockMvs']] } },
          { id: 'CwpIdx', name: 'CwpIdx', kind: 'var', where: '`inter_block_mode_info( )`', short: '복합 가중치(16 중)', tags: ['mc'],
            derive: { text: '기본 CWP_EQUAL(8). skip mode는 후보의 RefStackCwp, `cwp_idx`면 Cwp_Weighting_Factor.', refs: [['5.20.7.6', A5_20_7_6, 8072, 'CwpIdx'], ['5.20.7.6', A5_20_7_6, 8075, 'CwpIdx']] },
            semantics: { text: 'CWP_EQUAL = 8은 두 참조를 같게 섞는 값이다.', refs: [['3', A3, 580, 'CWP_EQUAL']] },
            process: { text: 'cwpWeight로 평균 복합에 쓰이고 은행에도 함께 저장된다.', refs: [['7.13.3.14', A7_13_3_14, 21005, 'cwpWeight'], ['5.20.4.1', A5_20_4_1, 6549, 'update_ref_mv_bank']] } },
          { id: 'LocalWarpParams', name: 'LocalWarpParams', kind: 'var', where: '7.13.3.23 · 7.13.3.24 · 5.20.7.7', short: '블록 warp 모델', tags: ['mc'],
            derive: { text: 'LOCALWARP는 최소제곱, EXTENDWARP는 이웃 모델 연장, DELTAWARP는 후보 + delta. 모두 reduce_warp_model 뒤 get_warp_translation으로 평행 이동을 붙인다.', refs: [['7.13.3.23', A7_13_3_23, 21799, 'LocalWarpParams'], ['7.13.3.24', A7_13_3_24, 21928, 'LocalWarpParams'], ['5.20.7.7', A5_20_7_7, 8250, 'LocalWarpParams']] },
            semantics: { text: '6개 값: [ 0 ]·[ 1 ] 평행 이동, [ 2 ]..[ 5 ] 행렬(2^16 = 1).', refs: [['7.13.3.19', A7_13_3_19, 21406, 'dstX']] },
            process: { text: 'block warp 예측, SubMvs, 저장, warp 은행 갱신에 쓰인다.', refs: [['7.13.3.14', A7_13_3_14, 20944, 'params'], ['5.20.4.1', A5_20_4_1, 6543, 'update_warp_param_bank']] } },
          { id: 'GlobalMvs', name: 'GlobalMvs', kind: 'var', where: '7.12.2.1', short: '전역 MV 후보', tags: ['cand'],
            derive: { text: '참조가 INTRA·TIP이 아니면 gm_params로 블록 가운데를 옮긴 MV(FrameMvPrecision).', refs: [['7.12.2.1', A7_12_2_1, 17718, 'gm_params'], ['7.12.2.2', A7_12_2_2, 17736, 'x']] },
            semantics: { text: 'global motion을 나타내는 블록 MV다.', refs: [['7.12.2.1', A7_12_2_1, 17712, 'mv']] },
            process: { text: 'GLOBALMV의 예측자, MV stack의 extra search 후보, 이웃 GLOBALMV 블록의 MV 대신 쓰인다.', refs: [['5.20.7.13', A5_20_7_13, 8444, 'GlobalMvs'], ['7.12.2.13', A7_12_2_13, 18216, 'GlobalMvs']] } },
          { id: 'ClosestPast', name: 'ClosestPast', kind: 'var', where: '7.8 · 7.9.1', short: 'TIP·skip의 과거 참조', tags: ['temporal', 'refine'],
            derive: { text: '7.8이 가장 가까운 과거 참조로 정하고, TIP을 쓰면 7.9.1이 TIP 쌍으로 다시 정한다(ClosestFuture도).', refs: [['7.8', A7_8, 16284, 'ClosestPast'], ['7.9.1', A7_9_1, 16452, 'ClosestPast']] },
            semantics: { text: 'TIP의 두 참조와 거리(get_tip_offsets)를 정한다.', refs: [['7.22', A7_22, 26313, 'ClosestPast']] },
            process: { text: 'TIP 블록의 refFrames, skip mode 쌍, TIP 이웃 후보 판정에 쓰인다.', refs: [['7.13.3.1', A7_13_3_1, 20087, 'refFrames'], ['5.20.7.10', A5_20_7_10, 8354, 'ClosestPast']] } },
          { id: 'MotionFieldMvs', name: 'MotionFieldMvs', kind: 'var', where: '7.9 · 7.10', short: '투영된 움직임 필드', tags: ['temporal'],
            derive: { text: '7.9.3이 8×8 칸마다 MV와 MotionFieldOffset을 적는다(TIP이면 7.10이 다시 늘임).', refs: [['7.9.3', A7_9_3, 16865, 'MotionFieldMvs'], ['7.10.2', A7_10_2, 17145, 'MotionFieldMvs']] },
            semantics: { text: '참조 프레임의 저장 MV와 프레임 거리로 추정한 움직임 필드다.', refs: [['7.9.1', A7_9_1, 16320, 'motion']] },
            process: { text: '시간 후보(get_motion_field_mv)와 TIP 후보(get_tip_cand)에 쓰인다.', refs: [['7.12.2.8', A7_12_2_8, 18076, 'MotionFieldMvs'], ['7.22', A7_22, 26296, 'pastOffset']] } },
          { id: 'IsAdaptiveMvd', name: 'IsAdaptiveMvd', kind: 'var', where: '`inter_block_mode_info( )`', short: 'AMVD 블록', tags: ['mvd'],
            derive: { text: '`enable_adaptive_mvd` && `use_amvd`.', refs: [['5.20.7.6', A5_20_7_6, 8039, 'IsAdaptiveMvd']] },
            semantics: { text: '1이면 `read_mv`가 AMVD 갈래로 간다.', refs: [['5.20.7.20', A5_20_7_20, 8953, 'IsAdaptiveMvd']] },
            process: { text: '예측자 낮춤·부호 유도를 하지 않는다.', refs: [['5.20.7.13', A5_20_7_13, 8461, 'IsAdaptiveMvd'], ['5.20.7.13', A5_20_7_13, 8557, 'IsAdaptiveMvd']] } }
        ] }
      ]
    },

    vvcmap: {
      lead: '행마다 AV2 조문과 VVC 조문을 맞대어 적었습니다. 근거 칩 머리의 이름(AV2·VVC·ECM)으로 어느 문서의 조문인지 구분합니다. 대응이 없으면 "대응 없음"으로 적었고, "VVC 카드 →"는 VVC 인터 카드의 그 툴 칸으로 갑니다. AV2 MV는 1/8, VVC MV는 1/16 샘플 단위입니다.',
      vvcHref: '../vvc/inter.html',
      rows: [
        { aspect: '참조 체계', self: '참조 슬롯을 거리·양자화 점수로 줄 세운 한 목록(0..6, 최대 7개). 단일은 `single_ref`, 복합은 `comp_ref`로 이 목록에서 하나·둘을 고른다(같은 참조 두 번 가능).', vvc: '두 참조 리스트 RefPicList[ 0 ]·[ 1 ]을 슬라이스마다 만들고 `ref_idx_lX`로 고르며 `inter_pred_idc`가 L0·L1·양방향을 정한다.', anchor: 't-rpl',
          refs: [['7.7', A7_7, 16212, 'NumTotalRefs'], ['5.20.7.11', A5_20_7_11, 8384, 'comp_ref']], vvcRefs: [['7.4.12.5', V7_4_12_5, 14280, 'inter', 'vvc'], ['7.3.11.5', V7_3_11_5, 7762, 'sh_slice_type', 'vvc']] },
        { aspect: 'MV 단위 · 범위', self: '1/8 샘플, 성분은 −2^16 < v < 2^16(±8192 샘플).', vvc: '1/16 샘플, −2^17..2^17 − 1(±8192 샘플). 크로마는 1/32.', anchor: 't-mv',
          refs: [['3', A3, 752, 'MV_LOW'], ['3', A3, 754, 'MV_UPP']], vvcRefs: [['8.5.2.1', V8_5_2_1, 18885, 'mvL0', 'vvc'], ['8.5.2.1', V8_5_2_1, 18927, 'uLX', 'vvc']] },
        { aspect: 'MV 정밀도 선택 (AMVR 대응)', self: '프레임 기본 1·1/2·1/4·1/8 + NEWMV 계열 블록의 `pb_mv_precision`(프레임 1/8이면 1/2·1·4, 1/4·1/2면 1·4·8 샘플). 1/2보다 거칠면 예측자도 낮춘다. 보간 필터는 정밀도와 무관하다.', vvc: 'AMVR: `amvr_flag`·`amvr_precision_idx`로 AmvrShift — 일반 1/4·1/2·1·4, affine 1/4·1/16·1, IBC 1·4. 예측자도 반올림하고 1/2이면 대체 보간 필터.', anchor: 't-amvr',
          refs: [['5.20.7.6', A5_20_7_6, 8050, 'adjustedPrecision'], ['5.18.2', A5_18_2, 3694, 'FrameMvPrecision']], vvcRefs: [['7.4.12.5', V7_4_12_5, 14412, 'AmvrShift', 'vvc'], ['8.5.2.1', V8_5_2_1, 18939, 'hpelIfIdx', 'vvc']] },
        { aspect: '후보 목록 구조', self: '한 목록 RefStackMv(최대 6) + DRL 번호(`drl_mode` 단항). YMode가 후보를 그대로(NEAR)·MVD 더해(NEW)·전역(GLOBAL) 쓸지 정한다. NEAR_NEARMV·NEAR_NEWMV는 참조마다 단일 목록 둘.', vvc: 'merge 목록(최대 6, `merge_idx`)과 AMVP 예측자 2개(`mvp_lX_flag`)의 두 갈래.', anchor: 't-merge',
          refs: [['5.20.7.8', A5_20_7_8, 8281, 'drl_mode'], ['5.20.7.6', A5_20_7_6, 8175, 'NEAR_NEARMV']], vvcRefs: [['8.5.2.2', V8_5_2_2, 19005, 'mergeCandList', 'vvc'], ['8.5.2.8', V8_5_2_8, 19559, 'mvp_lX_flag', 'vvc']] },
        { aspect: '공간 후보 위치', self: '4×4 단위 일곱 곳 + 왼쪽 세 번째 열 둘: 왼쪽 맨 아래 → 위 맨 오른쪽 → 왼쪽 맨 위 → 위 맨 왼쪽 → 왼쪽 아래 → 오른쪽 위 → 왼쪽 위 모서리. superblock 위 경계면 짝수 열로 맞춘다. 같은 MV는 가중치를 더하고 가장 무거운 하나를 맨 앞으로.', vvc: 'merge: B1 → A1 → B0 → A0 → B2 다섯 곳, 정해진 짝만 비교해 같은 움직임을 빼고 순서는 고정.', anchor: 't-merge',
          refs: [['7.12.2', A7_12_2, 17690, 'bh4'], ['7.12.2.6', A7_12_2_6, 17944, 'isSbBorder'], ['7.12.2.19', A7_12_2_19, 18559, 'maxWeightIdx']], vvcRefs: [['8.5.2.2', V8_5_2_2, 19005, 'mergeCandList', 'vvc'], ['8.5.2.3', V8_5_2_3, 19223, 'availableFlagA', 'vvc']] },
        { aspect: 'HMVP ↔ ref MV bank', self: '참조 조합별 은행 9개 × 4. 같은 값은 맨 뒤로 옮긴다. superblock 행마다 비우고 superblock마다 위 행 블록 4개로 미리 채운다. 정렬 뒤 최신부터, 그림 안을 가리키는 것만.', vvc: 'HMVP: 표 하나(최대 5), CTU 행 시작마다 비움, 같은 움직임은 지우고 맨 뒤. merge는 최근 것부터, AMVP는 앞에서부터.', anchor: 't-hmvp',
          refs: [['7.12.2.21', A7_12_2_21, 18806, 'refFrames'], ['5.20.2.2', A5_20_2_2, 5731, 'rowHits'], ['5.20.4.1', A5_20_4_1, 6757, 'REF_MV_BANK_SIZE']], vvcRefs: [['8.5.2.16', V8_5_2_16, 19914, 'NumHmvpCand', 'vvc'], ['8.5.2.6', V8_5_2_6, 19425, 'HmvpCandList', 'vvc']] },
        { aspect: 'MMVD', self: '대응 없음 — 후보에 정해진 오프셋을 더하는 merge 모드는 없다. 정해진 크기 표를 쓰는 것은 NEW 계열의 AMVD(성분마다 1/4..16 샘플 8값, 두 성분 동시 가능)다.', vvc: 'merge 후보 0·1번에 거리 8단계 × 방향 4가지(한 축) 오프셋.', anchor: 't-mmvd',
          refs: [['5.20.7.21', A5_20_7_21, 9043, 'Amvd_Index_To_Mvd'], ['5.20.7.20', A5_20_7_20, 8954, 'mv_joint']], vvcRefs: [['7.4.12.7', V7_4_12_7, 14655, 'mmvd_cand_flag', 'vvc'], ['7.4.12.7', V7_4_12_7, 14736, 'MmvdOffset', 'vvc']] },
        { aspect: 'MVD 부호화', self: '두 성분 크기의 합(shellIndex)을 클래스 + offset으로, 작은 성분을 단항 + 나머지로, 어느 성분인지를 `col_mv_index`로. 부호는 성분마다 또는 짝·홀 유도.', vvc: '성분마다 `abs_mvd_greater0_flag`·`greater1`·`abs_mvd_minus2`(지수 골롬)·`mvd_sign_flag`.', anchor: 't-mvd',
          refs: [['5.20.7.20', A5_20_7_20, 8966, 'shellClass'], ['5.20.7.20', A5_20_7_20, 9021, 'col_mv_index'], ['5.20.7.13', A5_20_7_13, 8494, 'lastSign']], vvcRefs: [['7.4.12.8', V7_4_12_8, 14826, 'lMvd', 'vvc'], ['9.3.3.14', V9_3_3_14, 38871, 'abs_mvd_minus2', 'vvc']] },
        { aspect: 'SMVD ↔ JOINT_NEWMV', self: '먼 참조의 MVD만 보내고 가까운 쪽은 거리 비로 늘인다(반대쪽이면 부호 반대, 같은 쪽 참조 쌍도 가능). `jmvd_scale_mode`로 ×2·/2. 두 참조 거리가 같고 반대쪽이면 −MVD(거리 1·2·4·8·16처럼 Div_Mult × 거리 = 2^14인 경우는 정확히, 그 밖은 반올림 차이까지)가 된다.', vvc: '`sym_mvd_flag` = 1이면 가장 가까운 앞·뒤 단기 참조를 쓰고 MvdL1 = −MvdL0(늘이지 않음).', anchor: 't-smvd',
          refs: [['5.20.7.13', A5_20_7_13, 8427, 'firstDist'], ['5.20.7.13', A5_20_7_13, 8505, 'projMv'], ['7.9.4', A7_9_4, 16963, 'scaled']], vvcRefs: [['8.3.5', V8_3_5, 15584, 'RefIdxSymL0', 'vvc'], ['7.3.11.5', V7_3_11_5, 7908, 'MvdL1', 'vvc']] },
        { aspect: 'affine ↔ warp — 모델과 유도', self: '6-파라미터 행렬(2^16 = 1) + 평행 이동. 얻는 길: 이웃 표본 최소제곱(LOCALWARP), 후보 + 행렬 차(DELTAWARP, 4·6-파라미터), 이웃 모델 연장(EXTENDWARP), 후보 그대로(WARPMV), 프레임 모델(global).', vvc: 'CPMV 2개(4-파라미터)·3개(6-파라미터). merge는 이웃 affine CU 상속·모서리 구성 후보, AMVP는 CPMV마다 MVD.', anchor: 't-affine-merge',
          refs: [['7.13.3.23', A7_13_3_23, 21751, 'A'], ['5.20.7.7', A5_20_7_7, 8246, 'params'], ['7.13.3.24', A7_13_3_24, 21923, 'extendWarpParams']], vvcRefs: [['8.5.5.2', V8_5_5_2, 20566, 'availableFlagA', 'vvc'], ['7.3.11.5', V7_3_11_5, 7770, 'sps_affine_enabled_flag', 'vvc']] },
        { aspect: 'affine ↔ warp — 샘플 예측', self: '8×8마다 모델로 옮긴 위치에서 shear 네 값으로 샘플마다 위상이 다른 8탭 필터(Warped_Filters). shear가 유효하지 않으면 4×4마다 고정 위상 6탭.', vvc: '4×4 서브블록마다 CPMV에서 유도한 MV 하나로 보간(Table 30)하고, PROF가 샘플별 MV 차와 기울기로 보정.', anchor: 't-prof',
          refs: [['7.13.3.19', A7_13_3_19, 21450, 'sx'], ['7.13.3.21', A7_13_3_21, 21675, 'warpValid'], ['7.13.3.20', A7_13_3_20, 21640, 'block']], vvcRefs: [['8.5.5.9', V8_5_5_9, 21852, 'mvScaleHor', 'vvc'], ['8.5.5.9', V8_5_5_9, 21917, 'diffMvLX', 'vvc']] },
        { aspect: 'SbTMVP ↔ 시간 후보 · TIP', self: 'SbTMVP 같은 서브블록 시간 merge 후보는 없다. MV stack의 시간 표본은 블록 MV 하나를 낸다. 서브블록마다 시간 움직임을 쓰는 것은 TIP 블록(8×8·16×16마다 필드 MV)이다.', vvc: 'A1 MV만큼 옮긴 collocated 그림에서 8×8 서브블록마다 움직임을 가져오는 subblock merge 후보.', anchor: 't-sbtmvp',
          refs: [['7.12.2.8', A7_12_2_8, 18024, 'candMv'], ['7.13.3.1', A7_13_3_1, 20120, 'tipSize']], vvcRefs: [['8.5.5.2', V8_5_5_2, 20622, 'SbCol', 'vvc'], ['8.5.5.3', V8_5_5_3, 20794, 'numSbX', 'vvc']] },
        { aspect: 'GPM ↔ wedge · 차이 가중', self: '복합 블록의 두 예측(각각 그 리스트 MV)을 마스크로 섞는다. wedge 68가지(20각도 × 거리, 0..64 가중, 16×16 이하는 날카로운 경계), 또는 두 예측 차이로 샘플마다 정하는 마스크. 크기는 Wedge_Bits가 정한 16가지.', vvc: 'merge 후보 둘(각 한 리스트)을 직선 분할 64가지(각도 20 × 거리 4)로 나누고 0..8 가중으로 섞는다. 8 이상 128 미만, 가로세로비 8 미만.', anchor: 't-gpm',
          refs: [['3', A3, 871, 'WEDGE_TYPES'], ['7.13.3.27', A7_13_3_27, 22221, 'boundary'], ['7.13.3.28', A7_13_3_28, 22315, 'm'], ['9.2', 'wedge_bits.h', 35620, 'Wedge_Bits', 'av2tables']], vvcRefs: [['8.5.7.1', V8_5_7_1, 24925, 'angleIdx', 'vvc'], ['7.4.12.7', V7_4_12_7, 14768, 'MergeGpmFlag', 'vvc']] },
        { aspect: 'CIIP ↔ inter-intra', self: '단일 참조 블록에서 DC·V·H·SMOOTH 인트라 4가지 중 하나를 위치별 가중(Ii_Weights_1d) 또는 wedge로 섞는다. WARPMV에도 쓴다.', vvc: 'merge 인터 예측과 PLANAR를 이웃 인트라 수로 정한 한 가중치(1..3/4)로 섞는다.', anchor: 't-ciip',
          refs: [['5.20.7.15', A5_20_7_15, 8741, 'interintra_mode'], ['7.13.3.29', A7_13_3_29, 22344, 'Ii_Weights_1d']], vvcRefs: [['8.5.6.7', V8_5_6_7, 24853, 'isIntraCodedNeighbourA', 'vvc'], ['8.5.6.7', V8_5_6_7, 24868, 'predSamplesComb', 'vvc']] },
        { aspect: 'BCW ↔ CWP', self: 'CwpIdx/16: 두 참조가 반대쪽 { 8, 12, 4, 10, 6 }, 같은 쪽 { 8, 12, 4, 20, −4 } — `cwp_idx`(NEAR_NEARMV·JOINT_NEWMV), skip mode는 후보 값. P0 쪽 가중치다.', vvc: 'w1 = { 4, 5, 3, 10, −2 }/8(L1 쪽), 모든 참조가 앞쪽이면(NoBackwardPredFlag) 다섯, 아니면 앞 셋. 양방향 AMVP는 `bcw_idx`, merge는 물려받음.', anchor: 't-bcw',
          refs: [['5.20.7.6', A5_20_7_6, 8087, 'CwpIdx'], ['5.20.7.6', A5_20_7_6, 8185, 'Cwp_Weighting_Factor'], ['7.13.3.14', A7_13_3_14, 21016, 'cwpWeight']], vvcRefs: [['7.3.11.5', V7_3_11_5, 7993, 'sps_bcw_enabled_flag', 'vvc'], ['8.5.6.6.2', V8_5_6_6_2, 24735, 'bcwWLut', 'vvc'], ['9.3.3.1', V9_3_3_1, 38154, 'NoBackwardPredFlag', 'vvc']] },
        { aspect: '명시적 WP ↔ BAWP', self: '참조별 가중치·오프셋을 보내는 구문은 없다(구문 장의 가중 관련 구문은 `cwp_idx`·`tip_global_wtd_index`뿐). BAWP가 블록마다 이웃 복원 샘플과 참조 샘플로 scale·offset을 유도(또는 거리로 scale)해 단일 예측을 고친다.', vvc: '`pred_weight_table( )`로 참조마다 가중치·오프셋을 보내는 명시적 WP(P는 `pps_weighted_pred_flag`, B는 `pps_weighted_bipred_flag`).', anchor: 't-wp',
          refs: [['5.18.2', A5_18_2, 3638, 'tip_global_wtd_index'], ['7.13.3.25', A7_13_3_25, 22098, 'alpha']], vvcRefs: [['8.5.6.6.1', V8_5_6_6_1, 24676, 'pps_weighted_pred_flag', 'vvc'], ['7.3.8', V7_3_8, 6232, 'pred_weight_table', 'vvc'], ['4.2.1', E4_2_1, 1517, 'offset', 'ecm']] },
        { aspect: 'DMVR ↔ refine MV', self: '같다: 거리 대칭 복합, 16×16 이하 단위, 정수 ±2, L0 +·L1 − 대칭, 두 줄에 한 줄 SAD. 다르다: 탐색 예측이 BILINEAR, 영역을 2샘플 넓힘, 부분 샘플 보정 없음, `use_refinemv`로 고르는 모드는 가운데(0, 0)를 후보에서 뺀다.', vvc: 'POC 거리 대칭 양방향 merge CU, 16×16 이하, 정수 ±2 대칭(dMvL1 = −dMvL0), 짝수 행 SAD, 포물선 보정으로 1/16까지.', anchor: 't-dmvr',
          refs: [['5.20.7.17', A5_20_7_17, 8858, 'd0'], ['7.13.3.3', A7_13_3_3, 20318, 'dstMvs'], ['7.13.3.6', A7_13_3_6, 20411, 'allowCentre'], ['7.13.3.13', A7_13_3_13, 20881, 'BILINEAR']], vvcRefs: [['8.5.1', V8_5_1, 18747, 'dmvrFlag', 'vvc'], ['8.5.3.1', V8_5_3_1, 19946, 'srRange', 'vvc'], ['8.5.3.3', V8_5_3_3, 20201, 'sad', 'vvc'], ['8.5.3.1', V8_5_3_1, 19974, 'dMvL1', 'vvc']] },
        { aspect: 'BDOF · PROF ↔ optical flow', self: '두 참조가 반대쪽이면 거리가 달라도(비 ±1·±2로 줄여) 쓴다. n×n마다 MV 보정량(±1 샘플, 1/16)을 풀어 그 MV로 다시 보간한다. warp 블록용 PROF 대응은 없다(block warp가 샘플별 위상을 쓴다).', vvc: 'BDOF: POC 거리 대칭 양방향 CU의 4×4마다 v_x·v_y(±15)를 구해 샘플마다 bdofOffset을 더한다. PROF: affine 서브블록 샘플 보정.', anchor: 't-bdof',
          refs: [['7.13.3.9', A7_13_3_9, 20642, 'dist'], ['7.13.3.12', A7_13_3_12, 20806, 'OPFL_MV_DELTA_LIMIT'], ['7.13.3.8', A7_13_3_8, 20591, 'useRefinemv']], vvcRefs: [['8.5.6.1', V8_5_6_1, 21973, 'bdofFlag', 'vvc'], ['8.5.6.5', V8_5_6_5, 24644, 'bdofOffset', 'vvc'], ['8.5.6.4', V8_5_6_4, 24556, 'dI', 'vvc']] },
        { aspect: '보간 필터', self: '16위상(1/16) Subpel_Filters 8탭 배열 네 종류(EIGHTTAP·SMOOTH·SHARP·BILINEAR) + 폭·높이 4 이하용 4탭판 둘. 계수 합 128. 블록 또는 프레임이 고른다.', vvc: '루마 1/16 위치 8탭(Table 27, 합 64), 1/2 대체 필터, affine용 Table 30, 크로마 1/32 4탭.', anchor: 't-interp',
          refs: [['7.13.3.18', A7_13_3_18, 21214, 'Subpel_Filters'], ['7.13.3.18', A7_13_3_18, 21204, 'interpFilter']], vvcRefs: [['8.5.6.3.2', V8_5_6_3_2, 22331, 'hpelHorIfIdx', 'vvc'], ['8.5.6.3.4', V8_5_6_3_4, 23724, 'Table 33', 'vvc']] },
        { aspect: 'RPR ↔ 참조 스케일링', self: 'xScale = ( ( 참조 폭 << 14 ) + 현재 폭 / 2 ) / 현재 폭. 참조는 2배 이하·1/16 이상. 스케일용 필터 표는 따로 없다.', vvc: 'RefPicScale = ( ( 참조 폭 << 14 ) + ( 현재 폭 >> 1 ) ) / 현재 폭. 2배 이하·1/8 이상, 비가 크면 평활 필터 표.', anchor: 't-rpr',
          refs: [['7.13.3.17', A7_13_3_17, 21099, 'xScale'], ['6.17.2', A6_17_2, 13292, 'FrameWidth']], vvcRefs: [['8.3.2', V8_3_2, 15362, 'RefPicScale', 'vvc'], ['8.5.6.3.1', V8_5_6_3_1, 22202, 'scalingRatio', 'vvc']] },
        { aspect: '참조 샘플 패딩 · wraparound', self: '좌표를 참조 그림 안으로 Clip3(가장자리 반복). wraparound에 해당하는 구문·과정은 없다.', vvc: 'Clip3 패딩 + `pps_ref_wraparound_enabled_flag`면 가로 좌표를 ClipH로 감음.', anchor: 't-wrap',
          refs: [['7.13.3.18', A7_13_3_18, 21185, 'lastX']], vvcRefs: [['8.5.6.3.2', V8_5_6_3_2, 22368, 'refWraparoundEnabledFlag', 'vvc'], ['5.8', V5_8, 1375, 'ClipH', 'vvc']] },
        { aspect: 'TMVP ↔ motion field estimation', self: '프레임 시작에 참조들의 저장 MV를 현재로 투영한 8×8 필드를 만들고, 블록은 그 칸 MV를 원하는 참조까지 거리로 다시 늘인다. 참조 여러 개(최대 3·4개 투영)를 쓰고 궤적을 이을 수 있다.', vvc: 'collocated 그림 하나에서 C0(오른쪽 아래) 또는 C1(가운데)의 MV를 POC 거리 비로 늘인다.', anchor: 't-tmvp',
          refs: [['7.9.3', A7_9_3, 16809, 'projMv'], ['7.12.2.8', A7_12_2_8, 18079, 'get_mv_projection'], ['3', A3, 738, 'MFMV_STACK_SIZE']], vvcRefs: [['8.5.2.11', V8_5_2_11, 19707, 'cbWidth', 'vvc'], ['8.3.6', V8_3_6, 15636, 'ColPic', 'vvc']] },
        { aspect: '움직임 저장 압축', self: 'compression_mv: 상위 5비트(16단계 가수) + 지수. |성분| > 2047이면 저장하지 않는다. 8×8 격자.', vvc: '읽을 때 6비트 부호 있는 가수 + 4비트 지수로 반올림, 8×8 격자.', anchor: 't-mvcomp',
          refs: [['7.22', A7_22, 26360, 'stepLog2'], ['3', A3, 796, 'REFMVS_LIMIT']], vvcRefs: [['8.5.2.15', V8_5_2_15, 19876, 'mv', 'vvc'], ['8.5.2.15', V8_5_2_15, 19886, 'mantissa', 'vvc']] },
        { aspect: 'skip', self: '`skip_mode`는 참조 쌍(이웃 또는 SkipModeFrame)과 NEAR_NEARMV를 정하는 복합 모드이고, 잔차 유무는 `skip_flag`를 따로 읽는다.', vvc: '`cu_skip_flag` = 1이면 merge만 읽고 잔차가 없다(`cu_coded_flag` = 0 추론).', anchor: 't-merge',
          refs: [['5.20.7.10', A5_20_7_10, 8313, 'skip_mode_frames'], ['5.20.7.1', A5_20_7_1, 7717, 'read_skip']], vvcRefs: [['7.4.12.5', V7_4_12_5, 14268, 'cu_skip_flag', 'vvc'], ['7.4.12.5', V7_4_12_5, 14475, 'cu_coded_flag', 'vvc']] },
        { aspect: 'VVC에 대응이 없는 AV2 툴', self: 'TIP(시간 보간 예측 — 블록·프레임), global motion(프레임 모델), BAWP(블록 적응 가중 — ECM의 LIC와 같은 꼴 α·p + β), warp delta·extend warp, 유도 후보(derived SMVP), AMVD, MV 부호 유도, 참조 조합별 은행.', vvc: '해당 툴 없음. ECM은 LIC로 템플릿에서 α·β를 구한다.', anchor: '',
          refs: [['7.13.3.2', A7_13_3_2, 20229, 'candMvs'], ['5.18.9.1', A5_18_9_1, 5260, 'is_global'], ['7.13.3.25', A7_13_3_25, 22155, 'Clip1']], vvcRefs: [['4.2.1', E4_2_1, 1515, '', 'ecm'], ['4.2.1', E4_2_1, 1517, 'offset', 'ecm']] },
        { aspect: 'AV2에 대응이 없는 VVC 툴', self: 'MMVD, SbTMVP, PROF, 명시적 WP(`pred_weight_table`), 참조 wraparound에 해당하는 것은 없다. SMVD·BCW·DMVR·BDOF는 위 행처럼 다른 꼴로 대응한다.', vvc: 'MMVD, SbTMVP, PROF, 명시적 WP, wraparound.', anchor: 't-mmvd',
          refs: [['5.20.7.6', A5_20_7_6, 7962, 'YMode']], vvcRefs: [['7.4.12.7', V7_4_12_7, 14655, 'mmvd_cand_flag', 'vvc'], ['8.5.5.2', V8_5_5_2, 20622, 'SbCol', 'vvc'], ['8.5.6.3.2', V8_5_6_3_2, 22368, 'refWraparoundEnabledFlag', 'vvc']] },
        { aspect: 'IntraBC의 자리', self: '인트라 블록의 `use_intrabc` → is_inter = 1, 같은 프레임 블록 벡터, MV stack·`read_mv`를 함께 씀.', vvc: '별도 예측 모드 MODE_IBC(`pred_mode_ibc_flag`), 복호는 8.6.', anchor: '',
          refs: [['5.20.7.3', A5_20_7_3, 7815, 'use_intrabc']], vvcRefs: [['7.4.12.5', V7_4_12_5, 14131, 'pred_mode_ibc_flag', 'vvc']] }
      ]
    },

    quiz: [
      { q: '16×8 블록이 ( 64, 32 )에 있고 superblock은 128×128이다. MV stack이 보는 공간 위치(4×4 칸의 왼쪽 위 샘플 좌표)와 순서, 가중치는? (시간 스캔은 12번 뒤라고 둔다.)',
        a: 'MiRow = 8, MiCol = 16이라 superblock 위 경계가 아니다(8 & 31 ≠ 0). 7번 ( 60, 36 ) → 8번 ( 76, 28 ) → 9번 ( 60, 32 ) → 10번 ( 64, 28 ) → 11번 ( 60, 40 ) → 12번 ( 80, 28 ) → (시간 표본) → 14번 ( 60, 28 ) → 왼쪽 세 번째 열 ( 52, 36 )·( 52, 32 ). 가중치는 14번(( −1, −1 ))과 세 번째 열이 0, 나머지 1이다.',
        refs: [['7.12.2', A7_12_2, 17690, 'bh4'], ['7.12.2', A7_12_2, 17691, 'isSbBorder'], ['7.12.2', A7_12_2, 17697, 'isSbBorder'], ['7.12.2.5', A7_12_2_5, 17900, 'deltaCol'], ['7.12.2.6', A7_12_2_6, 17952, 'weight']] },
      { q: '16×16 블록을 ( 68, 128 )에 두면(superblock 128의 위 경계) 10번 위치 ( −1, 0 )은 어디를 보고 가중치는 얼마인가?',
        a: 'MiRow = 32라 isSbBorder = 1, MiCol = 17이다. 위 줄 칸은 mvCol = ( 17 >> 1 ) << 1 = 16으로 짝수 열에 맞추므로 deltaCol이 −1이 된다. ( −1, −1 )이 되었으니 가중치는 0이고, 보는 칸은 ( 64, 124 )다.',
        refs: [['7.12.2.6', A7_12_2_6, 17944, 'isSbBorder'], ['7.12.2.6', A7_12_2_6, 17945, 'mvCol'], ['7.12.2.6', A7_12_2_6, 17952, 'weight']] },
      { q: 'MvPrecision이 1/4(5)인 NEWMV 블록의 MVD가 정밀도 단위로 ( 행 3, 열 −5 )다. shell 구문은 어떻게 나뉘고 1/8 단위 diffMv는?',
        a: 'shellIndex = 3 + 5 = 8 → 클래스 3(2^3..15), ( 11 + 5 ) >> 1 = 8보다 작아 `shell_set` 0, `shell_class` 3, offset 0을 `shell_offset_other_class` 세 비트(0 0 0)로 보낸다. maximumPairIndex = 4, 작은 성분 col = 3 → `col_mv_greater` 1, 1 뒤 `col_remainder` = 1(NS(3)). 열이 큰 쪽이라 `col_mv_index` = 1 → diffMv[ 1 ] = 8 − 3 = 5, diffMv[ 0 ] = 3. 6 − 5 = 1만큼 밀어 ( 6, 10 ), 부호를 붙여 ( 6, −10 ). MvPrecision이 1/4라 부호 유도는 하지 않는다.',
        refs: [['5.20.7.20', A5_20_7_20, 8966, 'shellClass'], ['5.20.7.20', A5_20_7_20, 9012, 'col_remainder'], ['5.20.7.20', A5_20_7_20, 9028, 'diffMv'], ['5.20.7.20', A5_20_7_20, 9029, 'shift'], ['5.20.7.13', A5_20_7_13, 8560, 'MvPrecision']] },
      { q: 'OrderHint 8인 프레임에서 JOINT_NEWMV 블록의 두 참조 OrderHint가 6과 12, 읽은 MVD가 ( 24, −40 )(1/8), `jmvd_scale_mode` = 0이다. 두 리스트의 MVD는?',
        a: 'firstDist = 2, secondDist = 4라 firstDist < secondDist → baseList = 1, 바꿔서 firstDist = 4, secondDist = 2. 두 참조가 현재의 반대쪽이라 secondDist = −2. RefFrame[ 1 ]의 MVD가 ( 24, −40 )이고, RefFrame[ 0 ] 쪽은 Round2Signed( 24 × −2 × Div_Mult[ 4 ] = 4096, 14 ) = −12, Round2Signed( −40 × −2 × 4096, 14 ) = 20 → ( −12, 20 )을 예측자에 더한다.',
        refs: [['5.20.7.13', A5_20_7_13, 8427, 'firstDist'], ['5.20.7.13', A5_20_7_13, 8432, 'secondDist'], ['5.20.7.13', A5_20_7_13, 8505, 'projMv'], ['7.9.4', A7_9_4, 16963, 'scaled'], ['7.9.4', A7_9_4, 16972, 'Div_Mult']] },
      { q: '16×16 블록의 LocalWarpParams[ 2..5 ]가 98 240, 16 384, −16 384, 98 240이다. block warp로 예측되는가?',
        a: 'alpha0 = 98 240 − 65 536 = 32 704, beta0 = 16 384(둘 다 64의 배수라 반올림해도 그대로). 4 × 32 704 + 7 × 16 384 = 245 504 ≥ 3 × 2^16 = 196 608이라 warpValid = 0 → 8×8 block warp 예측을 건너뛰고 4×4마다 확장 warp(고정 위상 6탭)로 예측한다.',
        refs: [['7.13.3.21', A7_13_3_21, 21650, 'alpha0'], ['7.13.3.21', A7_13_3_21, 21675, 'warpValid'], ['7.13.3.14', A7_13_3_14, 20949, 'skipPred'], ['7.13.3.14', A7_13_3_14, 20959, 'ext_block_warp']] },
      { q: '16×16 NEAR_NEARMV 복합 블록의 두 참조 거리가 d0 = 2, d1 = −2이고 `enable_refinemv` = 1(SIMPLE, 스케일 없음)이다. refine MV는 쓰이는가? d1 = −4면? 8×8 블록이면?',
        a: 'd0 = −d1이라 허용 참조이고 NEAR_NEARMV는 switchable이 아니어서 `use_refinemv`를 읽지 않고 1로 둔다 → 쓰인다(`comp_group_idx`가 1이 되면 지워짐). d1 = −4면 d0 ≠ −d1이라 안 된다. 8×8이면 폭·높이 중 하나가 16 이상이어야 하는 조건에 걸린다.',
        refs: [['5.20.7.17', A5_20_7_17, 8812, 'Block_Width'], ['5.20.7.17', A5_20_7_17, 8858, 'd0'], ['5.20.7.17', A5_20_7_17, 8842, 'YMode'], ['5.20.7.16', A5_20_7_16, 8775, 'DecidedAgainstRefinemv']] },
      { q: '32×32 복합 블록이 `wedge_quad` = 2, `wedge_angle` = 3, `wedge_dist2` = 0을 읽었다. WedgeIndex와 마스크를 잘라 오는 MasterMask 위치는?',
        a: 'wedgeAngle = 2 × 5 + 3 = 13(WEDGE_225) ≥ 10이라 `wedge_dist2`를 읽어 wedgeDist = 1 → WedgeIndex = Wedge_Angle_Dist_2_Index[ 13 ][ 1 ] = 47. Wedge_Codebook[ 47 ] = { WEDGE_225, 3, 4 } → xoff = 64 − ( 3 × 32 >> 3 ) = 52, yoff = 64 − ( 4 × 32 >> 3 ) = 48. 32×32는 BLOCK_16X16보다 커서 매끈한 경계(SMOOTH)를 쓴다.',
        refs: [['5.20.7.18', A5_20_7_18, 8868, 'wedgeAngle'], ['5.20.7.18', A5_20_7_18, 8878, 'WedgeIndex'], ['7.13.3.27', A7_13_3_27, 22225, 'xoff'], ['7.13.3.27', A7_13_3_27, 22221, 'boundary']] },
      { q: '4×16 블록이 EIGHTTAP_SHARP로 보간된다. 가로·세로 필터는 각각 무엇인가?',
        a: '폭이 4 이하라 가로는 Subpel_Filters[ 4 ](EIGHTTAP의 4탭판)를 쓰고, 높이 16은 4보다 커서 세로는 EIGHTTAP_SHARP(Subpel_Filters[ 2 ], 8탭)를 그대로 쓴다.',
        refs: [['7.13.3.18', A7_13_3_18, 21204, 'interpFilter'], ['7.13.3.18', A7_13_3_18, 21359, 'filter']] }
    ]
  };
})();
