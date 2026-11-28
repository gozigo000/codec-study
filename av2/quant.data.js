/* AV2 역양자화 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름을 넣는다.
   문서 키 'vvc'는 VVC 규격서(VVC 대응 표의 대조 근거)다. 문서 키 'av2tables'는 규격 9절이 header 파일로 가리키는 첨부 표 묶음이며,
   그 refs는 [가리키는 절, header 이름, all_tables.h 행, 그 행의 표 이름, 'av2tables']다.
   툴 앵커(t-…)와 묶음 앵커(g-…), 그림 앵커(fig-…), 표 앵커(at-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다. */
(function () {
  'use strict';
  var DEF = 'Terms and definitions', SYM = 'Symbols', MATH = 'Mathematical functions', OBU = 'General OBU syntax', SEQ = 'General sequence header OBU semantics';
  var SSC = 'Sequence segment config syntax', SSCS = 'Sequence segment config semantics', SQ = 'Sequence transform quant entropy config syntax', SQS = 'Sequence transform quant entropy config semantics';
  var SI = 'Segment information syntax', SIS = 'Segment information semantics', UQ = 'User defined QM syntax', UQS = 'User defined QM semantics';
  var QMO = 'Quantizer Matrix OBU syntax', QMOS = 'Quantizer Matrix OBU semantics', FH = 'Frame header info syntax', FHS = 'Frame header info semantics';
  var QP = 'Quantization params syntax', QPS = 'Quantization params semantics', QM = 'Setup QM params syntax', QMS = 'Setup QM params semantics';
  var DQX = 'Delta quantizer syntax', DQXS = 'Delta quantizer semantics', SP = 'Segmentation params syntax', SPS_ = 'Segmentation params semantics';
  var DQP = 'Quantizer index delta parameters syntax', DQPS = 'Quantizer index delta parameters semantics', TG = 'General tile group payload syntax';
  var DT = 'Decode tile syntax', DTS = 'Decode tile semantics', ISI = 'Intra segment ID syntax', ISIS = 'Intra segment ID semantics', RSI = 'Read segment ID syntax', RSIS = 'Read segment ID semantics';
  var QD = 'Quantizer index delta syntax', QDS = 'Quantizer index delta semantics', SFA = 'Segmentation feature active function', CO = 'Coefficients syntax', COS = 'Coefficients semantics';
  var RQ = 'Read quantized coefficient syntax', TB = 'Transform block syntax', DQF = 'Dequantization functions', RC = 'Reconstruct process', DQ = 'Dequantization process';
  var SDQ = 'Save dequant process', GDQ = 'Get dequant process', CDF = 'Cdf selection process', QMT = 'Quantizer matrix tables', DER = 'Derivation process (Informative)';
  var V_SPSS = 'Sequence parameter set RBSP semantics', V_PHS = 'Picture header structure semantics', V_SHS = 'Slice header semantics', V_QPD = 'Derivation process for quantization parameters';
  var V_SC = 'Scaling process for transform coefficients', V_RC = 'Residual coding syntax', V_RCS = 'Residual coding semantics', V_TUS = 'Transform unit semantics', V_CT = 'Coding tree syntax';
  var V_SL = 'Scaling list data syntax', V_SLS = 'Scaling list data semantics', V_APSS = 'Adaptation parameter set semantics', V_SH = 'Slice header syntax';

  window.CARD = {
    stage: 'quant',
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
      lead: '역양자화 단계는 계수 구문이 낸 Quant 배열을 역변환의 입력 Dequant로 바꿉니다(7.14.4). 스텝은 양자화 인덱스 qindex를 qlookup 표에 넣어 얻고, qindex는 프레임의 `base_q_idx`에 세그먼트·블록 delta q가 더해져 정해집니다. TCQ의 상태 기계와 parity hiding은 계수 구문 `coeffs( )` 안에서 Quant 값 자체를 바꾸므로 이 카드에서 함께 다룹니다. 계수 레벨의 CDF·이진화는 범위 밖입니다. 묶음은 VVC 역양자화 카드의 여섯 묶음 자리에 맞췄고 툴 칸마다 앵커(`#t-tcq`처럼)가 있습니다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — 시퀀스 헤더에서 계수까지',
        lead: '규격 구문에서 읽히는 순서 그대로입니다. 양자화 행렬 본문은 프레임 헤더가 아니라 따로 오는 Quantizer Matrix OBU에 있습니다.',
        nodes: [
          { cond: '시퀀스 헤더 `sequence_transform_quant_entropy_config( )`', what: '`enable_tcq` → `choose_tcq_per_frame` · `enable_parity_hiding` · `separate_uv_delta_q` · `equal_ac_dc_q` → `base_y_dc_delta_q`·`base_uv_dc_delta_q`·`base_uv_ac_delta_q`(시퀀스 수준 DC·AC 오프셋)와 프레임 delta 허용 플래그 셋', to: 't-dcac', toLabel: 'DC·AC 오프셋 보기' },
          { cond: '시퀀스 헤더 `sequence_segment_config( )`', what: '`enable_ext_seg`(세그먼트 8 또는 16) · 시퀀스 수준 세그먼트 특징 `seg_info( )`', to: 't-seg', toLabel: '세그먼트 보기' },
          { cond: 'OBU_QUANTIZATION_MATRIX', what: '`quantizer_matrix_obu( )` — `qm_bit_map`의 수준마다 `qm_is_default_flag` 또는 `user_defined_qm( )`(8×8·8×4·4×8)', to: 't-qmobu', toLabel: 'QM OBU 보기' },
          { cond: '프레임 헤더 `frame_header_info( )`', what: '`quantization_params( )` → `segmentation_params( )` → `setup_qm_params( )` → `delta_q_params( )`', kids: [
            { cond: '`quantization_params( )`', what: '`base_q_idx`(f(8)·f(9)) · `read_delta_q( )`로 DeltaQYDc·DeltaQUDc·DeltaQUAc(`diff_uv_delta`면 V 따로)', to: 't-qindex', toLabel: 'qindex 보기' },
            { cond: '`segmentation_params( )`', what: '`segmentation_enabled` → 특징(SEG_LVL_ALT_Q 등) 재사용 또는 `seg_info( )`', to: 't-seg', toLabel: '세그먼트 보기' },
            { cond: '`setup_qm_params( )`', what: '`using_qmatrix` → `pic_qm_num_minus_1` · `qm_y` · `qm_uv_same_as_y` · `qm_u` · `qm_v`', to: 't-qmframe', toLabel: '수준 고르기 보기' },
            { cond: '`delta_q_params( )` · `base_q_idx` > 0', what: '`delta_q_present` → `delta_q_res`', to: 't-deltaq', toLabel: 'delta q 보기' },
            { cond: '세그먼트마다', what: 'LosslessArray 판정, (`using_qmatrix`) `qm_index` → SegQMLevel', to: 't-lossless', toLabel: '무손실 보기' },
            { cond: '그 뒤', what: '`allow_tcq`(`choose_tcq_per_frame`일 때) · `allow_parity_hiding`(TCQ·CodedLossless가 아닐 때)', to: 't-tcq', toLabel: 'TCQ 보기' }
          ] },
          { cond: '블록 `intra_segment_id( )`·`inter_segment_id( )`', what: '`segment_id`(이웃으로 예측, `neg_deinterleave`) → Lossless = LosslessArray[ `segment_id` ]', to: 't-seg', toLabel: '세그먼트 보기' },
          { cond: '블록 — 슈퍼블록의 첫 블록 (ReadDeltas)', what: '`read_delta_qindex( )`: `delta_q_abs` → `delta_q_sign_bit` → CurrentQIndex += 델타 << `delta_q_res`', to: 't-deltaq', toLabel: 'delta q 보기' },
          { cond: '`transform_block( )` → `coeffs( )`', what: '첫 고리 level(TCQ 상태로 CDF 선택, parity hiding 셈) → 둘째 고리 부호·`read_quant( )` → Quant(TCQ면 × 2 − q0, 숨김이면 2 × quant + sumAbs1)', to: 't-tcqparse', toLabel: '계수 속 상태 보기' },
          { cond: '`dequant( )` · `save_dequant( )` → `get_dequant( )` · `reconstruct( )`', what: '7.14.4로 Dequant, SaveDequant에 두었다가 복원 때 다시 꺼냄(CCTX면 U·V 섞음) → 역변환 카드', to: 't-dequant', toLabel: '역양자화 식 보기' }
        ],
        refs: [['5.4.8', SQ, 1898, 'enable_tcq'], ['5.4.4', SSC, 1694, 'enable_ext_seg'], ['5.2.1', OBU, 1366, 'quantizer_matrix_obu'], ['5.18.2', FH, 3827, 'quantization_params'],
          ['5.18.2', FH, 3831, 'delta_q_params'], ['5.18.2', FH, 3843, 'LosslessArray'], ['5.18.2', FH, 3872, 'allow_tcq'], ['5.20.5.11', QD, 7452, 'ReadDeltas'], ['5.20.7.24', TB, 9312, 'dequant'], ['5.20.7.24', TB, 9316, 'get_dequant']]
      },
      groups: [
        { id: 'g-qp', name: '양자화 파라미터 유도', ko: 'base_q_idx → qindex → qlookup', tools: [
          { id: 't-qindex', name: '양자화 인덱스', ko: '`base_q_idx` · MaxQ',
            text: '프레임 헤더의 `base_q_idx`(BitDepth 8이면 f(8), 아니면 f(9))가 프레임 기준 qindex이며 Y AC에 그대로 쓰이고 나머지 양자화기의 바탕이 된다. MaxQ는 8비트 MAXQ_8_BITS = 255, 10비트 MAXQ_10_BITS = 255 + 2 × 24 = 303이다(BitDepth는 8과 10뿐, bit_depth_idc 2 이상은 예약). BRU 비활성·bridge 프레임은 참조 프레임의 값을 쓰고, TIP 출력 프레임은 `enable_tip_explicit_qp`가 아니면 가장 가까운 과거·미래 참조 값의 Round2( 합, 1 )을 쓴다.',
            links: [{ href: '#fig-qp', label: '계산기 →' }],
            refs: [['5.18.6.1', QP, 4335, 'BitDepth'], ['6.17.6.1', QPS, 13746, 'base_q_idx'], ['3', SYM, 703, 'MAXQ_8_BITS'], ['3', SYM, 704, 'MAXQ_10_BITS'], ['6.4.1', SEQ, 11267, 'MAXQ_10_BITS'],
              ['5.18.2', FH, 3737, 'RefBaseQIdx'], ['5.18.2', FH, 3792, 'RefBaseQIdx']] },
          { id: 't-qlookup', name: '인덱스 → 스텝', ko: 'qlookup · Ac_Qlookup',
            text: '스텝은 표와 식으로 얻는다: q < 25면 Ac_Qlookup[ q ](25개 값 64, 40, 41, …, 78), 그 위는 Ac_Qlookup[ ( ( q − 1 ) % 24 ) + 1 ] << ( ( q − 1 ) / 24 ) — q가 24 늘면 두 배다. 비트 깊이별 표는 따로 없고 10비트는 MaxQ가 48 더 클 뿐이다. 역양자화 식은 |Quant| × 스텝을 Round2( ·, QUANT_TABLE_BITS = 3 )으로 내린 뒤 dqDenom으로 나눈다.',
            links: [{ href: '#fig-curve', label: '곡선 →' }],
            refs: [['7.14.2', DQF, 22920, 'qlookup'], ['7.14.2', DQF, 22924, 'Ac_Qlookup'], ['7.14.2', DQF, 22932, 'Ac_Qlookup'], ['3', SYM, 706, 'MAXQ_OFFSET'], ['3', SYM, 791, 'QUANT_TABLE_BITS']] },
          { id: 't-dcac', name: '평면별 DC·AC 오프셋', ko: '시퀀스 Base*DeltaQ + 프레임 DeltaQ*',
            text: 'get_dc_quant·get_ac_quant는 get_q( qindex, 델타 )를 부른다: Y DC는 DeltaQYDc + BaseYDcDeltaQ, U DC는 DeltaQUDc + BaseUVDcDeltaQ, U AC는 DeltaQUAc + BaseUVAcDeltaQ(V도 같은 꼴), Y AC는 델타 0. 시퀀스 수준 Base* = DELTA_DCQUANT_MIN(−23) + 5비트 값(−23..8), 프레임 수준 DeltaQ*는 `read_delta_q( )`의 su(7) 값이다. `equal_ac_dc_q`면 DC를 AC와 같게 두고, `diff_uv_delta`가 0이면 V가 U 값을 쓴다.',
            links: [{ href: '#fig-qp', label: '계산기 →' }],
            refs: [['7.14.2', DQF, 22966, 'BaseYDcDeltaQ'], ['7.14.2', DQF, 22973, 'BaseUVAcDeltaQ'], ['5.4.8', SQ, 1932, 'DELTA_DCQUANT_MIN'], ['3', SYM, 591, 'DELTA_DCQUANT_MIN'],
              ['5.18.6.3', DQX, 4421, 'delta_q'], ['5.18.6.1', QP, 4375, 'DeltaQVDc'], ['6.4.8', SQS, 11608, 'equal_ac_dc_q']] },
          { id: 't-getq', name: '자르기와 0의 갈래', ko: 'get_q',
            text: 'get_q( qindex, delta )는 qindex = 0이고 delta ≤ 0이면 Ac_Qlookup[ 0 ] = 64를 바로 내고, 아니면 qlookup( Clip3( 1, MaxQ, qindex + delta ) )를 낸다. 그래서 0이 아닌 qindex에 큰 음의 델타를 더해도 1로 잘려 qlookup( 1 ) = 40에서 멈춘다. 64라는 값 자체는 qlookup( 17 ) = Ac_Qlookup[ 17 ]로도 나온다.',
            links: [{ href: '#fig-curve', label: '곡선 →' }],
            refs: [['7.14.2', DQF, 22943, 'qindex'], ['7.14.2', DQF, 22946, 'MaxQ']] }
        ] },
        { id: 'g-adj', name: '블록·영역 단위 조정', ko: 'delta q · segmentation · 무손실', tools: [
          { id: 't-deltaq', name: '블록 delta q', ko: '`delta_q_present` · `read_delta_qindex( )`',
            text: '`base_q_idx` > 0이면 프레임이 `delta_q_present`와 `delta_q_res`(0..3)를 읽는다. 타일 시작에서 CurrentQIndex = `base_q_idx`이고, 슈퍼블록의 첫 블록에서(슈퍼블록 크기 skip 블록이 아니면) `delta_q_abs`·`delta_q_sign_bit`를 읽어 CurrentQIndex = Clip3( 1, MaxQ, CurrentQIndex + ( 델타 << `delta_q_res` ) )로 쌓는다. 타일 시작과 BRU 모드 블록 말고는 되돌리지 않아 다음 슈퍼블록이 이어받는다. 이웃 평균 같은 예측은 없다.',
            links: [{ href: '#fig-qp', label: '계산기 →' }],
            refs: [['5.18.7.8', DQP, 4759, 'base_q_idx'], ['5.20.1', TG, 5632, 'CurrentQIndex'], ['5.20.5.2', 'BRU mode info syntax', 6908, 'CurrentQIndex'], ['5.20.2.1', DT, 5679, 'ReadDeltas'], ['5.20.5.11', QD, 7452, 'ReadDeltas'], ['5.20.5.11', QD, 7465, 'delta_q_res'], ['6.19.2.1', DTS, 14290, 'ReadDeltas']] },
          { id: 't-seg', name: '세그먼트별 양자화', ko: 'segmentation · SEG_LVL_ALT_Q',
            text: '블록마다 `segment_id`(최대 8, `enable_ext_seg`면 16)를 두고, 세그먼트 특징 SEG_LVL_ALT_Q(값은 부호 + 9비트, ±MAXQ_BITS = ±351로 자름)가 켜져 있으면 get_qindex가 `base_q_idx` + FeatureData(delta q를 쓰면 CurrentQIndex + FeatureData)를 Clip3( 0, MaxQ, · )로 낸다. 특징 값은 시퀀스 헤더·multi-frame header에서 재사용하거나 프레임에서 다시 읽는다. 규격 개요 문장은 세그먼트 양자화기를 "absolute value or delta"로 소개하지만, get_qindex는 더하기 하나만 정의한다.',
            links: [{ href: '#fig-qp', label: '계산기 →' }],
            refs: [['7.14.2', DQF, 22953, 'SEG_LVL_ALT_Q'], ['7.14.2', DQF, 22957, 'CurrentQIndex'], ['5.18.7.1', SP, 4510, 'MAXQ_BITS'], ['5.4.4', SSC, 1695, 'MaxSegments'], ['6.17.7.1', SPS_, 13806, 'quantizer'], ['5.20.5.12', SFA, 7478, 'FeatureEnabled']] },
          { id: 't-lossless', name: '무손실 세그먼트', ko: 'LosslessArray · CodedLossless',
            text: '세그먼트마다 get_qindex( 1, · )(delta q 무시) = 0이고 `delta_q_present` = 0이며 다섯 DC·AC 델타 합이 모두 0 이하면 LosslessArray = 1이다. 모든 세그먼트가 무손실이면 CodedLossless = 1(그때 `delta_q_present`는 0이어야 함). 무손실 블록은 get_q가 64를 내고, 행렬 수준이 15(행렬 없음), TCQ·parity hiding이 꺼지며 역변환은 WHT·IDTX 경로를 탄다(역변환 카드).',
            links: [{ href: '#fig-scale', label: '계산기 →' }],
            refs: [['5.18.2', FH, 3843, 'LosslessArray'], ['5.18.2', FH, 3856, 'SegQMLevel'], ['6.17.2', FHS, 13372, 'delta_q_present'], ['7.14.2', DQF, 22962, 'lossless'], ['5.20.5.7', ISI, 7330, 'LosslessArray']] }
        ] },
        { id: 'g-scale', name: '역양자화 식', ko: '7.14.4', tools: [
          { id: 't-dequant', name: '계수 하나의 역양자화', ko: 'q2 · dqHigh · Round2',
            text: 'tw·th = Min( 32, 변 )인 계수 영역의 자리마다 q = ( 0, 0 )이면 get_dc_quant, 아니면 get_ac_quant. 행렬을 쓰면 q2 = Round2( q × m, 5 ). dqHigh = |Quant| × q2, dq = Round2( dqHigh & 0xFFFFFF, QUANT_TABLE_BITS = 3 ), dq2 = 부호 × ( dq / dqDenom ). 24비트로 자르는 마스크가 식 안에 있다.',
            links: [{ href: '#fig-scale', label: '계산기 →' }],
            refs: [['7.14.4', DQ, 23017, 'tw'], ['7.14.4', DQ, 23053, 'get_dc_quant'], ['7.14.4', DQ, 23074, 'Round2'], ['7.14.4', DQ, 23079, 'dqHigh'], ['7.14.4', DQ, 23080, '0xFFFFFF'], ['7.14.4', DQ, 23081, 'dqDenom']] },
          { id: 't-shift', name: '큰 변환 · TCQ의 나눗수', ko: 'shift · dqDenom',
            text: 'shift = ( pels > 256 ) + ( pels > 1024 ), pels = 변환 폭 × 높이(64 변 포함). TCQ가 걸리는 블록(`allow_tcq`, 루마, 무손실 아님, TX_CLASS_2D, FSC 아님)은 1을 더한다. dqDenom = 1 << shift — pels가 256 초과(32×16·16×32·32×32·8×64 등)면 2, 1024 초과(32×64·64×32·64×64)면 4이고 TCQ면 그 두 배다.',
            links: [{ href: '#fig-scale', label: '계산기 →' }],
            refs: [['7.14.4', DQ, 23024, 'pels'], ['7.14.4', DQ, 23025, 'shift'], ['7.14.4', DQ, 23028, 'allow_tcq'], ['7.14.4', DQ, 23032, 'dqDenom']] },
          { id: 't-clip', name: '클리핑', ko: '±2^( 7 + BitDepth )',
            text: 'Dequant[ i ][ j ] = Clip3( −2^( 7 + BitDepth ), 2^( 7 + BitDepth ) − 1, dq2 ). Quant 값은 적합성 조건으로 ±2^20 안이다.',
            links: [{ href: '#fig-scale', label: '계산기 →' }],
            refs: [['7.14.4', DQ, 23082, 'Clip3'], ['6.19.7.23', COS, 15114, 'Quant']] },
          { id: 't-savedq', name: '저장과 재사용', ko: '`save_dequant` · `get_dequant`',
            text: '`transform_block( )`은 파싱 때 `dequant( )` 뒤 `save_dequant( )`로 Dequant(최대 32×32)를 평면별 SaveDequant에 두고, 복원 때 `get_dequant( )`로 다시 꺼낸 뒤 `reconstruct( )`를 부른다. CCTX 크로마는 두 평면 계수를 다 읽어 저장한 뒤 복원 때 U·V의 SaveDequant를 Cctx_Mtx 각으로 섞어(Round2Signed( ·, 8 ), ±2^( BitDepth + 7 )로 자름) 평면마다 Dequant를 만든다. 루마이고 `sec_tx_type` ≠ 0이면 1차 역변환 전에 2차 변환(IST)이 Dequant를 고친다.',
            links: [{ href: '../av2/transform.html#t-cctx', label: '역변환 카드의 CCTX →' }],
            refs: [['5.20.7.24', TB, 9312, 'dequant'], ['5.20.7.24', TB, 9313, 'save_dequant'], ['7.14.5', SDQ, 23100, 'SaveDequant'], ['7.14.6', GDQ, 23123, 'SaveDequant'], ['7.14.6', GDQ, 23135, 'Round2Signed'], ['7.14.3', RC, 22998, 'Dequant']] }
        ] },
        { id: 'g-tcq', name: '상태 기반 양자화', ko: 'TCQ (Trellis coded quantization)', tools: [
          { id: 't-tcq', name: 'TCQ', ko: '`enable_tcq` · `allow_tcq` · 8상태',
            text: '시퀀스 `enable_tcq`가 켜고, `choose_tcq_per_frame`이면 프레임마다 `allow_tcq`를 읽는다(아니면 `enable_tcq` 값, CodedLossless면 0). 블록은 useTcq = `allow_tcq` && 루마 && !Lossless && TX_CLASS_2D && !useFsc. tcqState는 0..7 여덟 상태이고 계수마다 Tcq_Next_State[ 상태 ][ quant & 1 ]로 옮긴다. quant > 0이면 Quant = quant × 2 − q0, q0 = ( tcqState >> 1 ) & 1 — 상태 0·1·4·5는 짝수 배, 2·3·6·7은 홀수 배다. 7.14.4는 이 블록의 shift에 1을 더한다(dqDenom × 2).',
            links: [{ href: '#fig-tcq', label: '탐색기 →' }, { href: '#at-tcq', label: '표 →' }],
            refs: [['5.4.8', SQ, 1898, 'enable_tcq'], ['5.18.2', FH, 3872, 'allow_tcq'], ['5.20.7.27', CO, 9639, 'useTcq'], ['5.20.7.27', CO, 9763, 'q0'], ['5.20.7.27', CO, 9766, 'quant'], ['5.20.7.27', CO, 9829, 'Tcq_Next_State'], ['2', DEF, 485, 'parity']] },
          { id: 't-tcqparse', name: '계수 구문 속 상태', ko: '첫 고리 · CDF · read_quant',
            text: '`coeffs( )`는 고리를 두 번 돈다. 첫 고리(level을 읽는 고리)에서 Tcq_Next_State[ 상태 ][ level & 1 ]로 상태를 옮기고, 그 상태의 ( tcqState >> 1 ) & 1이 `coeff_base` CDF를 고른다. 둘째 고리는 상태를 0으로 되돌리고 부호와 `read_quant( )` 뒤 같은 전이로 Quant를 만든다. TCQ면 `read_quant( )`가 문턱을 하나 낮추고(quant ≥ maxLevel − 1) Golomb 나머지를 두 배로 더한다(quant += x << 1). 고리마다 처리 차례는 c = eob − 1에서 0으로다 — 한 계수의 CDF는 앞 계수들까지 옮긴 상태로 고른다.',
            links: [{ href: '#fig-tcq', label: '탐색기 →' }],
            refs: [['5.20.7.27', CO, 9688, 'eob'], ['5.20.7.27', CO, 9705, 'Tcq_Next_State'], ['5.20.7.27', CO, 9719, 'tcqState'], ['5.20.7.28', RQ, 9846, 'allowTcq'], ['5.20.7.28', RQ, 9873, 'allowTcq'], ['8.3.2', CDF, 27633, 'tcqState']] }
        ] },
        { id: 'g-ph', name: '패리티 숨김', ko: 'parity hiding', tools: [
          { id: 't-ph', name: 'parity hiding', ko: '`enable_parity_hiding` · `allow_parity_hiding` · isHidden',
            text: 'TCQ를 쓰지 않을 때만 켤 수 있다(시퀀스에서 `enable_tcq`이고 프레임 선택이 아니면 0, 프레임에서 `allow_tcq`·CodedLossless면 0). 블록은 parityHiding = `allow_parity_hiding` && !Lossless && 루마 && PlaneTxType ≠ IDTX. 첫 고리에서 스캔 c > 0인 계수의 Min( level, 6 ) & 1을 XOR로 모아 sumAbs1을, 0 아닌 개수를 numNz로 세고 numNz ≥ PHTHRESH(4)면 isHidden. 그러면 c = 0 자리를 maxLevel = 3으로 읽은 뒤 2 × quant + sumAbs1로 되살린다. 규격 정의: DC 계수 레벨의 패리티를 같은 변환 블록 계수 레벨 합의 패리티에 숨겨 DC를 낮은 정밀도로 보내는 기법.',
            links: [{ href: '#fig-ph', label: '판정기 →' }],
            refs: [['2', DEF, 359, 'parity'], ['5.4.8', SQ, 1907, 'enable_parity_hiding'], ['5.18.2', FH, 3876, 'allow_tcq'], ['5.20.7.27', CO, 9634, 'parityHiding'], ['5.20.7.27', CO, 9709, 'sumAbs1'],
              ['5.20.7.27', CO, 9713, 'PHTHRESH'], ['5.20.7.27', CO, 9751, 'maxLevel'], ['5.20.7.27', CO, 9756, 'sumAbs1']] }
        ] },
        { id: 'g-qm', name: '양자화 행렬', ko: 'QM · Quantizer Matrix OBU', tools: [
          { id: 't-qmframe', name: '프레임의 수준 고르기', ko: '`using_qmatrix` · `qm_y` · `qm_index`',
            text: '`using_qmatrix`면 `qm_y`(4비트)를 `pic_qm_num_minus_1` + 1개(세그먼트를 쓸 때 최대 4개) 읽고, 크로마는 `qm_uv_same_as_y` 또는 `qm_u`·`qm_v`. 세그먼트마다 `qm_index`로 그중 하나를 SegQMLevel로 고르고, 무손실 세그먼트는 15(행렬 없음)다. 계수 영역이 8×8 이하면 SegQMLevel, 더 크면 세그먼트와 상관없이 `qm_y[ 0 ]`류를 쓴다. 수준 15(NUM_CUSTOM_QMS) 이상이면 행렬을 쓰지 않는다.',
            links: [{ href: '#fig-qm', label: '보기 →' }],
            refs: [['5.18.6.2', QM, 4386, 'using_qmatrix'], ['5.18.6.2', QM, 4395, 'qm_y'], ['5.18.2', FH, 3862, 'qm_index'], ['5.18.2', FH, 3856, 'SegQMLevel'], ['7.14.4', DQ, 23036, 'qm_y'], ['7.14.4', DQ, 23043, 'SegQMLevel']] },
          { id: 't-qmdefault', name: '기본 행렬', ko: 'Quantizer_Matrix · Qm_Offset',
            text: '첨부 표 Quantizer_Matrix[ 15 ][ 2 ][ 3600 ]에 수준 15개 × 루마·크로마마다 모든 크기(4×4 … 32×32, 직사각 포함)를 래스터 순서로 이어 담고, Qm_Offset[ TxSize ]가 시작 자리를 준다(64 변 크기는 32로 자른 크기의 자리를 같이 씀). 9.4.2(참고)는 이 표가 32×32·32×16·16×32 세 기본 행렬을 솎아 만든 것이라고 설명한다 — 표 본체가 정본이다.',
            links: [{ href: '#fig-qm', label: '보기 →' }, { href: '#at-qmsize', label: '표 →' }],
            refs: [['9.4.1', 'General', 28549, 'levels'], ['9.4.1', 'General', 28553, 'Qm_Offset'], ['9.4.2', DER, 28561, 'information only'], ['9.4.2', DER, 28567, 'fundamental'],
              ['9.4.3', 'quantizer_matrix.h', 28003, 'Quantizer_Matrix', 'av2tables'], ['9.4.3', 'qm_offset.h', 27990, 'Qm_Offset', 'av2tables']] },
          { id: 't-qmobu', name: '사용자 정의 행렬', ko: 'Quantizer Matrix OBU · `user_defined_qm( )`',
            text: 'OBU_QUANTIZATION_MATRIX의 `qm_bit_map`(15비트)이 가리킨 수준마다 `qm_is_default_flag`가 0이면 8×8·8×4·4×8 세 크기(Fundamental_Tx_Size)를 평면마다 보낸다. 값은 32에서 시작해 `quant_delta`(svlc)를 ( · ) & 255로 더하며 get_scan( txSz, TX_CLASS_2D ) 차례로 놓고, 결과가 0이면 그 뒤를 직전 값으로 채운다. 8×8 대칭(`qm_8x8_is_symmetric`), 4×8 = 8×4 전치, 앞 평면 복사 플래그가 있다. 8×8 이하 블록에서 QmDataPresent면 이 값(4×4는 8×8을 솎음)을, 아니면 기본 표를 쓴다.',
            links: [{ href: '#fig-qm', label: '보기 →' }],
            refs: [['5.13', QMO, 2782, 'qm_bit_map'], ['5.13', QMO, 2802, 'qm_is_default_flag'], ['5.4.11', UQ, 2060, 'quant'], ['5.4.11', UQ, 2072, 'quant_delta'], ['5.4.11', UQ, 2087, 'Fundamental_Tx_Size'],
              ['7.14.4', DQ, 23046, 'QmDataPresent'], ['7.14.4', DQ, 23066, 'qi'], ['9.4.1', 'General', 28557, 'quantizer matrix OBUs']] },
          { id: 't-qmapply', name: '적용 범위', ko: 'useQm',
            text: 'useQm = `using_qmatrix` && PlaneTxType < IDTX && segLvl < 15. TxType 0..8(DCT·ADST·FLIPADST 둘씩 짝)에만 걸리고 IDTX·V_*·H_*에는 걸리지 않는다. 걸리면 q2 = Round2( q × m, 5 )라 m = 32가 평탄이다.',
            links: [{ href: '#fig-scale', label: '계산기 →' }],
            refs: [['7.14.4', DQ, 23045, 'IDTX'], ['3', SYM, 654, 'IDTX'], ['7.14.4', DQ, 23074, 'Round2']] }
        ] }
      ],
      after: '역양자화가 낸 Dequant는 2차 변환(IST, 쓸 때)·1차 역변환을 거쳐 Residual이 됩니다(7.14.3, 역변환 카드). 무손실 블록의 Dequant는 7.15의 역 WHT 또는 IDTX 경로가 받습니다.'
    },

    figure: {
      lead: '계산을 규격과 대조할 수 있는 것만 값을 바꿔 보는 그림으로 만들었습니다. Ac_Qlookup·Tcq_Next_State·상수는 규격서에서, Quantizer_Matrix·Qm_Offset은 첨부 표에서 옮겼습니다.',
      notes: [
        { text: '상수 표의 TX_CLASS_2D 설명은 "두 방향 모두 non-identity 변환"이지만, 함수 get_tx_class는 V_*·H_* 여섯 유형만 VERT·HORIZ로 내고 IDTX를 포함한 나머지를 TX_CLASS_2D로 낸다. TCQ 조건과 7.14.4의 TCQ 시프트는 이 함수 값을 쓰므로 FSC가 아닌 IDTX 루마 블록에도 걸린다. 그림은 함수 쪽을 따랐다.', refs: [['3', SYM, 833, 'TX_CLASS_2D'], ['8.3.2', CDF, 27805, 'get_tx_class'], ['5.20.7.27', CO, 9640, 'TX_CLASS_2D']] },
        { text: '`delta_q_abs`가 DELTA_Q_SMALL(7)일 때 구문은 절댓값을 `delta_q_abs_bits` + ( 1 << `delta_q_rem_bits` ) + DELTA_Q_SMALL − 2(`delta_q_rem_bits`는 1 더한 뒤)로 만들고, 의미 절은 ( 1 << `delta_q_rem_bits` ) + `delta_q_abs_bits` + 1 꼴이라고 적는다. 계산기는 델타 값(reducedDeltaQIndex)을 바로 받는다.', refs: [['5.20.5.11', QD, 7458, 'delta_q_abs'], ['5.20.5.11', QD, 7459, 'DELTA_Q_SMALL'], ['6.19.5.11', QDS, 14583, 'delta_q_abs_bits']] },
        { text: '그림의 계산은 한 블록·한 계수에 대한 것입니다. 블록의 계수 영역은 Min( 32, 변 )이라 64 변은 32까지만 역양자화하고, 역변환이 나머지를 채웁니다(역변환 카드).', refs: [['7.14.4', DQ, 23017, 'Tx_Width'], ['5.20.7.27', CO, 9535, 'segEob']] }
      ],
      tables: [
        { id: 'at-qflow', title: '양자화기의 층 — 어디서 무엇이 더해지나',
          columns: ['자리', '요소', '식'],
          rows: [
            { cells: ['시퀀스 헤더', '`base_y_dc_delta_q` · `base_uv_dc_delta_q` · `base_uv_ac_delta_q`', 'Base*DeltaQ = −23 + 5비트 값 (`equal_ac_dc_q`면 Y DC 0, UV DC = UV AC)'], refs: [['5.4.8', SQ, 1932, 'BaseYDcDeltaQ'], ['5.4.8', SQ, 1944, 'equal_ac_dc_q']] },
            { cells: ['프레임 헤더', '`base_q_idx` · `read_delta_q( )` 다섯', 'qindex 바탕과 DeltaQYDc · DeltaQUDc · DeltaQUAc · DeltaQVDc · DeltaQVAc'], refs: [['5.18.6.1', QP, 4336, 'base_q_idx'], ['5.18.6.3', DQX, 4421, 'delta_q']] },
            { cells: ['세그먼트', 'FeatureData[ · ][ SEG_LVL_ALT_Q ]', 'qindex = Clip3( 0, MaxQ, ( `base_q_idx` 또는 CurrentQIndex ) + FeatureData )'], refs: [['7.14.2', DQF, 22956, 'base_q_idx']] },
            { cells: ['슈퍼블록 첫 블록', '`delta_q_abs` · `delta_q_sign_bit`', 'CurrentQIndex = Clip3( 1, MaxQ, CurrentQIndex + ( 델타 << `delta_q_res` ) )'], refs: [['5.20.5.11', QD, 7464, 'CurrentQIndex']] },
            { cells: ['계수 자리', 'DC( 0, 0 ) · AC', 'q = get_q( qindex, 그 평면 DC·AC 델타 합 ) = qlookup( Clip3( 1, MaxQ, · ) )'], refs: [['7.14.4', DQ, 23053, 'get_dc_quant'], ['7.14.2', DQF, 22947, 'qlookup']] }
          ] },
        { id: 'at-tcq', title: 'Tcq_Next_State와 재구성 — 5.20.7.27',
          columns: ['tcqState', 'quant 짝수 → 다음', 'quant 홀수 → 다음', 'q0 = ( 상태 >> 1 ) & 1', 'Quant (quant > 0)'],
          rows: [
            { cells: ['0', '0', '4', '0', 'quant × 2'], refs: [['5.20.7.27', CO, 9829, 'Tcq_Next_State']] },
            { cells: ['1', '4', '0', '0', 'quant × 2'] },
            { cells: ['2', '1', '5', '1', 'quant × 2 − 1'] },
            { cells: ['3', '5', '1', '1', 'quant × 2 − 1'] },
            { cells: ['4', '6', '2', '0', 'quant × 2'] },
            { cells: ['5', '2', '6', '0', 'quant × 2'] },
            { cells: ['6', '7', '3', '1', 'quant × 2 − 1'] },
            { cells: ['7', '3', '7', '1', 'quant × 2 − 1'], refs: [['5.20.7.27', CO, 9763, 'q0']] }
          ] },
        { id: 'at-qmsize', title: '기본 행렬이 담긴 크기 — Qm_Offset',
          lead: '래스터 순서로 이어 담은 크기와 시작 자리입니다. 64 변 크기는 계수 영역이 32로 잘리므로 같은 자리를 함께 씁니다.',
          columns: ['크기 (가로×세로)', 'Qm_Offset', '함께 쓰는 TxSize'],
          rows: [
            { cells: ['4×4', '0', 'TX_4X4'], refs: [['9.4.3', 'qm_offset.h', 27992, '0', 'av2tables']] },
            { cells: ['8×8', '16', 'TX_8X8'] }, { cells: ['16×16', '80', 'TX_16X16'] },
            { cells: ['32×32', '336', 'TX_32X32 · TX_64X64 · TX_32X64 · TX_64X32'] },
            { cells: ['4×8 · 8×4', '1360 · 1392', 'TX_4X8 · TX_8X4'] }, { cells: ['8×16 · 16×8', '1424 · 1552', 'TX_8X16 · TX_16X8'] },
            { cells: ['16×32 · 32×16', '1680 · 2192', '+ TX_16X64 · TX_64X16'] }, { cells: ['4×16 · 16×4', '2704 · 2768', 'TX_4X16 · TX_16X4'] },
            { cells: ['8×32 · 32×8', '2832 · 3088', '+ TX_8X64 · TX_64X8'] }, { cells: ['4×32 · 32×4', '3344 · 3472', '+ TX_4X64 · TX_64X4'] }
          ] }
      ]
    },

    trace: {
      lead: '역양자화 단계의 구문 요소와 유도 변수입니다. 위 단추로 툴 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건, ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-base_q_idx`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'qp', label: 'qindex·스텝' }, { id: 'adj', label: '블록·세그먼트' }, { id: 'scale', label: '역양자화 식' },
        { id: 'tcq', label: 'TCQ' }, { id: 'ph', label: '패리티 숨김' }, { id: 'qm', label: '양자화 행렬' }
      ],
      groups: [
        { title: '시퀀스 헤더', items: [
          { id: 'enable_tcq', name: 'enable_tcq', where: '시퀀스 헤더', short: 'TCQ 허용', tags: ['tcq'],
            syntax: { text: '`sequence_transform_quant_entropy_config( )`에서 늘 읽는다(f(1)). 1이고 단일 그림 헤더가 아니면 `choose_tcq_per_frame`을 읽는다.', refs: [['5.4.8', SQ, 1898, 'enable_tcq'], ['5.4.8', SQ, 1900, 'choose_tcq_per_frame']] },
            semantics: { text: '1이면 부호화 영상 시퀀스에서 TCQ를 쓸 수 있다. `choose_tcq_per_frame` = 1이면 `allow_tcq`를 프레임마다 읽고, 0이면 `allow_tcq` = `enable_tcq`.', refs: [['6.4.8', SQS, 11594, 'enable_tcq'], ['6.4.8', SQS, 11596, 'choose_tcq_per_frame']] },
            process: { text: '`allow_tcq`의 값 또는 존재 조건. `enable_tcq`이고 프레임 선택이 아니면 `enable_parity_hiding` = 0.', refs: [['5.18.2', FH, 3874, 'enable_tcq'], ['5.4.8', SQ, 1904, 'choose_tcq_per_frame']] } },
          { id: 'enable_parity_hiding', name: 'enable_parity_hiding', where: '시퀀스 헤더', short: '패리티 숨김 허용', tags: ['ph'],
            syntax: { text: '`enable_tcq` && !`choose_tcq_per_frame`이면 읽지 않고 0, 아니면 읽는다.', refs: [['5.4.8', SQ, 1905, 'enable_parity_hiding'], ['5.4.8', SQ, 1907, 'enable_parity_hiding']] },
            semantics: { text: '1이면 `allow_parity_hiding`이 있고 parity hiding을 켤 수 있다. 0이면 꺼진다.', refs: [['6.4.8', SQS, 11598, 'enable_parity_hiding'], ['6.4.8', SQS, 11600, 'allow_parity_hiding']] },
            process: { text: '`allow_parity_hiding` 존재 조건.', refs: [['5.18.2', FH, 3876, 'enable_parity_hiding']] } },
          { id: 'equal_ac_dc_q', name: 'equal_ac_dc_q', where: '시퀀스 헤더', short: 'DC = AC 양자화기', tags: ['qp'],
            syntax: { text: '늘 읽는다. 0이면 Y DC·UV DC 오프셋과 프레임 DC delta 허용 플래그를 읽는다.', refs: [['5.4.8', SQ, 1929, 'equal_ac_dc_q'], ['5.4.8', SQ, 1930, 'equal_ac_dc_q']] },
            semantics: { text: 'DC 양자화기가 AC 양자화기와 같음을 뜻한다.', refs: [['6.4.8', SQS, 11608, 'equal_ac_dc_q']] },
            process: { text: '1이면 BaseUVDcDeltaQ = BaseUVAcDeltaQ, 프레임에서 DeltaQUDc = DeltaQUAc·DeltaQVDc = DeltaQVAc(Y DC 오프셋은 0).', refs: [['5.4.8', SQ, 1944, 'equal_ac_dc_q'], ['5.18.6.1', QP, 4360, 'equal_ac_dc_q']] } },
          { id: 'base_y_dc_delta_q', name: 'base_y_dc_delta_q', where: '시퀀스 헤더', short: 'Y DC 시퀀스 오프셋 (UV DC·AC도 같은 꼴)', tags: ['qp'],
            syntax: { text: '`equal_ac_dc_q` = 0이면 f(5)로 읽고 바로 `y_dc_delta_q_enabled`. UV는 단색이 아닐 때 `base_uv_dc_delta_q`(DC는 같은 조건)·`base_uv_ac_delta_q`.', refs: [['5.4.8', SQ, 1931, 'base_y_dc_delta_q'], ['5.4.8', SQ, 1937, 'base_uv_dc_delta_q'], ['5.4.8', SQ, 1941, 'base_uv_ac_delta_q']] },
            semantics: { text: 'Y 평면 DC 계수의 양자화기 오프셋(UV DC·AC도 같은 꼴). DELTA_DCQUANT_MIN = DELTA_DCQUANT_MAX − 32 + 1 = 8 − 31 = −23.', refs: [['6.4.8', SQS, 11610, 'base_y_dc_delta_q'], ['3', SYM, 590, 'DELTA_DCQUANT_MAX'], ['3', SYM, 591, 'DELTA_DCQUANT_MIN']] },
            process: { text: 'BaseYDcDeltaQ = DELTA_DCQUANT_MIN + 값 → get_dc_quant( 0 )의 델타에 더해진다.', refs: [['5.4.8', SQ, 1932, 'BaseYDcDeltaQ'], ['7.14.2', DQF, 22966, 'BaseYDcDeltaQ']] } },
          { id: 'y_dc_delta_q_enabled', name: 'y_dc_delta_q_enabled', where: '시퀀스 헤더', short: '프레임 Y DC delta 있음 (UV도 같은 꼴)', tags: ['qp'],
            syntax: { text: 'Base 오프셋 바로 뒤에 읽는다. `uv_dc_delta_q_enabled`·`uv_ac_delta_q_enabled`도 같은 자리.', refs: [['5.4.8', SQ, 1933, 'y_dc_delta_q_enabled'], ['5.4.8', SQ, 1939, 'uv_dc_delta_q_enabled'], ['5.4.8', SQ, 1943, 'uv_ac_delta_q_enabled']] },
            semantics: { text: '프레임 헤더에 Y DC 계수의 양자화기 오프셋이 있음을 뜻한다.', refs: [['6.4.8', SQS, 11616, 'y_dc_delta_q_enabled'], ['6.4.8', SQS, 11620, 'uv_ac_delta_q_enabled']] },
            process: { text: '`quantization_params( )`의 `read_delta_q( )` 존재 조건(TIP 출력 프레임의 DC는 빼고).', refs: [['5.18.6.1', QP, 4342, 'y_dc_delta_q_enabled'], ['5.18.6.1', QP, 4357, 'uv_ac_delta_q_enabled']] } },
          { id: 'separate_uv_delta_q', name: 'separate_uv_delta_q', where: '시퀀스 헤더', short: 'U·V 따로 허용', tags: ['qp', 'qm'],
            syntax: { text: '단색이 아니면 읽는다.', refs: [['5.4.8', SQ, 1921, 'separate_uv_delta_q']] },
            semantics: { text: '1이면 U·V 평면이 서로 다른 delta 양자화기 값을 가질 수 있다.', refs: [['6.4.8', SQS, 11606, 'separate_uv_delta_q']] },
            process: { text: '`diff_uv_delta` 존재 조건이고, 0이면 `qm_v` = `qm_u`.', refs: [['5.18.6.1', QP, 4349, 'separate_uv_delta_q'], ['5.18.6.2', QM, 4403, 'separate_uv_delta_q']] } },
          { id: 'enable_ext_seg', name: 'enable_ext_seg', where: '시퀀스 헤더', short: '세그먼트 16개', tags: ['adj'],
            syntax: { text: '`sequence_segment_config( )`에서 읽는다. MaxSegments = 값 ? 16 : 8.', refs: [['5.4.4', SSC, 1694, 'enable_ext_seg'], ['5.4.4', SSC, 1695, 'MaxSegments']] },
            semantics: { text: '추가 세그먼트 id를 켠다. 0이면 8개.', refs: [['6.4.4', SSCS, 11433, 'enable_ext_seg']] },
            process: { text: '`seg_id_ext_flag` 존재 조건, 세그먼트마다 LosslessArray·SegQMLevel을 도는 범위.', refs: [['5.20.5.8', RSI, 7363, 'enable_ext_seg'], ['5.18.2', FH, 3841, 'MaxSegments']] } }
        ] },
        { title: 'Quantizer Matrix OBU', items: [
          { id: 'qm_bit_map', name: 'qm_bit_map', where: 'QM OBU', short: '실린 수준 비트맵', tags: ['qm'],
            syntax: { text: 'f(15). 0이면 모든 수준을 기본(QmDataPresent 0)으로, 아니면 켜진 수준마다 `qm_is_default_flag`.', refs: [['5.13', QMO, 2782, 'qm_bit_map'], ['5.13', QMO, 2785, 'qm_bit_map'], ['5.13', QMO, 2802, 'qm_is_default_flag']] },
            semantics: { text: '이 OBU에 실린 양자화 행렬 수준의 비트마스크. 프레임 사이에 여럿 오면 0은 첫 OBU에서만, 같은 수준은 한 번만.', refs: [['6.12', QMOS, 12521, 'qm_bit_map'], ['6.12', QMOS, 12525, 'level']] },
            process: { text: 'QmDataPresent·QmProtected·QmNumPlanes를 정한다.', refs: [['5.13', QMO, 2801, 'QmDataPresent']] } },
          { id: 'qm_is_default_flag', name: 'qm_is_default_flag', where: 'QM OBU', short: '그 수준은 기본 행렬', tags: ['qm'],
            syntax: { text: '`qm_bit_map`의 켜진 수준마다 읽는다. 0이면 t = 0..2 × 평면마다 `user_defined_qm( )`.', refs: [['5.13', QMO, 2802, 'qm_is_default_flag'], ['5.13', QMO, 2808, 'user_defined_qm']] },
            semantics: { text: '1이면 그 수준에 기본 행렬을 쓰고 QmDataPresent를 0으로, 0이면 사용자 정의 데이터가 있다. `qm_chroma_info_present_flag` = 0이면 크로마는 기본 행렬.', refs: [['6.12', QMOS, 12529, 'qm_is_default_flag'], ['6.12', QMOS, 12527, 'qm_chroma_info_present_flag']] },
            process: { text: 'QmDataPresent[ segLvl ]가 useUserQm의 조건.', refs: [['7.14.4', DQ, 23046, 'QmDataPresent']] } },
          { id: 'quant_delta', name: 'quant_delta', where: '`user_defined_qm( )`', short: '행렬 값 델타', tags: ['qm'],
            syntax: { text: '스캔 차례로 자리마다 읽는다(svlc()) — 8×8 대칭이면 대각 위쪽은 거울 값, 반복 모드면 읽지 않음. 32에서 시작.', refs: [['5.4.11', UQ, 2060, 'quant'], ['5.4.11', UQ, 2065, 'qm_8x8_is_symmetric'], ['5.4.11', UQ, 2071, 'quant_delta']] },
            semantics: { text: '행렬 값 사이의 조정량. −128..127. UserQm에 0이 써지면 안 된다.', refs: [['6.4.11', UQS, 11670, 'quant_delta'], ['6.4.11', UQS, 11672, 'quant_delta'], ['6.4.11', UQS, 11674, 'UserQm']] },
            process: { text: 'quant2 = ( quant + 값 ) & 255. 0이면 그 뒤 자리를 직전 quant로 채우고(coefRepeat), 아니면 quant = quant2.', refs: [['5.4.11', UQ, 2072, 'quant_delta'], ['5.4.11', UQ, 2074, 'coefRepeat']] } },
          { id: 'qm_8x8_is_symmetric', name: 'qm_8x8_is_symmetric', where: '`user_defined_qm( )`', short: '8×8 대칭 · 4×8 전치 · 평면 복사', tags: ['qm'],
            syntax: { text: 't = 0(8×8)에서 읽는다. t = 2(4×8)는 `qm_4x8_is_transpose_of_8x4`, 평면 > 0은 먼저 `qm_copy_from_previous_plane`.', refs: [['5.4.11', UQ, 2046, 'qm_8x8_is_symmetric'], ['5.4.11', UQ, 2048, 'qm_4x8_is_transpose_of_8x4'], ['5.4.11', UQ, 2034, 'qm_copy_from_previous_plane']] },
            semantics: { text: '8×8 행렬이 대칭이라 일부 값을 추론한다 / 4×8이 8×4의 전치 / 앞 평면에서 복사.', refs: [['6.4.11', UQS, 11666, 'qm_8x8_is_symmetric'], ['6.4.11', UQS, 11668, 'qm_4x8_is_transpose_of_8x4'], ['6.4.11', UQS, 11664, 'qm_copy_from_previous_plane']] },
            process: { text: '세 크기의 순서는 Fundamental_Tx_Size = { TX_8X8, TX_8X4, TX_4X8 }.', refs: [['5.4.11', UQ, 2087, 'Fundamental_Tx_Size']] } }
        ] },
        { title: '프레임 헤더', items: [
          { id: 'base_q_idx', name: 'base_q_idx', where: '프레임 헤더', short: '프레임 기준 qindex', tags: ['qp'],
            syntax: { text: '`quantization_params( )` 첫 요소 — BitDepth 8이면 f(8), 아니면 f(9).', refs: [['5.18.6.1', QP, 4335, 'BitDepth'], ['5.18.6.1', QP, 4336, 'base_q_idx']] },
            semantics: { text: '프레임의 기준 qindex. Y AC 계수에 쓰이고 다른 양자화기의 기준값이다. 잔차 계수는 평면(Y·UV)과 자리(DC·AC)에 따라 네 양자화 파라미터 중 하나로 조정된다.', refs: [['6.17.6.1', QPS, 13746, 'base_q_idx'], ['6.17.6.1', QPS, 13744, 'quantization parameters']] },
            process: { text: '타일 시작 CurrentQIndex, get_qindex의 기본값. 0이면 `delta_q_present`를 읽지 않는다.', refs: [['5.20.1', TG, 5632, 'base_q_idx'], ['7.14.2', DQF, 22960, 'base_q_idx'], ['5.18.7.8', DQP, 4759, 'base_q_idx']] } },
          { id: 'delta_q', name: 'delta_q', where: '프레임 헤더 `read_delta_q( )`', short: '프레임 DC·AC delta', tags: ['qp'],
            syntax: { text: '`delta_coded`가 1이면 su(7)로 읽고 아니면 0. DeltaQYDc·DeltaQUDc·DeltaQUAc·(`diff_uv_delta`면) DeltaQVDc·DeltaQVAc가 이것으로 정해진다.', refs: [['5.18.6.3', DQX, 4419, 'delta_coded'], ['5.18.6.3', DQX, 4421, 'delta_q'], ['5.18.6.1', QP, 4363, 'diff_uv_delta']] },
            semantics: { text: '어떤 양자화 파라미터의 `base_q_idx` 대비 오프셋. DeltaQYDc는 Y DC, DeltaQUDc·DeltaQUAc는 U DC·AC 양자화기(`base_q_idx` 대비).', refs: [['6.17.6.3', DQXS, 13796, 'delta_q'], ['6.17.6.1', QPS, 13748, 'DeltaQYDc']] },
            process: { text: 'get_dc_quant·get_ac_quant의 델타(시퀀스 Base*와 합).', refs: [['7.14.2', DQF, 22967, 'DeltaQUDc'], ['7.14.2', DQF, 22974, 'DeltaQVAc']] } },
          { id: 'diff_uv_delta', name: 'diff_uv_delta', where: '프레임 헤더', short: 'V delta 따로', tags: ['qp'],
            syntax: { text: '`separate_uv_delta_q`면 읽고 아니면 0.', refs: [['5.18.6.1', QP, 4350, 'diff_uv_delta'], ['5.18.6.1', QP, 4352, 'diff_uv_delta']] },
            semantics: { text: '1이면 U·V delta를 따로 부호화하고 0이면 같은 값을 쓴다.', refs: [['6.17.6.1', QPS, 13750, 'diff_uv_delta']] },
            process: { text: '0이면 DeltaQVDc = DeltaQUDc, DeltaQVAc = DeltaQUAc.', refs: [['5.18.6.1', QP, 4375, 'DeltaQVDc']] } },
          { id: 'segmentation_enabled', name: 'segmentation_enabled', where: '프레임 헤더', short: '세그먼트 쓰기', tags: ['adj'],
            syntax: { text: '`segmentation_params( )`에서 읽는다. 1이면 특징을 재사용하거나 `seg_info( MaxSegments )`로 읽는다.', refs: [['5.18.7.1', SP, 4435, 'segmentation_enabled'], ['5.18.7.1', SP, 4469, 'seg_info']] },
            semantics: { text: '1이면 이 프레임이 세그먼트 도구를 쓴다. 최대 16 세그먼트마다 양자화기·블록 skip·전역 움직임을 정할 수 있다.', refs: [['6.17.7.1', SPS_, 13818, 'segmentation_enabled'], ['6.17.7.1', SPS_, 13804, 'segments']] },
            process: { text: 'seg_feature_active의 첫 조건, `segment_id`를 읽을지.', refs: [['5.20.5.12', SFA, 7478, 'segmentation_enabled'], ['5.20.5.7', ISI, 7325, 'segmentation_enabled']] } },
          { id: 'feature_value', name: 'feature_value', where: '`seg_info( )`', short: '세그먼트 특징 값', tags: ['adj'],
            syntax: { text: '`feature_enabled`가 1이면 읽는다 — SEG_LVL_ALT_Q는 부호 있는 su(1 + 9), ±Segmentation_Feature_Max = ±MAXQ_BITS로 자른다.', refs: [['5.4.9', SI, 1957, 'feature_enabled'], ['5.4.9', SI, 1965, 'feature_value'], ['5.4.9', SI, 1966, 'Clip3'], ['5.18.7.1', SP, 4508, 'Segmentation_Feature_Bits']] },
            semantics: { text: '세그먼트 특징의 데이터. `feature_enabled` 0이면 그 특징은 쓰지 않고 값 0.', refs: [['6.4.9', SIS, 11626, 'feature_value'], ['6.4.9', SIS, 11624, 'feature_enabled']] },
            process: { text: 'FeatureData[ 세그먼트 ][ SEG_LVL_ALT_Q ] → get_qindex의 더하기.', refs: [['7.14.2', DQF, 22955, 'FeatureData']] } },
          { id: 'using_qmatrix', name: 'using_qmatrix', where: '프레임 헤더', short: '양자화 행렬 쓰기', tags: ['qm'],
            syntax: { text: '`setup_qm_params( )` 첫 요소. 1이면 세그먼트를 쓸 때 `pic_qm_num_minus_1`(f(2)), 그만큼 `qm_y`(f(4)), 크로마 `qm_uv_same_as_y` → `qm_u`·`qm_v`.', refs: [['5.18.6.2', QM, 4386, 'using_qmatrix'], ['5.18.6.2', QM, 4389, 'pic_qm_num_minus_1'], ['5.18.6.2', QM, 4395, 'qm_y'], ['5.18.6.2', QM, 4397, 'qm_uv_same_as_y']] },
            semantics: { text: '양자화 행렬로 양자화기를 계산함을 뜻한다. `qm_y`·`qm_u`·`qm_v`는 평면별로 쓸 행렬 수준.', refs: [['6.17.6.2', QMS, 13762, 'using_qmatrix'], ['6.17.6.2', QMS, 13766, 'qm_y'], ['6.17.6.2', QMS, 13764, 'pic_qm_num_minus_1']] },
            process: { text: '세그먼트마다 `qm_index`로 SegQMLevel을 고르고(무손실은 15), useQm의 첫 조건.', refs: [['5.18.2', FH, 3854, 'using_qmatrix'], ['7.14.4', DQ, 23045, 'using_qmatrix']] } },
          { id: 'qm_index', name: 'qm_index', where: '프레임 헤더', short: '세그먼트의 행렬 수준 고르기', tags: ['qm'],
            syntax: { text: '`using_qmatrix`이고 무손실이 아닌 세그먼트마다 CeilLog2( qmNum )비트로 읽는다.', refs: [['5.18.2', FH, 3862, 'qm_index']] },
            semantics: { text: '`qm_y`·`qm_u`·`qm_v` 배열의 몇째 항목이 그 세그먼트의 수준인지. ≤ `pic_qm_num_minus_1`.', refs: [['6.17.2', FHS, 13356, 'qm_index'], ['6.17.2', FHS, 13358, 'qm_index']] },
            process: { text: 'SegQMLevel[ 평면 ][ 세그먼트 ] — 8×8 이하 블록의 segLvl.', refs: [['5.18.2', FH, 3863, 'SegQMLevel'], ['7.14.4', DQ, 23043, 'SegQMLevel']] } },
          { id: 'delta_q_present', name: 'delta_q_present', where: '프레임 헤더', short: '블록 delta q 있음', tags: ['adj'],
            syntax: { text: '`base_q_idx` > 0이면 읽고, 1이면 `delta_q_res`(f(2))를 읽는다.', refs: [['5.18.7.8', DQP, 4760, 'delta_q_present'], ['5.18.7.8', DQP, 4763, 'delta_q_res']] },
            semantics: { text: '1이면 프레임에 양자화 인덱스 delta가 있다. `delta_q_res`는 복호된 delta에 거는 왼쪽 시프트. CodedLossless면 0이어야 한다.', refs: [['6.17.7.4', DQPS, 13870, 'delta_q_present'], ['6.17.7.4', DQPS, 13872, 'delta_q_res'], ['6.17.2', FHS, 13372, 'delta_q_present']] },
            process: { text: 'ReadDeltas의 초기값, get_qindex가 CurrentQIndex를 쓸지, LosslessArray 조건.', refs: [['5.20.2.1', DT, 5679, 'delta_q_present'], ['7.14.2', DQF, 22959, 'delta_q_present'], ['5.18.2', FH, 3843, 'delta_q_present']] } },
          { id: 'allow_tcq', name: 'allow_tcq', where: '프레임 헤더', short: '프레임 TCQ', tags: ['tcq'],
            syntax: { text: 'CodedLossless면 0, `choose_tcq_per_frame`이면 f(1), 아니면 `enable_tcq`.', refs: [['5.18.2', FH, 3870, 'allow_tcq'], ['5.18.2', FH, 3872, 'allow_tcq'], ['5.18.2', FH, 3874, 'allow_tcq']] },
            semantics: { text: '1이면 이 프레임에서 TCQ를 쓴다.', refs: [['6.17.2', FHS, 13360, 'allow_tcq']] },
            process: { text: 'useTcq와 7.14.4의 TCQ 시프트. 1이면 `allow_parity_hiding` = 0.', refs: [['5.20.7.27', CO, 9639, 'allow_tcq'], ['7.14.4', DQ, 23028, 'allow_tcq'], ['5.18.2', FH, 3876, 'allow_tcq']] } },
          { id: 'allow_parity_hiding', name: 'allow_parity_hiding', where: '프레임 헤더', short: '프레임 패리티 숨김', tags: ['ph'],
            syntax: { text: 'CodedLossless || !`enable_parity_hiding` || `allow_tcq`면 0, 아니면 f(1).', refs: [['5.18.2', FH, 3876, 'enable_parity_hiding'], ['5.18.2', FH, 3879, 'allow_parity_hiding']] },
            semantics: { text: '1이면 이 프레임이 일부 DC 계수의 패리티를 숨길 수 있다.', refs: [['6.17.2', FHS, 13381, 'allow_parity_hiding']] },
            process: { text: '`coeffs( )`의 parityHiding 첫 조건.', refs: [['5.20.7.27', CO, 9634, 'allow_parity_hiding']] } }
        ] },
        { title: '블록 · 계수', items: [
          { id: 'segment_id', name: 'segment_id', where: '블록', short: '블록의 세그먼트', tags: ['adj'],
            syntax: { text: '`segmentation_enabled`면 읽는다 — 왼쪽·위·왼쪽 위로 pred를 만들고 `neg_deinterleave( 값, pred, LastActiveSegId + 1 )`. `enable_ext_seg`면 `seg_id_ext_flag`로 8을 더한다. 무손실 세그먼트가 없고 skip이면 pred.', refs: [['5.20.5.8', RSI, 7361, 'segment_id'], ['5.20.5.8', RSI, 7368, 'segment_id'], ['5.20.5.8', RSI, 7372, 'neg_deinterleave']] },
            semantics: { text: '블록이 속한 세그먼트. 복원 값은 0..LastActiveSegId.', refs: [['6.19.5.8', RSIS, 14564, 'segment_id']] },
            process: { text: 'Lossless = LosslessArray[ 값 ], get_qindex·SegQMLevel의 첨자.', refs: [['5.20.5.7', ISI, 7330, 'LosslessArray'], ['7.14.2', DQF, 22966, 'segment_id']] } },
          { id: 'delta_q_abs', name: 'delta_q_abs', where: '블록 `read_delta_qindex( )`', short: '블록 delta q 크기', tags: ['adj'],
            syntax: { text: 'ReadDeltas이고 슈퍼블록 크기 skip 블록이 아니면 읽는다(S()). DELTA_Q_SMALL(7)이면 `delta_q_rem_bits`(L(3)) + 1, `delta_q_abs_bits`로 다시 만들고, 0이 아니면 `delta_q_sign_bit`.', refs: [['5.20.5.11', QD, 7452, 'ReadDeltas'], ['5.20.5.11', QD, 7453, 'delta_q_abs'], ['5.20.5.11', QD, 7458, 'delta_q_abs'], ['5.20.5.11', QD, 7462, 'delta_q_sign_bit']] },
            semantics: { text: '복호하는 delta 값의 절댓값. 7이면 `delta_q_rem_bits`·`delta_q_abs_bits`로 부호화하며, 의미 절은 그 절댓값을 ( 1 << `delta_q_rem_bits` ) + `delta_q_abs_bits` + 1 꼴이라고 적는다(구문 식은 + DELTA_Q_SMALL − 2). `delta_q_sign_bit` 1이면 음수.', refs: [['6.19.5.11', QDS, 14578, 'delta_q_abs'], ['6.19.5.11', QDS, 14583, 'delta_q_rem_bits'], ['6.19.5.11', QDS, 14586, 'delta_q_sign_bit']] },
            process: { text: 'CurrentQIndex = Clip3( 1, MaxQ, CurrentQIndex + ( reducedDeltaQIndex << `delta_q_res` ) ).', refs: [['5.20.5.11', QD, 7464, 'CurrentQIndex']] } },
          { id: 'coeff_base', name: 'coeff_base', where: '`coeffs( )`', short: '첫 고리 level — 상태·숨김의 재료', tags: ['tcq', 'ph'],
            syntax: { text: '첫 고리에서 c = eob − 1 → 0 차례로 읽고(처음 읽는 c = eob − 1 자리는 `coeff_base_eob`), 문턱을 넘으면 `coeff_br`을 더해 level을 만든다.', refs: [['5.20.7.27', CO, 9696, 'coeff_base'], ['5.20.7.27', CO, 9701, 'coeff_br']] },
            semantics: { text: '계수의 기본 레벨. `coeff_br`은 증분.', refs: [['6.19.7.23', COS, 15148, 'coeff_base']] },
            process: { text: 'TCQ면 Tcq_Next_State[ · ][ level & 1 ], parity hiding이면 c > 0에서 sumAbs1·numNz. CDF는 그 계수를 읽을 때의 ( tcqState >> 1 ) & 1로(숨김 c = 0 자리는 TileCoeffBasePhCdf) 고른다.', refs: [['5.20.7.27', CO, 9705, 'level'], ['5.20.7.27', CO, 9709, 'level'], ['8.3.2', CDF, 27625, 'isHidden']] } },
          { id: 'q_length_bit', name: 'q_length_bit', where: '`read_quant( )`', short: '큰 레벨 나머지', tags: ['tcq'],
            syntax: { text: 'quant ≥ maxLevel − allowTcq이면 Golomb 길이(`q_length_bit`·`golomb_length_bit`)와 `coeff_rem`을 읽는다.', refs: [['5.20.7.28', RQ, 9846, 'maxLevel'], ['5.20.7.28', RQ, 9853, 'q_length_bit'], ['5.20.7.28', RQ, 9870, 'coeff_rem']] },
            semantics: { text: '추가 비트 길이의 앞부분. `coeff_rem`은 추가 비트 값.', refs: [['6.19.7.24', 'Read quantized coefficient semantics', 15170, 'q_length_bit']] },
            process: { text: 'quant += x << ( allowTcq ? 1 : 0 ) — TCQ면 나머지를 두 배로.', refs: [['5.20.7.28', RQ, 9873, 'allowTcq']] } }
        ] },
        { title: '유도 변수', items: [
          { id: 'MaxQ', name: 'MaxQ', kind: 'var', where: '시퀀스 헤더', short: '최대 양자화 인덱스', tags: ['qp'],
            derive: { text: 'lookup_maxq( `bit_depth_idc` ): 0(10비트) → MAXQ_10_BITS = 303, 1(8비트) → MAXQ_8_BITS = 255.', refs: [['6.4.1', SEQ, 11255, 'MaxQ'], ['6.4.1', SEQ, 11267, 'MAXQ_10_BITS'], ['3', SYM, 704, 'MAXQ_10_BITS']] },
            semantics: { text: 'MAXQ_OFFSET(24)은 비트 깊이가 하나 늘 때 허용 양자화기가 느는 양. MAXQ_BITS = 255 + 4 × 24는 비트 깊이와 상관없는 최대.', refs: [['3', SYM, 706, 'MAXQ_OFFSET'], ['3', SYM, 705, 'MAXQ_BITS']] },
            process: { text: 'get_q·get_qindex·CurrentQIndex의 클리핑 상한.', refs: [['7.14.2', DQF, 22946, 'MaxQ'], ['5.20.5.11', QD, 7469, 'MaxQ']] } },
          { id: 'CurrentQIndex', name: 'CurrentQIndex', kind: 'var', where: '타일 · 블록', short: 'delta q가 쌓인 qindex', tags: ['adj'],
            derive: { text: '타일 시작(과 BRU 모드 블록)에서 `base_q_idx`, `read_delta_qindex( )`마다 델타 << `delta_q_res`를 더해 Clip3( 1, MaxQ, · ).', refs: [['5.20.1', TG, 5632, 'CurrentQIndex'], ['5.20.5.11', QD, 7464, 'CurrentQIndex']] },
            semantics: { text: 'ReadDeltas: 슈퍼블록의 첫 블록에서만 delta를 읽고, 슈퍼블록 전체가 skip이면 읽지 않는다.', refs: [['6.19.2.1', DTS, 14290, 'ReadDeltas']] },
            process: { text: 'get_qindex( 0, · )의 결과(세그먼트 특징이면 + FeatureData). 블록마다 LumaQIndex·ChromaQIndex로도 적어 둔다.', refs: [['7.14.2', DQF, 22959, 'CurrentQIndex'], ['5.20.4.1', 'Decode block syntax', 6584, 'CurrentQIndex']] } },
          { id: 'LosslessArray', name: 'LosslessArray', kind: 'var', where: '프레임 헤더', short: '세그먼트 무손실', tags: ['adj', 'scale'],
            derive: { text: 'get_qindex( 1, 세그먼트 ) = 0 && `delta_q_present` = 0 && DC·AC 델타 합 다섯이 모두 ≤ 0. 모두 1이면 CodedLossless.', refs: [['5.18.2', FH, 3843, 'LosslessArray'], ['5.18.2', FH, 3844, 'DeltaQYDc']] },
            semantics: { text: 'Lossless = 1인 블록은 프레임을 원본과 같게 복원하는 가역 변환으로 부호화된다.', refs: [['6.19.5.7', ISIS, 14560, 'Lossless']] },
            process: { text: '블록 Lossless, TCQ·parity hiding 끄기, SegQMLevel 15.', refs: [['5.20.5.7', ISI, 7330, 'Lossless'], ['5.20.7.27', CO, 9639, 'Lossless'], ['5.18.2', FH, 3856, 'SegQMLevel']] } },
          { id: 'dqDenom', name: 'dqDenom', kind: 'var', where: '7.14.4', short: '역양자화 나눗수', tags: ['scale', 'tcq'],
            derive: { text: '1 << shift, shift = ( pels > 256 ) + ( pels > 1024 ) (+ 1 TCQ).', refs: [['7.14.4', DQ, 23025, 'shift'], ['7.14.4', DQ, 23030, 'shift'], ['7.14.4', DQ, 23032, 'dqDenom']] },
            semantics: { text: '7.14.4가 유도하는 변수(dqDenom, shift, useQm, segLvl, useUserQm, useFsc) 가운데 하나.', refs: [['7.14.4', DQ, 23021, 'dqDenom']] },
            process: { text: 'dq2 = 부호 × ( dq / dqDenom ).', refs: [['7.14.4', DQ, 23081, 'dqDenom']] } },
          { id: 'tcqState', name: 'tcqState', kind: 'var', where: '`coeffs( )`', short: 'TCQ 상태 0..7', tags: ['tcq'],
            derive: { text: '고리마다 0에서 시작해 Tcq_Next_State[ tcqState ][ 패리티 ](8 × 2 표).', refs: [['5.20.7.27', CO, 9641, 'tcqState'], ['5.20.7.27', CO, 9719, 'tcqState'], ['5.20.7.27', CO, 9764, 'Tcq_Next_State'], ['5.20.7.27', CO, 9829, 'Tcq_Next_State']] },
            semantics: { text: '용어 정의: TCQ는 복호된 계수의 패리티에 따라 양자화 레벨을 조정한다.', refs: [['2', DEF, 485, 'parity']] },
            process: { text: 'q0 = ( tcqState >> 1 ) & 1로 Quant = quant × 2 − q0, CDF 선택의 ( tcqState >> 1 ) & 1.', refs: [['5.20.7.27', CO, 9763, 'q0'], ['8.3.2', CDF, 27631, 'tcqState']] } },
          { id: 'isHidden', name: 'isHidden', kind: 'var', where: '`coeffs( )`', short: '이 블록의 패리티 숨김', tags: ['ph'],
            derive: { text: 'parityHiding이면 c > 0의 0 아닌 level 개수 numNz ≥ PHTHRESH(4).', refs: [['5.20.7.27', CO, 9713, 'PHTHRESH'], ['3', SYM, 787, 'PHTHRESH']] },
            semantics: { text: 'PHTHRESH: 패리티를 숨길 수 있게 하는 0 아닌 계수 수.', refs: [['3', SYM, 787, 'PHTHRESH']] },
            process: { text: 'c = 0의 maxLevel = NUM_BASE_LEVELS + 1, quant = 2 × quant + sumAbs1, 부호 읽기 조건.', refs: [['5.20.7.27', CO, 9751, 'NUM_BASE_LEVELS'], ['5.20.7.27', CO, 9756, 'sumAbs1'], ['5.20.7.27', CO, 9724, 'isHidden']] } },
          { id: 'SegQMLevel', name: 'SegQMLevel', kind: 'var', where: '프레임 헤더', short: '세그먼트의 행렬 수준', tags: ['qm'],
            derive: { text: '무손실 세그먼트 15, 아니면 `qm_y`·`qm_u`·`qm_v`[ `qm_index` ].', refs: [['5.18.2', FH, 3856, 'SegQMLevel'], ['5.18.2', FH, 3863, 'SegQMLevel']] },
            semantics: { text: 'NUM_CUSTOM_QMS(15): 둘 수 있는 양자화 행렬의 최대 수 — 수준 15는 행렬 없음.', refs: [['3', SYM, 759, 'NUM_CUSTOM_QMS']] },
            process: { text: 'tw·th ≤ 8일 때의 segLvl(그 밖은 `qm_y[ 0 ]`류). useQm은 segLvl < 15.', refs: [['7.14.4', DQ, 23043, 'SegQMLevel'], ['7.14.4', DQ, 23045, 'NUM_CUSTOM_QMS']] } },
          { id: 'Dequant', name: 'Dequant', kind: 'var', where: '7.14.4', short: '역양자화된 계수', tags: ['scale'],
            derive: { text: 'Clip3( −2^( 7 + BitDepth ), 2^( 7 + BitDepth ) − 1, 부호 × ( Round2( ( |Quant| × q2 ) & 0xFFFFFF, 3 ) / dqDenom ) ).', refs: [['7.14.4', DQ, 23080, 'QUANT_TABLE_BITS'], ['7.14.4', DQ, 23082, 'Dequant']] },
            semantics: { text: '이 과정은 Quant 배열의 계수를 역양자화해 Dequant 배열에 둔다.', refs: [['7.14.4', DQ, 23015, 'Dequant']] },
            process: { text: 'SaveDequant에 저장 → `get_dequant( )`(CCTX면 섞음) → (`sec_tx_type` ≠ 0인 루마) IST → 1차 역변환.', refs: [['7.14.5', SDQ, 23100, 'Dequant'], ['7.14.6', GDQ, 23138, 'Dequant'], ['7.14.3', RC, 22998, 'Dequant']] } }
        ] }
      ]
    },

    vvcmap: {
      lead: '두 규격 조문을 행마다 맞대었습니다. "VVC 카드 →"는 VVC 역양자화 카드의 같은 툴 칸으로 갑니다. 대응이 없는 자리는 그렇게 적었습니다.',
      vvcHref: '../vvc/quant.html',
      rows: [
        { aspect: '양자화 파라미터의 표현', self: 'qindex 0..MaxQ — `base_q_idx`를 f(8)(8비트)·f(9)로 보내고 MaxQ는 8비트 255, 10비트 303. BitDepth는 8·10만 있다.', vvc: 'QpY −QpBdOffset..63, 스케일에 쓰는 Qp′ = QpY + QpBdOffset(0..63 + 6 × ( BitDepth − 8 )). BitDepth 8..16.', anchor: 't-qpy',
          refs: [['5.18.6.1', QP, 4335, 'BitDepth'], ['3', SYM, 704, 'MAXQ_10_BITS']], vvcRefs: [['8.7.1', V_QPD, 25735, 'QpBdOffset', 'vvc'], ['7.4.3.4', V_SPSS, 11286, 'QpBdOffset', 'vvc']] },
        { aspect: '인덱스와 스텝의 관계', self: '표 + 식: q < 25는 Ac_Qlookup 표, 그 위는 24마다 왼쪽 시프트 1 — 24 늘면 2배. 스텝 값 자체를 표가 준다(÷ 8은 식 안의 Round2( ·, 3 )).', vvc: '식: levelScale[ qP % 6 ] << ( qP / 6 ) — 6 늘면 2배. 6개 배율과 시프트가 bdShift와 함께 스텝을 만든다.', anchor: 't-levelscale',
          refs: [['7.14.2', DQF, 22924, 'Ac_Qlookup']], vvcRefs: [['8.7.3', V_SC, 25941, '1153', 'vvc']] },
        { aspect: '비트 깊이 처리', self: '스텝 표는 하나이고 10비트는 MaxQ만 48 크다. Dequant 클리핑이 ±2^( 7 + BitDepth ).', vvc: 'QpBdOffset으로 QP 범위를 아래로 넓히고, bdShift에 BitDepth가 들어간다. 계수 클리핑은 CoeffMin..CoeffMax(보통 ±2^15).', anchor: 't-bdshift',
          refs: [['3', SYM, 706, 'MAXQ_OFFSET'], ['7.14.4', DQ, 23082, 'BitDepth']], vvcRefs: [['8.7.3', V_SC, 25872, 'BitDepth', 'vvc'], ['7.4.12.11', V_RCS, 14947, 'CoeffMin', 'vvc']] },
        { aspect: '프레임·슬라이스 수준 신호', self: '프레임 헤더 `base_q_idx`(일부 프레임은 참조에서 물려받음).', vvc: 'SliceQpY = 26 + `pps_init_qp_minus26` + `ph_qp_delta` 또는 `sh_qp_delta`.', anchor: 't-sliceqp',
          refs: [['5.18.6.1', QP, 4336, 'base_q_idx'], ['5.18.2', FH, 3737, 'RefBaseQIdx']], vvcRefs: [['7.4.8', V_SHS, 13550, 'SliceQp', 'vvc']] },
        { aspect: '성분·DC/AC별 조정', self: '평면마다 DC·AC 델타를 더한다: 시퀀스 Base*(−23..8) + 프레임 DeltaQ*(su(7)). 매핑 표가 없고, Y DC를 따로 조정할 수 있다.', vvc: '크로마 QP는 ChromaQpTable 매핑(SPS 피벗) 뒤 PPS·SH·CU 오프셋. DC만 따로 정하는 QP는 없다(DC는 scaling list의 DC 값으로만).', anchor: 't-chromaqp',
          refs: [['7.14.2', DQF, 22966, 'BaseYDcDeltaQ'], ['5.4.8', SQ, 1932, 'DELTA_DCQUANT_MIN']], vvcRefs: [['8.7.1', V_QPD, 25749, 'ChromaQpTable', 'vvc'], ['8.7.1', V_QPD, 25757, 'pps_cb_qp_offset', 'vvc']] },
        { aspect: '블록 수준 조정', self: '슈퍼블록 첫 블록의 delta q를 CurrentQIndex에 계속 쌓는다(`delta_q_res` 시프트, 1..MaxQ로 자름). 이웃 예측 없음.', vvc: '양자화 그룹마다 왼쪽·위 QpY 평균(타일 CTB 행 첫 QG는 위 QpY, 이웃이 없거나 다른 CTB면 직전 QG의 QpY인 qPY_PREV)으로 예측한 뒤 `cu_qp_delta`를 더하고 −QpBdOffset..63으로 돌려 감는다. 델타는 QG마다 새로.', anchor: 't-cuqpdelta',
          refs: [['5.20.5.11', QD, 7464, 'CurrentQIndex']], vvcRefs: [['8.7.1', V_QPD, 25731, '1120', 'vvc'], ['8.7.1', V_QPD, 25735, 'CuQpDeltaVal', 'vvc'], ['7.3.11.4', V_CT, 7073, 'CuQpDeltaSubdiv', 'vvc']] },
        { aspect: '영역(세그먼트) 수준 조정', self: '세그먼트(8·16개)마다 SEG_LVL_ALT_Q를 qindex에 더한다. 세그먼트 지도는 블록마다 `segment_id`.', vvc: '대응 없음 — 8.7.1의 QP 유도에는 세그먼트 같은 입력이 없다. QP를 따로 정하는 단위는 슬라이스(`sh_qp_delta`·SH 크로마 오프셋)와 QG(`cu_qp_delta`·CU 크로마 오프셋)다.', anchor: 't-qg',
          refs: [['7.14.2', DQF, 22953, 'SEG_LVL_ALT_Q']], vvcRefs: [['7.3.11.4', V_CT, 7085, 'CuQgTopLeftX', 'vvc']] },
        { aspect: '스케일링 식', self: 'dq = Round2( ( |Quant| × q2 ) & 0xFFFFFF, 3 ), ÷ dqDenom(큰 블록 2·4, TCQ × 2), ±2^( 7 + BitDepth ) 자름. 직사각 보정은 역양자화에 없다(역변환의 2:1·8:1 보정, 역변환 카드).', vvc: 'd = Clip3( CoeffMin, CoeffMax, ( dz × m × levelScale[ rectNonTsFlag ][ · ] << ( qP / 6 ) + bdOffset ) >> bdShift ). 크기는 bdShift에, 홀수 log2 넓이의 직사각 보정은 levelScale[ 1 ] 행에.', anchor: 't-clip',
          refs: [['7.14.4', DQ, 23080, 'QUANT_TABLE_BITS'], ['7.14.4', DQ, 23025, 'shift']], vvcRefs: [['8.7.3', V_SC, 25870, 'rectNonTsFlag', 'vvc'], ['8.7.3', V_SC, 25955, 'dnc', 'vvc']] },
        { aspect: '상태 기반 양자화', self: 'TCQ — 8상태(Tcq_Next_State 8 × 2), 패리티로 전이, 상태 2·3·6·7이면 2 × quant − 1. 루마만, TX_CLASS_2D(get_tx_class 값 — IDTX 포함, 그림 설명 참고)·FSC 아님·무손실 아님. 프레임 `allow_tcq`. 7.14.4는 shift에 1을 더한다(dqDenom × 2).', vvc: '종속 양자화 — 4상태(QStateTransTable), 패리티로 전이, 상태 2·3이면 2 × AbsLevel − 1. 모든 성분, 변환 생략 아님. 슬라이스 `sh_dep_quant_used_flag`. 8.7.3은 ( qP + 1 )로 배율을 고르고 bdShift에 1을 더한다.', anchor: 't-dq',
          refs: [['5.20.7.27', CO, 9829, 'Tcq_Next_State'], ['5.20.7.27', CO, 9766, 'quant'], ['5.20.7.27', CO, 9639, 'useTcq']], vvcRefs: [['7.4.12.11', V_RCS, 14953, 'QStateTransTable', 'vvc'], ['7.3.11.11', V_RC, 9785, 'QState', 'vvc'], ['8.7.3', V_SC, 25937, '1152', 'vvc']] },
        { aspect: '숨김', self: 'parity hiding — 변환 블록에 하나, 스캔 c = 0 자리 레벨의 패리티(LSB)를 숨긴다. c > 0의 0 아닌 계수 ≥ 4개면, Min( level, 6 ) 패리티의 XOR로 정한다. 루마·IDTX 아님. TCQ와 함께 쓰지 않는다.', vvc: 'sign data hiding — 계수 서브블록(대개 4×4)마다, 첫 유효 계수의 부호를 숨긴다. 첫·마지막 유효 위치 거리 > 3이면, AbsLevel 합의 패리티로 정한다. 종속 양자화와 함께 쓰지 않는다.', anchor: 't-sdh',
          refs: [['5.20.7.27', CO, 9756, 'sumAbs1'], ['5.18.2', FH, 3876, 'allow_tcq']], vvcRefs: [['7.3.11.11', V_RC, 9730, 'signHiddenFlag', 'vvc'], ['7.3.11.11', V_RC, 9835, 'sumAbsLevel', 'vvc'], ['7.3.7', V_SH, 6139, 'sh_dep_quant_used_flag', 'vvc']] },
        { aspect: '양자화 행렬 — 신호와 기본값', self: '기본 행렬이 규격에 있다(15수준 × 루마·크로마 × 모든 크기, 첨부 표). 사용자 정의는 Quantizer Matrix OBU로 8×8·8×4·4×8만 보내고, 프레임은 수준 번호(`qm_y`·`qm_u`·`qm_v`, 세그먼트마다 고름)만 보낸다.', vvc: '기본 행렬이 평탄(16)뿐이다. 명시 행렬은 SCALING_APS의 `scaling_list_data( )`로 id 28개(2×2·4×4·8×8, 복사·예측·DC)를 보내고 PH가 APS id를 가리킨다.', anchor: 't-slcode',
          refs: [['9.4.1', 'General', 28549, 'levels'], ['5.13', QMO, 2782, 'qm_bit_map'], ['5.18.6.2', QM, 4395, 'qm_y']], vvcRefs: [['7.4.3.20', V_SLS, 12814, 'scalingMatrixPred', 'vvc'], ['8.7.3', V_SC, 25897, 'sh_explicit_scaling_list_used_flag', 'vvc'], ['7.4.3.6', V_APSS, 11947, 'SCALING_APS', 'vvc']] },
        { aspect: '양자화 행렬 — 크기와 적용 제외', self: '크기마다 표에 행렬이 따로 있다(64 변은 32로). 사용자 행렬은 8×8 이하 블록만, 4×4는 8×8을 솎는다. TxType ≥ IDTX(IDTX·V_*·H_*)와 수준 15(무손실)는 행렬 없음. m = 32가 평탄.', vvc: '2×2·4×4·8×8 행렬을 ( x << log2MatrixSize ) >> Log2( nTbW )로 늘리고 16 이상은 DC를 바꾼다. 변환 생략, LFNST(플래그), ACT 색공간(플래그), 명시 행렬을 안 쓰는 슬라이스는 m = 16(평탄).', anchor: 't-slflat',
          refs: [['7.14.4', DQ, 23045, 'IDTX'], ['7.14.4', DQ, 23066, 'qi']], vvcRefs: [['8.7.3', V_SC, 25913, 'ScalingMatrixRec', 'vvc'], ['8.7.3', V_SC, 25899, 'transform_skip_flag', 'vvc']] },
        { aspect: '무손실', self: '세그먼트 qindex 0 && delta q 없음 && DC·AC 델타 ≤ 0 → 무손실(스텝 64, 행렬·TCQ·parity hiding 끔, WHT·IDTX 경로).', vvc: '무손실 전용 갈래 없음 — 무손실을 가리키는 구문 요소·변수가 없다. 계산상으로는 변환 생략에서 qP = 4(`sps_min_qp_prime_ts` = 0)면 ls = 16 × 64 = 2^10, bdShift = 10이라 d = dz가 된다.', anchor: 't-tsmin',
          refs: [['5.18.2', FH, 3843, 'LosslessArray'], ['7.14.2', DQF, 22944, 'Ac_Qlookup']], vvcRefs: [['8.7.3', V_SC, 25877, 'QpPrimeTsMin', 'vvc'], ['8.7.3', V_SC, 25881, 'bdShift', 'vvc'], ['7.4.3.4', V_SPSS, 11573, 'QpPrimeTsMin', 'vvc']] },
        { aspect: '변환 생략 블록', self: 'IDTX(두 방향 항등)는 행렬·parity hiding이 꺼지지만, TCQ는 FSC가 아니면 걸린다(get_tx_class가 IDTX를 TX_CLASS_2D로 냄 — 상수 표 설명과 다름, 그림 설명 참고). 역양자화 식은 같다.', vvc: '`transform_skip_flag` 블록은 qP 하한 QpPrimeTsMin, rectNonTsFlag 0, bdShift 10, m = 16, 종속 양자화의 ( qP + 1 ) 없음. 계수 구문은 `residual_ts_coding( )`(상태·부호 숨김 없음)이고, `sh_ts_residual_coding_disabled_flag` = 1이면 `residual_coding( )` — 그 플래그는 종속 양자화·부호 숨김을 쓰지 않는 슬라이스에만 있다.', anchor: 't-tsmin',
          refs: [['5.20.7.27', CO, 9635, 'IDTX'], ['8.3.2', CDF, 27805, 'get_tx_class']], vvcRefs: [['8.7.3', V_SC, 25877, 'QpPrimeTsMin', 'vvc'], ['8.7.3', V_SC, 25939, 'transform_skip_flag', 'vvc']] }
      ]
    },

    quiz: [
      { q: 'qindex 49와 73의 qlookup 값은? 24 차이가 몇 배인가?',
        a: 'q ≥ 25라 qlookup( 49 ) = Ac_Qlookup[ ( 48 % 24 ) + 1 ] << ( 48 / 24 ) = Ac_Qlookup[ 1 ] << 2 = 40 × 4 = 160, qlookup( 73 ) = Ac_Qlookup[ 1 ] << 3 = 320. 두 배다.',
        refs: [['7.14.2', DQF, 22924, 'Ac_Qlookup'], ['7.14.2', DQF, 22932, 'Ac_Qlookup']] },
      { q: 'TCQ 블록의 둘째 고리에서 read_quant 결과가 처리 차례로 1, 1, 2면 Quant 세 값은?',
        a: '상태 0: q0 = 0 → 1 × 2 − 0 = 2, 다음 Tcq_Next_State[ 0 ][ 1 ] = 4. 상태 4: q0 = ( 4 >> 1 ) & 1 = 0 → 2, 다음 [ 4 ][ 1 ] = 2. 상태 2: q0 = 1 → 2 × 2 − 1 = 3, 다음 [ 2 ][ 0 ] = 1. 답은 2, 2, 3.',
        refs: [['5.20.7.27', CO, 9763, 'q0'], ['5.20.7.27', CO, 9766, 'quant'], ['5.20.7.27', CO, 9829, 'Tcq_Next_State']] },
      { q: '`allow_tcq` = 1인 프레임의 32×32 루마 DCT_DCT 블록(무손실·FSC 아님)에서 dqDenom은? 64×64면?',
        a: '32×32는 pels = 1024라 ( > 256 ) 1 + ( > 1024 ) 0 = 1, TCQ로 +1 → shift 2, dqDenom 4. 64×64는 pels = 4096이라 1 + 1 + 1 = 3, dqDenom 8.',
        refs: [['7.14.4', DQ, 23025, 'shift'], ['7.14.4', DQ, 23028, 'allow_tcq'], ['7.14.4', DQ, 23032, 'dqDenom']] },
      { q: 'parity hiding이 켜진 루마 블록에서 스캔 c > 0의 level이 3, 0, 1, 2, 0, 1, 7이면 isHidden과 sumAbs1은? c = 0 자리 read_quant 결과가 2면 그 자리 quant는?',
        a: '0 아닌 것이 3, 1, 2, 1, 7 다섯 개라 numNz = 5 ≥ PHTHRESH(4) → isHidden = 1. 패리티는 Min( level, 6 ) & 1이라 1, 0, 1, 0, 0, 1, 0(7은 6으로 잘려 0)이고 XOR은 1. quant = 2 × 2 + 1 = 5.',
        refs: [['5.20.7.27', CO, 9709, 'sumAbs1'], ['5.20.7.27', CO, 9713, 'PHTHRESH'], ['5.20.7.27', CO, 9756, 'sumAbs1']] },
      { q: '8×8을 넘는 변환 블록(예: 16×16)에서 쓰는 행렬 수준은 세그먼트의 SegQMLevel인가?',
        a: '아니다. tw 또는 th가 8보다 크면 segLvl = `qm_y[ 0 ]`(U는 `qm_u[ 0 ]`, V는 `qm_v[ 0 ]`)이고, 사용자 정의 행렬은 tw·th ≤ 8일 때만 쓰므로, 16×16에 행렬이 걸리면(useQm) 그 값은 늘 기본 표 Quantizer_Matrix에서 온다.',
        refs: [['7.14.4', DQ, 23034, 'tw'], ['7.14.4', DQ, 23036, 'qm_y'], ['7.14.4', DQ, 23046, 'useUserQm']] },
      { q: 'qindex 100인 블록의 DC 델타 합이 −120이면 DC 스텝은? Ac_Qlookup[ 0 ] 갈래를 타나?',
        a: 'Ac_Qlookup[ 0 ] 갈래는 qindex = 0이고 delta ≤ 0일 때만이라 타지 않는다. Clip3( 1, MaxQ, 100 − 120 ) = 1이므로 스텝은 qlookup( 1 ) = Ac_Qlookup[ 1 ] = 40이다.',
        refs: [['7.14.2', DQF, 22943, 'qindex'], ['7.14.2', DQF, 22946, 'MaxQ']] }
    ]
  };
})();
