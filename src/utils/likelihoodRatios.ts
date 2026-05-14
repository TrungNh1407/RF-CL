export type Tests = 'stress_ecg' | 'stress_echo' | 'spect' | 'pet' | 'stress_cmr' | 'ccta';

export const ANATOMICAL_POSITIVE_LR: Record<Tests, number> = {
  stress_ecg: 1.53,
  stress_echo: 4.67,
  spect: 2.88,
  pet: 5.87,
  stress_cmr: 4.54,
  ccta: 4.44,
};

export const ANATOMICAL_NEGATIVE_LR: Record<Tests, number> = {
  stress_ecg: 0.68,
  stress_echo: 0.18,
  spect: 0.19,
  pet: 0.12,
  stress_cmr: 0.13,
  ccta: 0.04,
};

export const FUNCTIONAL_POSITIVE_LR: Partial<Record<Tests, number>> & { ccta: number } = {
  spect: 4.21,
  pet: 6.04,
  stress_cmr: 7.10,
  ccta: 1.97,
};

export const FUNCTIONAL_NEGATIVE_LR: Partial<Record<Tests, number>> & { ccta: number } = {
  spect: 0.33,
  pet: 0.13,
  stress_cmr: 0.13,
  ccta: 0.13,
};
