export const CONST = -9.5260;
export const SEX_COEF = 1.6128;
export const AGE_COEF = 0.08440;
export const TYPICAL_COEF = 2.7112;
export const NON_ANGINAL_COEF = -0.4675;

export const AGE_TYPICAL_COEF = -0.0187;
export const AGE_RF_COEF = -0.0131;
export const TYPICAL_RF_COEF = -0.2799;
export const SEX_RF_COEF = -0.2091;

export const AVAILABLE_TESTS = [
  'ccta',
  'stress_ecg',
  'stress_echo',
  'spect',
  'pet',
  'stress_cmr',
];

export const FFR_VALIDATED_TESTS = [
  'spect',
  'pet',
  'stress_cmr',
];

export const RISK_FACTORS = [
  "Diabetes",
  "Current/Past Smoking",
  "Dyslipidemia",
  "Hypertension",
  "Family History of Early CAD",
];

export const RISK_FACTORS_VI = {
  "Diabetes": "Đái tháo đường",
  "Current/Past Smoking": "Đang/Đã từng hút thuốc lá",
  "Dyslipidemia": "Rối loạn mỡ máu",
  "Hypertension": "Tăng huyết áp",
  "Family History of Early CAD": "Tiền sử gia đình mắc bệnh mạch vành sớm"
};

export const MIN_AGE = 18;
export const MAX_AGE = 100;
export const VALIDATED_AGE_RANGE = [30, 79];
