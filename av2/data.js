/* AV2 페이지 데이터. refs는 [절 번호, 절 제목, md 행 번호]이며 행 번호는 근거 md의 헤딩 행이다.
   vvc 상자의 비교는 규격서에 없는 정리이므로 확신이 낮은 항목에 check(이유)를 단다. */
window.STUDY = {
  codec: 'av2',
  codecLabel: 'AV2',
  docLabel: 'AV2 Bitstream & Decoding Process Specification v1.0.0 (2026-05-28)',
  docOrg: 'AOMedia',
  docUrl: 'https://av2.aomedia.org/',
  crossLink: { href: '../vvc/index.html', label: 'VVC 페이지 →', shortLabel: 'VVC →' },
  inputLabel: '비트스트림 입력 (OBU) — 구조 보기',
  reconLabel: '복원 = 예측 + 잔차 (reconstruct)',
  outputLabel: '출력 (film grain 합성 포함)',

  stages: {
    partition: {
      title: '분할 구조',
      card: { href: 'partition.html', label: '분할 카드 보기 →' },
      short: ['superblock 64·128·256', '10가지 partition(4조각 유형 포함)', 'SDP', 'tile · tile group'],
      tools: [
        { name: 'Superblock', ko: '슈퍼블록 — 블록 나무의 최상위 블록',
          desc: '타일 안 블록 나무의 뿌리인 정사각 블록으로 64×64, 128×128, 256×256 루마 샘플 중 하나다. 시퀀스 헤더의 `use_256x256_superblock`, `use_128x128_superblock`으로 정한다. 의미 정의는 `use_256x256_superblock`을 "inter frames의 superblock이 256×256"이라고 적는다.',
          refs: [['5.4.3', 'Sequence partition config syntax', 1656], ['6.4.3', 'Sequence partition config semantics', 11405]] },
        { name: 'Partition 유형 (PARTITION_*)', ko: '블록 분할 — 재귀 분할 나무',
          desc: '`decode_partition`이 재귀로 불리며 블록마다 PARTITION_NONE, HORZ, VERT, HORZ_3, VERT_3, HORZ_4A, HORZ_4B, VERT_4A, VERT_4B, SPLIT 중 하나를 고른다. HORZ·VERT는 이분할, SPLIT은 정사각 4분할이며, 블록 크기마다 쓸 수 있는 유형은 9.2절이 첨부 header(all_tables.h)로 가리키는 `Partition_Subsize` 표가 정한다 — SPLIT은 128×128·256×256 블록에서만 쓸 수 있다. HORZ_3·VERT_3은 1:2:1로 나눈 뒤 가운데 부분을 직각 방향으로 다시 나눠 네 조각을 만든다. 4A·4B는 1:2:4:1·1:4:2:1 비율의 불균등 4분할이다(`enable_uneven_4way_partitions`). `reduce_pb_aspect_ratio`로 블록 가로세로 비 상한(기본 8)을 줄일 수 있다.',
          refs: [['5.20.3.1', 'Decode partition syntax', 5775], ['6.19.3.1', 'Decode partition semantics', 14320], ['6.19.3.2', 'Read partition semantics', 14403], ['6.4.3', 'Sequence partition config semantics', 11405], ['9.2', 'Conversion tables', 28065]] },
        { name: 'SDP (Semi-Decoupled Partitioning)', ko: '반분리 분할 — 크로마 별도 분할',
          desc: '크로마가 루마와 다른 분할 구조를 쓸 수 있다. 인트라 프레임에서 `TreeType`이 SHARED_PART이고 블록이 64×64일 때 시작되어 LUMA_PART·CHROMA_PART로 갈라진다. `enable_extended_sdp`가 1이면 인터 프레임에도 허용된다.',
          refs: [['6.4.3', 'Sequence partition config semantics', 11405], ['6.19.2.1', 'Decode tile semantics', 14234]] },
        { name: 'Tile · Tile group', ko: '타일 · 타일 그룹',
          desc: '프레임을 타일 격자로 나눈다. 타일 구성은 시퀀스 헤더(`seq_tile_info_present_flag`)에 두고 `allow_tile_info_change`이면 프레임마다 바꿀 수 있다. 타일 그룹 OBU 하나가 타일 스캔 순서로 연속한 타일(`tg_start`~`tg_end`)을 담는다.',
          refs: [['5.18.7.3', 'Tile params syntax', 4583], ['6.4.2', 'Sequence tile config semantics', 11399], ['5.19', 'Tile group OBU syntax', 5548], ['6.18', 'Tile group OBU semantics', 14192]] }
      ],
      vvc: {
        names: 'CTU · QT+MTT(이분할·삼분할) · dual tree · tile/slice/subpicture',
        diff: '최상위 블록이 최대 256×256(VVC CTU 최대 128). 분할은 한 단계에서 10가지 유형 중 하나를 고르는 재귀 나무이며, HORZ_3·VERT_3은 VVC 삼분할(세 조각)과 달리 가운데를 한 번 더 나눠 네 조각이다. 크로마 분리(SDP)는 인트라 프레임의 64×64에서 갈라진다는 점이 VVC dual tree와 닮았고, extended SDP로 인터 프레임까지 넓힐 수 있다. 슬라이스·서브픽처 대신 타일 그룹만 있다.'
      }
    },

    intra: {
      title: '인트라 예측',
      card: { href: 'intra.html', label: '인트라 카드 보기 →' },
      short: ['13 YMode + AngleDelta', 'MRLS', 'IBP', 'DIP', 'CFL', 'MHCCP', 'palette(Y)', 'IntraBC', 'DPCM'],
      tools: [
        { name: 'YMode 13종 + AngleDelta', ko: '인트라 모드', mini: ['modes', 'direction', 'smooth', 'paeth'],
          desc: 'DC_PRED, V_PRED, H_PRED, 그 밖의 방향 6개(D45·D135·D113·D157·D203·D67), SMOOTH_PRED·SMOOTH_V_PRED·SMOOTH_H_PRED, PAETH_PRED의 13개다. 방향 모드는 `AngleDeltaY`로 최대 ±3단계(단계당 3°, ANGLE_STEP)를 더한다. PAETH는 위+왼쪽−왼쪽위 값(base)에 가장 가까운 이웃 샘플을 고른다. 크로마는 같은 모드 집합에 UV_CFL_PRED가 더해진다.',
          refs: [['6.19.5.5', 'Read intra Y mode semantics', 14487], ['7.13.2.7', 'Directional intra prediction process', 19386], ['7.13.2.13', 'Smooth intra prediction process', 19852], ['7.13.2.2', 'Basic intra prediction process', 19240]] },
        { name: 'Wide angle intra prediction (WAIP)', ko: '광각 인트라 예측', mini: 'wide',
          desc: '인터-인트라가 아닌 블록에서 `wide_angle_mapping`이 블록의 폭·높이에 따라 예측 각도(pAngle)를 바꾼다.',
          refs: [['7.13.2.7', 'Directional intra prediction process', 19386]] },
        { name: 'MRLS (multiple reference line selection)', ko: '다중 참조 줄 선택', mini: ['mrls', 'mrlsec'],
          desc: '`mrl_index`로 더 먼 참조 줄을 쓰며 방향 모드에만 쓴다. `mrl_index`에 따라 각도에 Mrl_Index_To_Delta(0, +1, −1, 0)°가 더해지고, `mrl_sec_index`가 1이면 먼 줄 예측과 인접 줄 예측을 평균한다.',
          refs: [['6.4.5', 'Sequence intra config semantics', 11439], ['6.19.5.5', 'Read intra Y mode semantics', 14487], ['7.13.2.7', 'Directional intra prediction process', 19386]] },
        { name: 'Intra edge filter', ko: '참조 가장자리 필터', mini: 'edge',
          desc: '`mrl_index`가 0인 방향 예측에서 위·왼쪽 참조 샘플을 각도와 블록 크기로 고른 세기로 평활화한다(`enable_intra_edge_filter`).',
          refs: [['7.13.2.17', 'Intra edge filter strength selection process', 19969], ['7.13.2.18', 'Intra edge filter process', 20021]] },
        { name: 'IBP (Intra bi-prediction)', ko: '인트라 양방향 예측', mini: ['ibp', 'ibpdc'],
          desc: '루마 방향 예측에서 각도가 90° 미만 또는 180° 초과이고 AngleDelta가 짝수이며 `mrl_index`가 0이면, 반대 방향(각도 ±180°) 예측을 하나 더 만들어 위치별 가중치(ibp_weights)로 섞는다. DC_PRED에도 IBP DC 과정이 있다.',
          refs: [['7.13.2.7', 'Directional intra prediction process', 19386], ['7.13.2.9', 'IBP weights process', 19674], ['7.13.2.12', 'IBP DC process', 19805]] },
        { name: 'DIP (Data driven intra prediction)', ko: '데이터 기반 인트라 예측', mini: 'dip',
          desc: '왼쪽 위 참조 샘플 1개와 위·왼쪽 참조를 평균 낸 5개씩으로 11개 특징값을 만들고, `dip_mode`가 고른 가중치 표(Dip_Weights)와 곱해 8×8 예측을 만든 뒤 블록 크기로 재표본화한다. `dip_transpose`로 위·왼쪽의 역할을 바꾼다. YMode가 DC_PRED인 블록에서만 쓴다.',
          refs: [['6.19.7.8', 'DIP mode info semantics', 14762], ['7.13.2.3', 'Data driven intra prediction process', 19265], ['7.13.2.4', 'DIP features process', 19280], ['7.13.2.5', 'DIP transform process', 19319], ['7.13.2.6', 'DIP resample process', 19344]] },
        { name: 'CFL (Chroma from Luma)', ko: '휘도로 색차 예측', mini: 'cfl',
          desc: '복원 루마의 고주파 성분을 DC 예측 크로마에 더해 크로마를 예측한다. `cfl_index`가 CFL_EXPLICIT이면 alpha 부호·크기를 보내고, CFL_DERIVED_ALPHA이면 이웃 루마·크로마의 상관에서 alpha를 유도한다. 루마 다운샘플 필터는 `cfl_ds_filter_index`로 고른다.',
          refs: [['7.13.5', 'Predict chroma from luma process', 22430], ['6.19.7.25', 'Read CFL alphas semantics', 15178]] },
        { name: 'MHCCP (Multi-hypothesis cross component prediction)', ko: '다중 가설 교차 성분 예측', mini: 'mhccp',
          desc: '`cfl_index`가 CFL_MULTI일 때 쓴다. 이웃 참조 샘플로 파라미터 3개를 최소제곱(가우스 소거)으로 구하고, 루마 값(또는 `cfl_mh_dir`에 따른 이웃 루마)·루마 제곱 항·상수 항의 선형 결합으로 크로마를 예측한다.',
          refs: [['7.13.6', 'MHCCP process', 22687], ['7.13.7', 'Derive multi param process', 22748], ['7.13.8', 'Gaussian elimination process', 22828]] },
        { name: 'Palette (Y 평면)', ko: '팔레트', mini: 'palette',
          desc: '루마 블록을 팔레트 색과 색 인덱스 지도로 표현한다. 규격의 팔레트 구문·예측은 Y 평면(`palette_colors_y`)만 다룬다. 색 캐시(`use_palette_color_cache_y`)와 행 단위 반복(`identity_row_y`: 개별·한 색·윗줄 복사)이 있다.',
          refs: [['6.19.8.1', 'Palette mode info semantics', 15227], ['6.19.8.3', 'Palette tokens semantics', 15273], ['7.13.4', 'Palette prediction process', 22410]] },
        { name: 'IntraBC (intra block copy)', ko: '화면 내 블록 복사',
          desc: '같은 프레임의 루프 필터 전 복원 샘플을 블록 벡터로 복사한다. 참조 범위는 가장 최근에 복호한 64×64 영역 4개(local area)와 현재·이전 슈퍼블록 행에서 local을 뺀 영역(global area)이다. `morph_pred`가 1이면 BAWP 과정으로 밝기를 주변에 맞춘다(morphological prediction).',
          refs: [['6.17.3.3', 'Intra block copy params semantics', 13641], ['6.19.5.4', 'Read intra block copy semantics', 14461], ['7.13.3.26', 'Build morphological prediction process', 22164]] },
        { name: 'DPCM', ko: '잔차 차분 누적', mini: 'dpcm',
          desc: '무손실 블록에서 `use_dpcm_y`(크로마는 `use_dpcm_uv`)가 1이면 역변환 뒤 잔차를 V_PRED면 세로로, 그 밖이면 가로로 누적 합산한다.',
          refs: [['6.19.5.5', 'Read intra Y mode semantics', 14487], ['7.15.4', '2D inverse transform process', 23424]] }
      ],
      vvc: {
        names: '67 모드(planar·DC·angular) · WAIP · MRL · ISP · MIP · PDPC · CCLM · palette · IBC · BDPCM',
        diff: '방향 모드가 "공칭 방향 + 3° 단위 AngleDelta" 구조이고 SMOOTH·PAETH가 있으며, 모드는 MPM 대신 이웃 결합 모드로 만든 61개 순서 목록의 번호로 보낸다. DIP는 MIP처럼 축소 특징 × 학습 가중치 → 업샘플 구조이지만 특징 11개·모드 6개·출력 8×8로 크기와 무관하다. PDPC라는 툴은 없고 IBP(반대 방향 예측 혼합)와 IBP DC가 위치별 가중치 보정 자리를 맡는다. ISP라는 툴도 없고, 인트라 블록의 변환 분할과 변환 블록 단위 예측이 같은 기능을 한다. MHCCP는 VVC에 없다(ECM의 CCCM과 같은 계열). 팔레트는 루마만이다. DPCM은 무손실 블록에서 역변환 뒤 Residual을 누적하고, VVC BDPCM은 변환 생략 블록에서 스케일링 과정의 계수를 누적한다.'
      }
    },

    inter: {
      title: '인터 예측',
      card: { href: 'inter.html', label: '인터 카드 보기 →' },
      short: ['RefStackMv + DRL', 'ref MV bank', 'warp(LOCAL·DELTA·EXTEND)', 'global motion', 'TIP', 'refinemv', 'optflow', 'BAWP', 'CWP', 'wedge·diffwtd', 'inter-intra'],
      tools: [
        { name: 'MV 후보 stack + DRL', ko: '움직임 벡터 예측 목록', mini: ['stack', 'drl'],
          desc: '단일 후보 목록 `RefStackMv`(최대 MAX_REF_MV_STACK_SIZE = 6)를 공간 이웃 scan, 시간 후보, 유도 후보, ref MV bank로 채우고, `drl_mode` 비트를 되풀이해 후보(RefMvIdx)를 고른다(DRL = Dynamic Reference List). 단일 예측 YMode는 NEARMV·GLOBALMV·NEWMV·WARPMV·WARP_NEWMV, 복합 예측은 NEAR_NEARMV·NEAR_NEWMV·NEW_NEARMV·GLOBAL_GLOBALMV·NEW_NEWMV·JOINT_NEWMV다. `DrlReorder`로 후보 정렬 여부를 정한다.',
          refs: [['7.12.2', 'Find MV stack process', 17614], ['6.19.7.7', 'Read drl idx semantics', 14752], ['6.19.7.5', 'Inter block mode info semantics', 14680]] },
        { name: 'Ref MV bank', ko: '최근 MV 은행', mini: 'bank',
          desc: '`enable_refmvbank`이면 블록마다 쓴 움직임 벡터를 참조 조합별 은행 9개(BANK_REFS_PER_FRAME) 중 하나에 각 4개(REF_MV_BANK_SIZE)까지 쌓아 두고, 후보 목록을 정렬한 뒤 채우는 데 쓴다.',
          refs: [['6.4.6', 'Sequence inter config semantics', 11463], ['7.12.2.21', 'Fill mvp from ref mv bank process', 18733], ['6.19.2.2', 'Reset reference motion vector bank function semantics', 14304]] },
        { name: 'Motion field estimation', ko: '시간 움직임 필드 투영', mini: ['mfe', 'tsample'],
          desc: '`use_ref_frame_mvs`이면 참조 프레임들에 저장된 MV를 프레임 거리로 선형 투영해 8×8 격자의 움직임 필드를 참조 프레임마다 만든다. 시간 후보(temporal scan)와 TIP가 이 필드를 쓴다.',
          refs: [['7.9', 'Motion field estimation process', 16312], ['7.12.2.7', 'Temporal scan process', 17962], ['7.22', 'Motion field motion vector storage process', 26097]] },
        { name: 'MVD 부호화 (JOINT_NEWMV·AMVD·정밀도)', ko: '움직임 벡터 차', mini: ['shell', 'amvd', 'joint'],
          desc: 'MVD는 두 성분 크기의 합을 shell 클래스(`shell_set`, `shell_class`)와 offset으로, 작은 성분과 그 위치를 `col_mv_greater`·`col_mv_index`로 부호화한다. `use_amvd`(AMVD)면 `mv_joint`와 성분별 `amvd_index`로 정해진 크기 표에서 고른다. JOINT_NEWMV는 먼 참조의 MVD만 보내고 가까운 참조 쪽은 두 참조까지의 거리 비로 늘여 쓴다(`jmvd_scale_mode`로 ×2·/2). MV 정밀도는 프레임 기본값(FrameMvPrecision)이나 블록별 `pb_mv_precision`으로 정하며(`enable_flex_mvres`), MVD 부호를 유도할 수도 있다(`enable_mvd_sign_derive`).',
          refs: [['5.20.7.13', 'Assign MV syntax', 8411], ['6.19.7.18', 'MV semantics', 15033], ['6.19.7.5', 'Inter block mode info semantics', 14680], ['6.4.6', 'Sequence inter config semantics', 11463]] },
        { name: 'Skip mode', ko: '스킵 모드',
          desc: '`skip_mode`가 1이면 복합 예측에 해당하는 기본 설정을 쓰고 모드 정보 대부분을 생략한다. 프레임 단위 설정은 skip mode params가 정한다.',
          refs: [['6.19.5.9', 'Skip mode semantics', 14568], ['5.18.8.2', 'Skip mode params syntax', 5160]] },
        { name: 'Global motion', ko: '전역 움직임',
          desc: '프레임 헤더에 참조 프레임별 전역 움직임 파라미터를 보내고, GLOBALMV·GLOBAL_GLOBALMV 블록은 이 파라미터에서 얻은 움직임으로 예측한다.',
          refs: [['5.18.9.1', 'Global motion params syntax', 5208], ['6.17.9.1', 'Global motion params semantics', 14046], ['7.12.2.1', 'Setup global MV process', 17708]] },
        { name: 'Warp (LOCALWARP · DELTAWARP · EXTENDWARP · WARPMV)', ko: '블록 변형 움직임', mini: 'warp',
          desc: 'motion_mode가 LOCALWARP이면 이웃 블록 표본(find warp samples)으로 블록의 warp 파라미터를 추정하고, DELTAWARP는 예측한 warp 파라미터에 차이(`warp_delta_param_*`)를 더하며(4 또는 6 파라미터), EXTENDWARP는 블록 MV로 확장 추정한다. WARPMV·WARP_NEWMV 모드는 warp 후보(`warp_idx`)를 쓴다. 샘플 예측은 block warp 과정이 한다. motion_mode 값은 SIMPLE·INTERINTRA·LOCALWARP·DELTAWARP·EXTENDWARP다.',
          refs: [['6.19.7.13', 'Read motion mode semantics', 14943], ['6.19.7.6', 'Read warp delta semantics', 14746], ['7.12.3', 'Find warp samples process', 18894], ['7.13.3.23', 'Warp estimation process', 21719], ['7.13.3.24', 'Extend warp estimation process', 21859], ['7.13.3.19', 'Block warp process', 21361]] },
        { name: 'TIP (Temporally interpolated prediction)', ko: '시간 보간 예측', mini: 'tip',
          desc: '가장 가까운 과거·미래 참조(ClosestPast, ClosestFuture — 미래 참조가 없으면 두 번째로 가까운 과거) 사이로 투영한 움직임 필드로 현재 프레임 위치의 예측을 만든다. TIP_FRAME_AS_REF이면 블록이 TIP_FRAME을 참조로 고를 수 있고, TIP_FRAME_AS_OUTPUT이면 프레임 전체를 TIP 블록으로 만든다(OBU_LEADING_TIP·OBU_REGULAR_TIP). 구멍 채우기(`allow_tip_hole_fill`), 전역 오프셋(TipGlobalMv), 두 참조 가중치(`tip_global_wtd_index`)가 있다.',
          refs: [['7.10', 'Setup TIP motion field process', 17094], ['7.10.6', 'Build TIP process', 17358], ['7.13.3.2', 'Predict TIP process', 20209], ['6.17.2', 'Frame header info semantics', 13110]] },
        { name: 'Refine MV', ko: '복호기 측 MV 다듬기', mini: 'refinemv',
          desc: '`use_refinemv`가 1이면(현재 프레임 양쪽에 같은 거리의 두 참조) 16×16 이하 단위로, L0에 더하고 L1에서 빼는 대칭 정수 오프셋(±2) 중 두 참조 블록 간 SAD가 가장 작은 것을 찾아 움직임 벡터를 다듬는다. TIP 블록에도 쓸 수 있다(`enable_tip_refinemv`).',
          refs: [['7.13.3.3', 'Predict refine mv process', 20258], ['7.13.3.6', 'Search refine mv process', 20383]] },
        { name: 'Optical flow refinement', ko: '광류 MV 갱신', mini: 'opfl',
          desc: '복합 예측 블록에서 루마 4×4 또는 8×8 서브블록마다 광류로 MV를 다시 구하고(OpflMvs), 그 MV로 서브블록을 다시 움직임 보상한다. 사용 방식은 `enable_opfl_refine`(REFINE_NONE·SWITCHABLE·ALL·AUTO)과 블록의 `use_optflow`가 정한다.',
          refs: [['7.13.3.8', 'Predict optflow block process', 20528], ['7.13.3.9', 'Get optflow based mv process', 20614], ['7.13.3.12', 'Compute optflow motion vector process', 20731], ['6.4.6', 'Sequence inter config semantics', 11463]] },
        { name: 'BAWP (Block Adaptive Weighted Prediction)', ko: '블록 적응 가중 예측', mini: 'bawp',
          desc: '주변 복원 샘플과 참조 프레임의 대응 샘플(또는 OrderHint 거리)로 스케일과 오프셋을 정해 인터 예측 샘플을 선형으로 고친다. 루마는 `use_bawp`, 크로마는 `use_bawp_chroma`로 켠다.',
          refs: [['7.13.3.25', 'Block adaptive weighted prediction process', 21955], ['6.19.7.5', 'Inter block mode info semantics', 14680]] },
        { name: 'CWP · implicit mask blending', ko: '복합 가중치 · 암묵 마스크 혼합', mini: ['cwp', 'impmask'],
          desc: 'COMPOUND_AVERAGE 블록은 두 예측을 cwpWeight : 16 − cwpWeight로 섞는다(`cwp_idx`, `enable_cwp`). `enable_imp_msk_bld`이면 조건에 맞는 평균 블록을 참조 위치별 마스크(get_mask)로 섞는다.',
          refs: [['7.13.3.14', 'Predict subblock process', 20889], ['6.4.6', 'Sequence inter config semantics', 11463]] },
        { name: 'Masked compound (COMPOUND_WEDGE · COMPOUND_DIFFWTD)', ko: '마스크 복합 예측', mini: 'wedge',
          desc: '`compound_type`이 COMPOUND_WEDGE이면 20개 각도(wedgeAngle)와 거리로 정한 쐐기 마스크로, COMPOUND_DIFFWTD이면 두 예측의 차이로 만든 마스크로 두 예측을 섞는다.',
          refs: [['6.19.7.15', 'Read compound type semantics', 14968], ['6.19.7.17', 'Read wedge mode semantics', 14998], ['7.13.3.27', 'Wedge mask process', 22174], ['7.13.3.28', 'Difference weight mask process', 22302], ['7.13.3.30', 'Mask blend process', 22366]] },
        { name: 'Inter-intra', ko: '인터·인트라 혼합', mini: 'interintra',
          desc: 'motion_mode가 INTERINTRA이면 인터 예측과 II_DC·II_V·II_H·II_SMOOTH 인트라 예측을 섞는다. `wedge_interintra`면 쐐기 마스크, 아니면 인트라 모드별 마스크를 쓴다. WARPMV 블록용 `warp_inter_intra`도 있다.',
          refs: [['6.19.7.14', 'Read inter intra semantics', 14949], ['7.13.3.29', 'Intra mode variant mask process', 22325]] },
        { name: '보간 필터 · 참조 크기 변환', ko: 'interpolation filter', mini: ['interp', 'scale'],
          desc: 'EIGHTTAP, EIGHTTAP_SMOOTH, EIGHTTAP_SHARP, BILINEAR 중 하나를 프레임 단위로, 또는 SWITCHABLE이면 블록마다(`interp_filter`) 고른다. 참조 프레임 크기가 다르면 MV 스케일링 과정으로 위치를 환산하며, 참조는 현재 프레임의 2배 이하·1/16 이상 크기여야 한다.',
          refs: [['6.17.5.1', 'Interpolation filter semantics', 13714], ['7.13.3.17', 'Motion vector scaling process', 21083], ['7.7', 'Get ref frames process', 16035]] }
      ],
      vvc: {
        names: 'merge(HMVP) · AMVP · MMVD · SMVD · affine · SbTMVP · DMVR · BDOF · PROF · GPM · CIIP · BCW · 명시적 WP',
        diff: 'merge와 AMVP로 나뉜 VVC와 달리 한 후보 stack에서 NEARMV(그대로)·NEWMV(MVD 추가)로 고른다. affine 자리는 warp 계열이 맡지만 모델이 6-파라미터 행렬이고, 최소제곱·delta·연장으로 얻으며, 8×8마다 샘플별 위상 필터로 예측한다(VVC는 CPMV, 4×4 서브블록 MV + PROF). GPM 자리는 wedge·diffwtd 마스크로, 복합 블록의 두 예측을 0..64 가중으로 섞는다(VVC는 merge 후보 둘, 0..8 가중). CIIP 자리는 inter-intra(인트라 4모드, 위치별 가중), BCW 자리는 CWP(/16 가중, 참조가 같은 쪽이면 바깥으로 늘이는 값 포함)다. refine MV는 DMVR처럼 거리 대칭 복합에서 ±2 정수 대칭 탐색을 하지만 부분 샘플 보정이 없다. 광류는 VVC BDOF가 샘플 보정값을 더하는 것과 달리 서브블록 MV를 새로 구해 다시 보상한다. TIP, global motion, BAWP는 VVC에 대응 툴이 없다. 행별 조문 대조는 인터 카드의 VVC 대응 표에 있다.'
      }
    },

    transform: {
      title: '역변환',
      card: { href: 'transform.html', label: '역변환 카드 보기 →' },
      short: ['DCT·ADST·FDST·IDT 16유형', 'TX partition', 'IST', 'DDT', 'CCTX', 'FSC', 'WHT(무손실)'],
      tools: [
        { name: '1차 변환 (TX_TYPES 16종)', ko: 'primary transform',
          desc: '1-D 커널 DCT, ADST, FDST, IDT(항등)의 행·열 조합으로 16가지 2-D 변환 유형을 만든다. 변환 크기는 TX_4X4~TX_64X64(정사각·직사각 25종)이며, 1-D 행렬 변환은 32점까지 정의되어 있고, 계수는 32×32까지만 읽으며 64 변은 32점으로 역변환한 뒤 표본 복제로 늘린다. 변환 유형은 루마에서만 읽고 크로마는 대응 루마 블록의 유형을 쓰며, `enable_chroma_dctonly`이면 크로마는 DCT만 쓴다.',
          refs: [['7.15.4', '2D inverse transform process', 23424], ['7.15.2.1', '1d inverse transform process', 23164], ['6.19.6.1', 'TX size semantics', 14590], ['6.19.7.23', 'Coefficients semantics', 15106]] },
        { name: 'TX partition', ko: '변환 분할',
          desc: '블록 안 변환 분할을 `tx_do_partition`·`tx_partition_type`으로 정한다. 유형은 TX_PARTITION_NONE·SPLIT·HORZ·VERT·HORZ4·VERT4·HORZ5·VERT5이며 `reduced_tx_part_set`으로 집합을 줄일 수 있다.',
          refs: [['5.20.6.3', 'Read TX partition syntax', 7563], ['6.19.6.3', 'Read TX partition semantics', 14633]] },
        { name: 'IST (Intra-inter Secondary Transforms)', ko: '인트라·인터 이차 변환',
          desc: '루마 블록의 저주파 계수에 행렬 기반 이차 변환을 1차 역변환보다 먼저 건다(reconstruct 1단계). 4×4용(16×8)과 8×8용(48×32) 커널이 여러 세트로 있고, 인트라·인터 블록에 따로 켠다(`enable_intra_ist`, `enable_inter_ist`).',
          refs: [['7.15.3', 'Secondary transform process', 23279], ['7.14.3', 'Reconstruct process', 22976], ['6.4.8', 'Sequence transform quant entropy config semantics', 11574]] },
        { name: 'DDT (Data Dependent Transform)', ko: '데이터 의존 변환',
          desc: '`enable_inter_ddt`이면 인터 블록(IntraBC 제외)에서 ADST·FDST가 골라진 길이 8·16 방향을 DDTX·FDDT 커널로 바꿔 쓴다.',
          refs: [['7.15.4', '2D inverse transform process', 23424], ['7.15.2.1', '1d inverse transform process', 23164], ['6.4.8', 'Sequence transform quant entropy config semantics', 11574]] },
        { name: 'CCTX (Cross Component Transform)', ko: '교차 성분 변환',
          desc: '같은 자리의 Cb·Cr 역양자화 계수 쌍을 `cctx_type`이 고른 각도(±30°, ±45°, ±60°)의 회전 행렬(Cctx_Mtx)로 섞은 뒤 각 평면을 역변환한다(계수 영역). 두 크로마 사이 상관을 이용한다.',
          refs: [['6.19.7.23', 'Coefficients semantics', 15106], ['7.14.6', 'Get dequant process', 23105]] },
        { name: 'FSC (Forward Skip Coding)', ko: '순방향 생략 부호화',
          desc: '`fsc_mode`가 켜진 인트라 블록은 정규 계수 부호화 대신 순방향 스캔과 첫 위치 규칙을 쓰는 특수 계수 부호화와 항등 변환(IDTX)을 쓴다. 폭·높이 FSC_MAX(32) 이하 블록에서만 읽고, `enable_fsc`면 IDTX인 인터 루마 블록도 같은 계수 부호화를 쓴다.',
          refs: [['6.4.8', 'Sequence transform quant entropy config semantics', 11574], ['6.19.5.5', 'Read intra Y mode semantics', 14487]] },
        { name: 'WHT (무손실)', ko: 'Walsh-Hadamard 변환',
          desc: '무손실(Lossless) 블록은 역 WHT를 쓰거나, 변환 유형이 IDTX이면 계수를 자리이동만 해서 잔차로 쓴다.',
          refs: [['7.15.2.2', 'Inverse Walsh-Hadamard transform process', 23228], ['7.15.4', '2D inverse transform process', 23424]] }
      ],
      vvc: {
        names: 'DCT-II + MTS(DST-VII·DCT-VIII) · LFNST · SBT · transform skip · JCCR · ACT',
        diff: '커널이 DCT·ADST·FDST·IDT(+인터용 DDT)이고 TxType 16가지를 루마 변환 블록마다 신호한다(VVC는 trType 0·1·2를 CU마다 암묵 또는 `mts_idx`로). 정수 커널 값도 VVC와 다르다. IST는 LFNST 자리의 이차 변환이지만 인터 블록에도 쓰고 세트가 더 많다. CCTX는 JCCR 자리이지만 잔차에서 다른 크로마를 유도하지 않고 두 크로마 계수를 모두 보내 회전한다. FSC는 transform skip 자리(IDTX + 순방향 계수 부호화)다. 변환 분할은 VVC의 암묵 분할·ISP·SBT가 아니라 TX partition 유형을 신호한다. ACT에 대응하는 툴은 없다. 행별 조문 대조는 역변환 카드의 VVC 대응 표에 있다.'
      }
    },

    quant: {
      title: '역양자화',
      card: { href: 'quant.html', label: '역양자화 카드 보기 →' },
      short: ['base_q_idx(24마다 2배)', 'delta q', 'segmentation', 'TCQ', 'parity hiding', 'QM'],
      tools: [
        { name: 'base_q_idx · qlookup', ko: '양자화 인덱스',
          desc: '`base_q_idx`(8비트 영상은 8비트, 그 밖은 9비트)가 프레임 기준 양자화 인덱스이며 Y AC에 쓰고, Y DC·U/V DC·AC는 이에 대한 delta로 정한다. 양자화 단계는 qlookup 표에서 얻으며 인덱스 q가 24 늘 때마다 2배가 된다.',
          refs: [['5.18.6.1', 'Quantization params syntax', 4331], ['6.17.6.1', 'Quantization params semantics', 13742], ['7.14.2', 'Dequantization functions', 22911]] },
        { name: 'Quantizer index delta', ko: '블록 단위 q 조정',
          desc: '`delta_q_present`이면 슈퍼블록의 첫 블록에서 quantizer index delta를 읽어 현재 양자화 인덱스를 바꾼다.',
          refs: [['6.19.5.11', 'Quantizer index delta semantics', 14576], ['6.19.2.1', 'Decode tile semantics', 14234]] },
        { name: 'Segmentation', ko: '세그먼트 — 블록 그룹별 설정',
          desc: '4×4 블록마다 세그먼트 번호(8개, `enable_ext_seg`이면 16개)를 두고 세그먼트별 특징(SEG_LVL_ALT_Q 양자화, SEG_LVL_SKIP, SEG_LVL_GLOBALMV)을 적용한다. 세그먼트 지도는 참조 프레임마다 저장되어 다음 프레임이 다시 쓸 수 있다.',
          refs: [['6.17.7.1', 'Segmentation params semantics', 13800], ['6.4.4', 'Sequence segment config semantics', 11431]] },
        { name: 'TCQ (Trellis coded quantization)', ko: '격자 부호화 양자화',
          desc: '루마의 TX_CLASS_2D 변환 블록(무손실·FSC 제외)에서, 직전 계수 레벨의 패리티로 바뀌는 8개 상태(tcqState)에 따라 양자화 레벨을 해석한다. 상태는 계수 문맥 선택에도 들어간다. `enable_tcq`·`allow_tcq`로 켠다.',
          refs: [['7.14.4', 'Dequantization process', 23006], ['5.20.7.27', 'Coefficients syntax', 9525], ['6.4.8', 'Sequence transform quant entropy config semantics', 11574]] },
        { name: 'Parity hiding', ko: '패리티 숨김',
          desc: 'DC 계수 레벨의 패리티를 같은 변환 블록 계수 레벨 합의 패리티에 숨겨 DC를 낮은 정밀도로 보낸다. TCQ를 쓰는 프레임과 무손실에서는 꺼진다.',
          refs: [['6.4.8', 'Sequence transform quant entropy config semantics', 11574]] },
        { name: 'Quantizer matrix (QM)', ko: '양자화 행렬',
          desc: '주파수 위치별 가중 행렬을 레벨(`qm_y`, `qm_u`, `qm_v`)로 고른다. 기본 행렬(15레벨)은 규격 첨부 표에 있고, 8×8 이하 크기의 사용자 정의 행렬은 Quantizer Matrix OBU가 user defined QM 구문으로 보낸다.',
          refs: [['6.17.6.2', 'Setup QM params semantics', 13760], ['6.12', 'Quantizer Matrix OBU semantics', 12519], ['6.4.11', 'User defined QM semantics', 11662]] }
      ],
      vvc: {
        names: 'QP(6마다 2배) · cu_qp_delta · dependent quantization · sign data hiding · scaling list(APS)',
        diff: '양자화 축이 QP가 아니라 q 인덱스이고 2배 간격이 24다. DC·AC를 평면마다 델타로 따로 조정하며 크로마 QP 매핑 표는 없다. TCQ는 VVC 종속 양자화 자리로, 둘 다 패리티로 상태를 옮기고 상태에 따라 2 × 레벨 또는 2 × 레벨 − 1로 재구성하지만, 상태가 8개(VVC는 4개)이고 루마에만 쓴다. parity hiding은 VVC sign data hiding처럼 합의 패리티를 쓰지만 숨기는 대상이 부호가 아니라 DC 레벨의 패리티다. 세그먼트별 양자화는 VVC에 대응 구조가 없다. 기본 양자화 행렬이 규격에 있다(VVC 기본은 평탄). 행별 조문 대조는 역양자화 카드의 VVC 대응 표에 있다.'
      }
    },

    entropy: {
      title: '엔트로피 복호',
      card: { href: 'entropy.html', label: '엔트로피 복호 카드 보기 →' },
      short: ['Symbol decoder(다치 CDF)', 'CDF 적응·상속', '계수 부호화', '헤더 서술자 f·uvlc·leb128'],
      tools: [
        { name: 'Symbol decoder', ko: '다치 산술 복호기',
          desc: '최대 8개 값을 갖는 심볼을 CDF 배열(누적 확률 × 32768)로 한 번에 복호한다. `read_symbol`은 심볼마다 CDF를 갱신하며, 갱신 속도는 CDF에 저장된 기본 속도 번호와 사용 횟수(최대 32)로 정한다. 등확률 비트는 `read_bool`·`read_literal`로 읽는다.',
          refs: [['8.2', 'Parsing process for symbol decoder', 26484], ['8.2.6', 'Symbol decoding process', 26802], ['8.2.3', 'Boolean decoding process', 26695], ['8.2.5', 'Parsing process for read_literal', 26786]] },
        { name: 'CDF 초기화 · 상속 · 평균', ko: 'frame context',
          desc: '프레임 시작 때 CDF를 기본값으로 두거나 `primary_ref_frame`이 가리키는 참조 프레임의 저장분에서 불러오고(`load_cdfs`), 섞을 수도 있다(`blend_cdfs`). 타일마다 그 CDF에서 새로 출발하고, 타일 복호가 끝나면 `context_update_tile_id` 타일의 CDF, 또는 `enable_avg_cdf`·`avg_cdf_type`이 모두 1이면 앞 타일들(최대 8개)의 평균을 저장하며, `frame_end_update_cdf`가 이를 프레임 CDF로 삼는다(사용 횟수는 3/4로). `disable_cdf_update`이면 프레임 안 갱신을 끈다.',
          refs: [['6.17.2', 'Frame header info semantics', 13110], ['8.2.2', 'Initialization process for symbol decoder', 26490], ['8.2.4', 'Exit process for symbol decoder', 26719], ['7.5', 'Frame end update CDF process', 15954]] },
        { name: '계수 부호화', ko: 'coefficients',
          desc: '변환 블록마다 `all_zero`, EOB 위치(`eob_pt_*`), 계수 레벨(`coeff_base`·`coeff_br`)과 부호를 읽고, 큰 레벨은 `read_quant`가 등확률 비트로 나머지를 읽는다. 저주파(LF) 영역은 별도 CDF를 쓰고 TCQ 상태가 CDF 선택에 들어간다.',
          refs: [['5.20.7.27', 'Coefficients syntax', 9525], ['6.19.7.23', 'Coefficients semantics', 15106], ['8.3.2', 'Cdf selection process', 26886]] },
        { name: '헤더 서술자', ko: 'descriptors',
          desc: 'OBU 헤더, 시퀀스 헤더, 프레임 헤더처럼 산술 부호화 밖의 구문은 `f(n)`, `uvlc()`, `leb128()`, `su(n)`, `ns(n)` 등 서술자로 읽는다. 프레임 헤더 정보(frame header info)는 산술 부호화를 쓰지 않는다.',
          refs: [['4.11', 'Descriptors', 1105], ['4.11.3', 'uvlc()', 1115], ['4.11.6', 'leb128()', 1171]] }
      ],
      vvc: {
        names: 'CABAC(문맥 적응 이진 산술) · 이진화 · 잔차 부호화 · Exp-Golomb(헤더)',
        diff: '구문 요소를 bin으로 이진화하지 않고 최대 8값 심볼을 CDF로 바로 복호한다. 확률 상태(CDF)를 참조 프레임 단위로 저장·상속하고 타일 평균을 쓸 수 있다는 점이 슬라이스마다 초기값 표로 시작하는 VVC CABAC와 다르다. 헤더의 uvlc()·svlc()는 VVC ue(v)·se(v)와 같은 0차 Exp-Golomb 꼴이고, 그 밖에 leb128()·ns(n)·rg(n) 등이 더 있다. 행별 조문 대조는 엔트로피 복호 카드의 VVC 대응 표에 있다.'
      }
    },

    loopfilter: {
      title: '루프 필터 체인',
      card: { href: 'loopfilter.html', label: '루프 필터 카드 보기 →' },
      ordered: true,
      chain: ['Deblocking', 'CDEF', 'CCSO', 'Loop restoration', 'GDF (루마)'],
      chainNote: '순서 정본: 7.2 — TIP 출력 프레임은 TIP 디블로킹만 거침',
      tools: [
        { step: 1, name: 'Deblocking filter', ko: '디블로킹 필터',
          desc: '평면·방향별 `apply_deblocking_filter`에 따라 모든 수직 경계를 거른 뒤 수평 경계를 거른다. 경계마다 필터 최대 폭과 적응 세기를 정하며, `allow_df_sub_pu`이면 예측 단위 안 서브블록 경계도 거른다.',
          refs: [['7.17', 'Deblocking filter process', 23767], ['7.17.3', 'Filter maximum width process', 24044], ['7.17.5', 'Adaptive filter strength process', 24088]] },
        { step: 2, name: 'CDEF (Constrained Directional Enhancement Filter)', ko: '방향성 강화 필터',
          desc: '8×8 블록마다 주 방향을 찾아 그 방향을 따라 deringing 필터를 건다. 파라미터(`cdef_idx`)는 64×64 루마 블록마다 둔다. 잔차가 없는(skip) 블록에도 걸지는 CdefOnSkipTxfm과 프레임 플래그가 정한다. 입력은 디블로킹된 CurrFrame, 출력은 CdefFrame이다.',
          refs: [['7.18', 'CDEF process', 24311], ['7.18.2', 'CDEF direction process', 24429], ['7.18.3', 'CDEF filter process', 24509]] },
        { step: 3, name: 'CCSO (Cross Component Sample Offset)', ko: '교차 성분 샘플 오프셋',
          desc: '디블로킹된 CurrFrame의 루마(CDEF 전)로 밝기 대역과 이웃 차이를 분류해 CdefFrame의 루마·크로마 샘플에 오프셋을 더한다 — CDEF와 같은 입력에서 갈라져 CDEF 결과에 덧붙는다. 블록마다 켜고 끈다.',
          refs: [['7.19', 'CCSO process', 24627], ['7.19.1', 'Apply CCSO filter process', 24639]] },
        { step: 4, name: 'Loop restoration', ko: '루프 복원 필터',
          desc: '64 루마 줄 높이의 스트라이프 단위로, 복원 단위마다 RESTORE_WIENER_NONSEP(비분리 Wiener — 크로마는 루마 탭 포함) 또는 RESTORE_PC_WIENER(화소 분류 Wiener, 루마 전용)를 고른다. 입력은 CurrFrame·CdefFrame, 출력은 LrFrame이다.',
          refs: [['7.20', 'Loop restoration process', 24792], ['7.20.1', 'Loop restore block process', 24823], ['7.20.3', 'Non-separable Wiener filter process', 25010], ['7.20.4', 'Pixel classified Wiener filter process', 25155]] },
        { step: 5, name: 'GDF (Guided detail filter)', ko: '가이드 디테일 필터',
          desc: 'loop restore block 과정 안에서 Wiener 다음에 루마에만 건다. 입력은 Wiener 결과가 아니라 stripe 안 CdefFrame(밖은 CurrFrame)이며, 네 방향의 곡률과 이웃 차로 qindex·참조 거리별 오차 표를 찾아 그 보정값을 LrFrame 루마에 더한다(`gdf_frame_enable`).',
          refs: [['7.20.5', 'Apply GDF filter process', 25309], ['7.20.1', 'Loop restore block process', 24823]] },
        { name: 'Deblocking filter for TIP', ko: 'TIP 출력 프레임 전용',
          desc: 'TipFrameMode가 TIP_FRAME_AS_OUTPUT이면 위 체인 대신 `apply_deblocking_filter_tip`일 때 TIP 디블로킹만 하고 그 결과를 LrFrame으로 쓴다.',
          refs: [['7.16', 'Deblocking filter for TIP process', 23659], ['7.2', 'Decode frame wrapup process', 15383]] }
      ],
      vvc: {
        names: 'LMCS 역매핑 → Deblocking → SAO → ALF · CC-ALF',
        diff: 'VVC는 LMCS 역매핑 → 디블로킹 → SAO → ALF(CC-ALF), AV2는 디블로킹 → CDEF → CCSO → Loop restoration → GDF다. CDEF와 GDF는 VVC에 대응 툴이 없다. CCSO는 SAO처럼 밴드·에지로 오프셋을 더하지만 분류를 CDEF 전 루마로 하고 루마·크로마 어느 평면에나 걸어, 같은 성분 오프셋(SAO 자리)과 교차 성분 보정(CC-ALF 자리)을 함께 맡는다. Loop restoration은 ALF 자리지만 복원 단위마다 유형을 고르고, 비분리 Wiener는 클리핑 없이 단위·프레임 계수를, PC Wiener는 4×4 분류로 첨부 표의 고정 필터를 쓴다(ALF 고정 필터 자리). 크로마 Wiener의 루마 탭도 교차 성분 필터다. AV2에는 LMCS가 없다. 행별 조문 대조는 루프 필터 카드의 VVC 대응 표에 있다.'
      }
    },

    refs: {
      title: '참조 프레임 저장·관리',
      card: { href: 'refs.html', label: '참조 프레임 카드 보기 →' },
      short: ['슬롯(최대 16) + refresh_frame_flags', 'ref_frame_idx(7개)', 'OrderHint', 'SEF·implicit output', 'CLK·OLK·RAS·long-term', 'BRU', 'bridge', 'film grain'],
      tools: [
        { name: 'Reference frame 슬롯 · refresh_frame_flags', ko: '참조 프레임 저장소',
          desc: '참조 프레임 저장소는 슬롯 배열이다(NumRefFrames, 기본 8, 최대 NUM_REF_FRAMES = 16). 복호가 끝나면 `refresh_frame_flags` 비트마스크(또는 짧은 형식 `frame_to_refresh`)가 가리키는 슬롯마다 현재 프레임과 크기·OrderHint·양자화·CDF·움직임·필터 계수 같은 상태를 저장한다. 쓸 수 있는지는 슬롯마다의 RefValid가 정한다(키·스위치 프레임은 처음 갱신한 슬롯만 유효).',
          refs: [['7.23', 'Reference frame update process', 26377], ['6.4.6', 'Sequence inter config semantics', 11463], ['6.17.2', 'Frame header info semantics', 13110]] },
        { name: 'ref_frame_idx · 참조 선택', ko: '프레임의 참조 목록',
          desc: '프레임은 최대 REFS_PER_FRAME = 7개 참조를 쓴다. 스위치·bridge 프레임이나 `frame_explicit_ref_frame_map`(시퀀스 `explicit_ref_frame_map`일 때)이면 `ref_frame_idx`를 보내고, 아니면 get ref frames 과정이 슬롯별 OrderHint·양자화 인덱스·해상도로 점수를 매겨 정한다. 이어서 과거·미래 참조 수와 ClosestPast·ClosestFuture를 정한다.',
          refs: [['7.7', 'Get ref frames process', 16035], ['7.8', 'Get past future cur ref lists process', 16265]] },
        { name: 'OrderHint', ko: '출력 순서 힌트',
          desc: '`order_hint`(OrderHintBits 비트)는 예상 출력 순서의 아래 비트이고, 유효 슬롯들의 최대 순서 값 근처로 펼친 값이 OrderHint다(CLK·제한 스위치는 그대로). 참조 사이 거리(get relative distance)는 펼친 값의 차를 ±127로 자른 값이다.',
          refs: [['6.17.2', 'Frame header info semantics', 13110], ['5.18.3.1', 'Get relative distance function', 4093]] },
        { name: '출력 — SEF · implicit · immediate', ko: 'output',
          desc: '`immediate_output_frame`이면 복호 즉시 내보내고, `implicit_output_frame`이면 슬롯에 든 채 기다렸다가 순서 값 차례로(또는 그 슬롯이 덮이기 직전에) 내보낸다. SEF(OBU_LEADING_SEF·OBU_REGULAR_SEF)는 슬롯에 이미 있는 프레임을 (다시 또는 처음) 내보내는, 프레임 헤더만 있는 OBU다.',
          refs: [['7.21.1', 'Output process', 25475], ['7.21.4', 'Output implicit output frame process', 25564], ['7.21.6', 'Output frame buffers process', 25629]] },
        { name: '임의 접근 — CLK · OLK · RAS · long-term', ko: 'random access',
          desc: 'CLK에서는 닫힌 임의 접근(새 coded video sequence), OLK에서는 열린 임의 접근(여기서 시작하면 뒤따르는 leading frame은 버림)을 한다. long-term ID(`long_term_id_plus_1`)는 키 프레임에만 붙고, RAS 프레임은 `ref_long_term_id`로 그 long-term 참조만 써서 인터 예측된다.',
          refs: [['7.4', 'Random access decoding', 15821], ['7.4.3', 'Closed Random Access', 15859], ['7.4.4', 'Open Random Access', 15870], ['7.4.5', 'Random Access Switch', 15914]] },
        { name: 'BRU (Backwards reference update)', ko: '참조 부분 갱신',
          desc: '`use_bru` 프레임은 `bru_ref` 참조 프레임을 부분 갱신한다. 슈퍼블록마다 `bru_mode`(BRU_INACTIVE·BRU_SUPPORT·BRU_ACTIVE)를 두고, 프레임 전체가 비활성(`bru_inactive`)이면 그 참조를 그대로 복사한다.',
          refs: [['7.2', 'Decode frame wrapup process', 15383], ['6.19.2.1', 'Decode tile semantics', 14234], ['5.19', 'Tile group OBU syntax', 5548]] },
        { name: 'Bridge frame', ko: '브리지 프레임',
          desc: '잔차 없이 영 MV로 참조 프레임 하나(`bridge_frame_ref_idx`)를 같거나 낮은 해상도로 복사해 참조 버퍼에 넣는 비출력 인터 프레임이다(OBU_BRIDGE_FRAME).',
          refs: [['5.18.4.2', 'Frame size with bridge syntax', 4205], ['6.17.4.2', 'Frame size with bridge semantics', 13669]] },
        { name: 'Film grain synthesis', ko: '필름 그레인 합성',
          desc: '출력 직전에 film grain 파라미터로 잡음을 만들어 출력 배열에만 더한다(참조 슬롯의 샘플에는 들어가지 않음). 모델은 Film grain OBU가 모델 슬롯에 저장하고, 프레임 헤더가 `apply_grain`·`fgm_id`·`grain_seed`로 고른다. 적합성은 정확히 같은 합성을 하거나, 중간 출력을 같게 하고 합성 결과를 지각적으로 같게 하는 두 방식 중 하나로 정한다.',
          refs: [['7.21.7', 'Film grain synthesis process', 25671], ['7.1', 'General decoding process', 15345], ['6.13', 'Film grain OBU semantics', 12539]] }
      ],
      vvc: {
        names: 'POC · RPL(L0·L1) · STRP/LTRP 표시 · DPB 파라미터',
        diff: 'VVC는 슬라이스마다 RPL 항목(POC 차·LSB)으로 두 목록을 구성하고 어느 목록에도 없는 그림을 "unused for reference"로 표시하는 방식이고, AV2는 고정 슬롯 배열에 refresh 비트로 덮어쓰고 프레임마다 참조 최대 7개의 한 목록을 기본은 신호 없이 점수로 고르는 방식이다. AV2 슬롯에는 샘플만이 아니라 CDF·전역 움직임·세그먼트 지도 같은 상태도 저장되어 뒤 프레임이 primary 참조에서 이어받는다. 출력도 VVC는 DPB의 bumping이 POC 순으로 내보내지만, AV2는 프레임마다 immediate·implicit 출력과 SEF로 지시한다. BRU·bridge frame·switch frame은 VVC 본문에 대응 개념이 없고, long-term 키 프레임만 참조하는 인터 임의 접근점 RAS도 없다(VVC에서 IRAP가 아닌 임의 접근점은 점진 갱신하는 GDR이다). 행별 조문 대조는 참조 프레임 카드의 VVC 대응 표에 있다.'
      }
    }
  },

  bitstream: {
    card: { href: 'bitstream.html', label: '비트스트림 카드 보기 →' },
    blocks: [
      { kind: 'para', text: 'AV2 비트스트림은 OBU(Open Bitstream Unit)의 연속이다. OBU 헤더는 1바이트(확장 플래그·`obu_type` 5비트·`obu_tlayer_id` 2비트)에 확장 시 1바이트(`obu_mlayer_id` 3비트·`obu_xlayer_id` 5비트)가 붙는다. OBU 크기는 헤더에 없고 바깥에서 주어진다 — Annex B 형식은 OBU마다 `leb128()` 길이를 앞에 둔다. 규격서에 시작 코드나 emulation prevention 규정은 없다.' },
      { kind: 'link', href: 'bitstream.html', label: '비트스트림 카드 보기 →' },
      { kind: 'tree', title: '계층 그림', nodes: [
        { name: 'Bitstream', desc: 'OBU의 연속. Annex B는 길이 접두 형식을 정하고, 컨테이너는 다른 방식을 써도 된다.', refs: [['B.2', 'Length delimited bitstream syntax', 29013], ['6.2.1', 'General OBU semantics', 11073]], children: [
          { name: 'Coded video sequence', desc: '확장 층마다 닫힌 임의 접근점(CLK)에서 시작해 다음 닫힌 임의 접근점 전까지의 temporal unit 묶음. 확장 층이 둘 이상이면 coded multistream video sequence가 된다.', refs: [['7.3', 'Ordering of OBUs', 15489]], children: [
            { name: 'Temporal unit', desc: '한 시각에 속한 OBU 전부. TD로 시작 → MSDO(선택) → 전역 LCR·OPS·atlas·메타데이터 → 확장 층별 coded extended layer unit(`obu_xlayer_id` 오름차순).', refs: [['7.3.7', 'Temporal unit', 15686]], children: [
              { name: 'Coded extended layer unit', desc: '같은 `obu_xlayer_id`의 OBU. LCR·OPS·atlas·sequence header 다음, embedded 층마다(`obu_mlayer_id` 오름차순) non-output frame unit 0개 이상 + output frame unit 1개 이하. 출력 frame unit들은 같은 OrderHint를 갖는다.', refs: [['7.3.6', 'Coded extended layer unit', 15632]], children: [
                { name: 'Coded frame unit (output / non-output)', desc: '같은 층 id의 OBU. content interpretation → multi frame header → 버퍼 제거 시각·QM·film grain·앞 메타데이터 → 프레임 하나의 OBU들 → 뒤 메타데이터.', refs: [['7.3.3', 'Coded output frame unit', 15533], ['7.3.4', 'Coded non-output frame unit', 15584]], cols: true, children: [
                  { name: '타일 그룹 OBU들 (CLK·OLK·LEADING/REGULAR_TILE_GROUP·SWITCH·RAS)', desc: '첫 OBU(`is_first_tile_group` = 1)가 프레임 헤더를 담고, 뒤 OBU는 `frame_header_present_flag`로 사본을 실을 수 있다. 각 OBU가 타일 스캔 순서로 연속한 타일들을 담는다.', refs: [['5.19', 'Tile group OBU syntax', 5548], ['6.18', 'Tile group OBU semantics', 14192]], children: [
                    { name: 'Frame header', desc: 'frame_header_info — 프레임 유형, 참조·refresh, 양자화, 루프 필터 파라미터 등. 산술 부호화를 쓰지 않는다.', refs: [['5.18.1', 'General frame header syntax', 3214], ['6.17.2', 'Frame header info semantics', 13110]] },
                    { name: 'Tile → superblock → partition tree', desc: '타일마다 심볼 복호기를 새로 열고 슈퍼블록을 차례로 분할·복호한다.', refs: [['5.20.2.1', 'Decode tile syntax', 5653], ['5.20.3.1', 'Decode partition syntax', 5775]] }
                  ] },
                  { name: 'SEF · TIP · bridge OBU', desc: '프레임 헤더만 담는 OBU(`frame_header(1)`). SEF는 기존 프레임 출력, TIP는 TIP 프레임 생성, bridge는 참조 복사.', refs: [['5.2.1', 'General OBU syntax', 1332]] }
                ] }
              ] }
            ] }
          ] }
        ] }
      ] },
      { kind: 'table', title: '층 식별자 3종', columns: ['식별자', '뜻'], monoCols: [0], rows: [
        { cells: ['obu_tlayer_id (2비트)', 'temporal 층. 같은 `obu_xlayer_id`·`obu_tlayer_id`의 OBU가 temporal layer.'], refs: [['6.2.2', 'OBU header semantics', 11091]] },
        { cells: ['obu_mlayer_id (3비트)', 'embedded 층. 같은 `obu_xlayer_id`·`obu_mlayer_id`의 OBU가 embedded layer. 층 사이 의존은 시퀀스 헤더의 dependency map이 정한다.'], refs: [['6.2.2', 'OBU header semantics', 11091], ['5.4.1', 'General sequence header OBU syntax', 1492]] },
        { cells: ['obu_xlayer_id (5비트)', 'extended 층. 같은 값의 OBU 집합이 extended layer이며, 서로 다른 값이 둘 이상이면 multistream. 31(GLOBAL_XLAYER_ID)은 전체에 적용되는 OBU.'], refs: [['6.2.2', 'OBU header semantics', 11091]] }
      ] },
      { kind: 'table', title: 'OBU 종류 전부 (Table 6.1)', columns: ['obu_type', '이름', '층 종속', '한 줄 설명'], monoCols: [1], rows: [
        { cells: ['0, 26–31', 'Reserved', '—', '예약. 복호기는 무시한다.'], refs: [['6.2.2', 'OBU header semantics', 11091]] },
        { cells: ['1', 'OBU_SEQUENCE_HEADER', 'N', '시퀀스 헤더 — 프로파일·레벨, 크기 상한, 층 의존 맵, 툴 활성 플래그. `seq_header_id`로 구분한다.'], refs: [['5.4', 'Sequence header OBU syntax', 1490], ['6.4', 'Sequence header OBU semantics', 11186]] },
        { cells: ['2', 'OBU_TEMPORAL_DELIMITER', 'N', 'temporal unit의 시작. 페이로드가 비어 있다.'], refs: [['5.5', 'Temporal delimiter OBU syntax', 2113]] },
        { cells: ['3', 'OBU_MULTI_FRAME_HEADER', 'Y', '여러 프레임이 `mfh_id`로 참조하는 공통 정보 — 프레임 크기 재정의, 디블로킹 적용 플래그, 세그먼트 정보.'], refs: [['5.7', 'Multi frame header OBU syntax', 2148], ['6.7', 'Multi frame header OBU semantics', 11768]] },
        { cells: ['4', 'OBU_CLOSED_LOOP_KEY', 'Y', 'CLK 키 프레임의 타일 그룹 — 닫힌 임의 접근점.'], refs: [['7.4.3', 'Closed Random Access', 15859]] },
        { cells: ['5', 'OBU_OPEN_LOOP_KEY', 'Y', 'OLK 키 프레임의 타일 그룹 — 열린 임의 접근점.'], refs: [['7.4.4', 'Open Random Access', 15870]] },
        { cells: ['6', 'OBU_LEADING_TILE_GROUP', 'Y', 'leading frame의 타일 그룹. OLK에서 복호를 시작하면 버린다.'], refs: [['7.4.4', 'Open Random Access', 15870]] },
        { cells: ['7', 'OBU_REGULAR_TILE_GROUP', 'Y', '일반 프레임의 타일 그룹.'], refs: [['5.19', 'Tile group OBU syntax', 5548]] },
        { cells: ['8', 'OBU_METADATA_SHORT', '유형별', '메타데이터 단위 하나(HDR·timecode·ITU-T T.35 등).'], refs: [['5.17', 'Metadata OBU syntax', 2925], ['6.16', 'Metadata OBU semantics', 12624]] },
        { cells: ['9', 'OBU_METADATA_GROUP', '유형별', '메타데이터 단위 여러 개의 묶음.'], refs: [['6.16', 'Metadata OBU semantics', 12624]] },
        { cells: ['10', 'OBU_SWITCH', 'Y', 'switch frame — 스트림 전환 지점에 쓰는 인터 프레임의 타일 그룹.'], refs: [['6.2.2', 'OBU header semantics', 11091]] },
        { cells: ['11', 'OBU_LEADING_SEF', 'Y', 'leading show existing frame — 슬롯의 프레임을 다시 출력(프레임 헤더만).'], refs: [['6.17.2', 'Frame header info semantics', 13110]] },
        { cells: ['12', 'OBU_REGULAR_SEF', 'Y', 'regular show existing frame.'], refs: [['6.17.2', 'Frame header info semantics', 13110]] },
        { cells: ['13', 'OBU_LEADING_TIP', 'Y', 'leading TIP 프레임 — 프레임 전체를 TIP로 생성(프레임 헤더만).'], refs: [['7.10', 'Setup TIP motion field process', 17094]] },
        { cells: ['14', 'OBU_REGULAR_TIP', 'Y', 'regular TIP 프레임.'], refs: [['7.10', 'Setup TIP motion field process', 17094]] },
        { cells: ['15', 'OBU_BUFFER_REMOVAL_TIMING', 'Y', '디코더 모델의 버퍼 제거 시각(동작점 집합별일 수 있음).'], refs: [['5.12', 'Buffer removal timing OBU syntax', 2758], ['6.11', 'Buffer removal timing OBU semantics', 12499]] },
        { cells: ['16', 'OBU_LAYER_CONFIGURATION_RECORD', 'N', 'LCR — 층의 역할(텍스처·보조: 알파·깊이 등), 뷰, atlas 연결, 층 의존. 전역(xlayer 31)과 지역이 있다.'], refs: [['5.8', 'Layer config record OBU syntax', 2183], ['6.8', 'Layer config record OBU semantics', 11798]] },
        { cells: ['17', 'OBU_ATLAS_SEGMENT', 'N', 'atlas — 여러 층을 배치할 가상 2D 캔버스와 영역 배치.'], refs: [['5.9', 'Atlas segment info OBU syntax', 2405], ['6.9', 'Atlas segment info OBU semantics', 12093]] },
        { cells: ['18', 'OBU_OPERATING_POINT_SET', 'N', 'OPS — 고를 수 있는 동작점(층 조합)과 각각의 프로파일·레벨·색·디코더 모델 정보.'], refs: [['5.10', 'Operating point set OBU syntax', 2601], ['6.10', 'Operating point set OBU semantics', 12259]] },
        { cells: ['19', 'OBU_BRIDGE_FRAME', 'Y', 'bridge frame — 참조 하나를 복사해 버퍼에 넣는 비출력 프레임(프레임 헤더만).'], refs: [['6.17.4.2', 'Frame size with bridge semantics', 13669]] },
        { cells: ['20', 'OBU_MSDO', 'N', 'Multi Stream Decoder Operation — 독립 스트림 수(2~4)와 스트림별 xlayer id·최대 프로파일·레벨.'], refs: [['5.6', 'Multi Stream Decoder Operation OBU syntax', 2126], ['6.6', 'Multi Stream Decoder Operation OBU semantics', 11724]] },
        { cells: ['21', 'OBU_RAS_FRAME', 'Y', 'random access switch 프레임 — long-term 참조로 인터 예측하는 임의 접근점.'], refs: [['7.4.5', 'Random Access Switch', 15914]] },
        { cells: ['22', 'OBU_QUANTIZATION_MATRIX', 'Y', '사용자 정의 양자화 행렬(레벨별 비트맵 `qm_bit_map`).'], refs: [['5.13', 'Quantizer Matrix OBU syntax', 2778], ['6.12', 'Quantizer Matrix OBU semantics', 12519]] },
        { cells: ['23', 'OBU_FILM_GRAIN', 'Y', 'film grain 모델(슬롯 비트맵 `fgm_update_flags`).'], refs: [['5.14', 'Film grain OBU syntax', 2818], ['6.13', 'Film grain OBU semantics', 12539]] },
        { cells: ['24', 'OBU_CONTENT_INTERPRETATION', 'Y', '내용 해석 정보 — 프로그레시브·인터레이스 해석(`ci_scan_type_idc`) 등.'], refs: [['5.15', 'Content interpretation OBU syntax', 2851], ['6.14', 'Content interpretation OBU semantics', 12559]] },
        { cells: ['25', 'OBU_PADDING', '양쪽', '채움 바이트. 복호에 영향이 없다.'], refs: [['5.16', 'Padding OBU syntax', 2911], ['6.15', 'Padding OBU semantics', 12618]] }
      ] },
      { kind: 'table', title: 'VVC 개념과의 대응', columns: ['AV2', 'VVC', '차이·비고'], rows: [
        { cells: ['OBU', 'NAL unit', 'OBU 헤더 1~2바이트, 크기는 헤더 밖(Annex B는 leb128 길이 접두). VVC NAL은 2바이트 헤더에 시작 코드·emulation prevention을 쓴다.'], refs: [['5.2.2', 'OBU header syntax', 1441]] },
        { cells: ['Temporal unit (+ temporal delimiter)', 'AU (+ AUD)', 'TD는 모든 temporal unit의 첫 OBU로 반드시 온다. 한 TU에 여러 extended layer의 frame unit이 들어간다.'], refs: [['7.3.7', 'Temporal unit', 15686]] },
        { cells: ['Coded video sequence', 'CVS', '확장 층마다 CLK에서 시작한다(VVC는 IRAP·GDR AU에서 시작).'], refs: [['7.3', 'Ordering of OBUs', 15489]] },
        { cells: ['Coded frame unit', 'PU', '한 층의 프레임 하나에 딸린 OBU 묶음.'], refs: [['7.3.3', 'Coded output frame unit', 15533]] },
        { cells: ['Sequence header OBU', 'SPS (+ 층 의존은 VPS)', '프로파일·크기·툴 설정과 함께 embedded 층 의존(`mlayer_dependency_map`)과 embedded 층별 temporal 층 의존(`tlayer_dependency_map`)을 담는다. VVC는 층 의존을 VPS(7.4.3.3 `vps_direct_ref_layer_flag`)에 두고, sublayer 사이에는 맵 없이 TemporalId가 같거나 낮은 그림만 참조하게 한다(8.3.2).'], refs: [['5.4.1', 'General sequence header OBU syntax', 1492], ['6.4.1', 'General sequence header OBU semantics', 11188]] },
        { cells: ['Multi frame header OBU', 'PPS 일부', '`mfh_id`로 식별되고 시퀀스 헤더 id를 가지며, 프레임 크기 덮어쓰기·디블로킹 적용 플래그·세그먼트 정보만 담는다. 프레임 헤더가 `cur_mfh_id`로 고르되 0이면 쓰지 않는다 — VVC PH는 늘 PPS를 가리키고(7.4.3.8), PPS에는 크기·디블로킹 제어 외에 타일·슬라이스 배치도 있다(7.4.3.5).'], refs: [['5.7', 'Multi frame header OBU syntax', 2148], ['6.7', 'Multi frame header OBU semantics', 11768], ['6.17.2', 'Frame header info semantics', 13110]] },
        { cells: ['Frame header (첫 타일 그룹 OBU 안)', 'PH (+ 슬라이스 헤더 일부)', '별도 OBU가 아니라 첫 타일 그룹 OBU 안에 있고, SEF·TIP·bridge OBU는 프레임 헤더만 갖는다.'], refs: [['5.18.1', 'General frame header syntax', 3214]] },
        { cells: ['Tile group OBU', 'Slice (VCL NAL unit)', '타일 스캔 순서로 연속한 타일 단위로만 묶는다. 한 타일 안 CTU 행 단위 묶음은 없다.'], refs: [['6.18', 'Tile group OBU semantics', 14192]] },
        { cells: ['Tile', 'Tile', '타일 구성을 시퀀스 헤더에 둘 수 있다.'], refs: [['6.4.2', 'Sequence tile config semantics', 11399]] },
        { cells: ['(없음)', 'Subpicture', '규격서에 subpicture 구조는 없다. Annex G는 층·LCR·atlas로 subpicture 합성 예를 든다(정보성).'], refs: [['G.3', 'Subpicture composition example', 30545]] },
        { cells: ['Superblock', 'CTU', '최대 256×256(VVC 최대 128×128).'], refs: [['6.4.3', 'Sequence partition config semantics', 11405]] },
        { cells: ['obu_tlayer_id', 'TemporalId', '시간 계층 식별자.'], refs: [['6.2.2', 'OBU header semantics', 11091]] },
        { cells: ['obu_mlayer_id (embedded layer)', 'nuh_layer_id (layer)', '한 extended layer 안에서 embedded layer를 구분한다(VVC nuh_layer_id는 비트스트림 전체 범위, 7.4.2.2). VVC는 층 의존을 VPS에 두고(7.4.3.3) 층 간 참조를 같은 AU의 낮은 층 그림(ILRP, 3절)으로 한정하며, AV2는 참조 프레임의 embedded layer가 시퀀스 헤더의 `MLayerDependencyMap`에서 1이어야 한다.'], refs: [['6.2.2', 'OBU header semantics', 11091], ['6.4.1', 'General sequence header OBU semantics', 11188], ['6.17.2', 'Frame header info semantics', 13110]] },
        { cells: ['obu_xlayer_id (extended layer)', '(없음)', '독립 스트림을 한 비트스트림에 다중화한다(multistream).'], refs: [['6.2.2', 'OBU header semantics', 11091]] },
        { cells: ['OPS OBU', 'VPS의 OLS 목록 (+ OP)', '동작점마다 extended·embedded 층과 embedded 층별 temporal 층을 비트맵으로 고르고 프로파일·레벨·디코더 모델 정보를 붙인다. VVC OP는 OLS 번호와 최고 TemporalId 하나로 정하고 OLS가 출력 층을 지정하지만(3절, 7.4.3.3), OPS에는 출력 층 지정이 없고 동작점 선택은 디코더 몫이다.'], refs: [['5.10', 'Operating point set OBU syntax', 2601], ['6.10.1', 'General', 12261], ['6.10.7', 'Operating point set mlayer info semantics', 12484], ['6.4.1', 'General sequence header OBU semantics', 11188]] },
        { cells: ['LCR OBU', 'VPS 층 의존 일부 (+ H.274 SEI)', '층 의존(`lcr_dependent_layer_map`)·층별 크기·형식에 더해 층 역할(텍스처·알파·깊이 등)·뷰·atlas 배치를 전역·지역 범위로 담는다. VVC는 층 의존을 VPS에 두고(7.4.3.3), 알파·깊이·다시점 정보는 본문에 구문이 없어 부록 D.2.1이 H.274가 정하는 SEI(alpha channel info·depth representation info·multiview 계열)로 넘긴다.'], refs: [['6.8.1', 'General', 11802], ['6.8.9', 'LCR embedded layer info semantics', 12013]] },
        { cells: ['Atlas segment OBU · MSDO OBU', '(없음)', 'VVC 본문에 대응 구조가 없다.'], refs: [['6.9.1', 'General', 12095], ['6.6', 'Multi Stream Decoder Operation OBU semantics', 11724]] },
        { cells: ['Quantizer Matrix OBU', 'scaling list APS', '주파수 가중 행렬을 프레임 밖 단위로 보낸다.'], refs: [['6.12', 'Quantizer Matrix OBU semantics', 12519]] },
        { cells: ['Metadata OBU', 'SEI', '복호에 필수가 아닌 부가 정보.'], refs: [['6.16', 'Metadata OBU semantics', 12624]] },
        { cells: ['Film grain OBU', '(VVC 본문 밖 SEI — H.274의 film grain characteristics SEI)', 'AV2는 film grain 합성 과정을 규격 본문에 둔다. VVC는 부록 D에 그 SEI를 쓸 때의 변수만 둔다(참조 프레임 카드의 VVC 대응 표).'], refs: [['7.21.7', 'Film grain synthesis process', 25671]] },
        { cells: ['Buffer removal timing OBU', 'PT SEI (+ BP SEI)', '프레임 제거 시각을 임의 접근점의 제거 시각부터 DecCT 틱으로 세며, OPS 동작점마다 따로 줄 수 있다. VVC PT SEI는 BP SEI가 있는 앞 AU부터의 CPB 제거 지연을 Htid마다 주고(부록 D.4.2), 두 SEI 모두 VVC 부록 D가 정한다(H.274 아님).'], refs: [['5.12', 'Buffer removal timing OBU syntax', 2758], ['6.11', 'Buffer removal timing OBU semantics', 12499]] },
        { cells: ['Content interpretation OBU', 'VUI (SPS 안, 구문은 H.274)', '주사 방식(프로그레시브·필드)·색 정보·크로마 샘플 위치·화소 종횡비·타이밍을 embedded layer마다 담는다. VVC는 `vui_payload`를 SPS에 두되 `vui_parameters` 구문·의미는 H.274가 정하고(7.3.2.21), 부록 D.11이 VUI가 없을 때의 기본값(주사 방식·종횡비·색·크로마 위치)을 적는다.'], refs: [['5.15', 'Content interpretation OBU syntax', 2851], ['6.14', 'Content interpretation OBU semantics', 12559]] },
        { cells: ['Padding OBU', 'Filler data NAL unit', '채움.'], refs: [['6.15', 'Padding OBU semantics', 12618]] },
        { cells: ['CLK · OLK · leading frame', 'IDR · CRA · RASL', 'OLK에서 시작하면 leading frame을 버린다. VVC RADL처럼 남는 leading 유형은 없다.'], refs: [['7.4.4', 'Open Random Access', 15870]] },
        { cells: ['OrderHint', 'POC', '출력 순서 표현.'], refs: [['6.17.2', 'Frame header info semantics', 13110]] },
        { cells: ['슬롯 + refresh_frame_flags', 'RPL + 참조 표시(DPB)', '참조 관리 방식이 다르다 — 지도의 #refs 참고.'], refs: [['7.23', 'Reference frame update process', 26377]] }
      ] },
      { kind: 'list', title: 'VVC에 대응이 없거나 다른 AV 계열 개념', items: [
        { name: 'Temporal unit과 temporal delimiter', desc: '모든 TU가 TD로 시작하고, 전역 OBU 다음에 확장 층별 단위가 이어진다.', refs: [['7.3.7', 'Temporal unit', 15686]] },
        { name: 'Show existing frame (SEF)', desc: '프레임 헤더만 있는 OBU가 슬롯에 저장된 프레임을 다시 출력한다. order hint를 참조에서 유도하거나 따로 보낸다(`derive_sef_order_hint`).', refs: [['6.17.2', 'Frame header info semantics', 13110], ['7.21.6', 'Output frame buffers process', 25629]] },
        { name: '참조 프레임 슬롯과 refresh', desc: '슬롯 배열에 refresh 비트로 덮어쓰고, 프레임마다 그중 최대 7개를 참조로 고른다.', refs: [['7.23', 'Reference frame update process', 26377], ['7.7', 'Get ref frames process', 16035]] },
        { name: 'implicit · immediate output', desc: '출력 여부·시점을 프레임 플래그로 정한다.', refs: [['7.21.4', 'Output implicit output frame process', 25564]] },
        { name: 'Switch frame · RAS frame', desc: 'switch frame은 비트율 전환 지점의 인터 프레임, RAS는 long-term 참조만으로 인터 예측하는 임의 접근점.', refs: [['7.4.5', 'Random Access Switch', 15914]] },
        { name: 'Bridge frame · BRU', desc: '참조를 복사하는 비출력 프레임, 참조의 일부만 갱신하는 프레임.', refs: [['6.17.4.2', 'Frame size with bridge semantics', 13669], ['7.2', 'Decode frame wrapup process', 15383]] },
        { name: 'TIP 프레임 OBU', desc: '잔차 없이 프레임 전체를 시간 보간으로 만드는 OBU 유형.', refs: [['7.10.6', 'Build TIP process', 17358]] },
        { name: '층 3단 구조와 multistream', desc: 'temporal·embedded·extended 층. extended 층이 둘 이상이면 multistream이며, MSDO 또는 전역 LCR이 있어야 한다. Annex D는 여러 스트림 출력의 합성(정보성), Annex F는 동작점에 따른 부분 비트스트림 추출(정보성)을 다룬다.', refs: [['7.3.1', 'General', 15491], ['D.1', 'General', 29104], ['F.3', 'Sub-bitstream extraction processes', 30067]] },
        { name: 'LCR · OPS · Atlas', desc: '층 구성 기록, 동작점 집합, 가상 캔버스 배치. Annex G에 360° 뷰포트·subpicture·ROI 예가 있다(정보성).', refs: [['6.8.1', 'General', 11802], ['6.10.1', 'General', 12261], ['6.9.1', 'General', 12095], ['G.1', 'General', 30274]] },
        { name: 'Multi frame header', desc: '여러 프레임이 공유하는 헤더 정보를 별도 OBU로 둔다.', refs: [['6.7', 'Multi frame header OBU semantics', 11768]] }
      ] },
      { kind: 'link', href: '../vvc/index.html#bitstream', label: 'VVC 비트스트림 구조 보기 →' }
    ]
  },

  terms: {
    note: 'AV2 규격 2절 용어 가운데 VVC와 이름이나 뜻이 다른 것 위주입니다. VVC 용어를 누르면 VVC 용어표로 갑니다.',
    refAll: ['2', 'Terms and definitions', 39],
    columns: ['AV2 용어', 'VVC 용어', '한글 풀이'],
    linkCol: 1,
    linkHref: '../vvc/index.html#terms',
    rows: [
      { cells: ['OBU', 'NAL unit', '헤더와 페이로드로 된 비트스트림 패킷 단위(Open Bitstream Unit).'] },
      { cells: ['Temporal unit', 'access unit (AU)', '한 시각에 속한 모든 OBU. temporal delimiter부터 다음 temporal delimiter 전까지.'] },
      { cells: ['Temporal delimiter OBU', 'AUD', '다음 OBU들이 직전 프레임과 다른 표시·복호 시각을 가짐을 알리는 OBU.'] },
      { cells: ['Coded video sequence', 'coded video sequence (CVS)', '한 extended layer에서 닫힌 임의 접근점부터 다음 닫힌 임의 접근점 전까지의 temporal unit 열.'] },
      { cells: ['Coded multistream video sequence', '— (대응 없음)', '둘 이상의 extended layer에 걸친 coded video sequence 묶음.'] },
      { cells: ['Frame', 'picture', '휘도 행렬 하나와 색차 행렬 0개 또는 2개로 된 영상 신호. 복호 과정은 frame만 다룬다.'] },
      { cells: ['Picture', 'decoded picture', '복호 과정이 낸 frame(내용 해석 전)이라 VVC decoded picture와 같은 자리다. 다만 VVC는 field도 그림으로 복호하고(`sps_field_seq_flag`, 7.4.3.4), AV2 복호는 frame만 다루며 field 해석은 내용 해석 정보가 정한다.'] },
      { cells: ['Frame header info', 'picture header (PH)', '산술 부호화 없이 보내는 프레임 수준 정보.'] },
      { cells: ['Superblock', 'coding tree unit (CTU)', '타일 안 블록 나무의 최상위 정사각 블록(64·128·256).'] },
      { cells: ['Block', 'block', '정사각 또는 직사각 샘플 영역을 이르는 일반 용어다. VVC block(3절)은 계수 배열도 포함하고, CU에 해당하는 것은 분할 잎마다 불리는 `decode_block`의 블록이다.'] },
      { cells: ['Mode info', 'coding unit (CU)의 예측 구문', '블록을 어떻게 예측할지 나타내는 구문 요소들(`mode_info( )`). VVC는 예측 구문과 변환 트리를 `coding_unit( )` 하나에 두고(7.3.11.5), AV2 `decode_block`도 `mode_info( )` 다음에 `residual( )`을 읽는다.'] },
      { cells: ['Tile Group', 'slice', '타일 스캔 순서로 연속한 타일들을 한 OBU에 담은 묶음.'] },
      { cells: ['Tile', 'tile', '독립적으로 복호할 수 있는 프레임의 직사각 영역(루프 필터는 경계를 넘을 수 있음).'] },
      { cells: ['Key frame', 'IRAP picture', 'obu_type이 OBU_CLOSED_LOOP_KEY 또는 OBU_OPEN_LOOP_KEY인 프레임.'] },
      { cells: ['CLK (Closed Loop Key)', 'IDR picture', '닫힌 임의 접근을 하는 키 프레임 — 새 coded video sequence 시작.'] },
      { cells: ['OLK (Open Loop Key)', 'CRA picture', '열린 임의 접근을 하는 키 프레임. 여기서 시작하면 뒤 leading frame은 버린다.'] },
      { cells: ['Leading frame', 'RASL picture', 'OLK 뒤에 오며 OLK 앞 프레임을 참조할 수 있는 프레임(LEADING_TILE_GROUP·SEF·TIP).'] },
      { cells: ['Regular frame', 'trailing picture (범위 다름)', 'IsRegular = 1인 프레임(OLK·일반 타일 그룹·TIP·SEF·switch·RAS·bridge, CLK는 빠짐). VVC trailing picture(3절)는 TRAIL_NUT 그림뿐이라 CRA 같은 IRAP를 넣지 않는데, regular frame은 OLK를 넣는다.'] },
      { cells: ['Closed random access', '— (IDR에서의 임의 접근)', 'CLK로 시작하는 임의 접근. 새 coded video sequence를 연다.'] },
      { cells: ['Open random access', '— (CRA에서의 임의 접근)', 'OLK로 시작하는 임의 접근. 순차 복호 중에는 새 시퀀스를 열지 않는다.'] },
      { cells: ['RAS (Random Access Switch)', '— (대응 없음)', 'long-term 참조로 인터 예측하는 임의 접근 프레임.'] },
      { cells: ['Switch Frame', '— (대응 없음)', '시퀀스 사이를 바꿔 탈 수 있는 인터 프레임(비트율 전환용).'] },
      { cells: ['SEF (Show Existing Frame)', '— (대응 없음)', '저장된 프레임을 다시 출력하는 프레임 헤더뿐인 OBU.'] },
      { cells: ['Bridge frame', '— (대응 없음)', '참조 프레임 하나를 같거나 낮은 해상도로 복사해 저장하는 비출력 인터 프레임.'] },
      { cells: ['BRU', '— (대응 없음)', '기존 참조 프레임의 일부만 갱신(backwards reference update).'] },
      { cells: ['Reference frame', 'reference picture', '이전에 복호한 프레임과 그 부가 정보를 담는 저장 영역(슬롯).'] },
      { cells: ['Reference', 'reference index', '참조 프레임에 대응되는 태그(0..6). 프레임마다 고른 참조 슬롯 한 목록(기본은 점수 순, 명시할 수도 있음)의 번호라 VVC처럼 두 리스트(L0·L1)로 나뉘지 않고, 복합 예측도 같은 목록에서 둘을 고른다.'] },
      { cells: ['Long-term reference frame', 'long-term reference picture (LTRP)', 'long_term_id_plus_1로 장기 id가 붙은 참조. 키 프레임만 될 수 있다.'] },
      { cells: ['Layer', '— (대응 용어 없음)', 'obu_xlayer_id·obu_mlayer_id·obu_tlayer_id가 모두 같은 OBU 집합. VVC layer(3절)는 nuh_layer_id만 같으면 되어 AV2 embedded layer에 해당하고, TemporalId까지 같은 집합에는 VVC 용어가 없다.'] },
      { cells: ['Extended layer', '— (대응 없음)', 'obu_xlayer_id가 같은 OBU 집합 — 독립 스트림 단위.'] },
      { cells: ['Embedded layer', 'layer', 'obu_xlayer_id·obu_mlayer_id가 같은 OBU 집합(모든 temporal layer 포함). VVC layer(3절)도 nuh_layer_id 하나로 모든 sublayer를 묶지만 비트스트림 전체 범위이고, embedded layer는 extended layer 안에서만 구분된다.'] },
      { cells: ['Temporal layer', 'sublayer', 'obu_xlayer_id·obu_tlayer_id가 같은 OBU 집합.'] },
      { cells: ['Base layer', '— (VVC 3절에 정의 없음)', 'obu_mlayer_id와 obu_tlayer_id가 0인 층. VVC는 base layer를 정의하지 않으며, 각 OLS의 가장 낮은 층이 독립 층이어야 한다고 정한다(7.4.3.3).'] },
      { cells: ['Enhancement layer', '—', 'obu_mlayer_id 또는 obu_tlayer_id가 0보다 큰 층.'] },
      { cells: ['Multistream / Singlestream', '— (대응 없음)', 'extended layer 값이 둘 이상 / 하나인 비트스트림.'] },
      { cells: ['Sub-bitstream extraction process', 'sub-bitstream extraction process', '선택한 층에 속하지 않는 OBU를 지워 부분 비트스트림을 만드는 과정.'] },
      { cells: ['OPS (Operating Point Set)', 'operation point (OP)의 묶음', 'intent가 같은 동작점(최대 7개)을 묶은 OBU. 동작점 하나가 VVC OP에 해당하되 층을 비트맵으로 고르고 출력 층 지정은 없다.'] },
      { cells: ['Global / Local operating point set', '—', '전체 multistream에 / extended layer 하나에 적용되는 OPS.'] },
      { cells: ['LCR (Layer Configuration Record)', '— (VPS 층 의존 + H.274 SEI 일부)', '층의 구조·역할·관계를 기록한 OBU. VVC에서는 층 의존만 VPS가 맡고, 알파·깊이·다시점 정보는 부록 D가 H.274 SEI로 넘긴다.'] },
      { cells: ['Atlas', '— (대응 없음)', '복호된 층들을 배치·해석하는 가상 2D 영상.'] },
      { cells: ['MSDO', '— (대응 없음)', 'Multi Stream Decoder Operation — 독립 스트림 구성 정보.'] },
      { cells: ['CDF', 'context variable', '심볼 값이 어떤 수준 이하일 확률 × 32768을 담은 누적 분포. CABAC 문맥 변수 자리지만 표현이 다르다 — VVC 문맥 변수는 bin 하나의 확률 상태 둘(pStateIdx0·pStateIdx1), AV2 CDF 배열은 최대 8값의 누적 값에 속도 번호와 사용 횟수를 함께 담는다(엔트로피 복호 카드의 VVC 대응 표).'] },
      { cells: ['Frame context', '— (문맥 변수 저장·초기화 상태)', '복호 과정이 쓰는 확률(CDF)들의 집합.'] },
      { cells: ['Segmentation map', '— (대응 없음)', '4×4 블록마다 세그먼트 번호를 적은 지도. 참조 프레임마다 저장된다.'] },
      { cells: ['Quantization parameter', 'quantization parameter (QP)', '양자화 계수를 스케일하는 변수(AV2는 q 인덱스).'] },
      { cells: ['Quantized coefficient', 'transform coefficient level', '역양자화 전 변환 계수.'] },
      { cells: ['Dequantization', 'scaling', '양자화 계수를 스케일해 변환 계수를 얻는 과정.'] },
      { cells: ['EOB', '— (마지막 유효 계수 위치)', '마지막 0 아닌 계수 바로 다음 스캔 위치.'] },
      { cells: ['Parity hiding', '— (sign data hiding과 다름)', 'DC 계수 레벨의 패리티를 계수 레벨 합의 패리티에 숨기는 기법.'] },
      { cells: ['TCQ', '— (VVC 종속 양자화 자리, 상태 8개 ↔ 4개)', '복호된 계수의 패리티로 양자화 레벨 해석을 바꾸는 격자 부호화 양자화.'] },
      { cells: ['IST', '— (LFNST 자리, 인터 블록에도 씀)', '1차 변환 뒤 저주파 계수에 거는 추가 변환(Intra-inter Secondary Transforms).'] },
      { cells: ['CCTX', '— (JCCR 자리, 잔차가 아니라 계수를 회전)', 'Cb·Cr을 함께 처리하는 교차 성분 변환.'] },
      { cells: ['DDT', '— (대응 없음)', '데이터 의존 변환(Data Dependent Transform).'] },
      { cells: ['FSC', '— (transform skip 자리, IDTX + 순방향 계수 부호화)', '정규 계수 부호화를 건너뛰고 순방향 스캔·첫 위치 규칙으로 부호화하는 모드.'] },
      { cells: ['LF', '—', '변환 블록의 저주파 영역.'] },
      { cells: ['WHT', '—', 'Walsh Hadamard 변환(무손실 블록용).'] },
      { cells: ['ADST', '— (VVC trType 1 자리, 정수 커널 값은 다름)', '비대칭 이산 사인 변환.'] },
      { cells: ['SDP', '— (dual tree와 유사)', '크로마가 루마와 다른 분할을 쓸 수 있는 반분리 분할.'] },
      { cells: ['CFL', 'CCLM (모델 꼴은 다름)', '복원 루마로 크로마를 예측하는 인트라 툴. alpha를 보내거나 이웃에서 유도한다.'] },
      { cells: ['MHCCP', '— (대응 없음, ECM CCCM 계열)', '다중 가설 교차 성분 예측.'] },
      { cells: ['IBP', '— (PDPC 자리, 방식은 다름)', '한 블록에 두 인트라 예측을 섞는 인트라 양방향 예측.'] },
      { cells: ['DIP', 'MIP (같은 구조 계열)', '특징값 × 학습 가중치로 8×8 예측을 만든 뒤 재표본화하는 데이터 기반 인트라 예측.'] },
      { cells: ['DPCM', 'BDPCM (누적 자리 다름)', '무손실 블록의 잔차를 방향대로 누적하는 차분 부호화.'] },
      { cells: ['Compound prediction', 'bi-prediction', '두 참조(같을 수도 있음)의 예측을 섞는 인터 예측.'] },
      { cells: ['BAWP', '— (대응 없음)', '주변 샘플 관찰로 정한 스케일·오프셋으로 인터 예측을 고치는 블록 적응 가중 예측.'] },
      { cells: ['TIP', '— (대응 없음)', '시간 보간 예측(Temporally interpolated prediction).'] },
      { cells: ['CDEF', '— (대응 없음)', '방향을 찾아 거는 제약 방향성 강화 필터.'] },
      { cells: ['CCSO', '— (대응 없음)', '루마 밝기·기울기로 루마·크로마를 고치는 교차 성분 샘플 오프셋 필터.'] },
      { cells: ['GDF', '— (대응 없음)', '디테일을 선택적으로 살리는 가이드 디테일 필터.'] },
      { cells: ['Inter frame / Intra frame', 'P·B slice / I slice', '참조를 쓸 수 있는 프레임 / 인트라 예측만 쓰는 독립 복호 프레임. AV2는 프레임 헤더의 FrameType으로 프레임 전체를 정하고 단방향·양방향을 가르지 않으며, VVC는 슬라이스마다 `sh_slice_type`을 두어(7.4.8) 한 그림에 I 슬라이스와 P·B 슬라이스가 섞일 수 있다(7.4.3.8).'] },
      { cells: ['Profile · Level · Tier', 'profile · level · tier', '구문·툴 부분집합 / 값 제약 / 레벨 제약의 등급.'] }
    ]
  }
};
