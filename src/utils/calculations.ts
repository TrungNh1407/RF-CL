import {
  CONST,
  SEX_COEF,
  AGE_COEF,
  TYPICAL_COEF,
  NON_ANGINAL_COEF,
  AGE_TYPICAL_COEF,
  AGE_RF_COEF,
  TYPICAL_RF_COEF,
  SEX_RF_COEF,
} from './constants';
import {
  ANATOMICAL_POSITIVE_LR,
  ANATOMICAL_NEGATIVE_LR,
  FUNCTIONAL_POSITIVE_LR,
  FUNCTIONAL_NEGATIVE_LR,
  Tests,
} from './likelihoodRatios';

export const calculateRfCl = (
  age: number,
  sexBinary: number, // 1: male, 0: female
  symptoms: string, // 'typical', 'atypical', 'non_anginal'
  riskFactors: Record<string, boolean>
): number => {
  const sympTypical = symptoms === 'typical' ? 1 : 0;
  const sympNonAnginal = symptoms === 'non_anginal' ? 1 : 0;

  const rfCount = Object.values(riskFactors).filter(Boolean).length;
  
  let nbRf = 1;
  if (rfCount <= 1) {
    nbRf = 1;
  } else if (rfCount <= 3) {
    nbRf = 2;
  } else {
    nbRf = 3;
  }

  const logit =
    CONST +
    SEX_COEF * sexBinary +
    AGE_COEF * age +
    TYPICAL_COEF * sympTypical +
    NON_ANGINAL_COEF * sympNonAnginal +
    1.494 * nbRf +
    AGE_TYPICAL_COEF * age * sympTypical +
    AGE_RF_COEF * age * nbRf +
    TYPICAL_RF_COEF * sympTypical * nbRf +
    SEX_RF_COEF * sexBinary * nbRf;

  const probability = 1 / (1 + Math.exp(-logit));
  return Math.min(probability * 100, 100);
};

export const calculateCacsCl = (rfCl: number, cacs: number): number => {
  const rfPtp = rfCl / 100;

  const cacs_1_9 = cacs >= 1 && cacs <= 9 ? 1 : 0;
  const cacs_10_99 = cacs >= 10 && cacs <= 99 ? 1 : 0;
  const cacs_100_399 = cacs >= 100 && cacs <= 399 ? 1 : 0;
  const cacs_400_999 = cacs >= 400 && cacs <= 999 ? 1 : 0;
  const cacs_1000 = cacs >= 1000 ? 1 : 0;

  const probability =
    0.0013 +
    rfPtp * 0.2021 +
    cacs_1_9 * 0.0082 +
    cacs_10_99 * 0.0238 +
    cacs_100_399 * 0.1131 +
    cacs_400_999 * 0.2306 +
    cacs_1000 * 0.4040 +
    rfPtp * cacs_1_9 * 0.1311 +
    rfPtp * cacs_10_99 * 0.2909 +
    rfPtp * cacs_100_399 * 0.4077 +
    rfPtp * cacs_400_999 * 0.4658 +
    rfPtp * cacs_1000 * 0.4489;

  return Math.min(probability * 100, 100);
};

export const adjustLikelihoodForTestResults = (
  baseProbability: number,
  testResults: Record<Tests, string | undefined>,
  referenceStandard: 'anatomical' | 'functional' = 'anatomical'
): number => {
  const positiveLr =
    referenceStandard === 'functional'
      ? FUNCTIONAL_POSITIVE_LR
      : ANATOMICAL_POSITIVE_LR;
  const negativeLr =
    referenceStandard === 'functional'
      ? FUNCTIONAL_NEGATIVE_LR
      : ANATOMICAL_NEGATIVE_LR;

  let odds = baseProbability / (100 - baseProbability);

  if (isNaN(odds) || odds === Infinity) return baseProbability;

  for (const [test, result] of Object.entries(testResults)) {
    if (!result) continue;

    if (result === 'Positive') {
      odds *= positiveLr[test as Tests] || 1;
    } else if (result === 'Negative') {
      odds *= negativeLr[test as Tests] || 1;
    }
  }

  return Math.min((odds / (1 + odds)) * 100, 100);
};
