/* AV2 역변환 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름을 넣는다.
   문서 키 'vvc'는 VVC 규격서(VVC 대응 표의 대조 근거)다. 문서 키 'av2tables'는 규격 9절이 header 파일로 가리키는 첨부 표 묶음이며,
   그 refs는 [가리키는 절, header 이름, all_tables.h 행, 그 행의 표 이름, 'av2tables']다.
   툴 앵커(t-…)와 묶음 앵커(g-…), 그림 앵커(fig-…), 표 앵커(at-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다. */
(function () {
  'use strict';
  var DEF = 'Terms and definitions', SYM = 'Symbols', SQ = 'Sequence transform quant entropy config syntax', SQS = 'Sequence transform quant entropy config semantics';
  var FH = 'Frame header info syntax', FHS = 'Frame header info semantics', TM = 'TX mode syntax', TMS = 'TX mode semantics';
  var TS = 'TX size syntax', TSS = 'TX size semantics', BT = 'Block TX size syntax', BTS = 'Block TX size semantics', TP = 'Read TX partition syntax', TPS = 'Read TX partition semantics';
  var RS = 'Residual syntax', RSS = 'Residual semantics', TB = 'Transform block syntax', GT = 'Get TX size function', CO = 'Coefficients syntax', COS = 'Coefficients semantics';
  var CT = 'Compute transform type function', GS = 'Get scan function', TT = 'Transform type syntax', TTS = 'Transform type semantics', GTS = 'Get transform set function';
  var YM = 'Read intra Y mode syntax', YMS = 'Read intra Y mode semantics', ISS = 'Intra segment ID semantics';
  var RC = 'Reconstruct process', DQ = 'Dequantization process', GD = 'Get dequant process', D1 = '1d inverse transform process', WH = 'Inverse Walsh-Hadamard transform process';
  var ID = 'Inverse identity transform process', ST = 'Secondary transform process', D2 = '2D inverse transform process', M2 = '2D matrix transform process';
  var SD = 'Symbol decoding process', CS = 'Cdf selection process';
  var V_CU = 'Coding unit syntax', V_CUS = 'Coding unit semantics', V_TT = 'Transform tree syntax', V_TU = 'Transform unit syntax', V_TUS = 'Transform unit semantics';
  var V_TG = 'General', V_ST = 'Scaling and transformation process', V_SC = 'Scaling process for transform coefficients', V_TM = 'Transformation matrix derivation process';
  var V_LFM = 'Low frequency non-separable transformation matrix derivation process', V_ACT = 'Residual modification process for blocks using colour space conversion', V_RC = 'Residual coding syntax';

  window.CARD = {
    stage: 'transform',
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
      lead: '변환 단계는 역양자화가 낸 계수 배열 Dequant를 Residual로 되돌립니다(7.14.3 reconstruct). 역양자화와 계수 파싱은 이 카드 밖이고, 여기서는 변환 블록 크기·분할, 변환 종류를 정하는 구문, 2차 변환(IST)·성분 간 변환(CCTX)·무손실 경로와 역변환 연산을 다룹니다. 묶음은 VVC 역변환 카드의 여섯 묶음 자리에 맞췄고 툴 칸마다 앵커(`#t-txpart`처럼)가 있습니다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — read_block_tx_size( ), transform_block( ), coeffs( )',
        lead: '규격 구문에서 읽히는 순서 그대로입니다. 변환 종류(`transform_type( )`)는 루마 계수의 eob를 읽은 바로 뒤, 계수 값보다 먼저 읽힙니다. 크로마 변환 종류는 읽지 않고 유도합니다.',
        nodes: [
          { cond: '`tx_mode_select`(프레임)', what: 'TxMode — ONLY_4X4(CodedLossless) · TX_MODE_LARGEST · TX_MODE_SELECT', to: 't-txsize', toLabel: 'TX 크기 보기' },
          { cond: 'TX_MODE_SELECT · 인터 · skip 아님 · Lossless 아님', what: 'Max_Tx_Size_Rect 단위마다 `read_tx_partition( )`', to: 't-txpart', toLabel: 'TX partition 보기' },
          { cond: '그 밖 (인트라 등)', what: '`read_tx_size( )` — Lossless면 `lossless_tx_size`, 64보다 큰 인트라 블록은 64×64 청크, 아니면 `read_tx_partition( )`', to: 't-chunk', toLabel: '청크 보기', kids: [
            { cond: '`read_tx_partition( )` (블록 ≤ 64×64)', what: '`tx_do_partition` → `tx_partition_type` 또는 `tx_2or3_partition_type`', to: 't-txpart', toLabel: '분할 보기' }
          ] },
          { cond: '`residual( )` → 변환 블록마다 `transform_block( )`', what: '인트라면 그 변환 블록을 먼저 예측한 뒤 `coeffs( )`', kids: [
            { cond: '`all_zero` = 0', what: 'eob 읽기(`eob_pt_*` …)', kids: [
              { cond: '루마', what: '`transform_type( )` — `is_long_side_dct` · `intra_tx_type` · `inter_tx_type`(+`inter_tx_type_offset`) · `lossless_inter_tx_type`, 그 뒤 `sec_tx_type` · `most_probable_stx_set`', to: 't-signal', toLabel: '신호 보기' },
              { cond: '크로마 U', what: '`cctx_type` (is_cctx_allowed( )이고 인터이거나 eob ≠ 1)', to: 't-cctx', toLabel: 'CCTX 보기' }
            ] },
            { cond: 'compute_tx_type( ) (구문 없음)', what: 'PlaneTxType — 크로마는 루마·모드에서 유도', to: 't-chromatype', toLabel: '크로마 유도 보기' }
          ] },
          { cond: '인트라 Y 모드 (앞부분)', what: '`fsc_mode`(→ IDTX) · Lossless면 `use_dpcm_y`', to: 't-fsc', toLabel: 'FSC 보기' },
          { cond: 'reconstruct (구문 없음)', what: '7.14.3 — 루마 IST → 2D 역변환(행 → 열) → Residual 더하기', to: 't-order', toLabel: '처리 순서 보기' }
        ],
        refs: [['5.18.8.1', TM, 5150, 'tx_mode_select'], ['5.20.6.2', BT, 7546, 'read_tx_partition'], ['5.20.6.1', TS, 7498, 'lossless_tx_size'],
          ['5.20.6.3', TP, 7576, 'tx_do_partition'], ['5.20.7.24', TB, 9305, 'make_intra_prediction'], ['5.20.7.27', CO, 9618, 'transform_type'],
          ['5.20.7.27', CO, 9621, 'cctx_type'], ['5.20.5.5', YM, 7076, 'fsc_mode']]
      },
      groups: [
        { id: 'g-tree', name: '변환 블록 구성', ko: 'TX 크기 · TX partition', tools: [
          { id: 't-txsize', name: 'TX 크기 25종과 최대 크기', ko: 'TxSize · Max_Tx_Size_Rect',
            text: 'TxSize는 TX_4X4..TX_64X64의 정사각 5종과 직사각 20종(1:2, 1:4, 1:8, 1:16)이다. 블록마다 가장 큰 변환은 Max_Tx_Size_Rect[ MiSize ](64를 넘는 블록은 TX_64X64)이고, TX_MODE_LARGEST면 그것을 쓰며 CodedLossless면 TxMode = ONLY_4X4다.',
            links: [{ href: '#at-size', label: '표 →' }],
            refs: [['6.19.6.1', TSS, 14622, 'TX_64X4'], ['5.20.6.1', TS, 7508, 'Max_Tx_Size_Rect'], ['9.2', 'max_tx_size_rect.h', 25679, 'Max_Tx_Size_Rect', 'av2tables'], ['5.18.8.1', TM, 5148, 'ONLY_4X4']] },
          { id: 't-txpart', name: 'TX partition', ko: '`read_tx_partition`',
            text: 'Max_Tx_Size_Rect 단위 하나를 한 번(되풀이 없음) 나눈다. 유형은 NONE·SPLIT(넷)·HORZ·VERT(둘)·HORZ4·VERT4(넷)·HORZ5·VERT5(다섯)이다. HORZ5는 위 두 조각(폭 1/2, 높이 1/4)·가운데 한 조각(폭 전체, 높이 1/2)·아래 두 조각, VERT5는 그 전치 꼴이다. 가로·세로 반 분할이 다 되면 `tx_partition_type`(7값)을 읽고, 한쪽만 되는 4×16·16×4·4×32·32×4는 `tx_2or3_partition_type`(둘 또는 넷), 4×8·8×4는 방향이 정해진다. 조각 크기가 TX_INVALID가 되는 유형은 적합성 요건으로 못 쓴다.',
            links: [{ href: '#fig-part', label: '탐색기 →' }, { href: '#at-part', label: '표 →' }],
            refs: [['5.20.6.3', TP, 7579, 'tx_partition_type'], ['5.20.6.3', TP, 7585, 'tx_2or3_partition_type'], ['5.20.6.3', TP, 7631, 'TX_PARTITION_HORZ5'], ['5.20.6.3', TP, 7648, 'TX_PARTITION_VERT5'],
              ['6.19.6.3', TPS, 14652, 'TX_PARTITION_VERT5'], ['6.19.6.3', TPS, 14654, 'set_tx_size'], ['9.2', 'size_to_tx_type_group_vert_or_horz.h', 35052, 'Size_To_Tx_Type_Group_Vert_Or_Horz', 'av2tables']] },
          { id: 't-chunk', name: '64보다 큰 블록', ko: '64×64 청크',
            text: '인트라 블록이 폭이나 높이 64를 넘으면 64×64 청크마다 TX_64X64로 두고 분할을 읽지 않는다. 인터 블록은 Max_Tx_Size_Rect(TX_64X64) 단위마다 `read_tx_partition`을 부르지만 블록이 64를 넘으면 `tx_do_partition`을 읽지 않아 NONE이다. `residual( )`도 64×64 청크 단위로 돈다.',
            refs: [['5.20.6.1', TS, 7511, 'widthChunks'], ['5.20.6.3', TP, 7575, 'Block_Width'], ['6.19.7.21', RSS, 15092, 'chunks']] },
          { id: 't-order', name: '변환 블록 순서와 예측', ko: 'LumaTxScanOrder · LumaTxMiddle',
            text: '`residual( )`은 청크 안에서 변환 블록을 행 먼저 돌고, VERT5 조각(LumaTxScanOrder = 1)이면 열 먼저 돈다. 인트라 블록은 `transform_block( )`마다 그 변환 블록 크기로 예측한 뒤 잔차를 더하며, 분할 가운데 블록(LumaTxMiddle = 1)은 오른쪽 위·왼쪽 아래 샘플을 쓸 수 없다. 변환 블록마다 `all_zero`로 잔차를 끌 수 있다.',
            refs: [['5.20.7.23', RS, 9210, 'LumaTxScanOrder'], ['6.19.6.2', BTS, 14631, 'LumaTxMiddle'], ['5.20.7.24', TB, 9305, 'make_intra_prediction'], ['5.20.7.27', CO, 9549, 'all_zero'], ['7.14.3', RC, 23000, 'Residual']] },
          { id: 't-chroma', name: '크로마 변환 크기', ko: 'get_tx_size',
            text: '크로마는 분할 구문이 없다. get_tx_size( plane, · )가 그 평면 잔차 크기(get_plane_residual_size)의 Max_Tx_Size_Rect를 돌려준다.',
            refs: [['5.20.7.25', GT, 9472, 'Max_Tx_Size_Rect']] }
        ] },
        { id: 'g-primary', name: '1차 변환 종류 결정', ko: 'TxType · 변환 집합', tools: [
          { id: 't-txtypes', name: 'TxType 16종과 1D 종류', ko: 'TX_TYPES · Transform_1d_Type',
            text: 'TxType은 DCT·ADST·FLIPADST·identity를 행과 열에 짝지은 16종(DCT_DCT, ADST_DCT, …, IDTX, V_DCT, H_DCT, V_ADST, H_ADST, V_FLIPADST, H_FLIPADST)이다. 역변환은 Transform_1d_Type로 행·열의 1D 종류(DCT·IDT·ADST·FDST)를 얻는데, FLIPADST가 든 TxType은 1D 커널 FDST(Fdst_Kernel)를 쓴다. 이름 풀이: ADST는 Asymmetric Discrete Sine Transform, DCT는 Discrete Cosine Transform(규격 2절). FDST의 풀이는 규격에 없다.',
            links: [{ href: '#fig-type', label: '판정기 →' }, { href: '#fig-basis', label: '커널 보기 →' }],
            refs: [['3', SYM, 843, 'TX_TYPES'], ['3', SYM, 547, 'ADST_FLIPADST'], ['7.15.4.1', M2, 23588, 'Transform_1d_Type'], ['7.15.4.1', M2, 23581, 'FDST'], ['2', DEF, 49, 'Asymmetric']] },
          { id: 't-txset', name: '변환 집합', ko: 'get_tx_set',
            text: '크기·인트라/인터·`reduced_tx_set`(프레임, 0..3)으로 11가지 집합 중 하나를 고른다. 긴 변이 64인 직사각은 WIDE_64·HIGH_64, 긴 변이 32인 직사각은 WIDE_32·HIGH_32, 32×32 인트라와 짧은 변도 32 이상인 64 크기는 DCTONLY, 32×32 인터는 DCT_IDTX다. 그 밖 인트라는 INTRA_1(줄이면 INTRA_2), 인터는 16×16이면 INTER_2, 아니면 INTER_1(줄이면 DCT_IDTX·DCT_IDTX_IDDCT)이다.',
            links: [{ href: '#at-set', label: '표 →' }],
            refs: [['5.20.8.3', GTS, 10344, 'get_tx_set'], ['6.19.8.2', TTS, 15259, 'TX_SET_DCT_IDTX_IDDCT'], ['6.17.2', FHS, 13387, 'reduced_tx_set']] },
          { id: 't-signal', name: '루마 TxType 신호', ko: '`intra_tx_type` · `inter_tx_type`',
            text: '루마 변환 블록마다 eob 뒤에 읽는다. 인트라는 `intra_tx_type`(INTRA_1 7값, INTRA_2 2값)을 Md_Idx_To_Type[ 크기 분류 ][ 인트라 방향 ][ · ]로 옮겨 모드마다 다른 7(또는 2)가지 TxType이 나온다. 인터는 `inter_tx_type`(+`inter_tx_type_offset`)을 집합별 역표로 옮긴다(INTER_1 16가지, INTER_2 12가지, DCT_IDTX 2가지, DCT_IDTX_IDDCT 4가지). WIDE·HIGH 집합은 `is_long_side_dct`(32 직사각만 읽음)와 4값 신호로 긴 변을 DCT 또는 identity로 둔다. 인트라 eob = 1이면 DCT_DCT, `fsc_mode`면 IDTX로 읽지 않는다.',
            links: [{ href: '#fig-type', label: '판정기 →' }],
            refs: [['5.20.8.2', TT, 10255, 'intra_tx_type'], ['5.20.8.2', TT, 10273, 'Md_Idx_To_Type'], ['5.20.8.2', TT, 10234, 'inter_tx_type'], ['5.20.8.2', TT, 10229, 'is_long_side_dct'],
              ['5.20.8.2', TT, 10215, 'eob'], ['9.3', 'default_intra_tx_type_set2_cdf.h', 7377, 'Default_Intra_Tx_Type_Set2_Cdf', 'av2tables'], ['8.2.6', SD, 26804, 'cdf']] },
          { id: 't-chromatype', name: '크로마 TxType 유도', ko: 'compute_tx_type',
            text: '크로마는 TxType을 읽지 않는다. `enable_chroma_dctonly`면 DCT_DCT, 인터는 대응 루마 TxType, 인트라는 Mode_To_Txfm[ UVMode(광각 사상 뒤) ]를 쓰되, 크로마 집합(Tx_Type_In_Set_*)에 없으면 DCT_DCT다.',
            refs: [['5.20.7.29', CT, 9916, 'enable_chroma_dctonly'], ['5.20.7.29', CT, 9932, 'Mode_To_Txfm'], ['6.19.7.23', COS, 15110, 'chroma']] },
          { id: 't-ddt', name: 'DDT', ko: 'Data Dependent Transform',
            text: '`enable_inter_ddt`이고 IntraBC가 아닌 인터 블록에서, 1D 종류가 ADST·FDST이고 길이가 4가 아니면(8·16) DDTX·FDDT로 바꾼다. FDDT는 Ddtx_Kernel을 위치만 거꾸로(7 − i, 15 − i) 쓴다. DDT의 풀이는 규격 2절의 "Data Dependent Transform"이다.',
            links: [{ href: '#fig-basis', label: '커널 보기 →' }],
            refs: [['2', DEF, 161, 'Data Dependent'], ['7.15.4.1', M2, 23563, 'useDdt'], ['7.15.2.1', D1, 23199, 'Ddtx_Kernel8']] }
        ] },
        { id: 'g-ist', name: '2차 변환', ko: 'IST', tools: [
          { id: 't-ist', name: 'IST 적용 조건', ko: '`sec_tx_type`',
            text: 'IST(규격 정의: Intra-inter Secondary Transforms — 1차 변환 뒤 저주파 계수에 거는 추가 변환)는 루마만이다. 인트라는 `enable_intra_ist`이고 eob ≠ 1, 인터는 `enable_inter_ist`이고 eob > 3·TxType DCT_DCT·폭·높이 ≥ 16일 때, 공통으로 Lossless가 아니고 TxType이 DCT_DCT·ADST_ADST이며 YMode ≠ PAETH_PRED이고 eob ≤ eobLim(4×4 커널 8, 8×8 커널 20 또는 32)이면 `sec_tx_type`(0..3)을 읽는다. 복호에서는 1차 역변환보다 먼저 건다.',
            links: [{ href: '#fig-ist', label: '영역 보기 →' }],
            refs: [['2', DEF, 261, 'Intra-inter'], ['5.20.8.2', TT, 10288, 'enable_inter_ist'], ['5.20.8.2', TT, 10283, 'eobLim'], ['5.20.8.2', TT, 10295, 'sec_tx_type'], ['7.14.3', RC, 22998, 'sec_tx_type']] },
          { id: 't-istset', name: '세트(커널) 선택과 전치', ko: 'kernel · transpose',
            text: '인터는 kernel 0. 인트라는 `sec_tx_type` ≠ 0일 때 `most_probable_stx_set`을 더 읽고, 모드(광각 사상 뒤)와 그 값으로 Inv_Most_Probable_Stx_Mapping(7값) 또는 8×8 이상 ADST_ADST면 Inv_Most_Probable_Stx_Mapping_Adst(4값)에서 kernel을 얻는다. ADST_ADST면 kernel에 7을 더한다 — 4×4 커널 세트 14개, 8×8 커널 세트 11개. H_PRED·D157_PRED·D67_PRED·SMOOTH_H_PRED는 출력을 전치해 놓는다.',
            refs: [['5.20.8.2', TT, 10297, 'most_probable_stx_set'], ['7.15.3', ST, 23315, 'kernel'], ['7.15.3', ST, 23320, 'kernel'], ['7.15.3', ST, 23322, 'transpose'], ['3', SYM, 682, 'IST_SET_SIZE_4X4']] },
          { id: 't-istk', name: '커널 크기와 적용 영역', ko: '8 → 16 · 32(20) → 48',
            text: '폭·높이 중 하나라도 8 미만이면 4×4 커널: 2D 스캔 앞 8개 → 16개(4×4). 둘 다 8 이상이면 8×8 커널: 앞 32개(TX_8X8이거나 ADST_ADST면 20개) → 48개를 8×8 안 자리(Stx_Scan_Order_8x8[ Stx_Scan_Map[ kernel ][ sec_tx_type − 1 ][ · ] ])에 놓는다. 48개의 자리는 kernel·`sec_tx_type`에 따라 대각 앞 48칸, 위 6행, 왼쪽 6열 세 꼴이 나온다(첨부 표에서 계산). 곱한 합은 Round2Signed( ·, 7 ) 뒤 ±2^( BitDepth + 7 )로 자른다.',
            links: [{ href: '#fig-ist', label: '영역 보기 →' }],
            refs: [['3', SYM, 679, 'IST_8X8_WIDTH'], ['7.15.3', ST, 23295, 'IST_8X8_HEIGHT_RED'], ['7.15.3', ST, 23364, 'scanIn'], ['7.15.3', ST, 23381, 'Stx_Scan_Map'], ['7.15.3', ST, 23391, 'Round2Signed'], ['9.7', 'ist_8x8_kernel.h', 21338, 'Ist_8x8_Kernel', 'av2tables']] }
        ] },
        { id: 'g-cc', name: '성분 간 변환', ko: 'CCTX', tools: [
          { id: 't-cctx', name: 'CCTX', ko: '`cctx_type`',
            text: '규격 정의: Cb·Cr을 함께 처리해 둘의 상관을 쓰는 변환. Cb·Cr 계수를 다 읽고(save_dequant) 같은 자리의 두 역양자화 계수를 `cctx_type`의 각(±30°·±45°·±60°)으로 회전한 뒤(Cctx_Mtx는 코사인·사인 × 256) 각 평면을 따로 역변환한다 — 계수 영역의 변환이다. `enable_cctx`이고 Lossless가 아니며 4:2:0이거나 크로마 블록 한 변이 32 미만일 때 쓸 수 있고, U 계수가 있고 인터이거나 eob ≠ 1일 때 읽는다.',
            links: [{ href: '#fig-cctx', label: '계산기 →' }],
            refs: [['2', DEF, 101, 'Cross Component Transform'], ['5.20.7.27', CO, 9817, 'is_cctx_allowed'], ['5.20.7.24', TB, 9343, 'cctx_type'], ['7.14.6', GD, 23135, 'Round2Signed'], ['6.19.7.23', COS, 15134, 'CCTX_MINUS60']] }
        ] },
        { id: 'g-skip', name: '변환 생략 · 무손실', ko: 'IDTX · FSC · WHT · DPCM', tools: [
          { id: 't-idtx', name: 'identity 변환', ko: 'IDTX · V_* · H_*',
            text: 'IDT 1D는 곱셈 하나로 크기만 맞춘다: Round2( src × scale, shift ), scale은 길이 4·8·16·그 밖에 128·181·256·362. IDTX는 두 방향 모두, V_*는 행이 identity(열만 변환), H_*는 열이 identity(행만 변환)다. 스캔은 V_* 행 단위, H_* 열 단위, 그 밖(IDTX 포함) 대각이다.',
            refs: [['7.15.2.3', ID, 23272, 'scale'], ['7.15.4.1', M2, 23647, 'get_identity_scale'], ['5.20.7.30', GS, 10032, 'TX_CLASS_VERT']] },
          { id: 't-fsc', name: 'FSC', ko: '`fsc_mode`',
            text: '규격 정의: 정규 계수 부호화를 건너뛰고 순방향 스캔과 첫 위치로 계수를 부호화하는 모드. 인트라 블록은 `enable_idtx_intra`이고 폭·높이 ≤ FSC_MAX(32)일 때 `fsc_mode`를 읽고, 1이면 TxType = IDTX다. `enable_fsc`면 IDTX인 인터 루마 블록도 같은 계수 부호화를 쓴다.',
            refs: [['2', DEF, 217, 'Forward Skip'], ['5.20.5.5', YM, 7212, 'FSC_MAX'], ['5.20.8.2', TT, 10213, 'fsc_mode'], ['5.20.7.27', CO, 9629, 'useFsc']] },
          { id: 't-lossless', name: '무손실과 WHT', ko: 'Lossless',
            text: 'qindex 0이고 델타가 없는 세그먼트는 Lossless다. 무손실 블록은 TxType이 IDTX면 Residual = Dequant >> ( 3 − shift ), 아니면 행(shift 3)·열(shift 0) 모두 4점 역 WHT를 쓴다. 인트라는 FSC가 아니면 TX_4X4·DCT_DCT, 인터는 4×4면 `lossless_inter_tx_type`(IDTX·DCT_DCT), 그보다 크면(`lossless_tx_size`) IDTX다.',
            links: [{ href: '#fig-inv', label: '계산기 →' }],
            refs: [['5.18.2', FH, 3843, 'LosslessArray'], ['7.15.4', D2, 23451, 'Lossless'], ['7.15.4.1', M2, 23627, 'WHT'], ['7.15.2.2', WH, 23244, 'e'], ['5.20.7.29', CT, 9896, 'txSz'], ['2', DEF, 533, 'Walsh']] },
          { id: 't-dpcm', name: 'DPCM', ko: '`use_dpcm_y` · `use_dpcm_uv`',
            text: 'Lossless 블록에서만 읽는다. 1이면 `dpcm_mode_*`로 V_PRED·H_PRED 중 하나를 고르고, 2D 역변환 뒤 Residual을 그 방향으로 누적해 더한다(V_PRED는 위에서, 그 밖은 왼쪽에서).',
            refs: [['5.20.5.5', YM, 7060, 'use_dpcm_y'], ['6.19.5.5', YMS, 14489, 'use_dpcm_y'], ['7.15.4', D2, 23455, 'useDpcm'], ['7.15.4', D2, 23465, 'Residual']] }
        ] },
        { id: 'g-ops', name: '역변환 연산', ko: '행렬 곱 · 시프트 · 클리핑', tools: [
          { id: 't-matmul', name: '1D 변환 = 행렬 곱', ko: '7.15.2.1',
            text: '1D 역변환은 s = Σ Kernel[ j ][ i ] × src[ j ]의 행렬 곱이다. 커널은 첨부 표의 Dct_Kernel 4·8·16·32, Adst_Kernel·Fdst_Kernel 4·8·16, Ddtx_Kernel 8·16이며, 길이 32는 1D 종류와 상관없이 Dct_Kernel32를 쓴다. 빠른 알고리즘(butterfly)은 규격에 없다.',
            links: [{ href: '#fig-basis', label: '커널 보기 →' }],
            refs: [['7.15.2.1', D1, 23174, 'matrix multiplication'], ['7.15.2.1', D1, 23218, 'Dct_Kernel32'], ['9.6', 'dct_kernel32.h', 127, 'Dct_Kernel32', 'av2tables']] },
          { id: 't-shift', name: '시프트·클리핑·직사각 보정', ko: 'Transform_Shift',
            text: '행 변환 먼저, 열 변환 나중이다. 각 1D 결과는 Round2( s, shift )(rowShift·colShift = Transform_Shift[ txSz ])를 거쳐 행은 ±2^( BitDepth + 7 ), 열은 ±2^BitDepth로 자른다. 가로·세로 log2 차가 홀수(2:1, 8:1)면 행 입력을 Round2( Dequant × 2896, 12 )로 줄인다. 입력 Dequant는 역양자화가 ±2^( 7 + BitDepth )로 자른 값이다.',
            links: [{ href: '#fig-inv', label: '계산기 →' }, { href: '#at-ops', label: '표 →' }],
            refs: [['7.15.4.1', M2, 23526, 'Transform_Shift'], ['7.15.4.1', M2, 23622, '2896'], ['7.15.2.1', D1, 23221, 'Clip3'], ['7.14.4', DQ, 23082, 'Dequant']] },
          { id: 't-adjust', name: '64 크기는 32로 계산 후 복제', ko: 'Adjusted_Tx_Size',
            text: '계수는 32×32까지만 읽는다(segEob). 64 변이 있는 TxSize는 Adjusted_Tx_Size로 32로 줄여 역변환한 뒤, Residual을 표본 복제(한 값을 두 칸에)로 64까지 늘린다. 64점 1D 커널은 없다.',
            links: [{ href: '#fig-inv', label: '계산기 →' }],
            refs: [['7.15.4', D2, 23433, 'Adjusted_Tx_Size'], ['7.15.4', D2, 23477, 'duplication'], ['5.20.7.27', CO, 9535, 'segEob'], ['9.2', 'adjusted_tx_size.h', 13, 'Adjusted_Tx_Size', 'av2tables']] },
          { id: 't-scan', name: '스캔 선택', ko: 'get_scan',
            text: 'get_scan( txSz, txClass )는 32×32까지의 영역에서 TX_CLASS_2D면 대각(왼쪽 아래 → 오른쪽 위), TX_CLASS_VERT(V_*)면 행 단위, TX_CLASS_HORIZ(H_*)면 열 단위 순서를 낸다. IST 입력도 2D 스캔 앞 n개다.',
            refs: [['5.20.7.30', GS, 10029, 'get_scan'], ['8.3.2', CS, 27805, 'get_tx_class'], ['5.20.7.27', CO, 9628, 'get_scan']] }
        ] }
      ],
      after: 'AV2 규격에는 복호 과정에서 잔차의 색공간을 바꾸는 변환(VVC ACT 자리)이 없습니다 — 색 관련 값은 해석용 정보뿐입니다.'
    },

    figure: {
      lead: '계산을 규격과 대조할 수 있는 것만 값을 바꿔 보는 그림으로 만들었습니다. 커널·표 값은 첨부 표(all_tables.h)와 규격 본문 표를 그대로 옮겼고, 판정은 근거 칩의 구문·과정을 그대로 따릅니다. Dequant[ i ][ j ]·Residual[ i ][ j ]의 i는 행, j는 열입니다.',
      notes: [
        { text: 'TX partition 탐색기의 "고를 수 있나"는 규격의 적합성 요건(set_tx_size의 반환이 TX_INVALID가 아닐 것)으로 가렸습니다. CDF 값(확률)은 따지지 않습니다.', refs: [['6.19.6.3', TPS, 14654, 'set_tx_size']] },
        { text: '신호 값의 개수(예: INTRA_2의 `intra_tx_type` 2값)는 해당 CDF 배열 길이 N + 1에서 N입니다(8.2.6).', refs: [['8.2.6', SD, 26804, 'cdf'], ['9.3', 'default_intra_tx_type_set1_cdf.h', 7365, 'Default_Intra_Tx_Type_Set1_Cdf', 'av2tables']] }
      ],
      tables: [
        { id: 'at-size', title: 'TX 크기 — Max_Tx_Size_Rect와 Adjusted_Tx_Size',
          columns: ['블록 (MiSize)', 'Max_Tx_Size_Rect', '역변환 크기 (Adjusted)'],
          rows: [
            { cells: ['4×4 … 32×32와 1:2·1:4·1:8 직사각(64 미만 변)', '블록과 같은 크기', '같음'], refs: [['9.2', 'max_tx_size_rect.h', 25679, 'Max_Tx_Size_Rect', 'av2tables']] },
            { cells: ['32×64 · 64×32 · 16×64 · 64×16 · 8×64 · 64×8', '블록과 같은 크기', '64 변을 32로 (예: TX_16X64 → TX_16X32)'], refs: [['9.2', 'adjusted_tx_size.h', 13, 'Adjusted_Tx_Size', 'av2tables']] },
            { cells: ['64×64 이상 (64×128 … 256×256)', 'TX_64X64', 'TX_32X32'] },
            { cells: ['TX_4X64 · TX_64X4', '블록 크기로는 나오지 않음(분할 조각으로만)', 'TX_4X32 · TX_32X4'] }
          ] },
        { id: 'at-part', title: 'TX partition — 유형과 조각',
          lead: 'W×H는 나누는 단위(Max_Tx_Size_Rect)의 크기입니다. 순서는 복호(잔차) 순서입니다.',
          columns: ['txPartition', '조각', '순서·LumaTxMiddle'],
          rows: [
            { cells: ['0 TX_PARTITION_NONE', 'W×H 하나', '—'], refs: [['6.19.6.3', TPS, 14645, 'TX_PARTITION_NONE']] },
            { cells: ['1 TX_PARTITION_SPLIT', '(W/2)×(H/2) 넷', '행 먼저 — 왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래'], refs: [['5.20.6.3', TP, 7665, 'TX_PARTITION_SPLIT']] },
            { cells: ['2 HORZ · 3 VERT', 'W×(H/2) 둘 · (W/2)×H 둘', '—'], refs: [['5.20.6.3', TP, 7603, 'TX_PARTITION_HORZ']] },
            { cells: ['4 HORZ4 · 5 VERT4', 'W×(H/4) 넷 · (W/4)×H 넷', '—'], refs: [['5.20.6.3', TP, 7613, 'TX_PARTITION_HORZ4']] },
            { cells: ['6 HORZ5', '위 (W/2)×(H/4) 둘, 가운데 W×(H/2) 하나, 아래 (W/2)×(H/4) 둘', '행 먼저. 첫 조각 말고는 LumaTxMiddle = 1'], refs: [['5.20.6.3', TP, 7631, 'TX_PARTITION_HORZ5']] },
            { cells: ['7 VERT5', '왼쪽 (W/4)×(H/2) 둘, 가운데 (W/2)×H 하나, 오른쪽 (W/4)×(H/2) 둘', '열 먼저(LumaTxScanOrder = 1). 첫 조각 말고는 LumaTxMiddle = 1'], refs: [['5.20.6.3', TP, 7648, 'TX_PARTITION_VERT5'], ['5.20.6.3', TP, 7698, 'LumaTxScanOrder']] },
            { cells: ['읽는 요소', '가로·세로 반 분할 둘 다 됨: `tx_partition_type`(7값, txPartition = 값 + 1). 한쪽만 되고 Size_To_Tx_Type_Group_Vert_Or_Horz > 0(4×16·16×4·4×32·32×4): `tx_2or3_partition_type`(`reduced_tx_part_set`면 0). 그 밖(4×8·8×4): 되는 방향 하나', '블록 ≤ 64×64일 때만 `tx_do_partition`'], refs: [['5.20.6.3', TP, 7578, 'allowHorz'], ['5.20.6.3', TP, 7582, 'reduced_tx_part_set']] }
          ] },
        { id: 'at-set', title: '변환 집합 — get_tx_set과 나올 수 있는 TxType',
          columns: ['set', '고르는 조건', '루마 TxType'],
          rows: [
            { cells: ['0 TX_SET_DCTONLY', 'Tx_Size_Sqr_Up > 32이고 Tx_Size_Sqr ≥ 32, 또는 인트라 32×32', 'DCT_DCT'], refs: [['5.20.8.3', GTS, 10349, 'TX_SET_DCTONLY']] },
            { cells: ['1·2 WIDE_64·HIGH_64', 'Tx_Size_Sqr_Up = 64, Tx_Size_Sqr < 32', '`is_long_side_dct` = 1로 두고 4값: 긴 변 DCT + 짧은 변 DCT·ADST·FLIPADST, 또는 긴 변 DCT + 짧은 변 identity'], refs: [['5.20.8.2', TT, 10231, 'is_long_side_dct']] },
            { cells: ['3·4 WIDE_32·HIGH_32', 'Tx_Size_Sqr_Up = 32이고 정사각 아님', '`is_long_side_dct`로 긴 변 DCT(4가지) 또는 identity(4가지) — 8가지'], refs: [['5.20.8.2', TT, 10329, 'Tx_Type_Inv_Long']] },
            { cells: ['5 INTRA_1', '그 밖 인트라', '`intra_tx_type` 7값 → Md_Idx_To_Type (모드·크기마다 7가지)'], refs: [['9.2', 'md_idx_to_type.h', 25696, 'Md_Idx_To_Type', 'av2tables']] },
            { cells: ['6 INTRA_2', '인트라, `reduced_tx_set` 1·3', '2값 → DCT_DCT · ADST_ADST'] },
            { cells: ['5 INTER_1', '그 밖 인터 (16×16 아님)', '16가지 전부'], refs: [['5.20.8.2', TT, 10313, 'Tx_Type_Inter_Inv_Set1']] },
            { cells: ['6 INTER_2', '인터 16×16 (Tx_Size_Sqr TX_16X16)', '12가지 — V_ADST·H_ADST·V_FLIPADST·H_FLIPADST 없음'], refs: [['5.20.8.2', TT, 10319, 'Tx_Type_Inter_Inv_Set2']] },
            { cells: ['7 DCT_IDTX', '인터 32×32, 또는 `reduced_tx_set` 1·2', 'IDTX · DCT_DCT'], refs: [['5.20.8.2', TT, 10325, 'Tx_Type_Inter_Inv_Set3']] },
            { cells: ['8 DCT_IDTX_IDDCT', '인터, `reduced_tx_set` 3', 'DCT_DCT · V_DCT · H_DCT · IDTX'], refs: [['5.20.8.2', TT, 10327, 'Tx_Type_Inter_Inv_Set4']] }
          ] },
        { id: 'at-ops', title: '역변환 연산 — 단계와 정밀도',
          lead: '4×4 DCT_DCT(Transform_Shift = 7, 10)에 Dequant[ 0 ][ 0 ] = 64만 있으면 행: 64 × 64 = 4096 → Round2( ·, 7 ) = 32, 열: 64 × 32 = 2048 → Round2( ·, 10 ) = 2 — Residual 16칸 모두 2입니다.',
          columns: ['단계', '식', '근거'],
          rows: [
            { cells: ['입력', 'Dequant — 32×32까지, ±2^( 7 + BitDepth )로 자른 값', '역양자화 카드 몫'], refs: [['7.14.4', DQ, 23082, 'Dequant']] },
            { cells: ['IST (루마, `sec_tx_type` ≠ 0)', 'Round2Signed( Σ coefs × Ist_*_Kernel, 7 ) → ±2^( BitDepth + 7 )', '7.15.3'], refs: [['7.15.3', ST, 23392, 'BitDepth']] },
            { cells: ['CCTX (크로마)', 'Round2Signed( u × cU + v × cV, 8 ) → ±2^( BitDepth + 7 )', '7.14.6'], refs: [['7.14.6', GD, 23136, 'BitDepth']] },
            { cells: ['행 입력 보정', '|log2W − log2H| 홀수면 Round2( Dequant × 2896, 12 )', '7.15.4.1'], refs: [['7.15.4.1', M2, 23622, '2896']] },
            { cells: ['행 1D', 'Round2( Σ Kernel[ j ][ i ] × src[ j ], rowShift ) → ±2^( BitDepth + 7 )', 'rowShift = Transform_Shift[ txSz ][ 0 ]'], refs: [['7.15.4.1', M2, 23555, 'rowShift']] },
            { cells: ['열 1D', 'Round2( ·, colShift ) → ±2^BitDepth', 'colShift = Transform_Shift[ txSz ][ 1 ]'], refs: [['7.15.4.1', M2, 23557, 'colShift']] },
            { cells: ['DPCM (무손실)', 'Residual 누적 합', '7.15.4'], refs: [['7.15.4', D2, 23455, 'useDpcm']] },
            { cells: ['64 크기', '표본 복제로 폭·높이 두 배', '7.15.4'], refs: [['7.15.4', D2, 23477, 'duplication']] },
            { cells: ['재구성', 'CurrFrame = Clip1( 예측 + Residual )', '7.14.3'], refs: [['7.14.3', RC, 23000, 'Clip1']] }
          ] },
        { id: 'at-skip', title: '변환 생략 · 무손실 — 흐름',
          columns: ['경우', 'TxType', '역변환'],
          rows: [
            { cells: ['인트라 `fsc_mode` = 1', 'IDTX (신호 없음)', '손실: 두 방향 identity(scale·shift). 계수는 FSC 부호화'], refs: [['5.20.8.2', TT, 10213, 'fsc_mode'], ['5.20.7.27', CO, 9629, 'useFsc']] },
            { cells: ['인터 IDTX, `enable_fsc`', '읽은 IDTX', '손실 identity, 계수는 FSC 부호화'], refs: [['5.20.7.27', CO, 9630, 'is_inter']] },
            { cells: ['무손실 · IDTX', 'IDTX', 'Residual = Dequant >> ( 3 − shift ), shift = ( 넓이 > 256 ) + ( 넓이 > 1024 )'], refs: [['7.15.4', D2, 23451, 'IDTX']] },
            { cells: ['무손실 · 그 밖 (4×4)', 'DCT_DCT 등', '행·열 역 WHT (행 shift 3, 열 shift 0)'], refs: [['7.15.4.1', M2, 23627, 'WHT']] },
            { cells: ['무손실 DPCM', '—', '역변환 뒤 Residual 누적'], refs: [['7.15.4', D2, 23455, 'useDpcm']] }
          ] }
      ]
    },

    trace: {
      lead: '변환 단계의 구문 요소와 유도 변수입니다. 위 단추로 툴 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건, ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-sec_tx_type`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'tree', label: '블록 구성' }, { id: 'primary', label: '1차 변환' }, { id: 'ist', label: '2차 변환' },
        { id: 'cc', label: '성분 간' }, { id: 'skip', label: '생략·무손실' }, { id: 'ops', label: '연산' }
      ],
      groups: [
        { title: '시퀀스 · 프레임 — 켜고 끄는 요소', items: [
          { id: 'enable_fsc', name: 'enable_fsc · enable_idtx_intra', where: '시퀀스 헤더', short: 'FSC · 인트라 identity 허용', tags: ['skip'],
            syntax: { text: '`enable_fsc`를 읽고, 1이면 `enable_idtx_intra` = 1, 0이면 `enable_idtx_intra`를 읽는다.', refs: [['5.4.8', SQ, 1876, 'enable_fsc'], ['5.4.8', SQ, 1880, 'enable_idtx_intra']] },
            semantics: { text: '`enable_fsc` 1은 FSC를 쓸 수 있다. `enable_idtx_intra` 1은 FSC가 꺼져 있어도 인트라 블록에 identity 변환을 쓸 수 있다(실제 사용은 블록 폭·높이 ≤ FSC_MAX 제한도 받는다).', refs: [['6.4.8', SQS, 11576, 'enable_fsc'], ['6.4.8', SQS, 11578, 'enable_idtx_intra']] },
            process: { text: 'allow_fsc_intra( )와 계수 부호화의 useFsc 조건.', refs: [['5.20.5.5', YM, 7212, 'enable_idtx_intra'], ['5.20.7.27', CO, 9629, 'enable_fsc']] } },
          { id: 'enable_intra_ist', name: 'enable_intra_ist · enable_inter_ist', where: '시퀀스 헤더', short: 'IST 허용 (인트라 · 인터)', tags: ['ist'],
            syntax: { text: '둘 다 늘 읽는다(f(1)).', refs: [['5.4.8', SQ, 1882, 'enable_intra_ist'], ['5.4.8', SQ, 1883, 'enable_inter_ist']] },
            semantics: { text: '1이면 각각 인트라·인터 블록에 IST를 쓸 수 있다.', refs: [['6.4.8', SQS, 11582, 'enable_intra_ist'], ['6.4.8', SQS, 11584, 'enable_inter_ist']] },
            process: { text: '`sec_tx_type` 존재 조건.', refs: [['5.20.8.2', TT, 10288, 'enable_inter_ist']] } },
          { id: 'enable_chroma_dctonly', name: 'enable_chroma_dctonly', where: '시퀀스 헤더', short: '크로마는 DCT만', tags: ['primary'],
            syntax: { text: '단색이 아닐 때 읽는다(단색이면 0).', refs: [['5.4.8', SQ, 1887, 'enable_chroma_dctonly']] },
            semantics: { text: '1이면 크로마 변환을 DCT만으로 강제한다.', refs: [['6.4.8', SQS, 11586, 'enable_chroma_dctonly']] },
            process: { text: 'compute_tx_type( )이 크로마에 DCT_DCT를 돌려주고, get_tx_set( )의 크로마 줄임 값으로 쓰인다.', refs: [['5.20.7.29', CT, 9916, 'enable_chroma_dctonly'], ['5.20.8.3', GTS, 10361, 'enable_chroma_dctonly']] } },
          { id: 'enable_inter_ddt', name: 'enable_inter_ddt', where: '시퀀스 헤더', short: '인터 DDT 허용', tags: ['primary'],
            syntax: { text: '`single_picture_header_flag`가 0일 때 읽는다.', refs: [['5.4.8', SQ, 1890, 'enable_inter_ddt']] },
            semantics: { text: '1이면 인터 블록에 DDT를 쓸 수 있다.', refs: [['6.4.8', SQS, 11588, 'enable_inter_ddt']] },
            process: { text: 'get_transform_1d_type( )의 useDdt.', refs: [['7.15.4.1', M2, 23563, 'enable_inter_ddt']] } },
          { id: 'reduced_tx_part_set', name: 'reduced_tx_part_set', where: '시퀀스 헤더', short: '줄인 TX partition 집합', tags: ['tree'],
            syntax: { text: '늘 읽는다(f(1)).', refs: [['5.4.8', SQ, 1892, 'reduced_tx_part_set']] },
            semantics: { text: '1이면 줄인 TX partition 집합만 쓸 수 있고, 0이면 전체 집합을 쓴다.', refs: [['6.4.8', SQS, 11590, 'reduced_tx_part_set']] },
            process: { text: '`tx_2or3_partition_type`를 읽지 않고 0으로 두며, `tx_partition_type`의 기본 CDF를 Default_Tx_Partition_Type_Reduced_Cdf로 고른다.', refs: [['5.20.6.3', TP, 7582, 'reduced_tx_part_set'], ['6.17.2', FHS, 13448, 'reduced_tx_part_set']] } },
          { id: 'enable_cctx', name: 'enable_cctx', where: '시퀀스 헤더', short: 'CCTX 허용', tags: ['cc'],
            syntax: { text: '단색이 아닐 때 읽는다(단색이면 0).', refs: [['5.4.8', SQ, 1896, 'enable_cctx']] },
            semantics: { text: '1이면 CCTX를 쓸 수 있다.', refs: [['6.4.8', SQS, 11592, 'enable_cctx']] },
            process: { text: 'is_cctx_allowed( )의 첫 조건.', refs: [['5.20.7.27', CO, 9820, 'enable_cctx']] } },
          { id: 'tx_mode_select', name: 'tx_mode_select', where: '프레임 헤더', short: 'TX_MODE_SELECT(1) · LARGEST(0)', tags: ['tree'],
            syntax: { text: 'CodedLossless가 아닐 때 읽는다(그 밖은 TxMode = ONLY_4X4).', refs: [['5.18.8.1', TM, 5150, 'tx_mode_select']] },
            semantics: { text: 'TxMode를 정한다. TX_MODE_LARGEST는 블록 안에 드는 가장 큰 변환, ONLY_4X4는 4×4만.', refs: [['6.17.8.1', TMS, 14018, 'tx_mode_select'], ['6.17.8.1', TMS, 14028, 'TX_MODE_LARGEST']] },
            process: { text: 'TX_MODE_SELECT일 때만 블록 수준에서 분할을 읽는다.', refs: [['5.20.6.1', TS, 7510, 'TX_MODE_SELECT'], ['5.20.6.2', BT, 7538, 'TX_MODE_SELECT']] } },
          { id: 'reduced_tx_set', name: 'reduced_tx_set', where: '프레임 헤더', short: '줄인 TxType 집합 (0..3)', tags: ['primary'],
            syntax: { text: '프레임 헤더 끝 부분에서 읽는다(f(2)).', refs: [['5.18.2', FH, 3899, 'reduced_tx_set']] },
            semantics: { text: '0보다 크면 이 프레임은 변환 종류를 줄인 부분 집합으로 제한한다. 값(0..3)과 블록 크기·인트라/인터로 get_tx_set이 집합을 정한다.', refs: [['6.17.2', FHS, 13387, 'reduced_tx_set'], ['6.17.2', FHS, 13389, 'reduced_tx_set']] },
            process: { text: 'get_tx_set( )의 갈래, `reduced_tx_set` = 2인 인트라는 TxType을 읽지 않는다.', refs: [['5.20.8.3', GTS, 10364, 'reducedTxSet'], ['5.20.8.2', TT, 10226, 'reduced_tx_set']] } }
        ] },
        { title: '블록 — 변환 크기·종류 요소', items: [
          { id: 'tx_do_partition', name: 'tx_do_partition', where: '`read_tx_partition( )`', short: '나누는가', tags: ['tree'],
            syntax: { text: '블록 폭·높이 ≤ 64일 때 읽는다.', refs: [['5.20.6.3', TP, 7575, 'Block_Width'], ['5.20.6.3', TP, 7576, 'tx_do_partition']] },
            semantics: { text: '1이면 블록을 더 작은 변환 크기로 나누고, 0이면 더 나누지 않는다.', refs: [['6.19.6.3', TPS, 14635, 'tx_do_partition']] },
            process: { text: 'txPartition의 갈래.', refs: [['5.20.6.3', TP, 7577, 'tx_do_partition']] } },
          { id: 'tx_partition_type', name: 'tx_partition_type · tx_2or3_partition_type', where: '`read_tx_partition( )`', short: '분할 유형', tags: ['tree'],
            syntax: { text: '가로·세로 반 분할이 다 되면 `tx_partition_type`, 한쪽만 되고 Size_To_Tx_Type_Group_Vert_Or_Horz > 0이면 `tx_2or3_partition_type`(`reduced_tx_part_set`면 읽지 않고 0).', refs: [['5.20.6.3', TP, 7579, 'tx_partition_type'], ['5.20.6.3', TP, 7585, 'tx_2or3_partition_type']] },
            semantics: { text: '변환 분할을 나타낸다(Table 6.23).', refs: [['6.19.6.3', TPS, 14637, 'tx_partition_type']] },
            process: { text: 'txPartition = `tx_partition_type` + 1, 또는 `tx_2or3_partition_type`로 HORZ·HORZ4(VERT·VERT4).', refs: [['5.20.6.3', TP, 7580, 'txPartition'], ['5.20.6.3', TP, 7588, 'tx_2or3_partition_type']] } },
          { id: 'lossless_tx_size', name: 'lossless_tx_size', where: '`read_tx_size( )`', short: '무손실 블록의 큰 변환', tags: ['skip', 'tree'],
            syntax: { text: 'Lossless이고 블록이 4×4가 아니며 (인터이거나 `fsc_mode`)이고 allowSelect일 때 읽는다.', refs: [['5.20.6.1', TS, 7498, 'lossless_tx_size']] },
            semantics: { text: '1이면 무손실 블록에 4×4 이상(블록 크기, 32까지) 변환을 쓰고, 0이면 크기를 제한한다.', refs: [['6.19.6.1', TSS, 14592, 'lossless_tx_size']] },
            process: { text: 'TxSize = find_tx_size( Min( 32, 폭 ), Min( 32, 높이 ) ). 이런 인터 블록은 IDTX.', refs: [['5.20.6.1', TS, 7500, 'find_tx_size'], ['5.20.7.29', CT, 9896, 'txSz']] } },
          { id: 'fsc_mode', name: 'fsc_mode', where: '`read_intra_y_mode( )`', short: 'FSC 쓰는가', tags: ['skip'],
            syntax: { text: 'allow_fsc_intra( )(`enable_idtx_intra` && 폭·높이 ≤ FSC_MAX)일 때 읽는다. DPCM 갈래에도 있다.', refs: [['5.20.5.5', YM, 7104, 'allow_fsc_intra'], ['5.20.5.5', YM, 7105, 'fsc_mode']] },
            semantics: { text: '블록이 계수의 순방향 생략 부호화를 쓰는지와 변환 종류를 정한다.', refs: [['6.19.5.5', YMS, 14499, 'fsc_mode']] },
            process: { text: '1이면 TxType = IDTX, 계수는 FSC 부호화. Lossless면 compute_tx_type도 IDTX.', refs: [['5.20.8.2', TT, 10213, 'fsc_mode'], ['5.20.7.29', CT, 9883, 'fsc_mode']] } },
          { id: 'use_dpcm_y', name: 'use_dpcm_y · dpcm_mode_y', where: '`read_intra_y_mode( )`', short: '무손실 DPCM과 방향', tags: ['skip'],
            syntax: { text: 'Lossless일 때 `use_dpcm_y`를 읽고, 1이면 `dpcm_mode_y`(1 → H_PRED, 0 → V_PRED). 크로마는 `use_dpcm_uv`·`dpcm_mode_uv`.', refs: [['5.20.5.5', YM, 7060, 'use_dpcm_y'], ['5.20.5.5', YM, 7065, 'dpcm_mode_y']] },
            semantics: { text: '1이면 루마 예측에 DPCM(Differential Pulse Code Modulation)을 쓴다.', refs: [['6.19.5.5', YMS, 14489, 'use_dpcm_y']] },
            process: { text: '2D 역변환 뒤 Residual 누적.', refs: [['7.15.4', D2, 23455, 'useDpcm']] } },
          { id: 'all_zero', name: 'all_zero', where: '`coeffs( )`', short: '변환 블록 잔차 없음', tags: ['tree'],
            syntax: { text: '변환 블록마다 `coeffs( )` 맨 앞에서 읽는다.', refs: [['5.20.7.27', CO, 9549, 'all_zero']] },
            semantics: { text: '1이면 모든 계수가 0이다.', refs: [['6.19.7.23', COS, 15120, 'all_zero']] },
            process: { text: '1이면 루마 TxTypes를 DCT_DCT로 적고(U면 `cctx_type` = 0), eob = 0이라 reconstruct하지 않는다.', refs: [['5.20.7.27', CO, 9559, 'DCT_DCT'], ['5.20.7.24', TB, 9315, 'eob']] } },
          { id: 'is_long_side_dct', name: 'is_long_side_dct', where: '`transform_type( )`', short: '긴 변이 DCT인가', tags: ['primary'],
            syntax: { text: '집합이 TX_SET_WIDE_32·HIGH_32일 때만 읽고, 그 밖은 1.', refs: [['5.20.8.2', TT, 10229, 'is_long_side_dct'], ['5.20.8.2', TT, 10231, 'is_long_side_dct']] },
            semantics: { text: '1이면 블록의 긴 변에 DCT, 0이면 다른 변환을 쓴다.', refs: [['6.19.8.2', TTS, 15263, 'is_long_side_dct']] },
            process: { text: 'Tx_Type_Inv_Long[ is_long_side_dct ][ 넓음·높음 ][ · ].', refs: [['5.20.8.2', TT, 10236, 'Tx_Type_Inv_Long']] } },
          { id: 'intra_tx_type', name: 'intra_tx_type', where: '`transform_type( )`', short: '인트라 TxType 번호', tags: ['primary'],
            syntax: { text: '인트라 루마에서 집합 > 0, Lossless 아님, (`reduced_tx_set` = 2 아님), eob ≠ 1, `fsc_mode` 0일 때 읽는다.', refs: [['5.20.8.2', TT, 10255, 'intra_tx_type']] },
            semantics: { text: '인트라 블록의 변환 종류 계산에 쓰인다 — 변환 종류는 이 값과 블록의 인트라 방향으로 정해진다.', refs: [['6.19.8.2', TTS, 15267, 'intra_tx_type']] },
            process: { text: 'Md_Idx_To_Type[ Size_Class ][ intraDir(광각 사상 뒤) ][ 값 ] 또는 Tx_Type_Inv_Long.', refs: [['5.20.8.2', TT, 10273, 'Md_Idx_To_Type'], ['9.2', 'md_idx_to_type.h', 25696, 'Md_Idx_To_Type', 'av2tables']] } },
          { id: 'inter_tx_type', name: 'inter_tx_type · inter_tx_type_offset', where: '`transform_type( )`', short: '인터 TxType 번호', tags: ['primary'],
            syntax: { text: '인터 루마에서 집합 > 0이고 Lossless가 아닐 때 읽고, INTER_1·INTER_2면 `inter_tx_type_offset`을 더 읽는다.', refs: [['5.20.8.2', TT, 10234, 'inter_tx_type'], ['5.20.8.2', TT, 10242, 'inter_tx_type_offset']] },
            semantics: { text: '인터 블록의 변환 종류를 나타낸다.', refs: [['6.19.8.2', TTS, 15265, 'inter_tx_type']] },
            process: { text: 'Tx_Type_Inter_Inv_Set1[ 값 × 8 + 오프셋 ] 등 집합별 역표.', refs: [['5.20.8.2', TT, 10243, 'Tx_Type_Inter_Inv_Set1']] } },
          { id: 'lossless_inter_tx_type', name: 'lossless_inter_tx_type', where: '`transform_type( )`', short: '무손실 인터 4×4 TxType', tags: ['skip'],
            syntax: { text: 'Lossless 인터 블록이 TX_4X4일 때 읽는다.', refs: [['5.20.8.2', TT, 10219, 'lossless_inter_tx_type']] },
            semantics: { text: '4×4 무손실 인터 변환 블록의 변환 종류를 나타낸다.', refs: [['6.19.8.2', TTS, 15261, 'lossless_inter_tx_type']] },
            process: { text: '1 → IDTX(시프트만), 0 → DCT_DCT(역 WHT).', refs: [['5.20.8.2', TT, 10220, 'lossless_inter_tx_type']] } },
          { id: 'sec_tx_type', name: 'sec_tx_type', where: '`transform_type( )`', short: 'IST 종류 (0 = 안 씀)', tags: ['ist'],
            syntax: { text: 'IST 조건(인트라·인터별 조건, Lossless 아님, DCT_DCT·ADST_ADST, PAETH 아님, eob ≤ eobLim)일 때 읽고 아니면 0.', refs: [['5.20.8.2', TT, 10295, 'sec_tx_type'], ['5.20.8.2', TT, 10283, 'eobLim']] },
            semantics: { text: '2차 변환 종류를 나타낸다.', refs: [['6.19.8.2', TTS, 15269, 'sec_tx_type']] },
            process: { text: '루마이고 0이 아니면 reconstruct 1단계에서 7.15.3. 커널 Ist_*_Kernel[ kernel ][ sec_tx_type − 1 ].', refs: [['7.14.3', RC, 22998, 'sec_tx_type'], ['7.15.3', ST, 23388, 'sec_tx_type']] } },
          { id: 'most_probable_stx_set', name: 'most_probable_stx_set', where: '`transform_type( )`', short: 'IST 세트 고르기', tags: ['ist'],
            syntax: { text: '`sec_tx_type` ≠ 0이고 인트라일 때 읽는다.', refs: [['5.20.8.2', TT, 10297, 'most_probable_stx_set']] },
            semantics: { text: '2차 변환에 쓸 커널을 계산하는 데 쓰인다.', refs: [['6.19.8.2', TTS, 15271, 'most_probable_stx_set']] },
            process: { text: 'kernel = Inv_Most_Probable_Stx_Mapping(_Adst)[ 모드 ][ 값 ].', refs: [['7.15.3', ST, 23317, 'most_probable_stx_set']] } },
          { id: 'cctx_type', name: 'cctx_type', where: '`coeffs( )` (U 평면)', short: 'CCTX 각', tags: ['cc'],
            syntax: { text: 'U 평면 계수가 있고 (인터이거나 eob ≠ 1)이며 is_cctx_allowed( )일 때 읽는다. 아니면 0.', refs: [['5.20.7.27', CO, 9620, 'is_cctx_allowed'], ['5.20.7.27', CO, 9621, 'cctx_type']] },
            semantics: { text: 'CCTX의 각을 나타낸다: 0 CCTX_NONE, 1 CCTX_45, 2 CCTX_30, 3 CCTX_60, 4 CCTX_MINUS45, 5 CCTX_MINUS30, 6 CCTX_MINUS60.', refs: [['6.19.7.23', COS, 15124, 'cctx_type'], ['6.19.7.23', COS, 15134, 'CCTX_MINUS60']] },
            process: { text: 'get_dequant( p, txSz, cctx_type )가 Cctx_Mtx[ cctx_type − 1 ]로 두 크로마 계수를 섞는다.', refs: [['5.20.7.24', TB, 9343, 'cctx_type'], ['7.14.6', GD, 23125, 'cctxType']] } }
        ] },
        { title: '유도 변수', items: [
          { id: 'TxSize', kind: 'var', name: 'TxSize · Max_Tx_Size_Rect', where: '5.20.6.1', short: '변환 크기', tags: ['tree'],
            derive: { text: 'TxSize는 maxRectTxSize = Max_Tx_Size_Rect[ MiSize ]에서 시작해 분할·청크·무손실 규칙으로 정한다. 크로마는 get_tx_size.', refs: [['5.20.6.1', TS, 7508, 'maxRectTxSize'], ['5.20.7.25', GT, 9472, 'uvTx']] },
            semantics: { text: '이 블록에 쓰는 변환 크기(Table: 0 TX_4X4 … 24 TX_64X4).', refs: [['6.19.6.1', TSS, 14594, 'TxSize']] },
            process: { text: 'transform_block( )의 txSz — 예측 크기, 계수 수, 변환 집합, Transform_Shift.', refs: [['5.20.7.23', RS, 9218, 'LumaTxSizes']] } },
          { id: 'LumaTxSizes', kind: 'var', name: 'LumaTxSizes · LumaTxMiddle · LumaTxScanOrder', where: '5.20.6.3', short: '4×4마다 적은 루마 변환 정보', tags: ['tree'],
            derive: { text: 'set_tx_size( )가 조각마다 크기·가운데 여부(mid)·순서(scanOrder)를 4×4 단위로 적는다.', refs: [['5.20.6.3', TP, 7697, 'LumaTxMiddle']] },
            semantics: { text: 'LumaTxSizes는 루마 변환 크기, LumaTxMiddle은 그 변환 블록이 분할의 가운데에서 왔는지(인트라 예측에서 오른쪽 위·왼쪽 아래를 못 씀).', refs: [['6.19.6.2', BTS, 14629, 'LumaTxSizes'], ['6.19.6.2', BTS, 14631, 'LumaTxMiddle']] },
            process: { text: '`residual( )`의 순회 방향과 allowCorners.', refs: [['5.20.7.23', RS, 9210, 'LumaTxScanOrder'], ['5.20.7.23', RS, 9219, 'LumaTxMiddle']] } },
          { id: 'txPartition', kind: 'var', name: 'txPartition', where: '5.20.6.3', short: '분할 유형 0..7', tags: ['tree'],
            derive: { text: '`tx_do_partition` = 0이면 NONE. 아니면 `tx_partition_type` + 1, 또는 `tx_2or3_partition_type`·방향으로 정한다.', refs: [['5.20.6.3', TP, 7574, 'txPartition'], ['5.20.6.3', TP, 7595, 'txPartition']] },
            semantics: { text: 'Table 6.23 — 0 NONE, 1 SPLIT, 2 HORZ, 3 VERT, 4 HORZ4, 5 VERT4, 6 HORZ5, 7 VERT5.', refs: [['6.19.6.3', TPS, 14641, 'txPartition']] },
            process: { text: 'set_tx_size 호출 꼴.', refs: [['5.20.6.3', TP, 7601, 'txPartition']] } },
          { id: 'TxType', kind: 'var', name: 'TxType · TxTypes', where: '5.20.8.2', short: '루마 변환 종류', tags: ['primary'],
            derive: { text: '`transform_type( )`가 정하고 TxTypes에 4×4 단위로 적는다.', refs: [['5.20.8.2', TT, 10304, 'TxTypes']] },
            semantics: { text: 'TxTypes는 4×4 루마 단위로 변환 종류를 담는다. 변환 종류는 루마에서만 읽고 크로마는 대응 루마 블록의 것을 쓴다.', refs: [['6.19.7.23', COS, 15108, 'TxTypes']] },
            process: { text: 'compute_tx_type( )의 입력.', refs: [['5.20.7.29', CT, 9914, 'TxTypes']] } },
          { id: 'PlaneTxType', kind: 'var', name: 'PlaneTxType', where: '5.20.7.27', short: '이 평면에 쓰는 TxType', tags: ['primary'],
            derive: { text: 'PlaneTxType = compute_tx_type( plane, txSz, x4, y4 ).', refs: [['5.20.7.27', CO, 9626, 'PlaneTxType']] },
            semantics: { text: '규격에 따로 뜻풀이가 없고 위 유도가 정의다.', refs: [['5.20.7.29', CT, 9882, 'compute_tx_type']] },
            process: { text: 'txClass·스캔, 1D 종류, IST 커널, 무손실 IDTX 갈래.', refs: [['7.15.4.1', M2, 23564, 'PlaneTxType'], ['7.15.3', ST, 23319, 'PlaneTxType']] } },
          { id: 'set', kind: 'var', name: 'set (get_tx_set)', where: '5.20.8.3', short: '변환 집합 0..8', tags: ['primary'],
            derive: { text: 'Tx_Size_Sqr·Tx_Size_Sqr_Up, 인트라/인터, 줄임 값(루마 `reduced_tx_set`, 크로마 `enable_chroma_dctonly`)으로 정한다.', refs: [['5.20.8.3', GTS, 10346, 'Tx_Size_Sqr_Up'], ['5.20.8.3', GTS, 10361, 'reducedTxSet']] },
            semantics: { text: '변환 집합을 나타낸다(표: 0 DCTONLY … 인터 8 DCT_IDTX_IDDCT).', refs: [['6.19.8.2', TTS, 15245, 'set']] },
            process: { text: 'transform_type( )의 갈래와 CDF, 크로마 is_tx_type_in_set.', refs: [['5.20.8.2', TT, 10212, 'get_tx_set'], ['5.20.7.29', CT, 9912, 'get_tx_set']] } },
          { id: 'rowType', kind: 'var', name: 'rowType · colType', where: '7.15.4.1', short: '행·열 1D 종류', tags: ['primary', 'ops'],
            derive: { text: 'get_transform_1d_type( 0, w )·( 1, h ) — Transform_1d_Type[ PlaneTxType ]에 DDT 치환.', refs: [['7.15.4.1', M2, 23608, 'rowType'], ['7.15.4.1', M2, 23610, 'colType']] },
            semantics: { text: 'Table 7.1 — 0 DCT, 1 IDT, 2 ADST, 3 FDST, 4 DDTX, 5 FDDT.', refs: [['7.15.4.1', M2, 23574, 'Table 7.1']] },
            process: { text: 'IDT면 7.15.2.3, 그 밖 7.15.2.1의 커널 고르기.', refs: [['7.15.4.1', M2, 23628, 'rowType'], ['7.15.4.1', M2, 23639, 'colType']] } },
          { id: 'Lossless', kind: 'var', name: 'Lossless', where: '세그먼트', short: '무손실 블록', tags: ['skip'],
            derive: { text: 'Lossless = LosslessArray[ segment_id ] — qindex 0이고 delta_q 없음·DC/AC 델타 ≤ 0인 세그먼트.', refs: [['5.18.2', FH, 3843, 'LosslessArray']] },
            semantics: { text: '1이면 원본과 비트 단위로 같은 프레임을 위한 특수 가역 변환으로 블록을 부호화한다.', refs: [['6.19.5.7', ISS, 14560, 'Lossless']] },
            process: { text: 'TX 크기·종류 규칙, WHT·IDTX 시프트, DPCM, IST·CCTX 배제.', refs: [['7.15.4.1', M2, 23627, 'Lossless'], ['5.20.7.27', CO, 9634, 'Lossless']] } },
          { id: 'rowShift', kind: 'var', name: 'rowShift · colShift', where: '7.15.4.1', short: '1D 뒤 내림 시프트', tags: ['ops'],
            derive: { text: 'Transform_Shift[ txSz ][ 0 ]·[ 1 ] — 원래(조정 전) 크기 기준.', refs: [['7.15.4.1', M2, 23555, 'rowShift'], ['7.15.4.1', M2, 23526, 'Transform_Shift']] },
            semantics: { text: '규격에 따로 뜻풀이가 없다 — 1D 결과를 Round2로 내리는 양.', refs: [['7.15.2.1', D1, 23171, 'shift']] },
            process: { text: '행·열 1D(또는 identity)의 shift 입력.', refs: [['7.15.2.1', D1, 23223, 'shift']] } },
          { id: 'adjTxSz', kind: 'var', name: 'adjTxSz', where: '7.15.4', short: '역변환을 실제로 하는 크기', tags: ['ops'],
            derive: { text: 'adjTxSz = Adjusted_Tx_Size[ txSz ] — 64 변을 32로.', refs: [['7.15.4', D2, 23433, 'adjTxSz'], ['9.2', 'adjusted_tx_size.h', 13, 'Adjusted_Tx_Size', 'av2tables']] },
            semantics: { text: '규격에 따로 뜻풀이가 없다 — 2D 행렬 변환의 w·h를 정한다.', refs: [['7.15.4.1', M2, 23508, 'adjTxSz']] },
            process: { text: 'txSz와 다르면 Residual을 표본 복제로 늘린다.', refs: [['7.15.4', D2, 23477, 'adjTxSz']] } },
          { id: 'kernel', kind: 'var', name: 'kernel · transpose (IST)', where: '7.15.3', short: 'IST 세트와 전치', tags: ['ist'],
            derive: { text: '인터 0, 인트라 Inv_Most_Probable_Stx_Mapping(_Adst)[ mode ][ `most_probable_stx_set` ], ADST_ADST면 + 7. transpose는 H_PRED·D157_PRED·D67_PRED·SMOOTH_H_PRED.', refs: [['7.15.3', ST, 23317, 'kernel'], ['7.15.3', ST, 23320, 'kernel'], ['7.15.3', ST, 23322, 'transpose']] },
            semantics: { text: '규격은 "변환의 종류를 나타내는 변수"라고만 적는다.', refs: [['7.15.3', ST, 23301, 'kernel']] },
            process: { text: '커널 행렬과 Stx_Scan_Map의 첫 인덱스, 출력 자리의 전치.', refs: [['7.15.3', ST, 23381, 'kernel'], ['7.15.3', ST, 23400, 'transpose']] } }
        ] }
      ]
    },

    vvcmap: {
      lead: '행마다 AV2 조문과 VVC 조문을 맞대어 적었습니다. 근거 칩 머리의 이름(AV2·all_tables.h·VVC)으로 어느 문서의 조문인지 구분합니다. 대응이 없으면 "대응 없음"으로 적었고, "VVC 카드 →"는 VVC 역변환 카드의 그 툴 칸으로 갑니다.',
      vvcHref: '../vvc/transform.html',
      rows: [
        { aspect: '변환 블록 분할', self: 'TX partition — Max_Tx_Size_Rect 단위를 8유형 중 하나로 한 번 나누고 신호한다(5조각 HORZ5·VERT5 포함). 인트라·인터 모두이며, 인트라는 변환 블록마다 예측한다. 64보다 큰 인트라 블록은 64×64 청크.', vvc: '분할 신호가 없다: MaxTbSizeY를 넘으면 암묵 분할, 인트라는 ISP(2·4 조각, 가로·세로 띠), 인터는 SBT(TU 둘, 하나만 잔차).', anchor: 't-tree',
          refs: [['5.20.6.3', TP, 7579, 'tx_partition_type'], ['5.20.7.24', TB, 9305, 'make_intra_prediction']], vvcRefs: [['7.3.11.9', V_TT, 8874, 'verSplitFirst', 'vvc'], ['7.3.11.9', V_TT, 8895, 'ISP_HOR_SPLIT', 'vvc'], ['7.3.11.9', V_TT, 8887, 'SbtNumFourthsTb0', 'vvc']] },
        { aspect: '최대 크기와 영점화', self: '최대 TX_64X64. 계수는 32×32까지만 읽고, 64 변은 32점으로 역변환한 뒤 표본 복제로 늘린다(64점 커널 없음).', vvc: 'MaxTbSizeY 64 또는 32. 64점 trType 0 행렬이 있고 앞 32개 계수만 쓴다(trType 1·2는 16개).', anchor: 't-zeroout',
          refs: [['7.15.4', D2, 23477, 'duplication'], ['5.20.7.27', CO, 9535, 'segEob']], vvcRefs: [['8.7.4.1', V_TG, 26157, 'nonZeroW', 'vvc'], ['7.4.3.4', 'Sequence parameter set RBSP semantics', 11402, 'MaxTbLog2SizeY', 'vvc']] },
        { aspect: '1차 커널 집합', self: '1D DCT(4·8·16·32), ADST·FDST(4·8·16), IDT, 인터 DDT(DDTX·FDDT 8·16) → 행·열 짝 16 TxType. 정수 값이 VVC와 다르다: 4점 DCT 기저 1은 83·35·−35·−83, ADST 4점 기저 0은 18·50·75·89.', vvc: 'trType 0(64×64 한 행렬, 2..64점), 1·2(4·8·16·32점) 세 가지. 4점 trType 0 기저 1은 83·36·−36·−83, trType 1 4점 기저 0은 29·55·74·84.', anchor: 't-kernels',
          refs: [['9.6', 'dct_kernel4.h', 267, '83', 'av2tables'], ['9.6', 'adst_kernel4.h', 74, '18', 'av2tables'], ['7.15.4.1', M2, 23588, 'Transform_1d_Type']],
          vvcRefs: [['8.7.4.5', V_TM, 27620, '83 36', 'vvc'], ['8.7.4.5', V_TM, 27866, '29 55 74 84', 'vvc']] },
        { aspect: '변환 종류 신호', self: '루마 변환 블록마다 명시: 집합(크기·인트라/인터·`reduced_tx_set`)에 따라 `intra_tx_type`(모드별 Md_Idx_To_Type)·`inter_tx_type`(+오프셋)·`is_long_side_dct`. 인트라 DC만(eob = 1)은 DCT_DCT. 크로마는 루마·모드에서 유도.', vvc: 'CU 단위: 암묵 MTS(크기 4..16이면 trType 1) 또는 `mts_idx`(Table 39, CU ≤ 32×32). 크로마는 늘 trType 0.', anchor: 't-mts',
          refs: [['5.20.8.2', TT, 10255, 'intra_tx_type'], ['5.20.8.2', TT, 10215, 'eob'], ['5.20.7.29', CT, 9932, 'Mode_To_Txfm']], vvcRefs: [['8.7.4.1', V_TG, 26141, 'trTypeHor', 'vvc'], ['7.3.11.5', V_CU, 8177, 'mts_idx', 'vvc'], ['8.7.4.1', V_TG, 26131, 'cIdx', 'vvc']] },
        { aspect: '2차 변환', self: 'IST(루마) — 인트라와 인터(DCT_DCT, 16×16 이상, eob > 3) 모두. TxType DCT_DCT·ADST_ADST. 세트 4×4 14개·8×8 11개 × `sec_tx_type` 3종. 입력 8 → 16, 32(또는 20) → 48. 세트는 모드 + `most_probable_stx_set`, 4개 모드에서 전치.', vvc: 'LFNST — 인트라만. 세트 4개(Table 41, 모드로) × `lfnst_idx` 2종. 입력 8·16 → 16·48. predModeIntra > 34면 전치.', anchor: 't-lfnst',
          refs: [['5.20.8.2', TT, 10288, 'enable_inter_ist'], ['7.15.3', ST, 23295, 'IST_8X8_HEIGHT_RED'], ['3', SYM, 683, 'IST_SET_SIZE_8X8']], vvcRefs: [['7.3.11.5', V_CU, 8143, 'MODE_INTRA', 'vvc'], ['8.7.4.3', V_LFM, 26232, 'Table 41', 'vvc'], ['8.7.4.1', V_TG, 26073, 'nLfnstOutSize', 'vvc']] },
        { aspect: '성분 간 변환', self: 'CCTX — 같은 자리의 Cb·Cr 역양자화 계수를 6가지 각으로 회전(계수 영역). 두 평면 계수를 모두 보낸다.', vvc: 'JCCR — 계수 블록 하나만 보내 역변환한 잔차(샘플 영역)에서 다른 크로마를 cSign × res 또는 ( cSign × res ) >> 1로 만든다.', anchor: 't-jccr',
          refs: [['7.14.6', GD, 23135, 'CCTX_PREC_BITS'], ['5.20.7.24', TB, 9327, 'coeffs']], vvcRefs: [['8.7.2', V_ST, 25786, 'codedCIdx', 'vvc'], ['8.7.2', V_ST, 25820, 'cSign', 'vvc']] },
        { aspect: '색 변환', self: '대응 없음 — 복호 과정에 잔차 색공간 변환이 없다.', vvc: 'ACT — 4:4:4 CU의 세 성분 잔차를 리프팅 4식으로 되돌린다.', anchor: 't-act',
          refs: [['7.14.3', RC, 22976, '']], vvcRefs: [['8.7.4.6', V_ACT, 28214, 'tmp', 'vvc']] },
        { aspect: '변환 생략', self: 'IDTX(두 방향 identity — 곱셈 하나로 크기 맞춤)와 V_*·H_*(한 방향만 변환). FSC는 인트라 IDTX + 순방향 계수 부호화. DPCM은 무손실 블록에서만, 역변환 뒤 Residual을 누적.', vvc: '`transform_skip_flag` — res = d(곱셈·시프트 없음), `residual_ts_coding( )`. BDPCM은 손실 블록에서도 쓰고 스케일링 전 계수 레벨을 누적.', anchor: 't-ts',
          refs: [['7.15.2.3', ID, 23272, 'scale'], ['5.20.8.2', TT, 10213, 'fsc_mode'], ['7.15.4', D2, 23455, 'useDpcm']], vvcRefs: [['8.7.2', V_ST, 25804, 'res', 'vvc'], ['8.7.3', V_SC, 25947, 'dz', 'vvc']] },
        { aspect: '무손실', self: 'Lossless 세그먼트 — 4×4 역 WHT, 또는 IDTX면 Dequant >> ( 3 − shift ). TxMode ONLY_4X4(CodedLossless), `lossless_tx_size`.', vvc: '대응 없음 — 규격 본문에 무손실 전용 변환·모드가 없다("lossless"는 서론 문장뿐).', anchor: '',
          refs: [['7.15.4.1', M2, 23627, 'WHT'], ['7.15.4', D2, 23451, 'IDTX']] },
        { aspect: '데이터 기반 변환', self: 'DDT(Data Dependent Transform) — 인터 ADST·FDST(8·16)를 Ddtx_Kernel로 바꾼다.', vvc: '대응 없음 — 커널은 trType 0·1·2뿐이다.', anchor: 't-kernels',
          refs: [['7.15.4.1', M2, 23563, 'useDdt'], ['2', DEF, 161, 'Data Dependent']], vvcRefs: [['8.7.4.5', V_TM, 27568, '', 'vvc']] },
        { aspect: '역변환 연산', self: '행렬 곱. 행 먼저 → 열. 1D마다 Round2( ·, Transform_Shift ) 후 행 ±2^( BitDepth + 7 ), 열 ±2^BitDepth로 자름. 2:1·8:1은 행 입력 × 2896 / 4096.', vvc: '행렬 곱. 세로(열) 먼저 → 가로. 중간 ( e + 64 ) >> 7을 CoeffMin..CoeffMax로 자르고 끝에 bdShift.', anchor: 't-clip',
          refs: [['7.15.2.1', D1, 23221, 'Clip3'], ['7.15.4.1', M2, 23622, '2896']], vvcRefs: [['8.7.4.1', V_TG, 26167, 'Clip3', 'vvc'], ['8.7.4.1', V_TG, 26177, 'bdShift', 'vvc']] }
      ]
    },

    quiz: [
      { q: 'BLOCK_16X16 인트라 블록에 TX_MODE_SELECT로 TX_PARTITION_HORZ5가 골라졌다. 변환 블록의 크기·자리와 복호 순서는?',
        a: '위 8×4 둘(( 0, 0 ), ( 8, 0 )), 가운데 16×8 하나(( 0, 4 )), 아래 8×4 둘(( 0, 12 ), ( 8, 12 )). LumaTxScanOrder = 0이라 행 먼저 이 순서로 돈다. 첫 조각 말고는 LumaTxMiddle = 1이다.',
        refs: [['5.20.6.3', TP, 7631, 'TX_PARTITION_HORZ5'], ['5.20.7.23', RS, 9210, 'LumaTxScanOrder']] },
      { q: 'BLOCK_8X8에서 `tx_partition_type`으로 고를 수 있는 분할은?',
        a: 'TX_8X8은 가로·세로 반 분할(8×4, 4×8)이 다 되어 `tx_partition_type`을 읽지만, HORZ4(8×2)·VERT4(2×8)·HORZ5(4×2)·VERT5(2×4)는 조각이 TX_INVALID라 적합성 요건으로 못 쓴다. 남는 것은 SPLIT(4×4 넷)·HORZ(8×4 둘)·VERT(4×8 둘)이다(분할 안 함은 `tx_do_partition` = 0).',
        refs: [['5.20.6.3', TP, 7570, 'find_tx_size'], ['6.19.6.3', TPS, 14654, 'set_tx_size']] },
      { q: '인트라 TX_16X16 블록이 V_PRED(각 델타 0)이고 `reduced_tx_set` = 0이다. `intra_tx_type` = 4이면 TxType은?',
        a: 'get_tx_set은 TX_SET_INTRA_1, Size_Class[ TX_16X16 ] = 2이고 Md_Idx_To_Type[ 2 ][ V_PRED ] = { 0, 3, 1, 2, 5, 7, 8 }이라 4번째 칸 5 — DCT_FLIPADST(행 FLIPADST, 열 DCT)다. 행 1D 종류는 FDST.',
        refs: [['5.20.8.3', GTS, 10372, 'TX_SET_INTRA_1'], ['9.2', 'md_idx_to_type.h', 25696, 'Md_Idx_To_Type', 'av2tables'], ['3', SYM, 584, 'DCT_FLIPADST'], ['7.15.4.1', M2, 23588, 'Transform_1d_Type']] },
      { q: '인터 TX_16X64 블록의 변환 집합과 나올 수 있는 TxType은?',
        a: 'Tx_Size_Sqr_Up = TX_64X64, Tx_Size_Sqr = TX_16X16(< 32)이고 높이가 길어 TX_SET_HIGH_64다. `is_long_side_dct`는 읽지 않고 1이라 `inter_tx_type` 4값이 Tx_Type_Inv_Long[ 1 ][ 1 ] = DCT_DCT · DCT_ADST · DCT_FLIPADST · V_DCT로 간다. 역변환은 Adjusted_Tx_Size인 TX_16X32로 한 뒤 세로로 복제한다.',
        refs: [['5.20.8.3', GTS, 10352, 'TX_SET_HIGH_64'], ['5.20.8.2', TT, 10231, 'is_long_side_dct'], ['5.20.8.2', TT, 10336, 'V_DCT'], ['9.2', 'adjusted_tx_size.h', 13, 'Adjusted_Tx_Size', 'av2tables']] },
      { q: '인트라 TX_8X8, TxType DCT_DCT, YMode H_PRED, `sec_tx_type` = 1이다. IST 입력·출력 계수 수와 출력 배치는?',
        a: '폭·높이 ≥ 8이라 8×8 커널이고 TX_8X8이라 n = IST_8X8_HEIGHT_RED = 20(2D 스캔 앞 20개) → 48개. H_PRED라 transpose = 1로 Dequant[ x ][ y ]에 놓는다. 그래서 eob ≤ 20이어야 `sec_tx_type`을 읽는다.',
        refs: [['7.15.3', ST, 23295, 'IST_8X8_HEIGHT_RED'], ['7.15.3', ST, 23322, 'transpose'], ['5.20.8.2', TT, 10283, 'eobLim']] },
      { q: '`cctx_type` = 2(CCTX_30)일 때 같은 자리의 Cb·Cr 계수 u = 100, v = 50(BitDepth 10)은 무엇이 되는가?',
        a: 'Cctx_Mtx[ 1 ] = ( 222, 128 ). Cb = Round2Signed( 100 × 222 + 50 × −128, 8 ) = Round2Signed( 15800, 8 ) = 62, Cr = Round2Signed( 100 × 128 + 50 × 222, 8 ) = Round2Signed( 23900, 8 ) = 93. 그 뒤 각각 역변환한다.',
        refs: [['7.14.6', GD, 23128, 'Cctx_Mtx'], ['7.14.6', GD, 23146, 'Cctx_Mtx'], ['4.8', 'Mathematical functions', 962, 'Round2Signed']] },
      { q: '무손실 4×4 블록(TxType DCT_DCT)에 Dequant[ 0 ][ 0 ] = 32만 있다. Residual은?',
        a: '행 0: 역 WHT( shift 3 ) — a = 32 >> 3 = 4, 나머지 0 → e = 2, b = 2, c = 2, a = 2, d = 2 → [ 2, 2, 2, 2 ]. 열마다 [ 2, 0, 0, 0 ]에 shift 0 WHT → [ 1, 1, 1, 1 ]. 16칸 모두 1이다.',
        refs: [['7.15.4.1', M2, 23627, 'WHT'], ['7.15.2.2', WH, 23244, 'e']] }
    ]
  };
})();
