/* VVC 참조 그림 카드 표 — 규격서(JVET-AN2001-v2)의 표에서 스크립트로 옮긴 값이다. 손으로 고치지 않는다.
   NUT[ k ] = [ nal_unit_type 값, 이름, NAL unit 내용과 RBSP 구문 구조, NAL unit type class ]: Table 5(7.4.2.2) — 값 두 개가 한 칸에 든 줄은 둘로 나눴다.
   LEVELS[ k ] = [ Level, general_level_idc, MaxLumaPs(샘플) ]: Table A.2(A.4.1) — level 15.5의 MaxLumaPs 칸은 표에서 '-'라 null.
   CHROMA[ k ] = [ sps_chroma_format_idc, Chroma format, SubWidthC, SubHeightC ]: Table 2(6.2). */
(function () {
  'use strict';
  window.VVC_REFS_TABLES = {
    NUT: [
      ["0", "TRAIL_NUT", "Coded slice of a trailing picture or subpicture* slice_layer_rbsp( )", "VCL"],
      ["1", "STSA_NUT", "Coded slice of an STSA picture or subpicture* slice_layer_rbsp( )", "VCL"],
      ["2", "RADL_NUT", "Coded slice of a RADL picture or subpicture* slice_layer_rbsp( )", "VCL"],
      ["3", "RASL_NUT", "Coded slice of a RASL picture or subpicture* slice_layer_rbsp( )", "VCL"],
      ["4..6", "RSV_VCL_4..RSV_VCL_6", "Reserved non-IRAP VCL NAL unit types", "VCL"],
      ["7", "IDR_W_RADL", "Coded slice of an IDR picture or subpicture* slice_layer_rbsp( )", "VCL"],
      ["8", "IDR_N_LP", "Coded slice of an IDR picture or subpicture* slice_layer_rbsp( )", "VCL"],
      ["9", "CRA_NUT", "Coded slice of a CRA picture or subpicture* slice_layer_rbsp( )", "VCL"],
      ["10", "GDR_NUT", "Coded slice of a GDR picture or subpicture* slice_layer_rbsp( )", "VCL"],
      ["11", "RSV_IRAP_11", "Reserved IRAP VCL NAL unit type", "VCL"],
      ["12", "OPI_NUT", "Operating point information operating_point_information_rbsp( )", "non-VCL"],
      ["13", "DCI_NUT", "Decoding capability information decoding_capability_information_rbsp( )", "non-VCL"],
      ["14", "VPS_NUT", "Video parameter set video_parameter_set_rbsp( )", "non-VCL"],
      ["15", "SPS_NUT", "Sequence parameter set seq_parameter_set_rbsp( )", "non-VCL"],
      ["16", "PPS_NUT", "Picture parameter set pic_parameter_set_rbsp( )", "non-VCL"],
      ["17", "PREFIX_APS_NUT", "Adaptation parameter set adaptation_parameter_set_rbsp( )", "non-VCL"],
      ["18", "SUFFIX_APS_NUT", "Adaptation parameter set adaptation_parameter_set_rbsp( )", "non-VCL"],
      ["19", "PH_NUT", "Picture header picture_header_rbsp( )", "non-VCL"],
      ["20", "AUD_NUT", "AU delimiter access_unit_delimiter_rbsp( )", "non-VCL"],
      ["21", "EOS_NUT", "End of sequence end_of_seq_rbsp( )", "non-VCL"],
      ["22", "EOB_NUT", "End of bitstream end_of_bitstream_rbsp( )", "non-VCL"],
      ["23", "PREFIX_SEI_NUT", "Supplemental enhancement information sei_rbsp( )", "non-VCL"],
      ["24", "SUFFIX_SEI_NUT", "Supplemental enhancement information sei_rbsp( )", "non-VCL"],
      ["25", "FD_NUT", "Filler data filler_data_rbsp( )", "non-VCL"],
      ["26", "RSV_NVCL_26", "Reserved non-VCL NAL unit types", "non-VCL"],
      ["27", "RSV_NVCL_27", "Reserved non-VCL NAL unit types", "non-VCL"],
      ["28..31", "UNSPEC_28..UNSPEC_31", "Unspecified non-VCL NAL unit types", "non-VCL"]
    ],
    LEVELS: [
      ["1.0", 16, 36864],
      ["2.0", 32, 122880],
      ["2.1", 35, 245760],
      ["3.0", 48, 552960],
      ["3.1", 51, 983040],
      ["4.0", 64, 2228224],
      ["4.1", 67, 2228224],
      ["5.0", 80, 8912896],
      ["5.1", 83, 8912896],
      ["5.2", 86, 8912896],
      ["6.0", 96, 35651584],
      ["6.1", 99, 35651584],
      ["6.2", 102, 35651584],
      ["6.3", 105, 80216064],
      ["15.5", 255, null]
    ],
    CHROMA: [
      [0, "Monochrome", 1, 1],
      [1, "4:2:0", 2, 2],
      [2, "4:2:2", 2, 1],
      [3, "4:4:4", 1, 1]
    ]
  };
})();
