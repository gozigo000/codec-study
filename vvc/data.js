/* VVC 페이지 데이터. refs는 [절 번호, 절 제목, md 행 번호]이며 행 번호는 근거 md의 헤딩 행이다. */
window.STUDY = {
  codec: 'vvc',
  codecLabel: 'VVC',
  docLabel: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)',
  docOrg: 'JVET',
  inputLabel: '비트스트림 입력 (NAL unit) — 구조 보기',
  reconLabel: '복원 = 예측 + 잔차 (LMCS면 매핑 영역에서)',
  outputLabel: '출력 (DPB에서 출력 순서대로)',

  stages: {
    partition: {
      title: '분할 구조',
      card: { href: 'partition.html', label: '분할 카드 보기 →' },
      short: ['CTU(최대 128)', 'QT + MTT(이분할·삼분할)', 'dual tree', 'tile·slice·subpicture'],
      concept: '그림을 처리 단위 블록으로 쪼개는 규칙이다. 고정 크기의 최상위 블록에서 시작해 나무 구조로 분할 여부와 방향을 구문으로 받고, 잎 블록마다 예측과 변환을 한다. 병렬 처리와 전송을 위한 큰 단위(타일 등)도 이 단계의 규칙에 속한다.',
      tools: [
        { name: 'CTU (coding tree unit)', ko: '코딩 트리 단위',
          desc: '그림을 같은 크기의 정사각 CTU로 나누고, CTU가 분할 나무의 뿌리가 된다. 루마 CTB 크기는 `sps_log2_ctu_size_minus5` + 5로 정하며 그 값은 0~2이므로 32·64·128 중 하나다(값 3은 예약).',
          refs: [['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102], ['6.3.2', 'Block, quadtree and multi-type tree structures', 1664]] },
        { name: 'Quadtree + multi-type tree (QT+MTT)', ko: '쿼드트리 + 다중 유형 트리',
          desc: '쿼드트리로 4등분을 거듭한 뒤, 쿼드트리 잎에서 다중 유형 트리로 이분할(binary split)·삼분할(ternary split, 1:2:1)을 수평·수직으로 재귀 적용한다. `split_qt_flag`, `mtt_split_cu_vertical_flag`, `mtt_split_cu_binary_flag`가 분할을 정하고, 허용 여부는 allowed split 과정이 블록 크기·깊이로 판정한다. 잎 블록이 CU(coding unit)다.',
          refs: [['6.3.2', 'Block, quadtree and multi-type tree structures', 1664], ['6.4.1', 'Allowed quad split process', 1726], ['6.4.2', 'Allowed binary split process', 1756], ['6.4.3', 'Allowed ternary split process', 1879], ['7.4.12.4', 'Coding tree semantics', 13969]] },
        { name: 'Dual tree', ko: '루마·크로마 분리 나무',
          desc: 'I 슬라이스에서 `sps_qtbtt_dual_tree_intra_flag`가 1이면 CTU를 64×64로 암묵 쿼드트리 분할하고, 그 단위마다 루마와 크로마가 서로 다른 `coding_tree` 구문을 갖는다.',
          refs: [['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102]] },
        { name: 'Tile · slice · subpicture', ko: '타일·슬라이스·서브픽처',
          desc: '타일은 CTU 행·열 격자로 나눈 직사각 영역이다. 슬라이스는 타일 여러 개 또는 한 타일 안의 연속 CTU 행으로 이루어지며 래스터 스캔 모드와 직사각 모드가 있다. 서브픽처는 슬라이스들이 덮는 직사각 영역이며, `sps_subpic_treated_as_pic_flag`가 1이면 루프 필터를 뺀 복호 과정에서 하나의 그림처럼 다뤄진다.',
          refs: [['6.3.1', 'Partitioning of pictures into subpictures, slices, and tiles', 1622], ['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102]] }
      ],
      ecm: 'Temporal partitioning prediction(분할 정보를 시간적으로 예측), Adaptive dual tree usage in inter slices(인터 슬라이스에서도 dual tree), Restrictions of BT partitioning 등.'
    },

    intra: {
      title: '인트라 예측',
      card: { href: 'intra.html', label: '인트라 카드 보기 →' },
      short: ['67모드', 'WAIP', 'MRL', 'ISP', 'MIP', 'PDPC', 'CCLM', 'palette', 'IBC', 'BDPCM'],
      concept: '같은 그림 안에서 이미 복원된 이웃 샘플로 현재 블록을 예측한다. 이웃 샘플을 한 방향으로 늘이는 방향성(각도) 예측, 평면·DC 같은 매끈한 예측, 휘도로 색차를 예측하는 성분 간 예측 등이 있다.',
      tools: [
        { name: 'Planar · DC · Angular 2..66', ko: '67개 인트라 모드', mini: ['planar', 'dc', 'angular', 'mpm'],
          desc: 'INTRA_PLANAR(0), INTRA_DC(1), 방향 모드 INTRA_ANGULAR2..66으로 모두 67개다. 루마 모드는 이웃 블록 모드로 만든 MPM 목록 또는 나머지 모드 인덱스로 부호화한다. 방향 모드는 참조 샘플을 각도에 따라 보간·외삽한다.',
          refs: [['8.4.2', 'Derivation process for luma intra prediction mode', 15706], ['8.4.5.2.11', 'Specification of INTRA_PLANAR intra prediction mode', 17550], ['8.4.5.2.12', 'Specification of INTRA_DC intra prediction mode', 17571], ['8.4.5.2.13', 'Specification of INTRA_ANGULAR2..INTRA_ANGULAR66 intra prediction modes', 17606]] },
        { name: 'Wide-angle intra prediction (WAIP)', ko: '광각 인트라 예측', mini: 'wide',
          desc: '정사각이 아닌 블록에서, 긴 변 반대쪽 끝의 일부 방향 모드를 모드 번호에 65를 더하거나 67을 빼서 45°를 넘는 광각 모드로 바꾼다. 바꿀 범위는 가로세로 비(whRatio)로 정한다.',
          refs: [['8.4.5.2.7', 'Wide angle intra prediction mode mapping process', 17372]] },
        { name: 'Multiple reference line (MRL)', ko: '다중 참조 줄', mini: 'mrl',
          desc: '`intra_luma_ref_idx`로 바로 옆 줄이 아닌 더 먼 참조 샘플 줄을 고른다. 루마에만 쓰며(크로마의 refIdx는 0) 일반 인트라 예측 과정이 그 줄로 참조 샘플을 만든다.',
          refs: [['7.4.12.5', 'Coding unit semantics', 14111], ['8.4.5.2.6', 'General intra sample prediction', 17290]] },
        { name: 'Intra sub-partitions (ISP)', ko: '인트라 서브파티션', mini: 'isp',
          desc: '루마 블록을 수평 또는 수직(`intra_subpartitions_split_flag`)으로 여러 서브파티션으로 나누고, 같은 인트라 모드로 서브파티션을 차례로 예측·복원해 앞 서브파티션의 복원값을 다음 예측의 참조로 쓴다.',
          refs: [['7.4.12.5', 'Coding unit semantics', 14111], ['8.4.5.1', 'General decoding process for intra blocks', 16097]] },
        { name: 'Matrix-based intra prediction (MIP)', ko: '행렬 기반 인트라 예측', mini: 'mip',
          desc: '경계 참조 샘플을 평균으로 줄인(downsampling) 벡터에 `intra_mip_mode`가 고른 가중 행렬을 곱해 축소 예측을 만들고, 이를 블록 크기로 업샘플링한다. `intra_mip_transposed_flag`로 입력 벡터를 전치한다.',
          refs: [['8.4.5.2.2', 'Matrix-based intra sample prediction', 16220], ['8.4.5.2.3', 'MIP boundary sample downsampling process', 16332], ['8.4.5.2.5', 'MIP prediction upsampling process', 17246]] },
        { name: 'Position-dependent prediction combination (PDPC)', ko: '위치 의존 예측 보정', mini: 'pdpc',
          desc: '예측 샘플을 위·왼쪽 참조 샘플과 위치에 따라 줄어드는 가중치로 섞어 블록 가장자리의 불연속을 줄인다. planar·DC·일부 방향 모드에 적용된다.',
          refs: [['8.4.5.2.15', 'Position-dependent intra prediction sample filtering process', 18472]] },
        { name: 'Cross-component linear model (CCLM)', ko: '성분 간 선형 모델', mini: 'cclm',
          desc: '복원된 루마를 다운샘플해 크로마를 a·루마 + b로 예측한다. 파라미터 a, b는 이웃 루마·크로마 참조 샘플로 복호기가 유도하며 INTRA_LT_CCLM·INTRA_L_CCLM·INTRA_T_CCLM은 위·왼쪽 중 어느 이웃을 쓰는지가 다르다.',
          refs: [['8.4.5.2.14', 'Specification of INTRA_LT_CCLM, INTRA_L_CCLM and INTRA_T_CCLM intra prediction mode', 18183], ['8.4.3', 'Derivation process for chroma intra prediction mode', 15863]] },
        { name: 'Palette mode', ko: '팔레트 모드', mini: 'palette',
          desc: '블록을 대표 색 목록(팔레트)과 샘플별 색 인덱스로 표현한다. 팔레트는 이전 블록의 팔레트 예측자에서 재사용 항목을 고르고 새 항목을 더해 만들며, 색 인덱스는 run 복사로 부호화한다. 루마·크로마 모두에 쓴다.',
          refs: [['8.4.5.3', 'Decoding process for palette mode', 18568], ['7.3.11.6', 'Palette coding syntax', 8195]] },
        { name: 'Intra block copy (IBC)', ko: '화면 내 블록 복사', mini: 'ibc',
          desc: '같은 그림의 이미 복원된 영역을 블록 벡터(block vector)로 가리켜 복사한다. 별도 예측 모드(MODE_IBC)이며 블록 벡터는 공간·이력 기반 후보로 예측한다.',
          refs: [['8.6.1', 'General decoding process for coding units coded in IBC prediction mode', 25321], ['8.6.2', 'Derivation process for block vector components for IBC blocks', 25377]] },
        { name: 'Block-based DPCM (BDPCM)', ko: '블록 차분 부호화', mini: 'bdpcm',
          desc: '인트라 블록에서 `intra_bdpcm_luma_flag`·`intra_bdpcm_chroma_flag`가 1이면 변환을 생략한 잔차를 수평 또는 수직 방향 차분으로 보낸다.',
          refs: [['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102], ['7.4.12.5', 'Coding unit semantics', 14111]] }
      ],
      ecm: 'DIMD·TIMD(복호기 측 인트라 모드 유도), MMLM·CCCM·GLM(교차 성분 예측 확장), Intra template matching, EIP, SGPM, 확장 MRL 등.'
    },

    inter: {
      title: '인터 예측',
      card: { href: 'inter.html', label: '인터 카드 보기 →' },
      short: ['merge(HMVP)', 'MMVD', 'AMVP·AMVR·SMVD', 'affine', 'SbTMVP', 'DMVR', 'BDOF', 'PROF', 'GPM', 'CIIP', 'BCW'],
      concept: '이미 복호된 다른 그림(참조 그림)에서 움직임 벡터만큼 옮긴 블록을 가져와 예측한다. 움직임 벡터는 이웃 블록의 벡터로 예측 후보를 만들고 차이만 보내며, 두 참조를 섞는 양방향 예측과 복호기 쪽에서 벡터를 다듬는 기법이 함께 쓰인다.',
      tools: [
        { name: 'Merge mode', ko: '머지 모드', mini: ['merge', 'hmvp'],
          desc: '이웃 블록의 움직임 정보를 그대로 물려받고 후보 번호만 보낸다. 후보 목록은 공간 후보, 시간(collocated) 후보, 이력 기반(HMVP) 후보, 쌍평균 후보, 영벡터 후보로 채우며 최대 개수는 `MaxNumMergeCand`다.',
          refs: [['8.5.2.2', 'Derivation process for luma motion vectors for merge mode', 18953], ['8.5.2.6', 'Derivation process for history-based merging candidates', 19411], ['8.5.2.4', 'Derivation process for pairwise average merging candidate', 19237], ['8.5.2.11', 'Derivation process for temporal luma motion vector prediction', 19685]] },
        { name: 'MMVD', ko: '움직임 벡터 차를 더한 머지', mini: 'mmvd',
          desc: '고른 머지 후보에 정해진 방향과 거리 표에서 고른 오프셋(merge MVD)을 더해 쓴다.',
          refs: [['8.5.2.7', 'Derivation process for merge motion vector difference', 19441]] },
        { name: 'AMVP · AMVR · SMVD', ko: 'MV 예측 + 차분 전송', mini: ['amvp', 'amvr', 'smvd'],
          desc: 'MV 예측 후보 목록에서 하나를 고르고 움직임 벡터 차(MVD)를 보낸다. AMVR은 MVD 해상도를 블록마다 고르고, SMVD는 양방향 예측에서 L1 MVD를 L0 MVD의 대칭으로 두어 한쪽만 보낸다(참조 인덱스도 유도).',
          refs: [['8.5.2.9', 'Derivation process for motion vector predictor candidate list', 19561], ['8.3.5', 'Decoding process for symmetric motion vector difference reference indices', 15570], ['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102]] },
        { name: 'Affine motion', ko: '아핀 움직임 보상', mini: ['affine', 'affmerge'],
          desc: '제어점 MV 2개(4-파라미터) 또는 3개(6-파라미터)로 블록 안 서브블록마다 MV를 유도해 회전·확대 같은 움직임을 표현한다. 이웃에서 물려받는 머지 후보·구성 후보와 AMVP 방식이 모두 있다.',
          refs: [['8.5.5.2', 'Derivation process for motion vectors and reference indices in subblock merge mode', 20496], ['8.5.5.9', 'Derivation process for motion vector arrays from affine control point motion vectors', 21740]] },
        { name: 'SbTMVP', ko: '서브블록 시간 MV 예측', mini: 'sbtmvp',
          desc: 'collocated 그림에서 서브블록 단위 움직임 정보를 가져오는 서브블록 머지 후보다.',
          refs: [['8.5.5.3', 'Derivation process for subblock-based temporal merging candidates', 20728]] },
        { name: 'DMVR', ko: '복호기 측 MV 다듬기', mini: 'dmvr',
          desc: '양방향 머지 블록에서 두 참조 블록 사이 SAD가 작아지도록 MV 쌍을 다듬는다. 복호기가 스스로 탐색하므로 추가 신호가 없다.',
          refs: [['8.5.3', 'Decoder-side motion vector refinement process', 19924], ['8.5.3.3', 'Sum of absolute differences calculation process', 20185]] },
        { name: 'BDOF', ko: '양방향 광류', mini: 'bdof',
          desc: '양방향 예측 블록에서 두 예측 신호의 기울기(gradient)로 광류식을 세워 움직임 보정량을 구하고, 이를 샘플 보정값으로 바꿔 예측에 더한다.',
          refs: [['8.5.6.5', 'Bi-directional optical flow prediction process', 24564]] },
        { name: 'PROF', ko: '광류 기반 예측 보정', mini: 'prof',
          desc: '아핀 서브블록 예측 뒤에 샘플별 MV 차이와 기울기로 보정값을 더해, 서브블록 하나에 MV 하나를 쓰는 근사 오차를 줄인다.',
          refs: [['8.5.6.4', 'Prediction refinement with optical flow process', 24530]] },
        { name: 'GPM', ko: '기하 분할 모드', mini: 'gpm',
          desc: '블록을 기하 직선으로 둘로 나눠 각 부분을 서로 다른 머지 후보로 예측하고, 경계를 가중 혼합한다.',
          refs: [['8.5.7', 'Decoding process for geometric partitioning mode inter blocks', 24871], ['8.5.7.2', 'Weighted sample prediction process for geometric partitioning mode', 24941]] },
        { name: 'CIIP', ko: '인터·인트라 결합 예측', mini: 'ciip',
          desc: '머지 인터 예측과 planar 인트라 예측을 가중 평균한다.',
          refs: [['8.5.6.7', 'Weighted sample prediction process for combined merge and intra prediction', 24816]] },
        { name: 'BCW · 명시적 가중 예측', ko: '양방향 가중치', mini: 'bcw',
          desc: '양방향 예측의 두 신호를 CU 단위 가중치(`bcw_idx`)로 섞거나, 슬라이스 단위로 보낸 가중치·오프셋으로 명시적 가중 예측을 한다.',
          refs: [['8.5.6.6.2', 'Default weighted sample prediction process', 24686], ['8.5.6.6.3', 'Explicit weighted sample prediction process', 24744], ['7.3.8', 'Weighted prediction parameters syntax', 6223]] },
        { name: '보간 필터 · RPR', ko: '분수 화소 보간', mini: ['interp', 'rpr'],
          desc: '분수 위치 샘플을 루마 8탭, 크로마 4탭 보간 필터로 만든다. 참조 그림의 크기가 현재 그림과 다르면(reference picture resampling) 위치를 크기 비로 환산해 보간한다.',
          refs: [['8.5.6.3', 'Fractional sample interpolation process', 22141], ['8.5.6.3.2', 'Luma sample interpolation filtering process', 22277], ['8.5.6.3.4', 'Chroma sample interpolation process', 23686]] }
      ],
      ecm: 'Template matching(TM), 다단계 DMVR, OBMC, LIC, ARMC-TM(템플릿으로 머지 후보 재정렬), GPM 확장, MHP(다중 가설 예측) 등.'
    },

    transform: {
      title: '역변환',
      card: { href: 'transform.html', label: '역변환 카드 보기 →' },
      short: ['DCT-II', 'MTS(DST-VII·DCT-VIII)', 'LFNST', 'SBT', 'transform skip', 'JCCR', 'ACT'],
      concept: '역양자화된 계수(주파수 영역)를 샘플 영역의 잔차로 되돌린다. 블록 크기와 모드에 따라 변환 커널을 고르고, 저주파 계수에 한 번 더 거는 이차 변환이 있을 수 있다.',
      tools: [
        { name: 'DCT-II + MTS (DST-VII, DCT-VIII)', ko: '다중 변환 선택',
          desc: '기본은 DCT-II이고, `mts_idx`로 DST-VII·DCT-VIII 수평·수직 조합을 고르거나(명시적 MTS) 조건에 따라 크기로 자동 선택한다(암묵적 MTS). 루마 최대 변환 크기는 64 또는 32(`sps_max_luma_transform_size_64_flag`)이며, 0이 아닐 수 있는 계수 범위(nonZeroW/H)는 DCT-II에서 32, DST-VII·DCT-VIII에서 16까지다.',
          refs: [['8.7.4', 'Transformation process for scaled transform coefficients', 26045], ['8.7.4.5', 'Transformation matrix derivation process', 27568], ['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102]] },
        { name: 'LFNST', ko: '저주파 비분리 이차 변환',
          desc: '인트라 블록에서 1차 변환 계수의 저주파 영역에 비분리(non-separable) 행렬 변환을 한 번 더 건다(복호기에서는 역순으로 먼저 적용). `lfnst_idx`로 커널을 고르고 변환 세트는 인트라 모드로 정한다.',
          refs: [['8.7.4.2', 'Low frequency non-separable transformation process', 26199], ['8.7.4.3', 'Low frequency non-separable transformation matrix derivation process', 26220]] },
        { name: 'Subblock transform (SBT)', ko: '서브블록 변환',
          desc: '인터 CU의 일부 영역에만 잔차가 있다고 보고 그 영역에만 변환을 건다. 영역 위치에 따라 변환 커널이 정해진다(암묵적 MTS 표).',
          refs: [['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102], ['8.7.4', 'Transformation process for scaled transform coefficients', 26045]] },
        { name: 'Transform skip', ko: '변환 생략',
          desc: '변환을 건너뛰고 잔차를 바로 부호화한다. 변환 생략 블록은 별도의 잔차 부호화 구문(residual_ts_coding)을 쓴다.',
          refs: [['7.3.11.11', 'Residual coding syntax', 9194], ['7.4.12.11', 'Residual coding semantics', 14941]] },
        { name: 'JCCR', ko: '크로마 잔차 결합 부호화',
          desc: '`tu_joint_cbcr_residual_flag`가 1이면 Cb·Cr 잔차를 하나로 보내고, 다른 성분의 잔차는 `TuCResMode`에 따른 부호·크기 관계로 유도한다.',
          refs: [['7.4.12.10', 'Transform unit semantics', 14851]] },
        { name: 'ACT', ko: '적응 색 변환',
          desc: '4:4:4 영상에서 `cu_act_enabled_flag`가 1인 CU의 잔차를 색공간 역변환으로 원래 색공간 성분으로 되돌린다.',
          refs: [['8.7.4.6', 'Residual modification process for blocks using colour space conversion', 28184], ['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102]] }
      ],
      ecm: 'Enhanced MTS, LFNST 큰 커널 확장, NSPT(비분리 1차 변환), SBT 확장, Sign prediction 등.'
    },

    quant: {
      title: '역양자화',
      card: { href: 'quant.html', label: '역양자화 카드 보기 →' },
      short: ['QP(6마다 2배)', 'cu_qp_delta', 'dependent quantization', 'sign data hiding', 'scaling list'],
      concept: '부호화기가 계수를 양자화 단계로 나눈 값(레벨)을 받아 다시 곱해 계수 크기를 되돌린다. 양자화 단계는 QP 하나로 정하고, 블록·성분·주파수 위치에 따라 조정할 수 있다.',
      tools: [
        { name: 'QP 유도 · 스케일링', ko: '양자화 파라미터',
          desc: '양자화 그룹마다 이웃 QP에서 유도한 예측 QP(qPY_PRED)에 `cu_qp_delta`로 받은 차이(CuQpDeltaVal)를 더해 루마 QP를 정하고(슬라이스 QP는 예측의 출발 값), 크로마 QP는 매핑 표와 오프셋으로 유도한다. 스케일링은 QP를 6으로 나눈 몫만큼 자리이동하고 나머지로 표의 배율을 고르므로 QP가 6 늘면 양자화 단계가 2배가 된다.',
          refs: [['8.7.1', 'Derivation process for quantization parameters', 25663], ['8.7.3', 'Scaling process for transform coefficients', 25822]] },
        { name: 'Dependent quantization', ko: '종속 양자화',
          desc: '재구성 값이 다른 두 양자화기를 상태 기계로 바꿔 쓴다. 다음 상태는 직전 계수 레벨의 패리티로 정해지며, 슬라이스마다 `sh_dep_quant_used_flag`로 켠다.',
          refs: [['8.7.3', 'Scaling process for transform coefficients', 25822], ['7.4.8', 'Slice header semantics', 13267]] },
        { name: 'Sign data hiding', ko: '부호 숨김',
          desc: '계수 그룹 안 한 계수의 부호 비트를 보내지 않고 그룹 레벨 합의 패리티로 유도한다. `sh_sign_data_hiding_used_flag`로 켜며 종속 양자화와 함께 쓰지 않는다.',
          refs: [['7.4.8', 'Slice header semantics', 13267], ['7.3.11.11', 'Residual coding syntax', 9194]] },
        { name: 'Scaling list', ko: '주파수 가중 행렬',
          desc: '주파수 위치별 양자화 가중치 행렬을 scaling list APS로 보낸다. 스케일링 과정이 이 가중치를 계수마다 곱한다.',
          refs: [['7.4.3.20', 'Scaling list data semantics', 12794], ['7.4.3.6', 'Adaptation parameter set semantics', 11915], ['8.7.3', 'Scaling process for transform coefficients', 25822]] }
      ],
      ecm: 'Shifting the quantization centers(양자화 재구성 중심 이동) 등.'
    },

    entropy: {
      title: '엔트로피 복호',
      card: { href: 'entropy.html', label: '엔트로피 복호 카드 보기 →' },
      short: ['CABAC(문맥 적응 이진 산술)', '두 속도 확률 추정', '이진화', '잔차 부호화', 'Exp-Golomb(헤더)'],
      concept: '비트스트림의 비트를 구문 요소(syntax element) 값으로 되돌리는 단계다. 자주 나오는 값에 짧은 부호를 주는 확률 모델을 쓰고, 모델은 이미 복호한 값에 따라 계속 갱신된다. 이후 모든 단계가 여기서 얻은 모드·움직임·계수 값을 입력으로 쓴다.',
      tools: [
        { name: 'CABAC 산술 복호 엔진', ko: '문맥 적응 이진 산술 부호화',
          desc: '이진 결정(bin)을 산술 복호한다. 문맥 변수마다 갱신 속도가 다른 두 확률 추정치(pStateIdx0, pStateIdx1)를 두고, 문맥별 `shiftIdx`로 두 속도를 정한다. 문맥 변수 초기값은 슬라이스·타일의 첫 CTU(WPP면 타일 안 CTU 행의 첫 CTU도)에서 initValue 표와 슬라이스 QP로 정한다.',
          refs: [['9.3.4.3.2.2', 'State transition process', 40512], ['9.3.2.2', 'Initialization process for context variables', 31032]] },
        { name: '이진화', ko: 'binarization',
          desc: '다치 구문 요소를 truncated Rice, k차 Exp-Golomb, 고정 길이 등으로 bin 문자열로 바꾼다. bin마다 문맥 모델 복호와 바이패스(등확률) 복호 중 하나가 정해져 있다.',
          refs: [['9.3.3', 'Binarization process', 37827]] },
        { name: '잔차 부호화', ko: 'residual coding',
          desc: '변환 블록마다 마지막 유효 계수 위치를 보낸 뒤, 계수 그룹 단위로 `sig_coeff_flag`, `abs_level_gtx_flag`, `par_level_flag`, `abs_remainder` 등을 읽는다. 문맥은 이웃 계수의 크기 합 등으로 고른다. 변환 생략 블록은 `sh_ts_residual_coding_disabled_flag`가 0이면 별도 구문을 쓴다.',
          refs: [['7.3.11.11', 'Residual coding syntax', 9194], ['9.3.4.2.8', 'Derivation process of ctxInc for the syntax element sig_coeff_flag', 40317]] },
        { name: 'Exp-Golomb · 고정 길이', ko: '헤더 부호',
          desc: '파라미터 집합·헤더의 구문 요소는 산술 부호화 없이 ue(v)·se(v) 지수 골롬 부호와 고정 길이 부호로 읽는다.',
          refs: [['9.2', 'Parsing process for k-th order Exp-Golomb codes', 30870]] },
        { name: '문맥 동기화 (WPP)', ko: 'entropy coding sync',
          desc: '타일 안 CTU 행의 첫 CTU를 다 읽은 뒤 문맥 상태를 저장하고, 다음 행의 첫 CTU가 바로 위 CTU의 그 저장 값을 이어받는 동기화 과정이 있어 행 단위 병렬 복호를 돕는다.',
          refs: [['9.3.2.4', 'Synchronization process for context variables', 37783]] }
      ],
      ecm: '확률 추정 정밀도 확장, 다중 가설 확률 추정의 적응 가중치, 이전 인터 슬라이스로부터의 CABAC 초기화, Spatial CABAC tuning 등.'
    },

    loopfilter: {
      title: '루프 필터 체인',
      card: { href: 'loopfilter.html', label: '루프 필터 카드 보기 →' },
      ordered: true,
      chain: ['LMCS 역매핑', 'Deblocking', 'SAO', 'ALF · CC-ALF'],
      chainNote: '순서 정본: 8.8.1 — LMCS 켜짐 시 역매핑 → 디블로킹 → SAO → ALF',
      concept: '복원된 그림의 블록 경계 끊김, 링잉 같은 왜곡을 줄이는 필터들이다. 결과가 참조 그림으로 저장되어 다음 그림의 예측에도 쓰이므로 \'루프 안\' 필터라 한다. 필터를 거는 순서가 규격에 정해져 있다.',
      tools: [
        { step: 1, name: 'LMCS', ko: '루마 매핑·크로마 스케일링',
          desc: '루마는 조각별 선형 함수로 매핑된 영역에서 복원되고, 루프 필터 첫 단계에서 역매핑으로 원래 영역으로 돌아온다. 크로마는 루마 값에 따라 잔차를 스케일링한다. 모델은 LMCS APS로 보낸다.',
          refs: [['8.8.2', 'Picture inverse mapping process for luma samples', 28441], ['8.7.5.2', 'Picture reconstruction with mapping process for luma samples', 28280], ['8.7.5.3', 'Picture reconstruction with luma dependent chroma residual scaling process for chroma samples', 28320]] },
        { step: 2, name: 'Deblocking filter', ko: '디블로킹 필터',
          desc: '변환 블록·서브블록 경계마다 경계 강도(bS)를 구하고, 루마는 짧은 필터와 긴 필터 중 하나를 결정 과정으로 고른다. 수직 경계를 먼저, 수평 경계를 나중에 거른다.',
          refs: [['8.8.3', 'Deblocking filter process', 28488], ['8.8.3.5', 'Derivation process of boundary filtering strength', 28906], ['8.8.3.6.8', 'Filtering process for a luma sample using long filters', 29843]] },
        { step: 3, name: 'SAO', ko: '샘플 적응 오프셋',
          desc: '디블로킹이 끝난 뒤 CTB마다 밴드 오프셋(샘플 값 구간별) 또는 에지 오프셋(이웃 샘플과의 대소 패턴별)으로 샘플에 오프셋을 더한다.',
          refs: [['8.8.4', 'Sample adaptive offset process', 30027], ['8.8.4.2', 'CTB modification process', 30047]] },
        { step: 4, name: 'ALF · CC-ALF', ko: '적응 루프 필터 · 교차 성분 ALF',
          desc: 'ALF는 루마 블록마다 기울기로 클래스와 전치 방식을 정해 필터를 고르고, 크로마는 별도 필터를 쓴다. 계수는 ALF APS로 보낸다. CC-ALF는 루마 샘플을 필터링한 값으로 크로마 샘플을 보정한다.',
          refs: [['8.8.5', 'Adaptive loop filter process', 30155], ['8.8.5.3', 'Derivation process for ALF transpose and filter index for luma samples', 30343], ['8.8.5.7', 'Cross-component filtering process', 30784]] }
      ],
      ecm: 'Bilateral filter, CCSAO(교차 성분 SAO), ALF 확장(고정 필터, 디블로킹 전 샘플·잔차 이용, Temporal ALF) 등.'
    },

    refs: {
      title: '참조 그림 저장·관리',
      card: { href: 'refs.html', label: '참조 그림 카드 보기 →' },
      short: ['POC', 'RPL(L0·L1)', 'STRP·LTRP 표시', 'DPB 파라미터', 'collocated 그림'],
      concept: '복원이 끝난 그림을 이후 예측에 쓰도록 버퍼에 두고, 어떤 그림을 참조로 쓸지와 언제 내보낼지를 관리한다. 복호 순서와 출력 순서가 다를 수 있어 순서 번호로 그림 사이 관계를 나타낸다.',
      tools: [
        { name: 'Picture order count (POC)', ko: '출력 순서 번호',
          desc: '그림마다 출력 순서 번호를 붙인다. 하위 비트(LSB)를 PH로 보내고, 상위 비트(MSB)는 앞선 기준 그림(TemporalId 0이고 참조로 쓰일 수 있는, RASL·RADL이 아닌 그림)의 값으로 유도한다. MSB 순환 값을 직접 보낼 수도 있고, 그 값이 없는 CLVS 시작 그림은 MSB가 0이다. 움직임 벡터 스케일링 등 시간 거리 계산에 쓰인다.',
          refs: [['8.3.1', 'Decoding process for picture order count', 15227]] },
        { name: 'Reference picture list (RPL)', ko: '참조 그림 목록',
          desc: '슬라이스마다 참조 그림 목록 L0·L1을 만든다. 목록 구조는 SPS에 후보로 두고 고르거나 PH·슬라이스 헤더에 직접 쓴다. 단기 참조(STRP) 항목은 POC 차이로, 장기 참조(LTRP) 항목은 POC 하위 비트(필요하면 상위 비트 추가)로 가리킨다.',
          refs: [['8.3.2', 'Decoding process for reference picture lists construction', 15294], ['7.3.10', 'Reference picture list structure syntax', 6484], ['7.4.11', 'Reference picture list structure semantics', 13765]] },
        { name: 'Reference picture marking', ko: '참조 표시',
          desc: '현재 그림의 RPL(두 목록의 활성·비활성 항목 모두)에 들어 있지 않은 같은 층 참조 그림은 "참조로 쓰지 않음"으로 표시되어, 출력이 끝났으면 DPB에서 비울 수 있게 된다. LTRP 항목이 가리키는 단기 참조 그림은 장기 참조로 바뀐다.',
          refs: [['8.3.3', 'Decoding process for reference picture marking', 15516]] },
        { name: 'DPB parameters', ko: '복호 그림 버퍼 파라미터',
          desc: 'DPB 크기, 재정렬 그림 수, 지연 한도를 `dpb_parameters`로 알려 그림을 내보낼 시점을 정하게 한다. 출력 순서 DPB는 이 값들로 "bumping"(POC가 가장 작은 출력 대기 그림을 내보냄) 시점을 정한다.',
          refs: [['7.4.5', 'DPB parameters semantics', 13067], ['C.5.2.4', '"Bumping" process', 42509]] },
        { name: '없는 참조 그림 생성', ko: 'unavailable reference pictures',
          desc: 'RPL을 가진 IDR, 또는 CLVS 시작으로 다루는(NoOutputBeforeRecoveryFlag 1) CRA·GDR 그림에서, RPL 항목이 가리킬 그림이 DPB에 없으면 회색 대체 그림을 만들어 목록을 채운다.',
          refs: [['8.3.4', 'Decoding process for generating unavailable reference pictures', 15532]] },
        { name: 'Collocated picture', ko: '시간 후보용 그림',
          desc: '시간 MV 예측(TMVP·SbTMVP)에 쓸 collocated 그림을 정하고, 모든 참조가 과거 그림인지(no backward prediction)도 판정한다.',
          refs: [['8.3.6', 'Decoding process for collocated picture and no backward prediction', 15628]] }
      ],
      ecm: 'Block level reference picture list reordering(블록 단위 참조 목록 재정렬) 등.'
    }
  },

  bitstream: {
    card: { href: 'bitstream.html', label: '비트스트림 카드 보기 →' },
    blocks: [
      { kind: 'para', text: '비트스트림은 NAL unit의 연속이다. 아래 상자는 바깥에서 안쪽으로 포함 관계를 나타낸다. 큰 단위(CVS → AU → PU)는 시간 축의 묶음이고, 그림 안에서는 서브픽처·슬라이스·타일·CTU가 공간 분할이다.' },
      { kind: 'link', href: 'bitstream.html', label: '비트스트림 카드 보기 →' },
      { kind: 'tree', title: '시간 축 계층', nodes: [
        { name: 'Bitstream', desc: '하나 이상의 CVS로 이루어진 NAL unit 열.', refs: [['7.4.2.4.2', 'Order of AUs and their association to CVSs', 10676]], children: [
          { name: 'CVS (coded video sequence)', desc: 'CVSS AU로 시작하는 AU 묶음. CVSS AU의 PU는 모두 NoOutputBeforeRecoveryFlag가 1인 IRAP PU 또는 GDR PU다(GDR도 그 값이 1이어야 함).', refs: [['7.4.2.4.2', 'Order of AUs and their association to CVSs', 10676]], children: [
            { name: 'AU (access unit)', desc: '같은 출력 시각의 PU들을 nuh_layer_id 오름차순으로 묶은 단위. AUD가 있으면 AU의 첫 NAL unit이다.', refs: [['7.4.2.4.3', 'Order of PUs and their association to AUs', 10686]], children: [
              { name: 'PU (picture unit)', desc: '한 층의 그림 하나에 딸린 NAL unit 묶음 — PH와 그 그림의 VCL NAL unit(슬라이스)들, 관련 non-VCL NAL unit.', refs: [['7.4.2.4.4', 'Order of NAL units and coded pictures and their association to PUs', 10736]], cols: true, children: [
                { name: 'PH (picture header)', desc: '그림 전체에 공통인 정보(참조 목록·루프 필터 사용 등). PH NAL unit으로 보내거나 슬라이스 헤더 안에 넣는다.', refs: [['7.4.3.8', 'Picture header structure semantics', 11975]] },
                { name: 'Slice (VCL NAL unit)', desc: '슬라이스 헤더 + 슬라이스 데이터(CTU들). 슬라이스 하나는 NAL unit 하나에 통째로 담긴다.', refs: [['3', 'Definitions', 989], ['7.4.8', 'Slice header semantics', 13267], ['7.4.12.1', 'General slice data semantics', 13811]] }
              ] }
            ] }
          ] }
        ] }
      ] },
      { kind: 'tree', title: '그림 안의 공간 분할', nodes: [
        { name: 'Picture', desc: '하나의 복호 그림. 아래 분할은 서로 경계가 맞물린다(서브픽처 경계는 슬라이스 경계, 세로 슬라이스 경계는 타일 경계).', refs: [['6.3.1', 'Partitioning of pictures into subpictures, slices, and tiles', 1622]], children: [
          { name: 'Subpicture', desc: '슬라이스 하나 이상이 함께 덮는 직사각 영역. `sps_subpic_treated_as_pic_flag`가 1이면 서브픽처 부분 비트스트림 추출(C.7)의 대상이 될 수 있다.', refs: [['6.3.1', 'Partitioning of pictures into subpictures, slices, and tiles', 1632], ['C.7', 'Subpicture sub-bitstream extraction process', 42587]], children: [
            { name: 'Slice', desc: '정수 개의 온전한 타일, 또는 한 타일 안의 정수 개 연속 CTU 행. 래스터 스캔 슬라이스 모드는 타일 래스터 순서의 타일들만, 직사각 슬라이스 모드는 두 꼴 모두 가능하다. 그래서 타일과의 포함 관계는 양쪽 모두 가능하다.', refs: [['6.3.1', 'Partitioning of pictures into subpictures, slices, and tiles', 1628], ['6.3.1', 'Partitioning of pictures into subpictures, slices, and tiles', 1630]], children: [
              { name: 'Tile', desc: 'CTU 행·열 격자로 나눈 직사각 영역. 타일 안 CTU는 래스터 순서.', children: [
                { name: 'CTU → CU → TU', desc: 'CTU를 QT+MTT로 나눈 잎이 CU, CU 안의 변환 단위가 TU.', refs: [['6.3.2', 'Block, quadtree and multi-type tree structures', 1664]] }
              ] }
            ] }
          ] }
        ] }
      ] },
      { kind: 'table', title: 'NAL unit과 파라미터 집합', columns: ['요소', '한 줄 설명'], rows: [
        { cells: ['NAL unit 헤더', '2바이트: `forbidden_zero_bit`, `nuh_reserved_zero_bit`, `nuh_layer_id`(6), `nal_unit_type`(5), `nuh_temporal_id_plus1`(3).'], refs: [['7.3.1.2', 'NAL unit header syntax', 2391], ['7.4.2.2', 'NAL unit header semantics', 10321]] },
        { cells: ['RBSP · emulation prevention', 'NAL unit 페이로드는 RBSP이며, 시작 코드와 헷갈리지 않도록 emulation prevention byte를 끼운다.'], refs: [['7.4.2.3', 'Encapsulation of an SODB within an RBSP (informative)', 10632]] },
        { cells: ['VCL NAL unit 유형', 'TRAIL, STSA, RADL, RASL, IDR_W_RADL, IDR_N_LP, CRA, GDR 등 — 그림의 임의 접근 성격을 나타낸다.'], refs: [['7.4.2.2', 'NAL unit header semantics', 10321]] },
        { cells: ['DCI', '비트스트림 전체의 복호 능력 정보(프로파일·레벨 상한).'], refs: [['7.4.3.1', 'Decoding capability information RBSP semantics', 10774]] },
        { cells: ['OPI', '복호할 동작점(목표 OLS·최고 시간 sublayer) 정보.'], refs: [['7.4.3.2', 'Operating point information RBSP semantics', 10794]] },
        { cells: ['VPS', '다층 구조: 층 사이 의존 관계, 출력 층 집합(OLS), OLS별 프로파일·레벨·DPB·HRD 파라미터.'], refs: [['7.4.3.3', 'Video parameter set RBSP semantics', 10814]] },
        { cells: ['SPS', '층(CLVS) 단위 설정: 크기 상한, CTU 크기, 툴 활성 플래그, RPL 후보, 서브픽처 배치.'], refs: [['7.4.3.4', 'Sequence parameter set RBSP semantics', 11102]] },
        { cells: ['PPS', '그림 단위 설정: 그림 크기, 타일·슬라이스 배치, QP 초기값 등.'], refs: [['7.4.3.5', 'Picture parameter set RBSP semantics', 11665]] },
        { cells: ['APS', 'ALF·LMCS·scaling list 파라미터를 담아 여러 그림이 id로 참조한다(PREFIX/SUFFIX).'], refs: [['7.4.3.6', 'Adaptation parameter set semantics', 11915]] },
        { cells: ['PH', '그림 헤더 — 위 PU 설명 참조.'], refs: [['7.4.3.8', 'Picture header structure semantics', 11975]] },
        { cells: ['SEI', '복호에 필수는 아닌 부가 정보(시간·HRD·표시 등) 메시지.'], refs: [['7.4.3.9', 'Supplemental enhancement information RBSP semantics', 12305]] },
        { cells: ['AUD', 'AU 경계를 표시(있으면 AU의 첫 NAL unit).'], refs: [['7.4.3.10', 'AU delimiter RBSP semantics', 12309]] },
        { cells: ['EOS · EOB', '시퀀스 끝 · 비트스트림 끝 표시.'], refs: [['7.4.3.11', 'End of sequence RBSP semantics', 12328], ['7.4.3.12', 'End of bitstream RBSP semantics', 12336]] },
        { cells: ['FD (filler data)', '0xFF 바이트로 채우는 데이터. 규범 복호 과정이 없다.'], refs: [['7.4.3.13', 'Filler data RBSP semantics', 12340]] }
      ] }
    ]
  },

  terms: {
    note: 'VVC 규격 3절 정의 가운데 학습에 자주 쓰는 용어를 골라 풀었습니다.',
    refAll: ['3', 'Definitions', 679],
    columns: ['VVC 용어', '뜻풀이'],
    rows: [
      { cells: ['NAL unit', '헤더(유형·층·시간 id)와 RBSP 페이로드로 된 전송 단위. 비트스트림은 NAL unit의 연속이다.'] },
      { cells: ['VCL NAL unit', '슬라이스 데이터를 담는 NAL unit. 그 밖은 non-VCL(파라미터 집합·SEI 등).'] },
      { cells: ['RBSP', 'NAL unit 안의 실제 구문 바이트열(raw byte sequence payload).'] },
      { cells: ['access unit (AU)', '같은 출력 시각에 속한 PU들(층마다 하나 이하)의 묶음.'] },
      { cells: ['picture unit (PU)', '한 층의 부호화 그림 하나와 그에 딸린 NAL unit 묶음.'] },
      { cells: ['coded video sequence (CVS)', 'CVSS AU에서 시작해 다음 CVSS AU 전까지의 AU 묶음. 복호를 독립적으로 시작할 수 있는 단위.'] },
      { cells: ['coded layer video sequence (CLVS)', '한 층(nuh_layer_id)만 놓고 본 CVS. SPS가 CLVS 단위로 적용된다.'] },
      { cells: ['layer', '같은 nuh_layer_id를 갖는 VCL NAL unit과 관련 non-VCL NAL unit의 집합.'] },
      { cells: ['sublayer', '같은 TemporalId를 갖는 NAL unit의 집합 — 시간 계층.'] },
      { cells: ['output layer set (OLS)', '출력할 층을 지정한 층 집합. VPS가 정의한다.'] },
      { cells: ['operation point (OP)', 'OLS와 최고 TemporalId로 정한, 추출·복호 대상 부분 비트스트림.'] },
      { cells: ['sub-bitstream extraction process', '목표 OLS·TemporalId에 속하지 않는 NAL unit을 지워 부분 비트스트림을 만드는 과정.'] },
      { cells: ['IRAP picture', '임의 접근 시작점이 되는 그림(IDR·CRA). 같은 층의 다른 그림을 참조하지 않는다.'] },
      { cells: ['IDR picture', 'RASL 그림을 갖지 않는 IRAP. IDR_N_LP는 leading picture가 없고, IDR_W_RADL은 RADL만 가질 수 있다.'] },
      { cells: ['CRA picture', 'leading picture를 가질 수 있는 IRAP. NoOutputBeforeRecoveryFlag가 1이면(예: 여기서 복호를 시작) 딸린 RASL 그림은 출력하지 않는다 — 없는 그림을 참조할 수 있어 바르게 복호되지 않을 수 있다.'] },
      { cells: ['GDR picture', '여러 그림에 걸쳐 점진적으로 화면을 갱신해 임의 접근을 가능하게 하는 시작 그림.'] },
      { cells: ['leading picture', '출력 순서로는 관련 IRAP보다 앞이고 복호 순서로는 뒤인 그림(RASL·RADL).'] },
      { cells: ['RASL picture', 'CRA에 딸린 leading picture. 비트스트림에 없는 그림을 참조할 수 있어, 그 CRA의 NoOutputBeforeRecoveryFlag가 1이면(CRA에서 임의 접근) 출력하지 않는다.'] },
      { cells: ['RADL picture', 'IRAP 이전 그림을 참조하지 않아 임의 접근 때도 복호 가능한 leading picture.'] },
      { cells: ['trailing picture', '출력 순서와 복호 순서 모두 관련 IRAP 뒤인 그림.'] },
      { cells: ['STSA picture', '시간 sublayer를 단계적으로 올릴 수 있는 전환점 그림.'] },
      { cells: ['picture order count (POC)', '그림의 출력 순서 번호. 시간 거리 계산에 쓴다.'] },
      { cells: ['decoded picture buffer (DPB)', '참조와 출력 대기를 위해 복호 그림을 두는 버퍼.'] },
      { cells: ['reference picture list (RPL)', '슬라이스 인터 예측에 쓸 참조 그림 목록(list 0·list 1).'] },
      { cells: ['reference index', 'RPL 안에서 참조 그림을 가리키는 번호.'] },
      { cells: ['short-term / long-term reference picture', 'POC 차이로 가리키는 단기 참조 / 장기간 보존하는 장기 참조(STRP / LTRP).'] },
      { cells: ['picture header (PH)', '그림의 모든 슬라이스에 공통인 구문 구조.'] },
      { cells: ['slice', '정수 개의 타일 또는 한 타일 안 정수 개의 연속 CTU 행. 슬라이스 헤더를 가진다.'] },
      { cells: ['tile', 'CTU 행·열 격자로 나눈 그림의 직사각 영역.'] },
      { cells: ['subpicture', '슬라이스 하나 이상이 덮는 그림의 직사각 영역.'] },
      { cells: ['coding tree unit (CTU)', '루마 CTB와 두 크로마 CTB, 그 분할 구문을 묶은 최상위 블록 단위.'] },
      { cells: ['coding unit (CU)', '분할 나무의 잎. 예측 모드를 정하는 단위.'] },
      { cells: ['transform unit (TU)', 'CU 안의 변환 블록(루마·크로마)과 그 구문을 묶은 단위.'] },
      { cells: ['multi-type tree', '이분할·삼분할(수평·수직)을 재귀 적용하는 분할 나무.'] },
      { cells: ['binary split / ternary split', '두 조각(1:1) / 세 조각(1:2:1)으로 나누는 분할.'] },
      { cells: ['block vector', 'IBC에서 같은 그림 안의 참조 블록을 가리키는 벡터.'] },
      { cells: ['palette', '블록의 대표 색 목록. 샘플은 색 인덱스로 표현한다.'] },
      { cells: ['adaptation parameter set (APS)', 'ALF·LMCS·scaling list 파라미터를 담아 여러 그림이 공유하는 파라미터 집합.'] },
      { cells: ['LMCS', '루마 매핑과 크로마 잔차 스케일링(luma mapping with chroma scaling).'] },
      { cells: ['adaptive loop filter (ALF)', 'APS로 보낸 계수로 거는 루프 필터.'] },
      { cells: ['adaptive colour transform (ACT)', '4:4:4 잔차에 적용하는 색공간 변환.'] },
      { cells: ['context variable', 'CABAC에서 bin 하나의 확률 상태를 담는 변수.'] },
      { cells: ['bin / binarization', '이진화된 한 비트 / 구문 요소 값을 bin 문자열로 바꾸는 규칙.'] },
      { cells: ['transform coefficient level', '양자화된 계수 값(역양자화 전).'] },
      { cells: ['scaling list', '계수 위치별 양자화 가중치 행렬.'] },
      { cells: ['quantization parameter (QP)', '양자화 단계 크기를 정하는 값.'] },
      { cells: ['hypothetical reference decoder (HRD)', '비트스트림 적합성(버퍼 넘침·모자람)을 검사하는 가상 복호기 모델.'] },
      { cells: ['profile / tier / level', '쓸 수 있는 툴 집합 / 레벨 제약의 등급 / 크기·처리량 제약.'] }
    ]
  }
};
