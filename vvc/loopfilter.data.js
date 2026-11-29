/* VVC 루프 필터 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름을 넣는다.
   묶음 앵커(g-…)와 툴 앵커(t-…), 그림 앵커(fig-…), 표 앵커(vt-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다.
   표 값은 loopfilter.tables.js(규격 표에서 스크립트로 옮긴 값)에서 만든다. */
(function () {
  'use strict';
  var TB = window.VVC_LF_TABLES;
  var SPS = 'Sequence parameter set RBSP syntax', SPSS = 'Sequence parameter set RBSP semantics', PPS = 'Picture parameter set RBSP syntax', PPSS = 'Picture parameter set RBSP semantics';
  var APS = 'Adaptation parameter set RBSP syntax', APSS = 'Adaptation parameter set semantics', PH = 'Picture header structure syntax', PHS = 'Picture header structure semantics';
  var SH = 'Slice header syntax', SHS = 'Slice header semantics', ALFD = 'Adaptive loop filter data syntax', ALFS = 'Adaptive loop filter data semantics';
  var LMD = 'Luma mapping with chroma scaling data syntax', LMS = 'Luma mapping with chroma scaling data semantics', CTU = 'Coding tree unit syntax', CTUS = 'Coding tree unit semantics';
  var SAO = 'Sample adaptive offset syntax', SAOS = 'Sample adaptive offset semantics', GEN = 'General', CIIP = 'Weighted sample prediction process for combined merge and intra prediction';
  var REC2 = 'Picture reconstruction with mapping process for luma samples', REC3 = 'Picture reconstruction with luma dependent chroma residual scaling process for chroma samples';
  var INV2 = 'Inverse mapping process for a luma sample', INV3 = 'Identification of piecewise function index process for a luma sample';
  var DB1 = 'Deblocking filter process for one direction', TBB = 'Derivation process of transform block boundary', SBB = 'Derivation process of subblock boundary';
  var BSD = 'Derivation process of boundary filtering strength', DLE = 'Decision process for luma block edges', FLE = 'Filtering process for luma block edges';
  var DCE = 'Decision process for chroma block edges', DLS = 'Decision process for a luma sample', FSH = 'Filtering process for a luma sample using short filters';
  var FLO = 'Filtering process for a luma sample using long filters', DCS = 'Decision process for a chroma sample', FCS = 'Filtering process for a chroma sample';
  var CTBM = 'CTB modification process', ALFL = 'Coding tree block filtering process for luma samples', ALFT = 'Derivation process for ALF transpose and filter index for luma samples';
  var ALFC = 'Coding tree block filtering process for chroma samples', BPD = 'ALF boundary position derivation process', PAD = 'ALF sample padding process', CCF = 'Cross-component filtering process';
  var VARS = 'Variables, syntax elements and tables';

  function range(a, b) { var o = []; for (var i = a; i <= b; i++) { o.push(i); } return o; }

  window.CARD = {
    stage: 'loopfilter',
    codecLabel: 'VVC',
    docLabel: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)',
    docOrg: 'JVET',
    docs: {
      ecm: { label: 'ECM', role: 'ECM 절', title: 'JVET-AP2025-v1 (Algorithm description of Enhanced Compression Model 20, 2026-06-19)', org: 'JVET' }
    },

    overview: {
      lead: '인루프 필터 과정(8.8)은 그림 하나의 복원이 끝난 뒤 네 단계를 정해진 차례로 건다: LMCS 역매핑 → 디블로킹 → SAO → ALF(CC-ALF 포함). 결과가 복호 그림이 되어 DPB에 들어가므로 뒤 그림의 예측에도 쓰인다. 아래 흐름 그림이 각 단계의 입력·출력 배열이고, 그 밑에 툴을 여섯 묶음으로, 맨 아래에 관련 구문이 놓인 자리를 정리했다. 툴 칸마다 앵커(`#t-bs`처럼)가 있다. LMCS의 순방향 매핑과 크로마 잔차 스케일링은 복원(8.7.5) 쪽에서 일어나지만 같은 모델을 쓰므로 여기서 함께 다룬다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — 파라미터 집합에서 CTU까지',
        lead: 'SPS가 툴을 켜고, PPS가 경계 차단과 디블로킹 기본값을 정하고, PH 또는 SH(PPS의 `*_info_in_ph_flag`가 고름)가 그림·슬라이스 단위로 켜고 APS를 고른다. 필터 계수와 LMCS 모델은 APS가, CTB마다의 선택은 CTU 구문이 싣는다.',
        nodes: [
          { cond: 'SPS', what: '`sps_lmcs_enabled_flag` · `sps_sao_enabled_flag` · `sps_alf_enabled_flag` → (크로마 있음) `sps_ccalf_enabled_flag`', to: 't-order', toLabel: '체인 보기', kids: [
            { cond: '`sps_ladf_enabled_flag`', what: '`sps_num_ladf_intervals_minus2` · `sps_ladf_lowest_interval_qp_offset` · ( `sps_ladf_qp_offset`, `sps_ladf_delta_threshold_minus1` )', to: 't-betatc', toLabel: 'qpOffset 보기' },
            { cond: '`sps_virtual_boundaries_enabled_flag`', what: '`sps_virtual_boundaries_present_flag` → 위치 `sps_virtual_boundary_pos_x_minus1`·`_y_minus1` (8 단위)', to: 't-vb', toLabel: '가상 경계 보기' },
            { cond: '서브픽처마다', what: '`sps_loop_filter_across_subpic_enabled_flag`[ i ]', to: 't-across', toLabel: '경계 차단 보기' }
          ] },
          { cond: 'PPS', what: '`pps_loop_filter_across_tiles_enabled_flag` · `pps_loop_filter_across_slices_enabled_flag` · `pps_sao_info_in_ph_flag` · `pps_alf_info_in_ph_flag`', to: 't-across', toLabel: '경계 차단 보기', kids: [
            { cond: '`pps_deblocking_filter_control_present_flag`', what: '`pps_deblocking_filter_override_enabled_flag` · `pps_deblocking_filter_disabled_flag` · `pps_dbf_info_in_ph_flag` · β·tC 오프셋(루마, `pps_chroma_tool_offsets_present_flag`면 Cb·Cr)', to: 't-dbfctrl', toLabel: '디블로킹 제어 보기' }
          ] },
          { cond: 'PH', what: 'ALF(`pps_alf_info_in_ph_flag`일 때) · `ph_lmcs_enabled_flag` → `ph_lmcs_aps_id` · `ph_chroma_residual_scale_flag` · 가상 경계(SPS에 없을 때) · SAO(`pps_sao_info_in_ph_flag`일 때) · 디블로킹(`pps_dbf_info_in_ph_flag`일 때)', to: 't-lmcslayers', toLabel: 'LMCS 계층 보기' },
          { cond: 'SH', what: 'ALF(`sh_alf_enabled_flag` → `sh_alf_aps_id_luma` · `sh_alf_aps_id_chroma` · CC-ALF APS) · `sh_lmcs_used_flag` · `sh_sao_luma_used_flag` · `sh_sao_chroma_used_flag` · 디블로킹(`sh_deblocking_params_present_flag` → 끄기·오프셋)', to: 't-alfctb', toLabel: 'ALF 선택 보기' },
          { cond: 'APS (`aps_params_type`)', what: 'ALF_APS(0) `alf_data( )` · LMCS_APS(1) `lmcs_data( )`', kids: [
            { cond: '`alf_data( )`', what: '루마 필터 세트(클래스 병합·계수·클리핑) · 크로마 대체 필터 1..8개 · CC-ALF Cb·Cr 필터 1..4개', to: 't-alfaps', toLabel: 'APS 필터 보기' },
            { cond: '`lmcs_data( )`', what: '`lmcs_min_bin_idx` · `lmcs_delta_max_bin_idx` · `lmcs_delta_cw_prec_minus1` · 구간마다 `lmcs_delta_abs_cw`·`lmcs_delta_sign_cw_flag` · (크로마) `lmcs_delta_abs_crs`', to: 't-lmcsmodel', toLabel: 'LMCS 모델 보기' }
          ] },
          { cond: '`coding_tree_unit( )`', what: '`sao( )` → `alf_ctb_flag`[ 0..2 ] · `alf_use_aps_flag` · `alf_luma_prev_filter_idx` | `alf_luma_fixed_filter_idx` · `alf_ctb_filter_alt_idx` · `alf_ctb_cc_cb_idc` · `alf_ctb_cc_cr_idc`', to: 't-saoparam', toLabel: 'SAO 파라미터 보기' }
        ],
        refs: [['7.3.2.4', SPS, 3319, 'sps_sao_enabled_flag'], ['7.3.2.4', SPS, 3327, 'sps_alf_enabled_flag'], ['7.3.2.4', SPS, 3599, 'sps_ladf_enabled_flag'], ['7.3.2.4', SPS, 3676, 'sps_virtual_boundaries_enabled_flag'],
          ['7.3.2.5', PPS, 4245, 'pps_deblocking_filter_control_present_flag'], ['7.3.2.5', PPS, 4317, 'pps_sao_info_in_ph_flag'], ['7.3.2.8', PH, 4491, 'pps_alf_info_in_ph_flag'], ['7.3.2.8', PH, 4579, 'sps_lmcs_enabled_flag'],
          ['7.3.7', SH, 5814, 'pps_alf_info_in_ph_flag'], ['7.3.7', SH, 6067, 'pps_deblocking_filter_override_enabled_flag'], ['7.3.2.6', APS, 4384, 'ALF_APS'], ['7.3.11.2', CTU, 6630, 'sh_sao_luma_used_flag']]
      },
      groups: [
        { id: 'g-chain', name: '필터 체인과 순서', ko: '8.8.1 · 경계 차단', tools: [
          { id: 't-order', name: '네 단계의 차례', ko: '8.8.1',
            text: '8.8.1은 차례 붙은 네 단계다: ① `sps_lmcs_enabled_flag` = 1이면 루마 역매핑(8.8.2.1), ② 디블로킹(8.8.3.1), ③ `sps_sao_enabled_flag` = 1이면 SAO(8.8.4.1), ④ `sps_alf_enabled_flag` = 1이면 ALF(8.8.5.1). 단계마다 출력 S′L(크로마가 있으면 S′Cb·S′Cr)을 SL·SCb·SCr(복호 그림)에 다시 넣으므로, 다음 단계의 입력은 앞 단계의 출력이다. 디블로킹 단계 자체에는 SPS 조건이 없고, 슬라이스마다 `sh_deblocking_filter_disabled_flag`로 끈다.',
            links: [{ href: '#fig-chain', label: '흐름 그림 →' }, { href: '#vt-chain', label: '표 →' }],
            refs: [['8.8.1', GEN, 28417, 'sps_lmcs_enabled_flag'], ['8.8.1', GEN, 28421, 'decoded picture'], ['8.8.1', GEN, 28425, '8.8.3.1'], ['8.8.1', GEN, 28429, 'sps_sao_enabled_flag'], ['8.8.1', GEN, 28435, 'sps_alf_enabled_flag'], ['8.8.3.2', DB1, 28576, 'sh_deblocking_filter_disabled_flag']] },
          { id: 't-io', name: '단계 사이의 배열', ko: 'recPicture · saoPicture · alfPicture · ccAlfPicture',
            text: '디블로킹은 recPictureL·Cb·Cr(디블로킹 전)를 받아 같은 이름의 배열을 고친다. SAO는 "디블로킹이 끝난 뒤" CTB 단위로 돌고, saoPicture를 recPicture로 초기화한 뒤 CTB마다 고친다. ALF는 alfPicture를 recPicture로 초기화하고 루마·크로마 CTB를 거른 뒤, 크로마 결과를 ccAlfPicture에 복사하고 CC-ALF를 그 위에 더한다. CC-ALF의 루마 입력은 ALF 과정의 입력 recPictureL — 루마 ALF 전 샘플(SAO가 켜졌으면 SAO 뒤, 아니면 디블로킹 뒤)이다.',
            links: [{ href: '#fig-chain', label: '흐름 그림 →' }],
            refs: [['8.8.3.1', GEN, 28492, 'recPicture'], ['8.8.4.1', GEN, 30035, 'deblocking'], ['8.8.4.1', GEN, 30037, 'saoPicture'], ['8.8.5.1', GEN, 30163, 'alfPicture'], ['8.8.5.1', GEN, 30175, 'ccAlfPicture'], ['8.8.5.1', GEN, 30179, 'recPicture'], ['8.8.5.7', CCF, 30788, 'recPicture']] },
          { id: 't-across', name: '경계에서 끄기', ko: '`pps_loop_filter_across_*` · `sps_loop_filter_across_subpic_enabled_flag`',
            text: '타일·슬라이스·서브픽처 경계를 넘는 인루프 필터(디블로킹·SAO·ALF)는 `pps_loop_filter_across_tiles_enabled_flag`·`pps_loop_filter_across_slices_enabled_flag`·`sps_loop_filter_across_subpic_enabled_flag`[ i ]가 0이면 꺼진다. 디블로킹은 그 경계 위 모서리를 거르지 않고(filterEdgeFlag = 0), SAO는 이웃이 경계 너머면 edgeIdx = 0, ALF·CC-ALF는 경계 너머 샘플을 경계 쪽 샘플로 채운다(8.8.5.5·8.8.5.6). 그림 경계 위 모서리는 늘 거르지 않는다.',
            refs: [['7.4.3.5', PPSS, 11807, 'pps_loop_filter_across_tiles_enabled_flag'], ['7.4.3.5', PPSS, 11839, 'pps_loop_filter_across_slices_enabled_flag'], ['7.4.3.4', SPSS, 11272, 'sps_loop_filter_across_subpic_enabled_flag'],
              ['8.8.3.2', DB1, 28584, 'sps_loop_filter_across_subpic_enabled_flag'], ['8.8.4.2', CTBM, 30099, 'pps_loop_filter_across_slices_enabled_flag'], ['8.8.5.5', BPD, 30646, 'pps_loop_filter_across_slices_enabled_flag'], ['8.8.3.1', GEN, 28502, 'boundary of the picture']] },
          { id: 't-vb', name: '가상 경계', ko: 'VirtualBoundariesPresentFlag · VirtualBoundaryPosX·Y',
            text: '`sps_virtual_boundaries_enabled_flag`가 켜면 SPS(`sps_virtual_boundaries_present_flag`) 또는 PH(`ph_virtual_boundaries_present_flag`)가 수직·수평 경계를 각각 많아야 3개, 위치를 8 루마 샘플 단위로 보낸다(VirtualBoundaryPosX = ( `…_pos_x_minus1` + 1 ) × 8). 두 경계 사이는 CtbSizeY 이상이어야 한다. 경계 위 디블로킹 모서리는 bS = 0, SAO는 경계 양옆 샘플의 edgeIdx = 0(경계와 나란한 방향의 클래스는 제외), ALF는 경계 너머를 채운다.',
            refs: [['7.4.3.4', SPSS, 11617, 'sps_virtual_boundaries_enabled_flag'], ['7.4.3.8', PHS, 12099, 'VirtualBoundariesPresentFlag'], ['7.4.3.8', PHS, 12116, 'VirtualBoundaryPosX'], ['7.4.3.8', PHS, 12120, 'CtbSizeY'],
              ['7.4.3.4', SPSS, 11625, 'sps_num_ver_virtual_boundaries'], ['8.8.3.5', BSD, 28966, 'VirtualBoundaryPosX'], ['8.8.4.2', CTBM, 30103, 'VirtualBoundaryPosX'], ['8.8.5.5', BPD, 30640, 'VirtualBoundaryPosY']] },
          { id: 't-special', name: '팔레트·BDPCM 블록', ko: '`pred_mode_plt_flag` · `intra_bdpcm_*_flag`',
            text: '디블로킹은 모서리 양쪽이 모두 BDPCM(`intra_bdpcm_luma_flag` 또는 크로마는 `intra_bdpcm_chroma_flag` = 1)이면 그 모서리를 거르지 않고(bS = 0), 팔레트 CU(`pred_mode_plt_flag` = 1) 쪽 샘플은 걸러진 값 대신 입력 값을 그대로 둔다(짧은 필터는 nDp·nDq = 0). 이 규격본의 루프 필터 절에는 PCM·무손실(transquant bypass) 조건이 없다.',
            refs: [['8.8.3.1', GEN, 28520, 'intra_bdpcm_luma_flag'], ['8.8.3.5', BSD, 28986, 'intra_bdpcm_luma_flag'], ['8.8.3.5', BSD, 28988, 'intra_bdpcm_chroma_flag'], ['8.8.3.6.7', FSH, 29839, 'pred_mode_plt_flag'], ['8.8.3.6.8', FLO, 29949, 'pred_mode_plt_flag'], ['8.8.3.6.10', FCS, 30023, 'pred_mode_plt_flag']] }
        ] },
        { id: 'g-lmcs', name: 'LMCS', ko: 'luma mapping with chroma scaling', tools: [
          { id: 't-lmcsmodel', name: '16구간 모델', ko: 'lmcsCW · InputPivot · LmcsPivot · ScaleCoeff · InvScaleCoeff',
            text: 'OrgCW = ( 1 << BitDepth ) / 16. `lmcs_min_bin_idx`..LmcsMaxBinIdx(= 15 − `lmcs_delta_max_bin_idx`) 구간은 lmcsCW[ i ] = OrgCW + lmcsDeltaCW[ i ](부호 `lmcs_delta_sign_cw_flag`, 크기 `lmcs_delta_abs_cw` — `lmcs_delta_cw_prec_minus1` + 1비트), 밖은 0. InputPivot[ i ] = i × OrgCW, LmcsPivot[ i + 1 ] = LmcsPivot[ i ] + lmcsCW[ i ], ScaleCoeff = ( lmcsCW × 2^11 + ( 1 << ( Log2( OrgCW ) − 1 ) ) ) >> Log2( OrgCW ), InvScaleCoeff = OrgCW × 2^11 / lmcsCW(0이면 0). lmcsCW는 OrgCW >> 3 .. ( OrgCW << 3 ) − 1, 합은 ( 1 << BitDepth ) − 1 이하.',
            links: [{ href: '#fig-lmcs', label: '곡선 →' }],
            refs: [['7.4.3.19', LMS, 12721, 'LmcsMaxBinIdx'], ['7.4.3.19', LMS, 12723, 'lmcs_delta_cw_prec_minus1'], ['7.4.3.19', LMS, 12737, 'OrgCW'], ['7.4.3.19', LMS, 12749, 'lmcsCW'], ['7.4.3.19', LMS, 12751, 'OrgCW'],
              ['7.4.3.19', LMS, 12757, 'lmcsCW'], ['7.4.3.19', LMS, 12761, 'InputPivot'], ['7.4.3.19', LMS, 12768, 'ScaleCoeff'], ['7.4.3.19', LMS, 12772, 'InvScaleCoeff']] },
          { id: 't-fwdmap', name: '순방향 매핑이 쓰이는 자리', ko: 'predMapSamples (식 1214)',
            text: '`sh_lmcs_used_flag` = 1인 슬라이스의 루마 복원(8.7.5.2)은 MODE_INTER이고 `ciip_flag` = 0인 CU의 예측 샘플만 idxY = pred >> Log2( OrgCW ), predMap = LmcsPivot[ idxY ] + ( ( ScaleCoeff[ idxY ] × ( pred − InputPivot[ idxY ] ) + 2^10 ) >> 11 )로 옮긴 뒤 잔차를 더하고 Clip1한다. MODE_INTRA·MODE_IBC·MODE_PLT CU와 CIIP CU는 predSamples를 그대로 predMapSamples로 쓴다. CIIP는 결합 전에 인터 예측 루마를 같은 꼴에 Clip1을 씌운 식으로 매핑한다(8.5.6.7, 식 997).',
            links: [{ href: '#fig-lmcs', label: '계산기 →' }],
            refs: [['8.7.5.1', GEN, 28248, 'sh_lmcs_used_flag'], ['8.7.5.2', REC2, 28300, 'MODE_INTRA'], ['8.7.5.2', REC2, 28306, 'ciip_flag'], ['8.7.5.2', REC2, 28310, 'idxY'], ['8.7.5.2', REC2, 28312, 'ScaleCoeff'], ['8.7.5.2', REC2, 28317, 'Clip1'], ['8.5.6.7', CIIP, 24859, 'sh_lmcs_used_flag']] },
          { id: 't-invmap', name: '역매핑', ko: '8.8.2 · idxYInv',
            text: '체인 첫 단계에서 그림의 모든 루마 샘플에, 그 샘플이 든 슬라이스의 `sh_lmcs_used_flag`가 1이면 역매핑을 건다. 구간 idxYInv는 `lmcs_min_bin_idx`부터 올라가며 샘플 < LmcsPivot[ idxYInv + 1 ]이면 멈추는 고리의 값(끝까지 안 멈추면 LmcsMaxBinIdx + 1)에 Min( ·, 15 )를 건 것이고, invSample = InputPivot[ idxYInv ] + ( ( InvScaleCoeff[ idxYInv ] × ( 샘플 − LmcsPivot[ idxYInv ] ) + 2^10 ) >> 11 ), 결과는 Clip1. 크로마에는 역매핑이 없다.',
            links: [{ href: '#fig-lmcs', label: '계산기 →' }],
            refs: [['8.8.2.1', GEN, 28449, 'lumaSample'], ['8.8.2.2', INV2, 28459, 'sh_lmcs_used_flag'], ['8.8.2.2', INV2, 28465, 'InvScaleCoeff'], ['8.8.2.2', INV2, 28470, 'Clip1'], ['8.8.2.3', INV3, 28482, 'LmcsMaxBinIdx'], ['8.8.2.3', INV3, 28486, 'Min']] },
          { id: 't-crs', name: '크로마 잔차 스케일링', ko: 'ChromaScaleCoeff · varScale',
            text: 'ChromaScaleCoeff[ i ] = OrgCW × 2^11 / ( lmcsCW[ i ] + lmcsDeltaCrs )(lmcsCW = 0이면 2^11), lmcsDeltaCrs는 `lmcs_delta_abs_crs`(u(3))와 부호. 크로마 TB마다 루마 자리 ( xCurrY / sizeY × sizeY, yCurrY / sizeY × sizeY )(sizeY = Min( CtbSizeY, 64 ))를 품은 CU의 왼쪽 열·위 행 복원 루마(가용한 쪽, 각 sizeY개)를 평균해 invAvgLuma를 만들고(둘 다 없으면 1 << ( BitDepth − 1 )), 그 구간의 ChromaScaleCoeff로, 잔차를 Clip3( −( 1 << BitDepth ), ( 1 << BitDepth ) − 1, r )로 자른 뒤 Sign( r ) × ( ( Abs( r ) × varScale + 2^10 ) >> 11 )로 바꾼다(계수가 있거나 ACT CU일 때. 둘 다 아니면 예측을 그대로 둔다). 건너뛰는 조건: `ph_chroma_residual_scale_flag` = 0, `sh_lmcs_used_flag` = 0, nCurrSw × nCurrSh ≤ 4, MODE_PLT, Cb·Cr 계수 모두 없고 `cu_act_enabled_flag` = 0.',
            links: [{ href: '#fig-lmcs', label: '계산기 →' }],
            refs: [['7.4.3.19', LMS, 12783, 'lmcsDeltaCrs'], ['7.4.3.19', LMS, 12792, 'ChromaScaleCoeff'], ['8.7.5.3', REC3, 28338, 'sizeY'], ['8.7.5.3', REC3, 28344, 'ph_chroma_residual_scale_flag'], ['8.7.5.3', REC3, 28352, 'cu_act_enabled_flag'],
              ['8.7.5.3', REC3, 28360, 'xCuCb'], ['8.7.5.3', REC3, 28386, 'invAvgLuma'], ['8.7.5.3', REC3, 28390, 'invAvgLuma'], ['8.7.5.3', REC3, 28396, 'ChromaScaleCoeff'], ['8.7.5.3', REC3, 28405, 'varScale']] },
          { id: 't-lmcslayers', name: '켜는 계층', ko: 'SPS · PH · SH · APS',
            text: '`sps_lmcs_enabled_flag`가 CLVS에서 켜고, PH가 `ph_lmcs_enabled_flag`와 `ph_lmcs_aps_id`(LMCS_APS, id 0..3), 크로마가 있으면 `ph_chroma_residual_scale_flag`를 읽는다. 슬라이스는 `sh_lmcs_used_flag`로 쓸지 정한다 — 없으면 PH가 슬라이스 헤더 안에 있을 때만 `ph_lmcs_enabled_flag`, 아니면 0. APS의 `lmcs_delta_cw_prec_minus1`은 0..BitDepth − 2여야 한다.',
            refs: [['7.4.3.4', SPSS, 11467, 'sps_lmcs_enabled_flag'], ['7.3.2.8', PH, 4587, 'ph_lmcs_enabled_flag'], ['7.4.3.8', PHS, 12069, 'ph_lmcs_aps_id'], ['7.4.3.8', PHS, 12077, 'lmcs_delta_cw_prec_minus1'], ['7.4.3.6', APSS, 11955, 'LMCS_APS'], ['7.4.8', SHS, 13486, 'sh_lmcs_used_flag']] }
        ] },
        { id: 'g-dbf', name: '디블로킹', ko: 'deblocking filter · 8.8.3', tools: [
          { id: 't-edges', name: '거르는 모서리와 차례', ko: 'edgeIdc · 격자',
            text: '변환 블록 모서리와 서브블록 모서리를 거른다. 변환 블록 모서리는 루마 4×4 격자, 크로마 8×8 격자 위만(gridSize = cIdx = = 0 ? 4 : 8) 대상이다. 서브블록 모서리(affine·서브블록 머지 CU, 8.8.3.4)는 루마에서 sbW = Max( 8, nCbW / numSbX ) 간격으로 edgeIdc = 2가 되고, 크로마의 서브블록 모서리는 그 TU 모서리가 아니면 거르지 않는다. 루마를 다 거른 뒤 크로마를, 각 성분은 그림 전체의 수직 모서리 먼저, 그 결과로 수평 모서리를 거른다. 제외: 그림 경계, 차단된 서브픽처·타일·슬라이스 경계, 가상 경계, `sh_deblocking_filter_disabled_flag` = 1인 슬라이스 안과 그 위·왼쪽 경계, 양쪽 BDPCM.',
            refs: [['8.8.3.1', GEN, 28496, 'vertical'], ['8.8.3.1', GEN, 28500, 'subblock'], ['8.8.3.1', GEN, 28516, 'luma'], ['8.8.3.1', GEN, 28518, 'chroma'], ['8.8.3.1', GEN, 28524, 'chroma subblocks'],
              ['8.8.3.3', TBB, 28650, 'gridSize'], ['8.8.3.4', SBB, 28776, 'sbW'], ['8.8.3.4', SBB, 28786, 'edgeIdc'], ['8.8.3.1', GEN, 28546, 'DUAL_TREE_CHROMA']] },
          { id: 't-bs', name: '경계 강도', ko: 'bS 0 · 1 · 2',
            text: '루마는 모서리 4샘플, 크로마는 2샘플마다 bS를 정한다. 차례: edgeIdc = 0이면 0, 가상 경계 위면 0, 양쪽 BDPCM이면 0 → 어느 쪽이 MODE_INTRA면 2 → 어느 쪽이 CIIP면 2 → 변환 블록 모서리이고 그 성분 계수가 어느 쪽에 있으면 1(Cb·Cr는 JCCR 플래그 포함) → 루마이고 edgeIdc = 2(부호화 블록 모서리·서브블록 모서리)면 예측 모드가 다르거나, 둘 다 IBC로 블록 벡터 성분 차 ≥ 8(1/16 단위), 참조 그림이나 벡터 수가 다르거나, 벡터 성분 차 ≥ 8이면 1 → 그 밖 0. 크로마 bS에는 움직임 조건이 없다.',
            links: [{ href: '#fig-bs', label: '판정기 →' }, { href: '#vt-bs', label: '표 →' }],
            refs: [['8.8.3.5', BSD, 28964, 'edgeIdc'], ['8.8.3.5', BSD, 28966, 'VirtualBoundaryPosX'], ['8.8.3.5', BSD, 28990, 'MODE_INTRA'], ['8.8.3.5', BSD, 28992, 'ciip_flag'], ['8.8.3.5', BSD, 28994, 'transform block edge'],
              ['8.8.3.5', BSD, 29002, 'edgeIdc'], ['8.8.3.5', BSD, 29006, 'IBC'], ['8.8.3.5', BSD, 29008, 'reference pictures'], ['8.8.3.5', BSD, 29016, 'motion vector'], ['8.8.3.5', BSD, 29028, 'set equal to 0']] },
          { id: 't-maxlen', name: '최대 필터 길이', ko: 'maxFilterLengthPs · maxFilterLengthQs',
            text: '루마 변환 블록 모서리: 어느 쪽 변환 블록이 모서리에 수직인 방향으로 4 이하면 양쪽 1, 아니면 그쪽이 32 이상이면 7, 아니면 3. 크로마: 양쪽 다 8 이상이면 3, 아니면 1 — 단 수평 모서리가 크로마 CTB 위 경계면 P = 1, Q = 3. 서브블록 모서리(8.8.3.4)는 길이를 줄인다: 부호화 블록 모서리(x = 0)는 서브블록 쪽만 Min( 5, · ), CU 안에서는 변환 모서리와 겹치면 Min( 5, · ), 변환 모서리에서 4 떨어지면 1, 첫·마지막 안쪽 서브블록 모서리(xEdge = 1·( nCbW / 8 ) − 1)나 변환 모서리에서 sbW 떨어지면 2, 그 밖 3. 루마의 수평 모서리가 CTB 위 경계면 P쪽은 긴 필터를 쓰지 않는다(sidePisLargeBlk = 0).',
            links: [{ href: '#fig-dbf', label: '계산기 →' }],
            refs: [['8.8.3.3', TBB, 28674, 'maxFilterLengthQs'], ['8.8.3.3', TBB, 28676, 'maxFilterLengthQs'], ['8.8.3.3', TBB, 28690, 'maxFilterLengthPs'], ['8.8.3.3', TBB, 28738, 'maxFilterLengthPs'],
              ['8.8.3.4', SBB, 28794, 'maxFilterLengthQs'], ['8.8.3.4', SBB, 28814, 'maxFilterLengthPs'], ['8.8.3.4', SBB, 28830, 'maxFilterLengthPs'], ['8.8.3.6.2', DLE, 29219, 'CtbSizeY']] },
          { id: 't-betatc', name: 'β · tC', ko: 'Table 43 · qP · LADF',
            text: '루마: qP = ( ( QpQ + QpP + 1 ) >> 1 ) + qpOffset(QpQ·QpP는 양쪽 CU의 QpY). β′는 Table 43에서 Q = Clip3( 0, 63, qP + ( `sh_luma_beta_offset_div2` << 1 ) ), β = β′ × ( 1 << ( BitDepth − 8 ) ). tC′는 Q = Clip3( 0, 65, qP + 2 × ( bS − 1 ) + ( `sh_luma_tc_offset_div2` << 1 ) ), BitDepth < 10이면 tC = ( tC′ + ( 1 << ( 9 − BitDepth ) ) ) >> ( 10 − BitDepth ), 아니면 tC = tC′ × ( 1 << ( BitDepth − 10 ) ). 오프셋은 q0,0이 든 슬라이스 값. `sps_ladf_enabled_flag`면 lumaLevel = ( p0,0 + p0,3 + q0,0 + q0,3 ) >> 2가 넘는 구간의 `sps_ladf_qp_offset`(가장 낮은 구간은 `sps_ladf_lowest_interval_qp_offset`)이 qpOffset이다. 크로마는 QpC = ( QpQ − QpBdOffset + QpP − QpBdOffset + 1 ) >> 1(Qp′Cb·Qp′Cr, TuCResMode 2면 Qp′CbCr)에 Cb·Cr 오프셋을 쓴다.',
            links: [{ href: '#fig-dbf', label: '계산기 →' }, { href: '#vt-betatc', label: '표 →' }],
            refs: [['8.8.3.6.2', DLE, 29142, 'lumaLevel'], ['8.8.3.6.2', DLE, 29147, 'SpsLadfIntervalLowerBound'], ['8.8.3.6.2', DLE, 29159, 'qP'], ['8.8.3.6.2', DLE, 29163, 'sh_luma_beta_offset_div2'], ['8.8.3.6.2', DLE, 29169, 'BitDepth'],
              ['8.8.3.6.2', DLE, 29173, 'sh_luma_tc_offset_div2'], ['8.8.3.6.2', DLE, 29181, 'BitDepth'], ['8.8.3.6.2', DLE, 29185, 'BitDepth'], ['8.8.3.6.4', DCE, 29559, 'TuCResMode'], ['8.8.3.6.4', DCE, 29577, 'QpBdOffset'], ['8.8.3.6.2', DLE, 29389, 'Table 43']] },
          { id: 't-dbfdecision', name: '루마 결정', ko: 'dE · dEp · dEq',
            text: '줄 0과 줄 3에서 dp = Abs( p2 − 2p1 + p0 ), dq 같은 꼴, sp = Abs( p3 − p0 ), sq, spq = Abs( p0 − q0 )를 구한다. 한쪽이라도 길이 > 3(sidePisLargeBlk·sideQisLargeBlk)이면 p3..p7까지 넓힌 dL을 β와 비교하고, 두 줄 모두 8.8.3.6.6 판정(dpq < sThr2, sp + sq < sThr1, spq < ( 5tC + 1 ) >> 1 — 큰 쪽이 있으면 sThr1 = 3β >> 5, sThr2 = β >> 4)을 넘으면 dE = 3(긴 필터). 아니면 d = dp0 + dq0 + dp3 + dq3 < β일 때 dE = 1, 양쪽 길이가 2보다 크고 두 줄 모두 짧은 판정(sThr1 = β >> 3, sThr2 = β >> 2)을 넘으면 dE = 2(강 필터, 길이 3). 양쪽 길이가 1보다 크고 dp·dq < ( β + ( β >> 1 ) ) >> 3이면 dEp·dEq = 1(p1·q1도 고침).',
            links: [{ href: '#fig-dbf', label: '계산기 →' }],
            refs: [['8.8.3.6.2', DLE, 29191, 'dp0'], ['8.8.3.6.2', DLE, 29201, 'sp0'], ['8.8.3.6.2', DLE, 29215, 'sidePisLargeBlk'], ['8.8.3.6.2', DLE, 29291, 'dL'], ['8.8.3.6.2', DLE, 29339, 'dE'],
              ['8.8.3.6.2', DLE, 29353, 'd'], ['8.8.3.6.2', DLE, 29381, 'dE'], ['8.8.3.6.2', DLE, 29383, 'dEp'], ['8.8.3.6.6', DLS, 29749, 'sThr1'], ['8.8.3.6.6', DLS, 29755, 'sThr1'], ['8.8.3.6.6', DLS, 29767, '5']] },
          { id: 't-dbfluma', name: '루마 필터', ko: '강 · 약 · 긴 필터',
            text: '강 필터(dE = 2)는 양쪽 3샘플을 고치고 p0′·q0′는 ±3tC, p1′·q1′는 ±2tC, p2′·q2′는 ±tC 안으로 자른다. 약 필터(dE = 1)는 ∆ = ( 9 × ( q0 − p0 ) − 3 × ( q1 − p1 ) + 8 ) >> 4가 Abs( ∆ ) < 10tC일 때만 ∆를 ±tC로 잘라 p0·q0에 더하고 빼며, dEp·dEq면 p1·q1을 ±( tC >> 1 ) 안에서 고친다. 긴 필터(dE = 3)는 길이 조합별 refMiddle과 refP = ( pmax + pmax−1 + 1 ) >> 1로 pi′ = ( refMiddle × fi + refP × ( 64 − fi ) + 32 ) >> 6을 pi ± ( tC × tCPDi >> 1 ) 안으로 자른다(길이 7: f = 59·50·41·32·23·14·5, 5: 58·45·32·19·6, 3: 53·32·11).',
            links: [{ href: '#fig-dbf', label: '계산기 →' }, { href: '#vt-longfilt', label: '표 →' }],
            refs: [['8.8.3.6.3', FLE, 29435, 'dE'], ['8.8.3.6.7', FSH, 29795, 'Clip3'], ['8.8.3.6.7', FSH, 29811, '∆'], ['8.8.3.6.7', FSH, 29813, 'Abs'], ['8.8.3.6.7', FSH, 29827, '∆p'],
              ['8.8.3.6.8', FLO, 29861, 'refMiddle'], ['8.8.3.6.8', FLO, 29897, 'refP'], ['8.8.3.6.8', FLO, 29905, '59'], ['8.8.3.6.8', FLO, 29943, 'refMiddle']] },
          { id: 't-dbfchroma', name: '크로마 결정과 필터', ko: '8.8.3.6.4 · 8.8.3.6.10',
            text: '두 쪽 길이가 1이고 bS ≠ 2면 거르지 않는다. Q 길이가 3이면 줄 0과 줄 n1(모서리 방향 부표본비 2면 1, 아니면 3)에서 d < β이고 두 줄 모두 8.8.3.6.9(dpq < β >> 2, Abs( p3 − p0 ) + Abs( q0 − q3 ) < β >> 3, Abs( p0 − q0 ) < ( 5tC + 1 ) >> 1)를 넘어야 길이 3을 지키고, 아니면 양쪽 1. 길이 3·3은 강 필터(양쪽 3샘플, ±tC), P 1·Q 3은 p0·q0..q2를 고치는 필터, 그 밖은 ∆ = Clip3( −tC, tC, ( ( ( q0 − p0 ) << 2 ) + p1 − q1 + 4 ) >> 3 )의 약 필터다.',
            links: [{ href: '#fig-dbf', label: '계산기 →' }],
            refs: [['8.8.3.6.4', DCE, 29607, 'maxFilterLengthP'], ['8.8.3.6.4', DCE, 29613, 'n1'], ['8.8.3.6.4', DCE, 29655, 'dSam0'], ['8.8.3.6.9', DCS, 29967, 'β'], ['8.8.3.6.9', DCS, 29969, 'β'],
              ['8.8.3.6.10', FCS, 29991, 'maxFilterLengthP'], ['8.8.3.6.10', FCS, 30005, 'maxFilterLengthP'], ['8.8.3.6.10', FCS, 30017, '∆']] },
          { id: 't-dbfctrl', name: '켜고 끄는 구문과 오프셋 상속', ko: 'PPS → PH → SH',
            text: '`pps_deblocking_filter_control_present_flag` = 0이면 모든 슬라이스에 오프셋 0으로 디블로킹을 건다. 1이면 PPS가 기본 끄기(`pps_deblocking_filter_disabled_flag`)와 오프셋(−12..12)을 주고, `pps_deblocking_filter_override_enabled_flag`면 PH(`pps_dbf_info_in_ph_flag` = 1) 또는 SH가 `*_deblocking_params_present_flag`로 끄기·오프셋을 다시 보낸다. 없으면 SH ← PH ← PPS 차례로 물려받고, Cb·Cr 오프셋은 `pps_chroma_tool_offsets_present_flag` = 0이면 같은 계층의 루마 값을 쓴다.',
            refs: [['7.4.3.5', PPSS, 11879, 'pps_deblocking_filter_control_present_flag'], ['7.4.3.5', PPSS, 11881, 'pps_deblocking_filter_override_enabled_flag'], ['7.4.3.5', PPSS, 11891, 'pps_luma_beta_offset_div2'],
              ['7.4.3.8', PHS, 12281, 'pps_deblocking_filter_disabled_flag'], ['7.4.8', SHS, 13588, 'ph_deblocking_filter_disabled_flag'], ['7.4.8', SHS, 13590, 'ph_luma_beta_offset_div2'], ['7.4.8', SHS, 13598, 'pps_chroma_tool_offsets_present_flag']] }
        ] },
        { id: 'g-sao', name: 'SAO', ko: 'sample adaptive offset · 8.8.4', tools: [
          { id: 't-saoparam', name: 'CTB 파라미터와 병합', ko: '`sao( )` · merge',
            text: 'CTU마다 `sao( rx, ry )`를 읽는다(슬라이스가 루마 또는 크로마 SAO를 쓸 때). 왼쪽 CTB가 같은 타일에 있으면 `sao_merge_left_flag`, 아니고 위 CTB가 같은 타일·같은 슬라이스 줄에 있으면 `sao_merge_up_flag` — 1이면 종류·클래스·밴드 위치·오프셋을 그 CTB에서 그대로 가져온다. 아니면 성분마다(Cb·Cr는 `sao_type_idx_chroma`·`sao_eo_class_chroma`를 함께 씀) `sao_type_idx_luma`/`_chroma`(0 없음, 1 밴드, 2 에지), `sao_offset_abs` 4개, 밴드면 부호와 `sao_band_position`, 에지면 `sao_eo_class_luma`/`_chroma`를 읽는다.',
            links: [{ href: '#fig-sao', label: '계산기 →' }],
            refs: [['7.3.11.2', CTU, 6630, 'sh_sao_luma_used_flag'], ['7.3.11.3', SAO, 6914, 'leftCtbAvailable'], ['7.3.11.3', SAO, 6934, 'upCtbAvailable'], ['7.4.12.3', SAOS, 13855, 'sao_merge_left_flag'], ['7.4.12.3', SAOS, 13883, 'Table 10'], ['7.3.11.3', SAO, 7023, 'cIdx']] },
          { id: 't-saooffset', name: '오프셋 값', ko: 'SaoOffsetVal',
            text: 'SaoOffsetVal[ 0 ] = 0, SaoOffsetVal[ i + 1 ] = ( 1 − 2 × `sao_offset_sign_flag` ) × ( `sao_offset_abs` << ( BitDepth − Min( 10, BitDepth ) ) )(i = 0..3). `sao_offset_abs`의 최댓값은 ( 1 << ( Min( BitDepth, 10 ) − 5 ) ) − 1(10비트 31). 에지 오프셋은 부호를 보내지 않고 i = 0·1을 양수, i = 2·3을 음수로 둔다.',
            links: [{ href: '#fig-sao', label: '계산기 →' }],
            refs: [['7.4.12.3', SAOS, 13922, 'SaoOffsetVal'], ['7.4.12.3', SAOS, 13923, 'BitDepth'], ['7.4.12.3', SAOS, 13912, 'sao_offset_sign_flag'], ['7.4.12.3', SAOS, 13914, 'sao_offset_sign_flag'], ['9.3.3.1', GEN, 37937, 'cMax']] },
          { id: 't-saoband', name: '밴드 오프셋', ko: 'SaoTypeIdx 1 · bandTable',
            text: 'bandShift = BitDepth − 5로 샘플 범위를 32밴드로 나눈다. bandTable은 ( k + `sao_band_position` ) & 31 칸(k = 0..3)에 k + 1을 두고 나머지는 0 — 연속 4밴드이며 31 다음은 0으로 감긴다. bandIdx = bandTable[ 샘플 >> bandShift ], 결과는 Clip3( 0, ( 1 << BitDepth ) − 1, 샘플 + SaoOffsetVal[ bandIdx ] ).',
            links: [{ href: '#fig-sao', label: '계산기 →' }],
            refs: [['8.8.4.2', CTBM, 30129, 'bandShift'], ['8.8.4.2', CTBM, 30136, 'bandTable'], ['8.8.4.2', CTBM, 30138, 'bandIdx'], ['8.8.4.2', CTBM, 30143, 'SaoOffsetVal']] },
          { id: 't-saoedge', name: '에지 오프셋', ko: 'SaoTypeIdx 2 · edgeIdx',
            text: 'SaoEoClass(0 가로, 1 세로, 2 135°, 3 45°)가 Table 44의 이웃 두 개를 고른다. edgeIdx = 2 + Sign( 샘플 − 이웃 0 ) + Sign( 샘플 − 이웃 1 ), 그다음 0·1·2는 ( edgeIdx = = 2 ) ? 0 : edgeIdx + 1로 바꾼다 — 결과 0은 오프셋 없음, 1..4가 SaoOffsetVal 색인이다. 이웃이 그림 밖, 차단된 서브픽처·슬라이스·타일 너머면 0, 가상 경계 양옆 샘플도 0(수직 경계는 클래스 1, 수평 경계는 클래스 0 제외).',
            links: [{ href: '#fig-sao', label: '계산기 →' }, { href: '#vt-saoeo', label: '표 →' }],
            refs: [['8.8.4.2', CTBM, 30083, 'Table 44'], ['8.8.4.2', CTBM, 30095, 'outside'], ['8.8.4.2', CTBM, 30105, 'SaoEoClass'], ['8.8.4.2', CTBM, 30109, 'SaoEoClass'], ['8.8.4.2', CTBM, 30115, 'edgeIdx'],
              ['8.8.4.2', CTBM, 30120, 'edgeIdx'], ['8.8.4.2', CTBM, 30125, 'SaoOffsetVal'], ['7.4.12.3', SAOS, 13959, 'Table 11']] },
          { id: 't-saoctb', name: 'CTB 단위 적용', ko: '8.8.4.1',
            text: 'SAO는 디블로킹이 끝난 그림에 CTB 단위로 건다. 루마는 `sh_sao_luma_used_flag`, 크로마는 `sh_sao_chroma_used_flag`인 슬라이스의 CTB만 고치고, 크로마 CTB 크기는 ( 1 << CtbLog2SizeY ) / SubWidthC × / SubHeightC다. 이웃 샘플은 SAO 전(디블로킹 뒤) 값으로 비교한다.',
            refs: [['8.8.4.1', GEN, 30035, 'deblocking'], ['8.8.4.1', GEN, 30041, 'sh_sao_luma_used_flag'], ['8.8.4.1', GEN, 30043, 'sh_sao_chroma_used_flag'], ['8.8.4.2', CTBM, 30115, 'recPicture']] }
        ] },
        { id: 'g-alf', name: 'ALF', ko: 'adaptive loop filter · 8.8.5', tools: [
          { id: 't-alfclass', name: '4×4 블록 분류', ko: 'filtIdx · transposeIdx',
            text: '루마 4×4 블록마다 둘레 8×8(i = −2..5, j = minY..maxY)에서 i·j의 홀짝이 같은 자리만 1D 라플라시안 Abs( 2c − 양옆 )을 가로·세로·두 대각으로 더해 sumH·sumV·sumD0·sumD1을 만든다. 가로세로와 대각 중 비가 큰 쪽(d1 × hv0 > hv1 × d0이면 대각)이 dir1, 그 세기 dirS = ( hvd1 × 2 > 9 × hvd0 ) ? 2 : ( hvd1 > 2 × hvd0 ) ? 1 : 0. 활동도 avgVar = varTab[ Clip3( 0, 15, ( sumOfHV × ac ) >> ( BitDepth − 1 ) ) ](0..4). filtIdx = avgVar + ( dirS ≠ 0이면 ( ( ( dir1 & 1 ) << 1 ) + dirS ) × 5 ) — 25클래스, transposeIdx = transposeTable[ dir1 × 2 + ( dir2 >> 1 ) ].',
            links: [{ href: '#fig-alf', label: '분류기 →' }],
            refs: [['8.8.5.3', ALFT, 30357, 'sumH'], ['8.8.5.3', ALFT, 30391, 'even'], ['8.8.5.3', ALFT, 30413, 'sumH'], ['8.8.5.3', ALFT, 30471, 'dir1'], ['8.8.5.3', ALFT, 30475, 'dirS'],
              ['8.8.5.3', ALFT, 30479, 'varTab'], ['8.8.5.3', ALFT, 30481, 'avgVar'], ['8.8.5.3', ALFT, 30488, 'transposeIdx'], ['8.8.5.3', ALFT, 30494, 'filtIdx'], ['7.4.3.18', ALFS, 12389, 'NumAlfFilters']] },
          { id: 't-alfshape', name: '7×7 마름모와 전치', ko: 'idx[ ] · 계수 12개',
            text: '루마 필터는 7×7 마름모의 대칭 자리 12쌍에 계수 f[ 0..11 ]를 곱한다(가운데는 계수 없이 기준). transposeIdx가 0이면 idx = 0..11 그대로, 1·2·3이면 식 1443~1445의 순열로 같은 계수를 다른 자리에 놓는다. 크로마는 5×5 마름모, 계수 6개에 전치가 없다.',
            links: [{ href: '#fig-alf', label: '분류기 →' }, { href: '#vt-alfidx', label: '표 →' }],
            refs: [['8.8.5.2', ALFL, 30222, 'idx'], ['8.8.5.2', ALFL, 30226, 'idx'], ['8.8.5.2', ALFL, 30230, 'idx'], ['8.8.5.2', ALFL, 30234, 'idx'], ['8.8.5.2', ALFL, 30260, 'sum'], ['8.8.5.4', ALFC, 30548, 'sum']] },
          { id: 't-alfsum', name: '필터 식', ko: '클리핑 차분 · 시프트 · 반올림',
            text: '이웃마다 Clip3( −c[ idx[ k ] ], c[ idx[ k ] ], 이웃 − curr )를 두 자리 합해 f[ idx[ k ] ]를 곱하고 모두 더한 sum으로 curr + ( ( sum + ( 1 << ( alfShiftY − 1 ) ) ) >> alfShiftY )를 만든 뒤 Clip3( 0, ( 1 << BitDepth ) − 1, · )로 자른다. alfShiftY는 보통 7, 가상 경계 바로 옆 두 줄은 10이다. 크로마도 같은 꼴(alfShiftC).',
            links: [{ href: '#fig-alfvb', label: '가상 경계 →' }],
            refs: [['8.8.5.2', ALFL, 30256, 'curr'], ['8.8.5.2', ALFL, 30260, 'Clip3'], ['8.8.5.2', ALFL, 30285, 'alfShiftY'], ['8.8.5.2', ALFL, 30289, 'Clip3'], ['8.8.5.4', ALFC, 30561, 'alfShiftC']] },
          { id: 't-alffixed', name: '고정 필터 세트', ko: 'AlfFixFiltCoeff · AlfClassToFiltMap',
            text: '규격에 필터 64개(AlfFixFiltCoeff[ 0..63 ][ 0..11 ])와 세트 16개의 클래스 → 필터 대응(AlfClassToFiltMap[ 0..15 ][ 0..24 ])이 들어 있다. CTB가 고정 세트를 고르면(AlfCtbFiltSetIdxY < 16) f[ j ] = AlfFixFiltCoeff[ AlfClassToFiltMap[ 세트 ][ filtIdx ] ][ j ], 클리핑 c[ j ] = 2^BitDepth다.',
            links: [{ href: '#fig-alf', label: '분류기 →' }, { href: '#vt-alfmap', label: '대응 표 →' }],
            refs: [['7.4.3.18', ALFS, 12423, 'AlfFixFiltCoeff'], ['7.4.3.18', ALFS, 12507, 'AlfClassToFiltMap'], ['8.8.5.2', ALFL, 30201, 'AlfCtbFiltSetIdxY'], ['8.8.5.2', ALFL, 30205, 'AlfFixFiltCoeff'], ['8.8.5.2', ALFL, 30207, 'BitDepth']] },
          { id: 't-alfaps', name: 'APS 루마 필터와 클래스 병합', ko: '`alf_luma_coeff_delta_idx` · AlfCoeffL',
            text: 'ALF APS는 필터 `alf_luma_num_filters_signalled_minus1` + 1개(많아야 25)를 계수 `alf_luma_coeff_abs`(0..128)·`alf_luma_coeff_sign`으로 보내고, 클래스마다 `alf_luma_coeff_delta_idx`[ filtIdx ](Ceil( Log2( 필터 수 ) )비트)로 어느 필터를 쓸지 정한다 — 여러 클래스가 한 필터를 나눠 쓴다. AlfCoeffL[ id ][ filtIdx ][ j ] = filtCoeff[ `alf_luma_coeff_delta_idx`[ filtIdx ] ][ j ], 값은 −2^7..2^7 − 1. 이름은 delta지만 식 89는 차분이 아니라 색인으로 고른다.',
            refs: [['7.3.2.18', ALFD, 5219, 'alf_luma_coeff_delta_idx'], ['7.4.3.18', ALFS, 12399, 'alf_luma_num_filters_signalled_minus1'], ['7.4.3.18', ALFS, 12401, 'alf_luma_coeff_delta_idx'], ['7.4.3.18', ALFS, 12403, 'alf_luma_coeff_abs'],
              ['7.4.3.18', ALFS, 12415, 'filtCoeff'], ['7.4.3.18', ALFS, 12421, 'alf_luma_coeff_delta_idx'], ['7.4.3.18', ALFS, 12563, 'AlfCoeff']] },
          { id: 't-alfclip', name: '비선형 클리핑', ko: '`alf_luma_clip_idx` · AlfClip (Table 8)',
            text: '`alf_luma_clip_flag` = 1이면 필터·계수마다 `alf_luma_clip_idx`(u(2))를 보내고, AlfClipL = Table 8[ BitDepth ][ clipIdx ] — clipIdx 0..3이 2^BitDepth, 2^( BitDepth − 3 ), 2^( BitDepth − 5 ), 2^( BitDepth − 7 )이다. 플래그가 0이면 clipIdx는 0으로 추론돼 2^BitDepth(사실상 자르지 않음)가 된다. 크로마는 `alf_chroma_clip_flag`·`alf_chroma_clip_idx`로 같은 표를 쓴다.',
            links: [{ href: '#vt-alfclip', label: '표 →' }],
            refs: [['7.4.3.18', ALFS, 12397, 'alf_luma_clip_flag'], ['7.4.3.18', ALFS, 12565, 'alf_luma_clip_idx'], ['7.4.3.18', ALFS, 12567, 'Table 8'], ['7.4.3.18', ALFS, 12592, 'Table 8'], ['7.4.3.18', ALFS, 12594, 'AlfClip']] },
          { id: 't-alfctb', name: 'CTB 단위 선택', ko: '`alf_ctb_flag` · `alf_use_aps_flag`',
            text: '`sh_alf_enabled_flag`인 슬라이스의 CTU마다 `alf_ctb_flag`[ 0 ]으로 루마 CTB를 켜고, 슬라이스가 APS를 하나 이상 가리키면(`sh_num_alf_aps_ids_luma` > 0) `alf_use_aps_flag`로 APS냐 고정 세트냐를 고른다. APS면 `alf_luma_prev_filter_idx`(슬라이스 APS 목록 색인, 목록이 하나면 0)로 AlfCtbFiltSetIdxY = 16 + 색인, 고정이면 `alf_luma_fixed_filter_idx`(0..15)가 그대로 AlfCtbFiltSetIdxY다. 크로마는 `alf_ctb_flag`[ 1·2 ]와 `alf_ctb_filter_alt_idx`.',
            refs: [['7.3.11.2', CTU, 6638, 'sh_alf_enabled_flag'], ['7.3.11.2', CTU, 6650, 'sh_num_alf_aps_ids_luma'], ['7.4.12.2', CTUS, 13831, 'alf_use_aps_flag'], ['7.4.12.2', CTUS, 13837, 'alf_luma_fixed_filter_idx'],
              ['7.4.12.2', CTUS, 13839, 'alf_luma_prev_filter_idx'], ['7.4.12.2', CTUS, 13841, 'alf_luma_fixed_filter_idx'], ['8.8.5.2', ALFL, 30211, 'sh_alf_aps_id_luma']] },
          { id: 't-alfchroma', name: '크로마 ALF', ko: '5×5 · `alf_ctb_filter_alt_idx`',
            text: '크로마는 APS `sh_alf_aps_id_chroma`의 대체 필터(`alf_chroma_num_alt_filters_minus1` + 1개, 많아야 8) 중 CTB마다 `alf_ctb_filter_alt_idx`[ 0(Cb)·1(Cr) ]번을 쓴다. 계수 6개로 5×5 마름모를 거르고, 분류·전치는 없다. 식은 루마와 같은 꼴이고 시프트는 alfShiftC(Table 46).',
            refs: [['7.3.11.2', CTU, 6695, 'alf_ctb_filter_alt_idx'], ['7.4.3.18', ALFS, 12571, 'alf_chroma_num_alt_filters_minus1'], ['8.8.5.1', GEN, 30171, 'alf_ctb_filter_alt_idx'], ['8.8.5.4', ALFC, 30542, 'sh_alf_aps_id_chroma'], ['8.8.5.4', ALFC, 30548, 'sum']] },
          { id: 't-alfvb', name: 'CTB 안 가상 경계', ko: 'Table 45 · 46 · alfShiftY',
            text: '루마 ALF·분류·CC-ALF는 CTB 아래에서 4 루마 행 위(CtbSizeY − 4)를, 크로마 ALF는 2 × SubHeightC 루마 행 위를 경계로 본다. 그 너머 행은 경계 쪽 행으로 채우고(8.8.5.5·8.8.5.6), 필터는 Table 45·46으로 세로 거리를 대칭으로 줄인다 — 루마는 경계 바로 옆 두 줄(CtbSizeY − 5·− 4)이 세로 거리 0과 alfShiftY 10, 그다음 두 줄이 1·1·1, 그다음이 1·2·2. 분류는 y4 = CtbSizeY − 8 블록이 j = −2..3, y4 = CtbSizeY − 4 블록이 j = 0..5만 더하고 ac = 3을 쓴다. CTB 아래 경계가 그림 아래 경계이고 남은 높이가 작으면 applyAlfLineBufBoundary = 0이라 표의 줄이기를 쓰지 않는다.',
            links: [{ href: '#fig-alfvb', label: '보기 →' }, { href: '#vt-alfvb', label: '표 →' }],
            refs: [['8.8.5.2', ALFL, 30236, 'vbOffset'], ['8.8.5.2', ALFL, 30248, 'applyAlfLineBufBoundary'], ['8.8.5.2', ALFL, 30291, 'Table 45'], ['8.8.5.3', ALFT, 30365, 'minY'], ['8.8.5.3', ALFT, 30371, 'minY'],
              ['8.8.5.4', ALFC, 30518, 'vbOffset'], ['8.8.5.4', ALFC, 30567, 'Table 46'], ['8.8.5.5', BPD, 30636, 'clipTopPos'], ['8.8.5.5', BPD, 30656, 'clipBottomPos'], ['8.8.5.6', PAD, 30758, 'botBryPos']] }
        ] },
        { id: 'g-ccalf', name: 'CC-ALF', ko: 'cross-component ALF · 8.8.5.7', tools: [
          { id: 't-ccinput', name: '입력과 출력', ko: 'recPictureL → ccAlfPicture',
            text: 'CC-ALF는 ALF 과정의 루마 입력 recPictureL(루마 ALF 전)을 거르고, 그 값을 크로마 ALF 결과 alfPictureCb·Cr에 더해 ccAlfPictureCb·Cr를 만든다. alfPicture는 ALF 입력 값으로 초기화되므로 크로마 ALF가 꺼진 CTB에도 CC-ALF가 걸릴 수 있다(CTU 구문이 `alf_ctb_cc_cb_idc`를 크로마 `alf_ctb_flag`와 따로 읽는다).',
            links: [{ href: '#fig-chain', label: '흐름 그림 →' }],
            refs: [['8.8.5.1', GEN, 30163, 'alfPicture'], ['8.8.5.1', GEN, 30175, 'ccAlfPicture'], ['8.8.5.1', GEN, 30179, 'recPicture'], ['8.8.5.7', CCF, 30788, 'recPicture'], ['8.8.5.7', CCF, 30826, 'curr'], ['7.3.11.2', CTU, 6728, 'sh_alf_cc_cb_enabled_flag']] },
          { id: 't-ccshape', name: '모양', ko: '계수 7개',
            text: '크로마 샘플에 대응하는 루마 ( xL, yL ) = ( x × SubWidthC, y × SubHeightC ) 둘레 7자리 — 위 ( 0, −yP1 ), 왼·오른 ( ∓1, 0 ), 아래 줄 ( −1·0·+1, +yP1 ), 그 아래 ( 0, +yP2 ) — 에서 가운데 루마를 뺀 차분에 계수를 곱한다. 보통 yP1 = 1, yP2 = 2이고 가상 경계 둘레는 Table 47이 줄인다.',
            links: [{ href: '#fig-ccalf', label: '모양 →' }],
            refs: [['8.8.5.7', CCF, 30804, 'xL'], ['8.8.5.7', CCF, 30808, 'recPicture'], ['8.8.5.7', CCF, 30834, 'sum'], ['8.8.5.7', CCF, 30851, 'Table 47']] },
          { id: 't-cccoeff', name: '계수 제약', ko: '`alf_cc_cb_mapped_coeff_abs` · 2의 거듭제곱',
            text: 'APS는 Cb·Cr 각각 필터 `alf_cc_cb_filters_signalled_minus1` + 1개(많아야 4)를 보내고, 계수마다 `alf_cc_cb_mapped_coeff_abs`(u(3))와 부호를 읽는다. 값 0은 계수 0, 그 밖은 ( 1 − 2 × sign ) × 2^( abs − 1 ) — 그래서 계수는 0, ±1, ±2, ±4, …, ±64뿐이다.',
            links: [{ href: '#fig-ccalf', label: '계산기 →' }],
            refs: [['7.3.2.18', ALFD, 5249, 'alf_cc_cb_mapped_coeff_abs'], ['7.4.3.18', ALFS, 12681, 'alf_cc_cb_filters_signalled_minus1'], ['7.4.3.18', ALFS, 12695, 'alf_cc_cb_mapped_coeff_abs'], ['7.4.3.18', ALFS, 12697, 'CcAlfApsCoeff']] },
          { id: 't-ccctb', name: 'CTB 단위 선택', ko: '`alf_ctb_cc_cb_idc` · `alf_ctb_cc_cr_idc`',
            text: '`sh_alf_cc_cb_enabled_flag`(Cr도 같은 꼴)인 슬라이스의 CTU마다 `alf_ctb_cc_cb_idc`를 읽는다. 0이면 걸지 않고, 그 밖은 − 1이 `sh_alf_cc_cb_aps_id` APS 안 필터 번호다. CC-ALF는 SPS `sps_ccalf_enabled_flag`(ALF가 켜지고 크로마가 있을 때만 있음)가 켠다.',
            refs: [['7.3.11.2', CTU, 6732, 'alf_ctb_cc_cb_idc'], ['7.4.12.2', CTUS, 13845, 'alf_ctb_cc_cb_idc'], ['8.8.5.1', GEN, 30179, 'CcAlfApsCoeff'], ['7.3.2.4', SPS, 3327, 'sps_alf_enabled_flag'], ['7.4.8', SHS, 13472, 'sh_alf_cc_cb_enabled_flag']] },
          { id: 't-ccsum', name: '더하는 식과 클리핑', ko: 'scaledSum',
            text: 'scaledSum = Clip3( −( 1 << ( BitDepth − 1 ) ), ( 1 << ( BitDepth − 1 ) ) − 1, ( sum + 64 ) >> 7 ), 결과 = Clip3( 0, ( 1 << BitDepth ) − 1, curr + scaledSum ). 단 SubHeightC = 1이고 y가 CtbSizeY − 3·− 4이면 더하지 않는다(식 1518 그대로).',
            links: [{ href: '#fig-ccalf', label: '계산기 →' }],
            refs: [['8.8.5.7', CCF, 30842, 'scaledSum'], ['8.8.5.7', CCF, 30844, 'SubHeightC'], ['8.8.5.7', CCF, 30849, 'ccAlfPicture']] }
        ] }
      ],
      after: '인루프 필터가 끝난 그림이 복호 그림으로 DPB에 들어가 출력과 뒤 그림의 참조에 쓰인다. LMCS를 쓰는 슬라이스에서는 인터 예측 루마를 순방향 매핑(식 1214)한 뒤 잔차를 더해 복원한다.'
    },

    figure: {
      lead: '계산을 규격과 대조할 수 있는 것만 값을 바꿔 보는 그림으로 만들었습니다. 식 번호는 그림 안에 적었고, 표 값(Table 43·8·44·45·46·47, 고정 필터, idx[ ])은 규격 표·식에서 스크립트로 옮겼습니다.',
      notes: [
        { text: '규격은 행렬 초기값 { { … } { … } }에서 안쪽 괄호 하나를 둘째 첨자 하나로, 괄호 안 차례를 첫째 첨자로 읽는다고 정한다. AlfFixFiltCoeff[ i ][ j ](i 0..63, j 0..11)는 안쪽 괄호 12개에 값이 64개씩, AlfClassToFiltMap[ m ][ n ](m 0..15, n 0..24)은 괄호 25개에 16개씩이라 이 약속과 크기가 맞는다.', refs: [['5.10', VARS, 1455, 'inner pair of brackets'], ['7.4.3.18', ALFS, 12423, 'AlfFixFiltCoeff']] },
        { text: '디블로킹 계산기는 변환 블록 모서리 규칙(8.8.3.3)으로 최대 필터 길이를 정하고, 서브블록 모서리 규칙(8.8.3.4)은 넣지 않았다. LADF는 qpOffset을 직접 넣는다.', refs: [['8.8.3.3', TBB, 28620, ''], ['8.8.3.4', SBB, 28742, '']] },
        { text: 'ALF 분류기와 가상 경계 보기는 CTB 안 가상 경계만 따진다 — 그림·타일·슬라이스·서브픽처 경계와 그림 가상 경계에서의 채움(8.8.5.5)은 넣지 않았다.', refs: [['8.8.5.5', BPD, 30606, '']] }
      ],
      tables: [
        { id: 'vt-chain', title: '체인의 단계별 입력·출력 배열',
          columns: ['단계', '켜는 조건', '입력', '출력'],
          rows: [
            { cells: ['1 LMCS 역매핑 (8.8.2)', '`sps_lmcs_enabled_flag` = 1 (슬라이스마다 `sh_lmcs_used_flag`)', 'SL', 'S′L → SL'], refs: [['8.8.1', GEN, 28419, '8.8.2.1'], ['8.8.2.2', INV2, 28459, 'sh_lmcs_used_flag']] },
            { cells: ['2 디블로킹 (8.8.3)', '늘 (슬라이스마다 `sh_deblocking_filter_disabled_flag`)', 'recPictureL·Cb·Cr = SL·SCb·SCr', '같은 배열 (수직 → 수평)'], refs: [['8.8.1', GEN, 28425, '8.8.3.1'], ['8.8.3.1', GEN, 28492, 'recPicture']] },
            { cells: ['3 SAO (8.8.4)', '`sps_sao_enabled_flag` = 1 (슬라이스마다 `sh_sao_luma_used_flag`·`sh_sao_chroma_used_flag`)', 'recPicture = 디블로킹 뒤', 'saoPicture'], refs: [['8.8.1', GEN, 28431, '8.8.4.1'], ['8.8.4.1', GEN, 30033, 'saoPicture']] },
            { cells: ['4 ALF (8.8.5)', '`sps_alf_enabled_flag` = 1 (CTB마다 `alf_ctb_flag`)', 'recPicture = ALF 전 (SAO가 켜졌으면 SAO 뒤)', 'alfPictureL'], refs: [['8.8.1', GEN, 28437, '8.8.5.1'], ['8.8.5.1', GEN, 30169, 'alf_ctb_flag']] },
            { cells: ['4 크로마 ALF + CC-ALF', '`alf_ctb_flag`[ 1·2 ] · `alf_ctb_cc_cb_idc`·`cr_idc`', '크로마 recPicture, CC-ALF는 루마 recPictureL', 'alfPictureCb·Cr → ccAlfPictureCb·Cr'], refs: [['8.8.5.1', GEN, 30161, 'ccAlfPicture'], ['8.8.5.1', GEN, 30181, 'alf_ctb_cc_cr_idc']] }
          ] },
        { id: 'vt-bs', title: 'bS 조건 — 위에서부터 처음 맞는 줄 (8.8.3.5)',
          columns: ['조건', '결과'],
          rows: [
            { cells: ['edgeIdc = 0 (대상 모서리 아님)', 'bS = 0'], refs: [['8.8.3.5', BSD, 28964, 'edgeIdc']] },
            { cells: ['가상 경계 위 (VirtualBoundariesPresentFlag)', 'bS = 0'], refs: [['8.8.3.5', BSD, 28966, 'VirtualBoundariesPresentFlag']] },
            { cells: ['양쪽 BDPCM (루마 `intra_bdpcm_luma_flag` · 크로마 `intra_bdpcm_chroma_flag`)', 'bS = 0'], refs: [['8.8.3.5', BSD, 28986, 'intra_bdpcm_luma_flag'], ['8.8.3.5', BSD, 28988, 'intra_bdpcm_chroma_flag']] },
            { cells: ['p0 또는 q0 쪽 부호화 블록이 MODE_INTRA', 'bS = 2'], refs: [['8.8.3.5', BSD, 28990, 'MODE_INTRA']] },
            { cells: ['p0 또는 q0 쪽 `ciip_flag` = 1', 'bS = 2'], refs: [['8.8.3.5', BSD, 28992, 'ciip_flag']] },
            { cells: ['변환 블록 모서리이고 그 성분 계수 플래그 합 > 0 (Cb·Cr는 `tu_joint_cbcr_residual_flag` 포함)', 'bS = 1'], refs: [['8.8.3.5', BSD, 28996, 'tu_y_coded_flag'], ['8.8.3.5', BSD, 28998, 'tu_joint_cbcr_residual_flag']] },
            { cells: ['루마 · edgeIdc = 2 · 양쪽 서브블록의 CuPredMode가 다름', 'bS = 1'], refs: [['8.8.3.5', BSD, 29004, 'CuPredMode']] },
            { cells: ['루마 · edgeIdc = 2 · 둘 다 IBC이고 블록 벡터 가로 또는 세로 성분 차 ≥ 8 (1/16 루마)', 'bS = 1'], refs: [['8.8.3.5', BSD, 29006, 'IBC']] },
            { cells: ['루마 · edgeIdc = 2 · 참조 그림이 다르거나 움직임 벡터 수가 다름 (목록 구분 없이 그림으로 비교)', 'bS = 1'], refs: [['8.8.3.5', BSD, 29008, 'reference pictures'], ['8.8.3.5', BSD, 29010, 'NOTE 1']] },
            { cells: ['루마 · edgeIdc = 2 · 벡터 하나씩, 성분 차 ≥ 8', 'bS = 1'], refs: [['8.8.3.5', BSD, 29016, 'motion vector']] },
            { cells: ['루마 · edgeIdc = 2 · 벡터 둘·서로 다른 두 그림 — 같은 그림의 벡터끼리 성분 차 ≥ 8', 'bS = 1'], refs: [['8.8.3.5', BSD, 29018, 'Two motion vectors']] },
            { cells: ['루마 · edgeIdc = 2 · 벡터 둘 모두 같은 그림 — 목록끼리 차 ≥ 8 이고 엇갈린 짝도 차 ≥ 8', 'bS = 1'], refs: [['8.8.3.5', BSD, 29020, 'same reference picture'], ['8.8.3.5', BSD, 29024, 'list 1']] },
            { cells: ['그 밖', 'bS = 0'], refs: [['8.8.3.5', BSD, 29028, 'set equal to 0']] }
          ] },
        { id: 'vt-betatc', title: 'Table 43 — Q에서 β′ · tC′',
          lead: 'β의 Q는 0..63, tC의 Q는 0..65로 자른다(Q 64·65의 β′는 표에서 비어 있다). β = β′ × ( 1 << ( BitDepth − 8 ) ), tC는 BitDepth < 10이면 ( tC′ + ( 1 << ( 9 − BitDepth ) ) ) >> ( 10 − BitDepth ), 아니면 tC′ × ( 1 << ( BitDepth − 10 ) ).',
          columns: ['Q', 'β′', 'tC′', 'Q', 'β′', 'tC′', 'Q', 'β′', 'tC′'],
          rows: range(0, 21).map(function (k) {
            var c = [];
            [k, k + 22, k + 44].forEach(function (q) { c.push(q <= 65 ? String(q) : ''); c.push(q <= 63 ? String(TB.BETA[q]) : (q <= 65 ? '—' : '')); c.push(q <= 65 ? String(TB.TC[q]) : ''); });
            return k === 0 ? { cells: c, refs: [['8.8.3.6.2', DLE, 29389, 'Table 43']] } : { cells: c };
          }) },
        { id: 'vt-longfilt', title: '긴 필터 가중치 fi · gj와 tCPDi · tCQDj (식 1398~1409)',
          columns: ['최대 길이', 'f · g (i = 0, 1, …)', 'tCPD · tCQD'],
          rows: [7, 5, 3].map(function (n, k) {
            var r = { cells: [String(n), TB.LONG_F[n].join(', '), TB.LONG_TCPD[n].join(', ')] };
            if (k === 0) { r.refs = [['8.8.3.6.8', FLO, 29905, '59'], ['8.8.3.6.8', FLO, 29911, '58'], ['8.8.3.6.8', FLO, 29917, '53']]; }
            return r;
          }) },
        { id: 'vt-saoeo', title: 'Table 44 — SAO 에지 클래스의 이웃 (hPos, vPos)',
          lead: '가로 x는 오른쪽, 세로 y는 아래쪽이 +다. 클래스 이름은 Table 11(informative)이다.',
          columns: ['클래스', 'Table 11', '이웃 0 ( hPos[ 0 ], vPos[ 0 ] )', '이웃 1 ( hPos[ 1 ], vPos[ 1 ] )'],
          rows: [0, 1, 2, 3].map(function (c) {
            var nm = ['1D 0-degree', '1D 90-degree', '1D 135-degree', '1D 45-degree'][c];
            var r = { cells: [String(c), nm, '( ' + TB.SAO_HPOS[0][c] + ', ' + TB.SAO_VPOS[0][c] + ' )', '( ' + TB.SAO_HPOS[1][c] + ', ' + TB.SAO_VPOS[1][c] + ' )'] };
            if (c === 0) { r.refs = [['8.8.4.2', CTBM, 30145, 'Table 44'], ['7.4.12.3', SAOS, 13964, '0-degree']]; }
            return r;
          }) },
        { id: 'vt-alfclip', title: 'Table 8 — AlfClip (BitDepth × clipIdx)',
          columns: ['BitDepth', 'clipIdx 0', '1', '2', '3'],
          rows: range(8, 16).map(function (bd, k) {
            var e = TB.ALF_CLIP_EXP[bd], r = { cells: [String(bd)].concat(e.map(function (x) { return '2^' + x + ' = ' + Math.pow(2, x); })) };
            if (k === 0) { r.refs = [['7.4.3.18', ALFS, 12594, 'AlfClip']]; }
            return r;
          }) },
        { id: 'vt-alfidx', title: 'idx[ ] — transposeIdx별 계수 배치 (식 1443~1446)',
          lead: 'k번째 마름모 자리(식 1450의 차례)에 f[ idx[ k ] ]를 곱한다. transposeTable = { ' + TB.TRANSPOSE_TABLE.join(', ') + ' }, varTab = { ' + TB.VARTAB.join(', ') + ' }.',
          columns: ['전치 색인', 'idx[ 0..11 ]'],
          rows: [0, 1, 2, 3].map(function (t) {
            var r = { cells: [String(t), TB.ALF_IDX[t].join(', ')] };
            if (t === 0) { r.refs = [['8.8.5.2', ALFL, 30234, 'idx'], ['8.8.5.2', ALFL, 30222, 'idx'], ['8.8.5.3', ALFT, 30486, 'transposeTable'], ['8.8.5.3', ALFT, 30479, 'varTab']]; }
            return r;
          }) },
        { id: 'vt-alfvb', title: 'Table 45 · 46 · 47 — 가상 경계 둘레의 세로 거리와 시프트',
          lead: '조건은 규격 표의 문장 그대로다. y는 CTB 안 세로 위치(루마 표는 루마, 크로마 표는 크로마 샘플).',
          columns: ['표', '조건', '시프트', '세로 거리'],
          rows: TB.T45.map(function (r, k) {
            var o = { cells: ['45 루마', r[0], 'alfShiftY ' + r[1], 'y1 ' + r[2] + ' · y2 ' + r[3] + ' · y3 ' + r[4]] };
            if (k === 0) { o.refs = [['8.8.5.2', ALFL, 30291, 'Table 45']]; }
            return o;
          }).concat(TB.T46.map(function (r, k) {
            var o = { cells: ['46 크로마', r[0], 'alfShiftC ' + r[1], 'y1 ' + r[2] + ' · y2 ' + r[3]] };
            if (k === 0) { o.refs = [['8.8.5.4', ALFC, 30567, 'Table 46']]; }
            return o;
          })).concat(TB.T47.map(function (r, k) {
            var o = { cells: ['47 CC-ALF', r[0], '—', 'yP1 ' + r[1] + ' · yP2 ' + r[2]] };
            if (k === 0) { o.refs = [['8.8.5.7', CCF, 30851, 'Table 47']]; }
            return o;
          })) },
        { id: 'vt-alfmap', title: 'AlfClassToFiltMap — 고정 세트 × 클래스 → 고정 필터 번호 (식 91)',
          lead: '줄은 filtIdx(클래스 0..24), 칸은 `alf_luma_fixed_filter_idx`(세트 0..15). 값은 AlfFixFiltCoeff의 필터 번호(0..63)다.',
          columns: ['filtIdx'].concat(range(0, 15).map(String)),
          rows: range(0, 24).map(function (n) {
            var r = { cells: [String(n)].concat(range(0, 15).map(function (m) { return String(TB.ALF_MAP[m][n]); })) };
            if (n === 0) { r.refs = [['7.4.3.18', ALFS, 12507, 'AlfClassToFiltMap']]; }
            return r;
          }) }
      ]
    },

    trace: {
      lead: '루프 필터 단계의 구문 요소와 유도 변수입니다. 위 단추로 툴 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건(변수는 유도식), ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-alf_ctb_flag`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'chain', label: '체인·경계' }, { id: 'lmcs', label: 'LMCS' }, { id: 'dbf', label: '디블로킹' },
        { id: 'sao', label: 'SAO' }, { id: 'alf', label: 'ALF' }, { id: 'ccalf', label: 'CC-ALF' }
      ],
      groups: [
        { title: 'SPS', items: [
          { id: 'sps_lmcs_enabled_flag', name: 'sps_lmcs_enabled_flag', where: 'SPS', short: 'CLVS에서 LMCS 켜기', tags: ['lmcs', 'chain'],
            syntax: { text: '늘 읽는다(u(1)).', refs: [['7.3.2.4', SPS, 3335, 'sps_lmcs_enabled_flag']] },
            semantics: { text: '1이면 CLVS에서 LMCS를 쓸 수 있고, 0이면 쓰지 않는다.', refs: [['7.4.3.4', SPSS, 11467, 'sps_lmcs_enabled_flag']] },
            process: { text: '1이면 PH가 `ph_lmcs_enabled_flag`를 읽고, 인루프 필터 첫 단계(역매핑)가 돈다.', refs: [['7.3.2.8', PH, 4579, 'sps_lmcs_enabled_flag'], ['8.8.1', GEN, 28417, 'sps_lmcs_enabled_flag']] } },
          { id: 'sps_sao_enabled_flag', name: 'sps_sao_enabled_flag', where: 'SPS', short: 'CLVS에서 SAO 켜기', tags: ['sao', 'chain'],
            syntax: { text: '늘 읽는다(u(1)).', refs: [['7.3.2.4', SPS, 3319, 'sps_sao_enabled_flag']] },
            semantics: { text: '1이면 CLVS에서 SAO를 쓸 수 있고, 0이면 쓰지 않는다.', refs: [['7.4.3.4', SPSS, 11461, 'sps_sao_enabled_flag']] },
            process: { text: '1일 때만 체인 셋째 단계(SAO)가 돌고, PH·SH의 SAO 플래그가 나온다.', refs: [['8.8.1', GEN, 28429, 'sps_sao_enabled_flag'], ['7.3.2.8', PH, 4972, 'sps_sao_enabled_flag'], ['7.3.7', SH, 6047, 'sps_sao_enabled_flag']] } },
          { id: 'sps_alf_enabled_flag', name: 'sps_alf_enabled_flag', where: 'SPS', short: 'CLVS에서 ALF 켜기', tags: ['alf', 'chain'],
            syntax: { text: '늘 읽는다(u(1)).', refs: [['7.3.2.4', SPS, 3323, 'sps_alf_enabled_flag']] },
            semantics: { text: '1이면 CLVS에서 ALF를 쓸 수 있고, 0이면 쓰지 않는다.', refs: [['7.4.3.4', SPSS, 11463, 'sps_alf_enabled_flag']] },
            process: { text: '1일 때만 체인 넷째 단계(ALF·CC-ALF)가 돌고, 크로마가 있으면 `sps_ccalf_enabled_flag`를 읽는다.', refs: [['8.8.1', GEN, 28435, 'sps_alf_enabled_flag'], ['7.3.2.4', SPS, 3327, 'sps_alf_enabled_flag']] } },
          { id: 'sps_ccalf_enabled_flag', name: 'sps_ccalf_enabled_flag', where: 'SPS', short: 'CLVS에서 CC-ALF 켜기', tags: ['ccalf'],
            syntax: { text: '`sps_alf_enabled_flag` && `sps_chroma_format_idc` ≠ 0일 때 읽는다(u(1)).', refs: [['7.3.2.4', SPS, 3327, 'sps_chroma_format_idc'], ['7.3.2.4', SPS, 3331, 'sps_ccalf_enabled_flag']] },
            semantics: { text: '1이면 CC-ALF를 쓸 수 있고, 0이면 쓰지 않는다. 없으면 0.', refs: [['7.4.3.4', SPSS, 11465, 'sps_ccalf_enabled_flag']] },
            process: { text: '1이면 PH·SH가 Cb·Cr CC-ALF 플래그와 APS id를 읽는다. 0이면 가리키는 ALF APS에 CC-ALF 필터가 없어야 한다.', refs: [['7.3.2.8', PH, 4539, 'sps_ccalf_enabled_flag'], ['7.3.7', SH, 5862, 'sps_ccalf_enabled_flag'], ['7.4.8', SHS, 13456, 'sps_ccalf_enabled_flag']] } },
          { id: 'sps_ladf_enabled_flag', name: 'sps_ladf_enabled_flag', where: 'SPS', short: '루마 밝기 적응 디블로킹 QP 오프셋', tags: ['dbf'],
            syntax: { text: '늘 읽는다(u(1)). 1이면 `sps_num_ladf_intervals_minus2`(u(2)), `sps_ladf_lowest_interval_qp_offset`(se(v)), 구간마다 `sps_ladf_qp_offset`(se(v))·`sps_ladf_delta_threshold_minus1`(ue(v))이 따른다.', refs: [['7.3.2.4', SPS, 3595, 'sps_ladf_enabled_flag'], ['7.3.2.4', SPS, 3611, 'sps_num_ladf_intervals_minus2']] },
            semantics: { text: 'LADF 구문 요소가 있는지 정한다. 의미 절은 `sps_num_ladf_intervals_minus2`(0..3) + 2가 `sps_ladf_delta_threshold_minus1`·`sps_ladf_qp_offset`의 개수라고 적지만, 구문표 고리와 식 1274 고리는 값 + 1번 돈다(규격 문장 그대로 둘 다 적음). 오프셋은 −63..63.', refs: [['7.4.3.4', SPSS, 11588, 'sps_ladf_enabled_flag'], ['7.4.3.4', SPSS, 11590, 'sps_num_ladf_intervals_minus2'], ['7.4.3.4', SPSS, 11594, 'sps_ladf_qp_offset']] },
            process: { text: '루마 디블로킹 결정에서 lumaLevel = ( p0,0 + p0,3 + q0,0 + q0,3 ) >> 2가 SpsLadfIntervalLowerBound[ i + 1 ]을 넘는 마지막 구간의 오프셋(넘는 구간이 없으면 `sps_ladf_lowest_interval_qp_offset`)이 qP에 더해진다.', refs: [['8.8.3.6.2', DLE, 29138, 'sps_ladf_enabled_flag'], ['8.8.3.6.2', DLE, 29142, 'lumaLevel'], ['8.8.3.6.2', DLE, 29144, 'sps_ladf_lowest_interval_qp_offset'], ['8.8.3.6.2', DLE, 29147, 'SpsLadfIntervalLowerBound']] } },
          { id: 'SpsLadfIntervalLowerBound', name: 'SpsLadfIntervalLowerBound', where: 'SPS 의미', short: 'LADF 밝기 구간 하한', tags: ['dbf'], kind: 'var',
            derive: { text: 'SpsLadfIntervalLowerBound[ 0 ] = 0, [ i + 1 ] = [ i ] + `sps_ladf_delta_threshold_minus1`[ i ] + 1.', refs: [['7.4.3.4', SPSS, 11598, 'SpsLadfIntervalLowerBound'], ['7.4.3.4', SPSS, 11602, 'SpsLadfIntervalLowerBound']] },
            semantics: { text: 'i번째 루마 밝기 구간의 하한이다.', refs: [['7.4.3.4', SPSS, 11596, 'SpsLadfIntervalLowerBound']] },
            process: { text: 'qpOffset 고리(식 1274)가 lumaLevel과 비교한다.', refs: [['8.8.3.6.2', DLE, 29147, 'SpsLadfIntervalLowerBound']] } },
          { id: 'sps_loop_filter_across_subpic_enabled_flag', name: 'sps_loop_filter_across_subpic_enabled_flag', where: 'SPS', short: '서브픽처 경계 넘는 인루프 필터', tags: ['chain'],
            syntax: { text: '서브픽처 정보가 있고 `sps_independent_subpics_flag` = 0일 때 서브픽처마다 읽는다(u(1)).', refs: [['7.3.2.4', SPS, 2990, 'sps_independent_subpics_flag'], ['7.3.2.4', SPS, 2998, 'sps_loop_filter_across_subpic_enabled_flag']] },
            semantics: { text: '1이면 i번째 서브픽처 경계를 넘는 인루프 필터를 할 수 있고, 0이면 하지 않는다.', refs: [['7.4.3.4', SPSS, 11272, 'sps_loop_filter_across_subpic_enabled_flag']] },
            process: { text: '디블로킹 filterEdgeFlag, SAO edgeIdx, ALF 경계 위치(clipTopPos 등)에 들어간다.', refs: [['8.8.3.2', DB1, 28584, 'sps_loop_filter_across_subpic_enabled_flag'], ['8.8.4.2', CTBM, 30097, 'sps_loop_filter_across_subpic_enabled_flag'], ['8.8.5.5', BPD, 30648, 'sps_loop_filter_across_subpic_enabled_flag']] } },
          { id: 'sps_virtual_boundaries_enabled_flag', name: 'sps_virtual_boundaries_enabled_flag', where: 'SPS', short: '가상 경계 차단 켜기', tags: ['chain'],
            syntax: { text: '늘 읽는다(u(1)). 1이면 `sps_virtual_boundaries_present_flag`, 그것이 1이면 수직·수평 개수와 위치가 따른다.', refs: [['7.3.2.4', SPS, 3672, 'sps_virtual_boundaries_enabled_flag'], ['7.3.2.4', SPS, 3684, 'sps_virtual_boundaries_present_flag']] },
            semantics: { text: '1이면 가상 경계를 넘는 인루프 필터(디블로킹·SAO·ALF)를 끌 수 있다. `sps_virtual_boundaries_present_flag` = 1이면 위치를 SPS가 보내고, 아니면 PH가 보낼 수 있다.', refs: [['7.4.3.4', SPSS, 11617, 'sps_virtual_boundaries_enabled_flag'], ['7.4.3.4', SPSS, 11619, 'sps_virtual_boundaries_present_flag']] },
            process: { text: 'VirtualBoundariesPresentFlag·NumVerVirtualBoundaries·VirtualBoundaryPosX의 유도 조건이다.', refs: [['7.4.3.8', PHS, 12098, 'sps_virtual_boundaries_enabled_flag'], ['7.4.3.8', PHS, 12107, 'sps_virtual_boundaries_enabled_flag']] } },
          { id: 'sps_virtual_boundary_pos_x_minus1', name: 'sps_virtual_boundary_pos_x_minus1', where: 'SPS', short: '수직 가상 경계 위치 / 8 − 1', tags: ['chain'],
            syntax: { text: '`sps_virtual_boundaries_present_flag` = 1일 때 `sps_num_ver_virtual_boundaries`개 읽는다(ue(v)). 수평은 `sps_virtual_boundary_pos_y_minus1`.', refs: [['7.3.2.4', SPS, 3692, 'sps_num_ver_virtual_boundaries'], ['7.3.2.4', SPS, 3696, 'sps_virtual_boundary_pos_x_minus1']] },
            semantics: { text: '값 + 1이 i번째 수직 가상 경계의 위치(루마 샘플 / 8)다. 개수는 0..3(그림 폭 8 이하면 0).', refs: [['7.4.3.4', SPSS, 11627, 'sps_virtual_boundary_pos_x_minus1'], ['7.4.3.4', SPSS, 11625, 'sps_num_ver_virtual_boundaries']] },
            process: { text: 'VirtualBoundaryPosX[ i ] = ( 값 + 1 ) × 8(식 79).', refs: [['7.4.3.8', PHS, 12117, 'sps_virtual_boundary_pos_x_minus1']] } }
        ] },
        { title: 'PPS', items: [
          { id: 'pps_loop_filter_across_tiles_enabled_flag', name: 'pps_loop_filter_across_tiles_enabled_flag', where: 'PPS', short: '타일 경계 넘는 인루프 필터', tags: ['chain'],
            syntax: { text: '그림의 타일이 둘 이상일 때 읽는다(u(1)).', refs: [['7.3.2.5', PPS, 4004, 'NumTilesInPic'], ['7.3.2.5', PPS, 4008, 'pps_loop_filter_across_tiles_enabled_flag']] },
            semantics: { text: '1이면 타일 경계를 넘는 인루프 필터(디블로킹·SAO·ALF)를 하고, 0이면 하지 않는다. 없으면 0.', refs: [['7.4.3.5', PPSS, 11807, 'pps_loop_filter_across_tiles_enabled_flag']] },
            process: { text: '0이면 디블로킹이 타일 경계 모서리를 거르지 않고, SAO는 타일 너머 이웃의 edgeIdx를 0, ALF는 타일 너머를 채운다.', refs: [['8.8.3.2', DB1, 28586, 'pps_loop_filter_across_tiles_enabled_flag'], ['8.8.4.2', CTBM, 30101, 'pps_loop_filter_across_tiles_enabled_flag'], ['8.8.5.5', BPD, 30644, 'pps_loop_filter_across_tiles_enabled_flag']] } },
          { id: 'pps_loop_filter_across_slices_enabled_flag', name: 'pps_loop_filter_across_slices_enabled_flag', where: 'PPS', short: '슬라이스 경계 넘는 인루프 필터', tags: ['chain'],
            syntax: { text: '직사각 슬라이스가 아니거나, 서브픽처당 슬라이스 하나이거나, 슬라이스가 둘 이상일 때 읽는다(u(1)).', refs: [['7.3.2.5', PPS, 4108, 'pps_rect_slice_flag'], ['7.3.2.5', PPS, 4113, 'pps_loop_filter_across_slices_enabled_flag']] },
            semantics: { text: '1이면 슬라이스 경계를 넘는 인루프 필터를 하고, 0이면 하지 않는다. 없으면 0. (의미 문장의 0 쪽은 옛 이름 `loop_filter_across_slice_enabled_flag`로 적혀 있다.)', refs: [['7.4.3.5', PPSS, 11839, 'pps_loop_filter_across_slices_enabled_flag']] },
            process: { text: '디블로킹 filterEdgeFlag, SAO edgeIdx, ALF 경계 위치와 채움에 들어간다.', refs: [['8.8.3.2', DB1, 28588, 'pps_loop_filter_across_slices_enabled_flag'], ['8.8.4.2', CTBM, 30099, 'pps_loop_filter_across_slices_enabled_flag'], ['8.8.5.5', BPD, 30696, 'pps_loop_filter_across_slices_enabled_flag']] } },
          { id: 'pps_deblocking_filter_control_present_flag', name: 'pps_deblocking_filter_control_present_flag', where: 'PPS', short: '디블로킹 제어 구문 있음', tags: ['dbf'],
            syntax: { text: '늘 읽는다(u(1)). 1이면 `pps_deblocking_filter_override_enabled_flag`·`pps_deblocking_filter_disabled_flag`, 조건부로 `pps_dbf_info_in_ph_flag`, 끄지 않으면 β·tC 오프셋.', refs: [['7.3.2.5', PPS, 4241, 'pps_deblocking_filter_control_present_flag'], ['7.3.2.5', PPS, 4265, 'pps_deblocking_filter_disabled_flag']] },
            semantics: { text: '0이면 제어 구문이 없고, 이 PPS를 쓰는 모든 슬라이스에 β·tC 오프셋 0으로 디블로킹을 건다.', refs: [['7.4.3.5', PPSS, 11879, 'pps_deblocking_filter_control_present_flag']] },
            process: { text: 'PH·SH의 디블로킹 구문이 나오는지(오버라이드)와 오프셋 추론의 출발점이다.', refs: [['7.3.7', SH, 6067, 'pps_deblocking_filter_override_enabled_flag']] } },
          { id: 'pps_deblocking_filter_disabled_flag', name: 'pps_deblocking_filter_disabled_flag', where: 'PPS', short: '디블로킹 기본 끄기', tags: ['dbf'],
            syntax: { text: '`pps_deblocking_filter_control_present_flag` = 1일 때 읽는다(u(1)).', refs: [['7.3.2.5', PPS, 4253, 'pps_deblocking_filter_disabled_flag']] },
            semantics: { text: '1이면 PH·SH가 바꾸지 않는 한 디블로킹을 끄고, 0이면 켠다. 없으면 0.', refs: [['7.4.3.5', PPSS, 11883, 'pps_deblocking_filter_disabled_flag']] },
            process: { text: 'PH·SH 끄기 플래그가 없을 때의 추론 값이다. 단 이 값이 1인데 PH·SH가 파라미터를 보내면(그때 끄기 플래그는 읽지 않는다) 끄기 플래그가 0 — 곧 켬 — 으로 추론된다.', refs: [['7.4.3.8', PHS, 12279, 'pps_deblocking_filter_disabled_flag'], ['7.4.3.8', PHS, 12281, 'pps_deblocking_filter_disabled_flag'], ['7.4.8', SHS, 13586, 'pps_deblocking_filter_disabled_flag']] } },
          { id: 'pps_dbf_info_in_ph_flag', name: 'pps_dbf_info_in_ph_flag', where: 'PPS', short: '디블로킹 정보를 PH에', tags: ['dbf'],
            syntax: { text: '그림 분할이 있고 `pps_deblocking_filter_override_enabled_flag` = 1일 때 읽는다(u(1)).', refs: [['7.3.2.5', PPS, 4257, 'pps_deblocking_filter_override_enabled_flag'], ['7.3.2.5', PPS, 4261, 'pps_dbf_info_in_ph_flag']] },
            semantics: { text: '1이면 디블로킹 정보가 PH에 있고(PH를 품지 않은) SH에는 없다. 0이면 PH에 없고 SH에 있을 수 있다. 없으면 0.', refs: [['7.4.3.5', PPSS, 11889, 'pps_dbf_info_in_ph_flag']] },
            process: { text: 'PH의 `ph_deblocking_params_present_flag`와 SH의 `sh_deblocking_params_present_flag` 중 어느 쪽이 나오는지 정한다.', refs: [['7.3.2.8', PH, 4992, 'pps_dbf_info_in_ph_flag'], ['7.3.7', SH, 6067, 'pps_dbf_info_in_ph_flag']] } },
          { id: 'pps_luma_beta_offset_div2', name: 'pps_luma_beta_offset_div2', where: 'PPS', short: '루마 β 오프셋 기본값 / 2', tags: ['dbf'],
            syntax: { text: '디블로킹을 기본으로 끄지 않을 때 `pps_luma_tc_offset_div2`와 함께 읽는다(se(v)). `pps_chroma_tool_offsets_present_flag`면 Cb·Cr 오프셋도.', refs: [['7.3.2.5', PPS, 4269, 'pps_luma_beta_offset_div2'], ['7.3.2.5', PPS, 4277, 'pps_chroma_tool_offsets_present_flag']] },
            semantics: { text: 'PH·SH가 바꾸지 않을 때 루마에 쓰는 β·tC 오프셋(2로 나눈 값), −12..12. 없으면 0. Cb·Cr 오프셋이 없으면 루마 값으로 추론한다.', refs: [['7.4.3.5', PPSS, 11891, 'pps_luma_beta_offset_div2'], ['7.4.3.5', PPSS, 11893, 'pps_luma_beta_offset_div2']] },
            process: { text: '없을 때 PH 오프셋의 추론 값이 되고, 그것이 다시 SH로 내려가 Q 계산의 `sh_luma_beta_offset_div2` << 1이 된다.', refs: [['7.4.3.8', PHS, 12283, 'pps_luma_beta_offset_div2'], ['8.8.3.6.2', DLE, 29163, 'sh_luma_beta_offset_div2']] } },
          { id: 'pps_chroma_tool_offsets_present_flag', name: 'pps_chroma_tool_offsets_present_flag', where: 'PPS', short: '크로마 툴 오프셋 있음', tags: ['dbf'],
            syntax: { text: '늘 읽는다(u(1)).', refs: [['7.3.2.5', PPS, 4165, 'pps_chroma_tool_offsets_present_flag']] },
            semantics: { text: '1이면 크로마 툴 오프셋 구문이 PPS에 있고 크로마 디블로킹 β·tC 오프셋이 PH·SH에 있을 수 있다. 0이면 없다.', refs: [['7.4.3.5', PPSS, 11863, 'pps_chroma_tool_offsets_present_flag']] },
            process: { text: '0이면 PH·SH의 Cb·Cr 오프셋이 같은 계층의 루마 오프셋으로 추론된다.', refs: [['7.4.3.8', PHS, 12291, 'pps_chroma_tool_offsets_present_flag'], ['7.4.8', SHS, 13598, 'pps_chroma_tool_offsets_present_flag']] } },
          { id: 'pps_alf_info_in_ph_flag', name: 'pps_alf_info_in_ph_flag', where: 'PPS', short: 'ALF 정보를 PH에', tags: ['alf', 'ccalf'],
            syntax: { text: '그림 분할이 있을 때 읽는다(u(1)). SAO는 `pps_sao_info_in_ph_flag`가 같은 자리에서 같은 일을 한다.', refs: [['7.3.2.5', PPS, 4309, 'pps_no_pic_partition_flag'], ['7.3.2.5', PPS, 4321, 'pps_alf_info_in_ph_flag'], ['7.3.2.5', PPS, 4317, 'pps_sao_info_in_ph_flag']] },
            semantics: { text: '1이면 ALF 정보가 PH에 있을 수 있고 (PH를 품지 않은) SH에는 없다. 0이면 PH에 없고 SH에 있을 수 있다. 없으면 0.', refs: [['7.4.3.5', PPSS, 11901, 'pps_alf_info_in_ph_flag'], ['7.4.3.5', PPSS, 11899, 'pps_sao_info_in_ph_flag']] },
            process: { text: '`ph_alf_enabled_flag`(1일 때)와 `sh_alf_enabled_flag`(0일 때) 중 어느 쪽이 나오는지 정한다. SH에 없으면 SH 값은 PH 값으로 추론된다.', refs: [['7.3.2.8', PH, 4491, 'pps_alf_info_in_ph_flag'], ['7.3.7', SH, 5814, 'pps_alf_info_in_ph_flag'], ['7.4.8', SHS, 13442, 'ph_alf_enabled_flag']] } }
        ] },
        { title: 'PH', items: [
          { id: 'ph_lmcs_enabled_flag', name: 'ph_lmcs_enabled_flag', where: 'PH', short: '그림에서 LMCS 켜기', tags: ['lmcs'],
            syntax: { text: '`sps_lmcs_enabled_flag` = 1일 때 읽는다(u(1)). 1이면 `ph_lmcs_aps_id`(u(2)), 크로마가 있으면 `ph_chroma_residual_scale_flag`가 따른다.', refs: [['7.3.2.8', PH, 4579, 'sps_lmcs_enabled_flag'], ['7.3.2.8', PH, 4583, 'ph_lmcs_enabled_flag'], ['7.3.2.8', PH, 4595, 'sps_chroma_format_idc']] },
            semantics: { text: '1이면 이 그림에서 LMCS를 쓸 수 있고, 0이면 쓰지 않는다. 없으면 0.', refs: [['7.4.3.8', PHS, 12067, 'ph_lmcs_enabled_flag']] },
            process: { text: '1이고 PH가 슬라이스 헤더 밖에 있으면 슬라이스가 `sh_lmcs_used_flag`를 읽는다. PH가 슬라이스 헤더 안이면 `sh_lmcs_used_flag`가 이 값으로 추론된다.', refs: [['7.3.7', SH, 5902, 'ph_lmcs_enabled_flag'], ['7.4.8', SHS, 13486, 'ph_lmcs_enabled_flag']] } },
          { id: 'ph_lmcs_aps_id', name: 'ph_lmcs_aps_id', where: 'PH', short: 'LMCS APS id', tags: ['lmcs'],
            syntax: { text: '`ph_lmcs_enabled_flag` = 1일 때 읽는다(u(2)).', refs: [['7.3.2.8', PH, 4591, 'ph_lmcs_aps_id']] },
            semantics: { text: '그림의 슬라이스가 쓰는 LMCS_APS의 id다. 그 APS의 TemporalId는 그림 이하, 크로마가 없으면 `aps_chroma_present_flag` = 0, `lmcs_delta_cw_prec_minus1`은 0..BitDepth − 2.', refs: [['7.4.3.8', PHS, 12069, 'ph_lmcs_aps_id'], ['7.4.3.8', PHS, 12075, 'aps_chroma_present_flag'], ['7.4.3.8', PHS, 12077, 'lmcs_delta_cw_prec_minus1']] },
            process: { text: '그 APS의 `lmcs_data( )`가 lmcsCW·LmcsPivot·ScaleCoeff·ChromaScaleCoeff를 정한다.', refs: [['7.4.3.19', LMS, 12765, 'LmcsPivot']] } },
          { id: 'ph_chroma_residual_scale_flag', name: 'ph_chroma_residual_scale_flag', where: 'PH', short: '크로마 잔차 스케일링 켜기', tags: ['lmcs'],
            syntax: { text: 'LMCS가 켜지고 크로마가 있을 때 읽는다(u(1)).', refs: [['7.3.2.8', PH, 4599, 'ph_chroma_residual_scale_flag']] },
            semantics: { text: '1이면 그림에서 크로마 잔차 스케일링을 쓸 수 있고, 0이면 쓰지 않는다. 없으면 0.', refs: [['7.4.3.8', PHS, 12079, 'ph_chroma_residual_scale_flag']] },
            process: { text: '0이면 8.7.5.3이 스케일링 없이 Clip1( 예측 + 잔차 )로 복원한다.', refs: [['8.7.5.3', REC3, 28344, 'ph_chroma_residual_scale_flag']] } },
          { id: 'ph_alf_enabled_flag', name: 'ph_alf_enabled_flag', where: 'PH', short: '그림에서 ALF 켜기', tags: ['alf'],
            syntax: { text: '`sps_alf_enabled_flag` && `pps_alf_info_in_ph_flag`일 때 읽는다(u(1)). 1이면 `ph_num_alf_aps_ids_luma`(u(3))와 그 수만큼 `ph_alf_aps_id_luma`, 크로마 플래그·APS id, CC-ALF 플래그·APS id가 따른다.', refs: [['7.3.2.8', PH, 4491, 'sps_alf_enabled_flag'], ['7.3.2.8', PH, 4507, 'ph_num_alf_aps_ids_luma']] },
            semantics: { text: '1이면 그림에서 ALF를 쓰고, 0이면 쓰지 않는다. 없으면 0.', refs: [['7.4.3.8', PHS, 12017, 'ph_alf_enabled_flag']] },
            process: { text: '슬라이스에 `sh_alf_enabled_flag`가 없으면 이 값으로 추론된다.', refs: [['7.4.8', SHS, 13442, 'ph_alf_enabled_flag']] } },
          { id: 'ph_sao_luma_enabled_flag', name: 'ph_sao_luma_enabled_flag', where: 'PH', short: '그림 루마 SAO 켜기', tags: ['sao'],
            syntax: { text: '`sps_sao_enabled_flag` && `pps_sao_info_in_ph_flag`일 때 읽는다(u(1)). 크로마가 있으면 `ph_sao_chroma_enabled_flag`도.', refs: [['7.3.2.8', PH, 4972, 'pps_sao_info_in_ph_flag'], ['7.3.2.8', PH, 4976, 'ph_sao_luma_enabled_flag']] },
            semantics: { text: '1이면 그림의 루마에 SAO를 쓰고, 0이면 쓰지 않는다. 없으면 0.', refs: [['7.4.3.8', PHS, 12265, 'ph_sao_luma_enabled_flag'], ['7.4.3.8', PHS, 12267, 'ph_sao_chroma_enabled_flag']] },
            process: { text: '슬라이스에 `sh_sao_luma_used_flag`가 없으면 이 값으로 추론된다.', refs: [['7.4.8', SHS, 13576, 'ph_sao_luma_enabled_flag']] } },
          { id: 'ph_deblocking_filter_disabled_flag', name: 'ph_deblocking_filter_disabled_flag', where: 'PH', short: '그림 디블로킹 끄기', tags: ['dbf'],
            syntax: { text: '`pps_dbf_info_in_ph_flag`이고 `ph_deblocking_params_present_flag` = 1이며 `pps_deblocking_filter_disabled_flag` = 0일 때 읽는다(u(1)). 끄지 않으면 루마(와 크로마) β·tC 오프셋이 따른다.', refs: [['7.3.2.8', PH, 4992, 'pps_dbf_info_in_ph_flag'], ['7.3.2.8', PH, 5004, 'pps_deblocking_filter_disabled_flag'], ['7.3.2.8', PH, 5008, 'ph_deblocking_filter_disabled_flag']] },
            semantics: { text: '1이면 그림의 디블로킹을 끄고 0이면 켠다. 없으면: `pps_deblocking_filter_disabled_flag`와 `ph_deblocking_params_present_flag`가 모두 1이면 0, 아니면 `pps_deblocking_filter_disabled_flag`.', refs: [['7.4.3.8', PHS, 12271, 'ph_deblocking_filter_disabled_flag'], ['7.4.3.8', PHS, 12279, 'ph_deblocking_filter_disabled_flag'], ['7.4.3.8', PHS, 12281, 'ph_deblocking_filter_disabled_flag']] },
            process: { text: 'SH에 끄기 플래그가 없을 때 `sh_deblocking_filter_disabled_flag`의 추론 값이다(PPS가 끄고 SH가 파라미터를 보낸 경우는 0으로 추론).', refs: [['7.4.8', SHS, 13588, 'ph_deblocking_filter_disabled_flag']] } },
          { id: 'ph_virtual_boundaries_present_flag', name: 'ph_virtual_boundaries_present_flag', where: 'PH', short: 'PH가 가상 경계를 보냄', tags: ['chain'],
            syntax: { text: '`sps_virtual_boundaries_enabled_flag` && !`sps_virtual_boundaries_present_flag`일 때 읽는다(u(1)). 1이면 수직·수평 개수와 `ph_virtual_boundary_pos_x_minus1`·`_y_minus1`.', refs: [['7.3.2.8', PH, 4631, 'sps_virtual_boundaries_present_flag'], ['7.3.2.8', PH, 4635, 'ph_virtual_boundaries_present_flag']] },
            semantics: { text: '1이면 가상 경계 정보가 PH에 있고, 경계를 넘는 인루프 필터를 그림에서 끈다. 없으면 0.', refs: [['7.4.3.8', PHS, 12093, 'ph_virtual_boundaries_present_flag']] },
            process: { text: 'VirtualBoundariesPresentFlag = `sps_virtual_boundaries_present_flag` || `ph_virtual_boundaries_present_flag`(SPS가 켰을 때, 식 77).', refs: [['7.4.3.8', PHS, 12099, 'VirtualBoundariesPresentFlag'], ['7.4.3.8', PHS, 12100, 'ph_virtual_boundaries_present_flag']] } }
        ] },
        { title: 'SH', items: [
          { id: 'sh_lmcs_used_flag', name: 'sh_lmcs_used_flag', where: 'SH', short: '슬라이스에서 LMCS 사용', tags: ['lmcs'],
            syntax: { text: '`ph_lmcs_enabled_flag` && !`sh_picture_header_in_slice_header_flag`일 때 읽는다(u(1)).', refs: [['7.3.7', SH, 5902, 'ph_lmcs_enabled_flag'], ['7.3.7', SH, 5906, 'sh_lmcs_used_flag']] },
            semantics: { text: '1이면 루마 매핑을 쓰고 크로마 스케일링은 `ph_chroma_residual_scale_flag`에 따라 쓸 수 있다. 0이면 둘 다 쓰지 않는다. 없으면 `sh_picture_header_in_slice_header_flag` ? `ph_lmcs_enabled_flag` : 0.', refs: [['7.4.8', SHS, 13486, 'sh_lmcs_used_flag']] },
            process: { text: '복원의 매핑(8.7.5.1·8.7.5.2), CIIP 매핑(8.5.6.7), 크로마 스케일링(8.7.5.3), 역매핑(8.8.2.2 — 샘플이 든 슬라이스의 값)에서 본다.', refs: [['8.7.5.1', GEN, 28248, 'sh_lmcs_used_flag'], ['8.5.6.7', CIIP, 24859, 'sh_lmcs_used_flag'], ['8.7.5.3', REC3, 28346, 'sh_lmcs_used_flag'], ['8.8.2.2', INV2, 28459, 'sh_lmcs_used_flag']] } },
          { id: 'sh_alf_enabled_flag', name: 'sh_alf_enabled_flag', where: 'SH', short: '슬라이스에서 ALF 켜기', tags: ['alf'],
            syntax: { text: '`sps_alf_enabled_flag` && !`pps_alf_info_in_ph_flag`일 때 읽는다(u(1)).', refs: [['7.3.7', SH, 5814, 'pps_alf_info_in_ph_flag'], ['7.3.7', SH, 5818, 'sh_alf_enabled_flag']] },
            semantics: { text: '1이면 슬라이스의 Y·Cb·Cr 중 ALF를 쓰는 성분이 있고, 0이면 모든 성분에 쓰지 않는다. 없으면 `ph_alf_enabled_flag`.', refs: [['7.4.8', SHS, 13442, 'sh_alf_enabled_flag']] },
            process: { text: '1이면 CTU마다 `alf_ctb_flag`[ 0 ] 등을 읽는다.', refs: [['7.3.11.2', CTU, 6638, 'sh_alf_enabled_flag']] } },
          { id: 'sh_num_alf_aps_ids_luma', name: 'sh_num_alf_aps_ids_luma', where: 'SH', short: '루마 ALF APS 개수', tags: ['alf'],
            syntax: { text: '`sh_alf_enabled_flag` = 1일 때 읽는다(u(3)). 이어 그 수만큼 `sh_alf_aps_id_luma`[ i ](u(3)).', refs: [['7.3.7', SH, 5826, 'sh_num_alf_aps_ids_luma'], ['7.3.7', SH, 5834, 'sh_alf_aps_id_luma']] },
            semantics: { text: '슬라이스가 가리키는 ALF APS의 수다. 없으면(ALF가 켜졌을 때) `ph_num_alf_aps_ids_luma`.', refs: [['7.4.8', SHS, 13444, 'sh_num_alf_aps_ids_luma']] },
            process: { text: '0보다 크면 CTB마다 `alf_use_aps_flag`를, 1보다 크면 `alf_luma_prev_filter_idx`를 읽는다.', refs: [['7.3.11.2', CTU, 6650, 'sh_num_alf_aps_ids_luma'], ['7.3.11.2', CTU, 6662, 'sh_num_alf_aps_ids_luma']] } },
          { id: 'sh_alf_aps_id_luma', name: 'sh_alf_aps_id_luma', where: 'SH', short: '루마 ALF APS id 목록', tags: ['alf'],
            syntax: { text: '`sh_num_alf_aps_ids_luma`개 읽는다(u(3)).', refs: [['7.3.7', SH, 5834, 'sh_alf_aps_id_luma']] },
            semantics: { text: 'i번째 ALF APS의 id다. 없으면 `ph_alf_aps_id_luma`[ i ]. 그 APS는 `alf_luma_filter_signal_flag` = 1이어야 한다.', refs: [['7.4.8', SHS, 13446, 'sh_alf_aps_id_luma'], ['7.4.8', SHS, 13452, 'alf_luma_filter_signal_flag']] },
            process: { text: 'AlfCtbFiltSetIdxY ≥ 16인 CTB는 `sh_alf_aps_id_luma`[ AlfCtbFiltSetIdxY − 16 ] APS의 AlfCoeffL·AlfClipL을 쓴다.', refs: [['8.8.5.2', ALFL, 30211, 'sh_alf_aps_id_luma']] } },
          { id: 'sh_alf_cb_enabled_flag', name: 'sh_alf_cb_enabled_flag', where: 'SH', short: 'Cb ALF 켜기 (Cr도 같은 꼴)', tags: ['alf'],
            syntax: { text: 'ALF가 켜지고 크로마가 있을 때 `sh_alf_cr_enabled_flag`와 함께 읽는다(u(1)). 둘 중 하나라도 1이면 `sh_alf_aps_id_chroma`(u(3)).', refs: [['7.3.7', SH, 5842, 'sh_alf_cb_enabled_flag'], ['7.3.7', SH, 5854, 'sh_alf_cr_enabled_flag']] },
            semantics: { text: '1이면 슬라이스의 Cb에 ALF를 쓴다. 없으면 `ph_alf_cb_enabled_flag`.', refs: [['7.4.8', SHS, 13458, 'sh_alf_cb_enabled_flag'], ['7.4.8', SHS, 13460, 'sh_alf_cr_enabled_flag']] },
            process: { text: '1이면 CTU마다 `alf_ctb_flag`[ 1 ]을 읽는다.', refs: [['7.3.11.2', CTU, 6682, 'sh_alf_cb_enabled_flag']] } },
          { id: 'sh_alf_aps_id_chroma', name: 'sh_alf_aps_id_chroma', where: 'SH', short: '크로마 ALF APS id', tags: ['alf'],
            syntax: { text: 'Cb 또는 Cr ALF가 켜졌을 때 읽는다(u(3)).', refs: [['7.3.7', SH, 5858, 'sh_alf_aps_id_chroma']] },
            semantics: { text: '크로마가 쓰는 ALF APS의 id다. 없으면 `ph_alf_aps_id_chroma`. 그 APS는 `alf_chroma_filter_signal_flag` = 1이어야 한다.', refs: [['7.4.8', SHS, 13462, 'sh_alf_aps_id_chroma'], ['7.4.8', SHS, 13468, 'alf_chroma_filter_signal_flag']] },
            process: { text: '크로마 CTB 필터의 AlfCoeffC·AlfClipC[ `sh_alf_aps_id_chroma` ][ altIdx ].', refs: [['8.8.5.4', ALFC, 30542, 'sh_alf_aps_id_chroma'], ['8.8.5.4', ALFC, 30544, 'sh_alf_aps_id_chroma']] } },
          { id: 'sh_alf_cc_cb_enabled_flag', name: 'sh_alf_cc_cb_enabled_flag', where: 'SH', short: 'Cb CC-ALF 켜기 (Cr도 같은 꼴)', tags: ['ccalf'],
            syntax: { text: '`sps_ccalf_enabled_flag`일 때 읽는다(u(1)). 1이면 `sh_alf_cc_cb_aps_id`(u(3)). Cr은 `sh_alf_cc_cr_enabled_flag`·`sh_alf_cc_cr_aps_id`.', refs: [['7.3.7', SH, 5866, 'sh_alf_cc_cb_enabled_flag'], ['7.3.7', SH, 5874, 'sh_alf_cc_cb_aps_id']] },
            semantics: { text: '1이면 Cb에 CC-ALF를 쓴다. 없으면 `ph_alf_cc_cb_enabled_flag`. `sh_alf_cc_cb_aps_id`가 가리키는 APS는 `alf_cc_cb_filter_signal_flag` = 1이어야 한다.', refs: [['7.4.8', SHS, 13472, 'sh_alf_cc_cb_enabled_flag'], ['7.4.8', SHS, 13478, 'alf_cc_cb_filter_signal_flag']] },
            process: { text: '1이면 CTU마다 `alf_ctb_cc_cb_idc`를 읽고, CC-ALF 계수는 CcAlfApsCoeffCb[ `sh_alf_cc_cb_aps_id` ]다.', refs: [['7.3.11.2', CTU, 6728, 'sh_alf_cc_cb_enabled_flag'], ['8.8.5.1', GEN, 30179, 'sh_alf_cc_cb_aps_id']] } },
          { id: 'sh_sao_luma_used_flag', name: 'sh_sao_luma_used_flag', where: 'SH', short: '슬라이스 루마 SAO 사용', tags: ['sao'],
            syntax: { text: '`sps_sao_enabled_flag` && !`pps_sao_info_in_ph_flag`일 때 읽는다(u(1)). 크로마가 있으면 `sh_sao_chroma_used_flag`도.', refs: [['7.3.7', SH, 6047, 'pps_sao_info_in_ph_flag'], ['7.3.7', SH, 6051, 'sh_sao_luma_used_flag'], ['7.3.7', SH, 6059, 'sh_sao_chroma_used_flag']] },
            semantics: { text: '1이면 슬라이스의 루마에 SAO를 쓴다. 없으면 `ph_sao_luma_enabled_flag`. 크로마는 `sh_sao_chroma_used_flag`(없으면 `ph_sao_chroma_enabled_flag`).', refs: [['7.4.8', SHS, 13576, 'sh_sao_luma_used_flag'], ['7.4.8', SHS, 13578, 'sh_sao_chroma_used_flag']] },
            process: { text: '둘 중 하나라도 1이면 CTU가 `sao( )`를 읽고, 8.8.4.1은 1인 성분의 CTB만 고친다.', refs: [['7.3.11.2', CTU, 6630, 'sh_sao_luma_used_flag'], ['8.8.4.1', GEN, 30041, 'sh_sao_luma_used_flag']] } },
          { id: 'sh_deblocking_filter_disabled_flag', name: 'sh_deblocking_filter_disabled_flag', where: 'SH', short: '슬라이스 디블로킹 끄기', tags: ['dbf'],
            syntax: { text: '`pps_deblocking_filter_override_enabled_flag` && !`pps_dbf_info_in_ph_flag`일 때 `sh_deblocking_params_present_flag`를 읽고, 그것이 1이고 `pps_deblocking_filter_disabled_flag` = 0이면 읽는다(u(1)).', refs: [['7.3.7', SH, 6071, 'sh_deblocking_params_present_flag'], ['7.3.7', SH, 6079, 'pps_deblocking_filter_disabled_flag'], ['7.3.7', SH, 6083, 'sh_deblocking_filter_disabled_flag']] },
            semantics: { text: '1이면 슬라이스의 디블로킹을 끄고 0이면 켠다. 없으면: `pps_deblocking_filter_disabled_flag`와 `sh_deblocking_params_present_flag`가 모두 1이면 0, 아니면 `ph_deblocking_filter_disabled_flag`.', refs: [['7.4.8', SHS, 13582, 'sh_deblocking_filter_disabled_flag'], ['7.4.8', SHS, 13586, 'sh_deblocking_filter_disabled_flag'], ['7.4.8', SHS, 13588, 'sh_deblocking_filter_disabled_flag']] },
            process: { text: '0인 슬라이스에서만 CU마다 모서리를 거르고, 1인 슬라이스 안의 모서리와 그 위·왼쪽 경계는 제외된다.', refs: [['8.8.3.2', DB1, 28576, 'sh_deblocking_filter_disabled_flag'], ['8.8.3.1', GEN, 28512, 'sh_deblocking_filter_disabled_flag']] } },
          { id: 'sh_luma_beta_offset_div2', name: 'sh_luma_beta_offset_div2', where: 'SH', short: '루마 β 오프셋 / 2', tags: ['dbf'],
            syntax: { text: '디블로킹을 끄지 않을 때 읽는다(se(v)).', refs: [['7.3.7', SH, 6087, 'sh_deblocking_filter_disabled_flag'], ['7.3.7', SH, 6091, 'sh_luma_beta_offset_div2']] },
            semantics: { text: '슬라이스 루마의 β 오프셋(2로 나눈 값), −12..12. 없으면 `ph_luma_beta_offset_div2`.', refs: [['7.4.8', SHS, 13590, 'sh_luma_beta_offset_div2']] },
            process: { text: 'β의 Q = Clip3( 0, 63, qP + ( 값 << 1 ) ) — q0,0이 든 슬라이스의 값을 쓴다.', refs: [['8.8.3.6.2', DLE, 29163, 'sh_luma_beta_offset_div2'], ['8.8.3.6.2', DLE, 29165, 'sh_luma_beta_offset_div2']] } },
          { id: 'sh_luma_tc_offset_div2', name: 'sh_luma_tc_offset_div2', where: 'SH', short: '루마 tC 오프셋 / 2', tags: ['dbf'],
            syntax: { text: '디블로킹을 끄지 않을 때 읽는다(se(v)).', refs: [['7.3.7', SH, 6095, 'sh_luma_tc_offset_div2']] },
            semantics: { text: '슬라이스 루마의 tC 오프셋(2로 나눈 값), −12..12. 없으면 `ph_luma_tc_offset_div2`.', refs: [['7.4.8', SHS, 13590, 'sh_luma_tc_offset_div2']] },
            process: { text: 'tC의 Q = Clip3( 0, 65, qP + 2 × ( bS − 1 ) + ( 값 << 1 ) ).', refs: [['8.8.3.6.2', DLE, 29173, 'sh_luma_tc_offset_div2']] } },
          { id: 'sh_cb_beta_offset_div2', name: 'sh_cb_beta_offset_div2', where: 'SH', short: 'Cb β 오프셋 / 2 (tC·Cr도 같은 꼴)', tags: ['dbf'],
            syntax: { text: '디블로킹을 끄지 않고 `pps_chroma_tool_offsets_present_flag`일 때 `sh_cb_tc_offset_div2`·`sh_cr_beta_offset_div2`·`sh_cr_tc_offset_div2`와 읽는다(se(v)).', refs: [['7.3.7', SH, 6099, 'pps_chroma_tool_offsets_present_flag'], ['7.3.7', SH, 6103, 'sh_cb_beta_offset_div2']] },
            semantics: { text: '슬라이스 Cb의 β·tC 오프셋, −12..12. 없으면 `pps_chroma_tool_offsets_present_flag`가 1이면 PH의 Cb 값, 0이면 슬라이스 루마 값.', refs: [['7.4.8', SHS, 13592, 'sh_cb_beta_offset_div2'], ['7.4.8', SHS, 13596, 'ph_cb_beta_offset_div2'], ['7.4.8', SHS, 13598, 'sh_luma_beta_offset_div2']] },
            process: { text: '크로마 결정의 sliceBetaOffsetDiv2(cIdx 1이면 Cb, 2이면 Cr).', refs: [['8.8.3.6.4', DCE, 29581, 'sh_cb_beta_offset_div2'], ['8.8.3.6.4', DCE, 29592, 'sh_cb_tc_offset_div2']] } }
        ] },
        { title: 'APS · alf_data( ) · lmcs_data( )', items: [
          { id: 'aps_params_type', name: 'aps_params_type', where: 'APS', short: 'APS 종류 (0 ALF, 1 LMCS)', tags: ['alf', 'lmcs', 'ccalf'],
            syntax: { text: 'APS 첫 요소(u(3)). ALF_APS면 `alf_data( )`, LMCS_APS면 `lmcs_data( )`를 읽는다.', refs: [['7.3.2.6', APS, 4381, 'aps_params_type'], ['7.3.2.6', APS, 4384, 'ALF_APS'], ['7.3.2.6', APS, 4386, 'LMCS_APS']] },
            semantics: { text: 'Table 6: 0 ALF_APS, 1 LMCS_APS, 2 SCALING_APS. id는 ALF_APS 0..7, LMCS_APS 0..3이고, 종류마다 id 공간이 따로다.', refs: [['7.4.3.6', APSS, 11945, 'ALF_APS'], ['7.4.3.6', APSS, 11946, 'LMCS_APS'], ['7.4.3.6', APSS, 11953, 'ALF_APS'], ['7.4.3.6', APSS, 11955, 'LMCS_APS'], ['7.4.3.6', APSS, 11949, 'aps_params_type']] },
            process: { text: 'PH·SH의 ALF APS id와 `ph_lmcs_aps_id`가 각 종류의 APS를 가리킨다.', refs: [['7.4.3.6', APSS, 11919, 'ALF_APS'], ['7.4.3.6', APSS, 11921, 'LMCS_APS']] } },
          { id: 'alf_luma_filter_signal_flag', name: 'alf_luma_filter_signal_flag', where: 'APS (ALF)', short: '루마 필터 세트 실음', tags: ['alf'],
            syntax: { text: '`alf_data( )` 첫 요소(u(1)). `aps_chroma_present_flag`면 `alf_chroma_filter_signal_flag`·`alf_cc_cb_filter_signal_flag`·`alf_cc_cr_filter_signal_flag`가 따른다.', refs: [['7.3.2.18', ALFD, 5208, 'alf_luma_filter_signal_flag'], ['7.3.2.18', ALFD, 5209, 'aps_chroma_present_flag']] },
            semantics: { text: '1이면 루마 필터 세트가 있다. 네 플래그 중 하나 이상은 1이어야 한다.', refs: [['7.4.3.18', ALFS, 12385, 'alf_luma_filter_signal_flag'], ['7.4.3.18', ALFS, 12395, 'alf_luma_filter_signal_flag']] },
            process: { text: '슬라이스 루마가 가리키는 APS는 이 값이 1이어야 한다.', refs: [['7.4.8', SHS, 13452, 'alf_luma_filter_signal_flag']] } },
          { id: 'alf_luma_coeff_delta_idx', name: 'alf_luma_coeff_delta_idx', where: 'APS (ALF)', short: '클래스 → 보낸 필터 번호', tags: ['alf'],
            syntax: { text: '`alf_luma_num_filters_signalled_minus1` > 0일 때 25클래스마다 읽는다(u(v)).', refs: [['7.3.2.18', ALFD, 5217, 'alf_luma_num_filters_signalled_minus1'], ['7.3.2.18', ALFD, 5219, 'alf_luma_coeff_delta_idx']] },
            semantics: { text: 'filtIdx 클래스가 쓸 보낸 필터의 색인, 0..`alf_luma_num_filters_signalled_minus1`. 길이 Ceil( Log2( `alf_luma_num_filters_signalled_minus1` + 1 ) )비트, 없으면 0.', refs: [['7.4.3.18', ALFS, 12401, 'alf_luma_coeff_delta_idx']] },
            process: { text: 'AlfCoeffL[ id ][ filtIdx ][ j ] = filtCoeff[ `alf_luma_coeff_delta_idx`[ filtIdx ] ][ j ](식 89), 클리핑도 같은 색인의 `alf_luma_clip_idx`.', refs: [['7.4.3.18', ALFS, 12421, 'alf_luma_coeff_delta_idx'], ['7.4.3.18', ALFS, 12567, 'alf_luma_coeff_delta_idx']] } },
          { id: 'alf_luma_coeff_abs', name: 'alf_luma_coeff_abs', where: 'APS (ALF)', short: '루마 계수 크기', tags: ['alf'],
            syntax: { text: '보낸 필터마다 계수 12개를 읽는다(ue(v)). 0이 아니면 `alf_luma_coeff_sign`(u(1)).', refs: [['7.3.2.18', ALFD, 5222, 'alf_luma_coeff_abs'], ['7.3.2.18', ALFD, 5224, 'alf_luma_coeff_sign']] },
            semantics: { text: 'sfIdx 필터의 j번째 계수 크기, 0..128. 부호 1이 음수. filtCoeff = abs × ( 1 − 2 × sign ).', refs: [['7.4.3.18', ALFS, 12403, 'alf_luma_coeff_abs'], ['7.4.3.18', ALFS, 12415, 'filtCoeff']] },
            process: { text: 'AlfCoeffL은 −2^7..2^7 − 1이어야 하고, 루마 필터 식의 f[ j ]가 된다.', refs: [['7.4.3.18', ALFS, 12563, 'AlfCoeff'], ['8.8.5.2', ALFL, 30214, 'AlfCoeff']] } },
          { id: 'alf_luma_clip_idx', name: 'alf_luma_clip_idx', where: 'APS (ALF)', short: '루마 클리핑 색인', tags: ['alf'],
            syntax: { text: '`alf_luma_clip_flag` = 1이면 보낸 필터마다 12개 읽는다(u(2)).', refs: [['7.3.2.18', ALFD, 5226, 'alf_luma_clip_flag'], ['7.3.2.18', ALFD, 5229, 'alf_luma_clip_idx']] },
            semantics: { text: 'j번째 계수를 곱하기 전에 쓸 클리핑 값의 색인. 없으면 0. AlfClipL은 Table 8에서 BitDepth와 이 색인으로 정한다.', refs: [['7.4.3.18', ALFS, 12565, 'alf_luma_clip_idx'], ['7.4.3.18', ALFS, 12567, 'Table 8']] },
            process: { text: '루마 필터 식에서 이웃 − curr를 ±c[ idx[ k ] ]로 자른다.', refs: [['8.8.5.2', ALFL, 30216, 'AlfClip'], ['8.8.5.2', ALFL, 30260, 'Clip3']] } },
          { id: 'alf_chroma_num_alt_filters_minus1', name: 'alf_chroma_num_alt_filters_minus1', where: 'APS (ALF)', short: '크로마 대체 필터 수 − 1', tags: ['alf'],
            syntax: { text: '`alf_chroma_filter_signal_flag`면 `alf_chroma_clip_flag` 다음에 읽는다(ue(v)). 필터마다 계수 6개 `alf_chroma_coeff_abs`·부호, 클리핑이면 `alf_chroma_clip_idx` 6개.', refs: [['7.3.2.18', ALFD, 5233, 'alf_chroma_num_alt_filters_minus1'], ['7.3.2.18', ALFD, 5236, 'alf_chroma_coeff_abs']] },
            semantics: { text: '값 + 1이 크로마 대체 필터 수, 0..7. AlfCoeffC = abs × ( 1 − 2 × sign ), −2^7..2^7 − 1.', refs: [['7.4.3.18', ALFS, 12571, 'alf_chroma_num_alt_filters_minus1'], ['7.4.3.18', ALFS, 12585, 'AlfCoeff'], ['7.4.3.18', ALFS, 12588, 'AlfCoeff']] },
            process: { text: '0보다 크면 CTB마다 `alf_ctb_filter_alt_idx`로 고른다.', refs: [['7.3.11.2', CTU, 6691, 'alf_chroma_num_alt_filters_minus1']] } },
          { id: 'alf_cc_cb_mapped_coeff_abs', name: 'alf_cc_cb_mapped_coeff_abs', where: 'APS (ALF)', short: 'CC-ALF 계수 크기 코드', tags: ['ccalf'],
            syntax: { text: '`alf_cc_cb_filter_signal_flag`면 `alf_cc_cb_filters_signalled_minus1`(ue(v)) + 1개 필터마다 7개 읽는다(u(3)). 0이 아니면 `alf_cc_cb_coeff_sign`. Cr도 같은 꼴.', refs: [['7.3.2.18', ALFD, 5246, 'alf_cc_cb_filters_signalled_minus1'], ['7.3.2.18', ALFD, 5249, 'alf_cc_cb_mapped_coeff_abs'], ['7.3.2.18', ALFD, 5251, 'alf_cc_cb_coeff_sign']] },
            semantics: { text: 'k번째 Cb 필터의 j번째 계수 크기 코드. 필터 수는 1..4. 0이면 계수 0, 아니면 CcAlfApsCoeffCb = ( 1 − 2 × sign ) × 2^( 값 − 1 ).', refs: [['7.4.3.18', ALFS, 12681, 'alf_cc_cb_filters_signalled_minus1'], ['7.4.3.18', ALFS, 12683, 'alf_cc_cb_mapped_coeff_abs'], ['7.4.3.18', ALFS, 12697, 'CcAlfApsCoeff']] },
            process: { text: 'CC-ALF의 CcAlfCoeff[ 0..6 ]이 된다.', refs: [['8.8.5.1', GEN, 30179, 'CcAlfApsCoeff'], ['8.8.5.7', CCF, 30830, 'CcAlfCoeff']] } },
          { id: 'lmcs_min_bin_idx', name: 'lmcs_min_bin_idx', where: 'APS (LMCS)', short: '쓰는 첫 구간', tags: ['lmcs'],
            syntax: { text: '`lmcs_data( )` 첫 요소(ue(v)). 이어 `lmcs_delta_max_bin_idx`(ue(v)), `lmcs_delta_cw_prec_minus1`(ue(v)).', refs: [['7.3.2.19', LMD, 5272, 'lmcs_min_bin_idx'], ['7.3.2.19', LMD, 5273, 'lmcs_delta_max_bin_idx']] },
            semantics: { text: 'LMCS 구성에 쓰는 가장 작은 구간 번호, 0..15. LmcsMaxBinIdx = 15 − `lmcs_delta_max_bin_idx`(0..15)는 이 값 이상이어야 한다.', refs: [['7.4.3.19', LMS, 12719, 'lmcs_min_bin_idx'], ['7.4.3.19', LMS, 12721, 'LmcsMaxBinIdx']] },
            process: { text: '그 밖 구간의 lmcsCW는 0이고, 역매핑의 구간 찾기가 이 값에서 시작한다.', refs: [['7.4.3.19', LMS, 12745, 'lmcs_min_bin_idx'], ['8.8.2.3', INV3, 28482, 'lmcs_min_bin_idx']] } },
          { id: 'lmcs_delta_abs_cw', name: 'lmcs_delta_abs_cw', where: 'APS (LMCS)', short: '구간 코드워드 차 크기', tags: ['lmcs'],
            syntax: { text: '`lmcs_min_bin_idx`..LmcsMaxBinIdx 구간마다 읽는다(u(v), `lmcs_delta_cw_prec_minus1` + 1비트). 0이 아니면 `lmcs_delta_sign_cw_flag`.', refs: [['7.3.2.19', LMD, 5275, 'LmcsMaxBinIdx'], ['7.3.2.19', LMD, 5276, 'lmcs_delta_abs_cw'], ['7.4.3.19', LMS, 12723, 'lmcs_delta_cw_prec_minus1']] },
            semantics: { text: 'i번째 구간 코드워드 차의 크기. lmcsDeltaCW[ i ] = ( 1 − 2 × `lmcs_delta_sign_cw_flag` ) × 값.', refs: [['7.4.3.19', LMS, 12725, 'lmcs_delta_abs_cw'], ['7.4.3.19', LMS, 12741, 'lmcsDeltaCW']] },
            process: { text: 'lmcsCW[ i ] = OrgCW + lmcsDeltaCW[ i ](식 95).', refs: [['7.4.3.19', LMS, 12749, 'lmcsDeltaCW']] } },
          { id: 'lmcs_delta_abs_crs', name: 'lmcs_delta_abs_crs', where: 'APS (LMCS)', short: '크로마 스케일 보정 크기', tags: ['lmcs'],
            syntax: { text: '`aps_chroma_present_flag`면 읽는다(u(3)). 0이 아니면 `lmcs_delta_sign_crs_flag`.', refs: [['7.3.2.19', LMD, 5280, 'aps_chroma_present_flag'], ['7.3.2.19', LMD, 5281, 'lmcs_delta_abs_crs']] },
            semantics: { text: 'lmcsDeltaCrs의 크기, 없으면 0. lmcsDeltaCrs = ( 1 − 2 × `lmcs_delta_sign_crs_flag` ) × 값. lmcsCW ≠ 0인 구간마다 lmcsCW + lmcsDeltaCrs가 OrgCW >> 3 .. ( OrgCW << 3 ) − 1이어야 한다.', refs: [['7.4.3.19', LMS, 12777, 'lmcs_delta_abs_crs'], ['7.4.3.19', LMS, 12783, 'lmcsDeltaCrs'], ['7.4.3.19', LMS, 12785, 'lmcsDeltaCrs']] },
            process: { text: 'ChromaScaleCoeff의 분모에 더해진다(식 100).', refs: [['7.4.3.19', LMS, 12792, 'lmcsDeltaCrs']] } }
        ] },
        { title: 'CTU · sao( )', items: [
          { id: 'sao_merge_left_flag', name: 'sao_merge_left_flag', where: 'CTU · sao( )', short: '왼쪽 CTB의 SAO 파라미터 가져오기', tags: ['sao'],
            syntax: { text: 'rx > 0이고 왼쪽 CTB가 같은 타일에 있으면(rx ≠ CtbToTileColBd[ rx ]) 읽는다(ae(v)). 위는 `sao_merge_up_flag` — 왼쪽 병합이 아니고 위 CTB가 같은 타일·슬라이스 첫 줄 아님일 때.', refs: [['7.3.11.3', SAO, 6914, 'leftCtbAvailable'], ['7.3.11.3', SAO, 6922, 'sao_merge_left_flag'], ['7.3.11.3', SAO, 6934, 'FirstCtbRowInSlice']] },
            semantics: { text: '1이면 `sao_type_idx_*`·`sao_band_position`·`sao_eo_class_*`·`sao_offset_abs`·`sao_offset_sign_flag`를 왼쪽 CTB에서 가져온다.', refs: [['7.4.12.3', SAOS, 13855, 'sao_merge_left_flag'], ['7.4.12.3', SAOS, 13857, 'sao_merge_up_flag']] },
            process: { text: '병합이면 이 CTB에서 성분별 SAO 구문을 읽지 않고 추론 규칙(rx − 1 또는 ry − 1의 값)을 쓴다.', refs: [['7.3.11.3', SAO, 6950, 'sao_merge_left_flag'], ['7.4.12.3', SAOS, 13865, 'sao_merge_left_flag']] } },
          { id: 'sao_type_idx_luma', name: 'sao_type_idx_luma', where: 'CTU · sao( )', short: 'SAO 종류 (0 없음, 1 밴드, 2 에지)', tags: ['sao'],
            syntax: { text: '병합이 아니고 슬라이스가 루마 SAO를 쓰면 cIdx 0에서 읽는다(ae(v), TR cMax 2). 크로마는 cIdx 1에서 `sao_type_idx_chroma` 하나를 Cb·Cr가 함께 쓴다.', refs: [['7.3.11.3', SAO, 6958, 'sh_sao_luma_used_flag'], ['7.3.11.3', SAO, 6967, 'sao_type_idx_luma'], ['7.3.11.3', SAO, 6975, 'sao_type_idx_chroma']] },
            semantics: { text: 'SaoTypeIdx[ 0 ][ rx ][ ry ]가 된다(Table 10: 0 적용 안 함, 1 밴드, 2 에지). 없으면 병합 출처의 값, 그것도 아니면 0.', refs: [['7.4.12.3', SAOS, 13859, 'sao_type_idx_luma'], ['7.4.12.3', SAOS, 13883, 'Table 10'], ['7.4.12.3', SAOS, 13869, 'SaoTypeIdx']] },
            process: { text: '8.8.4.2가 0이면 그대로, 2면 에지 오프셋, 1이면 밴드 오프셋을 건다.', refs: [['8.8.4.2', CTBM, 30079, 'SaoTypeIdx'], ['8.8.4.2', CTBM, 30081, 'SaoTypeIdx']] } },
          { id: 'sao_offset_abs', name: 'sao_offset_abs', where: 'CTU · sao( )', short: 'SAO 오프셋 크기 4개', tags: ['sao'],
            syntax: { text: 'SaoTypeIdx ≠ 0이면 i = 0..3마다 읽는다(ae(v), TR cMax ( 1 << ( Min( BitDepth, 10 ) − 5 ) ) − 1). 밴드면 0이 아닌 것마다 `sao_offset_sign_flag`.', refs: [['7.3.11.3', SAO, 6987, 'sao_offset_abs'], ['7.3.11.3', SAO, 7003, 'sao_offset_sign_flag'], ['9.3.3.1', GEN, 37937, 'cMax']] },
            semantics: { text: 'i번째 범주의 오프셋 크기. 에지 오프셋의 부호는 추론된다: i = 0·1 양수, 2·3 음수.', refs: [['7.4.12.3', SAOS, 13892, 'sao_offset_abs'], ['7.4.12.3', SAOS, 13912, 'sao_offset_sign_flag'], ['7.4.12.3', SAOS, 13914, 'sao_offset_sign_flag']] },
            process: { text: 'SaoOffsetVal[ i + 1 ] = ( 1 − 2 × sign ) × ( 값 << ( BitDepth − Min( 10, BitDepth ) ) )(식 153).', refs: [['7.4.12.3', SAOS, 13922, 'SaoOffsetVal']] } },
          { id: 'sao_band_position', name: 'sao_band_position', where: 'CTU · sao( )', short: '밴드 시작 위치 (0..31)', tags: ['sao'],
            syntax: { text: 'SaoTypeIdx = 1이면 부호들 다음에 읽는다(ae(v), FL cMax 31).', refs: [['7.3.11.3', SAO, 7007, 'sao_band_position'], ['9.3.3.1', GEN, 37947, 'cMax']] },
            semantics: { text: '밴드 오프셋이 걸리는 샘플 범위의 이동량. 없으면 병합 출처 값, 아니면 0.', refs: [['7.4.12.3', SAOS, 13925, 'sao_band_position'], ['7.4.12.3', SAOS, 13933, 'sao_band_position']] },
            process: { text: 'saoLeftClass로 bandTable의 연속 4칸을 정한다(식 1435).', refs: [['8.8.4.2', CTBM, 30131, 'sao_band_position'], ['8.8.4.2', CTBM, 30136, 'bandTable']] } },
          { id: 'sao_eo_class_luma', name: 'sao_eo_class_luma', where: 'CTU · sao( )', short: '에지 오프셋 클래스', tags: ['sao'],
            syntax: { text: 'SaoTypeIdx = 2이면 cIdx 0에서 읽는다(ae(v), FL cMax 3). 크로마는 cIdx 1에서 `sao_eo_class_chroma` 하나.', refs: [['7.3.11.3', SAO, 7019, 'sao_eo_class_luma'], ['7.3.11.3', SAO, 7027, 'sao_eo_class_chroma']] },
            semantics: { text: 'SaoEoClass[ 0 ][ rx ][ ry ](Table 11: 0 가로 0°, 1 세로 90°, 2 135°, 3 45°).', refs: [['7.4.12.3', SAOS, 13935, 'sao_eo_class_luma'], ['7.4.12.3', SAOS, 13959, 'Table 11']] },
            process: { text: 'Table 44의 hPos·vPos로 비교할 이웃 둘을 고른다.', refs: [['8.8.4.2', CTBM, 30083, 'SaoEoClass'], ['8.8.4.2', CTBM, 30150, 'hPos']] } }
        ] },
        { title: 'CTU · ALF', items: [
          { id: 'alf_ctb_flag', name: 'alf_ctb_flag', where: 'CTU', short: 'CTB에 ALF 걸기 (성분마다)', tags: ['alf'],
            syntax: { text: '`sh_alf_enabled_flag`면 [ 0 ](루마)을, `sh_alf_cb_enabled_flag`·`sh_alf_cr_enabled_flag`면 [ 1 ]·[ 2 ]를 읽는다(ae(v)).', refs: [['7.3.11.2', CTU, 6642, 'alf_ctb_flag'], ['7.3.11.2', CTU, 6686, 'alf_ctb_flag'], ['7.3.11.2', CTU, 6707, 'alf_ctb_flag']] },
            semantics: { text: '1이면 cIdx 성분 CTB에 ALF를 걸고, 0이면 걸지 않는다. 없으면 0.', refs: [['7.4.12.2', CTUS, 13827, 'alf_ctb_flag'], ['7.4.12.2', CTUS, 13829, 'alf_ctb_flag']] },
            process: { text: '1인 CTB만 8.8.5.2(루마)·8.8.5.4(크로마)로 거른다.', refs: [['8.8.5.1', GEN, 30169, 'alf_ctb_flag'], ['8.8.5.1', GEN, 30171, 'alf_ctb_flag']] } },
          { id: 'alf_use_aps_flag', name: 'alf_use_aps_flag', where: 'CTU', short: 'APS 세트 / 고정 세트', tags: ['alf'],
            syntax: { text: '루마 `alf_ctb_flag`가 1이고 `sh_num_alf_aps_ids_luma` > 0이면 읽는다(ae(v)).', refs: [['7.3.11.2', CTU, 6650, 'sh_num_alf_aps_ids_luma'], ['7.3.11.2', CTU, 6654, 'alf_use_aps_flag']] },
            semantics: { text: '0이면 고정 필터 세트 하나를, 1이면 APS의 필터 세트를 루마 CTB에 건다. 없으면 0.', refs: [['7.4.12.2', CTUS, 13831, 'alf_use_aps_flag']] },
            process: { text: 'AlfCtbFiltSetIdxY = 0이면 `alf_luma_fixed_filter_idx`, 1이면 16 + `alf_luma_prev_filter_idx`.', refs: [['7.4.12.2', CTUS, 13837, 'alf_use_aps_flag'], ['7.4.12.2', CTUS, 13839, 'alf_luma_prev_filter_idx']] } },
          { id: 'alf_luma_prev_filter_idx', name: 'alf_luma_prev_filter_idx', where: 'CTU', short: '슬라이스 APS 목록 색인', tags: ['alf'],
            syntax: { text: '`alf_use_aps_flag` = 1이고 `sh_num_alf_aps_ids_luma` > 1이면 읽는다(ae(v), TB cMax `sh_num_alf_aps_ids_luma` − 1).', refs: [['7.3.11.2', CTU, 6662, 'sh_num_alf_aps_ids_luma'], ['7.3.11.2', CTU, 6666, 'alf_luma_prev_filter_idx'], ['9.3.3.1', GEN, 37896, 'sh_num_alf_aps_ids_luma']] },
            semantics: { text: '루마 CTB에 거는 "앞서 보낸" 필터 세트, 0..`sh_num_alf_aps_ids_luma` − 1. 없으면 0.', refs: [['7.4.12.2', CTUS, 13833, 'alf_luma_prev_filter_idx']] },
            process: { text: 'AlfCtbFiltSetIdxY − 16이 되어 `sh_alf_aps_id_luma`[ · ]로 APS를 고른다.', refs: [['8.8.5.2', ALFL, 30211, 'AlfCtbFiltSetIdxY']] } },
          { id: 'alf_luma_fixed_filter_idx', name: 'alf_luma_fixed_filter_idx', where: 'CTU', short: '고정 필터 세트 번호 (0..15)', tags: ['alf'],
            syntax: { text: '`alf_use_aps_flag` = 0이면 읽는다(ae(v), TB cMax 15).', refs: [['7.3.11.2', CTU, 6674, 'alf_luma_fixed_filter_idx'], ['9.3.3.1', GEN, 37891, 'cMax']] },
            semantics: { text: '루마 CTB에 거는 고정 필터 세트, 0..15.', refs: [['7.4.12.2', CTUS, 13841, 'alf_luma_fixed_filter_idx']] },
            process: { text: 'AlfCtbFiltSetIdxY < 16 → f[ j ] = AlfFixFiltCoeff[ AlfClassToFiltMap[ 값 ][ filtIdx ] ][ j ], c[ j ] = 2^BitDepth.', refs: [['7.4.12.2', CTUS, 13837, 'alf_luma_fixed_filter_idx'], ['8.8.5.2', ALFL, 30205, 'AlfClassToFiltMap']] } },
          { id: 'alf_ctb_filter_alt_idx', name: 'alf_ctb_filter_alt_idx', where: 'CTU', short: '크로마 대체 필터 번호', tags: ['alf'],
            syntax: { text: '크로마 `alf_ctb_flag`가 1이고 `alf_chroma_num_alt_filters_minus1` > 0이면 [ 0 ](Cb)·[ 1 ](Cr)을 읽는다(ae(v), TR cMax `alf_chroma_num_alt_filters_minus1`).', refs: [['7.3.11.2', CTU, 6690, 'alf_ctb_flag'], ['7.3.11.2', CTU, 6695, 'alf_ctb_filter_alt_idx'], ['9.3.3.1', GEN, 37901, 'alf_chroma_num_alt_filters_minus1']] },
            semantics: { text: 'chromaIdx 0(Cb)·1(Cr) CTB에 거는 대체 필터의 색인.', refs: [['7.4.12.2', CTUS, 13843, 'alf_ctb_filter_alt_idx']] },
            process: { text: '8.8.5.4의 altIdx로 AlfCoeffC·AlfClipC를 고른다.', refs: [['8.8.5.1', GEN, 30171, 'alf_ctb_filter_alt_idx'], ['8.8.5.4', ALFC, 30542, 'altIdx']] } },
          { id: 'alf_ctb_cc_cb_idc', name: 'alf_ctb_cc_cb_idc', where: 'CTU', short: 'CTB의 Cb CC-ALF 필터 (0 끔)', tags: ['ccalf'],
            syntax: { text: '`sh_alf_cc_cb_enabled_flag`면 읽는다(ae(v), TR cMax `alf_cc_cb_filters_signalled_minus1` + 1). Cr은 `alf_ctb_cc_cr_idc`.', refs: [['7.3.11.2', CTU, 6728, 'sh_alf_cc_cb_enabled_flag'], ['7.3.11.2', CTU, 6732, 'alf_ctb_cc_cb_idc'], ['9.3.3.1', GEN, 37906, 'alf_cc_cb_filters_signalled_minus1']] },
            semantics: { text: '0이면 Cb CTB에 CC-ALF를 걸지 않고, 그 밖은 값 − 1이 쓸 필터의 색인이다. 없으면 0.', refs: [['7.4.12.2', CTUS, 13845, 'alf_ctb_cc_cb_idc'], ['7.4.12.2', CTUS, 13847, 'alf_ctb_cc_cb_idc'], ['7.4.12.2', CTUS, 13849, 'alf_ctb_cc_cr_idc']] },
            process: { text: '0이 아니면 CcAlfApsCoeffCb[ `sh_alf_cc_cb_aps_id` ][ 값 − 1 ]로 8.8.5.7을 부른다.', refs: [['8.8.5.1', GEN, 30179, 'alf_ctb_cc_cb_idc']] } }
        ] },
        { title: '유도 변수', items: [
          { id: 'LmcsPivot', name: 'LmcsPivot', where: 'LMCS 의미', short: '매핑 영역의 구간 경계', tags: ['lmcs'], kind: 'var',
            derive: { text: 'LmcsPivot[ 0 ] = 0, LmcsPivot[ i + 1 ] = LmcsPivot[ i ] + lmcsCW[ i ](i = 0..15). InputPivot[ i ] = i × OrgCW는 원래 영역의 경계다.', refs: [['7.4.3.19', LMS, 12765, 'LmcsPivot'], ['7.4.3.19', LMS, 12767, 'LmcsPivot'], ['7.4.3.19', LMS, 12761, 'InputPivot']] },
            semantics: { text: '구간 i는 원래 영역 InputPivot[ i ]..와 매핑 영역 LmcsPivot[ i ]..를 잇는다. LmcsPivot[ i ]가 1 << ( BitDepth − 5 )의 배수가 아니면 LmcsPivot[ i ]와 LmcsPivot[ i + 1 ]을 BitDepth − 5만큼 오른쪽으로 민 값이 같으면 안 된다.', refs: [['7.4.3.19', LMS, 12775, 'LmcsPivot']] },
            process: { text: '순방향 매핑의 시작 값, 역매핑의 구간 찾기와 빼는 값.', refs: [['8.7.5.2', REC2, 28311, 'LmcsPivot'], ['8.8.2.3', INV3, 28483, 'LmcsPivot'], ['8.8.2.2', INV2, 28466, 'LmcsPivot']] } },
          { id: 'ScaleCoeff', name: 'ScaleCoeff', where: 'LMCS 의미', short: '순방향 기울기 (2^11 단위)', tags: ['lmcs'], kind: 'var',
            derive: { text: 'ScaleCoeff[ i ] = ( lmcsCW[ i ] × ( 1 << 11 ) + ( 1 << ( Log2( OrgCW ) − 1 ) ) ) >> Log2( OrgCW ). InvScaleCoeff[ i ] = lmcsCW[ i ] = = 0 ? 0 : OrgCW × ( 1 << 11 ) / lmcsCW[ i ].', refs: [['7.4.3.19', LMS, 12768, 'ScaleCoeff'], ['7.4.3.19', LMS, 12772, 'InvScaleCoeff']] },
            semantics: { text: '구간 i의 기울기 lmcsCW / OrgCW를 2^11 배한 정수(역은 OrgCW / lmcsCW).', refs: [['7.4.3.19', LMS, 12763, 'ScaleCoeff']] },
            process: { text: '식 1214(순방향), 식 1223(역방향, InvScaleCoeff).', refs: [['8.7.5.2', REC2, 28312, 'ScaleCoeff'], ['8.8.2.2', INV2, 28465, 'InvScaleCoeff']] } },
          { id: 'ChromaScaleCoeff', name: 'ChromaScaleCoeff', where: 'LMCS 의미', short: '크로마 잔차 배율 (2^11 단위)', tags: ['lmcs'], kind: 'var',
            derive: { text: 'lmcsCW[ i ] = = 0이면 1 << 11, 아니면 OrgCW × ( 1 << 11 ) / ( lmcsCW[ i ] + lmcsDeltaCrs ).', refs: [['7.4.3.19', LMS, 12790, 'ChromaScaleCoeff'], ['7.4.3.19', LMS, 12792, 'ChromaScaleCoeff']] },
            semantics: { text: '이웃 루마 평균이 든 구간에 따른 크로마 잔차 배율이다.', refs: [['7.4.3.19', LMS, 12787, 'ChromaScaleCoeff']] },
            process: { text: 'varScale = ChromaScaleCoeff[ idxYInv ](식 1219) → 식 1221.', refs: [['8.7.5.3', REC3, 28396, 'ChromaScaleCoeff'], ['8.7.5.3', REC3, 28405, 'varScale']] } },
          { id: 'bS', name: 'bS', where: '8.8.3.5', short: '경계 강도 0·1·2', tags: ['dbf'], kind: 'var',
            derive: { text: '8.8.3.5가 모서리의 4(루마)·2(크로마)샘플 마디마다 정한다 — 조건 차례는 표 bS 참고.', refs: [['8.8.3.5', BSD, 28924, 'bS'], ['8.8.3.5', BSD, 28954, 'yD']] },
            semantics: { text: '경계 필터링 세기다. 0이면 그 마디를 거르지 않는다.', refs: [['8.8.3.6.1', GEN, 29082, 'bS']] },
            process: { text: 'tC의 Q에 2 × ( bS − 1 )로 들어가고, 크로마는 두 길이가 1이면 bS = 2일 때만 거른다.', refs: [['8.8.3.6.2', DLE, 29173, 'bS'], ['8.8.3.6.4', DCE, 29607, 'bS']] } },
          { id: 'tC', name: 'tC', where: '8.8.3.6.2·8.8.3.6.4', short: '디블로킹 변경 한계', tags: ['dbf'], kind: 'var',
            derive: { text: 'Table 43의 tC′(Q = Clip3( 0, 65, qP + 2 × ( bS − 1 ) + ( tc_offset_div2 << 1 ) ))를 BitDepth < 10이면 ( tC′ + ( 1 << ( 9 − BitDepth ) ) ) >> ( 10 − BitDepth ), 아니면 × ( 1 << ( BitDepth − 10 ) ).', refs: [['8.8.3.6.2', DLE, 29173, 'sh_luma_tc_offset_div2'], ['8.8.3.6.2', DLE, 29181, 'BitDepth'], ['8.8.3.6.2', DLE, 29185, 'BitDepth']] },
            semantics: { text: '필터가 샘플을 바꿀 수 있는 폭의 기준이다(강 필터 ±3tC·±2tC·±tC, 약 필터 ±tC, 긴 필터 ±( tC × tCPD >> 1 )).', refs: [['8.8.3.6.7', FSH, 29795, 'Clip3'], ['8.8.3.6.8', FLO, 29943, 'Clip3']] },
            process: { text: '결정의 spq < ( 5tC + 1 ) >> 1, 약 필터 실행 조건 Abs( ∆ ) < 10tC에도 쓰인다.', refs: [['8.8.3.6.6', DLS, 29767, '5'], ['8.8.3.6.7', FSH, 29813, 'Abs']] } },
          { id: 'SaoOffsetVal', name: 'SaoOffsetVal', where: 'SAO 의미', short: 'SAO 오프셋 표 (0..4)', tags: ['sao'], kind: 'var',
            derive: { text: 'SaoOffsetVal[ 0 ] = 0, SaoOffsetVal[ i + 1 ] = ( 1 − 2 × `sao_offset_sign_flag`[ i ] ) × ( `sao_offset_abs`[ i ] << ( BitDepth − Min( 10, BitDepth ) ) ).', refs: [['7.4.12.3', SAOS, 13920, 'SaoOffsetVal'], ['7.4.12.3', SAOS, 13922, 'SaoOffsetVal']] },
            semantics: { text: 'CTB·성분의 범주별 오프셋. 색인 0은 늘 0.', refs: [['7.4.12.3', SAOS, 13918, 'SaoOffsetVal']] },
            process: { text: '에지는 edgeIdx로, 밴드는 bandIdx로 골라 더한다.', refs: [['8.8.4.2', CTBM, 30125, 'SaoOffsetVal'], ['8.8.4.2', CTBM, 30143, 'SaoOffsetVal']] } },
          { id: 'filtIdx', name: 'filtIdx', where: '8.8.5.3', short: 'ALF 루마 클래스 (0..24)', tags: ['alf'], kind: 'var',
            derive: { text: 'filtIdx = avgVar, dirS ≠ 0이면 += ( ( ( dir1 & 0x1 ) << 1 ) + dirS ) × 5(식 1483).', refs: [['8.8.5.3', ALFT, 30490, 'filtIdx'], ['8.8.5.3', ALFT, 30494, 'filtIdx']] },
            semantics: { text: '4×4 블록의 분류 필터 색인. NumAlfFilters = 25.', refs: [['8.8.5.3', ALFT, 30353, 'filtIdx'], ['7.4.3.18', ALFS, 12389, 'NumAlfFilters']] },
            process: { text: 'APS면 AlfCoeffL[ id ][ filtIdx ], 고정이면 AlfClassToFiltMap[ 세트 ][ filtIdx ]로 필터를 고른다.', refs: [['8.8.5.2', ALFL, 30205, 'filtIdx'], ['8.8.5.2', ALFL, 30214, 'filtIdx']] } },
          { id: 'transposeIdx', name: 'transposeIdx', where: '8.8.5.3', short: 'ALF 계수 전치 (0..3)', tags: ['alf'], kind: 'var',
            derive: { text: 'transposeTable[ ] = { 0, 1, 0, 2, 2, 3, 1, 3 }, transposeIdx = transposeTable[ dir1 × 2 + ( dir2 >> 1 ) ].', refs: [['8.8.5.3', ALFT, 30486, 'transposeTable'], ['8.8.5.3', ALFT, 30488, 'transposeIdx']] },
            semantics: { text: '4×4 블록 필터 계수를 어떤 배치로 놓을지 정한다.', refs: [['8.8.5.3', ALFT, 30355, 'transposeIdx']] },
            process: { text: '루마 계수·클리핑 색인 idx[ ](식 1443~1446)를 고른다.', refs: [['8.8.5.2', ALFL, 30218, 'transposeIdx'], ['8.8.5.2', ALFL, 30220, 'transposeIdx']] } },
          { id: 'AlfCtbFiltSetIdxY', name: 'AlfCtbFiltSetIdxY', where: 'CTU 의미', short: 'CTB 루마 필터 세트 (고정 0..15, APS 16..)', tags: ['alf'], kind: 'var',
            derive: { text: '`alf_use_aps_flag` = 0이면 `alf_luma_fixed_filter_idx`, 아니면 16 + `alf_luma_prev_filter_idx`.', refs: [['7.4.12.2', CTUS, 13837, 'AlfCtbFiltSetIdxY'], ['7.4.12.2', CTUS, 13839, 'AlfCtbFiltSetIdxY']] },
            semantics: { text: '( xCtb, yCtb ) 루마 CTB의 필터 세트 색인이다.', refs: [['7.4.12.2', CTUS, 13835, 'AlfCtbFiltSetIdxY']] },
            process: { text: '16 미만이면 고정 필터와 c = 2^BitDepth, 16 이상이면 APS 필터와 AlfClipL.', refs: [['8.8.5.2', ALFL, 30201, 'AlfCtbFiltSetIdxY'], ['8.8.5.2', ALFL, 30209, 'AlfCtbFiltSetIdxY']] } },
          { id: 'applyAlfLineBufBoundary', name: 'applyAlfLineBufBoundary', where: '8.8.5.2·8.8.5.4·8.8.5.7', short: '가상 경계 표를 쓸지', tags: ['alf', 'ccalf'], kind: 'var',
            derive: { text: 'CTB 아래 경계가 그림 아래 경계이고 남은 높이가 작으면 0, 아니면 1. 루마·CC-ALF는 pps_pic_height_in_luma_samples − yCtb ≤ CtbSizeY − 4, 크로마 ALF는 < CtbSizeY − 4로 적혀 있다.', refs: [['8.8.5.2', ALFL, 30248, 'applyAlfLineBufBoundary'], ['8.8.5.4', ALFC, 30530, 'applyAlfLineBufBoundary'], ['8.8.5.7', CCF, 30818, 'applyAlfLineBufBoundary']] },
            semantics: { text: '1일 때만 Table 45·46·47의 가상 경계 줄이 조건에 걸린다.', refs: [['8.8.5.2', ALFL, 30252, 'applyAlfLineBufBoundary']] },
            process: { text: 'y1·y2·y3·alfShiftY(루마), y1·y2·alfShiftC(크로마), yP1·yP2(CC-ALF)를 정한다.', refs: [['8.8.5.2', ALFL, 30291, 'applyAlfLineBufBoundary'], ['8.8.5.4', ALFC, 30534, 'applyAlfLineBufBoundary'], ['8.8.5.7', CCF, 30822, 'applyAlfLineBufBoundary']] } },
          { id: 'VirtualBoundariesPresentFlag', name: 'VirtualBoundariesPresentFlag', where: 'PH 의미', short: '그림에 가상 경계가 있음', tags: ['chain'], kind: 'var',
            derive: { text: '0으로 두고, `sps_virtual_boundaries_enabled_flag`면 `sps_virtual_boundaries_present_flag` || `ph_virtual_boundaries_present_flag`(식 77).', refs: [['7.4.3.8', PHS, 12097, 'VirtualBoundariesPresentFlag'], ['7.4.3.8', PHS, 12099, 'VirtualBoundariesPresentFlag']] },
            semantics: { text: '1이면 VirtualBoundaryPosX·Y(8 루마 샘플 단위 위치 × 8)가 그림의 가상 경계다.', refs: [['7.4.3.8', PHS, 12113, 'VirtualBoundaryPosX'], ['7.4.3.8', PHS, 12135, 'VirtualBoundaryPosY']] },
            process: { text: '디블로킹 bS = 0, SAO edgeIdx = 0, ALF 경계 위치(clipTopPos 등)에 쓰인다.', refs: [['8.8.3.5', BSD, 28966, 'VirtualBoundariesPresentFlag'], ['8.8.4.2', CTBM, 30107, 'VirtualBoundariesPresentFlag'], ['8.8.5.5', BPD, 30638, 'VirtualBoundariesPresentFlag']] } }
        ] }
      ]
    },

    quiz: [
      { q: '루마 모서리가 한 CU 안의 변환 블록 모서리(서브블록 모서리가 아니어서 edgeIdc = 1)이고, 양쪽이 MODE_INTER(CIIP 아님), 양쪽 `tu_y_coded_flag` = 0, 움직임 벡터 차가 64(1/16 단위)다. bS는?',
        a: '0. 인트라·CIIP·계수 조건에 걸리지 않고, 움직임 조건은 "cIdx = 0이고 edgeIdc = 2"일 때만 본다. edgeIdc = 2는 8.8.3.4가 서브블록 모서리(와 x·y = 0의 부호화 블록 모서리)에 둔 값이다.',
        refs: [['8.8.3.5', BSD, 28994, 'transform block edge'], ['8.8.3.5', BSD, 29002, 'edgeIdc'], ['8.8.3.5', BSD, 29028, 'set equal to 0'], ['8.8.3.4', SBB, 28786, 'edgeIdc']] },
      { q: 'BitDepth 10, 양쪽 루마 QpY가 30·34, bS = 2, 슬라이스 β·tC 오프셋 0, LADF 끔이다. β와 tC는?',
        a: 'qP = ( ( 34 + 30 + 1 ) >> 1 ) + 0 = 32. β: Q = 32 → β′ = 26 → β = 26 × ( 1 << 2 ) = 104. tC: Q = 32 + 2 × ( 2 − 1 ) = 34 → tC′ = 13 → BitDepth 10이라 tC = 13 × 1 = 13.',
        refs: [['8.8.3.6.2', DLE, 29159, 'qP'], ['8.8.3.6.2', DLE, 29169, 'β'], ['8.8.3.6.2', DLE, 29173, 'bS'], ['8.8.3.6.2', DLE, 29185, 'BitDepth'], ['8.8.3.6.2', DLE, 29389, 'Table 43']] },
      { q: '앞 문제의 β = 104, tC = 13이고, 양쪽 변환 블록이 8×8(최대 길이 3·3)이다. 줄 0과 줄 3이 모두 p0..p3 = 100, 100, 100, 100 · q0..q3 = 110, 110, 110, 110이면 dE와 p0′·q0′는?',
        a: 'dp = dq = 0이라 d = 0 < β. sp = sq = 0, spq = 10. 두 줄 모두 dpq 0 < β >> 2 = 26, sp + sq 0 < β >> 3 = 13, spq 10 < ( 5 × 13 + 1 ) >> 1 = 33 → dSam0 = dSam3 = 1 → dE = 2(강 필터). p0′ = ( p2 + 2p1 + 2p0 + 2q0 + q1 + 4 ) >> 3 = ( 100 + 200 + 200 + 220 + 110 + 4 ) >> 3 = 104, q0′ = ( p1 + 2p0 + 2q0 + 2q1 + q2 + 4 ) >> 3 = 854 >> 3 = 106(둘 다 ±3tC 안).',
        refs: [['8.8.3.6.2', DLE, 29353, 'd'], ['8.8.3.6.2', DLE, 29381, 'dE'], ['8.8.3.6.6', DLS, 29757, 'sThr2'], ['8.8.3.6.7', FSH, 29795, 'Clip3'], ['8.8.3.6.7', FSH, 29801, 'Clip3']] },
      { q: 'SAO 에지 오프셋, SaoEoClass = 1(세로)이다. 가운데 샘플 500, 위 520, 아래 505이고 BitDepth 10, `sao_offset_abs` = 5, 3, 3, 5다. edgeIdx와 결과 샘플은?',
        a: 'edgeIdx = 2 + Sign( 500 − 520 ) + Sign( 500 − 505 ) = 0 → 식 1433으로 0 + 1 = 1. SaoOffsetVal[ 1 ] = +5(i = 0은 양수로 추론, BitDepth 10이라 시프트 0) → Clip3( 0, 1023, 505 ) = 505.',
        refs: [['8.8.4.2', CTBM, 30115, 'edgeIdx'], ['8.8.4.2', CTBM, 30120, 'edgeIdx'], ['8.8.4.2', CTBM, 30152, 'vPos'], ['7.4.12.3', SAOS, 13912, 'sao_offset_sign_flag'], ['7.4.12.3', SAOS, 13922, 'SaoOffsetVal']] },
      { q: 'SAO 밴드 오프셋, BitDepth 10, `sao_band_position` = 30이다. 샘플 40에 더해지는 것은 몇 번째 오프셋인가?',
        a: 'bandShift = 5, 40 >> 5 = 밴드 1. bandTable[ ( k + 30 ) & 31 ] = k + 1이라 밴드 30·31·0·1이 1·2·3·4 → bandIdx = 4, SaoOffsetVal[ 4 ](넷째 오프셋)가 더해진다.',
        refs: [['8.8.4.2', CTBM, 30129, 'bandShift'], ['8.8.4.2', CTBM, 30136, 'bandTable'], ['8.8.4.2', CTBM, 30138, 'bandIdx']] },
      { q: 'ALF 분류에서 한 4×4 블록의 sumH = 100, sumV = 300, sumD0 = 120, sumD1 = 80이고 ac = 2, BitDepth 10이다. filtIdx와 transposeIdx는?',
        a: 'sumV > sumH → hv1 = 300, hv0 = 100, dirHV = 1. sumD0 > sumD1 → d1 = 120, d0 = 80, dirD = 0. d1 × hv0 = 12000 > hv1 × d0 = 24000이 거짓 → dir1 = 1, dir2 = 0, hvd1 = 300, hvd0 = 100. 600 > 900 거짓, 300 > 200 참 → dirS = 1. avgVar = varTab[ ( 400 × 2 ) >> 9 = 1 ] = 1. filtIdx = 1 + ( ( ( 1 & 1 ) << 1 ) + 1 ) × 5 = 16. transposeIdx = transposeTable[ 1 × 2 + ( 0 >> 1 ) ] = transposeTable[ 2 ] = 0.',
        refs: [['8.8.5.3', ALFT, 30429, 'sumV'], ['8.8.5.3', ALFT, 30447, 'sumD0'], ['8.8.5.3', ALFT, 30475, 'dirS'], ['8.8.5.3', ALFT, 30481, 'avgVar'], ['8.8.5.3', ALFT, 30488, 'transposeIdx'], ['8.8.5.3', ALFT, 30494, 'filtIdx']] },
      { q: 'BitDepth 10 LMCS 슬라이스에서 구간 4의 lmcsCW = 72, LmcsPivot[ 4 ] = 260이다. MODE_INTER(CIIP 아님) CU의 루마 예측 샘플 300은 무엇으로 매핑되나?',
        a: 'OrgCW = 1024 / 16 = 64, idxY = 300 >> 6 = 4, InputPivot[ 4 ] = 256, ScaleCoeff[ 4 ] = ( 72 × 2048 + 32 ) >> 6 = 2304. predMap = 260 + ( ( 2304 × ( 300 − 256 ) + 1024 ) >> 11 ) = 260 + ( 102400 >> 11 ) = 260 + 50 = 310.',
        refs: [['7.4.3.19', LMS, 12737, 'OrgCW'], ['7.4.3.19', LMS, 12761, 'InputPivot'], ['7.4.3.19', LMS, 12768, 'ScaleCoeff'], ['8.7.5.2', REC2, 28310, 'idxY'], ['8.7.5.2', REC2, 28312, 'ScaleCoeff']] },
      { q: 'SAO가 입력으로 받는 샘플과 CC-ALF가 입력으로 받는 루마 샘플은 각각 어느 단계의 출력인가?',
        a: 'SAO는 디블로킹이 끝난 그림(8.8.1이 디블로킹 출력을 S에 넣은 뒤 그 S를 SAO에 넘김, 8.8.4.1 "after the completion of the deblocking filter process"). CC-ALF는 ALF 과정에 들어온 recPictureL — 루마 ALF를 거치기 전 값이고, SAO가 켜졌으면 SAO 출력(꺼졌으면 디블로킹 출력)이다.',
        refs: [['8.8.1', GEN, 28427, 'decoded picture'], ['8.8.1', GEN, 28431, '8.8.4.1'], ['8.8.4.1', GEN, 30035, 'deblocking'], ['8.8.5.1', GEN, 30179, 'recPicture'], ['8.8.5.7', CCF, 30788, 'recPicture']] }
    ],

    ecm: {
      text: 'ECM(JVET-AP2025)의 루프 필터 절: SAO 단계에서 디블로킹 출력을 입력으로 오프셋을 더하는 Bilateral filter(4.5.1, 크로마 4.5.1.1)와 CCSAO(4.5.2), 고정 필터·대체 분류기·디블로킹 전 샘플 사용 등 ALF 확장(4.4.2), Temporal ALF(4.4.3), ALF-CCCM(4.4.4).',
      refs: [['4.5.1', 'Bilateral filter', 3899, '', 'ecm'], ['4.5.1', 'Bilateral filter', 3901, 'deblocking', 'ecm'], ['4.5.2', 'Cross-Component Sample Adaptive Offset (CCSAO)', 3974, '', 'ecm'],
        ['4.4.2', 'ALF simplification removal', 3361, '', 'ecm'], ['4.4.3', 'Temporal ALF', 3770, '', 'ecm'], ['4.4.4', 'ALF-CCCM', 3826, '', 'ecm']]
    }
  };
})();
