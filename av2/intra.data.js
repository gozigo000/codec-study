/* AV2 인트라 예측 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름을 넣는다.
   문서 키 'vvc'는 VVC 규격서(VVC 대응 표의 대조 근거), 'ecm'은 ECM 알고리즘 설명서(헤딩 수준 대조)다. 문서 키 'av2tables'는 규격 9절이
   header 파일로 가리키는 첨부 표 묶음이며, 그 refs는 [가리키는 절, header 이름, all_tables.h 행, 그 행의 표 이름, 'av2tables']다. */
(function () {
  'use strict';
  var YS = 'Read intra Y mode syntax', YSS = 'Read intra Y mode semantics', UVS = 'Read intra UV mode syntax', UVSS = 'Read intra UV mode semantics';
  var GEN = 'General', DIRP = 'Directional intra prediction process', SDP = 'Single directional prediction process';
  var SIC = 'Sequence intra config syntax', SICS = 'Sequence intra config semantics', CDF = 'Cdf selection process';
  var CFLS = 'Read CFL alphas syntax', CFLSS = 'Read CFL alphas semantics', CFLP = 'Predict chroma from luma process';
  var DIPS = 'DIP mode info syntax', IFM = 'Intra frame mode info syntax', TT = 'Compute transform type function';
  var V_T13 = 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes',
    V_LUMA = 'Derivation process for luma intra prediction mode',
    V_CU = 'Coding unit syntax',
    V_CUS = 'Coding unit semantics',
    V_GEN = 'General intra sample prediction',
    V_PDPC = 'Position-dependent intra prediction sample filtering process',
    V_MIP = 'Matrix-based intra sample prediction',
    V_CCLM = 'Specification of INTRA_LT_CCLM, INTRA_L_CCLM and INTRA_T_CCLM intra prediction mode',
    V_WA = 'Wide angle intra prediction mode mapping process',
    V_BLK = 'General decoding process for intra blocks';

  window.CARD = {
    stage: 'intra',
    codecLabel: 'AV2',
    docLabel: 'AV2 Bitstream & Decoding Process Specification v1.0.0 (2026-05-28)',
    docOrg: 'AOMedia',
    docUrl: 'https://av2.aomedia.org/',
    docs: {
      av2tables: { label: 'all_tables.h', file: true, role: '첨부 표',
        title: '같은 사이트 v1.0.0의 "Additional Tables"(all_tables.h — 규격 9절이 가리키는 표 본체)' },
      vvc: { label: 'VVC', role: 'VVC 대응 표의 VVC 쪽', title: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)', org: 'JVET' },
      ecm: { label: 'ECM', role: 'MHCCP와 대조한 ECM 절', title: 'JVET-AP2025-v1 (Algorithm description of Enhanced Compression Model 20, 2026-06-19)', org: 'JVET' }
    },

    overview: {
      lead: '인트라 블록 하나를 복호할 때 툴이 끼는 자리를 위에서 아래로 정리했습니다. ⤷ 표시는 갈래(조건부로 끼어드는 툴)입니다. 예측은 변환 블록마다 래스터 순서로 합니다.',
      labels: { splits: '하는 일', level: '신호·조건', syntax: '구문 요소' },
      chain: [
        { name: '루마 모드 결정', ko: 'IntraJointMode → YMode + AngleDeltaY', mini: ['modes', 'jointlist'], splits: '왼쪽·위 이웃의 결합 모드로 61개 순서 목록을 만들고(`get_intra_y_mode_set`), 구문이 실어 온 번호(modeIdx)로 결합 모드를 고른다. 결합 모드가 비방향 5개(DC·SMOOTH·SMOOTH_V·SMOOTH_H·PAETH) 또는 방향 8개 × `AngleDeltaY` 7단계(−3..+3)를 정한다. 방향 모드면 `mrl_index`가 뒤따른다.',
          level: '`read_intra_y_mode( )` (켜기는 시퀀스 헤더 `sequence_intra_config`)', syntax: ['y_mode_set', 'y_mode_index', 'y_mode_offset', 'y_second_mode', 'mrl_index', 'mrl_sec_index'],
          refs: [['5.20.5.5', YS, 7055], ['5.20.5.5', YS, 7093, 'get_intra_y_mode_set']] },
        { name: 'DPCM (무손실)', branch: true, mini: 'dpcm', splits: '무손실(`Lossless`) 블록에서 `use_dpcm_y`가 1이면 모드 목록을 읽지 않고 `dpcm_mode_y`로 H_PRED 또는 V_PRED를 정하며, 역변환 뒤 잔차를 그 방향으로 누적한다.',
          level: '`read_intra_y_mode( )`, `Lossless`일 때만', syntax: ['use_dpcm_y', 'dpcm_mode_y'],
          refs: [['5.20.5.5', YS, 7059, 'Lossless'], ['7.15.4', '2D inverse transform process', 23455, 'useDpcm']] },
        { name: 'DIP · 팔레트', branch: true, mini: ['dip', 'palette'], splits: 'YMode가 DC_PRED인 블록에서 팔레트(`has_palette_y`, 루마만)를 고르지 않았고 크기 조건이 맞으면 `use_dip`로 데이터 기반 예측(DIP)을 고른다.',
          level: '`intra_frame_mode_info( )` 끝 — `palette_mode_info( )` 뒤 `dip_mode_info( )`', syntax: ['has_palette_y', 'use_dip', 'dip_transpose', 'dip_mode'],
          refs: [['5.20.5.3', IFM, 6990, 'palette_mode_info'], ['5.20.7.9', DIPS, 8296, 'YMode']] },
        { name: '참조 샘플 준비', ko: 'AboveRow · LeftCol', mini: ['refs', 'mrls', 'edge'], splits: '`mrl_index`(MRLS) 줄에서 위 줄 AboveRow와 왼쪽 열 LeftCol을 모은다(superblock 위 경계면 위 줄만 0번 줄). 쓸 수 없는 쪽은 반대쪽 샘플이나 중간값으로 채운다. 방향 예측에서는 가장자리 필터·모서리 필터가 이 배열을 거른다.',
          level: '복호 과정 (켜기 `enable_intra_edge_filter`)', syntax: ['mrl_index'],
          refs: [['7.13.2.1', GEN, 19147, 'MrlIndex'], ['7.13.2.7', DIRP, 19424, 'enable_intra_edge_filter']] },
        { name: '예측 생성', ko: '방향 · DC · SMOOTH · PAETH · DIP', mini: ['wide', 'direction', 'dc', 'smooth', 'paeth'], splits: '방향 모드는 pAngle(도 단위)을 정해 광각 재매핑 뒤 Dr_Intra_Derivative로 참조 위치를 잡고 루마는 4탭(IDIF), 크로마는 2탭으로 보간한다. DC·SMOOTH 3종·PAETH는 각자의 과정, DIP는 특징 11개 × 학습 가중치 → 8×8 → 재표본화.',
          level: '복호 과정', syntax: ['dip_mode', 'dip_transpose'],
          refs: [['7.13.2.1', GEN, 19221, 'useDip'], ['7.13.2.7', DIRP, 19386], ['7.13.2.8', SDP, 19535]] },
        { name: '후처리 — IBP · 두 번째 줄', ko: '예측 섞기', mini: ['ibp', 'ibpdc', 'mrlsec'], splits: 'IBP: 루마 방향 예측에서 조건이 맞으면 반대 방향(± 180°) 예측을 하나 더 만들어 위치별 가중치로 섞고, DC_PRED에는 위·왼쪽 가장자리를 가중치로 섞는 IBP DC 과정이 있다. `mrl_sec_index`가 1이면 먼 줄 예측과 바로 옆 줄 예측을 평균한다.',
          level: '복호 과정 (켜기 `enable_ibp`)', syntax: ['mrl_sec_index'],
          refs: [['7.13.2.7', DIRP, 19491, 'useIBP'], ['7.13.2.12', 'IBP DC process', 19805], ['7.13.2.7', DIRP, 19475, 'mrl_sec_index']] },
        { name: '크로마 모드와 예측', ko: 'UVMode · CFL · MHCCP', mini: ['uvlist', 'cfl', 'mhccp'], splits: '`is_cfl`이면 UV_CFL_PRED, 아니면 `uv_mode`(+ `uv_mode_idx`)로 YMode를 앞세운 13개 목록에서 고른다. CFL은 DC 예측 크로마에 alpha × (루마 − 평균)을 더하고, `cfl_index`가 CFL_MULTI면 MHCCP(3개 파라미터 최소제곱)로 예측한다.',
          level: '`read_intra_uv_mode( )` · `read_cfl_alphas( )`', syntax: ['is_cfl', 'uv_mode', 'uv_mode_idx', 'cfl_mhccp', 'cfl_index', 'cfl_mh_dir', 'cfl_alpha_signs'],
          refs: [['5.20.5.6', UVS, 7216], ['7.13.5', CFLP, 22430], ['7.13.6', 'MHCCP process', 22687]] }
      ],
      after: '팔레트(루마만)와 IntraBC는 인트라 예측 과정(7.13.2)과 다른 과정을 쓰는 화면 내용 툴이라 이 카드에서는 자리만 짚습니다(아래 표 "화면 내용 툴의 자리").'
    },

    figure: {
      lead: '방향 예측·모드 목록·CFL 표본 위치는 계산을 규격과 대조할 수 있게 값을 바꿔 보는 그림으로, DIP·비방향 모드·IBP·MHCCP·DPCM은 아래 표로 정리했습니다.',
      notes: [
        { text: '`mrl_index`는 4값(0~3)이며 방향 모드에서만 읽는다. 1·2번 줄은 pAngle에 +1°·−1°를 더한다(Mrl_Index_To_Delta = 0, 1, −1, 0).',
          refs: [['5.20.5.5', YS, 7107, 'enable_mrls'], ['9.3', 'default_mrl_index_cdf.h', 7667, 'Default_Mrl_Index_Cdf', 'av2tables'], ['7.13.2.7', DIRP, 19486, 'Mrl_Index_To_Delta']] },
        { text: '방향 각은 1/64 단위 기울기 표 Dr_Intra_Derivative(각 0~89°)로 바꿔 쓰고, 샘플 위치의 분수부 shift는 ( idx >> 1 ) & 0x1F(1/32)다. 탐색기의 표는 첨부 표와 규격 본문을 그대로 옮겼다.',
          refs: [['9.2', 'dr_intra_derivative.h', 9871, 'Dr_Intra_Derivative', 'av2tables'], ['9.2', 'mode_to_angle.h', 25789, 'Mode_To_Angle', 'av2tables'], ['7.13.2.8', SDP, 19574, 'shift']] },
        { text: '광각 재매핑은 예측뿐 아니라 변환 종류 선택(Mode_To_Txfm)에서도 같은 함수로 한다.',
          refs: [['5.20.7.29', TT, 10009, 'wide_angle_mapping'], ['5.20.7.29', TT, 9930, 'wide_angle_mapping']] }
      ],
      tables: [
        { id: 'ai-modes', title: '모드 체계 — YMode와 결합 모드',
          columns: ['구분', '값', '규칙'],
          rows: [
            { cells: ['YMode 13개', 'DC_PRED(0), V_PRED(1), H_PRED(2), D45·D135·D113·D157·D203·D67_PRED(3~8), SMOOTH·SMOOTH_V·SMOOTH_H_PRED(9~11), PAETH_PRED(12)', '방향 모드는 V_PRED..D67_PRED의 8개(`is_directional_mode`). 공칭 각은 Mode_To_Angle(0, 90, 180, 45, 135, 113, 157, 203, 67°).'],
              refs: [['6.19.5.5', YSS, 14505, 'YMode'], ['5.20.7.31', 'Is directional mode function', 10071, 'V_PRED'], ['9.2', 'mode_to_angle.h', 25789, 'Mode_To_Angle', 'av2tables']] },
            { cells: ['`AngleDeltaY`', '−3..+3 (MAX_ANGLE_DELTA 3)', '방향 모드에만. pAngle = 공칭 각 + AngleDeltaY × ANGLE_STEP(3°) + MRL 보정.'], refs: [['5.20.5.5', YS, 7102, 'AngleDeltaY'], ['7.13.2.7', DIRP, 19411, 'ANGLE_STEP']] },
            { cells: ['결합 모드 `IntraJointMode`', '0~60 (61개)', '0~4가 비방향(DC, SMOOTH, SMOOTH_V, SMOOTH_H, PAETH 순), 5 + (방향 순번 × 7) + (delta + 3)이 방향. 방향 순번은 D45, D67, V, D113, D135, D157, H, D203(Reordered_Y_Mode).'], refs: [['5.20.5.5', YS, 7094, 'IntraJointMode'], ['5.20.5.5', YS, 7121, 'Reordered_Y_Mode']] },
            { cells: ['UVMode', 'YMode 13개 + UV_CFL_PRED(13)', 'UVMode가 YMode와 같을 때만 `AngleDeltaUV` = `AngleDeltaY`, 아니면 0.'], refs: [['6.19.5.6', UVSS, 14537, 'UVMode'], ['5.20.5.6', UVS, 7265, 'AngleDeltaUV']] }
          ] },
        { id: 'ai-nondir', title: '비방향 예측 — DC · SMOOTH · PAETH',
          columns: ['모드', '예측'],
          rows: [
            { cells: ['DC_PRED', '위 w개 + 왼쪽 h개의 평균(approx_divide 근사 나눗셈 + Clip1). 한쪽만 가용하면 그쪽 평균, 둘 다 없으면 1 << ( BitDepth − 1 ). 큰 크로마 블록의 CFL용 DC는 32 넘는 변을 한 칸씩 건너뛰어 평균.'], refs: [['7.13.2.10', 'DC intra prediction process', 19726, 'approx_divide'], ['7.13.2.11', 'DC intra prediction subsampled process', 19771, 'stepH']] },
            { cells: ['SMOOTH · SMOOTH_V · SMOOTH_H', '오른쪽 위 tr = AboveRow[ w ], 왼쪽 아래 bl = LeftCol[ h ]로 수평(predH)·수직(predV) 선형 보간을 하고 가장자리 쪽으로 BLEND_WEIGHT_MAX 가중치를 섞는다. SMOOTH는 둘의 평균, _V·_H는 한쪽만.'], refs: [['7.13.2.13', 'Smooth intra prediction process', 19866, 'LeftCol'], ['7.13.2.13', 'Smooth intra prediction process', 19877, 'BLEND_WEIGHT_MAX'], ['7.13.2.13', 'Smooth intra prediction process', 19890, 'predV2']] },
            { cells: ['PAETH_PRED', 'base = 위 + 왼쪽 − 왼쪽 위로 두고, 왼쪽·위·왼쪽 위 가운데 base에 가장 가까운 샘플을 고른다(Basic intra prediction process).'], refs: [['7.13.2.1', GEN, 19226, 'PAETH_PRED'], ['7.13.2.2', 'Basic intra prediction process', 19253, 'base']] }
          ] },
        { id: 'ai-dip', title: 'DIP — 데이터 기반 인트라 예측의 흐름',
          lead: '입력: 왼쪽 위 1개 + 위 w + w/4개 + 왼쪽 h + h/4개(줄 0) → 특징 11개 → 가중치 곱 → 8×8 → 재표본화 → 출력 w × h.',
          columns: ['단계', '규칙'],
          rows: [
            { cells: ['신호 조건', '`enable_dip`, YMode = DC_PRED, 팔레트 아님, 블록 폭·높이 > 4, 폭 × 높이 ≥ 128일 때 `use_dip`. 1이면 `dip_transpose`(L(1))와 `dip_mode`(6값).'], refs: [['5.20.7.9', DIPS, 8296, 'YMode'], ['5.20.7.9', DIPS, 8302, 'dip_mode'], ['9.3', 'default_dip_mode_cdf.h', 6169, 'Default_Dip_Mode_Cdf', 'av2tables']] },
            { cells: ['특징 (features)', 'f[ 0 ] = AboveRow[ −1 ], 위·왼쪽을 각각 n/4개씩 반올림 평균한 5개씩. `dip_transpose`면 위·왼쪽 자리를 바꾼다.'], refs: [['7.13.2.4', 'DIP features process', 19292, 'AboveRow'], ['7.13.2.4', 'DIP features process', 19313, 'down']] },
            { cells: ['변환 (transform)', '8×8 출력 각각 = Clip1( Round2( Σ Dip_Weights[ dip_mode ][ i × 8 + j ][ k ] × f[ k ], 10 ) ), 전치 플래그면 행·열을 바꿔 놓는다.'], refs: [['7.13.2.5', 'DIP transform process', 19332, 'Dip_Weights'], ['9.8', 'dip_weights.h', 9466, 'Dip_Weights', 'av2tables']] },
            { cells: ['재표본화 (resample)', 'upx = Max( 1, w / 8 ), upy = Max( 1, h / 8 ). 먼저 행마다 왼쪽 열 LeftCol과 이어 가로 선형 보간, 다음 위 줄 AboveRow와 이어 세로 선형 보간.'], refs: [['7.13.2.6', 'DIP resample process', 19357, 'upx'], ['7.13.2.6', 'DIP resample process', 19375, 'AboveRow']] },
            { cells: ['참조 범위', 'DIP면 위 w + ( w >> 2 ), 왼쪽 h + ( h >> 2 )개만 모은다.'], refs: [['7.13.2.1', GEN, 19153, 'numAboveNeeded']] }
          ] },
        { id: 'ai-ibp', title: 'IBP — 인트라 양방향 예측',
          columns: ['자리', '규칙'],
          rows: [
            { cells: ['방향 모드', 'applyIbp = `enable_ibp` && 4×4 아님. useIBP는 여기에 AngleDelta 짝수, 루마, pAngle < 90 또는 > 180, MrlIndex 0이 더해진다. 두 번째 예측은 secondAngle = pAngle ± 180으로 같은 단일 방향 과정을 한 번 더 부른다.'], refs: [['7.13.2.7', DIRP, 19420, 'applyIbp'], ['7.13.2.7', DIRP, 19491, 'useIBP'], ['7.13.2.7', DIRP, 19506, 'secondAngle']] },
            { cells: ['섞기', 'ibp_weights가 16×16 가중치(합 IBP_WEIGHT_MAX 128)를 만들고 블록 크기로 늘려 pred × s + secondPred × ( 128 − s ), Round2 7.'], refs: [['7.13.2.7', DIRP, 19526, 'combinedPred'], ['7.13.2.9', 'IBP weights process', 19674]] },
            { cells: ['DC_PRED', '`enable_ibp`, DIP 아님, 4×4 아님, (루마이거나 CFL이 아님)이면 위쪽 h/4행은 AboveRow와, 왼쪽 w/4열은 LeftCol과 Ibp_Weights로 섞는다.'], refs: [['7.13.2.1', GEN, 19228, 'IBP'], ['7.13.2.12', 'IBP DC process', 19823, 'Ibp_Weights']] },
            { cells: ['가장자리 필터와의 관계', 'applyIbp면 반대쪽 끝(오른쪽 위·왼쪽 아래)까지 거르고, 위·왼쪽 필터 종류를 따로 쓰며, 모서리 필터 조건에도 들어간다.'], refs: [['7.13.2.7', DIRP, 19436, 'applyIbp'], ['7.13.2.7', DIRP, 19450, 'applyIbp']] }
          ] },
        { id: 'ai-chroma', title: '크로마 — CFL · MHCCP',
          columns: ['장치', '내용'],
          rows: [
            { cells: ['CFL 허용', '`enable_cfl_intra`, SDP 크로마 나무면 `CflAllowedInSdp`, 무손실이면 4×4만, 그 밖은 크로마 블록이 64×64 이하. MHCCP는 `enable_mhccp`와 (한 변 > 4, 두 변 ≤ 32). 둘 중 하나라도 되면 `is_cfl`을 읽는다.'], refs: [['5.20.5.6', UVS, 7247, 'cflAllowed'], ['5.20.5.6', UVS, 7314, 'w'], ['5.20.5.6', UVS, 7250, 'is_mhccp_allowed']] },
            { cells: ['`cfl_index`', 'CFL_EXPLICIT(0): `cfl_alpha_signs`와 `cfl_alpha_u`·`cfl_alpha_v`로 alpha를 받는다. CFL_DERIVED_ALPHA(1): 이웃 표본으로 유도. CFL_MULTI(2): MHCCP(`cfl_mhccp` 1이면 바로 CFL_MULTI).'], refs: [['6.19.7.25', CFLSS, 15180, 'cfl_mhccp'], ['5.20.7.32', CFLS, 10092, 'cfl_index'], ['5.20.7.32', CFLS, 10100, 'cfl_alpha_signs']] },
            { cells: ['CFL 예측', 'L = 같은 자리 루마를 `cfl_ds_filter_index` 필터로 다운샘플(3비트 소수). lumaAvg = 위·왼쪽 이웃의 다운샘플 루마 평균. 크로마 = Clip1( DC 예측 + Round2Signed( alpha × ( L − lumaAvg ), 11 ) ).'], refs: [['7.13.5', CFLP, 22533, 'lumaAvg'], ['7.13.5', CFLP, 22681, 'scaledLuma'], ['6.4.5', SICS, 11453, 'cfl_ds_filter_index']] },
            { cells: ['MHCCP 예측', '세 항 vec = ( 루마 또는 `cfl_mh_dir`에 따른 위·왼쪽 이웃 루마, Round2( 루마², BitDepth ), 1 << ( BitDepth − 1 ) )에 파라미터 3개를 곱해 더한다.'], refs: [['7.13.6', 'MHCCP process', 22710, 'cfl_mh_dir'], ['7.13.6', 'MHCCP process', 22717, 'vec'], ['7.13.6', 'MHCCP process', 22720, 'multiParams']] },
            { cells: ['MHCCP 파라미터', '이웃 참조 영역에서 ata(3×3)·b(3)를 모아(최소제곱) 정규화하고, 대각에 2 << ( BitDepth − 8 )을 더한 뒤 피벗 없는 가우스 소거로 푼다. 참조가 없으면 ( 0, 0, 1 << MHCCP_BITS ).'], refs: [['7.13.7', 'Derive multi param process', 22750, 'least squares'], ['7.13.8', 'Gaussian elimination process', 22837, 'Gaussian elimination'], ['7.13.8', 'Gaussian elimination process', 22844, 'BitDepth'], ['7.13.7', 'Derive multi param process', 22800, 'MHCCP_BITS']] }
          ] },
        { id: 'ai-dpcm', title: 'DPCM — 무손실 잔차 누적',
          columns: ['자리', '하는 일'],
          rows: [
            { cells: ['신호 조건', '`Lossless`인 블록에서만 `use_dpcm_y`·`use_dpcm_uv`를 읽는다.'], refs: [['5.20.5.5', YS, 7059, 'Lossless'], ['5.20.5.6', UVS, 7220, 'Lossless']] },
            { cells: ['모드', '`dpcm_mode_y` 1이면 H_PRED(결합 모드 50), 0이면 V_PRED(22). AngleDeltaY 0, mrl_index 0.'], refs: [['5.20.5.5', YS, 7069, 'H_PRED'], ['5.20.5.5', YS, 7073, 'IntraJointMode']] },
            { cells: ['잔차 누적', '역변환(무손실 IDTX면 Dequant 그대로) 뒤 Residual을 V_PRED면 세로, 아니면 가로로 누적 합산한다.'], refs: [['7.15.4', '2D inverse transform process', 23455, 'useDpcm'], ['7.15.4', '2D inverse transform process', 23462, 'V_PRED']] }
          ] },
        { id: 'ai-scc', title: '화면 내용 툴의 자리 — 팔레트 · IntraBC',
          lead: '두 툴은 인트라 예측 과정(7.13.2)을 쓰지 않으므로 갈라지는 곳만 짚습니다.',
          columns: ['툴', '갈라지는 곳', '과정'],
          rows: [
            { cells: ['팔레트', '`allow_screen_content_tools`, 8×8~64×64, YMode = DC_PRED이고 PlaneStart 0일 때 `has_palette_y` — Y 평면만', '7.13.4 팔레트 예측(색 지도 → `palette_colors_y`)'], refs: [['5.20.5.3', IFM, 6989, 'allow_screen_content_tools'], ['5.20.8.1', 'Palette mode info syntax', 10130, 'YMode'], ['7.13.4', 'Palette prediction process', 22410]] },
            { cells: ['IntraBC', '`allow_intrabc`, 크로마 나무가 아니고 64×64 미만일 때 `use_intrabc` — 1이면 is_inter = 1로 블록 벡터 예측', '같은 프레임 복원 샘플을 블록 벡터로 복사'], refs: [['5.20.5.3', IFM, 6940, 'allow_intrabc'], ['5.20.5.3', IFM, 6967, 'is_inter'], ['6.19.5.3', 'Intra frame mode info semantics', 14459, 'use_intrabc']] }
          ] }
      ]
    },

    trace: {
      lead: '인트라 단계의 구문 요소와 유도 변수입니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건, ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호·파싱 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-mrl_index`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      groups: [
        { title: '루마 — read_intra_y_mode( )', items: [
          { id: 'y_mode_set', name: 'y_mode_set', where: '`read_intra_y_mode( )`', short: '첫째 묶음(0)인가 둘째 묶음(1~3)인가',
            syntax: { text: 'DPCM이 아니면 처음 읽는다(S()). 0이면 `y_mode_index`, 1~3이면 `y_second_mode`가 뒤따른다(INTRA_MODE_SETS 4).', refs: [['5.20.5.5', YS, 7080, 'y_mode_set'], ['5.20.5.5', YS, 7088, 'else']] },
            semantics: { text: '0이면 `y_mode_index`가 있고, 1이면 `y_second_mode`가 있다고 적혀 있다(구문은 0이 아닌 모든 값에서 `y_second_mode`를 읽는다).', refs: [['6.19.5.5', YSS, 14493, 'y_mode_set']] },
            process: { text: 'modeIdx = FIRST_MODE_COUNT(13) + ( y_mode_set − 1 ) × SECOND_MODE_COUNT(16) + y_second_mode. CDF는 TileYModeSetCdf.', refs: [['5.20.5.5', YS, 7090, 'FIRST_MODE_COUNT'], ['8.3.2', CDF, 26935, 'y_mode_set']] } },
          { id: 'y_mode_index', name: 'y_mode_index · y_mode_offset', where: '`read_intra_y_mode( )`', short: '첫째 묶음 13개 중 번호',
            syntax: { text: '`y_mode_set`이 0이면 `y_mode_index`(MODE_INDEX_COUNT 8값), 그 값이 7이면 `y_mode_offset`(6값)을 더 읽는다.', refs: [['5.20.5.5', YS, 7082, 'y_mode_index'], ['5.20.5.5', YS, 7085, 'y_mode_offset']] },
            semantics: { text: '첫째 YMode 선택 묶음을 보낸다.', refs: [['6.19.5.5', YSS, 14495, 'y_mode_index']] },
            process: { text: 'modeIdx = index(0~6) 또는 7 + offset(7~12). CDF 문맥은 이웃으로 정한다.', refs: [['5.20.5.5', YS, 7086, 'y_mode_offset'], ['8.3.2', CDF, 26937, 'y_mode_index']] } },
          { id: 'y_second_mode', name: 'y_second_mode', where: '`read_intra_y_mode( )`', short: '둘째 묶음 16개 중 번호',
            syntax: { text: '`y_mode_set` ≠ 0이면 L(4) 고정 길이로 읽는다.', refs: [['5.20.5.5', YS, 7089, 'y_second_mode']] },
            semantics: { text: '둘째 YMode 선택 묶음을 보낸다.', refs: [['6.19.5.5', YSS, 14497, 'y_second_mode']] },
            process: { text: 'modeIdx 13~60을 만든다.', refs: [['5.20.5.5', YS, 7091, 'y_second_mode']] } },
          { id: 'mrl_index', name: 'mrl_index', where: '`read_intra_y_mode( )`', short: 'MRLS 참조 줄 0~3',
            syntax: { text: '`enable_mrls`이고 YMode가 방향 모드일 때 S()로 읽는다(4값). 아니면 0.', refs: [['5.20.5.5', YS, 7108, 'mrl_index'], ['5.20.5.5', YS, 7107, 'enable_mrls'], ['9.3', 'default_mrl_index_cdf.h', 7667, 'Default_Mrl_Index_Cdf', 'av2tables']] },
            semantics: { text: '인트라 예측에 쓰는 참조 샘플의 거리를 나타낸다.', refs: [['6.19.5.5', YSS, 14501, 'mrl_index']] },
            process: { text: 'MrlIndex(루마만)로 AboveRow·LeftCol 줄을 고르고(위 줄은 superblock 위 경계면 0), pAngle에 Mrl_Index_To_Delta를 더하며, 0이 아니면 가장자리 필터·IBP를 하지 않는다.', refs: [['7.13.2.1', GEN, 19147, 'MrlIndex'], ['7.13.2.1', GEN, 19150, 'aboveMrlIndex'], ['7.13.2.7', DIRP, 19411, 'Mrl_Index_To_Delta'], ['7.13.2.7', DIRP, 19424, 'MrlIndex']] } },
          { id: 'mrl_sec_index', name: 'mrl_sec_index', where: '`read_intra_y_mode( )`', short: '먼 줄 + 옆 줄 평균',
            syntax: { text: '`mrl_index` > 0일 때 S()로 읽는다.', refs: [['5.20.5.5', YS, 7110, 'mrl_sec_index']] },
            semantics: { text: '1이면 블록이 두 번째 인트라 예측을 쓴다. 0이면 첫 예측만 쓴다.', refs: [['6.19.5.5', YSS, 14503, 'mrl_sec_index']] },
            process: { text: '4×4가 아니면 LeftSecCol·AboveSecRow(바로 옆 줄)로 한 번 더 예측해 ( pred + pred2 + 1 ) >> 1.', refs: [['7.13.2.7', DIRP, 19475, 'mrl_sec_index'], ['7.13.2.7', DIRP, 19480, 'combinedPred']] } },
          { id: 'use_dpcm_y', name: 'use_dpcm_y · dpcm_mode_y', where: '`read_intra_y_mode( )`', short: '무손실 DPCM과 방향',
            syntax: { text: '`Lossless`면 맨 먼저 `use_dpcm_y`, 1이면 `dpcm_mode_y`를 읽고 모드 목록 구문은 건너뛴다.', refs: [['5.20.5.5', YS, 7060, 'use_dpcm_y'], ['5.20.5.5', YS, 7065, 'dpcm_mode_y']] },
            semantics: { text: '1이면 루마 예측에 DPCM을 쓴다. `dpcm_mode_y`는 DPCM일 때 예측 방향을 정한다.', refs: [['6.19.5.5', YSS, 14489, 'use_dpcm_y'], ['6.19.5.5', YSS, 14491, 'dpcm_mode_y']] },
            process: { text: 'YMode = H_PRED(1) 또는 V_PRED(0), 역변환 뒤 잔차 누적.', refs: [['5.20.5.5', YS, 7069, 'YMode'], ['7.15.4', '2D inverse transform process', 23455, 'use_dpcm_y']] } },
          { id: 'use_dip', name: 'use_dip · dip_transpose · dip_mode', where: '`dip_mode_info( )`', short: 'DIP와 그 가중치 번호',
            syntax: { text: '`enable_dip`, YMode = DC_PRED, 팔레트 아님, 폭·높이 > 4, 면적 ≥ 128일 때 `use_dip`(S()). 1이면 `dip_transpose`(L(1)), `dip_mode`(S(), 6값).', refs: [['5.20.7.9', DIPS, 8299, 'use_dip'], ['5.20.7.9', DIPS, 8301, 'dip_transpose'], ['5.20.7.9', DIPS, 8295, 'enable_dip']] },
            semantics: { text: '`use_dip`은 데이터 기반 인트라 예측을 쓸 수 있는지, `dip_mode`·`dip_transpose`는 그 과정의 파라미터다.', refs: [['6.19.7.8', 'DIP mode info semantics', 14764, 'use_dip'], ['6.19.7.8', 'DIP mode info semantics', 14766, 'dip_transpose']] },
            process: { text: 'useDip이면 7.13.2.3(features → transform → resample). `dip_mode`는 Dip_Weights의 첫 번호, `dip_transpose`는 특징과 출력의 위·왼쪽을 바꾼다.', refs: [['7.13.2.1', GEN, 19221, 'useDip'], ['7.13.2.5', 'DIP transform process', 19332, 'dip_mode'], ['7.13.2.4', 'DIP features process', 19296, 'dip_transpose']] } }
        ] },
        { title: '크로마 — read_intra_uv_mode( ) · read_cfl_alphas( )', items: [
          { id: 'is_cfl', name: 'is_cfl', where: '`read_intra_uv_mode( )`', short: 'CFL 계열을 쓰는가',
            syntax: { text: 'DPCM이 아니고 cflAllowed 또는 `is_mhccp_allowed( )`면 S()로 읽는다.', refs: [['5.20.5.6', UVS, 7251, 'is_cfl'], ['5.20.5.6', UVS, 7250, 'cflAllowed']] },
            semantics: { text: '1이면 크로마에 CFL 예측을 쓴다.', refs: [['6.19.5.6', UVSS, 14531, 'is_cfl']] },
            process: { text: 'UVMode = UV_CFL_PRED, `read_cfl_alphas( )`를 부른다. 예측은 DC 예측 뒤 7.13.5.', refs: [['5.20.5.6', UVS, 7254, 'UV_CFL_PRED'], ['5.20.5.3', IFM, 6982, 'UV_CFL_PRED']] } },
          { id: 'uv_mode', name: 'uv_mode · uv_mode_idx', where: '`read_intra_uv_mode( )`', short: '크로마 모드 목록 번호',
            syntax: { text: 'CFL이 아니면 `uv_mode`(CHROMA_MODE_COUNT 8값), 7이면 `uv_mode_idx`(L(3), 5 이하)를 더한다.', refs: [['5.20.5.6', UVS, 7258, 'uv_mode'], ['5.20.5.6', UVS, 7260, 'uv_mode_idx']] },
            semantics: { text: '두 값으로 UVMode를 계산한다. `uv_mode_idx`는 5 이하여야 한다.', refs: [['6.19.5.6', UVSS, 14533, 'uv_mode'], ['6.19.5.6', UVSS, 14535, 'uv_mode_idx']] },
            process: { text: '`get_intra_uv_mode_set`: YMode가 방향 모드면 0번이 YMode, 나머지는 Default_Mode_List_Uv에서 YMode를 뺀 순서. CDF 문맥은 is_directional_mode( YMode ).', refs: [['5.20.5.6', UVS, 7284, 'is_directional_mode'], ['8.3.2', CDF, 26948, 'uv_mode']] } },
          { id: 'cfl_index', name: 'cfl_mhccp · cfl_index', where: '`read_cfl_alphas( )`', short: 'CFL 종류',
            syntax: { text: '`enable_cfl_intra` 0이면 `cfl_mhccp` = 1, MHCCP 허용이면 S()로 읽는다. `cfl_mhccp`면 CFL_MULTI, 아니면 `cfl_index`(2값) — CFL_EXPLICIT·CFL_DERIVED_ALPHA.', refs: [['5.20.7.32', CFLS, 10085, 'cfl_mhccp'], ['5.20.7.32', CFLS, 10092, 'cfl_index'], ['9.3', 'default_cfl_index_cdf.h', 466, 'Default_Cfl_Index_Cdf', 'av2tables']] },
            semantics: { text: 'CFL 파라미터를 어떻게 마련하는지 정한다: 0 CFL_EXPLICIT, 1 CFL_DERIVED_ALPHA, 2 CFL_MULTI.', refs: [['6.19.7.25', CFLSS, 15180, 'cfl_index']] },
            process: { text: 'CFL_MULTI면 MHCCP 과정, CFL_DERIVED_ALPHA면 implicitAlpha 유도, CFL_EXPLICIT면 `CflAlphaU`·`CflAlphaV` × 32.', refs: [['7.13.5', CFLP, 22442, 'CFL_MULTI'], ['7.13.5', CFLP, 22670, 'implicitAlpha']] } },
          { id: 'cfl_mh_dir', name: 'cfl_mh_dir', where: '`read_cfl_alphas( )`', short: 'MHCCP 방향',
            syntax: { text: 'CFL_MULTI일 때 S()로 읽는다(3값).', refs: [['5.20.7.32', CFLS, 10095, 'cfl_mh_dir'], ['9.3', 'default_cfl_mh_dir_cdf.h', 474, 'Default_Cfl_Mh_Dir_Cdf', 'av2tables']] },
            semantics: { text: 'MHCCP가 쓰는 방향을 나타낸다.', refs: [['6.19.7.25', CFLSS, 15190, 'cfl_mh_dir']] },
            process: { text: '0이면 같은 자리 루마, 1이면 한 행 위 루마, 2면 한 열 왼쪽 루마를 첫째 항으로 쓴다(예측과 파라미터 유도 모두).', refs: [['7.13.6', 'MHCCP process', 22712, 'cfl_mh_dir'], ['7.13.7', 'Derive multi param process', 22764, 'cfl_mh_dir']] } },
          { id: 'cfl_alpha_signs', name: 'cfl_alpha_signs · cfl_alpha_u · cfl_alpha_v', where: '`read_cfl_alphas( )`', short: '명시 alpha',
            syntax: { text: 'CFL_EXPLICIT일 때 `cfl_alpha_signs`(8값) 뒤 부호가 0이 아닌 성분만 `cfl_alpha_u`·`cfl_alpha_v`.', refs: [['5.20.7.32', CFLS, 10100, 'cfl_alpha_signs'], ['5.20.7.32', CFLS, 10104, 'cfl_alpha_u']] },
            semantics: { text: 'U·V alpha의 부호를 한 값에 묶고(둘 다 0인 조합은 DC 예측과 같아 금지), 크기는 절댓값 − 1이다. `CflAlphaU`·`CflAlphaV`는 부호 있는 alpha.', refs: [['6.19.7.25', CFLSS, 15192, 'cfl_alpha_signs'], ['6.19.7.25', CFLSS, 15217, 'cfl_alpha_u'], ['6.19.7.25', CFLSS, 15221, 'CflAlphaU']] },
            process: { text: 'alpha = CflAlphaU(V) × 32로 Round2Signed( alpha × ( L − lumaAvg ), 11 ).', refs: [['7.13.5', CFLP, 22671, 'CflAlphaU'], ['7.13.5', CFLP, 22681, 'alpha']] } }
        ] },
        { title: '시퀀스 헤더 — sequence_intra_config( )', items: [
          { id: 'enable_mrls', name: 'enable_mrls', where: '시퀀스 헤더', short: 'MRLS 켜기',
            syntax: { text: '`sequence_intra_config( )` 안 f(1).', refs: [['5.4.5', SIC, 1710, 'enable_mrls']] },
            semantics: { text: '1이면 MRLS를 쓸 수 있고 0이면 첫 참조 줄만 쓴다. MRLS는 방향 모드에만 쓰인다(Note).', refs: [['6.4.5', SICS, 11445, 'enable_mrls'], ['6.4.5', SICS, 11447, 'enable_mrls']] },
            process: { text: '`mrl_index`를 읽는 조건.', refs: [['5.20.5.5', YS, 7107, 'enable_mrls']] } },
          { id: 'enable_intra_edge_filter', name: 'enable_intra_edge_filter', where: '시퀀스 헤더', short: '가장자리 필터 켜기',
            syntax: { text: '`sequence_intra_config( )` 안 f(1).', refs: [['5.4.5', SIC, 1709, 'enable_intra_edge_filter']] },
            semantics: { text: '1이면 인트라 예측 참조 샘플의 가장자리 필터 과정을 켠다.', refs: [['6.4.5', SICS, 11443, 'enable_intra_edge_filter']] },
            process: { text: '방향 예측에서 MrlIndex 0일 때 가장자리·모서리 필터 조건.', refs: [['7.13.2.7', DIRP, 19424, 'enable_intra_edge_filter']] } },
          { id: 'enable_ibp', name: 'enable_ibp', where: '시퀀스 헤더', short: 'IBP 켜기',
            syntax: { text: '`sequence_intra_config( )` 안 f(1).', refs: [['5.4.5', SIC, 1718, 'enable_ibp']] },
            semantics: { text: '1이면 IBP를 켠다.', refs: [['6.4.5', SICS, 11461, 'enable_ibp']] },
            process: { text: 'applyIbp와 IBP DC 조건.', refs: [['7.13.2.7', DIRP, 19420, 'enable_ibp'], ['7.13.2.1', GEN, 19230, 'enable_ibp']] } },
          { id: 'enable_dip', name: 'enable_dip', where: '시퀀스 헤더', short: 'DIP 켜기',
            syntax: { text: '`sequence_intra_config( )` 안 f(1).', refs: [['5.4.5', SIC, 1708, 'enable_dip']] },
            semantics: { text: '1이면 `use_dip`이 있을 수 있다.', refs: [['6.4.5', SICS, 11441, 'enable_dip']] },
            process: { text: '`dip_mode_info( )`의 첫 조건.', refs: [['5.20.7.9', DIPS, 8295, 'enable_dip']] } },
          { id: 'enable_cfl_intra', name: 'enable_cfl_intra · enable_mhccp', where: '시퀀스 헤더', short: 'CFL·MHCCP 켜기',
            syntax: { text: '`sequence_intra_config( )` 안 각각 f(1). 사이에 `cfl_ds_filter_index`(f(2), 단색이면 0).', refs: [['5.4.5', SIC, 1711, 'enable_cfl_intra'], ['5.4.5', SIC, 1717, 'enable_mhccp']] },
            semantics: { text: 'CFL·MHCCP를 쓸 수 있는지. 실제 사용은 블록 크기·나무 종류·무손실 조건을 더 따진다(Note).', refs: [['6.4.5', SICS, 11449, 'enable_cfl_intra'], ['6.4.5', SICS, 11457, 'enable_mhccp']] },
            process: { text: 'cflAllowed·`is_mhccp_allowed( )`·`read_cfl_alphas( )`의 조건.', refs: [['5.20.5.6', UVS, 7240, 'enable_cfl_intra'], ['5.20.5.6', UVS, 7305, 'enable_mhccp']] } }
        ] },
        { title: '유도 변수', items: [
          { id: 'IntraJointMode', name: 'IntraJointMode', kind: 'var', where: '5.20.5.5', short: '결합 모드 0~60',
            derive: { text: '`get_intra_y_mode_set( modeIdx )`의 값. 인터 블록·IntraBC 블록은 DC_PRED, DPCM은 50 또는 22.', refs: [['5.20.5.5', YS, 7094, 'IntraJointMode'], ['5.20.7.6', 'Inter block mode info syntax', 7895, 'IntraJointMode'], ['5.20.5.5', YS, 7070, 'IntraJointMode']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['5.20.5.5', YS, 7093, 'modeDelta']] },
            process: { text: '블록 위치마다 `IntraJointModes`에 저장돼 다음 블록의 목록 유도(`get_joint_mode`)에 쓰인다.', refs: [['5.20.4.1', 'Decode block syntax', 6473, 'IntraJointModes'], ['5.20.5.5', YS, 7145, 'IntraJointModes']] } },
          { id: 'YMode', name: 'YMode · AngleDeltaY', kind: 'var', where: '5.20.5.5', short: '루마 모드와 각 보정',
            derive: { text: '결합 모드 < 5면 Reordered_Y_Mode[ 결합 모드 ]·0, 아니면 Reordered_Y_Mode[ ( 결합 − 5 ) / 7 + 5 ]·( ( 결합 − 5 ) % 7 ) − 3.', refs: [['5.20.5.5', YS, 7096, 'Reordered_Y_Mode'], ['5.20.5.5', YS, 7102, 'AngleDeltaY']] },
            semantics: { text: 'YMode는 인트라 예측 필터링의 방향, `AngleDeltaY`는 구문으로 계산한 최종 루마 각 보정(양·음수)이다.', refs: [['6.19.5.5', YSS, 14505, 'YMode'], ['6.19.5.5', YSS, 14523, 'AngleDeltaY']] },
            process: { text: '예측 과정 선택(방향·SMOOTH·DC·PAETH), pAngle, 크로마 목록, 변환 종류 선택.', refs: [['7.13.2.1', GEN, 19222, 'is_directional_mode'], ['7.13.2.7', DIRP, 19406, 'AngleDeltaY'], ['5.20.8.2', 'Transform type syntax', 10267, 'AngleDeltaY']] } },
          { id: 'pAngle', name: 'pAngle', kind: 'var', where: '7.13.2.7', short: '예측 각(도)',
            derive: { text: 'Mode_To_Angle[ mode ] + angleDelta × ANGLE_STEP + Mrl_Index_To_Delta[ MrlIndex ], 인트라 블록이면 `wide_angle_mapping`으로 바꾼다.', refs: [['7.13.2.7', DIRP, 19411, 'pAngle'], ['7.13.2.7', DIRP, 19415, 'wide_angle_mapping']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다. 90이 수직(V), 180이 수평(H)이다.', refs: [['7.13.2.8', SDP, 19651, 'pAngle']] },
            process: { text: '경우 나누기(< 90, 90~180, > 180), dx·dy(Dr_Intra_Derivative), 가장자리 필터 각, IBP 조건.', refs: [['7.13.2.8', SDP, 19569, 'pAngle'], ['7.13.2.7', DIRP, 19429, 'angleAbove'], ['7.13.2.7', DIRP, 19496, 'pAngle']] } },
          { id: 'MrlIndex', name: 'MrlIndex · aboveMrlIndex', kind: 'var', where: '7.13.2.1', short: '참조 줄',
            derive: { text: 'MrlIndex = 루마면 `mrl_index`, 크로마면 0. aboveMrlIndex = superblock 위 경계면 0, 아니면 MrlIndex.', refs: [['7.13.2.1', GEN, 19147, 'MrlIndex'], ['7.13.2.1', GEN, 19150, 'aboveMrlIndex']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['7.13.2.1', GEN, 19144, 'MrlIndex']] },
            process: { text: 'LeftCol[ i ] = 왼쪽 x − 1 − MrlIndex 열, AboveRow[ i ] = y − 1 − aboveMrlIndex 행. 방향 예측의 idx 식에도 들어간다.', refs: [['7.13.2.1', GEN, 19169, 'MrlIndex'], ['7.13.2.1', GEN, 19183, 'aboveMrlIndex'], ['7.13.2.8', SDP, 19572, 'mrlIndex']] } },
          { id: 'useIBP', name: 'applyIbp · useIBP', kind: 'var', where: '7.13.2.7', short: 'IBP 쓰는가',
            derive: { text: 'applyIbp = `enable_ibp` && not4x4. useIBP = applyIbp, angleDelta 짝수, 루마, pAngle < 90 또는 > 180, MrlIndex 0.', refs: [['7.13.2.7', DIRP, 19420, 'applyIbp'], ['7.13.2.7', DIRP, 19491, 'useIBP']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['7.13.2.7', DIRP, 19499, 'useIBP']] },
            process: { text: '1이면 secondAngle로 두 번째 예측을 만들어 섞는다. applyIbp는 가장자리 필터 범위·종류와 모서리 필터에도 쓰인다.', refs: [['7.13.2.7', DIRP, 19515, 'secondAngle'], ['7.13.2.7', DIRP, 19436, 'applyIbp']] } },
          { id: 'UVMode', name: 'UVMode · AngleDeltaUV', kind: 'var', where: '5.20.5.6', short: '크로마 모드',
            derive: { text: 'CFL이면 UV_CFL_PRED, DPCM이면 H·V_PRED, 그 밖은 `get_intra_uv_mode_set( uv_mode )`. AngleDeltaUV는 UVMode = YMode면 AngleDeltaY, 아니면 0.', refs: [['5.20.5.6', UVS, 7254, 'UVMode'], ['5.20.5.6', UVS, 7263, 'UVMode'], ['5.20.5.6', UVS, 7265, 'AngleDeltaUV']] },
            semantics: { text: 'UVMode는 YMode와 같은 뜻의 값에 UV_CFL_PRED가 더해진 크로마 모드, AngleDeltaUV는 uv_mode에서 계산하는 각 보정이다.', refs: [['6.19.5.6', UVSS, 14537, 'UVMode'], ['6.19.5.6', UVSS, 14556, 'AngleDeltaUV']] },
            process: { text: 'CFL이면 크로마를 먼저 DC로 예측한 뒤 7.13.5를 부른다.', refs: [['5.20.7.24', 'Transform block syntax', 9408, 'isCfl'], ['5.20.7.24', 'Transform block syntax', 9412, 'DC_PRED']] } },
          { id: 'multiParams', name: 'multiParams', kind: 'var', where: '7.13.7 · 7.13.8', short: 'MHCCP 파라미터 3개',
            derive: { text: '이웃 참조 영역에서 ata·b를 모아 정규화하고 가우스 소거로 푼 값. 참조가 없으면 ( 0, 0, 1 << MHCCP_BITS ).', refs: [['7.13.6', 'MHCCP process', 22701, 'multiParams'], ['7.13.7', 'Derive multi param process', 22803, 'count'], ['7.13.7', 'Derive multi param process', 22824, 'Gaussian elimination']] },
            semantics: { text: '최소제곱 의미에서 루마로 크로마를 예측할 가장 좋은 파라미터를 구하는 과정의 출력이다.', refs: [['7.13.7', 'Derive multi param process', 22750, 'least squares']] },
            process: { text: '샘플마다 Σ mul_fixed32_adapt( multiParams[ k ], vec[ k ], MHCCP_BITS ) → Clip1.', refs: [['7.13.6', 'MHCCP process', 22720, 'multiParams']] } }
        ] }
      ]
    },

    vvcmap: {
      lead: '행마다 AV2 조문과 VVC 조문을 맞대어 적었습니다. 근거 칩 머리의 이름(AV2·VVC·ECM)으로 어느 문서의 조문인지 구분합니다. 대응이 없으면 "대응 없음"으로 적었습니다.',
      vvcHref: '../vvc/intra.html',
      rows: [
        { aspect: '모드 체계와 개수', self: 'YMode 13개(DC, 방향 8, SMOOTH 3, PAETH). 방향 모드는 `AngleDeltaY` −3..+3을 더해 결합 모드 61개(비방향 5 + 방향 56)가 된다.', vvc: '67개: INTRA_PLANAR(0), INTRA_DC(1), 방향 2..66. 크로마 전용 CCLM 81..83.', anchor: 'vi-modes',
          refs: [['6.19.5.5', YSS, 14505, 'YMode'], ['5.20.5.5', YS, 7102, 'AngleDeltaY']], vvcRefs: [['8.4.2', V_LUMA, 15726, 'INTRA_ANGULAR66', 'vvc']] },
        { aspect: '비방향 모드', self: 'DC(위 + 왼쪽 평균, 근사 나눗셈), SMOOTH·SMOOTH_V·SMOOTH_H(tr·bl 선형 보간 + 가장자리 가중), PAETH(위·왼쪽·왼쪽 위 중 고르기).', vvc: 'INTRA_PLANAR(수평·수직 선형 보간 평균)와 INTRA_DC(직사각이면 긴 변만 평균) 둘뿐. PAETH 대응 없음.', anchor: 'vi-modes',
          refs: [['7.13.2.13', 'Smooth intra prediction process', 19881, 'predH'], ['7.13.2.2', 'Basic intra prediction process', 19253, 'base']], vvcRefs: [['8.4.5.2.11', 'Specification of INTRA_PLANAR intra prediction mode', 17564, 'predV', 'vvc'], ['8.4.5.2.12', 'Specification of INTRA_DC intra prediction mode', 17596, 'nTbW', 'vvc']] },
        { aspect: '각도 표현', self: '도 단위 pAngle(공칭 각 + 3° × delta + MRL 보정)을 Dr_Intra_Derivative(1/64 단위, 각 0~89)로 바꾼다. 위치는 idx·base, 분수는 ( idx >> 1 ) & 31.', vvc: '모드마다 intraPredAngle(1/32 단위 기울기, Table 24)과 invAngle. 위치는 iIdx, 분수는 iFact.', anchor: 'fig-dir',
          refs: [['7.13.2.7', DIRP, 19411, 'pAngle'], ['7.13.2.8', SDP, 19571, 'Dr_Intra_Derivative']], vvcRefs: [['8.4.5.2.13', V_T13, 17673, 'intraPredAngle', 'vvc'], ['8.4.5.2.13', V_T13, 18108, 'iIdx', 'vvc']] },
        { aspect: '보간 필터', self: '루마(IDIF)는 Dr_Interp_Filter 4탭(합 128) 한 벌, 크로마는 2탭 선형.', vvc: '루마는 fC(합 64)와 평활형 fG 두 벌 중 filterFlag로 고르고, 크로마는 2탭 선형.', anchor: 'vi-ref',
          refs: [['7.13.2.8', SDP, 19547, 'enableIdif'], ['7.13.2.8', SDP, 19582, 'Dr_Interp_Filter']], vvcRefs: [['8.4.5.2.13', V_T13, 18116, 'filterFlag', 'vvc'], ['8.4.5.2.13', V_T13, 18127, 'iFact', 'vvc']] },
        { aspect: '광각', self: '`wide_angle_mapping`: 가로세로 비 2·4·8·16에서 pAngle이 문턱(61·73·82·86°) 밖이면 180 + pAngle(D203 쪽) 또는 pAngle − 180(D45 쪽). 변환 종류 선택에도 쓴다.', vvc: '광각 재매핑: whRatio로 정한 범위의 모드를 + 65 또는 − 67로 바꿔 −14..−1, 67..80을 만든다.', anchor: 't-predModeIntra',
          refs: [['5.20.7.29', TT, 10010, 'WAIP_WH_RATIO_2_THRES'], ['5.20.7.29', TT, 10014, 'D203_PRED']], vvcRefs: [['8.4.5.2.7', V_WA, 17408, 'predModeIntra', 'vvc'], ['8.4.5.2.7', V_WA, 17416, 'predModeIntra', 'vvc']] },
        { aspect: '모드 신호', self: '왼쪽·위 이웃의 결합 모드, (면적 > 64면) 그 ±1..4, 기본 목록 순으로 61개 순서를 만들고 번호를 `y_mode_set`·`y_mode_index`·`y_mode_offset`·`y_second_mode`로 보낸다. PLANAR 전용 플래그는 없다.', vvc: 'MPM 5개(`candModeList`)와 PLANAR 플래그(`intra_luma_not_planar_flag`), 나머지 61개는 TB(cMax 60) remainder.', anchor: 'fig-mpm',
          refs: [['5.20.5.5', YS, 7161, 'get_joint_mode'], ['5.20.5.5', YS, 7175, 'Block_Width'], ['5.20.5.5', YS, 7080, 'y_mode_set']], vvcRefs: [['8.4.2', V_LUMA, 15759, 'candModeList', 'vvc'], ['7.3.11.5', V_CU, 7595, 'intra_luma_not_planar_flag', 'vvc']] },
        { aspect: '참조 샘플 필터링', self: '가장자리 필터: 5탭 커널 3종을 블록 w + h, 각 차이, 이웃 SMOOTH 여부로 세기 0~3에서 고른다. 모서리 필터(5·6·5). MrlIndex 0, pAngle ≠ 90·180일 때만.', vvc: '[1 2 1] 평활화를 refFilterFlag 모드(PLANAR와 intraPredAngle이 32의 배수인 방향 모드)·면적 > 32·refIdx 0에서만, 그 밖은 보간 필터 선택(fG/fC)으로.', anchor: 'vi-ref',
          refs: [['7.13.2.17', 'Intra edge filter strength selection process', 19969], ['7.13.2.18', 'Intra edge filter process', 20050, 'Intra_Edge_Kernel']], vvcRefs: [['8.4.5.2.10', 'Reference sample filtering process', 17514, 'filterFlag', 'vvc'], ['8.4.5.2.6', V_GEN, 17332, 'refFilterFlag', 'vvc']] },
        { aspect: '다중 참조 줄', self: 'MRLS `mrl_index` 0~3, 방향 모드만. 1·2번 줄은 각에 ±1°. superblock 위 경계에서는 위 줄만 0번으로. `mrl_sec_index`로 옆 줄 예측과 평균 가능. 가장자리 필터·IBP는 꺼진다.', vvc: 'MRL `intra_luma_ref_idx` 0~2. CTU 맨 위 줄 CU에서는 읽지 않음(0). refIdx ≠ 0이면 MPM에서만(PLANAR 불가)·ISP 불가·평활화·PDPC 없음.', anchor: 't-intra_luma_ref_idx',
          refs: [['5.20.5.5', YS, 7107, 'enable_mrls'], ['7.13.2.1', GEN, 19150, 'aboveMrlIndex'], ['7.13.2.7', DIRP, 19475, 'mrl_sec_index']], vvcRefs: [['7.3.11.5', V_CU, 7552, 'CtbSizeY', 'vvc'], ['7.3.11.5', V_CU, 7579, 'intra_luma_ref_idx', 'vvc']] },
        { aspect: '부분 분할 (ISP 대응)', self: 'ISP라는 별도 툴은 없다. 다만 인트라 블록도 변환 분할(`tx_do_partition`·`tx_partition_type` — HORZ·VERT·HORZ4·VERT4 등)을 읽고, 인트라 예측은 변환 블록마다 래스터 순서로 해 앞 블록의 복원 샘플을 다음 블록이 참조한다 — 2·4조각 수평·수직 순차 예측이라는 기능은 이것이 맡는다.', vvc: 'ISP: `intra_subpartitions_mode_flag`·`_split_flag`로 CU를 2·4개 서브파티션으로 나눠 같은 모드로 차례로 예측·복원.', anchor: 'fig-isp',
          refs: [['5.20.6.2', 'Block TX size syntax', 7550, 'read_tx_size'], ['5.20.6.3', 'Read TX partition syntax', 7579, 'tx_partition_type'], ['7.13.2.1', GEN, 19027, 'raster scan']], vvcRefs: [['7.4.12.5', V_CUS, 14205, 'intra_subpartitions_mode_flag', 'vvc'], ['8.4.5.1', V_BLK, 16170, 'NumIntraSubPartitions', 'vvc']] },
        { aspect: '행렬·데이터 기반 예측', self: 'DIP: DC_PRED 블록에서 `use_dip`. 특징 11개(왼쪽 위 1 + 위 5 + 왼쪽 5 평균) × Dip_Weights[ 6 ][ 64 ][ 11 ] → 8×8 → 재표본화. `dip_transpose`, 모드 6개는 크기와 무관.', vvc: 'MIP: `intra_mip_flag`. 경계를 2·4개로 평균 축소 → 크기 등급(mipSizeId)별 행렬(모드 16·8·6개) → 4×4 또는 8×8 → 업샘플. `intra_mip_transposed_flag`.', anchor: 'vi-mip',
          refs: [['7.13.2.4', 'DIP features process', 19292, 'AboveRow'], ['7.13.2.5', 'DIP transform process', 19332, 'Dip_Weights'], ['7.13.2.6', 'DIP resample process', 19357, 'upx']], vvcRefs: [['8.4.5.2.2', V_MIP, 16238, 'mipSizeId', 'vvc'], ['8.4.5.2.2', V_MIP, 16313, 'mWeight', 'vvc'], ['8.4.5.2.5', 'MIP prediction upsampling process', 17266, 'upHor', 'vvc']] },
        { aspect: '위치 의존 보정 (PDPC 대응)', self: 'PDPC라는 툴은 없다. 기능상 대응은 IBP: 방향 예측을 반대 방향(± 180°) 예측과 위치별 가중치로 섞고, DC는 IBP DC 과정이 위 h/4행·왼쪽 w/4열을 가장자리 샘플과 섞는다. 루마만, AngleDelta 짝수, MrlIndex 0.', vvc: 'PDPC: PLANAR·DC·18 이하·50 이상 모드 예측을 위·왼쪽 참조와 32 >> ( ( 좌표 << 1 ) >> nScale ) 가중치로 섞는다. 방향 모드는 식상 같은 방향선의 반대쪽 참조(mainRef·sideRef)를 쓴다. refIdx 0, 크로마도.', anchor: 'vi-pdpc',
          refs: [['7.13.2.7', DIRP, 19491, 'useIBP'], ['7.13.2.7', DIRP, 19506, 'secondAngle'], ['7.13.2.12', 'IBP DC process', 19823, 'Ibp_Weights']], vvcRefs: [['8.4.5.2.15', V_PDPC, 18531, 'dXInt', 'vvc'], ['8.4.5.2.15', V_PDPC, 18565, 'refL', 'vvc'], ['8.4.5.2.6', V_GEN, 17358, 'refIdx', 'vvc']] },
        { aspect: '크로마 선형 모델', self: 'CFL: 크로마 = DC 예측 + alpha × ( 다운샘플 루마 − 이웃 루마 평균 ). alpha는 명시(부호·크기 구문) 또는 이웃 표본의 공분산·분산 비로 유도.', vvc: 'CCLM: 크로마 = ( ( 다운샘플 루마 × a ) >> k ) + b. a·b는 이웃 4개 표본의 작은 둘·큰 둘 평균 두 점으로 늘 유도(구문으로 보내지 않음), 이웃 쪽을 고르는 3모드.', anchor: 'fig-cclm',
          refs: [['7.13.5', CFLP, 22681, 'scaledLuma'], ['7.13.5', CFLP, 22628, 'der']], vvcRefs: [['8.4.5.2.14', V_CCLM, 18468, 'pDsY', 'vvc'], ['8.4.5.2.14', V_CCLM, 18420, 'maxY', 'vvc']] },
        { aspect: '다중 가설·회귀형 크로마', self: 'MHCCP: 항 3개(루마 또는 방향 이웃 루마, 루마²/2^BitDepth, 중간값 상수)의 선형 결합. 파라미터는 이웃에서 최소제곱(가우스 소거).', vvc: '대응 없음. ECM의 CCCM은 공간 5탭 + 비선형 항 P = ( C × C + midVal ) >> bitDepth + 바이어스(중간값)의 필터를 MSE 최소로 푸는 같은 계열이다(ECM 헤딩·본문 수준 대조).',
          refs: [['7.13.6', 'MHCCP process', 22717, 'vec'], ['7.13.7', 'Derive multi param process', 22750, 'least squares']], vvcRefs: [['4.1.5.1', 'Convolutional filter', 1037, 'midVal', 'ecm'], ['4.1.5.1', 'Convolutional filter', 1043, 'bias', 'ecm'], ['4.1.5.2', 'Calculation of filter coefficients', 1057, 'minimising', 'ecm']] },
        { aspect: 'DPCM 계열', self: 'DPCM: 무손실 블록만. 모드 H·V 고정, 역변환(무손실 IDTX면 그대로) 뒤 Residual을 그 방향으로 누적.', vvc: 'BDPCM: `MaxTsSize` 이하 블록, 변환 생략(transform skip 추론), 스케일링 과정에서 dz를 방향대로 누적. 무손실에 한정하지 않는다.', anchor: 'vi-bdpcm',
          refs: [['5.20.5.5', YS, 7059, 'Lossless'], ['7.15.4', '2D inverse transform process', 23455, 'useDpcm']], vvcRefs: [['7.3.11.5', V_CU, 7508, 'MaxTsSize', 'vvc'], ['8.7.3', 'Scaling process for transform coefficients', 25943, 'BdpcmFlag', 'vvc']] },
        { aspect: '화면 내용 툴 위치', self: '팔레트는 Y 평면만(DC_PRED 블록의 `has_palette_y`), IntraBC는 `use_intrabc` = 1이면 is_inter = 1로 블록 벡터 복사.', vvc: '팔레트는 루마·크로마 모두(`pred_mode_plt_flag`), IBC는 별도 예측 모드 MODE_IBC.', anchor: 'vi-scc',
          refs: [['5.20.8.1', 'Palette mode info syntax', 10130, 'YMode'], ['5.20.5.3', IFM, 6967, 'is_inter']], vvcRefs: [['8.4.1', 'General decoding process for coding units coded in intra prediction mode', 15692, 'pred_mode_plt_flag', 'vvc'], ['7.4.12.5', V_CUS, 14155, 'pred_mode_ibc_flag', 'vvc']] }
      ]
    },

    quiz: [
      { q: '8×16 루마 변환 블록, YMode D45_PRED, `AngleDeltaY` −3, `mrl_index` 0이다. 예측에 쓰는 pAngle과 참조 배열은?',
        a: 'pAngle = 45 + ( −3 × 3 ) + 0 = 36. h = 2w이고 36 < WAIP_WH_RATIO_2_THRES(61)이라 `wide_angle_mapping`이 180 + 36 = 216으로 바꾼다. 180보다 크므로 LeftCol을 쓰고 dy = Dr_Intra_Derivative[ 270 − 216 ] = Dr_Intra_Derivative[ 54 ] = 44다.',
        refs: [['7.13.2.7', DIRP, 19411, 'pAngle'], ['5.20.7.29', TT, 10010, 'WAIP_WH_RATIO_2_THRES'], ['7.13.2.8', SDP, 19632, 'Dr_Intra_Derivative'], ['9.2', 'dr_intra_derivative.h', 9871, 'Dr_Intra_Derivative', 'av2tables']] },
      { q: '16×8 루마 블록, D67_PRED + 1(pAngle 70), `mrl_index` 0에서 (행 i 3, 열 j 2) 샘플의 base와 shift는?',
        a: 'pAngle < 90이라 dx = Dr_Intra_Derivative[ 70 ] = 20, idx = ( 3 + 1 + 0 ) × 20 = 80, base = ( 80 >> 6 ) + 2 = 3, shift = ( 80 >> 1 ) & 0x1F = 8. 루마라 AboveRow[ 2..5 ]에 Dr_Interp_Filter[ 8 ] = ( −10, 109, 37, −8 )을 곱한다.',
        refs: [['7.13.2.8', SDP, 19571, 'Dr_Intra_Derivative'], ['7.13.2.8', SDP, 19573, 'base'], ['7.13.2.8', SDP, 19574, 'shift'], ['7.13.2.8', SDP, 19582, 'Dr_Interp_Filter']] },
      { q: 'V_PRED, `mrl_index` 2인 루마 블록의 pAngle은? 그 블록에 가장자리 필터와 IBP가 걸리는가?',
        a: 'pAngle = 90 + 0 + Mrl_Index_To_Delta[ 2 ] = 90 − 1 = 89. 가장자리 필터는 MrlIndex가 0일 때만, IBP(useIBP)도 MrlIndex 0이 조건이라 둘 다 걸리지 않는다.',
        refs: [['7.13.2.7', DIRP, 19486, 'Mrl_Index_To_Delta'], ['7.13.2.7', DIRP, 19424, 'MrlIndex'], ['7.13.2.7', DIRP, 19497, 'MrlIndex']] },
      { q: '16×16 블록의 왼쪽 이웃 결합 모드가 22(V_PRED + 0), 위 이웃이 10(D45_PRED + 2)이다. modeIdx 5·6·7은 어떤 결합 모드인가?',
        a: '0~4는 비방향 5개다. 블록이 BLOCK_8X8 이상이라 왼쪽(dir 0)부터 이웃을 넣어 5 → 22, 6 → 10. 면적 256 > 64라 이어서 첫 이웃의 −1(방향 순번 16 → 결합 21)이 7번이다.',
        refs: [['5.20.5.5', YS, 7151, 'NON_DIRECTIONAL_MODES_COUNT'], ['5.20.5.5', YS, 7161, 'get_joint_mode'], ['5.20.5.5', YS, 7179, 'dirModes']] },
      { q: 'DIP를 쓸 수 있는 블록의 조건과, DIP 블록의 YMode는?',
        a: '`enable_dip`가 1이고, YMode가 DC_PRED, 팔레트 크기 0, 블록 폭·높이 모두 4 초과, 폭 × 높이 ≥ 128일 때 `use_dip`을 읽는다. 따라서 DIP 블록의 YMode는 DC_PRED다.',
        refs: [['5.20.7.9', DIPS, 8296, 'YMode'], ['5.20.7.9', DIPS, 8297, 'Block_Width']] },
      { q: '크로마 32×8 변환 블록에서 위·왼쪽이 모두 가용할 때 CFL_DERIVED_ALPHA가 쓰는 이웃 표본 위치는?',
        a: 'w > h × 2(32 > 16)라 numLeft = 0, numAbove = NUM_REF_SAM_CFL = 8. step = 32 / 8 = 4라 위 줄 i = 2, 6, 10, …, 30의 8곳이다.',
        refs: [['7.13.5', CFLP, 22571, 'w'], ['7.13.5', CFLP, 22588, 'numAbove'], ['7.13.5', CFLP, 22598, 'step']] }
    ]
  };
})();
