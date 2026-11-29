/* VVC 인트라 예측 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름을 넣는다. */
(function () {
  'use strict';
  var T13 = 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes';
  var T14 = 'Specification of INTRA_LT_CCLM, INTRA_L_CCLM and INTRA_T_CCLM intra prediction mode';
  var CU = 'Coding unit syntax', CUS = 'Coding unit semantics', LUMA = 'Derivation process for luma intra prediction mode';
  var CHR = 'Derivation process for chroma intra prediction mode', GEN = 'General intra sample prediction', BLK = 'General decoding process for intra blocks';
  var MIP = 'Matrix-based intra sample prediction', PDPC = 'Position-dependent intra prediction sample filtering process';
  var SPS = 'Sequence parameter set RBSP syntax', SPSS = 'Sequence parameter set RBSP semantics', WA = 'Wide angle intra prediction mode mapping process';
  var BIN = 'General';

  window.CARD = {
    stage: 'intra',
    codecLabel: 'VVC',
    docLabel: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)',
    docOrg: 'JVET',
    docs: {
      ecm: { label: 'ECM', role: 'ECM 절', title: 'JVET-AP2025-v1 (Algorithm description of Enhanced Compression Model 20, 2026-06-19)', org: 'JVET' }
    },

    overview: {
      lead: '인트라 CU 하나를 복호할 때 툴이 끼는 자리를 위에서 아래로 정리했습니다. ⤷ 표시는 갈래(조건부로 끼어드는 툴)입니다.',
      labels: { splits: '하는 일', level: '신호·조건', syntax: '구문 요소' },
      chain: [
        { name: '루마 모드 결정', ko: 'IntraPredModeY', mini: 'mpm', splits: '`intra_mip_flag`가 1이면 MIP 모드 번호를 그대로 쓰고, 아니면 왼쪽·위 이웃으로 만든 MPM 목록(`candModeList` 5개)에서 고르거나 나머지 61개 중 하나를 `intra_luma_mpm_remainder`로 받는다. PLANAR는 `intra_luma_not_planar_flag`가 따로 맡는다.',
          level: '`coding_unit( )` (켜기는 SPS)', syntax: ['intra_mip_flag', 'intra_luma_ref_idx', 'intra_subpartitions_mode_flag', 'intra_luma_mpm_flag', 'intra_luma_not_planar_flag', 'intra_luma_mpm_idx', 'intra_luma_mpm_remainder'],
          refs: [['8.4.1', 'General decoding process for coding units coded in intra prediction mode', 15672, 'IntraMipFlag'], ['8.4.2', LUMA, 15706]] },
        { name: 'BDPCM', branch: true, mini: 'bdpcm', splits: '`intra_bdpcm_luma_flag`가 1이면 모드를 읽지 않고 방향 플래그로 INTRA_ANGULAR18(수평) 또는 50(수직)으로 정한다. 변환은 생략되고 잔차를 그 방향으로 누적한다.',
          level: '`coding_unit( )`, 블록 크기 ≤ `MaxTsSize`', syntax: ['intra_bdpcm_luma_flag', 'intra_bdpcm_luma_dir_flag'],
          refs: [['8.4.2', LUMA, 15735, 'BdpcmFlag'], ['8.7.3', 'Scaling process for transform coefficients', 25943, 'BdpcmFlag']] },
        { name: '참조 샘플 준비', ko: '줄 선택 → 가용성 → 대체 → 평활화', mini: ['mrl', 'subst', 'smooth'], splits: '`refIdx`(MRL) 줄에서 위 refW + 왼쪽 refH + 모서리 샘플을 모으고, 쓸 수 없는 샘플은 대체 과정으로 채운 뒤, 조건이 맞으면 [1 2 1] 필터로 평활화한다.',
          level: '복호 과정 (MRL 줄은 `intra_luma_ref_idx`)', syntax: ['intra_luma_ref_idx'],
          refs: [['8.4.5.2.8', 'Reference sample availability marking process', 17424], ['8.4.5.2.9', 'Reference sample substitution process', 17462], ['8.4.5.2.10', 'Reference sample filtering process', 17490]] },
        { name: '예측 생성', ko: 'PLANAR · DC · 방향 · MIP', mini: ['wide', 'planar', 'dc', 'angular', 'mip'], splits: '정사각이 아닌 블록이면 먼저 광각 재매핑으로 모드를 바꾸고, 모드에 따라 PLANAR·DC·방향(각도 표 + 4탭 보간) 예측을 만든다. MIP 블록은 축소한 경계에 행렬을 곱해 만든다.',
          level: '복호 과정', syntax: ['intra_mip_mode', 'intra_mip_transposed_flag'],
          refs: [['8.4.5.2.7', WA, 17372], ['8.4.5.2.13', T13, 17606], ['8.4.5.2.2', MIP, 16220]] },
        { name: 'ISP', branch: true, mini: 'isp', splits: '루마 CU를 2개 또는 4개 서브파티션(변환 블록)으로 수평·수직으로 나눠, 같은 모드로 차례로 예측·복원한다. 앞 서브파티션의 복원 샘플이 다음 예측의 참조가 된다.',
          level: '`coding_unit( )` (`intra_luma_ref_idx` = 0일 때만)', syntax: ['intra_subpartitions_mode_flag', 'intra_subpartitions_split_flag'],
          refs: [['7.4.12.5', CUS, 14228, 'NumIntraSubPartitions'], ['8.4.5.1', BLK, 16156, 'nW']] },
        { name: '후처리 — PDPC', ko: '위치 의존 보정', mini: 'pdpc', splits: 'PLANAR·DC·18 이하·50 이상 모드에서 예측 샘플을 위·왼쪽 참조와 위치에 따라 줄어드는 가중치로 섞는다. refIdx가 0이고 블록이 4×4 이상, BDPCM이 아닐 때만.',
          level: '복호 과정 (구문 없음)', syntax: [],
          refs: [['8.4.5.2.6', GEN, 17354, 'refW'], ['8.4.5.2.15', PDPC, 18472]] },
        { name: '크로마 모드와 예측', ko: 'IntraPredModeC · CCLM', mini: 'cclm', splits: '`intra_chroma_pred_mode`(0~3 고정 모드, 4는 루마 모드를 따르는 DM) 또는 `cclm_mode_flag`·`cclm_mode_idx`(CCLM 3종)로 크로마 모드를 정한다. CCLM은 복원 루마를 다운샘플해 a·루마 + b로 예측하며 a·b는 이웃 샘플로 복호기가 구한다.',
          level: '`coding_unit( )` (CCLM 가능 여부는 `CclmEnabled`)', syntax: ['intra_chroma_pred_mode', 'cclm_mode_flag', 'cclm_mode_idx', 'intra_bdpcm_chroma_flag'],
          refs: [['8.4.3', CHR, 15863], ['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16043], ['8.4.5.2.14', T14, 18183]] }
      ],
      after: '팔레트(palette)와 IBC는 인트라 예측 과정(8.4.5.2)이 아니라 각자의 복호 과정을 쓰는 "화면 내용 툴"이라 이 카드에서는 위치만 짚습니다(아래 표 "화면 내용 툴의 자리").'
    },

    figure: {
      lead: '방향 모드는 계산을 규격과 대조할 수 있게 값을 바꿔 보는 그림으로, MIP·PDPC·크로마·BDPCM은 아래 표로 정리했습니다.',
      notes: [
        { text: '`intra_luma_ref_idx`는 TR(cMax 2)로 0~2이고 `IntraLumaRefLineIdx`에 그대로 들어가 탐색기의 `refIdx` 0·1·2가 바로 옆 줄·두 번째 줄·세 번째 줄이 됩니다. CU가 CTU의 맨 위 줄에 붙어 있으면(y0 % `CtbSizeY` = 0) 읽지 않고 0입니다.',
          refs: [['9.3.3.1', BIN, 38037, 'intra_luma_ref_idx'], ['7.4.12.5', CUS, 14203, 'IntraLumaRefLineIdx'], ['7.3.11.5', CU, 7552, 'CtbSizeY']] },
        { text: '방향은 모두 93가지(모드 −14..80에서 0·1 제외)입니다. 광각 모드 −14..−1과 67..80은 신호되지 않고 정사각이 아닌 블록에서 재매핑으로만 생깁니다.',
          refs: [['8.4.5.2.13', T13, 17669, 'wide-angle'], ['8.4.5.2.7', WA, 17406, 'predModeIntra']] },
        { text: '탐색기의 각도 표(Table 24)와 보간 계수(Table 25)는 규격 표를 그대로 옮겼고, 크로마는 4탭 대신 iFact로 2탭 선형 보간을 합니다.',
          refs: [['8.4.5.2.13', T13, 17673, 'intraPredAngle'], ['8.4.5.2.13', T13, 17696, 'fG'], ['8.4.5.2.13', T13, 18127, 'iFact']] }
      ],
      tables: [
        { id: 'vi-modes', title: '모드 체계 — 번호와 이름',
          columns: ['모드 번호', '이름', '쓰임'],
          rows: [
            { cells: ['0', 'INTRA_PLANAR', '위·왼쪽 참조의 수평·수직 선형 보간 평균. `intra_luma_not_planar_flag` = 0으로 신호한다.'], refs: [['8.4.2', LUMA, 15724, 'INTRA_PLANAR'], ['8.4.5.2.11', 'Specification of INTRA_PLANAR intra prediction mode', 17564, 'predV']] },
            { cells: ['1', 'INTRA_DC', '위·왼쪽 참조 평균. 직사각 블록은 긴 변만 평균한다.'], refs: [['8.4.5.2.12', 'Specification of INTRA_DC intra prediction mode', 17594, 'nTbW']] },
            { cells: ['2..66', 'INTRA_ANGULAR2..66', '방향 예측. 18이 수평(각 0), 50이 수직(각 0), 2·34·66이 대각(각 ±32). 34 이상은 위쪽 줄, 34 미만은 왼쪽 열이 주 참조다.'], refs: [['8.4.5.2.13', T13, 17673, 'intraPredAngle'], ['8.4.5.2.13', T13, 18083, 'predModeIntra']] },
            { cells: ['−14..−1, 67..80', '(광각)', '정사각이 아닌 블록에서 신호된 모드를 + 65 또는 − 67로 바꿔 얻는다. 각도는 Table 24에 있다.'], refs: [['8.4.5.2.7', WA, 17408, 'predModeIntra'], ['8.4.5.2.7', WA, 17416, 'predModeIntra']] },
            { cells: ['81..83', 'INTRA_LT_CCLM, INTRA_L_CCLM, INTRA_T_CCLM', '크로마에만 쓰는 교차 성분 모드.'], refs: [['8.4.2', LUMA, 15727, 'INTRA_LT_CCLM']] },
            { cells: ['`intra_mip_mode`', '(MIP 모드)', 'MIP 블록의 `IntraPredModeY`는 `intra_mip_mode` 값이며 행렬 선택에 쓰인다. 블록 크기별 개수는 아래 MIP 표.'], refs: [['8.4.1', 'General decoding process for coding units coded in intra prediction mode', 15672, 'intra_mip_mode']] }
          ] },
        { id: 'vi-ref', title: '참조 샘플 준비 — 범위·대체·평활화·보간 필터',
          columns: ['단계', '규칙'],
          rows: [
            { cells: ['범위', '`refIdx` 줄에서 refW + refH + 1 + 2 × refIdx개 샘플(왼쪽 열 x = −1 − refIdx, 위 줄 y = −1 − refIdx). ISP가 아니면 refW = 2 × nTbW, refH = 2 × nTbH, ISP 루마는 refW = nCbW + nTbW.'], refs: [['8.4.5.2.8', 'Reference sample availability marking process', 17440, 'refIdx'], ['8.4.5.2.6', GEN, 17314, 'refW'], ['8.4.5.2.6', GEN, 17320, 'refW']] },
            { cells: ['가용성', '루프 필터 전 복원 샘플을 쓰며, 6.4.4 이웃 가용성이 FALSE인 자리는 "not available"로 표시한다.'], refs: [['8.4.5.2.8', 'Reference sample availability marking process', 17454, 'availableN']] },
            { cells: ['대체', '모두 불가면 전부 1 << ( BitDepth − 1 ). 일부만 불가면 왼쪽 맨 아래(refUnfilt[ −1 − refIdx ][ refH − 1 ])부터 위로, 다시 위 줄을 오른쪽으로 훑어 첫 가용 샘플로 시작점을 채우고, 나머지 빈 자리는 바로 앞 샘플을 복사한다.'], refs: [['8.4.5.2.9', 'Reference sample substitution process', 17478, 'BitDepth'], ['8.4.5.2.9', 'Reference sample substitution process', 17482, 'refUnfilt']] },
            { cells: ['평활화 [1 2 1]', 'refIdx 0, nTbW × nTbH > 32, 루마, ISP 아님, `refFilterFlag` 1(PLANAR와 intraPredAngle이 32의 배수인 방향 모드: 0, −14, −12, −10, −6, 2, 34, 66, 72, 76, 78, 80)이 모두 참일 때. 양 끝 샘플은 그대로 둔다.'], refs: [['8.4.5.2.6', GEN, 17332, 'refFilterFlag'], ['8.4.5.2.10', 'Reference sample filtering process', 17514, 'filterFlag'], ['8.4.5.2.10', 'Reference sample filtering process', 17536, 'refUnfilt']] },
            { cells: ['보간 필터 (루마 방향)', '`refFilterFlag` 1, refIdx ≠ 0, ISP 중 하나면 fC. 아니면 minDistVerHor = Min( |모드 − 50|, |모드 − 18| )가 intraHorVerDistThres[ nTbS ](nTbS 2~6: 24, 14, 2, 0, 0)보다 크면 fG(평활 계수), 아니면 fC.'], refs: [['8.4.5.2.13', T13, 17638, 'filterFlag'], ['8.4.5.2.13', T13, 17648, 'minDistVerHor'], ['8.4.5.2.13', T13, 17663, 'intraHorVerDistThres']] }
          ] },
        { id: 'vi-mip', title: 'MIP — 블록 크기별 규칙과 흐름',
          lead: '입력: 위 nTbW개·왼쪽 nTbH개 참조(줄 0, 평활화 없음) → 평균으로 줄인 경계 → 행렬 곱 → 클리핑·전치 → 업샘플 → 출력 nTbW × nTbH.',
          columns: ['mipSizeId', '블록', 'boundarySize · inSize · predSize', '모드 수 (intra_mip_mode)'],
          rows: [
            { cells: ['0', '4×4', '2 · 4 · 4', '16 (TB, cMax 15)'], refs: [['8.4.5.2.2', MIP, 16238, 'mipSizeId'], ['8.4.5.2.2', MIP, 16248, 'mipSizeId'], ['9.3.3.1', BIN, 38034, 'cbWidth']] },
            { cells: ['1', '한 변이 4이거나 8×8', '4 · 8 · 4', '8 (cMax 7)'], refs: [['8.4.5.2.2', MIP, 16240, 'mipSizeId']] },
            { cells: ['2', '그 밖(최대 64×64)', '4 · 7 · 8', '6 (cMax 5)'], refs: [['8.4.5.2.2', MIP, 16260, 'inSize']] },
            { cells: ['경계 축소', 'bDwn = nTbS / boundarySize개씩 반올림 평균', '`intra_mip_transposed_flag`가 1이면 왼쪽을 앞에, 위를 뒤에 놓는다.', '—'], refs: [['8.4.5.2.3', 'MIP boundary sample downsampling process', 16350, 'bDwn'], ['8.4.5.2.2', MIP, 16286, 'isTransposed']] },
            { cells: ['행렬 곱', 'mWeight(mipSizeId, 모드로 고름) × 입력 p, + pTemp[ 0 ]', '그 뒤 Clip1, 전치 플래그면 predSize × predSize를 전치', '—'], refs: [['8.4.5.2.2', MIP, 16313, 'mWeight'], ['8.4.5.2.2', MIP, 16322, 'predTemp']] },
            { cells: ['업샘플', 'upHor = nTbW / predSize, upVer = nTbH / predSize', '수평 → 수직 순 선형 보간, 블록 밖 첫 값은 위·왼쪽 참조', '—'], refs: [['8.4.5.2.5', 'MIP prediction upsampling process', 17266, 'upHor']] },
            { cells: ['크로마', '4:4:4 단일 나무에서 크로마가 DM(`intra_chroma_pred_mode` 4)이고 루마가 MIP면 `MipChromaDirectFlag` = 1', '크로마도 같은 MIP 모드로 MIP 예측', '—'], refs: [['8.4.3', CHR, 15879, 'MipChromaDirectFlag'], ['8.4.5.2.1', 'General', 16216, 'MipChromaDirectFlag']] }
          ] },
        { id: 'vi-pdpc', title: 'PDPC — 적용 조건과 가중치',
          columns: ['모드', 'nScale', '섞는 참조와 가중치'],
          rows: [
            { cells: ['PLANAR · DC', '( Log2( nTbW ) + Log2( nTbH ) − 2 ) >> 2', 'refL = p[ −1 ][ y ], refT = p[ x ][ −1 ], wT = 32 >> ( ( y << 1 ) >> nScale ), wL = 32 >> ( ( x << 1 ) >> nScale )'], refs: [['8.4.5.2.15', PDPC, 18498, 'nScale'], ['8.4.5.2.15', PDPC, 18513, 'wT']] },
            { cells: ['18 · 50', '위와 같음', '참조 − 모서리 + 예측값을 18은 위(wT)로, 50은 왼쪽(wL)으로만 섞는다.'], refs: [['8.4.5.2.15', PDPC, 18519, 'refL'], ['8.4.5.2.15', PDPC, 18523, 'wT']] },
            { cells: ['18 미만 (광각 포함)', 'Min( 2, Log2( nTbW ) − Floor( Log2( 3 × invAngle − 2 ) ) + 8 )', 'y < 3 << nScale인 행만 mainRef[ x + dXInt[ y ] ](위 줄)을 wT로 섞는다. nScale < 0이면 보정 없음.'], refs: [['8.4.5.2.15', PDPC, 18496, 'nScale'], ['8.4.5.2.15', PDPC, 18531, 'dXInt'], ['8.4.5.2.15', PDPC, 18538, 'refT']] },
            { cells: ['50 초과 (광각 포함)', 'Min( 2, Log2( nTbH ) − Floor( Log2( 3 × invAngle − 2 ) ) + 8 )', 'x < 3 << nScale인 열만 sideRef[ y + dYInt[ x ] ](왼쪽 열)을 wL로 섞는다.'], refs: [['8.4.5.2.15', PDPC, 18494, 'nScale'], ['8.4.5.2.15', PDPC, 18548, 'dYInt'], ['8.4.5.2.15', PDPC, 18553, 'refL']] },
            { cells: ['적용 조건', '—', 'nTbW ≥ 4, nTbH ≥ 4, refIdx 0, BDPCM 아님, 모드가 위 네 줄 중 하나(19..49와 CCLM은 제외). MIP 블록은 일반 인트라 과정을 거치지 않아 해당 없음.'], refs: [['8.4.5.2.6', GEN, 17356, 'nTbW'], ['8.4.5.2.6', GEN, 17370, 'INTRA_LT_CCLM'], ['8.4.5.2.1', 'General', 16218, 'predSamples']] }
          ] },
        { id: 'vi-chroma', title: '크로마 — 모드 유도와 CCLM',
          columns: ['장치', '내용'],
          rows: [
            { cells: ['`intra_chroma_pred_mode` 0~3', '각각 0(PLANAR)·50·18·1(DC). 그 값이 대응 루마 모드와 같으면 66으로 바꾼다(Table 20).'], refs: [['8.4.3', CHR, 15919, 'lumaIntraPredMode']] },
            { cells: ['`intra_chroma_pred_mode` 4 (DM)', '대응 루마 모드(lumaIntraPredMode)를 그대로 쓴다. 대응 루마는 CU 가운데(xCb + cbWidth / 2, yCb + cbHeight / 2)의 모드이며, 거기가 MIP면 PLANAR(4:4:4 단일 나무면 −1), IBC·팔레트면 DC.'], refs: [['8.4.3', CHR, 15901, 'IntraMipFlag'], ['8.4.3', CHR, 15907, 'MODE_IBC']] },
            { cells: ['`cclm_mode_flag` · `cclm_mode_idx`', '1이면 idx 0·1·2가 81·82·83(LT·L·T). `CclmEnabled`일 때만 읽는다.'], refs: [['7.3.11.5', CU, 7673, 'CclmEnabled'], ['8.4.3', CHR, 15917, 'cclm_mode_flag']] },
            { cells: ['4:2:2', 'Table 20으로 얻은 모드를 Table 21로 다시 바꾼다.'], refs: [['8.4.3', CHR, 16029, 'sps_chroma_format_idc']] },
            { cells: ['`CclmEnabled`', '`sps_cclm_enabled_flag` 0이면 0. dual tree가 아니거나, I 슬라이스가 아니거나, CTU < 64면 1. dual tree I 슬라이스에서는 64×64 영역의 크로마·루마 분할 모양으로 정한다(예: 64×64 루마 CU가 ISP면 0).'], refs: [['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16055, 'sps_cclm_enabled_flag'], ['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16059, 'sps_qtbtt_dual_tree_intra_flag'], ['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16091, 'IntraSubPartitionsModeFlag']] },
            { cells: ['CCLM 과정', '① 위·왼쪽 가용성과 모드로 이웃 수(numSampT·numSampL)를 정하고 ② 2~4개 위치를 고른다(그림의 계산기). ③ 같은 자리 루마를 크로마 형식에 맞춰 다운샘플(4:2:0은 `sps_chroma_vertical_collocated_flag`에 따라 5탭 또는 6탭). ④ 루마로 작은 둘·큰 둘을 갈라 평균한 두 점으로 a·b·k를 구하고 ⑤ predSamples = Clip1( ( ( pDsY × a ) >> k ) + b ).'], refs: [['8.4.5.2.14', T14, 18311, 'sps_chroma_vertical_collocated_flag'], ['8.4.5.2.14', T14, 18420, 'maxY'], ['8.4.5.2.14', T14, 18456, 'divSigTable'], ['8.4.5.2.14', T14, 18468, 'pDsY']] }
          ] },
        { id: 'vi-bdpcm', title: 'BDPCM — 모드 고정과 잔차 누적',
          columns: ['자리', '하는 일'],
          rows: [
            { cells: ['신호 조건', '`sps_bdpcm_enabled_flag` 1이고 CU 폭·높이 ≤ `MaxTsSize`(= 1 << ( `sps_log2_transform_skip_max_size_minus2` + 2 ))일 때 `intra_bdpcm_luma_flag`. 크로마는 크로마 크기로 따로 `intra_bdpcm_chroma_flag`.'], refs: [['7.3.11.5', CU, 7507, 'sps_bdpcm_enabled_flag'], ['7.4.3.4', SPSS, 11412, 'MaxTsSize'], ['7.3.11.5', CU, 7652, 'MaxTsSize']] },
            { cells: ['모드', '방향 플래그 0이면 INTRA_ANGULAR18(수평), 1이면 INTRA_ANGULAR50(수직). MIP·MRL·ISP·MPM 구문은 읽지 않는다.'], refs: [['8.4.2', LUMA, 15735, 'BdpcmDir'], ['7.3.11.5', CU, 7516, 'intra_bdpcm_luma_flag']] },
            { cells: ['변환', '`transform_skip_flag`를 1로 추론한다.'], refs: [['7.4.12.10', 'Transform unit semantics', 14937, 'BdpcmFlag']] },
            { cells: ['잔차 누적', '스케일링 과정에서 dz를 방향대로 앞 값에 더해 누적한다(수평: dz[ x − 1 ][ y ] + dz[ x ][ y ]).'], refs: [['8.7.3', 'Scaling process for transform coefficients', 25943, 'BdpcmFlag']] },
            { cells: ['다른 툴', 'PDPC를 하지 않고, 두 쪽 모두 BDPCM인 경계는 디블로킹 bS를 0으로 둔다.'], refs: [['8.4.5.2.6', GEN, 17360, 'BdpcmFlag'], ['8.8.3.5', 'Derivation process of boundary filtering strength', 28986, 'intra_bdpcm_luma_flag']] }
          ] },
        { id: 'vi-scc', title: '화면 내용 툴의 자리 — 팔레트 · IBC',
          lead: '두 툴은 인트라 예측 과정(8.4.5.2)을 쓰지 않으므로 이 카드에서는 어디서 갈라지는지만 짚습니다.',
          columns: ['툴', '갈라지는 곳', '복호 과정'],
          rows: [
            { cells: ['팔레트', 'MODE_INTRA CU에서 `pred_mode_plt_flag` = 1(`sps_palette_enabled_flag`) → `palette_coding( )`', '8.4.1이 루마·크로마를 8.4.5.3 팔레트 복호로 보낸다.'], refs: [['7.3.11.5', CU, 7473, 'pred_mode_plt_flag'], ['8.4.1', 'General decoding process for coding units coded in intra prediction mode', 15666, 'pred_mode_plt_flag'], ['8.4.5.3', 'Decoding process for palette mode', 18568]] },
            { cells: ['IBC', '`pred_mode_ibc_flag` = 1이면 MODE_IBC — 인트라가 아닌 별도 예측 모드', '8.6 블록 벡터로 같은 그림의 복원 영역을 복사한다.'], refs: [['7.4.12.5', CUS, 14155, 'pred_mode_ibc_flag'], ['8.6.1', 'General decoding process for coding units coded in IBC prediction mode', 25321]] }
          ] }
      ]
    },

    trace: {
      lead: '인트라 단계의 구문 요소와 유도 변수입니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건, ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호·파싱 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-intra_luma_ref_idx`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      groups: [
        { title: '루마 — coding_unit( )', items: [
          { id: 'intra_mip_flag', name: 'intra_mip_flag', where: '`coding_unit( )`', short: 'MIP를 쓰는가',
            syntax: { text: '팔레트·BDPCM이 아닌 인트라 CU에서 `sps_mip_enabled_flag`가 1일 때 있다(ae(v)). 1이면 `intra_mip_transposed_flag`·`intra_mip_mode`가 뒤따르고 MRL·ISP·MPM 구문은 읽지 않는다.', refs: [['7.3.11.5', CU, 7532, 'intra_mip_flag'], ['7.3.11.5', CU, 7528, 'sps_mip_enabled_flag']] },
            semantics: { text: '1이면 루마 예측 종류가 행렬 기반 인트라 예측이다. 없으면 0. DUAL_TREE_CHROMA가 아니면 `IntraMipFlag`에 담긴다.', refs: [['7.4.12.5', CUS, 14189, 'intra_mip_flag'], ['7.4.12.5', CUS, 14193, 'IntraMipFlag']] },
            process: { text: '`IntraPredModeY` = `intra_mip_mode`, 예측은 8.4.5.2.2. 이웃 CU의 MPM 후보로 쓰일 때는 PLANAR로 본다.', refs: [['8.4.1', 'General decoding process for coding units coded in intra prediction mode', 15672, 'IntraMipFlag'], ['8.4.5.2.1', 'General', 16216, 'IntraMipFlag'], ['8.4.2', LUMA, 15753, 'IntraMipFlag']] } },
          { id: 'intra_mip_transposed_flag', name: 'intra_mip_transposed_flag', where: '`coding_unit( )`', short: 'MIP 입력·출력 전치',
            syntax: { text: '`intra_mip_flag`가 1일 때 있다. 이진화 FL(cMax 1).', refs: [['7.3.11.5', CU, 7540, 'intra_mip_transposed_flag'], ['9.3.3.1', BIN, 38027, 'intra_mip_transposed_flag']] },
            semantics: { text: 'MIP 모드의 입력 벡터를 전치하는지를 나타낸다.', refs: [['7.4.12.5', CUS, 14195, 'intra_mip_transposed_flag']] },
            process: { text: '`isTransposed`로 들어가, 1이면 축소 경계를 왼쪽 → 위 순으로 놓고 행렬 곱 결과(predSize × predSize)를 전치한다.', refs: [['8.4.5.2.2', MIP, 16256, 'isTransposed'], ['8.4.5.2.2', MIP, 16320, 'isTransposed']] } },
          { id: 'intra_mip_mode', name: 'intra_mip_mode', where: '`coding_unit( )`', short: 'MIP 행렬 번호',
            syntax: { text: '`intra_mip_flag`가 1일 때 있다. 이진화 TB, cMax는 4×4면 15, 한 변이 4이거나 8×8이면 7, 그 밖은 5.', refs: [['7.3.11.5', CU, 7544, 'intra_mip_mode'], ['9.3.3.1', BIN, 38034, 'cbWidth']] },
            semantics: { text: '루마의 행렬 기반 인트라 예측 모드를 나타낸다.', refs: [['7.4.12.5', CUS, 14197, 'intra_mip_mode']] },
            process: { text: 'modeId가 되어 mipSizeId와 함께 가중 행렬 mWeight를 고른다(8.4.5.2.4).', refs: [['8.4.5.2.2', MIP, 16305, 'modeId'], ['8.4.5.2.4', 'MIP weight matrix derivation process', 16354]] } },
          { id: 'intra_luma_ref_idx', name: 'intra_luma_ref_idx', where: '`coding_unit( )`', short: 'MRL 참조 줄 0~2',
            syntax: { text: 'MIP가 아니고 `sps_mrl_enabled_flag`가 1이며 CU가 CTU 맨 위 줄이 아닐 때(y0 % `CtbSizeY` > 0) 있다. 이진화 TR(cMax 2).', refs: [['7.3.11.5', CU, 7556, 'intra_luma_ref_idx'], ['7.3.11.5', CU, 7552, 'sps_mrl_enabled_flag'], ['9.3.3.1', BIN, 38037, 'intra_luma_ref_idx']] },
            semantics: { text: '인트라 예측 참조 줄 번호. 없으면 0. `IntraLumaRefLineIdx`에 그대로 담긴다.', refs: [['7.4.12.5', CUS, 14199, 'intra_luma_ref_idx'], ['7.4.12.5', CUS, 14203, 'IntraLumaRefLineIdx']] },
            process: { text: '0이 아니면 ISP·`intra_luma_mpm_flag`·`intra_luma_not_planar_flag`를 읽지 않는다(둘은 1로 추론 — PLANAR 불가, MPM에서만). 예측에서는 refIdx로 쓰여 참조 줄 위치와 iIdx를 바꾸고, 평활화·fG·PDPC를 끈다.', refs: [['7.3.11.5', CU, 7579, 'intra_luma_ref_idx'], ['8.4.5.2.6', GEN, 17326, 'IntraLumaRefLineIdx'], ['8.4.5.2.13', T13, 18108, 'refIdx']] } },
          { id: 'intra_subpartitions_mode_flag', name: 'intra_subpartitions_mode_flag', where: '`coding_unit( )`', short: 'ISP를 쓰는가',
            syntax: { text: '`sps_isp_enabled_flag` 1, `intra_luma_ref_idx` 0, CU 폭·높이 ≤ `MaxTbSizeY`, 폭 × 높이 > `MinTbSizeY` × `MinTbSizeY`(16), `cu_act_enabled_flag` 0일 때 있다.', refs: [['7.3.11.5', CU, 7567, 'intra_subpartitions_mode_flag'], ['7.3.11.5', CU, 7560, 'sps_isp_enabled_flag'], ['7.3.11.5', CU, 7562, 'MinTbSizeY']] },
            semantics: { text: '1이면 현재 인트라 CU를 `NumIntraSubPartitions`개 변환 블록 서브파티션으로 나눈다. 없으면 0.', refs: [['7.4.12.5', CUS, 14205, 'intra_subpartitions_mode_flag']] },
            process: { text: '`IntraSubPartitionsModeFlag`에 담겨 `IntraSubPartitionsSplitType`(1 + split flag)을 정한다. `intra_luma_not_planar_flag`의 문맥(ctxInc = !이 플래그)에도 쓰인다.', refs: [['7.4.12.5', CUS, 14217, 'intra_subpartitions_split_flag'], ['9.3.4.2.1', 'General', 39330, 'intra_subpartitions_mode_flag']] } },
          { id: 'intra_subpartitions_split_flag', name: 'intra_subpartitions_split_flag', where: '`coding_unit( )`', short: 'ISP 방향 (0 수평, 1 수직)',
            syntax: { text: '`intra_subpartitions_mode_flag`가 1일 때 조건 없이 있다.', refs: [['7.3.11.5', CU, 7575, 'intra_subpartitions_split_flag']] },
            semantics: { text: '서브파티션 분할이 수평인지 수직인지 나타낸다. `IntraSubPartitionsSplitType` = 1 + 이 값(1 ISP_HOR_SPLIT, 2 ISP_VER_SPLIT).', refs: [['7.4.12.5', CUS, 14211, 'intra_subpartitions_split_flag'], ['7.4.12.5', CUS, 14226, 'ISP_VER_SPLIT']] },
            process: { text: '8.4.5.1에서 nW·nH(서브파티션 크기)와 xPartInc·yPartInc를 정한다.', refs: [['8.4.5.1', BLK, 16156, 'nW'], ['8.4.5.1', BLK, 16162, 'xPartInc']] } },
          { id: 'intra_luma_mpm_flag', name: 'intra_luma_mpm_flag', where: '`coding_unit( )`', short: 'MPM 목록에서 고르는가',
            syntax: { text: '`intra_luma_ref_idx`가 0일 때만 있다.', refs: [['7.3.11.5', CU, 7583, 'intra_luma_mpm_flag'], ['7.3.11.5', CU, 7579, 'intra_luma_ref_idx']] },
            semantics: { text: '`intra_luma_not_planar_flag`·`intra_luma_mpm_idx`·`intra_luma_mpm_remainder`와 함께 루마 모드를 정한다. 1이면 이웃 인트라 CU로부터 모드를 추론한다(8.4.2). 없으면 1.', refs: [['7.4.12.5', CUS, 14240, 'intra_luma_mpm_flag'], ['7.4.12.5', CUS, 14242, 'intra_luma_mpm_flag']] },
            process: { text: '1이면 PLANAR 또는 `candModeList[ intra_luma_mpm_idx ]`, 0이면 remainder로 모드를 구한다.', refs: [['8.4.2', LUMA, 15845, 'intra_luma_mpm_flag']] } },
          { id: 'intra_luma_not_planar_flag', name: 'intra_luma_not_planar_flag', where: '`coding_unit( )`', short: 'PLANAR가 아닌가',
            syntax: { text: '`intra_luma_mpm_flag`가 1이고 `intra_luma_ref_idx`가 0일 때 있다.', refs: [['7.3.11.5', CU, 7595, 'intra_luma_not_planar_flag'], ['7.3.11.5', CU, 7591, 'intra_luma_ref_idx']] },
            semantics: { text: '루마 모드를 정하는 구문 중 하나. 없으면 1.', refs: [['7.4.12.5', CUS, 14244, 'intra_luma_not_planar_flag']] },
            process: { text: '0이면 `IntraPredModeY` = INTRA_PLANAR(목록 유도 없이). CABAC ctxInc = !`intra_subpartitions_mode_flag`.', refs: [['8.4.2', LUMA, 15733, 'intra_luma_not_planar_flag'], ['9.3.4.2.1', 'General', 39329, 'intra_luma_not_planar_flag']] } },
          { id: 'intra_luma_mpm_idx', name: 'intra_luma_mpm_idx', where: '`coding_unit( )`', short: 'MPM 목록 번호 0~4',
            syntax: { text: '`intra_luma_not_planar_flag`가 1일 때 있다. 이진화 TR(cMax 4).', refs: [['7.3.11.5', CU, 7603, 'intra_luma_mpm_idx'], ['9.3.3.1', BIN, 38062, 'intra_luma_mpm_idx']] },
            semantics: { text: '루마 모드를 정하는 구문 중 하나(목록 안 번호).', refs: [['7.4.12.5', CUS, 14240, 'intra_luma_mpm_idx']] },
            process: { text: '`IntraPredModeY` = `candModeList[ intra_luma_mpm_idx ]`.', refs: [['8.4.2', LUMA, 15845, 'intra_luma_mpm_idx']] } },
          { id: 'intra_luma_mpm_remainder', name: 'intra_luma_mpm_remainder', where: '`coding_unit( )`', short: '목록 밖 61개 중 번호',
            syntax: { text: '`intra_luma_mpm_flag`가 0일 때 있다. 이진화 TB(cMax 60).', refs: [['7.3.11.5', CU, 7611, 'intra_luma_mpm_remainder'], ['9.3.3.1', BIN, 38067, 'intra_luma_mpm_remainder']] },
            semantics: { text: '루마 모드를 정하는 구문 중 하나(목록과 PLANAR를 뺀 나머지 안 번호).', refs: [['7.4.12.5', CUS, 14240, 'intra_luma_mpm_remainder']] },
            process: { text: '목록을 오름차순 정렬하고, remainder + 1에서 시작해 정렬 후보 이상일 때마다 1을 더한다.', refs: [['8.4.2', LUMA, 15849, 'candModeList'], ['8.4.2', LUMA, 15855, 'intra_luma_mpm_remainder'], ['8.4.2', LUMA, 15859, 'candModeList']] } },
          { id: 'intra_bdpcm_luma_flag', name: 'intra_bdpcm_luma_flag', where: '`coding_unit( )`', short: '루마 BDPCM (+ 방향 플래그)',
            syntax: { text: '팔레트가 아니고 `sps_bdpcm_enabled_flag` 1, CU 폭·높이 ≤ `MaxTsSize`일 때 있다. 1이면 `intra_bdpcm_luma_dir_flag`를 읽고 MIP·MRL·ISP·MPM 구문은 읽지 않는다.', refs: [['7.3.11.5', CU, 7512, 'intra_bdpcm_luma_flag'], ['7.3.11.5', CU, 7507, 'sps_bdpcm_enabled_flag'], ['7.3.11.5', CU, 7520, 'intra_bdpcm_luma_dir_flag']] },
            semantics: { text: '1이면 현재 루마 블록에 BDPCM을 적용한다 — 변환을 생략하고 모드는 방향 플래그(0 수평, 1 수직)가 정한다. 없으면 0. `BdpcmFlag`·`BdpcmDir`에 담긴다.', refs: [['7.4.12.5', CUS, 14179, 'intra_bdpcm_luma_flag'], ['7.4.12.5', CUS, 14185, 'intra_bdpcm_luma_dir_flag']] },
            process: { text: '모드 18 또는 50, `transform_skip_flag` 1 추론, 스케일링 과정에서 잔차 누적.', refs: [['8.4.2', LUMA, 15735, 'BdpcmFlag'], ['8.7.3', 'Scaling process for transform coefficients', 25943, 'BdpcmFlag']] } }
        ] },
        { title: '크로마 — coding_unit( )', items: [
          { id: 'intra_chroma_pred_mode', name: 'intra_chroma_pred_mode', where: '`coding_unit( )`', short: '크로마 모드 0~4 (4 = DM)',
            syntax: { text: '크로마 BDPCM이 아니고 `cclm_mode_flag`가 0(또는 CCLM 불가)일 때 있다. 이진화는 9.3.3.8의 전용 규칙.', refs: [['7.3.11.5', CU, 7693, 'intra_chroma_pred_mode'], ['9.3.3.1', BIN, 38092, 'intra_chroma_pred_mode']] },
            semantics: { text: '크로마 인트라 예측 모드를 나타낸다. 없으면 0.', refs: [['7.4.12.5', CUS, 14262, 'intra_chroma_pred_mode']] },
            process: { text: 'Table 20으로 lumaIntraPredMode와 함께 `IntraPredModeC`를 정한다(4:2:2면 Table 21로 한 번 더).', refs: [['8.4.3', CHR, 15917, 'intra_chroma_pred_mode'], ['8.4.3', CHR, 16029, 'sps_chroma_format_idc']] } },
          { id: 'cclm_mode_flag', name: 'cclm_mode_flag', where: '`coding_unit( )`', short: 'CCLM을 쓰는가',
            syntax: { text: '`CclmEnabled`일 때 있다(8.4.4로 유도).', refs: [['7.3.11.5', CU, 7677, 'cclm_mode_flag'], ['7.4.12.5', CUS, 14129, 'CclmEnabled']] },
            semantics: { text: '1이면 INTRA_LT_CCLM·INTRA_L_CCLM·INTRA_T_CCLM 중 하나를 쓴다. 없으면 0.', refs: [['7.4.12.5', CUS, 14256, 'cclm_mode_flag']] },
            process: { text: 'Table 20에서 `cclm_mode_idx`와 함께 81~83을 정한다.', refs: [['8.4.3', CHR, 15917, 'cclm_mode_flag']] } },
          { id: 'cclm_mode_idx', name: 'cclm_mode_idx', where: '`coding_unit( )`', short: 'LT·L·T 중 무엇',
            syntax: { text: '`cclm_mode_flag`가 1일 때 있다. 이진화 TR(cMax 2).', refs: [['7.3.11.5', CU, 7685, 'cclm_mode_idx'], ['9.3.3.1', BIN, 38087, 'cclm_mode_idx']] },
            semantics: { text: 'INTRA_LT_CCLM·INTRA_L_CCLM·INTRA_T_CCLM 중 무엇을 쓰는지 나타낸다.', refs: [['7.4.12.5', CUS, 14260, 'cclm_mode_idx']] },
            process: { text: '0·1·2 → `IntraPredModeC` 81·82·83 → 8.4.5.2.14.', refs: [['8.4.3', CHR, 15917, 'cclm_mode_idx'], ['8.4.5.2.6', GEN, 17350, 'INTRA_LT_CCLM']] } },
          { id: 'intra_bdpcm_chroma_flag', name: 'intra_bdpcm_chroma_flag', where: '`coding_unit( )`', short: '크로마 BDPCM (+ 방향 플래그)',
            syntax: { text: '`cu_act_enabled_flag` 0, 크로마 폭·높이 ≤ `MaxTsSize`, `sps_bdpcm_enabled_flag` 1일 때 있다. 1이면 `intra_bdpcm_chroma_dir_flag`를 읽고 CCLM·크로마 모드 구문은 읽지 않는다.', refs: [['7.3.11.5', CU, 7657, 'intra_bdpcm_chroma_flag'], ['7.3.11.5', CU, 7652, 'MaxTsSize']] },
            semantics: { text: '1이면 크로마 블록에 BDPCM을 적용한다. 없으면 0. `BdpcmFlag`·`BdpcmDir`(cIdx 1·2)에 담긴다.', refs: [['7.4.12.5', CUS, 14246, 'intra_bdpcm_chroma_flag'], ['7.4.12.5', CUS, 14254, 'BdpcmDir']] },
            process: { text: '`IntraPredModeC`를 18 또는 50으로 정한다.', refs: [['8.4.3', CHR, 15915, 'BdpcmFlag']] } }
        ] },
        { title: 'SPS — 툴 켜기', items: [
          { id: 'sps_mrl_enabled_flag', name: 'sps_mrl_enabled_flag', where: 'SPS', short: 'MRL 켜기',
            syntax: { text: '`seq_parameter_set_rbsp( )` 안, 조건 없이 있다(u(1)).', refs: [['7.3.2.4', SPS, 3531, 'sps_mrl_enabled_flag']] },
            semantics: { text: '1이면 이 CLVS에서 다중 참조 줄 인트라 예측을 쓸 수 있다.', refs: [['7.4.3.4', SPSS, 11557, 'sps_mrl_enabled_flag']] },
            process: { text: '`intra_luma_ref_idx`를 읽는 조건.', refs: [['7.3.11.5', CU, 7552, 'sps_mrl_enabled_flag']] } },
          { id: 'sps_isp_enabled_flag', name: 'sps_isp_enabled_flag', where: 'SPS', short: 'ISP 켜기',
            syntax: { text: '`seq_parameter_set_rbsp( )` 안, 조건 없이 있다(u(1)).', refs: [['7.3.2.4', SPS, 3527, 'sps_isp_enabled_flag']] },
            semantics: { text: '1이면 이 CLVS에서 서브파티션 인트라 예측을 쓸 수 있다.', refs: [['7.4.3.4', SPSS, 11555, 'sps_isp_enabled_flag']] },
            process: { text: '`intra_subpartitions_mode_flag`를 읽는 조건.', refs: [['7.3.11.5', CU, 7560, 'sps_isp_enabled_flag']] } },
          { id: 'sps_mip_enabled_flag', name: 'sps_mip_enabled_flag', where: 'SPS', short: 'MIP 켜기',
            syntax: { text: '`seq_parameter_set_rbsp( )` 안, 조건 없이 있다(u(1)).', refs: [['7.3.2.4', SPS, 3535, 'sps_mip_enabled_flag']] },
            semantics: { text: '1이면 이 CLVS에서 행렬 기반 인트라 예측을 쓸 수 있다.', refs: [['7.4.3.4', SPSS, 11559, 'sps_mip_enabled_flag']] },
            process: { text: '`intra_mip_flag`를 읽는 조건.', refs: [['7.3.11.5', CU, 7528, 'sps_mip_enabled_flag']] } },
          { id: 'sps_cclm_enabled_flag', name: 'sps_cclm_enabled_flag', where: 'SPS', short: 'CCLM 켜기',
            syntax: { text: '`sps_chroma_format_idc` ≠ 0일 때 있다(u(1)).', refs: [['7.3.2.4', SPS, 3543, 'sps_cclm_enabled_flag'], ['7.3.2.4', SPS, 3539, 'sps_chroma_format_idc']] },
            semantics: { text: '1이면 이 CLVS에서 루마 → 크로마 교차 성분 선형 모델 예측을 쓸 수 있다. 없으면 0.', refs: [['7.4.3.4', SPSS, 11561, 'sps_cclm_enabled_flag']] },
            process: { text: '0이면 `CclmEnabled` = 0.', refs: [['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16055, 'sps_cclm_enabled_flag']] } },
          { id: 'sps_bdpcm_enabled_flag', name: 'sps_bdpcm_enabled_flag', where: 'SPS', short: 'BDPCM 켜기',
            syntax: { text: '`sps_transform_skip_enabled_flag`가 1일 때 있다(u(1)).', refs: [['7.3.2.4', SPS, 3234, 'sps_bdpcm_enabled_flag'], ['7.3.2.4', SPS, 3226, 'sps_transform_skip_enabled_flag']] },
            semantics: { text: '1이면 인트라 CU의 구문에 `intra_bdpcm_luma_flag`·`intra_bdpcm_chroma_flag`가 있을 수 있다. 없으면 0.', refs: [['7.4.3.4', SPSS, 11414, 'sps_bdpcm_enabled_flag']] },
            process: { text: '두 BDPCM 플래그를 읽는 조건.', refs: [['7.3.11.5', CU, 7507, 'sps_bdpcm_enabled_flag']] } }
        ] },
        { title: '유도 변수', items: [
          { id: 'IntraPredModeY', name: 'IntraPredModeY', kind: 'var', where: '8.4.2', short: '루마 인트라 모드',
            derive: { text: 'MIP면 `intra_mip_mode`. 아니면 not_planar 0 → PLANAR, BDPCM → 18·50, 그 밖은 MPM 목록 또는 remainder(8.4.2). Table 19: 0 PLANAR, 1 DC, 2..66 방향.', refs: [['8.4.1', 'General decoding process for coding units coded in intra prediction mode', 15672, 'IntraPredModeY'], ['8.4.2', LUMA, 15718, 'IntraPredModeY']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다. CU 전체 위치에 같은 값이 저장된다.', refs: [['8.4.2', LUMA, 15861, 'IntraPredModeY']] },
            process: { text: 'predModeIntra로 8.4.5.1에 들어가고, 이웃 CU의 MPM 후보, 크로마 DM, LFNST 변환 세트 선택에 쓰인다.', refs: [['8.4.1', 'General decoding process for coding units coded in intra prediction mode', 15676, 'IntraPredModeY'], ['8.4.2', LUMA, 15757, 'IntraPredModeY'], ['8.7.4.1', 'General', 26071, 'IntraPredModeY']] } },
          { id: 'candModeList', name: 'candModeList', kind: 'var', where: '8.4.2', short: 'MPM 목록 5개',
            derive: { text: '왼쪽 이웃 A(xCb − 1, yCb + cbHeight − 1)와 위 이웃 B(xCb + cbWidth − 1, yCb − 1)의 모드로 경우를 나눠 5개를 만든다(그림의 계산기).', refs: [['8.4.2', LUMA, 15739, 'xNbA'], ['8.4.2', LUMA, 15759, 'candModeList']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다. PLANAR는 들어가지 않는다.', refs: [['8.4.2', LUMA, 15833, 'candModeList']] },
            process: { text: 'mpm_idx로 고르거나, 정렬해 remainder 해석에 쓴다.', refs: [['8.4.2', LUMA, 15845, 'candModeList'], ['8.4.2', LUMA, 15849, 'candModeList']] } },
          { id: 'candIntraPredModeX', name: 'candIntraPredModeX', kind: 'var', where: '8.4.2', short: '이웃 A·B의 후보 모드',
            derive: { text: '이웃이 가용하지 않거나, MODE_INTRA가 아니거나, MIP이거나, B가 현재 CTU 위쪽 행에 있으면 PLANAR, 아니면 이웃의 `IntraPredModeY`.', refs: [['8.4.2', LUMA, 15747, 'candIntraPredModeX'], ['8.4.2', LUMA, 15755, 'CtbLog2SizeY'], ['8.4.2', LUMA, 15757, 'candIntraPredModeX']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['8.4.2', LUMA, 15745, 'candIntraPredModeX']] },
            process: { text: '`candModeList` 유도의 입력.', refs: [['8.4.2', LUMA, 15761, 'candIntraPredModeB']] } },
          { id: 'IntraPredModeC', name: 'IntraPredModeC', kind: 'var', where: '8.4.3', short: '크로마 인트라 모드',
            derive: { text: '`MipChromaDirectFlag`면 루마 모드, ACT면 lumaIntraPredMode, 크로마 BDPCM이면 18·50, 그 밖은 Table 20(4:2:2면 Table 21 추가).', refs: [['8.4.3', CHR, 15893, 'MipChromaDirectFlag'], ['8.4.3', CHR, 15913, 'lumaIntraPredMode'], ['8.4.3', CHR, 15917, 'IntraPredModeC']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['8.4.3', CHR, 15875, 'IntraPredModeC']] },
            process: { text: '크로마 predModeIntra로 8.4.5.1에 들어간다.', refs: [['8.4.1', 'General decoding process for coding units coded in intra prediction mode', 15702, 'IntraPredModeC']] } },
          { id: 'IntraLumaRefLineIdx', name: 'IntraLumaRefLineIdx · refIdx', kind: 'var', where: '7.4.12.5 · 8.4.5.2.6', short: '참조 줄 번호',
            derive: { text: '`IntraLumaRefLineIdx` = `intra_luma_ref_idx`. 예측 과정의 refIdx = 루마면 이 값, 크로마면 0.', refs: [['7.4.12.5', CUS, 14203, 'IntraLumaRefLineIdx'], ['8.4.5.2.6', GEN, 17326, 'refIdx']] },
            semantics: { text: '인트라 예측 참조 줄 번호(0이 블록 바로 옆 줄).', refs: [['7.4.12.5', CUS, 14199, 'intra_luma_ref_idx']] },
            process: { text: '참조 샘플 범위(x = −1 − refIdx, y = −1 − refIdx), 방향 예측의 iIdx, DC 평균 줄, 평활화·fG·PDPC 조건.', refs: [['8.4.5.2.8', 'Reference sample availability marking process', 17440, 'refIdx'], ['8.4.5.2.13', T13, 18108, 'refIdx'], ['8.4.5.2.12', 'Specification of INTRA_DC intra prediction mode', 17581, 'refIdx']] } },
          { id: 'NumIntraSubPartitions', name: 'IntraSubPartitionsSplitType · NumIntraSubPartitions', kind: 'var', where: '7.4.12.5', short: 'ISP 방향과 개수',
            derive: { text: 'SplitType = mode flag 0이면 0(ISP_NO_SPLIT), 아니면 1 + split flag. 개수는 NO_SPLIT이면 1, 4×8·8×4면 2, 그 밖은 4.', refs: [['7.4.12.5', CUS, 14215, 'IntraSubPartitionsSplitType'], ['7.4.12.5', CUS, 14228, 'NumIntraSubPartitions'], ['7.4.12.5', CUS, 14238, 'NumIntraSubPartitions']] },
            semantics: { text: '인트라 루마 CU를 나누는 변환 블록 서브파티션의 수와 방향.', refs: [['7.4.12.5', CUS, 14213, 'IntraSubPartitionsSplitType']] },
            process: { text: '8.4.5.1의 서브파티션 반복, refW·refH(nCbW + nTbW), 광각 판정 크기(nCbW·nCbH), 평활화·fG 끄기.', refs: [['8.4.5.1', BLK, 16170, 'NumIntraSubPartitions'], ['8.4.5.2.6', GEN, 17318, 'IntraSubPartitionsSplitType'], ['8.4.5.2.7', WA, 17398, 'IntraSubPartitionsSplitType']] } },
          { id: 'predModeIntra', name: 'predModeIntra · whRatio', kind: 'var', where: '8.4.5.2.7', short: '광각 재매핑 뒤 모드',
            derive: { text: 'whRatio = Abs( Log2( nW ) − Log2( nH ) ). nW > nH이고 2 ≤ 모드 < (whRatio > 1 ? 8 + 2 × whRatio : 8)이면 + 65, nH > nW이고 (whRatio > 1 ? 60 − 2 × whRatio : 60) < 모드 ≤ 66이면 − 67. nW·nH는 ISP 루마면 CU 크기.', refs: [['8.4.5.2.7', WA, 17404, 'whRatio'], ['8.4.5.2.7', WA, 17414, 'whRatio'], ['8.4.5.2.7', WA, 17422, 'whRatio']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['8.4.5.2.7', WA, 17388, 'predModeIntra']] },
            process: { text: '바뀐 모드로 refFilterFlag, 각도(intraPredAngle), PDPC 경우를 정한다.', refs: [['8.4.5.2.6', GEN, 17328, 'predModeIntra'], ['8.4.5.2.6', GEN, 17332, 'refFilterFlag']] } },
          { id: 'intraPredAngle', name: 'intraPredAngle · invAngle', kind: 'var', where: '8.4.5.2.13', short: '각도 파라미터',
            derive: { text: 'intraPredAngle은 Table 24(모드 −14..80, 1/32 샘플 단위). invAngle = Round( 512 × 32 / intraPredAngle )(각이 0이 아닐 때).', refs: [['8.4.5.2.13', T13, 17673, 'intraPredAngle'], ['8.4.5.2.13', T13, 17692, 'invAngle']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 표·식이 정의다.', refs: [['8.4.5.2.13', T13, 17671, 'intraPredAngle']] },
            process: { text: 'iIdx·iFact(참조 위치), 음수 각의 참조 배열 확장, PDPC의 nScale·dXInt·dYInt.', refs: [['8.4.5.2.13', T13, 18108, 'intraPredAngle'], ['8.4.5.2.13', T13, 18093, 'invAngle'], ['8.4.5.2.15', PDPC, 18531, 'invAngle']] } },
          { id: 'refFilterFlag', name: 'refFilterFlag · filterFlag', kind: 'var', where: '8.4.5.2.6 · 8.4.5.2.10 · 8.4.5.2.13', short: '참조 평활화·보간 필터 선택',
            derive: { text: 'refFilterFlag는 모드 0, −14, −12, −10, −6, 2, 34, 66, 72, 76, 78, 80이면 1. 8.4.5.2.10의 filterFlag(평활화)와 8.4.5.2.13의 filterFlag(fG/fC)는 각 절에서 따로 유도한다.', refs: [['8.4.5.2.6', GEN, 17332, 'refFilterFlag'], ['8.4.5.2.10', 'Reference sample filtering process', 17514, 'filterFlag'], ['8.4.5.2.13', T13, 17636, 'filterFlag']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['8.4.5.2.10', 'Reference sample filtering process', 17504, 'refFilterFlag']] },
            process: { text: '평활화 [1 2 1] 여부, 루마 4탭 계수 fT = filterFlag ? fG : fC.', refs: [['8.4.5.2.10', 'Reference sample filtering process', 17536, 'refUnfilt'], ['8.4.5.2.13', T13, 18116, 'filterFlag']] } },
          { id: 'nScale', name: 'nScale', kind: 'var', where: '8.4.5.2.15', short: 'PDPC 보정 범위',
            derive: { text: '50 초과면 nTbH와 invAngle로, 18 미만(PLANAR·DC 제외)이면 nTbW와 invAngle로, 그 밖은 ( Log2( nTbW ) + Log2( nTbH ) − 2 ) >> 2.', refs: [['8.4.5.2.15', PDPC, 18494, 'nScale'], ['8.4.5.2.15', PDPC, 18496, 'nScale'], ['8.4.5.2.15', PDPC, 18498, 'nScale']] },
            semantics: { text: '규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['8.4.5.2.15', PDPC, 18492, 'nScale']] },
            process: { text: '가중치 32 >> ( ( 좌표 << 1 ) >> nScale )와 보정 범위 3 << nScale. 방향 모드에서 음수면 보정 없음.', refs: [['8.4.5.2.15', PDPC, 18513, 'nScale'], ['8.4.5.2.15', PDPC, 18538, 'nScale']] } },
          { id: 'CclmEnabled', name: 'CclmEnabled', kind: 'var', where: '8.4.4', short: 'CCLM 구문을 읽는가',
            derive: { text: '`sps_cclm_enabled_flag` 0 → 0. dual tree 아님·I 슬라이스 아님·`CtbLog2SizeY` < 6 → 1. 그 밖은 64×64 영역의 크로마·루마 분할 모양으로 정한다.', refs: [['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16055, 'sps_cclm_enabled_flag'], ['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16063, 'CtbLog2SizeY'], ['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16077, 'CclmEnabled']] },
            semantics: { text: '현재 크로마 블록에 교차 성분 모드가 가능(TRUE)한지를 나타낸다.', refs: [['8.4.4', 'Cross-component chroma intra prediction mode checking process', 16051, 'CclmEnabled']] },
            process: { text: '`cclm_mode_flag`를 읽는 조건.', refs: [['7.3.11.5', CU, 7673, 'CclmEnabled'], ['7.4.12.5', CUS, 14129, 'CclmEnabled']] } },
          { id: 'MipChromaDirectFlag', name: 'MipChromaDirectFlag', kind: 'var', where: '8.4.3', short: '크로마도 MIP로',
            derive: { text: '단일 나무, 4:4:4, (`intra_chroma_pred_mode` 4 또는 ACT), 루마 MIP가 모두 참이면 1.', refs: [['8.4.3', CHR, 15879, 'MipChromaDirectFlag'], ['8.4.3', CHR, 15885, 'intra_chroma_pred_mode']] },
            semantics: { text: 'MIP 크로마 직접 모드 플래그. 규격서에 따로 뜻풀이 문단이 없고 위 유도가 정의다.', refs: [['8.4.3', CHR, 15875, 'MipChromaDirectFlag']] },
            process: { text: '1이면 크로마 모드 = 루마 모드이고 크로마 예측도 8.4.5.2.2(MIP).', refs: [['8.4.3', CHR, 15893, 'MipChromaDirectFlag'], ['8.4.5.2.1', 'General', 16216, 'MipChromaDirectFlag']] } }
        ] }
      ]
    },

    quiz: [
      { q: '16×8 루마 블록에서 신호된 모드가 5다. 실제 예측에 쓰는 predModeIntra와 intraPredAngle은?',
        a: 'whRatio = |4 − 3| = 1이고 nW > nH, 2 ≤ 5 < 8이므로 광각 재매핑으로 5 + 65 = 70이 된다. Table 24에서 모드 70의 intraPredAngle은 51이다.',
        refs: [['8.4.5.2.7', WA, 17404, 'whRatio'], ['8.4.5.2.7', WA, 17414, 'whRatio'], ['8.4.5.2.13', T13, 17673, 'intraPredAngle']] },
      { q: '8×8 루마 블록, 모드 66, refIdx 0에서 (0, 0) 샘플은 어느 참조 샘플에서 오는가? 참조 평활화는 적용되는가?',
        a: '모드 66은 34 이상이라 위쪽 줄이 주 참조다. iIdx = ( ( 0 + 1 + 0 ) × 32 ) >> 5 = 1, iFact = 32 & 31 = 0이라 fC[ 0 ] = (0, 64, 0, 0)으로 ref[ 2 ] = p[ 1 ][ −1 ]을 그대로 복사한다. 모드 66은 refFilterFlag 목록에 있고 8 × 8 = 64 > 32, refIdx 0, 루마, ISP 아님이라 [1 2 1] 평활화가 적용된다.',
        refs: [['8.4.5.2.13', T13, 18089, 'refIdx'], ['8.4.5.2.13', T13, 18108, 'iIdx'], ['8.4.5.2.13', T13, 18110, 'iFact'], ['8.4.5.2.6', GEN, 17332, 'refFilterFlag'], ['8.4.5.2.10', 'Reference sample filtering process', 17514, 'filterFlag']] },
      { q: '왼쪽 이웃(A) 모드 18, 위 이웃(B) 모드 50, `intra_luma_mpm_idx` = 3일 때 IntraPredModeY는?',
        a: 'A ≠ B이고 둘 다 DC보다 크며 차가 32(1·2·62 이상이 아님)라 candModeList = [ 18, 50, 2 + ( 79 % 64 ) = 17, 2 + ( 17 % 64 ) = 19, 2 + ( 111 % 64 ) = 49 ]다. 번호 3은 19다.',
        refs: [['8.4.2', LUMA, 15783, 'candModeList'], ['8.4.2', LUMA, 15813, 'candModeList'], ['8.4.2', LUMA, 15845, 'intra_luma_mpm_idx']] },
      { q: '8×16 CU에 ISP 수직 분할(`intra_subpartitions_split_flag` = 1)을 쓰면 서브파티션은 몇 개, 어떤 크기이고, 예측은 어떤 단위로 만드는가?',
        a: '4×8·8×4가 아니므로 4개이고, 수직이라 nW = 8 / 4 = 2, nH = 16 — 2×16 네 개다. nPbW = Max( 4, 2 ) = 4, pbFactor = 2라 xPartPbIdx가 0인 0번·2번만 4×16 예측을 만들고, 1번·3번은 그 예측의 오른쪽 두 열을 쓴다.',
        refs: [['7.4.12.5', CUS, 14238, 'NumIntraSubPartitions'], ['8.4.5.1', BLK, 16156, 'nW'], ['8.4.5.1', BLK, 16166, 'nPbW'], ['8.4.5.1', BLK, 16182, 'xPartPbIdx']] },
      { q: '`intra_luma_ref_idx`가 1인 CU는 PLANAR를 쓸 수 있는가? PDPC는?',
        a: '둘 다 아니다. refIdx ≠ 0이면 `intra_luma_mpm_flag`와 `intra_luma_not_planar_flag`를 읽지 않고 둘 다 1로 추론하므로 모드는 candModeList에서만 오고, 목록에는 PLANAR가 없다. PDPC는 refIdx가 0이어야 적용된다.',
        refs: [['7.3.11.5', CU, 7579, 'intra_luma_ref_idx'], ['7.4.12.5', CUS, 14244, 'intra_luma_not_planar_flag'], ['8.4.5.2.6', GEN, 17358, 'refIdx']] },
      { q: 'INTRA_T_CCLM, 크로마 8×4 블록에서 위와 오른쪽 위 이웃이 모두 가용하다. 모델 유도에 쓰는 위 이웃 위치는?',
        a: 'numTopRight = 8이라 numSampT = 8 + Min( 8, 4 ) = 12. LT가 아니므로 numIs4N = 1, startPosT = 12 >> 3 = 1, pickStepT = Max( 1, 12 >> 2 ) = 3, cntT = Min( 12, 4 ) = 4 → p[ 1 ][ −1 ]·p[ 4 ][ −1 ]·p[ 7 ][ −1 ]·p[ 10 ][ −1 ].',
        refs: [['8.4.5.2.14', T14, 18241, 'numSampT'], ['8.4.5.2.14', T14, 18255, 'numIs4N'], ['8.4.5.2.14', T14, 18257, 'startPosN'], ['8.4.5.2.14', T14, 18265, 'pickPosN']] }
    ],

    ecm: {
      text: 'ECM(JVET-AP2025)의 인트라 관련 절: Multi-model LM(MMLM), Gradient PDPC, Primary and Secondary MPM, DIMD, Intra template matching, TIMD 융합, Extended MRL list, Convolutional cross-component intra prediction model(CCCM), SGPM, EIP, Modifications to matrix-based intra prediction 등.',
      refs: [['3.1.1', 'Multi-model LM (MMLM)', 334, '', 'ecm'], ['3.1.2', 'Gradient PDPC', 373, '', 'ecm'], ['3.1.3', 'Primary and Secondary MPM', 377, '', 'ecm'], ['3.1.7', 'Decoder side intra mode derivation (DIMD)', 444, '', 'ecm'],
        ['3.1.9', 'Intra template matching', 651, '', 'ecm'], ['3.1.10', 'Fusion for template-based intra mode derivation (TIMD)', 764, '', 'ecm'], ['4.1.2', 'Extended multiple reference line (MRL) list', 966, '', 'ecm'],
        ['4.1.5', 'Convolutional cross-component intra prediction model', 1020, '', 'ecm'], ['4.1.9', 'Spatial Geometric partitioning mode (SGPM) and regression based SGPM (R-SGPM)', 1283, '', 'ecm'], ['4.1.12', 'Extrapolation filter-based intra prediction (EIP) mode', 1357, '', 'ecm'], ['4.1.16', 'Modifications to matrix-based intra prediction', 1436, '', 'ecm']]
    }
  };
})();
