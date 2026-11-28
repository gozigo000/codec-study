/* VVC 역변환 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름을 넣는다.
   툴 앵커(t-…)와 묶음 앵커(g-…), 그림 앵커(fig-…), 표 앵커(vt-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다. */
(function () {
  'use strict';
  var SPS = 'Sequence parameter set RBSP syntax', SPSS = 'Sequence parameter set RBSP semantics';
  var SPSR = 'Sequence parameter set range extension syntax', SPSRS = 'Sequence parameter set range extension semantics';
  var PH = 'Picture header structure syntax', PHS = 'Picture header structure semantics', SH = 'Slice header syntax', SHS = 'Slice header semantics';
  var CU = 'Coding unit syntax', CUS = 'Coding unit semantics', TT = 'Transform tree syntax', TTS = 'Transform tree semantics';
  var TU = 'Transform unit syntax', TUS = 'Transform unit semantics', RC = 'Residual coding syntax', RCS = 'Residual coding semantics';
  var IB = 'General decoding process for intra blocks', WA = 'Wide angle intra prediction mode mapping process';
  var ICU = 'General decoding process for coding units coded in intra prediction mode', XCU = 'General decoding process for coding units coded in inter prediction mode';
  var XRES = 'Decoding process for the residual signal of coding blocks coded in inter prediction mode';
  var ST = 'Scaling and transformation process', SC = 'Scaling process for transform coefficients', TG = 'General';
  var LF = 'Low frequency non-separable transformation process', LFM = 'Low frequency non-separable transformation matrix derivation process';
  var TP = 'Transformation process', TM = 'Transformation matrix derivation process';
  var ACTP = 'Residual modification process for blocks using colour space conversion', DS = 'Up-right diagonal scan order array initialization process';
  var DEF = 'Definitions', ABB = 'Abbreviations';

  window.CARD = {
    stage: 'transform',
    codecLabel: 'VVC',
    docLabel: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)',
    docOrg: 'JVET',
    docs: {
      ecm: { label: 'ECM', role: 'ECM 절', title: 'JVET-AP2025-v1 (Algorithm description of Enhanced Compression Model 20, 2026-06-19)', org: 'JVET' }
    },

    overview: {
      lead: '변환 단계는 역양자화가 넘겨준 계수 배열 d를 잔차 샘플로 되돌립니다. 역양자화(8.7.3) 자체와 계수 파싱은 이 카드 밖이고, 여기서는 변환 블록을 어떻게 나누고, 어떤 커널을 쓰며, 성분 사이·색공간을 어떻게 되돌리는지까지를 다룹니다. 아래 나무는 구문에서 변환 관련 요소가 읽히는 순서이고, 그 밑에 툴을 여섯 묶음으로 정리했습니다. 툴 칸마다 앵커(`#t-mts`처럼)가 있습니다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — coding_unit( )의 변환 부분, transform_tree( ), transform_unit( )',
        lead: '규격 구문에서 읽히는 순서 그대로입니다. `lfnst_idx`와 `mts_idx`는 `transform_tree( )`(곧 계수) 뒤에 읽혀서, 앞서 읽은 계수 위치가 이 두 요소의 존재 조건이 됩니다.',
        nodes: [
          { cond: '인트라 CU (앞부분)', what: '`intra_bdpcm_luma_flag`(1이면 변환 생략으로 추론) · `intra_mip_flag` · `intra_subpartitions_mode_flag`/`intra_subpartitions_split_flag`(ISP)', to: 't-isp', toLabel: 'ISP 분할 보기' },
          { cond: '`cu_coded_flag` = 1', what: '잔차가 있는 CU', kids: [
            { cond: '인터 · `sps_sbt_enabled_flag` · CIIP 아님 · 폭·높이 ≤ MaxTbSizeY', what: '`cu_sbt_flag` → `cu_sbt_quad_flag` · `cu_sbt_horizontal_flag` · `cu_sbt_pos_flag`', to: 't-sbt', toLabel: 'SBT 보기' },
            { cond: '`sps_act_enabled_flag` · 인트라 아님 · SINGLE_TREE', what: '`cu_act_enabled_flag` (인트라 CU는 앞부분에서 읽음)', to: 't-act', toLabel: 'ACT 보기' },
            { cond: '`transform_tree( )`', what: '변환 블록 배치', kids: [
              { cond: 'ISP 아님 · SBT 아님', what: '폭이나 높이가 MaxTbSizeY보다 크면 반으로 되풀이해 나눔(암묵 분할)', to: 't-tree', toLabel: '암묵 분할 보기' },
              { cond: '`cu_sbt_flag` = 1', what: 'TU 둘 — 하나만 잔차', to: 't-sbt', toLabel: 'SBT 보기' },
              { cond: 'ISP', what: 'TU NumIntraSubPartitions개', to: 't-isp', toLabel: 'ISP 보기' }
            ] },
            { cond: '`transform_unit( )`마다', what: '`tu_cb_coded_flag` · `tu_cr_coded_flag` · `tu_y_coded_flag`', kids: [
              { cond: '`sps_joint_cbcr_enabled_flag` · 크로마 계수 조건', what: '`tu_joint_cbcr_residual_flag`', to: 't-jccr', toLabel: 'JCCR 보기' },
              { cond: '성분마다 · 크기 ≤ MaxTsSize · BDPCM·ISP·SBT 아님', what: '`transform_skip_flag` → `residual_coding( )` 또는 `residual_ts_coding( )`', to: 't-ts', toLabel: 'transform skip 보기' }
            ] },
            { cond: '인트라 · LFNST 조건 · 계수 조건', what: '`lfnst_idx`', to: 't-lfnst', toLabel: 'LFNST 보기' },
            { cond: '`lfnst_idx` = 0 · 변환 생략 아님 · 폭·높이 ≤ 32 · ISP·SBT 아님 · 계수 조건 · 명시 MTS 켜짐', what: '`mts_idx`', to: 't-mts', toLabel: 'MTS 보기' }
          ] },
          { cond: '복호 (구문 없음)', what: '8.7.2 — 역양자화 결과 d → LFNST → 세로 1차 → 가로 1차 → bdShift → JCCR로 다른 크로마 유도 → (CU 전체에서) ACT', to: 't-order', toLabel: '처리 순서 보기' }
        ],
        refs: [['7.3.11.5', CU, 7512, 'intra_bdpcm_luma_flag'], ['7.3.11.5', CU, 8053, 'cu_sbt_flag'], ['7.3.11.5', CU, 8095, 'cu_act_enabled_flag'],
          ['7.3.11.5', CU, 8115, 'transform_tree'], ['7.3.11.5', CU, 8155, 'lfnst_idx'], ['7.3.11.5', CU, 8177, 'mts_idx'],
          ['7.3.11.9', TT, 8866, ''], ['7.3.11.10', TU, 9083, 'tu_joint_cbcr_residual_flag'], ['7.3.11.10', TU, 9097, 'transform_skip_flag']]
      },
      groups: [
        { id: 'g-tree', name: '변환 블록 구성', ko: 'transform tree · ISP · SBT', tools: [
          { id: 't-tree', name: '최대 변환 크기와 암묵 분할', ko: 'MaxTbSizeY',
            text: 'MaxTbSizeY는 `sps_max_luma_transform_size_64_flag`가 1이면 64, 0이면 32다(이 플래그는 CtbSizeY > 32일 때만 읽고, 없으면 0). ISP·SBT가 아닌 CU는 `transform_tree( )`에서 폭이나 높이가 MaxTbSizeY보다 크면 verSplitFirst = ( 폭 > MaxTbSizeY && 폭 > 높이 )로 세로 또는 가로로 반을 나누기를 되풀이한다. 따로 읽는 구문은 없다.',
            links: [{ href: '#fig-tree', label: '탐색기 →' }, { href: '#vt-tree', label: '표 →' }],
            refs: [['7.4.3.4', SPSS, 11402, 'MaxTbLog2SizeY'], ['7.3.2.4', SPS, 3214, 'CtbSizeY'], ['7.3.11.9', TT, 8874, 'verSplitFirst'], ['7.3.11.9', TT, 8876, 'trafoHeight']] },
          { id: 't-isp', name: 'ISP 변환 분할', ko: 'intra subpartitions',
            text: 'ISP 인트라 CU는 루마를 가로(ISP_HOR_SPLIT) 또는 세로(ISP_VER_SPLIT)로 NumIntraSubPartitions개(4×8·8×4면 2, 그 밖 4)의 TU로 나눈다. 크로마는 마지막 TU에서 CU 전체 크기로 한 번 읽는다. ISP는 폭·높이 ≤ MaxTbSizeY이고 폭 × 높이 > MinTbSizeY × MinTbSizeY(= 16)일 때만 쓸 수 있다.',
            links: [{ href: 'intra.html#t-intra_subpartitions_mode_flag', label: '인트라 카드의 ISP →' }],
            refs: [['7.3.11.9', TT, 8895, 'ISP_HOR_SPLIT'], ['7.3.11.9', TT, 8899, 'ISP_VER_SPLIT'], ['7.4.12.5', CUS, 14232, 'NumIntraSubPartitions'], ['7.3.11.5', CU, 7562, 'MinTbSizeY'], ['7.3.11.10', TU, 8920, 'subTuIndex']] },
          { id: 't-sbt', name: 'SBT', ko: 'subblock transform',
            text: '인터 CU를 TU 둘로 나눠 하나에만 잔차를 둔다(규격 NOTE). `cu_sbt_quad_flag`가 1이면 잔차 TU가 CU의 1/4, 0이면 1/2이고, `cu_sbt_horizontal_flag`로 가로·세로 분할, `cu_sbt_pos_flag`로 잔차가 첫째(0)·둘째(1) TU 중 어디인지를 정한다. 세로 분할(가로 반)은 폭 ≥ 8, 1/4 세로 분할은 폭 ≥ 16일 때만 된다(가로 분할은 높이로 같은 조건). 잔차 TU의 커널은 위치로 정한다(Table 40).',
            links: [{ href: '#fig-tree', label: '탐색기 →' }],
            refs: [['7.3.11.5', CU, 8033, 'allowSbtVerH'], ['7.4.12.5', CUS, 14483, 'subblock'], ['7.4.12.5', CUS, 14503, 'SbtNumFourthsTb0'], ['7.3.11.9', TT, 8887, 'SbtNumFourthsTb0'], ['8.7.4.1', TG, 26137, 'Table 40']] },
          { id: 't-chroma', name: '크로마 변환 블록', ko: '4:2:0이면 루마의 1/2',
            text: '`transform_unit( )`은 크로마 크기를 wC = tbWidth / SubWidthC, hC = tbHeight / SubHeightC로 잡는다. ISP면 크로마는 마지막 TU에서 CU 크기로 한 번이다. 크로마 1차 변환은 늘 trType 0이다(cIdx > 0).',
            refs: [['7.3.11.10', TU, 8952, 'wC'], ['7.3.11.10', TU, 8932, 'CbWidth'], ['8.7.4.1', TG, 26131, 'cIdx']] }
        ] },
        { id: 'g-primary', name: '1차 변환 종류 결정', ko: 'trType 0 · 1 · 2 · MTS', tools: [
          { id: 't-kernels', name: '커널 세 가지', ko: 'trType 0 · 1 · 2',
            text: '1차 변환 커널은 trType 0·1·2 세 가지이고, 규격서는 이름 없이 번호와 정수 행렬로만 정의한다(흔히 DCT-2·DST-7·DCT-8이라 부르는 꼴). trType 0은 64×64 행렬 하나에서 열을 2^( 6 − Log2( nTbS ) ) 간격으로 뽑아 모든 크기에 쓰고, trType 1·2는 nTbS = 4·8·16·32 행렬이 따로 있다(32는 앞 16개 기저만). 가로 trTypeHor와 세로 trTypeVer를 따로 정한다.',
            links: [{ href: '#fig-basis', label: '기저 보기 →' }, { href: '#vt-size', label: '표 →' }],
            refs: [['8.7.4.4', TP, 27560, 'trType'], ['8.7.4.5', TM, 27582, 'transMatrixCol0to15'], ['8.7.4.5', TM, 27940, 'nTbS'], ['8.7.4.5', TM, 27942, 'transMatrixCol0to15']] },
          { id: 't-implicit', name: '암묵 MTS', ko: 'implicitMtsEnabled',
            text: '`sps_mts_enabled_flag`가 1이고 ISP이거나, SBT이면서 TU의 긴 변 ≤ 32이거나, `sps_explicit_mts_intra_enabled_flag` = 0인 인트라 CU에서 `lfnst_idx` = 0이고 MIP가 아니면 implicitMtsEnabled = 1이다. 그러면 SBT는 Table 40, 그 밖은 변의 길이가 4..16이면 trType 1, 아니면 0을 가로·세로 따로 쓴다.',
            links: [{ href: '#fig-judge', label: '판정기 →' }],
            refs: [['8.7.4.1', TG, 26115, 'implicitMtsEnabled'], ['8.7.4.1', TG, 26121, 'cu_sbt_flag'], ['8.7.4.1', TG, 26123, 'lfnst_idx'], ['8.7.4.1', TG, 26141, 'trTypeHor']] },
          { id: 't-mts', name: '명시 MTS', ko: '`mts_idx`',
            text: '`mts_idx`(0..4)를 Table 39로 ( trTypeHor, trTypeVer )에 옮긴다: 0 → (0, 0), 1 → (1, 1), 2 → (2, 1), 3 → (1, 2), 4 → (2, 2). 인트라는 `sps_explicit_mts_intra_enabled_flag`, 인터는 `sps_explicit_mts_inter_enabled_flag`가 켜져야 하고, 루마 CU가 32×32 이하이며 LFNST·변환 생략·ISP·SBT가 아니고, 계수가 DC만이 아니면서 16×16 밖 서브블록에 없어야 읽힌다. 없으면 0.',
            links: [{ href: '#vt-mts', label: '표 →' }],
            refs: [['7.3.11.5', CU, 8164, 'cbWidth'], ['7.3.11.5', CU, 8166, 'MtsZeroOutSigCoeffFlag'], ['7.3.11.5', CU, 8177, 'mts_idx'], ['8.7.4.1', TG, 26184, 'mts_idx'], ['7.4.12.5', CUS, 14521, 'mts_idx']] },
          { id: 't-zeroout', name: '고주파 영점화', ko: 'nonZeroW · nonZeroH',
            text: '1차 역변환은 계수 영역의 왼쪽 위 nonZeroW × nonZeroH만 입력으로 쓴다. LFNST가 아니면 nonZeroW = Min( nTbW, trTypeHor > 0 ? 16 : 32 )(높이도 같은 꼴) — 64점 trType 0은 앞 32개, trType 1·2는 앞 16개 계수만 쓴다. 계수 부호화도 Log2ZoTbWidth = Min( log2TbWidth, 5 )로 32까지만 읽고, MTS가 켜진 SBT 루마의 32 변은 16(Log2ZoTbWidth = 4)까지만 읽는다.',
            links: [{ href: '#fig-judge', label: '판정기 →' }],
            refs: [['8.7.4.1', TG, 26157, 'nonZeroW'], ['8.7.4.1', TG, 26159, 'nonZeroH'], ['7.3.11.11', RC, 9213, 'Log2ZoTbWidth'], ['7.3.11.11', RC, 9221, 'Log2ZoTbWidth']] }
        ] },
        { id: 'g-lfnst', name: '2차 변환', ko: 'LFNST', tools: [
          { id: 't-lfnst', name: 'LFNST 적용 조건', ko: '`lfnst_idx`',
            text: '`lfnst_idx`(0..2)는 고른 세트 안의 두 커널 중 무엇을 쓰는지(0은 안 씀)다. 인트라 CU이고 `sps_lfnst_enabled_flag`, lfnst 폭·높이 ≥ 4, CU 긴 변 ≤ MaxTbSizeY, 변환 생략이 아니고, MIP면 짧은 변 ≥ 16일 때 후보가 되며, 다시 ISP이거나 DC 밖에 계수가 있고(LfnstDcOnly = 0) 첫 4×4 서브블록 밖(4×4·8×8은 스캔 위치 8 이상)에 계수가 없을 때만 읽는다. 루마는 SINGLE_TREE·DUAL_TREE_LUMA에서, 크로마는 DUAL_TREE_CHROMA에서만 적용한다.',
            links: [{ href: '#fig-lfnst', label: '영역 보기 →' }],
            refs: [['7.3.11.5', CU, 8142, 'lfnstWidth'], ['7.3.11.5', CU, 8151, 'LfnstZeroOutSigCoeffFlag'], ['7.3.11.11', RC, 9400, 'LfnstDcOnly'], ['7.3.11.11', RC, 9405, 'lastScanPos'], ['7.4.12.5', CUS, 14505, 'lfnst_idx'], ['7.4.12.5', CUS, 14517, 'ApplyLfnstFlag']] },
          { id: 't-lfnstset', name: '세트 선택과 전치', ko: 'lfnstTrSetIdx',
            text: '광각 사상(8.4.5.2.7)을 거친 인트라 모드 predModeIntra로 Table 41의 세트(0..3)를 고른다: 음수 1, 0·1 → 0, 2..12 → 1, 13..23 → 2, 24..44 → 3, 45..55 → 2, 56..80 → 1. MIP 루마는 INTRA_PLANAR로, CCLM 크로마는 대응 루마의 모드(MIP면 PLANAR, IBC·팔레트면 DC)로 바꿔 본다. predModeIntra > 34면 출력을 전치해 놓는다.',
            links: [{ href: '#vt-lfnst', label: '표 →' }],
            refs: [['8.7.4.3', LFM, 26232, 'Table 41'], ['8.7.4.1', TG, 26081, 'INTRA_PLANAR'], ['8.7.4.1', TG, 26087, 'MODE_IBC'], ['8.7.4.1', TG, 26091, '8.4.5.2.7'], ['8.7.4.1', TG, 26112, 'd[ x ][ y ]']] },
          { id: 't-lfnstk', name: '커널 크기와 적용 영역', ko: '16 · 48',
            text: '입력은 4×4 대각 스캔 앞 nonZeroSize개(4×4·8×8 TU는 8, 그 밖 16), 출력은 nLfnstOutSize개(폭·높이 둘 다 ≥ 8이면 48, 아니면 16)다. 48개는 8×8 영역에서 오른쪽 아래 4×4를 뺀 자리, 16개는 4×4 자리에 놓인다. 행렬은 세트 4개 × `lfnst_idx` 2개마다 nTrS = 16용 16×16과 nTrS = 48용 48×16(출력 번호 m을 16개씩 Col0to15·Col16to31·Col32to47 세 덩어리로 적음)이다. 곱하는 입력은 앞 nonZeroSize개다. 곱한 뒤 ( · + 64 ) >> 7로 줄이고 CoeffMin..CoeffMax로 자른다.',
            links: [{ href: '#fig-lfnst', label: '영역 보기 →' }],
            refs: [['8.7.4.1', TG, 26073, 'nLfnstOutSize'], ['8.7.4.1', TG, 26079, 'nonZeroSize'], ['8.7.4.1', TG, 26107, 'd[ x ][ y ]'], ['8.7.4.2', LF, 26217, 'Clip3'], ['8.7.4.3', LFM, 26566, 'nTrS'], ['8.7.4.3', LFM, 26650, 'lowFreqTransMatrixCol32to47']] }
        ] },
        { id: 'g-cc', name: '성분 간 · 색 변환', ko: 'JCCR · ACT', tools: [
          { id: 't-jccr', name: '크로마 잔차 결합 부호화', ko: '`tu_joint_cbcr_residual_flag`',
            text: '1이면 Cb·Cr 잔차를 변환 블록 하나에서 함께 얻는다. TuCResMode는 Cb만 계수 있음 1, 둘 다 2, Cr만 3이고, 계수를 실은 성분(codedCIdx — 1·2는 Cb, 3은 Cr)만 역변환한 뒤 다른 성분을 cSign = 1 − 2 × `ph_joint_cbcr_sign_flag`로 만든다: 모드 2는 cSign × res, 모드 1·3은 ( cSign × res ) >> 1. 인트라 CU는 Cb·Cr 중 하나, 그 밖 CU는 둘 다 계수가 있어야 플래그를 읽는다.',
            links: [{ href: '#fig-cc', label: '계산기 →' }],
            refs: [['7.3.11.10', TU, 9075, 'sps_joint_cbcr_enabled_flag'], ['7.4.12.10', TUS, 14883, 'TuCResMode'], ['8.7.2', ST, 25786, 'codedCIdx'], ['8.7.2', ST, 25794, 'cSign'], ['8.7.2', ST, 25820, 'cSign']] },
          { id: 't-act', name: '적응 색 변환', ko: 'ACT · `cu_act_enabled_flag`',
            text: '1이면 CU의 Y·Cb·Cr 잔차를 다 만든 뒤 8.7.4.6으로 색공간을 되돌린다: 각 성분을 −2^( BitDepth + 1 )..2^( BitDepth + 1 ) − 1로 자른 뒤 tmp = rY − ( rCb >> 1 ), rY = tmp + rCb, rCb = tmp − ( rCr >> 1 ), rCr += rCb. `sps_act_enabled_flag`는 4:4:4이고 `sps_max_luma_transform_size_64_flag` = 0일 때만 읽는다. 규격 정의: 4:4:4 CU의 복호 잔차에 복원 전 거는 성분 간 변환.',
            links: [{ href: '#fig-cc', label: '계산기 →' }],
            refs: [['3', DEF, 689, 'adaptive colour transform'], ['7.3.2.4', SPS, 3567, 'sps_chroma_format_idc'], ['8.7.4.6', ACTP, 28208, 'BitDepth'], ['8.7.4.6', ACTP, 28214, 'tmp'], ['8.5.1', XCU, 18861, 'cu_act_enabled_flag']] }
        ] },
        { id: 'g-skip', name: '변환 생략', ko: 'transform skip · BDPCM', tools: [
          { id: 't-ts', name: 'transform skip', ko: '`transform_skip_flag`',
            text: '1이면 그 변환 블록에 변환을 걸지 않고 res = d로 둔다(8.7.2). 성분마다 읽고, `sps_transform_skip_enabled_flag`, 폭·높이 ≤ MaxTsSize(= 1 << ( `sps_log2_transform_skip_max_size_minus2` + 2 ), 4..32), BDPCM 아님, SBT 아님(루마는 ISP도 아님)일 때 나온다. 계수는 `sh_ts_residual_coding_disabled_flag`가 0이면 `residual_ts_coding( )`, 1이면 `residual_coding( )`으로 읽는다.',
            links: [{ href: '#vt-skip', label: '표 →' }],
            refs: [['7.3.11.10', TU, 9091, 'sps_transform_skip_enabled_flag'], ['7.4.3.4', SPSS, 11412, 'MaxTsSize'], ['7.4.12.10', TUS, 14933, 'transform_skip_flag'], ['8.7.2', ST, 25804, 'res'], ['7.4.8', SHS, 13612, 'sh_ts_residual_coding_disabled_flag']] },
          { id: 't-bdpcm', name: 'BDPCM 잔차 누적', ko: 'BdpcmFlag · BdpcmDir',
            text: 'BDPCM 블록은 `transform_skip_flag`를 1로 추론한다. 스케일링 과정(8.7.3)에서 계수 레벨 dz를 BdpcmDir 0(가로)이면 왼쪽에서, 1(세로)이면 위에서 누적해 더하고(dz[ x ][ y ] = Clip3( CoeffMin, CoeffMax, dz[ x − 1 ][ y ] + dz[ x ][ y ] ) 꼴) 그다음 스케일한다. 이 누적은 역양자화 절 안에 있다.',
            links: [{ href: 'intra.html#vi-bdpcm', label: '인트라 카드의 BDPCM →' }],
            refs: [['7.4.12.10', TUS, 14937, 'BdpcmFlag'], ['8.7.3', SC, 25943, 'BdpcmFlag'], ['8.7.3', SC, 25947, 'dz'], ['7.4.12.5', CUS, 14187, 'BdpcmDir']] }
        ] },
        { id: 'g-ops', name: '역변환 연산', ko: '행렬 곱 · 클리핑 · bdShift', tools: [
          { id: 't-matmul', name: '1D 변환 = 행렬 곱', ko: '8.7.4.4',
            text: '1D 변환은 y[ i ] = Σ transMatrix[ i ][ j × 2^( 6 − Log2( nTbS ) ) ] × x[ j ](trType 0) 또는 Σ transMatrix[ i ][ j ] × x[ j ](trType 1·2)로, 0이 아닐 수 있는 j < nonZeroS 만큼만 더하는 행렬 곱으로 정의된다. 빠른 알고리즘(butterfly)은 규격에 없다.',
            links: [{ href: '#fig-basis', label: '기저 보기 →' }],
            refs: [['8.7.4.4', TP, 27560, 'trType'], ['8.7.4.4', TP, 27564, 'trType']] },
          { id: 't-clip', name: '중간 클리핑과 bdShift', ko: 'CoeffMin · CoeffMax',
            text: '세로 1D 결과 e를 g = Clip3( CoeffMin, CoeffMax, ( e + 64 ) >> 7 )로 줄여 자르고 가로 1D를 건 뒤, res = ( r + ( 1 << ( bdShift − 1 ) ) ) >> bdShift로 내린다. bdShift는 2D면 5 + Log2TransformRange − BitDepth, 한쪽 변이 1이면 6 + Log2TransformRange − BitDepth. Log2TransformRange는 `sps_extended_precision_flag`가 0이면 15, 1이면 Max( 15, Min( 20, BitDepth + 6 ) )이고 CoeffMin·CoeffMax = −2^Log2TransformRange·2^Log2TransformRange − 1이다.',
            links: [{ href: '#fig-inv', label: '계산기 →' }, { href: '#vt-ops', label: '표 →' }],
            refs: [['8.7.4.1', TG, 26167, 'Clip3'], ['8.7.4.1', TG, 26177, 'bdShift'], ['8.7.4.1', TG, 26180, 'res'], ['7.4.3.22', SPSRS, 12857, 'Log2TransformRange'], ['7.4.12.11', RCS, 14947, 'CoeffMin']] },
          { id: 't-order', name: '처리 순서', ko: '8.7.2 → 8.7.4.1',
            text: '변환 블록마다 8.7.2가 스케일링(8.7.3, 이 카드 밖) → transform skip이면 그대로, 아니면 8.7.4.1(LFNST → 세로 1D → 클리핑 → 가로 1D → bdShift) → JCCR로 다른 크로마 유도 순으로 잔차를 만든다. 인터 CU는 8.5.8이 MaxTbSizeY 분할과 SBT 자리를 맞추고, ACT CU는 CU의 세 성분 잔차가 다 나온 뒤 8.7.4.6을 건다.',
            links: [{ href: '#vt-ops', label: '표 →' }],
            refs: [['8.7.2', ST, 25766, ''], ['8.7.4.1', TG, 26101, '8.7.4.2'], ['8.7.4.1', TG, 26163, 'column'], ['8.5.8', XRES, 25209, 'cu_sbt_flag'], ['8.4.1', ICU, 15686, '8.7.4.6']] }
        ] }
      ],
      after: 'VVC 규격서에는 무손실 전용 변환 경로가 없고("lossless"는 서론 문장에만 나온다), 변환 생략 블록의 잔차 회전 같은 과정도 없습니다. 이 둘은 이 카드에서 다루지 않습니다.'
    },

    figure: {
      lead: '계산을 규격과 대조할 수 있는 것만 값을 바꿔 보는 그림으로 만들었습니다. 행렬 값은 규격 8.7.4.5의 표를 그대로 옮겼고, 판정은 근거 칩의 조건을 그대로 따릅니다. 흐름(transform skip·BDPCM·처리 순서)은 아래 표에 정리했습니다.',
      notes: [
        { text: '규격서는 1차 변환 커널을 trType 0·1·2와 정수 행렬로만 정의하고 이름을 붙이지 않습니다. 이 카드의 DCT-2·DST-7·DCT-8은 흔히 쓰는 이름입니다.', refs: [['8.7.4.5', TM, 27568, '']] },
        { text: '그림의 판정기는 루마 변환 블록 하나에만 계수가 있다고 보고 계수 조건(LfnstDcOnly·LfnstZeroOutSigCoeffFlag·MtsDcOnly·MtsZeroOutSigCoeffFlag)을 정합니다. 이 넷은 CU의 모든 변환 블록에서 하나라도 조건을 깨면 바뀌는 CU 단위 변수입니다.', refs: [['7.3.11.5', CU, 8099, 'LfnstDcOnly'], ['7.3.11.11', RC, 9418, 'MtsDcOnly']] }
      ],
      tables: [
        { id: 'vt-tree', title: '변환 블록 구성 — 갈래별 배치',
          columns: ['갈래', '배치', '조건'],
          rows: [
            { cells: ['암묵 분할', '폭이나 높이 > MaxTbSizeY면 verSplitFirst = ( 폭 > MaxTbSizeY && 폭 > 높이 ) ? 세로로 반 : 가로로 반, 되풀이. 128×128(MaxTbSizeY 64)은 128×64 둘 → 각각 64×64 둘.', 'ISP·SBT가 아닌 CU. 인터 복호(8.5.8)도 같은 꼴로 나눈다.'], refs: [['7.3.11.9', TT, 8874, 'verSplitFirst'], ['8.5.8', XRES, 25194, 'verSplitFirst'], ['8.4.5.1', IB, 16133, 'nTbW']] },
            { cells: ['SBT', '잔차 TU 크기: 1/2(`cu_sbt_quad_flag` 0) 또는 1/4(1). 첫째 TU 폭(세로 분할) = tbWidth × SbtNumFourthsTb0 / 4, SbtNumFourthsTb0 = `cu_sbt_pos_flag` ? 4 − sbtMinNumFourths : sbtMinNumFourths. 잔차가 없는 TU의 계수 플래그는 읽지 않고 0이다.', '인터, `sps_sbt_enabled_flag`, CIIP 아님, 폭·높이 ≤ MaxTbSizeY, `cu_coded_flag` = 1, 폭 ≥ 8 또는 높이 ≥ 8.'], refs: [['7.4.12.5', CUS, 14501, 'sbtMinNumFourths'], ['7.3.11.9', TT, 8887, 'SbtNumFourthsTb0'], ['7.3.11.5', CU, 8029, 'MaxTbSizeY'], ['7.4.12.10', TUS, 14871, 'cu_sbt_pos_flag']] },
            { cells: ['SBT 플래그 추론', '`cu_sbt_quad_flag`는 (반 분할 가능) && (1/4 분할 가능)일 때만 읽고, `cu_sbt_horizontal_flag`는 고른 크기에서 두 방향이 다 될 때만 읽는다. 없으면 quad면 allowSbtHorQ, 아니면 allowSbtHorH로 정한다.', '—'], refs: [['7.3.11.5', CU, 8061, 'allowSbtVerQ'], ['7.4.12.5', CUS, 14493, 'allowSbtHorQ']] },
            { cells: ['ISP', '가로 분할: 높이 / NumIntraSubPartitions씩, 세로 분할: 폭 / NumIntraSubPartitions씩. NumIntraSubPartitions는 4×8·8×4면 2, 그 밖 4 — 4×16 세로 분할은 1×16 넷이 된다.', '인트라, `sps_isp_enabled_flag`, `intra_luma_ref_idx` = 0, 폭·높이 ≤ MaxTbSizeY, 넓이 > 16, ACT 아님, MIP·BDPCM 아님.'], refs: [['7.3.11.9', TT, 8896, 'NumIntraSubPartitions'], ['7.3.11.5', CU, 7562, 'MinTbSizeY'], ['7.4.12.5', CUS, 14234, 'cbWidth']] },
            { cells: ['크로마', '각 TU에서 wC × hC = tbWidth / SubWidthC × tbHeight / SubHeightC. ISP는 마지막 TU에서 CU 전체 크기로 한 번.', 'SBT에서 잔차가 없는 TU는 크로마 계수 플래그도 읽지 않는다.'], refs: [['7.3.11.10', TU, 8952, 'wC'], ['7.3.11.10', TU, 8932, 'CbWidth']] }
          ] },
        { id: 'vt-mts', title: '1차 커널 표 — Table 39 · Table 40',
          lead: 'Table 39는 `mts_idx`(명시 MTS, 암묵 MTS가 아닐 때), Table 40은 SBT 잔차 TU(암묵 MTS일 때)입니다. 값 0·1·2는 trType입니다.',
          columns: ['입력', 'trTypeHor', 'trTypeVer'],
          rows: [
            { cells: ['`mts_idx` 0', '0', '0'], refs: [['8.7.4.1', TG, 26184, 'mts_idx']] },
            { cells: ['`mts_idx` 1', '1', '1'] },
            { cells: ['`mts_idx` 2', '2', '1'] },
            { cells: ['`mts_idx` 3', '1', '2'] },
            { cells: ['`mts_idx` 4', '2', '2'] },
            { cells: ['SBT 세로 분할, 잔차 왼쪽 (horizontal 0, pos 0)', '2', '1'], refs: [['8.7.4.1', TG, 26192, 'cu_sbt_pos_flag']] },
            { cells: ['SBT 세로 분할, 잔차 오른쪽 (horizontal 0, pos 1)', '1', '1'] },
            { cells: ['SBT 가로 분할, 잔차 위 (horizontal 1, pos 0)', '1', '2'] },
            { cells: ['SBT 가로 분할, 잔차 아래 (horizontal 1, pos 1)', '1', '1'] },
            { cells: ['암묵 MTS (SBT 아님)', 'nTbW가 4..16이면 1, 아니면 0', 'nTbH가 4..16이면 1, 아니면 0'], refs: [['8.7.4.1', TG, 26141, 'trTypeHor']] },
            { cells: ['크로마 · ISP에서 `lfnst_idx` ≠ 0', '0', '0'], refs: [['8.7.4.1', TG, 26133, 'lfnst_idx']] }
          ] },
        { id: 'vt-size', title: '크기별 커널과 0이 아닐 수 있는 계수',
          columns: ['커널', '행렬이 있는 크기', '1차 역변환이 쓰는 계수(LFNST 아님)', '정의'],
          rows: [
            { cells: ['trType 0 (DCT-2)', '64×64 한 행렬 — nTbS점 변환은 열 j × 2^( 6 − Log2( nTbS ) )를 쓴다(2·4·8·16·32·64).', 'Min( nTbS, 32 ) — 64점은 앞 32개', '열 0..15·16..31을 적고, 32..63은 ( n & 1 ? −1 : 1 ) 부호를 붙인 대칭으로 만든다(식 1184·1185).'], refs: [['8.7.4.5', TM, 27854, 'transMatrixCol16to31'], ['8.7.4.5', TM, 27857, 'transMatrixCol0to15'], ['8.7.4.1', TG, 26157, 'nonZeroW']] },
            { cells: ['trType 1 (DST-7)', '4·8·16·32', 'Min( nTbS, 16 )', '크기마다 따로 적은 행렬. 32점은 n = 0..15만 있다.'], refs: [['8.7.4.5', TM, 27860, 'trType'], ['8.7.4.5', TM, 27942, 'n = 0..15']] },
            { cells: ['trType 2 (DCT-8)', '4·8·16·32', 'Min( nTbS, 16 )', 'trType 1과 같은 꼴(32점은 n = 0..15만).'], refs: [['8.7.4.5', TM, 28022, 'trType'], ['8.7.4.5', TM, 28102, 'trType']] },
            { cells: ['LFNST 뒤', '—', '4×N·N×4: 4×4, 그 밖 8×8 (nonZeroW = nonZeroH)', 'ApplyLfnstFlag = 1이면 식 1170·1171.'], refs: [['8.7.4.1', TG, 26151, 'nonZeroW']] }
          ] },
        { id: 'vt-lfnst', title: 'LFNST 세트 — Table 41과 배치',
          columns: ['predModeIntra (광각 사상 뒤)', 'lfnstTrSetIdx', '출력 배치'],
          rows: [
            { cells: ['< 0', '1', '전치 (x와 y를 바꿔 놓음)'], refs: [['8.7.4.3', LFM, 26236, 'predModeIntra']] },
            { cells: ['0 ..1', '0', '그대로'] },
            { cells: ['2 ..12', '1', '그대로'] },
            { cells: ['13 ..23', '2', '그대로'] },
            { cells: ['24 ..44', '3', '34 이하 그대로, 35 이상 전치'], refs: [['8.7.4.1', TG, 26105, 'predModeIntra']] },
            { cells: ['45 ..55', '2', '전치'] },
            { cells: ['56 ..80', '1', '전치'] }
          ] },
        { id: 'vt-skip', title: '변환 생략과 BDPCM — 흐름',
          columns: ['자리', '규칙'],
          rows: [
            { cells: ['존재 조건', '성분마다 `sps_transform_skip_enabled_flag` && !BdpcmFlag && 폭·높이 ≤ MaxTsSize && !`cu_sbt_flag`(루마는 ISP_NO_SPLIT도). MaxTsSize = 1 << ( `sps_log2_transform_skip_max_size_minus2` + 2 ).'], refs: [['7.3.11.10', TU, 9091, 'sps_transform_skip_enabled_flag'], ['7.4.3.4', SPSS, 11412, 'MaxTsSize']] },
            { cells: ['추론', '없으면 BdpcmFlag가 1이면 1, 아니면 0. BDPCM은 루마 `intra_bdpcm_luma_flag`, 크로마 `intra_bdpcm_chroma_flag`로 켜며 CU가 MaxTsSize 이하일 때 읽는다.'], refs: [['7.4.12.10', TUS, 14937, 'transform_skip_flag'], ['7.3.11.5', CU, 7508, 'MaxTsSize']] },
            { cells: ['계수 읽기', '`residual_ts_coding( )` — `sh_ts_residual_coding_disabled_flag`가 1이면 `residual_coding( )`. (파싱은 이 카드 밖)'], refs: [['7.3.11.10', TU, 9113, 'residual_ts_coding']] },
            { cells: ['BDPCM 누적', '8.7.3에서 dz를 BdpcmDir 방향으로 누적(Clip3( CoeffMin, CoeffMax, · ))한 뒤 스케일한다. 가로(0)는 x > 0에서 dz[ x − 1 ][ y ]를, 세로(1)는 y > 0에서 dz[ x ][ y − 1 ]을 더한다.'], refs: [['8.7.3', SC, 25947, 'dz'], ['8.7.3', SC, 25951, 'dz']] },
            { cells: ['스케일링', '변환 생략은 rectNonTsFlag = 0, bdShift = 10을 쓴다(역양자화 카드 몫).'], refs: [['8.7.3', SC, 25881, 'bdShift']] },
            { cells: ['변환', 'res[ x ][ y ] = d[ x ][ y ] — 1차·2차 변환을 모두 건너뛴다. LFNST는 변환 생략 성분이 있으면 읽지 않는다(lfnstNotTsFlag).'], refs: [['8.7.2', ST, 25804, 'res'], ['7.3.11.5', CU, 8131, 'lfnstNotTsFlag']] }
          ] },
        { id: 'vt-ops', title: '역변환 연산 — 단계와 정밀도',
          lead: 'BitDepth 10, `sps_extended_precision_flag` 0이면 Log2TransformRange = 15, CoeffMin..CoeffMax = −32768..32767, 2D bdShift = 10입니다.',
          columns: ['단계', '식', '근거'],
          rows: [
            { cells: ['입력', 'd[ x ][ y ] — 8.7.3이 Clip3( CoeffMin, CoeffMax, · )로 자른 스케일된 계수', '역양자화 카드 몫'], refs: [['8.7.3', SC, 25959, 'd[ x ][ y ]']] },
            { cells: ['LFNST', 'y[ i ] = Clip3( CoeffMin, CoeffMax, ( Σ lowFreqTransMatrix[ i ][ j ] × x[ j ] + 64 ) >> 7 )', 'ApplyLfnstFlag && 변환 생략 아님'], refs: [['8.7.4.2', LF, 26217, 'Clip3']] },
            { cells: ['세로 1D', 'e[ x ][ y ] = Σ_{j < nonZeroH} transMatrix · d[ x ][ j ] (x < nonZeroW)', 'nTbH > 1'], refs: [['8.7.4.1', TG, 26163, 'column']] },
            { cells: ['중간', 'g[ x ][ y ] = Clip3( CoeffMin, CoeffMax, ( e[ x ][ y ] + 64 ) >> 7 ) — nTbH = 1이면 g = d', 'nTbW > 1 && nTbH > 1'], refs: [['8.7.4.1', TG, 26167, 'Clip3'], ['8.7.4.1', TG, 26169, 'nTbH']] },
            { cells: ['가로 1D', 'r[ x ][ y ] = Σ_{j < nonZeroW} transMatrix · g[ j ][ y ] — nTbW = 1이면 r = e', 'nTbW > 1'], refs: [['8.7.4.1', TG, 26171, 'row'], ['8.7.4.1', TG, 26173, 'nTbW']] },
            { cells: ['출력', 'res = ( r + ( 1 << ( bdShift − 1 ) ) ) >> bdShift, bdShift = 5(2D) 또는 6(1D) + Log2TransformRange − BitDepth', '—'], refs: [['8.7.4.1', TG, 26177, 'bdShift']] },
            { cells: ['JCCR', '다른 크로마 = cSign × res(모드 2) 또는 ( cSign × res ) >> 1(모드 1·3)', 'TuCResMode > 0'], refs: [['8.7.2', ST, 25816, 'cSign']] },
            { cells: ['ACT', '세 성분 Clip3( −2^( BitDepth + 1 ), 2^( BitDepth + 1 ) − 1, · ) 뒤 리프팅 4식', '`cu_act_enabled_flag` (CU 단위)'], refs: [['8.7.4.6', ACTP, 28208, 'BitDepth'], ['8.6.1', 'General decoding process for coding units coded in IBC prediction mode', 25367, 'cu_act_enabled_flag']] }
          ] }
      ]
    },

    trace: {
      lead: '변환 단계의 구문 요소와 유도 변수입니다. 위 단추로 툴 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건, ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-mts_idx`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'tree', label: '블록 구성' }, { id: 'primary', label: '1차 변환' }, { id: 'lfnst', label: '2차 변환' },
        { id: 'cc', label: '성분 간·색' }, { id: 'skip', label: '변환 생략' }, { id: 'ops', label: '연산' }
      ],
      groups: [
        { title: 'SPS · PH · SH — 켜고 끄는 요소', items: [
          { id: 'sps_max_luma_transform_size_64_flag', name: 'sps_max_luma_transform_size_64_flag', where: 'SPS', short: '최대 변환 64(1) · 32(0)', tags: ['tree'],
            syntax: { text: 'CtbSizeY > 32일 때만 읽는다(u(1)).', refs: [['7.3.2.4', SPS, 3214, 'CtbSizeY'], ['7.3.2.4', SPS, 3218, 'sps_max_luma_transform_size_64_flag']] },
            semantics: { text: '1이면 루마 최대 변환 크기가 64, 0이면 32. 없으면 0.', refs: [['7.4.3.4', SPSS, 11396, 'sps_max_luma_transform_size_64_flag']] },
            process: { text: 'MaxTbLog2SizeY = 플래그 ? 6 : 5. 1이면 `sps_act_enabled_flag`를 읽지 않는다.', refs: [['7.4.3.4', SPSS, 11402, 'MaxTbLog2SizeY'], ['7.3.2.4', SPS, 3567, 'sps_max_luma_transform_size_64_flag']] } },
          { id: 'sps_mts_enabled_flag', name: 'sps_mts_enabled_flag', where: 'SPS', short: 'MTS 켜기', tags: ['primary'],
            syntax: { text: '늘 읽고, 1이면 뒤에 명시 MTS 플래그 둘을 읽는다.', refs: [['7.3.2.4', SPS, 3242, 'sps_mts_enabled_flag'], ['7.3.2.4', SPS, 3246, 'sps_mts_enabled_flag']] },
            semantics: { text: '1이면 `sps_explicit_mts_intra_enabled_flag`·`sps_explicit_mts_inter_enabled_flag`가 SPS에 있다. 0이면 없다.', refs: [['7.4.3.4', SPSS, 11416, 'sps_mts_enabled_flag']] },
            process: { text: '암묵 MTS(implicitMtsEnabled)의 전제이고, SBT 루마의 32 변 계수 범위를 16으로 줄이는 조건이다.', refs: [['8.7.4.1', TG, 26115, 'implicitMtsEnabled'], ['8.7.4.1', TG, 26117, 'sps_mts_enabled_flag'], ['7.3.11.11', RC, 9208, 'sps_mts_enabled_flag']] } },
          { id: 'sps_explicit_mts_intra_enabled_flag', name: 'sps_explicit_mts_intra_enabled_flag', where: 'SPS', short: '인트라 `mts_idx` 허용', tags: ['primary'],
            syntax: { text: '`sps_mts_enabled_flag`가 1일 때 읽는다. 인터용 `sps_explicit_mts_inter_enabled_flag`가 바로 뒤에 온다.', refs: [['7.3.2.4', SPS, 3250, 'sps_explicit_mts_intra_enabled_flag'], ['7.3.2.4', SPS, 3254, 'sps_explicit_mts_inter_enabled_flag']] },
            semantics: { text: '1이면 인트라 CU 구문에 `mts_idx`가 있을 수 있다. 없으면 0. 인터용도 같은 꼴.', refs: [['7.4.3.4', SPSS, 11418, 'sps_explicit_mts_intra_enabled_flag'], ['7.4.3.4', SPSS, 11420, 'sps_explicit_mts_inter_enabled_flag']] },
            process: { text: '`mts_idx` 존재 조건이고, 인트라 플래그가 0이면 인트라 CU가 암묵 MTS를 쓸 수 있다.', refs: [['7.3.11.5', CU, 8171, 'sps_explicit_mts_inter_enabled_flag'], ['8.7.4.1', TG, 26123, 'sps_explicit_mts_intra_enabled_flag']] } },
          { id: 'sps_lfnst_enabled_flag', name: 'sps_lfnst_enabled_flag', where: 'SPS', short: 'LFNST 켜기', tags: ['lfnst'],
            syntax: { text: '늘 읽는다.', refs: [['7.3.2.4', SPS, 3262, 'sps_lfnst_enabled_flag']] },
            semantics: { text: '1이면 인트라 CU 구문에 `lfnst_idx`가 있을 수 있다.', refs: [['7.4.3.4', SPSS, 11422, 'sps_lfnst_enabled_flag']] },
            process: { text: '`lfnst_idx` 존재 조건.', refs: [['7.3.11.5', CU, 8142, 'sps_lfnst_enabled_flag']] } },
          { id: 'sps_sbt_enabled_flag', name: 'sps_sbt_enabled_flag', where: 'SPS', short: 'SBT 켜기', tags: ['tree'],
            syntax: { text: '늘 읽는다.', refs: [['7.3.2.4', SPS, 3451, 'sps_sbt_enabled_flag']] },
            semantics: { text: '1이면 인터 CU의 subblock transform을 쓸 수 있다.', refs: [['7.4.3.4', SPSS, 11519, 'sps_sbt_enabled_flag']] },
            process: { text: '`cu_sbt_flag` 존재 조건.', refs: [['7.3.11.5', CU, 8028, 'sps_sbt_enabled_flag']] } },
          { id: 'sps_transform_skip_enabled_flag', name: 'sps_transform_skip_enabled_flag', where: 'SPS', short: '변환 생략 켜기', tags: ['skip'],
            syntax: { text: '늘 읽고, 1이면 `sps_log2_transform_skip_max_size_minus2`와 `sps_bdpcm_enabled_flag`를 읽는다.', refs: [['7.3.2.4', SPS, 3222, 'sps_transform_skip_enabled_flag'], ['7.3.2.4', SPS, 3234, 'sps_bdpcm_enabled_flag']] },
            semantics: { text: '1이면 TU 구문에 `transform_skip_flag`가 있을 수 있다.', refs: [['7.4.3.4', SPSS, 11408, 'sps_transform_skip_enabled_flag']] },
            process: { text: '`transform_skip_flag` 존재 조건.', refs: [['7.3.11.10', TU, 9091, 'sps_transform_skip_enabled_flag']] } },
          { id: 'sps_log2_transform_skip_max_size_minus2', name: 'sps_log2_transform_skip_max_size_minus2', where: 'SPS', short: '변환 생략 최대 크기', tags: ['skip'],
            syntax: { text: '`sps_transform_skip_enabled_flag`가 1일 때 읽는다(ue(v)).', refs: [['7.3.2.4', SPS, 3230, 'sps_log2_transform_skip_max_size_minus2']] },
            semantics: { text: '변환 생략에 쓰는 최대 블록 크기. 0..3.', refs: [['7.4.3.4', SPSS, 11410, 'sps_log2_transform_skip_max_size_minus2']] },
            process: { text: 'MaxTsSize = 1 << ( 값 + 2 ) — 4·8·16·32. `transform_skip_flag`와 BDPCM 플래그의 크기 조건.', refs: [['7.4.3.4', SPSS, 11412, 'MaxTsSize'], ['7.3.11.10', TU, 9092, 'MaxTsSize']] } },
          { id: 'sps_joint_cbcr_enabled_flag', name: 'sps_joint_cbcr_enabled_flag', where: 'SPS', short: 'JCCR 켜기', tags: ['cc'],
            syntax: { text: '`sps_chroma_format_idc` ≠ 0일 때 읽는다.', refs: [['7.3.2.4', SPS, 3270, 'sps_joint_cbcr_enabled_flag']] },
            semantics: { text: '1이면 크로마 잔차의 결합 부호화를 쓸 수 있다. 없으면 0.', refs: [['7.4.3.4', SPSS, 11424, 'sps_joint_cbcr_enabled_flag']] },
            process: { text: '`tu_joint_cbcr_residual_flag` 존재 조건이고, 1이면 PH가 `ph_joint_cbcr_sign_flag`를 읽는다.', refs: [['7.3.11.10', TU, 9075, 'sps_joint_cbcr_enabled_flag'], ['7.3.2.8', PH, 4968, 'ph_joint_cbcr_sign_flag']] } },
          { id: 'sps_act_enabled_flag', name: 'sps_act_enabled_flag', where: 'SPS', short: 'ACT 켜기', tags: ['cc'],
            syntax: { text: '`sps_chroma_format_idc` = 3이고 `sps_max_luma_transform_size_64_flag` = 0일 때 읽는다.', refs: [['7.3.2.4', SPS, 3567, 'sps_chroma_format_idc'], ['7.3.2.4', SPS, 3571, 'sps_act_enabled_flag']] },
            semantics: { text: '1이면 적응 색 변환을 쓰고 CU 구문에 `cu_act_enabled_flag`가 있을 수 있다. 없으면 0.', refs: [['7.4.3.4', SPSS, 11569, 'sps_act_enabled_flag']] },
            process: { text: '`cu_act_enabled_flag` 존재 조건(인트라·그 밖 두 자리).', refs: [['7.3.11.5', CU, 7477, 'sps_act_enabled_flag'], ['7.3.11.5', CU, 8090, 'sps_act_enabled_flag']] } },
          { id: 'sps_extended_precision_flag', name: 'sps_extended_precision_flag', where: 'SPS range extension', short: '계수 동적 범위 확장', tags: ['ops'],
            syntax: { text: 'SPS range extension에서 읽는다.', refs: [['7.3.2.22', SPSR, 5432, 'sps_extended_precision_flag']] },
            semantics: { text: '1이면 스케일링·변환 과정의 변환 계수와 일부 이진화에 확장된 동적 범위를 쓴다. 없으면 0.', refs: [['7.4.3.22', SPSRS, 12853, 'sps_extended_precision_flag']] },
            process: { text: 'Log2TransformRange·CoeffMin·CoeffMax를 정한다.', refs: [['7.4.3.22', SPSRS, 12857, 'Log2TransformRange'], ['7.4.12.11', RCS, 14947, 'sps_extended_precision_flag']] } },
          { id: 'ph_joint_cbcr_sign_flag', name: 'ph_joint_cbcr_sign_flag', where: 'PH', short: 'JCCR 부호 반전', tags: ['cc'],
            syntax: { text: '`sps_joint_cbcr_enabled_flag`일 때 PH에서 읽는다.', refs: [['7.3.2.8', PH, 4968, 'ph_joint_cbcr_sign_flag']] },
            semantics: { text: '`tu_joint_cbcr_residual_flag` = 1인 TU에서 0이면 다른 크로마 잔차의 부호가 같고, 1이면 반대다.', refs: [['7.4.3.8', PHS, 12263, 'ph_joint_cbcr_sign_flag']] },
            process: { text: 'cSign = 1 − 2 × `ph_joint_cbcr_sign_flag`.', refs: [['8.7.2', ST, 25794, 'ph_joint_cbcr_sign_flag']] } },
          { id: 'sh_ts_residual_coding_disabled_flag', name: 'sh_ts_residual_coding_disabled_flag', where: 'SH', short: '변환 생략 블록도 일반 잔차 구문', tags: ['skip'],
            syntax: { text: '`sps_transform_skip_enabled_flag`이고 이 슬라이스가 종속 양자화(`sh_dep_quant_used_flag`)와 부호 숨김(`sh_sign_data_hiding_used_flag`)을 쓰지 않을 때 읽는다.', refs: [['7.3.7', SH, 6152, 'sh_ts_residual_coding_disabled_flag']] },
            semantics: { text: '1이면 이 슬라이스의 변환 생략 블록 잔차를 `residual_coding( )`으로, 0이면 `residual_ts_coding( )`으로 읽는다. 없으면 0.', refs: [['7.4.8', SHS, 13612, 'sh_ts_residual_coding_disabled_flag']] },
            process: { text: 'TU 구문에서 어느 잔차 구문을 부를지 가른다.', refs: [['7.3.11.10', TU, 9101, 'sh_ts_residual_coding_disabled_flag']] } }
        ] },
        { title: 'CU · TU — 블록 수준 요소', items: [
          { id: 'cu_sbt_flag', name: 'cu_sbt_flag', where: '`coding_unit( )`', short: 'SBT를 쓰는가', tags: ['tree'],
            syntax: { text: '인터 CU, `sps_sbt_enabled_flag`, CIIP 아님, 폭·높이 ≤ MaxTbSizeY이고 allowSbtVerH || allowSbtHorH(폭 또는 높이 ≥ 8)일 때 읽는다.', refs: [['7.3.11.5', CU, 8028, 'sps_sbt_enabled_flag'], ['7.3.11.5', CU, 8053, 'cu_sbt_flag']] },
            semantics: { text: '1이면 이 CU에 subblock transform을 쓴다. 없으면 0. CU가 TU 둘로 나뉘고 하나만 잔차가 있다(NOTE).', refs: [['7.4.12.5', CUS, 14479, 'cu_sbt_flag'], ['7.4.12.5', CUS, 14483, 'subblock']] },
            process: { text: '`transform_tree( )`의 SBT 갈래, 암묵 MTS 조건(Table 40), 변환 생략·`mts_idx` 배제.', refs: [['7.3.11.9', TT, 8885, 'cu_sbt_flag'], ['8.7.4.1', TG, 26121, 'cu_sbt_flag']] } },
          { id: 'cu_sbt_quad_flag', name: 'cu_sbt_quad_flag', where: '`coding_unit( )`', short: '1/4(1) · 1/2(0)', tags: ['tree'],
            syntax: { text: '`cu_sbt_flag` = 1이고 반 분할·1/4 분할이 다 가능할 때 읽는다.', refs: [['7.3.11.5', CU, 8061, 'allowSbtVerQ'], ['7.3.11.5', CU, 8065, 'cu_sbt_quad_flag']] },
            semantics: { text: '1이면 잔차 TU가 CU의 1/4, 0이면 1/2. 없으면 0.', refs: [['7.4.12.5', CUS, 14485, 'cu_sbt_quad_flag']] },
            process: { text: 'sbtMinNumFourths = 플래그 ? 1 : 2.', refs: [['7.4.12.5', CUS, 14501, 'sbtMinNumFourths']] } },
          { id: 'cu_sbt_horizontal_flag', name: 'cu_sbt_horizontal_flag', where: '`coding_unit( )`', short: '가로 분할(1) · 세로 분할(0)', tags: ['tree'],
            syntax: { text: '고른 크기(quad 여부)에서 두 방향이 다 가능할 때만 읽는다.', refs: [['7.3.11.5', CU, 8074, 'cu_sbt_horizontal_flag']] },
            semantics: { text: '1이면 CU를 가로로(위·아래) TU 둘로, 0이면 세로로(왼쪽·오른쪽) 나눈다. 없으면 quad면 allowSbtHorQ, 아니면 allowSbtHorH.', refs: [['7.4.12.5', CUS, 14489, 'cu_sbt_horizontal_flag'], ['7.4.12.5', CUS, 14493, 'allowSbtHorQ']] },
            process: { text: 'TU 배치와 Table 40의 행.', refs: [['7.3.11.9', TT, 8886, 'cu_sbt_horizontal_flag'], ['8.7.4.1', TG, 26192, 'cu_sbt_horizontal_flag']] } },
          { id: 'cu_sbt_pos_flag', name: 'cu_sbt_pos_flag', where: '`coding_unit( )`', short: '잔차 TU 자리', tags: ['tree'],
            syntax: { text: '`cu_sbt_flag` = 1이면 늘 읽는다.', refs: [['7.3.11.5', CU, 8078, 'cu_sbt_pos_flag']] },
            semantics: { text: '1이면 첫째 TU의, 0이면 둘째 TU의 `tu_y_coded_flag`·`tu_cb_coded_flag`·`tu_cr_coded_flag`가 없다(곧 잔차는 다른 쪽).', refs: [['7.4.12.5', CUS, 14497, 'cu_sbt_pos_flag']] },
            process: { text: 'SbtNumFourthsTb0 = 플래그 ? 4 − sbtMinNumFourths : sbtMinNumFourths, Table 40의 행.', refs: [['7.4.12.5', CUS, 14503, 'SbtNumFourthsTb0'], ['8.5.8', XRES, 25225, 'xPartIdx']] } },
          { id: 'cu_act_enabled_flag', name: 'cu_act_enabled_flag', where: '`coding_unit( )`', short: 'ACT를 쓰는가', tags: ['cc'],
            syntax: { text: '인트라 CU는 앞부분에서 `sps_act_enabled_flag` && SINGLE_TREE일 때, 그 밖 CU는 `cu_coded_flag` 안에서 같은 조건으로 읽는다.', refs: [['7.3.11.5', CU, 7482, 'cu_act_enabled_flag'], ['7.3.11.5', CU, 8095, 'cu_act_enabled_flag']] },
            semantics: { text: '1이면 이 CU의 복호 잔차에 색공간 변환을 건다. 없으면 0.', refs: [['7.4.12.5', CUS, 14177, 'cu_act_enabled_flag']] },
            process: { text: '1이면 CU 잔차에 8.7.4.6을 건다(인트라 8.4.1, 인터 8.5.1, IBC 8.6.1). ISP를 막는다.', refs: [['8.4.1', ICU, 15686, '8.7.4.6'], ['8.5.1', XCU, 18861, 'cu_act_enabled_flag'], ['7.3.11.5', CU, 7563, 'cu_act_enabled_flag']] } },
          { id: 'lfnst_idx', name: 'lfnst_idx', where: '`coding_unit( )` (`transform_tree( )` 뒤)', short: 'LFNST 커널 (0 = 안 씀)', tags: ['lfnst'],
            syntax: { text: 'LFNST 후보 조건(인트라, 크기, 변환 생략 아님, MIP 제한, CU 긴 변 ≤ MaxTbSizeY)을 지나고 ( ISP || LfnstDcOnly = 0 ) && LfnstZeroOutSigCoeffFlag = 1이면 읽는다.', refs: [['7.3.11.5', CU, 8142, 'lfnstWidth'], ['7.3.11.5', CU, 8151, 'LfnstZeroOutSigCoeffFlag'], ['7.3.11.5', CU, 8155, 'lfnst_idx']] },
            semantics: { text: '고른 세트의 두 LFNST 커널 중 무엇을 쓰는지. 0이면 이 CU에 LFNST를 쓰지 않는다. 없으면 0.', refs: [['7.4.12.5', CUS, 14505, 'lfnst_idx']] },
            process: { text: 'ApplyLfnstFlag, 커널 고르기, `mts_idx` 배제, 인트라 암묵 MTS 배제, ISP면 trType 0.', refs: [['7.4.12.5', CUS, 14513, 'ApplyLfnstFlag'], ['8.7.4.3', LFM, 26244, 'lfnst_idx'], ['8.7.4.1', TG, 26133, 'lfnst_idx']] } },
          { id: 'mts_idx', name: 'mts_idx', where: '`coding_unit( )` (`lfnst_idx` 뒤)', short: '명시 MTS 커널 조합', tags: ['primary'],
            syntax: { text: 'DUAL_TREE_CHROMA가 아니고 `lfnst_idx` = 0, 루마 변환 생략 아님, CU 긴 변 ≤ 32, ISP·SBT 아님, MtsZeroOutSigCoeffFlag = 1, MtsDcOnly = 0이며 모드에 맞는 명시 MTS 플래그가 켜졌을 때 읽는다.', refs: [['7.3.11.5', CU, 8164, 'cbWidth'], ['7.3.11.5', CU, 8166, 'MtsDcOnly'], ['7.3.11.5', CU, 8177, 'mts_idx']] },
            semantics: { text: 'CU의 루마 변환 블록에 가로·세로로 어느 커널을 거는지. 없으면 0.', refs: [['7.4.12.5', CUS, 14519, 'mts_idx'], ['7.4.12.5', CUS, 14521, 'mts_idx']] },
            process: { text: '암묵 MTS가 아니면 Table 39로 trTypeHor·trTypeVer.', refs: [['8.7.4.1', TG, 26145, 'mts_idx'], ['8.7.4.1', TG, 26184, 'mts_idx']] } },
          { id: 'tu_joint_cbcr_residual_flag', name: 'tu_joint_cbcr_residual_flag', where: '`transform_unit( )`', short: 'Cb·Cr 잔차를 하나로', tags: ['cc'],
            syntax: { text: '`sps_joint_cbcr_enabled_flag`이고 (인트라이며 Cb·Cr 중 하나라도 계수) 또는 (둘 다 계수)이며 크로마가 있을 때 읽는다. 1이고 Cb에 계수가 있으면 Cr 잔차 구문을 읽지 않는다.', refs: [['7.3.11.10', TU, 9075, 'sps_joint_cbcr_enabled_flag'], ['7.3.11.10', TU, 9083, 'tu_joint_cbcr_residual_flag'], ['7.3.11.10', TU, 9155, 'tu_joint_cbcr_residual_flag']] },
            semantics: { text: '두 크로마의 잔차를 변환 블록 하나로 부호화하는지. 1이면 TU 구문이 Cb·Cr 잔차를 모두 얻는 한 블록의 계수를 담는다. 없으면 0.', refs: [['7.4.12.10', TUS, 14877, 'tu_joint_cbcr_residual_flag']] },
            process: { text: 'TuCResMode를 정하고 8.7.2가 codedCIdx 하나만 역변환한다.', refs: [['7.4.12.10', TUS, 14883, 'TuCResMode'], ['8.7.2', ST, 25786, 'codedCIdx']] } },
          { id: 'transform_skip_flag', name: 'transform_skip_flag', where: '`transform_unit( )`', short: '변환을 건너뛰는가 (성분마다)', tags: ['skip'],
            syntax: { text: '성분 c마다 그 성분에 계수가 있고 `sps_transform_skip_enabled_flag` && !BdpcmFlag && 크기 ≤ MaxTsSize && !`cu_sbt_flag`(루마는 ISP_NO_SPLIT도)일 때 읽는다.', refs: [['7.3.11.10', TU, 9091, 'sps_transform_skip_enabled_flag'], ['7.3.11.10', TU, 9097, 'transform_skip_flag']] },
            semantics: { text: '1이면 그 변환 블록에 변환을 걸지 않는다. 0이면 변환을 걸지는 다른 구문 요소로 정한다. 없으면 BdpcmFlag가 1이면 1, 아니면 0.', refs: [['7.4.12.10', TUS, 14933, 'transform_skip_flag'], ['7.4.12.10', TUS, 14937, 'BdpcmFlag']] },
            process: { text: '8.7.2에서 res = d, 8.7.3에서 bdShift = 10. `lfnst_idx`·`mts_idx` 존재를 막는다.', refs: [['8.7.2', ST, 25804, 'res'], ['8.7.3', SC, 25881, 'bdShift'], ['7.3.11.5', CU, 8131, 'lfnstNotTsFlag']] } }
        ] },
        { title: '유도 변수', items: [
          { id: 'MaxTbSizeY', kind: 'var', name: 'MaxTbSizeY', where: '7.4.3.4', short: '루마 최대 변환 크기 32 · 64', tags: ['tree'],
            derive: { text: 'MaxTbLog2SizeY = `sps_max_luma_transform_size_64_flag` ? 6 : 5, MaxTbSizeY = 1 << MaxTbLog2SizeY. MinTbSizeY = 4.', refs: [['7.4.3.4', SPSS, 11402, 'MaxTbLog2SizeY'], ['7.4.3.4', SPSS, 11406, 'MaxTbSizeY'], ['7.4.3.4', SPSS, 11400, 'MinTbLog2SizeY']] },
            semantics: { text: '루마 변환 블록 한 변의 최댓값. 이보다 큰 CU는 암묵 분할된다.', refs: [['7.3.11.9', TT, 8873, 'MaxTbSizeY']] },
            process: { text: '암묵 분할, SBT·ISP·LFNST 크기 조건, 인터·인트라 잔차 복호의 분할.', refs: [['7.3.11.5', CU, 8029, 'MaxTbSizeY'], ['8.5.8', XRES, 25180, 'MaxTbSizeY'], ['8.4.5.1', IB, 16123, 'MaxTbSizeY']] } },
          { id: 'SbtNumFourthsTb0', kind: 'var', name: 'SbtNumFourthsTb0', where: '7.4.12.5', short: 'SBT 첫째 TU가 차지하는 4분의 몇', tags: ['tree'],
            derive: { text: 'sbtMinNumFourths = `cu_sbt_quad_flag` ? 1 : 2, SbtNumFourthsTb0 = `cu_sbt_pos_flag` ? 4 − sbtMinNumFourths : sbtMinNumFourths.', refs: [['7.4.12.5', CUS, 14501, 'sbtMinNumFourths'], ['7.4.12.5', CUS, 14503, 'SbtNumFourthsTb0']] },
            semantics: { text: '첫째 TU의 폭(세로 분할) 또는 높이(가로 분할)를 CU의 4분의 몇으로 잡는지.', refs: [['7.3.11.9', TT, 8887, 'SbtNumFourthsTb0']] },
            process: { text: '`transform_tree( )`의 두 TU 크기.', refs: [['7.3.11.9', TT, 8891, 'SbtNumFourthsTb0']] } },
          { id: 'ApplyLfnstFlag', kind: 'var', name: 'ApplyLfnstFlag', where: '7.4.12.5', short: '성분마다 LFNST를 거는가', tags: ['lfnst'],
            derive: { text: 'SINGLE_TREE·DUAL_TREE_LUMA에서 ApplyLfnstFlag[ 0 ] = `lfnst_idx` > 0. cIdx = 1·2는 `lfnst_idx` > 0 && DUAL_TREE_CHROMA.', refs: [['7.4.12.5', CUS, 14513, 'ApplyLfnstFlag'], ['7.4.12.5', CUS, 14517, 'ApplyLfnstFlag']] },
            semantics: { text: '그 성분 변환 블록에 LFNST를 적용하는지 — 싱글 트리의 크로마에는 걸지 않는다.', refs: [['7.4.12.5', CUS, 14509, 'ApplyLfnstFlag']] },
            process: { text: '8.7.4.1의 LFNST 단계와 nonZeroW·nonZeroH, 스케일링 행렬 끄기 조건.', refs: [['8.7.4.1', TG, 26067, 'ApplyLfnstFlag'], ['8.7.4.1', TG, 26149, 'ApplyLfnstFlag']] } },
          { id: 'LfnstDcOnly', kind: 'var', name: 'LfnstDcOnly · LfnstZeroOutSigCoeffFlag', where: '`coding_unit( )`·`residual_coding( )`', short: 'LFNST 계수 조건', tags: ['lfnst'],
            derive: { text: 'CU마다 둘 다 1로 두고, `residual_coding( )`에서 마지막 계수가 첫 서브블록 안이면서 DC가 아니면(변환 생략 아님) LfnstDcOnly = 0, 마지막 계수가 첫 서브블록 밖이거나 4×4·8×8에서 스캔 위치 > 7이면 LfnstZeroOutSigCoeffFlag = 0.', refs: [['7.3.11.5', CU, 8099, 'LfnstDcOnly'], ['7.3.11.11', RC, 9400, 'LfnstDcOnly'], ['7.3.11.11', RC, 9405, 'lastScanPos'], ['7.3.11.11', RC, 9410, 'LfnstZeroOutSigCoeffFlag']] },
            semantics: { text: '규격에 따로 뜻풀이가 없고 위 유도가 정의다 — DC만인지, LFNST가 쓰는 앞 계수 밖에 계수가 있는지를 나타낸다.', refs: [['7.3.11.11', RC, 9395, 'lastSubBlock']] },
            process: { text: '`lfnst_idx` 존재 조건.', refs: [['7.3.11.5', CU, 8151, 'LfnstZeroOutSigCoeffFlag']] } },
          { id: 'MtsDcOnly', kind: 'var', name: 'MtsDcOnly · MtsZeroOutSigCoeffFlag', where: '`coding_unit( )`·`residual_coding( )`', short: 'MTS 계수 조건', tags: ['primary'],
            derive: { text: 'CU마다 1로 두고, 루마에서 마지막 계수가 DC가 아니면 MtsDcOnly = 0, 루마의 계수 있는 서브블록이 xS > 3 또는 yS > 3(16×16 밖)이면 MtsZeroOutSigCoeffFlag = 0.', refs: [['7.3.11.5', CU, 8107, 'MtsDcOnly'], ['7.3.11.11', RC, 9418, 'MtsDcOnly'], ['7.3.11.11', RC, 9464, 'xS'], ['7.3.11.11', RC, 9468, 'MtsZeroOutSigCoeffFlag']] },
            semantics: { text: '규격에 따로 뜻풀이가 없고 위 유도가 정의다.', refs: [['7.3.11.11', RC, 9418, 'MtsDcOnly']] },
            process: { text: '`mts_idx` 존재 조건 — trType 1·2가 앞 16개만 쓰므로 16×16 밖 계수가 있으면 `mts_idx`가 없다(0).', refs: [['7.3.11.5', CU, 8166, 'MtsZeroOutSigCoeffFlag']] } },
          { id: 'implicitMtsEnabled', kind: 'var', name: 'implicitMtsEnabled', where: '8.7.4.1', short: '크기·위치로 커널을 정하는가', tags: ['primary'],
            derive: { text: '`sps_mts_enabled_flag` = 1이고 (ISP) 또는 (`cu_sbt_flag` && Max( nTbW, nTbH ) ≤ 32) 또는 (`sps_explicit_mts_intra_enabled_flag` = 0 && 인트라 && `lfnst_idx` = 0 && MIP 아님)이면 1.', refs: [['8.7.4.1', TG, 26115, 'implicitMtsEnabled'], ['8.7.4.1', TG, 26121, 'cu_sbt_flag'], ['8.7.4.1', TG, 26123, 'IntraMipFlag']] },
            semantics: { text: '규격에 따로 뜻풀이가 없고 위 유도가 정의다.', refs: [['8.7.4.1', TG, 26125, 'implicitMtsEnabled']] },
            process: { text: '1이면 SBT는 Table 40, 그 밖은 변 길이 4..16 규칙. 0이면 Table 39(`mts_idx`).', refs: [['8.7.4.1', TG, 26135, 'implicitMtsEnabled']] } },
          { id: 'trTypeHor', kind: 'var', name: 'trTypeHor · trTypeVer', where: '8.7.4.1', short: '가로·세로 커널 번호', tags: ['primary'],
            derive: { text: '크로마이거나 (ISP && `lfnst_idx` ≠ 0)이면 0. 아니면 암묵 MTS면 SBT는 Table 40, 그 밖은 ( 4 ≤ 변 ≤ 16 ) ? 1 : 0. 암묵 MTS가 아니면 Table 39( `mts_idx` ).', refs: [['8.7.4.1', TG, 26131, 'cIdx'], ['8.7.4.1', TG, 26141, 'trTypeHor'], ['8.7.4.1', TG, 26143, 'trTypeVer'], ['8.7.4.1', TG, 26145, 'trTypeHor']] },
            semantics: { text: '가로 변환 커널과 세로 변환 커널을 나타내는 변수.', refs: [['8.7.4.1', TG, 26127, 'trTypeHor']] },
            process: { text: '8.7.4.4가 trType으로 받아 8.7.4.5에서 행렬을 고른다. nonZeroW·nonZeroH도 정한다.', refs: [['8.7.4.4', TP, 27556, 'trType'], ['8.7.4.1', TG, 26157, 'trTypeHor']] } },
          { id: 'nonZeroW', kind: 'var', name: 'nonZeroW · nonZeroH', where: '8.7.4.1', short: '1차 역변환 입력 영역', tags: ['primary', 'lfnst'],
            derive: { text: 'ApplyLfnstFlag면 ( nTbW = 4 || nTbH = 4 ) ? 4 : 8. 아니면 Min( nTbW, trTypeHor > 0 ? 16 : 32 )·Min( nTbH, trTypeVer > 0 ? 16 : 32 ).', refs: [['8.7.4.1', TG, 26151, 'nonZeroW'], ['8.7.4.1', TG, 26157, 'nonZeroW'], ['8.7.4.1', TG, 26159, 'nonZeroH']] },
            semantics: { text: '규격에 따로 뜻풀이가 없고 위 유도가 정의다 — 1차 역변환이 읽는 왼쪽 위 계수 영역의 폭·높이.', refs: [['8.7.4.1', TG, 26147, 'nonZeroW']] },
            process: { text: '세로 1D는 x < nonZeroW 열의 y < nonZeroH 계수, 가로 1D는 x < nonZeroW만 더한다.', refs: [['8.7.4.1', TG, 26163, 'nonZeroW'], ['8.7.4.1', TG, 26171, 'nonZeroW']] } },
          { id: 'lfnstTrSetIdx', kind: 'var', name: 'lfnstTrSetIdx', where: '8.7.4.3', short: 'LFNST 세트 0..3', tags: ['lfnst'],
            derive: { text: 'Table 41 — predModeIntra(광각 사상 뒤)로 정한다.', refs: [['8.7.4.3', LFM, 26230, 'lfnstTrSetIdx'], ['8.7.4.3', LFM, 26232, 'Table 41']] },
            semantics: { text: '규격에 따로 뜻풀이가 없다 — `lfnst_idx`와 함께 lowFreqTransMatrix를 고르는 번호.', refs: [['8.7.4.3', LFM, 26244, 'lfnstTrSetIdx']] },
            process: { text: 'nTrS(16·48)와 함께 32가지 덩어리 중 행렬을 고른다.', refs: [['8.7.4.3', LFM, 26246, 'lfnstTrSetIdx']] } },
          { id: 'nLfnstOutSize', kind: 'var', name: 'nonZeroSize · nLfnstOutSize', where: '8.7.4.1', short: 'LFNST 입력·출력 개수', tags: ['lfnst'],
            derive: { text: 'nonZeroSize = ( 4×4 || 8×8 ) ? 8 : 16, nLfnstOutSize = ( nTbW ≥ 8 && nTbH ≥ 8 ) ? 48 : 16, log2LfnstSize = 같은 조건 ? 3 : 2.', refs: [['8.7.4.1', TG, 26079, 'nonZeroSize'], ['8.7.4.1', TG, 26073, 'nLfnstOutSize'], ['8.7.4.1', TG, 26075, 'log2LfnstSize']] },
            semantics: { text: '규격에 따로 뜻풀이가 없다 — LFNST에 넣는 계수 수와 내는 계수 수.', refs: [['8.7.4.2', LF, 26203, 'nonZeroSize']] },
            process: { text: 'u[ x ] = d[ DiagScanOrder[ 2 ][ 2 ][ x ] ]로 넣고, v를 8×8(또는 4×4) 자리에 되돌린다.', refs: [['8.7.4.1', TG, 26095, 'DiagScanOrder'], ['8.7.4.1', TG, 26107, 'log2LfnstSize']] } },
          { id: 'TuCResMode', kind: 'var', name: 'TuCResMode', where: '7.4.12.10', short: 'JCCR 모드 0..3', tags: ['cc'],
            derive: { text: '`tu_joint_cbcr_residual_flag` = 0이면 0. 아니면 Cb만 계수 1, Cb·Cr 둘 다 2, 그 밖(Cr만) 3.', refs: [['7.4.12.10', TUS, 14885, 'TuCResMode'], ['7.4.12.10', TUS, 14887, 'TuCResMode'], ['7.4.12.10', TUS, 14891, 'TuCResMode']] },
            semantics: { text: '규격에 따로 뜻풀이가 없고 위 유도가 정의다.', refs: [['7.4.12.10', TUS, 14883, 'TuCResMode']] },
            process: { text: '8.7.2의 codedCIdx(1·2 → 1, 3 → 2)와 다른 크로마 유도 식, 크로마 QP 유도.', refs: [['8.7.2', ST, 25790, 'TuCResMode'], ['8.7.2', ST, 25814, 'TuCResMode']] } },
          { id: 'Log2TransformRange', kind: 'var', name: 'Log2TransformRange · CoeffMin · CoeffMax', where: '7.4.3.22 · 7.4.12.11', short: '계수 범위', tags: ['ops'],
            derive: { text: 'Log2TransformRange = `sps_extended_precision_flag` ? Max( 15, Min( 20, BitDepth + 6 ) ) : 15. CoeffMin = −( 1 << 같은 값 ), CoeffMax = ( 1 << 같은 값 ) − 1.', refs: [['7.4.3.22', SPSRS, 12857, 'Log2TransformRange'], ['7.4.12.11', RCS, 14947, 'CoeffMin'], ['7.4.12.11', RCS, 14949, 'CoeffMax']] },
            semantics: { text: '변환 계수 값의 범위.', refs: [['7.4.12.11', RCS, 14945, 'CoeffMin']] },
            process: { text: 'LFNST 출력·세로 1D 뒤 중간값·BDPCM 누적의 클리핑, bdShift.', refs: [['8.7.4.2', LF, 26217, 'CoeffMin'], ['8.7.4.1', TG, 26167, 'CoeffMin'], ['8.7.4.1', TG, 26177, 'Log2TransformRange']] } },
          { id: 'bdShift', kind: 'var', name: 'bdShift (8.7.4.1)', where: '8.7.4.1', short: '마지막 내림 시프트', tags: ['ops'],
            derive: { text: '( nTbH > 1 && nTbW > 1 ) ? 5 + Log2TransformRange − BitDepth : 6 + Log2TransformRange − BitDepth.', refs: [['8.7.4.1', TG, 26177, 'bdShift']] },
            semantics: { text: '규격에 따로 뜻풀이가 없다 — 가로 1D 결과를 잔차 샘플 정밀도로 내리는 시프트. 8.7.3에도 같은 이름의 다른 변수가 있다.', refs: [['8.7.3', SC, 25864, 'bdShift']] },
            process: { text: 'res = ( r + ( 1 << ( bdShift − 1 ) ) ) >> bdShift.', refs: [['8.7.4.1', TG, 26180, 'bdShift']] } },
          { id: 'BdpcmFlag', kind: 'var', name: 'BdpcmFlag · BdpcmDir', where: '7.4.12.5', short: 'BDPCM 여부와 방향', tags: ['skip'],
            derive: { text: '루마는 `intra_bdpcm_luma_flag`·`intra_bdpcm_luma_dir_flag`, 크로마는 `intra_bdpcm_chroma_flag`·`intra_bdpcm_chroma_dir_flag`를 CU 넓이 전체에 적는다.', refs: [['7.4.12.5', CUS, 14183, 'BdpcmFlag'], ['7.4.12.5', CUS, 14187, 'BdpcmDir'], ['7.4.12.5', CUS, 14250, 'BdpcmFlag']] },
            semantics: { text: '`intra_bdpcm_luma_flag` = 1은 그 루마 블록에 BDPCM을 쓴다(곧 변환 생략). 방향 0은 가로, 1은 세로.', refs: [['7.4.12.5', CUS, 14179, 'intra_bdpcm_luma_flag'], ['7.4.12.5', CUS, 14185, 'intra_bdpcm_luma_dir_flag']] },
            process: { text: '`transform_skip_flag`를 1로 추론하고, 8.7.3에서 dz를 방향대로 누적한다.', refs: [['7.4.12.10', TUS, 14937, 'BdpcmFlag'], ['8.7.3', SC, 25943, 'BdpcmFlag']] } }
        ] }
      ]
    },

    quiz: [
      { q: '`sps_max_luma_transform_size_64_flag` = 1인 128×128 인터 CU(SBT 아님)는 루마 변환 블록이 몇 개이고, 각 블록에서 1차 역변환이 쓰는 계수 영역은?',
        a: 'verSplitFirst = ( 128 > 64 && 128 > 128 ) = 0이라 먼저 가로로 128×64 둘, 각각 verSplitFirst = ( 128 > 64 && 128 > 64 ) = 1이라 64×64 둘 — 64×64 네 개다. 암묵 MTS가 아니고 `mts_idx`가 없으면(64 > 32라 읽지 않음) trType 0이고 nonZeroW = nonZeroH = Min( 64, 32 ) = 32 — 왼쪽 위 32×32만 쓴다.',
        refs: [['7.3.11.9', TT, 8874, 'verSplitFirst'], ['7.3.11.5', CU, 8164, 'cbWidth'], ['8.7.4.1', TG, 26157, 'nonZeroW']] },
      { q: '`sps_mts_enabled_flag` = 1, `sps_explicit_mts_intra_enabled_flag` = 0이다. MIP가 아닌 16×8 인트라 CU(`lfnst_idx` = 0)와 32×8 인트라 CU의 trTypeHor·trTypeVer는?',
        a: '두 CU 모두 implicitMtsEnabled = 1이다. 16×8은 폭 16·높이 8이 다 4..16이라 ( 1, 1 ). 32×8은 폭 32가 16을 넘어 trTypeHor = 0, 높이 8이라 trTypeVer = 1 — ( 0, 1 ).',
        refs: [['8.7.4.1', TG, 26123, 'sps_explicit_mts_intra_enabled_flag'], ['8.7.4.1', TG, 26141, 'trTypeHor'], ['8.7.4.1', TG, 26143, 'trTypeVer']] },
      { q: '32×16 인터 CU에서 `cu_sbt_flag` = 1, `cu_sbt_quad_flag` = 0, `cu_sbt_horizontal_flag` = 0, `cu_sbt_pos_flag` = 1이다(`sps_mts_enabled_flag` = 1). 두 TU의 자리·크기와 잔차 TU의 커널은?',
        a: 'sbtMinNumFourths = 2, SbtNumFourthsTb0 = 4 − 2 = 2라 첫째 TU는 ( 0, 0 )의 16×16, 둘째 TU는 ( 16, 0 )의 16×16이다. `cu_sbt_pos_flag` = 1이라 첫째 TU의 계수 플래그가 없고 잔차는 둘째(오른쪽)에 있다. 긴 변 16 ≤ 32라 암묵 MTS이고 Table 40( horizontal 0, pos 1 )은 ( 1, 1 ).',
        refs: [['7.4.12.5', CUS, 14503, 'SbtNumFourthsTb0'], ['7.3.11.9', TT, 8887, 'trafoWidth'], ['7.4.12.5', CUS, 14497, 'cu_sbt_pos_flag'], ['8.7.4.1', TG, 26192, 'cu_sbt_pos_flag']] },
      { q: '8×8 인트라 루마 TU에 `lfnst_idx` = 1이 걸렸고 predModeIntra(광각 사상 뒤)는 50이다. LFNST 입력·출력 계수 수, 세트 번호, 출력 배치, 1차 역변환 입력 영역은?',
        a: '8×8이라 nonZeroSize = 8(스캔 앞 8개), 폭·높이 ≥ 8이라 nLfnstOutSize = 48, log2LfnstSize = 3. Table 41에서 45..55 → lfnstTrSetIdx = 2. 50 > 34라 식 1167로 전치해 놓는다. nonZeroW = nonZeroH = 8.',
        refs: [['8.7.4.1', TG, 26079, 'nonZeroSize'], ['8.7.4.1', TG, 26073, 'nLfnstOutSize'], ['8.7.4.3', LFM, 26232, 'Table 41'], ['8.7.4.1', TG, 26112, 'd[ x ][ y ]'], ['8.7.4.1', TG, 26151, 'nonZeroW']] },
      { q: '`ph_joint_cbcr_sign_flag` = 1이다. `tu_joint_cbcr_residual_flag` = 1인 TU에서 (가) Cb·Cr 둘 다 계수 있음, (나) Cb만 계수 있음일 때, 역변환한 잔차 샘플이 10이면 Cb·Cr 잔차는?',
        a: 'cSign = 1 − 2 × 1 = −1. (가) TuCResMode = 2, codedCIdx = 1 → Cb = 10, Cr = cSign × 10 = −10. (나) TuCResMode = 1, codedCIdx = 1 → Cb = 10, Cr = ( −1 × 10 ) >> 1 = −5.',
        refs: [['7.4.12.10', TUS, 14887, 'TuCResMode'], ['8.7.2', ST, 25794, 'cSign'], ['8.7.2', ST, 25816, 'cSign'], ['8.7.2', ST, 25820, 'cSign']] },
      { q: 'ACT CU(BitDepth 10)의 한 샘플에서 rY = 10, rCb = 4, rCr = −6이다. 8.7.4.6을 거친 rY·rCb·rCr은?',
        a: '세 값 모두 −2048..2047 안이라 자르지 않는다. tmp = 10 − ( 4 >> 1 ) = 8, rY = 8 + 4 = 12, rCb = 8 − ( −6 >> 1 ) = 8 − ( −3 ) = 11, rCr = −6 + 11 = 5.',
        refs: [['8.7.4.6', ACTP, 28208, 'BitDepth'], ['8.7.4.6', ACTP, 28214, 'tmp'], ['8.7.4.6', ACTP, 28220, '+=']] },
      { q: 'BitDepth 10, `sps_extended_precision_flag` = 0. 4×4 trType 0 블록에 d[ 0 ][ 0 ] = 64만 있으면 잔차는?',
        a: '세로 1D: e[ 0 ][ y ] = transMatrix[ y ][ 0 ] × 64 = 64 × 64 = 4096. g = Clip3( −32768, 32767, ( 4096 + 64 ) >> 7 ) = 32. 가로 1D: r[ x ][ y ] = 64 × 32 = 2048. bdShift = 5 + 15 − 10 = 10, res = ( 2048 + 512 ) >> 10 = 2 — 16개 샘플 모두 2.',
        refs: [['8.7.4.4', TP, 27560, 'trType'], ['8.7.4.1', TG, 26167, 'Clip3'], ['8.7.4.1', TG, 26177, 'bdShift'], ['8.7.4.1', TG, 26180, 'res']] }
    ],

    ecm: {
      text: 'ECM(JVET-AP2025)의 변환 관련 절: 최대 변환 크기 확장과 영점화, 인트라 MTS 확장(Enhanced MTS), 인터 MTS 최적화, 암묵 MTS 확장, 큰 커널의 LFNST 확장, 비분리 1차 변환(NSPT), LFNST·NSPT 세트 선택과 인터 적용, SBT 확장(모서리 블록, 방향·위치 추론), sign prediction 등.',
      refs: [['4.3.3', 'Maximum Transform Size and Zeroing-out of Transform Coefficients', 3092, '', 'ecm'], ['4.3.4', 'Enhanced MTS for intra coding', 3096, '', 'ecm'], ['4.3.5', 'Inter MTS optimization', 3116, '', 'ecm'],
        ['4.3.6', 'Implicit MTS extension', 3120, '', 'ecm'], ['4.3.7', 'Secondary Transformation: LFNST extension with large kernel', 3128, '', 'ecm'], ['4.3.8', 'Non-separable primary transform (NSPT) for intra coding', 3176, '', 'ecm'],
        ['4.3.9', 'Multiple transform set selection for intra LFNST/NSPT', 3213, '', 'ecm'], ['4.3.10', 'LFNST/NSPT for inter coding', 3230, '', 'ecm'], ['4.3.11', 'SBT with corner blocks', 3238, '', 'ecm'],
        ['4.3.12', 'Advanced SBT with direction and position inference', 3253, '', 'ecm'], ['4.3.14', 'Sign prediction', 3304, '', 'ecm']]
    }
  };
})();
