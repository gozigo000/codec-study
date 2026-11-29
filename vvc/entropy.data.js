/* VVC 엔트로피 복호 단계 카드 데이터. refs는 [절 번호, 절 제목, md 행, 그 행에 있어야 할 낱말(선택), 문서 키(선택)]이다.
   행이 헤딩이면 낱말을 비우고, 본문 줄을 가리키면 그 줄에 실제로 있는 구문 요소·변수 이름이나 문구를 넣는다.
   묶음 앵커(g-…)와 툴 앵커(t-…), 그림 앵커(fig-…), 표 앵커(vt-…)는 다른 카드가 링크하는 이름이라 바꾸지 않는다.
   표 값은 entropy.tables.js(규격 표에서 스크립트로 옮긴 값)에서 만든다. */
(function () {
  'use strict';
  var TB = window.VVC_ENTROPY_TABLES;
  var DESC = 'Specification of syntax functions and descriptors', P91 = 'General', EGG = 'General', EGS = 'Mapping process for signed Exp-Golomb codes', VARS = 'Variables, syntax elements and tables';
  var CG = 'General', IG = 'General', ICV = 'Initialization process for context variables', STO = 'Storage process for context variables', SYN = 'Synchronization process for context variables';
  var IAE = 'Initialization process for the arithmetic decoding engine', PSTO = 'Storage process for palette predictor', PSYN = 'Synchronization process for palette predictor';
  var BG = 'General', RICE = 'Rice parameter derivation process for abs_remainder[ ] and dec_abs_level[ ]', TRB = 'Truncated Rice binarization process', TBB = 'Truncated binary (TB) binarization process';
  var EGK = 'k-th order Exp-Golomb binarization process', LEGK = 'Limited k-th order Exp-Golomb binarization process', FLB = 'Fixed-length binarization process';
  var ICP = 'Binarization process for intra_chroma_pred_mode', IPI = 'Binarization process for inter_pred_idc', CQP = 'Binarization process for cu_qp_delta_abs';
  var ARB = 'Binarization process for abs_remainder[ ]', DAB = 'Binarization process for dec_abs_level[ ]', PIB = 'Binarization process for palette_idx_idc', MVD = 'Binarization process for abs_mvd_minus2';
  var DFG = 'General', CTXG = 'General', LA = 'Derivation process of ctxInc using left and above syntax elements', MTT = 'Derivation process of ctxInc for the syntax element mtt_split_cu_vertical_flag';
  var LAST = 'Derivation process of ctxInc for the syntax elements last_sig_coeff_x_prefix and last_sig_coeff_y_prefix', CBF = 'Derivation process of ctxInc for the syntax element tu_y_coded_flag';
  var SBC = 'Derivation process of ctxInc for the syntax element sb_coded_flag', LOC = 'Derivation process for the variables locNumSig and locSumAbsPass1';
  var SIG = 'Derivation process of ctxInc for the syntax element sig_coeff_flag', GTX = 'Derivation process of ctxInc for the syntax elements par_level_flag and abs_level_gtx_flag';
  var TSS = 'Derivation process of ctxInc for the syntax element coeff_sign_flag for transform skip mode', RUN = 'Derivation process of ctxInc for the syntax element run_copy_flag';
  var ADG = 'General', ADD = 'General', STT = 'State transition process', REN = 'Renormalization process in the arithmetic decoding engine';
  var BYP = 'Bypass decoding process for binary decisions', TRM = 'Decoding process for binary decisions before termination';
  var SPS = 'Sequence parameter set RBSP syntax', SPSS = 'Sequence parameter set RBSP semantics', SPSR = 'Sequence parameter set range extension syntax', SPSRS = 'Sequence parameter set range extension semantics';
  var PPS = 'Picture parameter set RBSP syntax', PPSS = 'Picture parameter set RBSP semantics', SH = 'Slice header syntax', SHS = 'Slice header semantics';
  var SD = 'General slice data syntax', SDS = 'General slice data semantics', RC = 'Residual coding syntax', RCS = 'Residual coding semantics';
  var SLR = 'Slice layer RBSP syntax', TRL = 'RBSP slice trailing bits syntax', RTB = 'RBSP trailing bits syntax', BAL = 'Byte alignment syntax', TRLS = 'RBSP slice trailing bits semantics', BALS = 'Byte alignment semantics';
  var AVL = 'Derivation process for neighbouring block availability', TILE = 'CTB raster scanning, tile scanning, and subpicture scanning processes', SCAN = 'Up-right diagonal scan order array initialization process';
  var A41 = 'General tier and level limits', NALS = 'General NAL unit semantics';

  function bn(s) { return String(s).replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ''); }

  // vt-se — Table 127(이진화) · Table 132(bin별 ctxInc) · Table 51(문맥 표·initType 범위)을 구문 요소마다 한 줄로.
  var seRows = TB.T127.map(function (r, k) {
    var name = bn(r[1]);
    var c132 = TB.T132.filter(function (x) { return bn(x[0]) === name; });
    var c51 = TB.T51.filter(function (x) { return x[1].split(/,\s*/).map(bn).indexOf(name) >= 0; })[0];
    function binsTxt(x) {
      var b = x[2], same = b.every(function (v) { return v === b[0]; });
      var t = same ? (b[0] === 'na' ? 'na' : '모두 ' + b[0]) : b.map(function (v, i) { return (i === 5 ? '≥5' : String(i)) + ': ' + v; }).filter(function (s) { return !/: na$/.test(s); }).join(' · ');
      return (x[1] ? '(' + x[1] + ') ' : '') + t;
    }
    var o = { cells: ['`' + r[1] + '`', r[2] + (r[3] && r[3] !== '-' ? ' — ' + r[3] : ''), c132.map(binsTxt).join(' / ') || '—',
      c51 ? 'Table ' + c51[2] + ' · ' + c51[3].map(function (s) { return s || '—'; }).join(' | ') : '— (문맥 없음)'] };
    if (k === 0) { o.refs = [['9.3.3.1', BG, 37835, 'Table 127'], ['9.3.4.2.1', CTXG, 38905, 'Table 132'], ['9.3.2.2', ICV, 31061, 'Table 51']]; }
    return o;
  });

  window.CARD = {
    stage: 'entropy',
    codecLabel: 'VVC',
    docLabel: 'JVET-AN2001-v2 (H.266/VVC 규격 본문 초안, 2025-12-15)',
    docOrg: 'JVET',
    docs: {
      ecm: { label: 'ECM', role: 'ECM 절', title: 'JVET-AP2025-v1 (Algorithm description of Enhanced Compression Model 20, 2026-06-19)', org: 'JVET' }
    },

    overview: {
      lead: '엔트로피 복호는 9절의 파싱 과정이다. 구문 표의 서술자가 ue(v)·se(v)면 0차 Exp-Golomb(9.2)으로, ae(v)면 CABAC(9.3)로 읽고, u(n)·f(n)·i(n)·b(8)은 read_bits( n )로 바로 읽는다(7.2). CABAC는 CTU를 시작할 때의 초기화(9.3.2), 구문 요소마다의 이진화(9.3.3), bin마다의 문맥 선택과 산술 복호(9.3.4)로 이뤄진다. 위 차례 그림이 ae(v) 구문 요소 하나를 읽는 흐름이고, 그 밑에 툴을 여덟 묶음으로, 맨 아래에 엔트로피 복호를 고르는 구문이 놓인 자리를 갈래 나무로 정리했다. 툴 칸마다 앵커(`#t-ctxinit`처럼)가 있다. 종속 양자화의 상태 전이와 부호 숨김은 역양자화 카드, 변환 생략을 켜는 조건은 역변환 카드에 있다.',
      tree: {
        id: 'ov-tree', title: '구문 갈래 — 파라미터 집합에서 계수 구문까지',
        lead: 'SPS가 WPP·엔트리 포인트와 Rice 확장을, PPS가 `sh_cabac_init_flag`를 둘지를, 슬라이스 헤더가 초기화 표 고르기·SliceQpY·잔차 구문의 갈래·엔트리 포인트를 싣는다. 슬라이스 데이터는 슬라이스·타일·WPP 행의 마지막 CTU 뒤에 끝 bit를 읽고, 잔차는 `residual_coding( )` 또는 `residual_ts_coding( )`이다.',
        nodes: [
          { cond: 'SPS', what: '`sps_entropy_coding_sync_enabled_flag` · `sps_entry_point_offsets_present_flag`', to: 't-wpp', toLabel: 'WPP 보기', kids: [
            { cond: '`sps_range_extension( )`', what: '`sps_extended_precision_flag` · (변환 생략이 켜졌으면) `sps_ts_residual_coding_rice_present_in_sh_flag` · `sps_rrc_rice_extension_flag` · `sps_persistent_rice_adaptation_enabled_flag` · `sps_reverse_last_sig_coeff_enabled_flag`', to: 't-rice', toLabel: 'Rice 보기' }
          ] },
          { cond: 'PPS', what: '`pps_cabac_init_present_flag` · `pps_init_qp_minus26`', to: 't-inittype', toLabel: 'initType 보기' },
          { cond: '슬라이스 헤더', what: '(I가 아니고 `pps_cabac_init_present_flag`면) `sh_cabac_init_flag` · `sh_qp_delta` → SliceQpY(`pps_qp_delta_info_in_ph_flag` 0일 때) · `sh_dep_quant_used_flag` · `sh_sign_data_hiding_used_flag` · `sh_ts_residual_coding_disabled_flag` · `sh_ts_residual_coding_rice_idx_minus1` · `sh_reverse_last_sig_coeff_flag` · 끝에 늘 `byte_alignment( )`', to: 't-ctxinit', toLabel: '초기화 보기', kids: [
            { cond: 'NumEntryPoints > 0', what: '`sh_entry_offset_len_minus1` · `sh_entry_point_offset_minus1`[ i ]', to: 't-entry', toLabel: '엔트리 포인트 보기' }
          ] },
          { cond: '`slice_data( )`', what: 'CTU마다 `coding_tree_unit( )`, 마지막 CTU 뒤에 `end_of_slice_one_bit` | `end_of_tile_one_bit` + `byte_alignment( )` | (WPP) `end_of_subset_one_bit` + `byte_alignment( )`', to: 't-endbits', toLabel: '끝 bit 보기', kids: [
            { cond: '`residual_coding( )`', what: '`last_sig_coeff_x_prefix`·`_y_prefix`·`_suffix` · `sb_coded_flag` · `sig_coeff_flag` · `abs_level_gtx_flag` · `par_level_flag` · `abs_remainder` · `dec_abs_level` · `coeff_sign_flag`', to: 't-passes', toLabel: '패스 보기' },
            { cond: '`residual_ts_coding( )`', what: '변환 생략 블록이고 `sh_ts_residual_coding_disabled_flag` = 0일 때 — 정방향 스캔, 부호가 첫 패스 안', to: 't-tsres', toLabel: '변환 생략 구문 보기' }
          ] },
          { cond: '`slice_layer_rbsp( )`', what: '`slice_header( )` · `slice_data( )` · `rbsp_slice_trailing_bits( )` → `rbsp_trailing_bits( )` · `rbsp_cabac_zero_word`', to: 't-trailing', toLabel: '끝맺음 보기' }
        ],
        refs: [['7.3.2.4', SPS, 3050, 'sps_entropy_coding_sync_enabled_flag'], ['7.3.2.4', SPS, 3054, 'sps_entry_point_offsets_present_flag'], ['7.3.2.22', SPSR, 5434, 'sps_ts_residual_coding_rice_present_in_sh_flag'],
          ['7.3.2.5', PPS, 4121, 'pps_cabac_init_present_flag'], ['7.3.7', SH, 5964, 'sh_cabac_init_flag'], ['7.3.7', SH, 6169, 'sh_reverse_last_sig_coeff_flag'], ['7.3.7', SH, 6197, 'sh_entry_offset_len_minus1'],
          ['7.3.11.1', SD, 6595, 'end_of_slice_one_bit'], ['7.3.11.11', RC, 9254, 'last_sig_coeff_x_prefix'], ['7.3.2.15', TRL, 5180, 'rbsp_cabac_zero_word']]
      },
      groups: [
        { id: 'g-desc', name: '서술자와 CABAC 밖 파싱', ko: '7.2 · 9.2', tools: [
          { id: 't-descr', name: '서술자', ko: 'ae(v) · b(8) · f(n) · i(n) · se(v) · u(n) · ue(v)',
            text: '구문 표의 서술자가 파싱 방법을 정한다. u(n)은 n비트 부호 없는 정수(MSB 먼저), i(n)은 n비트 2의 보수 정수, f(n)은 정해진 비트 패턴, b(8)은 한 바이트이고 넷 다 read_bits( n )의 값이다 — n이 "v"면 길이가 다른 구문 요소 값에 따라 바뀐다. ue(v)·se(v)는 0차 Exp-Golomb(9.2), ae(v)는 CABAC(9.3)로 읽는다. read_bits( n )은 다음 n비트를 읽고 비트 위치를 n만큼 옮기며, n이 0이면 0을 돌려주고 옮기지 않는다. 9절의 파싱 과정은 서술자가 ue(v)·se(v)·ae(v)일 때 불린다.',
            links: [{ href: '#fig-bin', label: '계산기 →' }],
            refs: [['7.2', DESC, 2350, 'read_bits( n )'], ['7.2', DESC, 2354, 'ae(v)'], ['7.2', DESC, 2356, 'b(8)'], ['7.2', DESC, 2360, 'f(n)'], ['7.2', DESC, 2362, 'i(n)'],
              ['7.2', DESC, 2364, 'se(v)'], ['7.2', DESC, 2366, 'u(n)'], ['7.2', DESC, 2368, 'ue(v)'], ['9.1', P91, 30868, 'ae(v)']] },
          { id: 't-expg', name: 'ue(v) · se(v) — 0차 Exp-Golomb', ko: 'leadingZeroBits · codeNum',
            text: '처음 1이 나올 때까지 비트를 읽어 앞선 0의 수 leadingZeroBits를 세고(식 1520), codeNum = ( 2^leadingZeroBits − 1 ) × 2^k + read_bits( leadingZeroBits + k )다(식 1521, ue·se는 k = 0). 그래서 비트열은 "0이 L개, 1, 뒤 L비트" 꼴이고 codeNum은 2^L − 1..2^( L + 1 ) − 2 범위다(Table 48). ue(v)는 codeNum이 곧 값이고, se(v)는 codeNum k를 (−1)^( k + 1 ) × Ceil( k ÷ 2 )로 바꾼다 — 같은 크기면 양수가 작은 codeNum을 받는다(Table 50: 0, 1, −1, 2, −2, …).',
            links: [{ href: '#fig-bin', label: '계산기 →' }],
            refs: [['9.2.1', EGG, 30882, 'leadingZeroBits'], ['9.2.1', EGG, 30883, '(1520)'], ['9.2.1', EGG, 30888, '(1521)'], ['9.2.1', EGG, 30894, 'Table 48'], ['9.2.1', EGG, 30909, 'Table 49'],
              ['9.2.1', EGG, 30927, 'ue(v)'], ['9.2.2', EGS, 30937, 'lower codeNum'], ['9.2.2', EGS, 30950, 'Ceil( k ÷ 2 )']] },
          { id: 't-bitfuncs', name: '비트 위치를 보는 함수', ko: 'byte_aligned( ) · more_rbsp_data( ) · next_bits( )',
            text: 'byte_aligned( )는 지금 위치가 비트스트림 첫 비트에서 8의 배수 자리면 TRUE다. more_rbsp_data( )는 RBSP 안의 마지막 1(rbsp_stop_one_bit)을 찾아 그 앞에 데이터가 더 있으면 TRUE다. next_bits( n )은 비트 위치를 옮기지 않고 다음 n비트를 보여 준다. `byte_alignment( )`와 `rbsp_trailing_bits( )`는 1 하나(`byte_alignment_bit_equal_to_one`·`rbsp_stop_one_bit`)를 넣은 뒤 byte_aligned( )가 참이 될 때까지 0을 채운다.',
            refs: [['7.2', DESC, 2308, 'byte-aligned position'], ['7.2', DESC, 2328, 'rbsp_stop_one_bit'], ['7.2', DESC, 2342, 'next_bits( n )'], ['7.3.2.17', BAL, 5199, 'byte_aligned']] }
        ] },
        { id: 'g-flow', name: 'CABAC 파싱의 차례', ko: '9.3.1 · 9.3.4.1 · 9.3.4.2.1', tools: [
          { id: 't-cabac', name: '요청에서 값까지', ko: '9.3.1 · 9.3.4.1',
            text: '구문 요소를 요청받으면 그 이진화(9.3.3)를 정하고, bin을 하나씩 복호한다. binIdx는 0부터 하나씩 늘고, bin마다 ① ctxTable·ctxIdx·bypassFlag 유도(9.3.4.2), ② 산술 복호(9.3.4.3)의 두 단계를 차례로 밟는다. bin을 하나 얻을 때마다 지금까지의 bin 문자열을 이진화의 모든 bin 문자열과 비교해, 같은 것이 있으면 그 값이 구문 요소 값이고 없으면 다음 bin을 읽는다. 초기화는 CTU 구문을 시작할 때 조건에 따라 앞서 불리고(9.3.2), CTU 구문을 마칠 때 WPP 저장이 뒤따를 수 있다.',
            links: [{ href: '#fig-flow', label: '차례 그림 →' }],
            refs: [['9.3.1', CG, 30960, '9.3.2'], ['9.3.1', CG, 30970, '9.3.3'], ['9.3.1', CG, 30972, '9.3.4'], ['9.3.4.1', DFG, 38883, 'compared'], ['9.3.4.1', DFG, 38889, 'binIdx'],
              ['9.3.4.1', DFG, 38893, '9.3.4.2'], ['9.3.4.1', DFG, 38895, '9.3.4.3']] },
          { id: 't-ctxidx', name: 'ctxTable · ctxIdx · bypassFlag', ko: 'Table 132 · Table 51',
            text: 'Table 132에서 그 구문 요소의 binIdx 칸을 본다. 칸이 "bypass"·"terminate"·"na"가 아니면 문맥 bin이다 — ctxTable은 Table 51이 정하고, ctxInc는 칸의 값(값이 여럿이면 괄호 안 절이 고름), ctxIdxOffset은 지금 initType에서 그 구문 요소의 가장 작은 ctxIdx(Table 51)이며, ctxIdx = ctxInc + ctxIdxOffset, bypassFlag = 0이다. "bypass"면 ctxTable = ctxIdx = 0, bypassFlag = 1, "terminate"면 셋 다 0이고, "na"인 binIdx는 그 구문 요소에 나오지 않는다. 각 구문 요소의 칸은 아래 표에 모았다.',
            links: [{ href: '#vt-se', label: '구문 요소 표 →' }, { href: '#fig-init', label: '초기화 계산기 →' }],
            refs: [['9.3.4.2.1', CTXG, 38907, 'DecodeDecision'], ['9.3.4.2.1', CTXG, 38909, 'Table 51'], ['9.3.4.2.1', CTXG, 38911, 'ctxInc'], ['9.3.4.2.1', CTXG, 38913, 'ctxIdxOffset'],
              ['9.3.4.2.1', CTXG, 38915, 'sum of ctxInc and ctxIdxOffset'], ['9.3.4.2.1', CTXG, 38925, 'bypassFlag is set equal to 1'], ['9.3.4.2.1', CTXG, 38933, 'bypassFlag is set equal to 0'], ['9.3.4.2.1', CTXG, 38935, 'do not occur']] },
          { id: 't-decodebin', name: 'DecodeBin의 세 갈래', ko: 'DecodeDecision · DecodeBypass · DecodeTerminate',
            text: 'DecodeBin( ctxTable, ctxIdx, bypassFlag )은 bypassFlag가 1이면 DecodeBypass, bypassFlag 0이고 ctxTable·ctxIdx가 모두 0이면 DecodeTerminate, 그 밖이면 DecodeDecision을 부른다. 규격 NOTE는 엔진의 성질 셋을 적는다: 확률 추정은 지수적으로 잊는 추정기 두 개의 평균으로 하고, 구간 폭과 확률은 정밀도를 줄여 곱셈을 가볍게 하며, 거의 고른 분포의 bin은 따로 단순한 bypass 과정을 쓴다.',
            links: [{ href: '#fig-engine', label: '스텝 실행기 →' }],
            refs: [['9.3.4.3.1', ADG, 40462, 'DecodeBin'], ['9.3.4.3.1', ADG, 40464, 'DecodeBypass'], ['9.3.4.3.1', ADG, 40466, 'DecodeTerminate'], ['9.3.4.3.1', ADG, 40468, 'DecodeDecision'],
              ['9.3.4.3.1', ADG, 40476, 'two exponential decay estimators'], ['9.3.4.3.1', ADG, 40478, 'reduced-precision'], ['9.3.4.3.1', ADG, 40480, 'bypass']] }
        ] },
        { id: 'g-init', name: '초기화', ko: '9.3.2', tools: [
          { id: 't-initwhen', name: '언제 초기화하나', ko: '9.3.1 · 9.3.2.1',
            text: 'CTU 구문(7.3.11.2)을 시작할 때 그 CTU가 슬라이스의 첫 CTU이거나, 타일의 첫 CTU이거나, `sps_entropy_coding_sync_enabled_flag`가 1이고 타일 안 CTU 행의 첫 CTU면 초기화 과정(9.3.2)을 부른다. 그 안에서 슬라이스·타일의 첫 CTU는 문맥 변수를 9.3.2.2로 초기화하고 PredictorPaletteSize를 0으로 하며, 그 밖(WPP 행의 첫 CTU)은 위 CTU에서 동기화하거나 초기화한다. 어느 경우든 산술 복호 엔진 레지스터는 9.3.2.5로 다시 시작한다.',
            links: [{ href: '#fig-wpp', label: '자리 그림 →' }],
            refs: [['9.3.1', CG, 30960, 'initialization process'], ['9.3.1', CG, 30962, 'first CTU in a slice'], ['9.3.1', CG, 30964, 'first CTU in a tile'], ['9.3.1', CG, 30966, 'CTU row of a tile'],
              ['9.3.2.1', IG, 31004, 'first CTU in a slice or tile'], ['9.3.2.1', IG, 31006, 'CtbToTileColBd'], ['9.3.2.1', IG, 31024, '9.3.2.5']] },
          { id: 't-ctxinit', name: 'initValue에서 두 확률 상태로', ko: '식 1524 ~ 1527',
            text: '문맥 변수마다 6비트 initValue(Table 52 ~ 126)를 slopeIdx = initValue >> 3, offsetIdx = initValue & 7로 나누고(식 1524), m = slopeIdx − 4, n = ( offsetIdx × 18 ) + 1로 바꾼다(식 1525). preCtxState = Clip3( 1, 127, ( ( m × ( Clip3( 0, 63, SliceQpY ) − 16 ) ) >> 1 ) + n )이고(식 1526), pStateIdx0 = preCtxState << 3, pStateIdx1 = preCtxState << 7이다(식 1527) — 두 상태가 같은 확률에서 출발한다. m이 QP에 따른 기울기라 같은 문맥도 QP가 바뀌면 시작 확률이 달라진다. SliceQpY는 식 140의 값이다.',
            links: [{ href: '#fig-init', label: '계산기 →' }, { href: 'quant.html#t-sliceqp', label: '역양자화 카드 — 슬라이스 QP →' }],
            refs: [['9.3.2.2', ICV, 31038, 'initValue'], ['9.3.2.2', ICV, 31043, '(1524)'], ['9.3.2.2', ICV, 31048, '(1525)'], ['9.3.2.2', ICV, 31050, 'Equation 140'],
              ['9.3.2.2', ICV, 31052, '(1526)'], ['9.3.2.2', ICV, 31057, '(1527)'], ['7.4.8', SHS, 13550, '(140)']] },
          { id: 't-inittype', name: 'initType과 `sh_cabac_init_flag`', ko: '식 1528 · Table 51',
            text: 'I 슬라이스는 initType 0이다. P 슬라이스는 `sh_cabac_init_flag`가 0이면 1, 1이면 2이고, B 슬라이스는 거꾸로 0이면 2, 1이면 1이다(식 1528) — 이 플래그가 P·B의 표를 맞바꾼다. `sh_cabac_init_flag`는 I가 아닌 슬라이스에서 `pps_cabac_init_present_flag`가 1일 때만 읽고, 없으면 0이다. Table 51은 구문 요소마다 initType 0·1·2의 ctxIdx 범위를 적는데, 인터 구문 요소(`non_inter_flag`, `pred_mode_flag`, `inter_pred_idc` 등)는 initType 0 칸이 비어 있다.',
            links: [{ href: '#fig-init', label: '계산기 →' }, { href: '#vt-se', label: '구문 요소 표 →' }],
            refs: [['9.3.2.2', ICV, 31061, 'initType'], ['9.3.2.2', ICV, 31066, '(1528)'], ['7.3.7', SH, 5956, 'sh_slice_type'], ['7.3.7', SH, 5960, 'pps_cabac_init_present_flag'],
              ['7.4.3.5', PPSS, 11841, 'pps_cabac_init_present_flag'], ['7.4.8', SHS, 13520, 'inferred to be equal to 0']] },
          { id: 't-wpp', name: 'WPP — 저장과 동기화', ko: 'TableStateIdx0Wpp · TableStateIdx1Wpp',
            text: '`sps_entropy_coding_sync_enabled_flag`가 1이면, CTU 구문을 마칠 때 CtbAddrX가 CtbToTileColBd[ CtbAddrX ](그 CTU가 든 타일의 왼쪽 경계 열)와 같으면 — 타일 안 CTU 행의 첫 CTU면 — 모든 문맥 변수의 pStateIdx0·pStateIdx1을 TableStateIdx0Wpp·TableStateIdx1Wpp에 저장한다(9.3.2.3). 다음 행의 첫 CTU는 위 이웃 T = ( x0, y0 − CtbSizeY )의 쓸 수 있음을 6.4.4로 보고, 쓸 수 있으면 저장된 값으로 동기화하고(9.3.2.4) 아니면 9.3.2.2로 초기화한다. 그래서 각 행은 바로 위 CTU 하나만 끝나면 시작할 수 있다. 6.4.4는 WPP일 때 오른쪽 CTU 열의 이웃을 쓸 수 없게 한다. `sps_palette_enabled_flag`면 팔레트 예측자도 같은 자리에서 저장·동기화한다(9.3.2.6·9.3.2.7).',
            links: [{ href: '#fig-wpp', label: '자리 그림 →' }],
            refs: [['9.3.1', CG, 30976, 'TableStateIdx0Wpp'], ['9.3.2.3', STO, 37775, 'TableStateIdx0Wpp'], ['6.5.1', TILE, 2037, 'left tile column boundary'], ['9.3.2.1', IG, 31010, '(1523)'],
              ['9.3.2.1', IG, 31012, 'availableFlagT'], ['9.3.2.1', IG, 31018, '9.3.2.4'], ['9.3.2.1', IG, 31022, '9.3.2.2'], ['9.3.2.4', SYN, 37793, 'TableStateIdx1Wpp'],
              ['6.4.4', AVL, 1975, 'sps_entropy_coding_sync_enabled_flag'], ['7.4.3.4', SPSS, 11292, 'sps_entropy_coding_sync_enabled_flag'], ['9.3.1', CG, 30980, 'palette predictor']] },
          { id: 't-engineinit', name: '엔진 레지스터', ko: 'ivlCurrRange · ivlOffset',
            text: '산술 복호 엔진의 상태는 ivlCurrRange와 ivlOffset이다. 초기화 때 ivlCurrRange = 510, ivlOffset = read_bits( 9 )(9비트 부호 없는 정수)이고, 비트스트림은 ivlOffset이 510·511이 되는 데이터를 담으면 안 된다. 규격은 16비트 레지스터로 적지만 NOTE는 DecodeDecision·DecodeTerminate에 9비트, DecodeBypass의 ivlOffset에 10비트가 최소라고 적는다.',
            links: [{ href: '#fig-engine', label: '스텝 실행기 →' }],
            refs: [['9.3.2.5', IAE, 37799, 'read_bits( 9 )'], ['9.3.2.5', IAE, 37801, '510 or 511'], ['9.3.2.5', IAE, 37803, '10 bits']] },
          { id: 't-statcoeff', name: 'StatCoeff — 앞 TU의 통계', ko: '`sps_persistent_rice_adaptation_enabled_flag`',
            text: '초기화 과정은 StatCoeff[ i ](i = 0..2, 성분마다)를 `sps_persistent_rice_adaptation_enabled_flag` ? 2 × Floor( Log2( BitDepth − 10 ) : 0으로 정한다(식 1522 — 규격 글자 그대로이며 닫는 괄호가 하나 모자람). BitDepth가 10 이하면 `sps_range_extension_flag`가 0이어야 하므로 이 플래그는 없고 0으로 추론된다. 저장·동기화(9.3.2.3·9.3.2.4)는 pStateIdx0·1만 다룬다. `residual_coding( )`은 시작할 때 HistValue = 1 << StatCoeff[ cIdx ]를 정해(플래그 0이면 0) Rice 파라미터의 이웃 합에서 블록 밖 이웃 자리를 채우고, 그 TU에서 처음 나온 0이 아닌 `abs_remainder`로 StatCoeff[ cIdx ] = ( StatCoeff[ cIdx ] + Floor( Log2( 값 ) ) + 2 ) >> 1, `dec_abs_level`이면 ( StatCoeff[ cIdx ] + Floor( Log2( 값 ) ) ) >> 1로 한 번 고친다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['9.3.2.1', IG, 31002, '(1522)'], ['7.4.3.4', SPSS, 11659, 'sps_range_extension_flag shall be equal to 0'], ['7.4.3.22', SPSRS, 12863, 'inferred to be equal to 0'], ['7.3.11.11', RC, 9339, 'HistValue'], ['7.3.11.11', RC, 9344, 'updateHist'], ['7.3.11.11', RC, 9623, 'StatCoeff'], ['7.3.11.11', RC, 9624, '+ 2'],
              ['7.3.11.11', RC, 9678, 'dec_abs_level'], ['7.4.3.22', SPSRS, 12863, 'sps_persistent_rice_adaptation_enabled_flag']] }
        ] },
        { id: 'g-bin', name: '이진화', ko: '9.3.3', tools: [
          { id: 't-fl', name: '고정 길이 (FL)', ko: '9.3.3.7',
            text: 'fixedLength = Ceil( Log2( cMax + 1 ) )비트의 부호 없는 이진수이고, binIdx 0이 MSB다. 플래그는 모두 FL( cMax = 1 )이라 bin 하나다. `sao_band_position`(cMax 31), `mmvd_direction_idx`(cMax 3), `merge_gpm_partition_idx`(cMax 63)처럼 값이 고르게 쓰일 만한 구문 요소도 FL이고 대개 모든 bin이 bypass다.',
            links: [{ href: '#fig-bin', label: '계산기 →' }],
            refs: [['9.3.3.7', FLB, 38679, 'fixedLength'], ['9.3.3.1', BG, 37837, 'fixed-length'], ['9.3.3.1', BG, 37945, 'sao_band_position'], ['9.3.3.1', BG, 38279, 'merge_gpm_partition_idx']] },
          { id: 't-tr', name: 'Truncated Rice (TR)', ko: '9.3.3.3 · cMax · cRiceParam',
            text: 'prefixVal = symbolVal >> cRiceParam(식 1538)을 단항으로 적는다: prefixVal < cMax >> cRiceParam이면 1이 prefixVal개 뒤에 0, 아니면 1이 cMax >> cRiceParam개(끝의 0이 없음 — 잘림). cMax > symbolVal이고 cRiceParam > 0이면 뒤에 suffixVal = symbolVal − ( prefixVal << cRiceParam )(식 1539)를 FL( cMax = ( 1 << cRiceParam ) − 1 )로 붙인다. cRiceParam = 0이면 잘린 단항이고, 그때 cMax는 그 구문 요소가 가질 수 있는 가장 큰 값이다(NOTE). 참조 인덱스·merge 인덱스·`intra_luma_mpm_idx`·`last_sig_coeff_x_prefix` 등이 cRiceParam 0의 TR이다.',
            links: [{ href: '#fig-bin', label: '계산기 →' }],
            refs: [['9.3.3.3', TRB, 38500, '(1538)'], ['9.3.3.3', TRB, 38504, 'prefixVal'], ['9.3.3.3', TRB, 38506, 'all bins being equal to 1'], ['9.3.3.3', TRB, 38602, 'cRiceParam is greater than 0'],
              ['9.3.3.3', TRB, 38606, '(1539)'], ['9.3.3.3', TRB, 38608, '9.3.3.7'], ['9.3.3.3', TRB, 38610, 'truncated unary'], ['9.3.3.3', TRB, 38508, 'Table 129']] },
          { id: 't-tb', name: 'Truncated binary (TB)', ko: '9.3.3.4',
            text: 'n = cMax + 1, k = Floor( Log2( n ) ), u = ( 1 << ( k + 1 ) ) − n로 두고(식 1540), 값이 u보다 작으면 k비트 FL, 아니면 ( 값 + u )를 k + 1비트 FL로 적는다. n이 2의 거듭제곱이 아닐 때 앞 u개 값이 한 비트 짧다. `intra_luma_mpm_remainder`(cMax 60), `intra_mip_mode`, ALF 필터 인덱스, `palette_idx_idc`가 TB다.',
            links: [{ href: '#fig-bin', label: '계산기 →' }],
            refs: [['9.3.3.4', TBB, 38617, '(1540)'], ['9.3.3.4', TBB, 38620, 'synVal is less than u'], ['9.3.3.4', TBB, 38622, 'synVal + u'], ['9.3.3.1', BG, 38067, 'intra_luma_mpm_remainder']] },
          { id: 't-egk', name: 'k차 Exp-Golomb (EGk)', ko: '9.3.3.5',
            text: '식 1541: absV ≥ 2^k이면 1을 넣고 absV에서 2^k를 빼고 k를 1 늘리기를 되풀이하다가, 작아지면 0을 넣고 absV의 아래 k비트를 MSB부터 넣는다. 9.2의 Exp-Golomb과 단항 부분의 1과 0이 반대다(NOTE) — 9.2는 0을 세다가 1에서 멈추고, 9.3.3.5는 1을 넣다가 0에서 멈춘다. `palette_predictor_run`·`num_signalled_palette_entries`가 EG0, `palette_escape_val`이 EG5, `cu_qp_delta_abs`의 뒤가 EG0이다.',
            links: [{ href: '#fig-bin', label: '계산기 →' }],
            refs: [['9.3.3.5', EGK, 38640, '(1541)'], ['9.3.3.5', EGK, 38647, 'reverse meaning'], ['9.3.3.1', BG, 38193, 'palette_predictor_run'], ['9.3.3.1', BG, 38233, 'palette_escape_val']] },
          { id: 't-legk', name: '제한 k차 Exp-Golomb', ko: '9.3.3.6 · maxPreExtLen · truncSuffixLen',
            text: 'codeValue = symbolVal >> k로 두고, preExtLen < maxPreExtLen이고 codeValue > ( 2 << preExtLen ) − 2인 동안 1을 넣으며 preExtLen을 늘린다. preExtLen이 maxPreExtLen에 닿으면 뒤 길이 escapeLength = truncSuffixLen이고 0을 넣지 않으며, 아니면 escapeLength = preExtLen + k이고 0을 넣는다. 그다음 symbolVal − ( ( ( 1 << preExtLen ) − 1 ) << k )의 아래 escapeLength비트를 넣는다(식 1542). 앞 길이에 상한이 있어 bin 수가 묶인다. `abs_mvd_minus2`(k 1, 15, 17)와 `abs_remainder`·`dec_abs_level`의 뒤가 이 꼴이다.',
            links: [{ href: '#fig-bin', label: '계산기 →' }],
            refs: [['9.3.3.6', LEGK, 38651, 'maxPreExtLen'], ['9.3.3.6', LEGK, 38657, 'codeValue'], ['9.3.3.6', LEGK, 38663, '(1542)'], ['9.3.3.6', LEGK, 38669, 'preExtLen']] },
          { id: 't-binspecial', name: '전용 이진화', ko: '9.3.3.8 ~ 9.3.3.14',
            text: '`intra_chroma_pred_mode`는 Table 130(4 → 0, 0..3 → 100..111). `inter_pred_idc`는 Table 131 — cbWidth + cbHeight > 12면 PRED_L0 00, PRED_L1 01, PRED_BI 1이고, 합이 12(8×4·4×8)면 PRED_L0 0, PRED_L1 1이고 PRED_BI는 없다. `cu_qp_delta_abs`는 앞 TR( Min( 값, 5 ), cMax 5 )에 앞 값이 4보다 크면 뒤 EG0( 값 − 5 )를 붙인다. `abs_mvd_minus2`는 제한 EGk( k = 1, maxPreExtLen = 15, truncSuffixLen = 17 )이고, 2^17 − 3 이하에서는 EG1과 같으며 가장 큰 값 2^17 − 2는 1 16개 + 0 16개다(NOTE). `palette_idx_idc`는 TB이고 cMax가 블록의 첫 호출이면 MaxPaletteIndex, 그 뒤는 MaxPaletteIndex − 1이다.',
            links: [{ href: '#fig-bin', label: '계산기 →' }],
            refs: [['9.3.3.8', ICP, 38689, 'Table 130'], ['9.3.3.9', IPI, 38707, 'Table 131'], ['9.3.3.10', CQP, 38761, '(1543)'], ['9.3.3.10', CQP, 38771, 'order k set equal to 0'],
              ['9.3.3.14', MVD, 38871, 'maxPreExtLen set equal to 15'], ['9.3.3.14', MVD, 38873, 'EG1'], ['9.3.3.13', PIB, 38859, 'MaxPaletteIndex'], ['9.3.3.13', PIB, 38861, 'minus 1']] },
          { id: 't-bintable', name: '어느 구문 요소가 어느 이진화', ko: 'Table 127',
            text: 'Table 127이 구문 요소마다 이진화와 입력을 정한다. 플래그는 FL( cMax 1 ), 인덱스류는 TR( cRiceParam 0 )이며 cMax가 그 순간의 최댓값(예: `ref_idx_l0`는 NumRefIdxActive[ 0 ] − 1, `merge_idx`는 ( IBC가 아니면 MaxNumMergeCand, IBC면 MaxNumIbcMergeCand ) − 1, `bcw_idx`는 NoBackwardPredFlag ? 4 : 2)이라 그 밖의 값에는 bin을 쓰지 않는다. `abs_remainder`·`dec_abs_level`·`cu_qp_delta_abs`·`abs_mvd_minus2`·`intra_chroma_pred_mode`·`inter_pred_idc`·`palette_idx_idc`는 전용 절을 가리킨다.',
            links: [{ href: '#vt-se', label: '구문 요소 표 →' }],
            refs: [['9.3.3.1', BG, 37835, 'Table 127'], ['9.3.3.1', BG, 38124, 'NumRefIdxActive'], ['9.3.3.1', BG, 38296, 'MaxNumMergeCand'], ['9.3.3.1', BG, 38154, 'NoBackwardPredFlag'], ['9.3.3.1', BG, 38408, '9.3.3.11']] }
        ] },
        { id: 'g-ctx', name: '문맥 선택', ko: '9.3.4.2', tools: [
          { id: 't-ctx-la', name: '왼쪽·위 이웃으로', ko: '9.3.4.2.2 · Table 133',
            text: '왼쪽 ( x0 − 1, y0 )과 위 ( x0, y0 − 1 )의 쓸 수 있음(6.4.4, checkPredModeY FALSE)을 availableL·availableA로 얻고, Table 133의 condL·condA를 본다. `alf_ctb_flag`·`alf_ctb_cc_cb_idc`·`alf_ctb_cc_cr_idc`·`split_qt_flag`·`split_cu_flag`·`cu_skip_flag`·`pred_mode_ibc_flag`·`intra_mip_flag`·`inter_affine_flag`·`merge_subblock_flag`는 ctxInc = ( condL && availableL ) + ( condA && availableA ) + ctxSetIdx × 3(식 1552), `pred_mode_flag`·`non_inter_flag`는 두 조건의 OR(식 1553)다. 예: `split_cu_flag`는 왼쪽 CU가 더 낮은지·위 CU가 더 좁은지와, 허용된 분할 수로 정한 ctxSetIdx(( BT·TT 허용 수 + 2 × QT 허용 − 1 ) / 2)를 쓴다. ALF CTB 플래그는 CTB 단위 이웃이다. 규격 글자: 9.3.4.2.2 첫 문단은 cIdx를 "alf_ctb_cc_cr_idc에 1", "alf_ctb_cc_cr_idc에 2"로 두 번 모두 cr로 적는다.',
            links: [{ href: '#vt-la', label: 'Table 133 →' }],
            refs: [['9.3.4.2.2', LA, 40005, 'cIdx equal to 1'], ['9.3.4.2.2', LA, 40013, 'availableL'], ['9.3.4.2.2', LA, 40015, 'availableA'], ['9.3.4.2.2', LA, 40021, '(1552)'], ['9.3.4.2.2', LA, 40025, '(1553)'],
              ['9.3.4.2.2', LA, 40027, 'Table 133'], ['9.3.4.2.2', LA, 40005, 'ctbLx']] },
          { id: 't-ctx-mtt', name: '`mtt_split_cu_vertical_flag`', ko: '9.3.4.2.3',
            text: '세로 분할 허용 수(BT + TT)가 가로보다 크면 ctxInc 4, 작으면 3이다. 같으면 dA = cbWidth / 위 CU 폭(없으면 1), dL = cbHeight / 왼쪽 CU 높이(없으면 1)를 구해(식 1554·1555), dA = dL이거나 이웃 하나라도 없으면 0, dA < dL이면 1, 그 밖은 2다. `mtt_split_cu_binary_flag`는 ( 2 × `mtt_split_cu_vertical_flag` ) + ( mttDepth <= 1 ? 1 : 0 )이다(Table 132).',
            refs: [['9.3.4.2.3', MTT, 40137, 'ctxInc is set equal to 4'], ['9.3.4.2.3', MTT, 40139, 'ctxInc is set equal to 3'], ['9.3.4.2.3', MTT, 40145, '(1554)'], ['9.3.4.2.3', MTT, 40147, '(1555)'],
              ['9.3.4.2.3', MTT, 40153, 'availableA is equal to FALSE'], ['9.3.4.2.3', MTT, 40157, 'dA is less than dL']] },
          { id: 't-ctx-formula', name: 'Table 132 칸 안의 식', ko: '구문 요소 값·블록 크기로',
            text: '여러 구문 요소는 Table 132 칸 안의 식이 ctxInc를 바로 정한다. `inter_pred_idc` bin 0은 ( cbWidth + cbHeight ) > 12 ? 7 − ( ( 1 + Log2( cbWidth ) + Log2( cbHeight ) ) >> 1 ) : 5, bin 1은 5. `intra_mip_flag`는 가로세로 Log2 차가 1보다 크면 3, 아니면 이웃(0·1·2). `regular_merge_flag`는 `cu_skip_flag` ? 0 : 1, `amvr_flag`는 `inter_affine_flag` ? 1 : 0, `cu_sbt_flag`는 cbWidth × cbHeight <= 256이면 1, `cu_sbt_horizontal_flag`는 정사각이면 0 · 폭 < 높이면 1 · 아니면 2, `lfnst_idx` bin 0은 treeType != SINGLE_TREE면 1, `transform_skip_flag`는 cIdx = = 0 ? 0 : 1, `tu_joint_cbcr_residual_flag`는 2 × `tu_cb_coded_flag` + `tu_cr_coded_flag` − 1, `intra_luma_not_planar_flag`는 !`intra_subpartitions_mode_flag`. 인덱스류의 뒤 bin은 대개 bypass다(`merge_idx`는 둘째 bin부터, `ref_idx_l0`는 셋째부터, `cu_qp_delta_abs`는 여섯째부터).',
            links: [{ href: '#vt-se', label: '구문 요소 표 →' }],
            refs: [['9.3.4.2.1', CTXG, 39601, 'cbWidth + cbHeight'], ['9.3.4.2.1', CTXG, 39265, 'Log2( cbHeight )'], ['9.3.4.2.1', CTXG, 39492, 'cu_skip_flag'], ['9.3.4.2.1', CTXG, 39674, 'inter_affine_flag'],
              ['9.3.4.2.1', CTXG, 39724, '256'], ['9.3.4.2.1', CTXG, 39743, 'cbWidth < cbHeight'], ['9.3.4.2.1', CTXG, 39761, 'SINGLE_TREE'], ['9.3.4.2.1', CTXG, 39880, 'cIdx = = 0'],
              ['9.3.4.2.1', CTXG, 39889, 'tu_cr_coded_flag'], ['9.3.4.2.1', CTXG, 39330, 'intra_subpartitions_mode_flag'], ['9.3.4.2.1', CTXG, 39849, 'bypass']] },
          { id: 't-ctx-cbf', name: '부호화 블록 플래그', ko: '`tu_y_coded_flag` · `tu_cb_coded_flag` · `tu_cr_coded_flag`',
            text: '`tu_y_coded_flag`는 BDPCM 루마면 1, ISP가 아니면 0, ISP면 2 + prevTuCbfY다 — prevTuCbfY는 CU의 첫 TU면 0, 아니면 바로 앞 루마 TU의 `tu_y_coded_flag`(식 1558). `tu_cb_coded_flag`는 `intra_bdpcm_chroma_flag` ? 1 : 0, `tu_cr_coded_flag`는 `intra_bdpcm_chroma_flag` ? 2 : `tu_cb_coded_flag`다 — Cb가 있었는지가 Cr의 문맥이 된다.',
            refs: [['9.3.4.2.5', CBF, 40193, 'BdpcmFlag'], ['9.3.4.2.5', CBF, 40195, 'ISP_NO_SPLIT'], ['9.3.4.2.5', CBF, 40201, 'prevTuCbfY'], ['9.3.4.2.5', CBF, 40207, '(1558)'],
              ['9.3.4.2.1', CTXG, 39825, 'intra_bdpcm_chroma_flag'], ['9.3.4.2.1', CTXG, 39835, 'tu_cb_coded_flag']] },
          { id: 't-ctx-run', name: '팔레트 `run_copy_flag`', ko: '9.3.4.2.11 · Table 134',
            text: 'binDist = curPos − PreviousRunPosition − 1을 구하고, Table 134에서 PreviousRunType과 binDist(0·1·2·3·≥4)로 ctxInc를 고른다 — PreviousRunType 0이면 0..4, 1이면 5·6·6·7·7.',
            links: [{ href: '#vt-run', label: 'Table 134 →' }],
            refs: [['9.3.4.2.11', RUN, 40442, 'binDist'], ['9.3.4.2.11', RUN, 40444, 'Table 134'], ['9.3.4.2.11', RUN, 40446, 'Table 134']] }
        ] },
        { id: 'g-res', name: '잔차 계수 구문', ko: '`residual_coding( )` · 7.3.11.11', tools: [
          { id: 't-last', name: '마지막 유효 계수 위치', ko: '`last_sig_coeff_x_prefix` · `_suffix`',
            text: 'Log2ZoTbWidth = Min( log2TbWidth, 5 )(SBT 32×N 루마 등은 4 — 영점화 뒤의 크기)로 두고, 폭이 1보다 크면 `last_sig_coeff_x_prefix`(TR, cMax ( Log2ZoTbWidth << 1 ) − 1)를, prefix가 3보다 크면 `last_sig_coeff_x_suffix`(FL, ( 1 << ( ( prefix >> 1 ) − 1 ) ) − 1, bypass)를 읽는다. prefix가 없으면 LastSignificantCoeffX = prefix, 있으면 ( 1 << ( ( prefix >> 1 ) − 1 ) ) × ( 2 + ( prefix & 1 ) ) + suffix(식 200) — prefix 4·5가 4..5·6..7, 6·7이 8..11·12..15를 가리킨다. prefix의 bin은 문맥 bin이고 ctxInc = ( binIdx >> ctxShift ) + ctxOffset이다: 루마는 ctxOffset = offsetY[ log2TbSize − 1 ]( {0, 0, 3, 6, 10, 15} ), ctxShift = ( log2TbSize + 1 ) >> 2, 크로마는 20과 Clip3( 0, 2, 2^log2TbSize >> 3 )(식 1556·1557, log2TbSize는 Log2FullTbWidth). `sh_reverse_last_sig_coeff_flag`가 1이면 LastSignificantCoeffX = ( 1 << Log2ZoTbWidth ) − 1 − 값이다(식 201). y도 같다.',
            check: '`sh_reverse_last_sig_coeff_flag`의 의미(7.4.8)는 좌표가 ( ( Log2ZoTbWidth << 1 ) − 1, ( Log2ZoTbHeight << 1 ) − 1 )에 대해 적힌다고 하지만 식 201은 ( 1 << Log2ZoTbWidth ) − 1에서 뺀다 — 두 문장이 다르다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['7.3.11.11', RC, 9221, 'Log2ZoTbWidth'], ['7.3.11.11', RC, 9254, 'last_sig_coeff_x_prefix'], ['7.3.11.11', RC, 9266, 'last_sig_coeff_x_prefix'], ['9.3.3.1', BG, 38367, 'last_sig_coeff_x_prefix'],
              ['9.3.3.1', BG, 38377, 'last_sig_coeff_x_suffix'], ['7.4.12.11', RCS, 14969, '(199)'], ['7.4.12.11', RCS, 14973, '(200)'], ['7.4.12.11', RCS, 14978, '(201)'],
              ['9.3.4.2.4', LAST, 40177, '(1556)'], ['9.3.4.2.4', LAST, 40179, 'ctxOffset is set equal to 20'], ['9.3.4.2.4', LAST, 40183, '(1557)'], ['7.4.8', SHS, 13616, 'sh_reverse_last_sig_coeff_flag']] },
          { id: 't-sb', name: '서브블록과 `sb_coded_flag`', ko: '9.3.4.2.6',
            text: '서브블록은 대개 4×4(log2SbW = log2SbH = 2)다. 짧은 변이 4보다 작으면 2×2이고, 넓이가 8보다 크면서(Log2ZoTbWidth + Log2ZoTbHeight > 3) 한 변이 4보다 작으면 그 변을 그대로 두고 넓이 16을 맞춘다(1×16, 2×8 등). 서브블록은 대각 스캔(6.5.2) 차례이고 마지막 유효 계수가 든 서브블록부터 거꾸로 읽는다. 마지막 서브블록과 서브블록 0은 `sb_coded_flag`를 읽지 않고 1로 추론하고, 그 사이 서브블록만 읽는다. 문맥은 오른쪽·아래 서브블록의 `sb_coded_flag` 합 csbfCtx로 고른다 — 루마 Min( csbfCtx, 1 ), 크로마 2 + Min( csbfCtx, 1 )(식 1570·1571). 변환 생략 계수 구문은 왼쪽·위를 보고 4 + csbfCtx다(식 1569).',
            check: '서브블록 크기를 정하는 조건이 7.3.11.11(Log2ZoTbWidth + Log2ZoTbHeight > 3이고 Log2ZoTbWidth 또는 Log2ZoTbHeight가 2보다 작으면 바꿈)과 9.3.4.2.6(Log2ZoTbWidth 또는 Log2ZoTbHeight가 2보다 작고 cIdx가 0이면 바꿈)에서 글자로 다르다. 그런 블록이 실제로 생기는지는 확인하지 않았다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['7.3.11.11', RC, 9286, 'log2SbW'], ['7.3.11.11', RC, 9294, 'Log2ZoTbWidth + Log2ZoTbHeight'], ['7.3.11.11', RC, 9452, 'sb_coded_flag'], ['7.4.12.11', RCS, 15005, '( 0, 0 )'],
              ['9.3.4.2.6', SBC, 40219, '(1559)'], ['9.3.4.2.6', SBC, 40225, 'cIdx is equal to 0'], ['9.3.4.2.6', SBC, 40263, '(1569)'], ['9.3.4.2.6', SBC, 40269, '(1570)'], ['9.3.4.2.6', SBC, 40273, '(1571)'],
              ['6.5.2', SCAN, 2210, '(24)']] },
          { id: 't-passes', name: '패스 순서와 remBinsPass1', ko: 'sig · gt1 · par · gt3 → abs_remainder → dec_abs_level',
            text: '변환 블록마다 문맥 bin 예산 remBinsPass1 = ( ( 1 << ( Log2ZoTbWidth + Log2ZoTbHeight ) ) × 7 ) >> 2(계수당 1.75개)를 둔다. 서브블록마다 첫 패스는 스캔 위치를 거꾸로 돌며 remBinsPass1 ≥ 4인 동안 `sig_coeff_flag`, 그것이 1이면 `abs_level_gtx_flag`[ n ][ 0 ](gt1), 그것이 1이면 `par_level_flag`와 `abs_level_gtx_flag`[ n ][ 1 ](gt3)을 읽고 하나마다 예산을 1 줄인다. AbsLevelPass1 = sig + par + gt1 + 2 × gt3. 둘째 패스는 gt3이 1인 계수의 `abs_remainder`를 읽어 AbsLevel = AbsLevelPass1 + 2 × `abs_remainder`. 첫 패스가 예산으로 멈춘 뒤의 위치는 셋째 패스에서 `dec_abs_level` 하나로 크기 전체를 읽는다 — 이 위치는 문맥 bin이 하나도 없다. 마지막으로 0이 아닌 계수의 `coeff_sign_flag`를 bypass로 읽는다. `sig_coeff_flag`는 마지막 유효 계수 자리와, `sb_coded_flag`를 읽은 서브블록에서 다른 sig가 모두 0일 때의 DC 자리(inferSbDcSigCoeffFlag)에서 읽지 않고 1로 추론한다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }, { href: 'quant.html#t-sdh', label: '역양자화 카드 — 부호 숨김 →' }],
            refs: [['7.3.11.11', RC, 9282, 'remBinsPass1'], ['7.3.11.11', RC, 9488, 'remBinsPass1 >= 4'], ['7.3.11.11', RC, 9500, 'inferSbDcSigCoeffFlag'], ['7.3.11.11', RC, 9505, 'sig_coeff_flag'],
              ['7.3.11.11', RC, 9529, 'abs_level_gtx_flag'], ['7.3.11.11', RC, 9541, 'par_level_flag'], ['7.3.11.11', RC, 9577, 'AbsLevelPass1'], ['7.3.11.11', RC, 9614, 'abs_remainder'],
              ['7.3.11.11', RC, 9644, 'AbsLevelPass1'], ['7.3.11.11', RC, 9668, 'dec_abs_level'], ['7.3.11.11', RC, 9752, 'coeff_sign_flag'], ['7.4.12.11', RCS, 15059, '( j << 1 ) + 1'], ['7.4.12.11', RCS, 15041, 'inferSbDcSigCoeffFlag']] },
          { id: 't-sigctx', name: '`sig_coeff_flag`의 문맥', ko: '9.3.4.2.7 · 9.3.4.2.8',
            text: '오른쪽으로 둘( xC + 1, xC + 2 ), 아래로 둘( yC + 1, yC + 2 ), 오른쪽 아래 하나( xC + 1, yC + 1 )의 다섯 이웃에서(블록 안인 것만) locNumSig = sig 합, locSumAbsPass1 = AbsLevelPass1 합을 구한다(9.3.4.2.7). 거꾸로 스캔이라 이웃은 모두 이미 읽었다. d = xC + yC로 두고 루마는 ctxInc = 12 × Max( 0, QState − 1 ) + Min( ( locSumAbsPass1 + 1 ) >> 1, 3 ) + ( d < 2 ? 8 : ( d < 5 ? 4 : 0 ) )(식 1574), 크로마는 36 + 8 × Max( 0, QState − 1 ) + Min( ( locSumAbsPass1 + 1 ) >> 1, 3 ) + ( d < 2 ? 4 : 0 )(식 1575). QState는 종속 양자화 상태이고 Max( 0, QState − 1 )이 상태 0·1·2·3에서 0·0·1·2라, 상태 0·1이 같은 문맥 집합을 쓰고 2와 3은 각각 따로 쓴다. 변환 생략 구문은 왼쪽·위 두 이웃의 locNumSig로 60 + locNumSig다(식 1573). 규격 글자: 9.3.4.2.7 본문은 배열을 "AbsLevelPass1[ x ][ C ]"로 적고(식 1572 안은 [ xC + 1 ][ yC ] 꼴), 9.3.4.2.8은 이 과정에서 locSumAbsPass1을 얻는다고만 적지만 식 1573은 locNumSig를 쓴다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }, { href: 'quant.html#t-dqparse', label: '역양자화 카드 — 파싱 속 상태 →' }],
            refs: [['9.3.4.2.7', LOC, 40281, 'AbsLevelPass1'], ['9.3.4.2.7', LOC, 40303, '(1572)'], ['9.3.4.2.8', SIG, 40323, 'locSumAbsPass1'], ['9.3.4.2.8', SIG, 40325, 'xC + yC'],
              ['9.3.4.2.8', SIG, 40331, '(1573)'], ['9.3.4.2.8', SIG, 40337, '(1574)'], ['9.3.4.2.8', SIG, 40342, '(1575)']] },
          { id: 't-gtxctx', name: 'gt1 · par · gt3의 문맥', ko: '9.3.4.2.9',
            text: 'ctxOffset = Min( locSumAbsPass1 − locNumSig, 4 ) — 이웃의 1을 넘는 크기 합이다. 마지막 유효 계수 자리면 루마 0, 크로마 21(식 1583). 아니면 루마는 1 + ctxOffset + ( d = = 0 ? 15 : ( d < 3 ? 10 : ( d < 10 ? 5 : 0 ) ) ), 크로마는 22 + ctxOffset + ( d = = 0 ? 5 : 0 )이다(식 1584·1585). `par_level_flag`와 gt1(`abs_level_gtx_flag`[ n ][ 0 ])이 같은 ctxInc를 쓰고(문맥 표는 다름), gt3(`abs_level_gtx_flag`[ n ][ 1 ])은 32를 더한다(식 1586). 변환 생략 구문은 `par_level_flag` 32, gt1은 BDPCM이면 67 · 아니면 64 + 왼쪽·위 sig, 그 뒤 `abs_level_gtx_flag`[ n ][ j ]는 67 + j다(식 1576 ~ 1582).',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }],
            refs: [['9.3.4.2.9', GTX, 40390, 'ctxOffset'], ['9.3.4.2.9', GTX, 40396, '(1583)'], ['9.3.4.2.9', GTX, 40400, '(1584)'], ['9.3.4.2.9', GTX, 40404, '(1585)'],
              ['9.3.4.2.9', GTX, 40408, '(1586)'], ['9.3.4.2.9', GTX, 40356, '(1576)'], ['9.3.4.2.9', GTX, 40364, '(1577)'], ['9.3.4.2.9', GTX, 40368, '(1578)'], ['9.3.4.2.9', GTX, 40384, '(1582)']] },
          { id: 't-rice', name: 'Rice 파라미터', ko: '9.3.3.2 · Table 128 · cMax = 6 << cRiceParam',
            text: '`abs_remainder`와 `dec_abs_level`은 같은 꼴로 이진화한다: cMax = 6 << cRiceParam, 앞은 TR( Min( cMax, 값 ), cMax, cRiceParam ), 앞이 1 여섯 개면 뒤에 제한 EGk( 값 − cMax, k = cRiceParam + 1, maxPreExtLen = 26 − Log2TransformRange, truncSuffixLen = Log2TransformRange ). cRiceParam은 9.3.3.2가 정한다: 오른쪽 둘·오른쪽 아래·아래 둘 이웃의 AbsLevel 합 locSumAbs(블록 밖 자리는 HistValue로 채운다 — 오른쪽 끝 열이면 오른쪽 세 자리 대신 2 × HistValue, 아래 끝 행이면 아래 두 자리 대신 HistValue 하나, 식 1531)에서 shiftVal만큼 내리고 baseLevel × 5를 빼 Clip3( 0, 31, · )로 묶은 뒤(식 1535) Table 128로 0..3을 고르고 shiftVal을 더한다. `abs_remainder`의 baseLevel은 4(`sps_rrc_rice_extension_flag` 1이면 BitDepth와 슬라이스 유형으로 1..3, 식 1545), `dec_abs_level`은 0이다. shiftVal은 rrc 확장이 꺼지면 0, 켜지면 locSumAbs가 32·128·512·2048 미만인지로 0·2·4·6·8이다. 변환 생략 블록이고 `sh_ts_residual_coding_disabled_flag`가 0이면 `abs_remainder`는 `sh_ts_residual_coding_rice_idx_minus1` + 1을 쓴다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }, { href: '#vt-rice', label: 'Table 128 →' }],
            refs: [['9.3.3.2', RICE, 38440, '(1531)'], ['9.3.3.2', RICE, 38444, 'HistValue'], ['9.3.3.2', RICE, 38456, '(1532)'], ['9.3.3.2', RICE, 38458, '(1533)'], ['9.3.3.2', RICE, 38463, '(1534)'],
              ['9.3.3.2', RICE, 38470, '(1535)'], ['9.3.3.2', RICE, 38474, '(1536)'], ['9.3.3.11', ARB, 38787, 'baseLevel is set equal to 4'], ['9.3.3.11', ARB, 38791, '(1545)'], ['9.3.3.11', ARB, 38795, 'sh_ts_residual_coding_rice_idx_minus1'],
              ['9.3.3.11', ARB, 38801, '(1546)'], ['9.3.3.11', ARB, 38813, 'length 6'], ['9.3.3.11', ARB, 38819, '26 − Log2TransformRange'], ['9.3.3.12', DAB, 38827, 'baseLevel set equal to 0']] },
          { id: 't-decabs', name: '`dec_abs_level`과 ZeroPos', ko: '9.3.3.12 · 7.4.12.11',
            text: '셋째 패스의 위치는 `dec_abs_level` 하나로 읽는다(부호화된 서브블록이면 0인 계수도). baseLevel 0으로 cRiceParam을 구하는 김에 ZeroPos = ( QState < 2 ? 1 : 2 ) << cRiceParam(식 1537)을 정하고, 값이 ZeroPos면 AbsLevel 0, ZeroPos보다 작으면 값 + 1, 크면 값 그대로다. 그래서 0이 늘 가장 짧은 부호를 받지 않고, 예상 크기 근처의 ZeroPos 자리에 놓인다. 9.3.3.11은 lastAbsRemainder·lastRiceParam을 유도하지만 그 절 안에서 쓰지 않는다.',
            links: [{ href: '#fig-coef', label: '계수 계산기 →' }, { href: 'quant.html#t-dqparse', label: '역양자화 카드 — 파싱 속 상태 →' }],
            refs: [['9.3.3.2', RICE, 38478, '(1537)'], ['7.4.12.11', RCS, 15067, 'ZeroPos'], ['7.4.12.11', RCS, 15069, 'equal to ZeroPos'], ['7.4.12.11', RCS, 15071, 'dec_abs_level[ n ] + 1'],
              ['7.3.11.11', RC, 9664, 'sb_coded_flag'], ['9.3.3.11', ARB, 38779, 'lastRiceParam']] },
          { id: 't-tsres', name: '변환 생략 계수 구문', ko: '`residual_ts_coding( )`',
            text: '변환 생략 블록이고 `sh_ts_residual_coding_disabled_flag`가 0이면 이 구문을 쓴다. 마지막 위치를 보내지 않고 서브블록·계수를 정방향(0부터)으로 돈다. 예산 RemCcbs = ( ( 1 << ( log2TbWidth + log2TbHeight ) ) × 7 ) >> 2. 첫 패스에서 `sig_coeff_flag`, 그것이 1이면 바로 `coeff_sign_flag`(문맥 bin — 왼쪽·위 부호로 ctxInc 0..5, BDPCM이면 3..5, 9.3.4.2.10), gt1, `par_level_flag`를 읽는다. 둘째 패스가 `abs_level_gtx_flag`[ n ][ j ]를 j = 1..4까지, 셋째 패스가 `abs_remainder`를 읽는다. 예산이 바닥난 뒤의 계수는 `abs_remainder` 하나와 bypass 부호로 읽는다. BDPCM이 아니면 첫 패스 범위의 레벨을 왼쪽·위 이웃의 최댓값 predCoeff로 바로잡는다(1이고 predCoeff > 0이면 predCoeff로, 그 밖에 0보다 크고 predCoeff 이하면 1을 뺀다).',
            links: [{ href: 'transform.html#t-ts', label: '역변환 카드 — transform skip →' }],
            refs: [['7.3.11.11', RC, 9933, 'RemCcbs'], ['7.3.11.11', RC, 10006, 'sig_coeff_flag'], ['7.3.11.11', RC, 10034, 'coeff_sign_flag'], ['7.3.11.11', RC, 10115, 'abs_level_gtx_flag'],
              ['7.3.11.11', RC, 10166, 'abs_remainder'], ['7.3.11.11', RC, 10218, 'predCoeff'], ['9.3.4.2.10', TSS, 40418, '(1587)'], ['9.3.4.2.10', TSS, 40426, '(1589)'], ['9.3.4.2.10', TSS, 40434, '(1591)'],
              ['9.3.4.2.1', CTXG, 39991, 'lastScanPosPass1']] }
        ] },
        { id: 'g-engine', name: '산술 복호 엔진', ko: '9.3.4.3', tools: [
          { id: 't-decision', name: '문맥 bin — DecodeDecision', ko: '식 1592 · 1593',
            text: 'qRangeIdx = ivlCurrRange >> 5(식 1592). 문맥 변수의 두 상태로 pState = pStateIdx1 + 16 × pStateIdx0, valMps = pState >> 14, ivlLpsRange = ( qRangeIdx × ( ( valMps ? 32767 − pState : pState ) >> 9 ) >> 1 ) + 4다(식 1593) — pState는 15비트, pState / 32768이 1이 나올 확률 추정이고 ½ 이상이면 MPS가 1이다. ivlCurrRange에서 ivlLpsRange를 뺀 뒤 ivlOffset ≥ ivlCurrRange면 bin = 1 − valMps(LPS)이고 ivlOffset에서 ivlCurrRange를 빼고 ivlCurrRange = ivlLpsRange, 아니면 bin = valMps다. 그다음 상태 전이와 재정규화가 따른다.',
            links: [{ href: '#fig-engine', label: '스텝 실행기 →' }],
            refs: [['9.3.4.3.2.1', ADD, 40496, '(1592)'], ['9.3.4.3.2.1', ADD, 40500, 'pState'], ['9.3.4.3.2.1', ADD, 40501, 'valMps'], ['9.3.4.3.2.1', ADD, 40502, '(1593)'],
              ['9.3.4.3.2.1', ADD, 40504, 'ivlCurrRange − ivlLpsRange'], ['9.3.4.3.2.1', ADD, 40506, '1 − valMps'], ['9.3.4.3.2.1', ADD, 40508, 'valMps'], ['9.3.4.3.2.1', ADD, 40510, '9.3.4.3.3']] },
          { id: 't-state', name: '상태 전이', ko: 'shiftIdx · 식 1594 · 1595',
            text: '문맥 변수마다 Table 52 ~ 126의 shiftIdx가 있다. shift0 = ( shiftIdx >> 2 ) + 2, shift1 = ( shiftIdx & 3 ) + 3 + shift0(식 1594)이고, bin을 복호하면 pStateIdx0 = pStateIdx0 − ( pStateIdx0 >> shift0 ) + ( 1023 × binVal >> shift0 ), pStateIdx1 = pStateIdx1 − ( pStateIdx1 >> shift1 ) + ( 16383 × binVal >> shift1 )이다(식 1595). pStateIdx0은 10비트로 빨리, pStateIdx1은 14비트로 천천히 바뀌는 두 추정이고 쓰는 값은 그 평균(pState)이다. shift1은 shift0보다 늘 3 이상 크다.',
            links: [{ href: '#fig-init', label: '갱신 계산기 →' }],
            refs: [['9.3.4.3.2.2', STT, 40518, 'shiftIdx'], ['9.3.4.3.2.2', STT, 40520, 'shift0'], ['9.3.4.3.2.2', STT, 40521, '(1594)'], ['9.3.4.3.2.2', STT, 40525, '1023'], ['9.3.4.3.2.2', STT, 40526, '(1595)']] },
          { id: 't-renorm', name: '재정규화', ko: 'RenormD · 9.3.4.3.3',
            text: 'ivlCurrRange가 256 이상이면 아무것도 하지 않고, 작으면 256 이상이 될 때까지 ivlCurrRange를 두 배로 하고 read_bits( 1 )을 ivlOffset 아래로 밀어 넣는다. 그래서 LPS(좁은 구간)가 나오면 여러 비트를 읽고, 확률이 높은 MPS가 이어지면 비트를 거의 읽지 않는다. 끝난 뒤 ivlOffset ≥ ivlCurrRange가 되는 데이터는 금지다.',
            links: [{ href: '#fig-engine', label: '스텝 실행기 →' }],
            refs: [['9.3.4.3.3', REN, 40538, '256'], ['9.3.4.3.3', REN, 40540, 'no renormalization is needed'], ['9.3.4.3.3', REN, 40542, 'read_bits( 1 )'], ['9.3.4.3.3', REN, 40544, 'greater than or equal to ivlCurrRange']] },
          { id: 't-bypass', name: 'bypass bin', ko: 'DecodeBypass · 9.3.4.3.4',
            text: 'ivlOffset을 두 배로 하고 read_bits( 1 )을 밀어 넣은 뒤 ivlCurrRange와 비교한다: 크거나 같으면 bin 1이고 ivlOffset에서 ivlCurrRange를 빼며, 작으면 bin 0이다. 구간을 반으로 가르는 것과 같아 확률 상태가 없고, bin 하나가 비트 하나를 읽는다. 재정규화가 없어 ivlCurrRange는 그대로다.',
            links: [{ href: '#fig-engine', label: '스텝 실행기 →' }],
            refs: [['9.3.4.3.4', BYP, 40558, 'read_bits( 1 )'], ['9.3.4.3.4', BYP, 40560, 'binVal is set equal to 1'], ['9.3.4.3.4', BYP, 40562, 'binVal is set equal to 0'], ['9.3.4.3.4', BYP, 40564, 'shall not contain']] },
          { id: 't-terminate', name: '끝 bin — DecodeTerminate', ko: '9.3.4.3.5',
            text: '`end_of_slice_one_bit`·`end_of_tile_one_bit`·`end_of_subset_one_bit`(ctxTable 0, ctxIdx 0)를 읽는다. ivlCurrRange를 2 줄이고, ivlOffset이 그 이상이면 bin 1이고 재정규화 없이 CABAC 복호를 끝낸다 — 이때 ivlOffset에 마지막으로 들어간 비트는 1이며, 슬라이스 끝이면 `rbsp_stop_one_bit`, 타일·WPP 행 끝이면 `byte_alignment_bit_equal_to_one`으로 해석한다. 아니면 bin 0이고 재정규화한다. NOTE: DecodeDecision으로 흉내 낼 수도 있지만 그러면 bin 1일 때 7비트를 더 읽어 비트 위치를 되돌려야 한다.',
            links: [{ href: '#fig-engine', label: '스텝 실행기 →' }],
            refs: [['9.3.4.3.5', TRM, 40576, 'end_of_slice_one_bit'], ['9.3.4.3.5', TRM, 40578, 'decremented by 2'], ['9.3.4.3.5', TRM, 40580, 'rbsp_stop_one_bit'], ['9.3.4.3.5', TRM, 40580, 'byte_alignment_bit_equal_to_one'],
              ['9.3.4.3.5', TRM, 40582, 'renormalization'], ['9.3.4.3.5', TRM, 40584, '7 more bits']] }
        ] },
        { id: 'g-bound', name: '끝 bit · 정렬 · 엔트리 포인트', ko: '7.3.11.1 · 7.4.8', tools: [
          { id: 't-endbits', name: 'CTU 뒤의 끝 bit', ko: '`slice_data( )`',
            text: '`slice_data( )`는 슬라이스의 CTU를 CtbAddrInCurrSlice 차례로 읽는다. CTU마다 `coding_tree_unit( )` 뒤에, 슬라이스 마지막 CTU면 `end_of_slice_one_bit`, 타일의 마지막 CTU면 `end_of_tile_one_bit`과 `byte_alignment( )`, WPP에서 타일 안 CTU 행의 마지막 CTU면 `end_of_subset_one_bit`과 `byte_alignment( )`를 읽는다. 셋 다 값이 1이어야 하고 terminate bin이다. `byte_alignment( )`는 1 하나(`byte_alignment_bit_equal_to_one`)와 바이트 경계까지의 0이다. 그 뒤 CTU는 9.3.1의 조건(타일 첫 CTU, WPP 행 첫 CTU)으로 다시 초기화된다. 타일 안 CTU 행의 첫 CTU에서는 HMVP 후보 수와 IBC 버퍼도 다시 시작한다.',
            links: [{ href: '#fig-wpp', label: '자리 그림 →' }],
            refs: [['7.3.11.1', SD, 6585, 'CtbAddrInCurrSlice'], ['7.3.11.1', SD, 6588, 'CtbToTileColBd'], ['7.3.11.1', SD, 6595, 'end_of_slice_one_bit'], ['7.3.11.1', SD, 6598, 'end_of_tile_one_bit'],
              ['7.3.11.1', SD, 6601, 'end_of_subset_one_bit'], ['7.3.11.1', SD, 6602, 'byte_alignment'], ['7.4.12.1', SDS, 13813, 'end_of_slice_one_bit'], ['7.3.2.17', BAL, 5198, 'byte_alignment_bit_equal_to_one'], ['7.4.3.17', BALS, 12381, 'byte_alignment_bit_equal_to_zero']] },
          { id: 't-entry', name: '엔트리 포인트', ko: 'NumEntryPoints · `sh_entry_point_offset_minus1`',
            text: '`sps_entry_point_offsets_present_flag`가 1이면 NumEntryPoints는 슬라이스의 CTU를 차례로 보며 앞 CTU와 타일 행·타일 열 경계가 다르거나, WPP에서 CTU 행이 바뀔 때마다 1 늘린다(식 141). 0보다 크면 슬라이스 헤더가 `sh_entry_offset_len_minus1`(0..31)과 NumEntryPoints개의 `sh_entry_point_offset_minus1`[ i ](u(v), 바이트 단위)를 싣는다. 슬라이스 헤더는 엔트리 포인트가 없어도 `byte_alignment( )`로 끝난다. 슬라이스 데이터는 NumEntryPoints + 1개 부분 집합으로 나뉘고 부분 집합 k는 firstByte[ k ]..lastByte[ k ] 바이트다(식 142·143, 에뮬레이션 방지 바이트도 셈). WPP가 꺼지면 부분 집합 하나가 타일 하나, 켜지면 타일 안 CTU 행 하나다 — 부분 집합마다 CABAC가 새로 시작하므로 엔트리 포인트로 그 자리를 바로 찾아 병렬로 읽을 수 있다.',
            links: [{ href: '#fig-wpp', label: '자리 그림 →' }],
            refs: [['7.4.8', SHS, 13625, 'sps_entry_point_offsets_present_flag'], ['7.4.8', SHS, 13628, '(141)'], ['7.4.8', SHS, 13633, 'sps_entropy_coding_sync_enabled_flag'], ['7.3.7', SH, 6193, 'NumEntryPoints'],
              ['7.4.8', SHS, 13637, '0 to 31'], ['7.4.8', SHS, 13639, 'emulation prevention bytes'], ['7.4.8', SHS, 13641, '(142)'], ['7.4.8', SHS, 13643, '(143)'], ['7.4.8', SHS, 13647, 'number of tiles'], ['7.4.8', SHS, 13651, 'tile-specific CTU rows'], ['7.3.7', SH, 6213, 'byte_alignment']] },
          { id: 't-trailing', name: '슬라이스 끝맺음과 bin 수 한도', ko: '`rbsp_slice_trailing_bits( )` · `rbsp_cabac_zero_word`',
            text: '`slice_layer_rbsp( )`는 `slice_header( )`·`slice_data( )` 뒤에 `rbsp_slice_trailing_bits( )`를 둔다 — `rbsp_trailing_bits( )`(1 하나와 바이트 경계까지의 0)와, 데이터가 더 있으면 `rbsp_cabac_zero_word`(0x0000)들이다. A.4.1의 8번 조건은 그림 하나의 DecodeBin 호출 수 BinCountsInPicNalUnits를 vclByteScaleFactor × NumBytesInPicVclNalUnits + ( RawMinCuBits × PicSizeInMinCbsY ) ÷ 32 이하로 묶는다(vclByteScaleFactor = ( 32 + 4 × `general_tier_flag` ) ÷ 3, RawMinCuBits는 식 87). NOTE 3은 `rbsp_cabac_zero_word`를 넣어 바이트 수를 늘리면 이 조건을 맞출 수 있다고 적는다.',
            refs: [['7.3.2.14', SLR, 5170, 'rbsp_slice_trailing_bits'], ['7.3.2.15', TRL, 5180, 'rbsp_cabac_zero_word'], ['7.3.2.16', RTB, 5188, 'rbsp_stop_one_bit'], ['7.4.3.15', TRLS, 12352, 'rbsp_cabac_zero_word'],
              ['7.4.3.15', TRLS, 12356, 'BinCountsInPicNalUnits'], ['7.4.3.15', TRLS, 12361, '(87)'], ['7.4.3.15', TRLS, 12363, 'vclByteScaleFactor'], ['A.4.1', A41, 40981, 'BinCountsInPicNalUnits'], ['A.4.1', A41, 40985, 'NOTE 3']] }
        ] }
      ],
      after: '엔트로피 복호가 낸 구문 요소 값은 분할(`split_cu_flag` 등), 예측(인트라·인터 모드와 움직임 정보), 잔차(TransCoeffLevel) 단계의 입력이 된다. 계수 레벨에서 변환 계수를 만드는 일은 역양자화 카드에 있다.'
    },

    figure: {
      lead: '규격의 과정을 그대로 따라 계산하는 그림 다섯 개입니다. 식 번호는 그림 안에 적었고, 표 값(Table 51의 ctxIdx 범위, Table 52 ~ 126의 initValue·shiftIdx, Table 127·128·130·131·132)은 규격 표에서 스크립트로 옮겼습니다.',
      notes: [
        { text: '이진화 계산기는 값에서 bin 문자열을 만든다(ue(v)·se(v)는 비트열을 읽는 쪽도 있음). 어느 bin이 문맥 bin이고 어느 것이 bypass인지는 Table 132가 정하므로 계산기는 bin 문자열만 보인다.', refs: [['9.3.3.6', LEGK, 38659, 'maxPreExtLen'], ['9.3.4.2.1', CTXG, 38905, 'Table 132']] },
        { text: '산술 복호 엔진 스텝 실행기의 c 요청은 모두 같은 문맥 변수 하나를 쓴다(실제 구문 요소는 bin마다 문맥이 다를 수 있음). 비트열이 끝나면 0을 읽는 것으로 가정하고 알린다 — 규격은 비트열 밖 읽기를 정하지 않는다.', refs: [['9.3.4.3.3', REN, 40542, 'read_bits( 1 )']] },
        { text: '계수 계산기는 `residual_coding( )`만 다룬다: 영점화(SBT·MTS의 Log2Zo 4)·`sh_reverse_last_sig_coeff_flag`·부호 숨김·변환 생략·LFNST·MTS 플래그는 넣지 않았고 Log2TransformRange는 15다. 입력 레벨에서 구문 요소 값을 정하고(부호화 쪽) 복호 과정으로 되짚어 같은 AbsLevel이 나오는지 검사한다. `sig_coeff_flag`를 읽지 않은 자리는 7.4.12.11의 추론 규칙으로 채웠고, inferSbDcSigCoeffFlag는 그 서브블록 첫 패스가 끝난 때의 값을 썼다(규격은 언제의 값인지 적지 않음).', refs: [['7.4.12.11', RCS, 15037, 'inferred to be equal to 1'], ['7.3.11.11', RC, 9221, 'Log2ZoTbWidth']] },
        { text: '초기화 자리 그림은 래스터 슬라이스 모드(슬라이스 = 타일 래스터 차례의 완전한 타일들)만 다루고, 서브픽처·직사각 슬라이스는 넣지 않았다. 위 CTU T의 쓸 수 있음은 그림 안·같은 타일·같은 슬라이스로만 판단한다.', refs: [['6.4.4', AVL, 1971, 'different slice'], ['6.4.4', AVL, 1973, 'different tile']] }
      ],
      tables: [
        { id: 'vt-se', title: '구문 요소마다 — 이진화 · bin별 ctxInc · 문맥 표',
          lead: 'Table 127(이진화와 입력), Table 132(binIdx 0..≥5의 칸 — 수는 ctxInc, 칸이 모두 같으면 한 번만), Table 51(initValue 표와 initType 0 | 1 | 2의 ctxIdx 범위)을 구문 요소 이름으로 이어 붙였다. 값은 스크립트로 옮겼다.',
          columns: ['구문 요소', '이진화 (Table 127)', 'bin별 ctxInc (Table 132)', '문맥 (Table 51)'],
          rows: seRows },
        { id: 'vt-la', title: '왼쪽·위 이웃으로 정하는 ctxInc (Table 133)',
          lead: 'ctxInc = ( condL && availableL ) + ( condA && availableA ) + ctxSetIdx × 3(식 1552) — `pred_mode_flag`·`non_inter_flag`는 두 항의 OR(식 1553).',
          columns: ['구문 요소', 'condL', 'condA', 'ctxSetIdx'],
          rows: TB.T133.map(function (r, k) {
            var o = { cells: ['`' + r[0] + '`', r[1], r[2], r[3]] };
            if (k === 0) { o.refs = [['9.3.4.2.2', LA, 40027, 'Table 133'], ['9.3.4.2.2', LA, 40021, '(1552)']]; }
            return o;
          }) },
        { id: 'vt-rice', title: 'locSumAbs → cRiceParam (Table 128)',
          lead: 'Clip3( 0, 31, ( locSumAbs >> shiftVal ) − baseLevel × 5 )로 묶은 값의 표 — 그다음 shiftVal을 더한다(식 1536).',
          columns: ['locSumAbs', 'cRiceParam'],
          rows: [0, 1, 2, 3].map(function (c, k) {
            var xs = []; TB.T128.forEach(function (v, i) { if (v === c) { xs.push(i); } });
            var o = { cells: [xs[0] + '..' + xs[xs.length - 1], String(c)] };
            if (k === 0) { o.refs = [['9.3.3.2', RICE, 38480, 'Table 128'], ['9.3.3.2', RICE, 38474, '(1536)']]; }
            return o;
          }) },
        { id: 'vt-run', title: '`run_copy_flag`의 ctxInc (Table 134)',
          columns: ['PreviousRunType', 'binDist 0', '1', '2', '3', '≥4'],
          rows: ['0', '1'].map(function (t, k) {
            var o = { cells: [t].concat(TB.T134[t].map(String)) };
            if (k === 0) { o.refs = [['9.3.4.2.11', RUN, 40446, 'Table 134']]; }
            return o;
          }) }
      ]
    },

    trace: {
      lead: '엔트로피 복호 단계의 구문 요소와 유도 변수입니다. 위 단추로 묶음별로 거를 수 있습니다. 이름을 누르면 ① 구문에서 나오는 자리와 조건(변수는 유도식), ② 의미(한국어 풀이 — 규격 문장의 번역 요약), ③ 복호 과정에서 쓰이는 자리가 한 패널에 모입니다. 주소 끝에 `#t-sig_coeff_flag`처럼 붙이면 그 항목이 열린 채로 열립니다.',
      filters: [
        { id: 'all', label: '전체' }, { id: 'init', label: '초기화' }, { id: 'ctx', label: '문맥·상태' }, { id: 'engine', label: '엔진' },
        { id: 'res', label: '잔차' }, { id: 'rice', label: 'Rice' }, { id: 'bound', label: '경계·엔트리' }
      ],
      groups: [
        { title: 'SPS · PPS', items: [
          { id: 'sps_entropy_coding_sync_enabled_flag', name: 'sps_entropy_coding_sync_enabled_flag', where: 'SPS', short: 'WPP 켜기', tags: ['init', 'bound'],
            syntax: { text: '늘 읽는다(u(1)).', refs: [['7.3.2.4', SPS, 3050, 'sps_entropy_coding_sync_enabled_flag']] },
            semantics: { text: '1이면 각 타일의 CTB 행 첫 CTU 앞에서 문맥 변수 동기화, 그 CTU 뒤에서 저장 과정을 부른다(NOTE 6: WPP). 0이면 부르지 않는다.', refs: [['7.4.3.4', SPSS, 11292, 'sps_entropy_coding_sync_enabled_flag'], ['7.4.3.4', SPSS, 11294, 'NOTE 6']] },
            process: { text: '9.3.1의 초기화 조건과 저장, 9.3.2.1의 동기화 갈래, `end_of_subset_one_bit`, NumEntryPoints(식 141)의 행 바뀜 항, 6.4.4의 오른쪽 위 이웃 금지.', refs: [['9.3.1', CG, 30966, 'sps_entropy_coding_sync_enabled_flag'], ['9.3.2.1', IG, 31006, 'sps_entropy_coding_sync_enabled_flag'], ['7.3.11.1', SD, 6600, 'sps_entropy_coding_sync_enabled_flag'], ['7.4.8', SHS, 13633, 'sps_entropy_coding_sync_enabled_flag'], ['6.4.4', AVL, 1975, 'sps_entropy_coding_sync_enabled_flag']] } },
          { id: 'sps_entry_point_offsets_present_flag', name: 'sps_entry_point_offsets_present_flag', where: 'SPS', short: '엔트리 포인트를 실을 수 있음', tags: ['bound'],
            syntax: { text: '늘 읽는다(u(1)).', refs: [['7.3.2.4', SPS, 3054, 'sps_entry_point_offsets_present_flag']] },
            semantics: { text: '1이면 타일·타일 안 CTU 행의 엔트리 포인트 오프셋이 슬라이스 헤더에 있을 수 있고, 0이면 없다.', refs: [['7.4.3.4', SPSS, 11296, 'sps_entry_point_offsets_present_flag']] },
            process: { text: '0이면 NumEntryPoints = 0이다(식 141).', refs: [['7.4.8', SHS, 13625, 'sps_entry_point_offsets_present_flag']] } },
          { id: 'sps_rrc_rice_extension_flag', name: 'sps_rrc_rice_extension_flag', where: '`sps_range_extension( )`', short: 'Rice 파라미터 유도의 대안', tags: ['rice', 'res'],
            syntax: { text: '`sps_range_extension( )`에서 읽는다(u(1)).', refs: [['7.3.2.22', SPSR, 5435, 'sps_rrc_rice_extension_flag']] },
            semantics: { text: '1이면 `abs_remainder`·`dec_abs_level`에 다른 Rice 파라미터 유도를 쓴다. 없으면 0. (의미 문장은 앞의 것을 "abs_remaining[ ]"으로 적는다 — 구문 이름은 `abs_remainder`.)', refs: [['7.4.3.22', SPSRS, 12861, 'abs_remaining']] },
            process: { text: '9.3.3.2의 shiftVal(식 1534)과 9.3.3.11의 baseLevel(식 1545).', refs: [['9.3.3.2', RICE, 38462, 'sps_rrc_rice_extension_flag'], ['9.3.3.11', ARB, 38789, 'sps_rrc_rice_extension_flag']] } },
          { id: 'sps_persistent_rice_adaptation_enabled_flag', name: 'sps_persistent_rice_adaptation_enabled_flag', where: '`sps_range_extension( )`', short: 'TU 사이로 Rice 통계를 이음', tags: ['rice', 'res', 'init'],
            syntax: { text: '`sps_range_extension( )`에서 읽는다(u(1)).', refs: [['7.3.2.22', SPSR, 5436, 'sps_persistent_rice_adaptation_enabled_flag']] },
            semantics: { text: '1이면 Rice 파라미터 유도를 각 TU 시작에서 앞 TU들이 모은 통계로 시작한다. 0이면 앞 TU 상태를 쓰지 않는다.', refs: [['7.4.3.22', SPSRS, 12863, 'sps_persistent_rice_adaptation_enabled_flag']] },
            process: { text: 'StatCoeff 초기화(식 1522), HistValue·updateHist(7.3.11.11).', refs: [['9.3.2.1', IG, 31002, 'sps_persistent_rice_adaptation_enabled_flag'], ['7.3.11.11', RC, 9339, 'sps_persistent_rice_adaptation_enabled_flag']] } },
          { id: 'sps_reverse_last_sig_coeff_enabled_flag', name: 'sps_reverse_last_sig_coeff_enabled_flag', where: '`sps_range_extension( )`', short: '`sh_reverse_last_sig_coeff_flag`를 둠', tags: ['res'],
            syntax: { text: '`sps_range_extension( )`에서 읽는다(u(1)).', refs: [['7.3.2.22', SPSR, 5437, 'sps_reverse_last_sig_coeff_enabled_flag']] },
            semantics: { text: '1이면 슬라이스 헤더에 `sh_reverse_last_sig_coeff_flag`가 있다.', refs: [['7.4.3.22', SPSRS, 12865, 'sps_reverse_last_sig_coeff_enabled_flag']] },
            process: { text: '슬라이스 헤더의 그 플래그를 읽을지.', refs: [['7.3.7', SH, 6165, 'sps_reverse_last_sig_coeff_enabled_flag']] } },
          { id: 'pps_cabac_init_present_flag', name: 'pps_cabac_init_present_flag', where: 'PPS', short: '`sh_cabac_init_flag`를 둠', tags: ['init'],
            syntax: { text: '늘 읽는다(u(1)).', refs: [['7.3.2.5', PPS, 4121, 'pps_cabac_init_present_flag']] },
            semantics: { text: '1이면 슬라이스 헤더에 `sh_cabac_init_flag`가 있고, 0이면 없다.', refs: [['7.4.3.5', PPSS, 11841, 'pps_cabac_init_present_flag']] },
            process: { text: 'I가 아닌 슬라이스가 `sh_cabac_init_flag`를 읽을지.', refs: [['7.3.7', SH, 5960, 'pps_cabac_init_present_flag']] } }
        ] },
        { title: '슬라이스 헤더', items: [
          { id: 'sh_cabac_init_flag', name: 'sh_cabac_init_flag', where: '슬라이스 헤더', short: 'P·B의 초기화 표 맞바꾸기', tags: ['init'],
            syntax: { text: '`sh_slice_type` != I이고 `pps_cabac_init_present_flag`면 읽는다(u(1)).', refs: [['7.3.7', SH, 5956, 'sh_slice_type'], ['7.3.7', SH, 5964, 'sh_cabac_init_flag']] },
            semantics: { text: '문맥 변수 초기화 표를 정하는 방법을 정한다. 없으면 0.', refs: [['7.4.8', SHS, 13520, 'sh_cabac_init_flag']] },
            process: { text: 'initType(식 1528): P는 1이면 2, B는 1이면 1.', refs: [['9.3.2.2', ICV, 31066, 'sh_cabac_init_flag'], ['9.3.2.2', ICV, 31068, 'sh_cabac_init_flag']] } },
          { id: 'sh_ts_residual_coding_rice_idx_minus1', name: 'sh_ts_residual_coding_rice_idx_minus1', where: '슬라이스 헤더', short: '변환 생략 계수의 Rice 파라미터 − 1', tags: ['rice'],
            syntax: { text: '`sh_ts_residual_coding_disabled_flag` = 0이고 `sps_ts_residual_coding_rice_present_in_sh_flag`면 읽는다(u(3)).', refs: [['7.3.7', SH, 6156, 'sh_ts_residual_coding_disabled_flag'], ['7.3.7', SH, 6161, 'sh_ts_residual_coding_rice_idx_minus1']] },
            semantics: { text: '값 + 1이 이 슬라이스 `residual_ts_coding( )`의 Rice 파라미터다. 없으면 0.', refs: [['7.4.8', SHS, 13614, 'sh_ts_residual_coding_rice_idx_minus1']] },
            process: { text: '변환 생략 블록(그리고 `sh_ts_residual_coding_disabled_flag` 0)의 `abs_remainder` cRiceParam.', refs: [['9.3.3.11', ARB, 38795, 'sh_ts_residual_coding_rice_idx_minus1']] } },
          { id: 'sh_reverse_last_sig_coeff_flag', name: 'sh_reverse_last_sig_coeff_flag', where: '슬라이스 헤더', short: '마지막 위치를 반대 모서리 기준으로', tags: ['res'],
            syntax: { text: '`sps_reverse_last_sig_coeff_enabled_flag`면 읽는다(u(1)).', refs: [['7.3.7', SH, 6169, 'sh_reverse_last_sig_coeff_flag']] },
            semantics: { text: '1이면 마지막 유효 계수 좌표를 ( ( Log2ZoTbWidth << 1 ) − 1, ( Log2ZoTbHeight << 1 ) − 1 )에 대해 적는다고 정의한다. 0이면 ( 0, 0 ) 기준. 없으면 0.', check: '식 201·204는 ( 1 << Log2ZoTbWidth ) − 1에서 뺀다 — 의미 문장의 기준점과 다르다.', refs: [['7.4.8', SHS, 13616, 'sh_reverse_last_sig_coeff_flag']] },
            process: { text: 'LastSignificantCoeffX = ( 1 << Log2ZoTbWidth ) − 1 − LastSignificantCoeffX(식 201), Y도 같다(식 204).', refs: [['7.4.12.11', RCS, 14978, '(201)'], ['7.4.12.11', RCS, 14995, '(204)']] } },
          { id: 'sh_entry_offset_len_minus1', name: 'sh_entry_offset_len_minus1', where: '슬라이스 헤더', short: '엔트리 포인트 오프셋의 비트 수 − 1', tags: ['bound'],
            syntax: { text: 'NumEntryPoints > 0이면 읽는다(ue(v)).', refs: [['7.3.7', SH, 6193, 'NumEntryPoints'], ['7.3.7', SH, 6197, 'sh_entry_offset_len_minus1']] },
            semantics: { text: '값 + 1이 `sh_entry_point_offset_minus1`[ i ]의 비트 수다. 0..31.', refs: [['7.4.8', SHS, 13637, 'sh_entry_offset_len_minus1']] },
            process: { text: '오프셋 구문 요소의 길이.', refs: [['7.4.8', SHS, 13639, 'sh_entry_offset_len_minus1']] } },
          { id: 'sh_entry_point_offset_minus1', name: 'sh_entry_point_offset_minus1', where: '슬라이스 헤더', short: 'i번째 부분 집합의 바이트 수 − 1', tags: ['bound'],
            syntax: { text: 'i = 0..NumEntryPoints − 1마다 읽는다(u(v)).', refs: [['7.3.7', SH, 6201, 'NumEntryPoints'], ['7.3.7', SH, 6205, 'sh_entry_point_offset_minus1']] },
            semantics: { text: '값 + 1이 i번째 엔트리 포인트 오프셋(바이트)이다. 부분 집합 0은 바이트 0..값[ 0 ], 부분 집합 k는 firstByte[ k ]..lastByte[ k ](식 142·143), 마지막 부분 집합은 나머지 바이트다. 에뮬레이션 방지 바이트도 센다.', refs: [['7.4.8', SHS, 13639, 'sh_entry_point_offset_minus1'], ['7.4.8', SHS, 13641, '(142)'], ['7.4.8', SHS, 13643, '(143)'], ['7.4.8', SHS, 13645, 'remaining bytes']] },
            process: { text: '부분 집합 = 타일(WPP 꺼짐) 또는 타일 안 CTU 행(WPP 켜짐) — 7.4.8의 조건.', refs: [['7.4.8', SHS, 13647, 'number of tiles'], ['7.4.8', SHS, 13651, 'tile-specific CTU rows']] } },
          { id: 'NumEntryPoints', name: 'NumEntryPoints', kind: 'var', where: '7.4.8', short: '슬라이스의 엔트리 포인트 수', tags: ['bound'],
            derive: { text: '`sps_entry_point_offsets_present_flag`면 슬라이스 CTU를 i = 1부터 보며 앞 CTU와 CtbToTileRowBd·CtbToTileColBd가 다르거나 (CTU 행이 다르고 WPP)이면 1 늘린다(식 141).', refs: [['7.4.8', SHS, 13622, 'NumEntryPoints'], ['7.4.8', SHS, 13628, '(141)'], ['7.4.8', SHS, 13633, 'sps_entropy_coding_sync_enabled_flag']] },
            semantics: { text: '슬라이스 데이터의 부분 집합 수 − 1.', refs: [['7.4.8', SHS, 13639, 'NumEntryPoints + 1 subsets']] },
            process: { text: '슬라이스 헤더의 오프셋 구문 요소 수.', refs: [['7.3.7', SH, 6201, 'NumEntryPoints']] } }
        ] },
        { title: '슬라이스 데이터 · 끝맺음', items: [
          { id: 'end_of_slice_one_bit', name: 'end_of_slice_one_bit', where: '`slice_data( )`', short: '슬라이스 끝 (1)', tags: ['bound', 'engine'],
            syntax: { text: '슬라이스 마지막 CTU 뒤에 읽는다(ae(v)).', refs: [['7.3.11.1', SD, 6594, 'NumCtusInCurrSlice'], ['7.3.11.1', SD, 6595, 'end_of_slice_one_bit']] },
            semantics: { text: '1이어야 한다.', refs: [['7.4.12.1', SDS, 13813, 'end_of_slice_one_bit']] },
            process: { text: 'FL( cMax 1 ), terminate bin(DecodeTerminate). 1이면 CABAC 복호가 끝나고 마지막에 넣은 비트가 `rbsp_stop_one_bit`이다.', refs: [['9.3.3.1', BG, 37863, 'end_of_slice_one_bit'], ['9.3.4.2.1', CTXG, 38966, 'end_of_slice_one_bit'], ['9.3.4.3.5', TRM, 40580, 'rbsp_stop_one_bit']] } },
          { id: 'end_of_tile_one_bit', name: 'end_of_tile_one_bit', where: '`slice_data( )`', short: '타일 끝 (1)', tags: ['bound', 'engine'],
            syntax: { text: '슬라이스 끝이 아니고 타일의 마지막 CTU 뒤에 읽는다(ae(v)). 그다음 `byte_alignment( )`.', refs: [['7.3.11.1', SD, 6596, 'CtbToTileColBd'], ['7.3.11.1', SD, 6598, 'end_of_tile_one_bit'], ['7.3.11.1', SD, 6599, 'byte_alignment']] },
            semantics: { text: '1이어야 한다.', refs: [['7.4.12.1', SDS, 13815, 'end_of_tile_one_bit']] },
            process: { text: 'terminate bin. 마지막에 넣은 비트가 `byte_alignment_bit_equal_to_one`이다.', refs: [['9.3.4.3.5', TRM, 40580, 'end_of_tile_one_bit']] } },
          { id: 'end_of_subset_one_bit', name: 'end_of_subset_one_bit', where: '`slice_data( )`', short: 'WPP 행 끝 (1)', tags: ['bound', 'engine'],
            syntax: { text: 'WPP이고 타일 안 CTU 행의 마지막 CTU(타일 끝·슬라이스 끝 아님) 뒤에 읽는다(ae(v)). 그다음 `byte_alignment( )`.', refs: [['7.3.11.1', SD, 6600, 'sps_entropy_coding_sync_enabled_flag'], ['7.3.11.1', SD, 6601, 'end_of_subset_one_bit']] },
            semantics: { text: '1이어야 한다.', refs: [['7.4.12.1', SDS, 13817, 'end_of_subset_one_bit']] },
            process: { text: 'terminate bin. 마지막에 넣은 비트가 `byte_alignment_bit_equal_to_one`이다.', refs: [['9.3.4.3.5', TRM, 40580, 'end_of_subset_one_bit']] } },
          { id: 'byte_alignment_bit_equal_to_one', name: 'byte_alignment_bit_equal_to_one', where: '`byte_alignment( )`', short: '정렬의 첫 1', tags: ['bound'],
            syntax: { text: '`byte_alignment( )` 첫머리(f(1)). 뒤로 byte_aligned( )까지 `byte_alignment_bit_equal_to_zero`.', refs: [['7.3.2.17', BAL, 5198, 'byte_alignment_bit_equal_to_one'], ['7.3.2.17', BAL, 5200, 'byte_alignment_bit_equal_to_zero']] },
            semantics: { text: '1이어야 한다.', refs: [['7.4.3.17', BALS, 12379, 'byte_alignment_bit_equal_to_one']] },
            process: { text: '타일·WPP 행 끝의 terminate bin 1에서 ivlOffset에 마지막으로 들어간 비트를 이것으로 해석한다.', refs: [['9.3.4.3.5', TRM, 40580, 'byte_alignment_bit_equal_to_one']] } },
          { id: 'rbsp_cabac_zero_word', name: 'rbsp_cabac_zero_word', where: '`rbsp_slice_trailing_bits( )`', short: '0x0000 채움', tags: ['bound'],
            syntax: { text: '`rbsp_trailing_bits( )` 뒤, more_rbsp_trailing_data( )인 동안(f(16)).', refs: [['7.3.2.15', TRL, 5179, 'more_rbsp_trailing_data'], ['7.3.2.15', TRL, 5180, 'rbsp_cabac_zero_word']] },
            semantics: { text: '바이트 정렬된 0x0000 두 바이트.', refs: [['7.4.3.15', TRLS, 12352, 'rbsp_cabac_zero_word']] },
            process: { text: 'A.4.1 8번의 bin 수 한도를 맞추려고 바이트 수를 늘릴 수 있다(NOTE 3 — NAL unit에서는 0x000003).', refs: [['A.4.1', A41, 40985, 'rbsp_cabac_zero_word']] } }
        ] },
        { title: '잔차 구문', items: [
          { id: 'last_sig_coeff_x_prefix', name: 'last_sig_coeff_x_prefix', where: '`residual_coding( )`', short: '마지막 유효 계수 열의 앞', tags: ['res', 'ctx'],
            syntax: { text: 'log2TbWidth > 0이면 읽는다(ae(v)).', refs: [['7.3.11.11', RC, 9250, 'log2TbWidth'], ['7.3.11.11', RC, 9254, 'last_sig_coeff_x_prefix']] },
            semantics: { text: '마지막 유효 계수 열 위치의 앞(prefix). 0..( Log2ZoTbWidth << 1 ) − 1. 없으면 0.', refs: [['7.4.12.11', RCS, 14955, 'last_sig_coeff_x_prefix'], ['7.4.12.11', RCS, 14957, 'inferred to be 0']] },
            process: { text: 'TR( cMax ( Log2ZoTbWidth << 1 ) − 1 ), 모든 bin 문맥 — ctxInc 0..22(9.3.4.2.4). 3보다 크면 suffix가 따르고 LastSignificantCoeffX(식 199·200).', refs: [['9.3.3.1', BG, 38367, 'last_sig_coeff_x_prefix'], ['9.3.4.2.1', CTXG, 39898, '9.3.4.2.4'], ['7.4.12.11', RCS, 14973, '(200)']] } },
          { id: 'last_sig_coeff_x_suffix', name: 'last_sig_coeff_x_suffix', where: '`residual_coding( )`', short: '마지막 유효 계수 열의 뒤', tags: ['res'],
            syntax: { text: '`last_sig_coeff_x_prefix` > 3이면 읽는다(ae(v)).', refs: [['7.3.11.11', RC, 9266, 'last_sig_coeff_x_prefix'], ['7.3.11.11', RC, 9270, 'last_sig_coeff_x_suffix']] },
            semantics: { text: '마지막 유효 계수 열 위치의 뒤(suffix). 0..( 1 << ( ( prefix >> 1 ) − 1 ) ) − 1.', refs: [['7.4.12.11', RCS, 14963, 'last_sig_coeff_x_suffix']] },
            process: { text: 'FL, 모든 bin bypass. LastSignificantCoeffX = ( 1 << ( ( prefix >> 1 ) − 1 ) ) × ( 2 + ( prefix & 1 ) ) + suffix(식 200).', refs: [['9.3.3.1', BG, 38377, 'last_sig_coeff_x_suffix'], ['9.3.4.2.1', CTXG, 39906, 'bypass'], ['7.4.12.11', RCS, 14973, '(200)']] } },
          { id: 'sb_coded_flag', name: 'sb_coded_flag', where: '`residual_coding( )`', short: '서브블록에 0 아닌 계수가 있음', tags: ['res', 'ctx'],
            syntax: { text: '마지막 서브블록과 서브블록 0 사이( i < lastSubBlock && i > 0 )에서 읽는다(ae(v)).', refs: [['7.3.11.11', RC, 9448, 'lastSubBlock'], ['7.3.11.11', RC, 9452, 'sb_coded_flag']] },
            semantics: { text: '0이면 서브블록의 모든 레벨이 0. 없으면 ( 0, 0 )과 마지막 계수가 든 서브블록은 1, 그 밖 0(변환 생략 구문은 없으면 1).', refs: [['7.4.12.11', RCS, 15003, 'inferred to be equal to 1'], ['7.4.12.11', RCS, 15009, 'inferred to be equal to 0'], ['7.4.12.11', RCS, 15021, 'inferred to be equal to 1']] },
            process: { text: 'FL( 1 ), 문맥 bin — ctxInc는 오른쪽·아래 서브블록 플래그로 0..3, 변환 생략은 4 + 왼쪽·위(9.3.4.2.6).', refs: [['9.3.4.2.1', CTXG, 39924, '9.3.4.2.6'], ['9.3.4.2.6', SBC, 40269, '(1570)'], ['9.3.4.2.6', SBC, 40263, '(1569)']] } },
          { id: 'sig_coeff_flag', name: 'sig_coeff_flag', where: '`residual_coding( )`', short: '이 계수가 0이 아님', tags: ['res', 'ctx'],
            syntax: { text: '첫 패스에서 서브블록이 부호화됐고, ( n > 0 또는 DC 추론 아님 )이고 마지막 위치가 아니면 읽는다(ae(v)). remBinsPass1 1 소모.', refs: [['7.3.11.11', RC, 9500, 'inferSbDcSigCoeffFlag'], ['7.3.11.11', RC, 9505, 'sig_coeff_flag'], ['7.3.11.11', RC, 9509, 'remBinsPass1']] },
            semantics: { text: '0이면 레벨 0, 1이면 0이 아님. 없으면 마지막 위치이거나 (서브블록 DC이고 inferSbDcSigCoeffFlag 1이고 서브블록 부호화)면 1, 아니면 0.', refs: [['7.4.12.11', RCS, 15027, 'sig_coeff_flag'], ['7.4.12.11', RCS, 15037, 'inferred to be equal to 1']] },
            process: { text: '문맥 bin, ctxInc 0..62 — 9.3.4.2.8(이웃 다섯의 AbsLevelPass1 합, 대각 거리, QState).', refs: [['9.3.4.2.1', CTXG, 39933, '0..62'], ['9.3.4.2.8', SIG, 40337, '(1574)'], ['9.3.4.2.8', SIG, 40342, '(1575)']] } },
          { id: 'abs_level_gtx_flag', name: 'abs_level_gtx_flag', where: '`residual_coding( )`', short: '레벨 > ( j << 1 ) + 1', tags: ['res', 'ctx'],
            syntax: { text: 'sig가 1이면 [ n ][ 0 ](gt1), 그것이 1이면 `par_level_flag` 뒤에 [ n ][ 1 ](gt3)을 읽는다(ae(v)). 변환 생략 구문은 [ n ][ 1..4 ]까지.', refs: [['7.3.11.11', RC, 9529, 'abs_level_gtx_flag'], ['7.3.11.11', RC, 9549, 'abs_level_gtx_flag'], ['7.3.11.11', RC, 10115, 'abs_level_gtx_flag']] },
            semantics: { text: '레벨의 절댓값이 ( j << 1 ) + 1보다 큰지 — j = 0이면 1보다, j = 1이면 3보다. 없으면 0.', refs: [['7.4.12.11', RCS, 15059, '( j << 1 ) + 1']] },
            process: { text: '문맥 bin, ctxInc 0..71 — 9.3.4.2.9(gt3은 + 32).', refs: [['9.3.4.2.1', CTXG, 39953, '0..71'], ['9.3.4.2.9', GTX, 40408, '(1586)']] } },
          { id: 'par_level_flag', name: 'par_level_flag', where: '`residual_coding( )`', short: '레벨의 패리티', tags: ['res', 'ctx'],
            syntax: { text: 'gt1이 1이면 읽는다(ae(v)).', refs: [['7.3.11.11', RC, 9537, 'abs_level_gtx_flag'], ['7.3.11.11', RC, 9541, 'par_level_flag']] },
            semantics: { text: '스캔 위치 n의 레벨 패리티. 없으면 0.', refs: [['7.4.12.11', RCS, 15061, 'par_level_flag']] },
            process: { text: '문맥 bin, ctxInc 0..32 — 9.3.4.2.9(gt1과 같은 식).', refs: [['9.3.4.2.1', CTXG, 39943, '0..32'], ['9.3.4.2.9', GTX, 40400, '(1584)']] } },
          { id: 'abs_remainder', name: 'abs_remainder', where: '`residual_coding( )`', short: '나머지 크기 (Golomb-Rice)', tags: ['res', 'rice'],
            syntax: { text: '둘째 패스에서 gt3이 1인 계수마다 읽는다(ae(v)).', refs: [['7.3.11.11', RC, 9610, 'abs_level_gtx_flag'], ['7.3.11.11', RC, 9614, 'abs_remainder']] },
            semantics: { text: 'Golomb-Rice로 부호화한 레벨의 남은 절댓값. 없으면 0. TransCoeffLevel이 CoeffMin..CoeffMax 안이어야 한다.', refs: [['7.4.12.11', RCS, 15063, 'abs_remainder'], ['7.4.12.11', RCS, 15065, 'CoeffMin']] },
            process: { text: '9.3.3.11 — cMax = 6 << cRiceParam의 TR + 제한 EGk, 모든 bin bypass. AbsLevel = AbsLevelPass1 + 2 × 값.', refs: [['9.3.3.11', ARB, 38801, '(1546)'], ['9.3.4.2.1', CTXG, 39963, 'bypass'], ['7.3.11.11', RC, 9644, 'abs_remainder']] } },
          { id: 'dec_abs_level', name: 'dec_abs_level', where: '`residual_coding( )`', short: '크기 전체 (ZeroPos 자리 바꿈)', tags: ['res', 'rice'],
            syntax: { text: '셋째 패스에서 서브블록이 부호화됐으면 읽는다(ae(v)).', refs: [['7.3.11.11', RC, 9664, 'sb_coded_flag'], ['7.3.11.11', RC, 9668, 'dec_abs_level']] },
            semantics: { text: 'Golomb-Rice로 부호화한 중간 값. 없거나 ZeroPos면 AbsLevel 0, ZeroPos보다 작으면 값 + 1, 크면 값.', refs: [['7.4.12.11', RCS, 15067, 'dec_abs_level'], ['7.4.12.11', RCS, 15069, 'ZeroPos'], ['7.4.12.11', RCS, 15073, 'greater than ZeroPos']] },
            process: { text: '9.3.3.12 — baseLevel 0의 cRiceParam, 모든 bin bypass.', refs: [['9.3.3.12', DAB, 38827, 'baseLevel set equal to 0'], ['9.3.4.2.1', CTXG, 39972, 'bypass']] } },
          { id: 'coeff_sign_flag', name: 'coeff_sign_flag', where: '`residual_coding( )` · `residual_ts_coding( )`', short: '레벨의 부호', tags: ['res', 'ctx'],
            syntax: { text: '`residual_coding( )`은 서브블록 끝에서 AbsLevel > 0인(부호 숨김 자리 빼고) 계수마다, `residual_ts_coding( )`은 첫 패스의 sig 바로 뒤에 읽는다(ae(v)).', refs: [['7.3.11.11', RC, 9748, 'signHiddenFlag'], ['7.3.11.11', RC, 9752, 'coeff_sign_flag'], ['7.3.11.11', RC, 10034, 'coeff_sign_flag']] },
            semantics: { text: '0이면 양수, 1이면 음수. 없으면 0.', refs: [['7.4.12.11', RCS, 15079, 'positive value'], ['7.4.12.11', RCS, 15083, 'inferred to be equal to 0']] },
            process: { text: '변환 생략 구문의 첫 패스 범위(그리고 `sh_ts_residual_coding_disabled_flag` 0)면 문맥 bin(9.3.4.2.10), 그 밖은 bypass.', refs: [['9.3.4.2.1', CTXG, 39981, 'lastScanPosPass1'], ['9.3.4.2.1', CTXG, 39991, 'lastScanPosPass1'], ['9.3.4.2.10', TSS, 40418, 'leftSign']] } }
        ] },
        { title: '변수 — CABAC', items: [
          { id: 'initType', name: 'initType', kind: 'var', where: '9.3.2.2', short: '초기화 표 갈래 (0·1·2)', tags: ['init'],
            derive: { text: 'I면 0, P면 `sh_cabac_init_flag` ? 2 : 1, B면 `sh_cabac_init_flag` ? 1 : 2(식 1528).', refs: [['9.3.2.2', ICV, 31066, '(1528)']] },
            semantics: { text: 'Table 51의 세 ctxIdx 범위 가운데 하나를 고른다.', refs: [['9.3.2.2', ICV, 31061, 'initType']] },
            process: { text: 'ctxIdxOffset(그 initType에서 가장 작은 ctxIdx).', refs: [['9.3.4.2.1', CTXG, 38913, 'initType']] } },
          { id: 'pStateIdx0', name: 'pStateIdx0 · pStateIdx1', kind: 'var', where: '9.3.2.2 · 9.3.4.3.2.2', short: '문맥 변수의 두 확률 상태', tags: ['ctx', 'init'],
            derive: { text: '초기화: preCtxState << 3과 << 7(식 1527). bin마다: 식 1595로 1023·16383 × binVal 쪽으로 1/2^shift씩.', refs: [['9.3.2.2', ICV, 31057, '(1527)'], ['9.3.4.3.2.2', STT, 40526, '(1595)']] },
            semantics: { text: '확률 상태 인덱스(NOTE — 9.3.4.3에서 더 설명).', refs: [['9.3.2.2', ICV, 31059, 'probability state indices']] },
            process: { text: 'pState = pStateIdx1 + 16 × pStateIdx0 → valMps·ivlLpsRange(식 1593). WPP 저장·동기화의 대상.', refs: [['9.3.4.3.2.1', ADD, 40500, 'pStateIdx1'], ['9.3.2.3', STO, 37775, 'pStateIdx0']] } },
          { id: 'shiftIdx', name: 'shiftIdx', kind: 'var', where: 'Table 52 ~ 126', short: '문맥마다의 적응 속도', tags: ['ctx'],
            derive: { text: '문맥 변수마다 initValue 표에 함께 적혀 있다.', refs: [['9.3.4.3.2.2', STT, 40518, '9.3.2.2']] },
            semantics: { text: 'shift0 = ( shiftIdx >> 2 ) + 2, shift1 = ( shiftIdx & 3 ) + 3 + shift0(식 1594).', refs: [['9.3.4.3.2.2', STT, 40521, '(1594)']] },
            process: { text: '상태 전이의 두 시프트(식 1595).', refs: [['9.3.4.3.2.2', STT, 40525, 'shift0']] } },
          { id: 'ctxInc', name: 'ctxInc · ctxIdxOffset · ctxIdx', kind: 'var', where: '9.3.4.2.1', short: '문맥 번호', tags: ['ctx'],
            derive: { text: 'ctxInc는 Table 132 칸(또는 그 절), ctxIdxOffset은 그 initType에서 구문 요소의 가장 작은 ctxIdx, ctxIdx = 둘의 합.', refs: [['9.3.4.2.1', CTXG, 38911, 'ctxInc'], ['9.3.4.2.1', CTXG, 38913, 'ctxIdxOffset'], ['9.3.4.2.1', CTXG, 38915, 'ctxIdx']] },
            semantics: { text: 'ctxTable(Table 51)과 함께 문맥 변수 하나를 가리킨다.', refs: [['9.3.4.2.1', CTXG, 38909, 'ctxTable']] },
            process: { text: 'DecodeDecision( ctxTable, ctxIdx ).', refs: [['9.3.4.3.1', ADG, 40468, 'DecodeDecision( ctxTable, ctxIdx )']] } },
          { id: 'ivlCurrRange', name: 'ivlCurrRange · ivlOffset', kind: 'var', where: '9.3.2.5 · 9.3.4.3', short: '엔진의 구간 폭과 위치', tags: ['engine'],
            derive: { text: '초기화 510과 read_bits( 9 )(9.3.2.5), bin마다 9.3.4.3.2 ~ 9.3.4.3.5가 고친다.', refs: [['9.3.2.5', IAE, 37799, 'ivlCurrRange']] },
            semantics: { text: '산술 복호 엔진의 상태. ivlOffset이 510·511이 되거나 과정 뒤에 ivlCurrRange 이상이 되는 데이터는 금지.', refs: [['9.3.2.5', IAE, 37801, '510 or 511'], ['9.3.4.3.3', REN, 40544, 'ivlCurrRange']] },
            process: { text: 'qRangeIdx = ivlCurrRange >> 5(식 1592), 재정규화 기준 256.', refs: [['9.3.4.3.2.1', ADD, 40496, 'qRangeIdx'], ['9.3.4.3.3', REN, 40538, '256']] } },
          { id: 'valMps', name: 'valMps · ivlLpsRange', kind: 'var', where: '9.3.4.3.2.1', short: 'MPS 값과 LPS 구간 폭', tags: ['engine', 'ctx'],
            derive: { text: 'valMps = pState >> 14, ivlLpsRange = ( qRangeIdx × ( ( valMps ? 32767 − pState : pState ) >> 9 ) >> 1 ) + 4(식 1593).', refs: [['9.3.4.3.2.1', ADD, 40501, 'valMps'], ['9.3.4.3.2.1', ADD, 40502, '(1593)']] },
            semantics: { text: '확률이 높은 bin 값(MPS)과 LPS 쪽 구간 폭.', refs: [['9.3.4.3.1', ADG, 40474, 'MPS']] },
            process: { text: 'ivlOffset이 MPS 구간 밖이면 bin = 1 − valMps.', refs: [['9.3.4.3.2.1', ADD, 40506, '1 − valMps']] } },
          { id: 'StatCoeff', name: 'StatCoeff · HistValue', kind: 'var', where: '9.3.2.1 · 7.3.11.11', short: 'TU 사이로 잇는 Rice 통계', tags: ['rice', 'init'],
            derive: { text: '초기화 때 식 1522, TU의 첫 0 아닌 `abs_remainder`·`dec_abs_level`에서 한 번 갱신. HistValue = 1 << StatCoeff[ cIdx ](플래그 0이면 0).', refs: [['9.3.2.1', IG, 31002, '(1522)'], ['7.3.11.11', RC, 9339, 'HistValue'], ['7.3.11.11', RC, 9623, 'StatCoeff']] },
            semantics: { text: '앞 TU들의 크기 통계로 Rice 파라미터 유도를 시작한다.', refs: [['7.4.3.22', SPSRS, 12863, 'statistics accumulated from previous TUs']] },
            process: { text: '9.3.3.2의 locSumAbs에서 블록 밖 이웃 자리를 HistValue로 채운다.', refs: [['9.3.3.2', RICE, 38438, 'HistValue'], ['9.3.3.2', RICE, 38444, 'HistValue']] } }
        ] },
        { title: '변수 — 잔차', items: [
          { id: 'remBinsPass1', name: 'remBinsPass1', kind: 'var', where: '7.3.11.11', short: '첫 패스의 문맥 bin 예산', tags: ['res'],
            derive: { text: '( ( 1 << ( Log2ZoTbWidth + Log2ZoTbHeight ) ) × 7 ) >> 2로 시작해 첫 패스 문맥 bin마다 1 줄인다.', refs: [['7.3.11.11', RC, 9282, 'remBinsPass1'], ['7.3.11.11', RC, 9509, 'remBinsPass1']] },
            semantics: { text: '구문 표의 변수 — 첫 패스를 계속할지 정한다.', refs: [['7.3.11.11', RC, 9488, 'remBinsPass1 >= 4']] },
            process: { text: '4 아래로 떨어지면 남은 위치를 `dec_abs_level`로 읽는다.', refs: [['7.3.11.11', RC, 9590, 'firstPosMode1'], ['7.3.11.11', RC, 9652, 'firstPosMode1']] } },
          { id: 'locSumAbsPass1', name: 'locSumAbsPass1 · locNumSig', kind: 'var', where: '9.3.4.2.7', short: '이웃의 첫 패스 크기 합 · 유효 수', tags: ['res', 'ctx'],
            derive: { text: '오른쪽 둘·아래 둘·오른쪽 아래 하나(변환 생략 구문은 왼쪽·위)의 AbsLevelPass1 합과 sig 합(식 1572).', refs: [['9.3.4.2.7', LOC, 40303, '(1572)'], ['9.3.4.2.7', LOC, 40285, 'transform_skip_flag']] },
            semantics: { text: '문맥 선택을 위한 지역 통계.', refs: [['9.3.4.2.7', LOC, 40279, 'locNumSig']] },
            process: { text: '`sig_coeff_flag`(식 1574·1575)와 gt1·par·gt3의 ctxOffset(9.3.4.2.9).', refs: [['9.3.4.2.8', SIG, 40337, 'locSumAbsPass1'], ['9.3.4.2.9', GTX, 40390, 'locNumSig']] } },
          { id: 'cRiceParam', name: 'cRiceParam · locSumAbs', kind: 'var', where: '9.3.3.2', short: 'Rice 파라미터', tags: ['rice', 'res'],
            derive: { text: 'locSumAbs(이웃 AbsLevel 합) → Clip3( 0, 31, ( · >> shiftVal ) − baseLevel × 5 ) → Table 128 + shiftVal(식 1535·1536).', refs: [['9.3.3.2', RICE, 38470, '(1535)'], ['9.3.3.2', RICE, 38472, 'Table 128'], ['9.3.3.2', RICE, 38474, '(1536)']] },
            semantics: { text: '`abs_remainder`·`dec_abs_level` 이진화의 파라미터.', refs: [['9.3.3.2', RICE, 38428, 'cRiceParam']] },
            process: { text: 'cMax = 6 << cRiceParam, 뒤 EGk의 k = cRiceParam + 1, ZeroPos.', refs: [['9.3.3.11', ARB, 38801, '(1546)'], ['9.3.3.11', ARB, 38819, 'cRiceParam + 1'], ['9.3.3.2', RICE, 38478, '(1537)']] } },
          { id: 'ZeroPos', name: 'ZeroPos', kind: 'var', where: '9.3.3.2', short: '`dec_abs_level`에서 0의 자리', tags: ['rice', 'res'],
            derive: { text: 'baseLevel 0일 때 ( QState < 2 ? 1 : 2 ) << cRiceParam(식 1537).', refs: [['9.3.3.2', RICE, 38476, 'baseLevel is equal to 0'], ['9.3.3.2', RICE, 38478, '(1537)']] },
            semantics: { text: '`dec_abs_level`이 이 값이면 AbsLevel 0.', refs: [['7.4.12.11', RCS, 15069, 'ZeroPos']] },
            process: { text: '`dec_abs_level` → AbsLevel 대응(7.4.12.11).', refs: [['7.4.12.11', RCS, 15071, 'ZeroPos'], ['7.4.12.11', RCS, 15073, 'ZeroPos']] } },
          { id: 'LastSignificantCoeffX', name: 'LastSignificantCoeffX · Y', kind: 'var', where: '7.4.12.11', short: '마지막 유효 계수 위치', tags: ['res'],
            derive: { text: 'suffix가 없으면 prefix, 있으면 ( 1 << ( ( prefix >> 1 ) − 1 ) ) × ( 2 + ( prefix & 1 ) ) + suffix, 반대 모서리 플래그면 ( 1 << Log2Zo ) − 1에서 뺀다(식 199 ~ 204).', refs: [['7.4.12.11', RCS, 14969, '(199)'], ['7.4.12.11', RCS, 14973, '(200)'], ['7.4.12.11', RCS, 14978, '(201)']] },
            semantics: { text: '스캔 차례로 마지막 유효 계수의 열·행.', refs: [['7.4.12.11', RCS, 14965, 'LastSignificantCoeffX']] },
            process: { text: '스캔 시작 위치(do-while), 그 자리의 sig 추론, gt1 문맥(식 1583).', refs: [['7.3.11.11', RC, 9391, 'LastSignificantCoeffX'], ['9.3.4.2.9', GTX, 40394, 'LastSignificantCoeffX']] } }
        ] }
      ]
    },

    quiz: [
      { q: 'ue(v)로 비트 `00110`을 읽으면 값은? 같은 비트를 se(v)로 읽으면?',
        a: '0 두 개 뒤 1에서 멈춰 leadingZeroBits = 2, 뒤 두 비트 10 = 2 → codeNum = ( 2^2 − 1 ) + 2 = 5(식 1521). ue(v)는 5, se(v)는 (−1)^( 5 + 1 ) × Ceil( 5 ÷ 2 ) = 3(Table 50).',
        refs: [['9.2.1', EGG, 30883, '(1520)'], ['9.2.1', EGG, 30888, '(1521)'], ['9.2.2', EGS, 30950, 'Ceil( k ÷ 2 )']] },
      { q: 'TR( cMax = 24, cRiceParam = 2 )로 9를 이진화하면? 24라면?',
        a: '9: prefixVal = 9 >> 2 = 2 < 24 >> 2 = 6 → 110, cMax > 9이고 cRiceParam > 0이라 뒤 9 − 8 = 1을 FL( cMax 3 ) 2비트 01 → 11001. 24: prefixVal 6 = 6이라 1 여섯 개 111111, cMax > 값이 아니라 뒤가 없다.',
        refs: [['9.3.3.3', TRB, 38500, '(1538)'], ['9.3.3.3', TRB, 38506, 'all bins being equal to 1'], ['9.3.3.3', TRB, 38602, 'cMax is greater than symbolVal']] },
      { q: '`intra_luma_mpm_remainder`는 TB( cMax 60 )다. 값 2와 3의 bin 문자열은?',
        a: 'n = 61, k = Floor( Log2( 61 ) ) = 5, u = 64 − 61 = 3(식 1540). 2 < 3이라 5비트 00010, 3 ≥ 3이라 3 + 3 = 6을 6비트 000110.',
        refs: [['9.3.3.4', TBB, 38617, '(1540)'], ['9.3.3.1', BG, 38067, 'intra_luma_mpm_remainder']] },
      { q: '`alf_ctb_flag` ctxIdx 12는 initValue ' + TB.INIT[0].iv[12] + ', shiftIdx ' + TB.INIT[0].sh[12] + '다. SliceQpY = 32일 때 pStateIdx0·pStateIdx1과 valMps는?',
        a: 'slopeIdx 0, offsetIdx 4 → m = −4, n = 73. preCtxState = Clip3( 1, 127, ( ( −4 × 16 ) >> 1 ) + 73 ) = 41 → pStateIdx0 = 328, pStateIdx1 = 5248(식 1524 ~ 1527). pState = 5248 + 16 × 328 = 10496 < 16384라 valMps = 0.',
        refs: [['9.3.2.2', ICV, 31043, '(1524)'], ['9.3.2.2', ICV, 31052, '(1526)'], ['9.3.2.2', ICV, 31057, '(1527)'], ['9.3.4.3.2.1', ADD, 40501, 'valMps']] },
      { q: '바로 위 문맥(328, 5248, shiftIdx 4)으로 bin 1을 복호했다. 상태는 어떻게 바뀌나?',
        a: 'shift0 = 1 + 2 = 3, shift1 = 0 + 3 + 3 = 6(식 1594). pStateIdx0 = 328 − 41 + ( 1023 >> 3 = 127 ) = 414, pStateIdx1 = 5248 − 82 + ( 16383 >> 6 = 255 ) = 5421(식 1595). 빠른 쪽이 26%, 느린 쪽이 3% 남짓 올랐다.',
        refs: [['9.3.4.3.2.2', STT, 40521, '(1594)'], ['9.3.4.3.2.2', STT, 40526, '(1595)']] },
      { q: '엔진 초기화 직후(ivlCurrRange 510, ivlOffset 0) 그 문맥(328, 5248)으로 DecodeDecision을 하면 bin과 ivlCurrRange는?',
        a: 'qRangeIdx = 510 >> 5 = 15, pState 10496, valMps 0, ivlLpsRange = ( 15 × ( 10496 >> 9 = 20 ) >> 1 ) + 4 = 154(식 1593). ivlCurrRange = 510 − 154 = 356, ivlOffset 0 < 356이라 bin = valMps = 0이고, 356 ≥ 256이라 재정규화 없이 비트를 읽지 않는다.',
        refs: [['9.3.4.3.2.1', ADD, 40496, '(1592)'], ['9.3.4.3.2.1', ADD, 40502, '(1593)'], ['9.3.4.3.3', REN, 40540, 'no renormalization is needed']] },
      { q: 'B 슬라이스, `sh_cabac_init_flag` = 1이다. `sig_coeff_flag`의 ctxInc 5는 몇 번 ctxIdx의 initValue를 쓰나?',
        a: 'B이고 플래그 1이라 initType 1(식 1528). Table 51의 `sig_coeff_flag` initType 1 범위가 63..125라 ctxIdxOffset = 63, ctxIdx = 5 + 63 = 68 — Table 123의 68번 값 ' + TB.INIT.filter(function (t) { return t.t === 123; })[0].iv[68] + '.',
        refs: [['9.3.2.2', ICV, 31066, '(1528)'], ['9.3.2.2', ICV, 31061, 'Table 51'], ['9.3.4.2.1', CTXG, 38915, 'sum of ctxInc and ctxIdxOffset']] },
      { q: '`cu_qp_delta_abs` = 7의 bin 문자열과, 그 가운데 문맥 bin 수는?',
        a: '앞 TR( Min( 7, 5 ) = 5, cMax 5 ) = 11111, 앞 값이 4보다 커서 뒤 EG0( 7 − 5 = 2 ) = 101 → 11111101(9.3.3.10). Table 132는 binIdx 0·1·2·3·4가 ctxInc 0·1·1·1·1, ≥5가 bypass라 문맥 bin 5개, bypass 3개.',
        refs: [['9.3.3.10', CQP, 38761, '(1543)'], ['9.3.3.10', CQP, 38765, 'greater than 4'], ['9.3.4.2.1', CTXG, 39849, 'bypass']] },
      { q: 'LastSignificantCoeffX = 13인 16×16 루마 블록이다. `last_sig_coeff_x_prefix`·`suffix`는? prefix의 bin마다 ctxInc는?',
        a: 'prefix 7이면 ( 1 << 2 ) × ( 2 + 1 ) = 12부터 4개를 가리켜 suffix 1(식 200). prefix 7은 TR( cMax ( 4 << 1 ) − 1 = 7 )이라 1 일곱 개(끝 0 없음). ctxOffset = offsetY[ 3 ] = 6, ctxShift = ( 4 + 1 ) >> 2 = 1이라 bin 0..6의 ctxInc는 6·6·7·7·8·8·9(식 1556·1557). suffix는 FL 2비트 01, bypass.',
        refs: [['7.4.12.11', RCS, 14973, '(200)'], ['9.3.4.2.4', LAST, 40177, '(1556)'], ['9.3.4.2.4', LAST, 40183, '(1557)'], ['9.3.3.1', BG, 38377, 'last_sig_coeff_x_suffix']] },
      { q: '루마, QState 2, d = xC + yC = 3, 이웃 locSumAbsPass1 = 3이다. `sig_coeff_flag`의 ctxInc는? QState가 0이라면?',
        a: '12 × Max( 0, 2 − 1 ) + Min( ( 3 + 1 ) >> 1, 3 ) + ( 3 < 5 ? 4 ) = 12 + 2 + 4 = 18(식 1574). QState 0이면 앞 항이 0이라 6.',
        refs: [['9.3.4.2.8', SIG, 40337, '(1574)']] },
      { q: '`dec_abs_level` 자리의 이웃 AbsLevel 합(locSumAbs)이 20이다(rrc 확장 꺼짐). cRiceParam과 ZeroPos는(QState 0과 2)? 같은 합에서 `abs_remainder`의 cRiceParam은?',
        a: 'baseLevel 0 → Clip3( 0, 31, 20 ) = 20 → Table 128에서 2. ZeroPos = 1 << 2 = 4(QState 0), 2 << 2 = 8(QState 2)(식 1537). `abs_remainder`는 baseLevel 4라 20 − 20 = 0 → cRiceParam 0.',
        refs: [['9.3.3.2', RICE, 38470, '(1535)'], ['9.3.3.2', RICE, 38478, '(1537)'], ['9.3.3.11', ARB, 38787, 'baseLevel is set equal to 4']] },
      { q: '8×6 CTU 그림을 2×2 타일(4 + 4열, 3 + 3행)로 나누고 WPP를 켰다. 슬라이스 하나일 때 NumEntryPoints와, CTU ( 0, 1 )·( 0, 3 )의 시작 방식은?',
        a: '타일 넷 × 타일 안 CTU 행 셋 = 부분 집합 12개라 NumEntryPoints = 11(식 141). ( 0, 1 )은 타일 안 행의 첫 CTU이고 위 CTU ( 0, 0 )이 같은 타일이라 동기화, ( 0, 3 )은 타일의 첫 CTU라 9.3.2.2로 초기화한다.',
        refs: [['7.4.8', SHS, 13628, '(141)'], ['7.4.8', SHS, 13651, 'tile-specific CTU rows'], ['9.3.2.1', IG, 31004, 'first CTU in a slice or tile'], ['9.3.2.1', IG, 31018, '9.3.2.4']] }
    ],

    ecm: {
      text: 'ECM(JVET-AP2025)의 엔트로피 복호 관련 절: 산술 엔진 정밀도 확장(4.6.1 — 두 확률 상태를 모두 15비트로, LPS 구간 계산 변경), 슬라이스 유형별 갱신 창 크기(4.6.2), CU 유형에 따른 인트라·인터 문맥 모델 전환(4.6.3), 적응 가중 다중 가설 확률 추정·앞 인터 슬라이스에서 문맥 초기화·창 크기 조정(4.6.4), 위 CTU의 bin으로 문맥을 미리 맞추는 Spatial CABAC tuning(4.6.5). 계수 쪽은 문맥 bin으로 읽는 gtX 플래그 수를 늘리고 패리티를 bypass로 옮김(4.3.13), sig 확률로 gt1을 예측하는 계수 부호화(4.3.13.1), LFNST/NSPT 계수의 문맥(4.3.13.2), 마지막 위치의 보조 prefix(4.3.15), 이웃 넓이로 고르는 `split_cu_flag` 문맥(4.2.46).',
      refs: [['4.6.1', 'Extended precision', 4082, '', 'ecm'], ['4.6.1', 'Extended precision', 4084, '15 bits', 'ecm'], ['4.6.2', 'Slice-type-based window size', 4094, '', 'ecm'],
        ['4.6.3', 'CABAC inter/intra model switching', 4100, '', 'ecm'], ['4.6.4', 'Improved probability estimation for CABAC', 4104, '', 'ecm'], ['4.6.4', 'Improved probability estimation for CABAC', 4116, 'previously coded picture', 'ecm'],
        ['4.6.5', 'Spatial CABAC tuning', 4122, '', 'ecm'], ['4.3.13', 'Transform coefficient coding', 3263, '', 'ecm'], ['4.3.13.1', 'Predictive transform coefficient coding', 3277, '', 'ecm'],
        ['4.3.13.2', 'NSPT/LFNST Context modeling for transform coefficient coding', 3293, '', 'ecm'], ['4.3.15', 'Last significant coefficient position signaling with secondary prefix', 3337, '', 'ecm'],
        ['4.2.46', 'Split CU flag context derivation', 3020, '', 'ecm']]
    }
  };

})();
