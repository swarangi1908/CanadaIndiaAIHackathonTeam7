/**
 * MOCK prediction for Mr. Shah: same shape as mi_predictor.py → MIPredictor.predict().
 *
 * The values are a static snapshot of `python mi_predictor.py` (MR_SHAH record,
 * mi_model_export.json), captured 2026-12-10. They are still a MOCK: the UI does not
 * call the model. Replace getPrediction() in api/client.ts with the backend call.
 */
import type { Prediction, Thresholds } from '@/types'

/** MOCK: placeholder probability (snapshot of the real predictor output for MR_SHAH). */
export const MOCK_PROBABILITY = 0.9483529822999356

/** Thresholds from mi_model_export.json (rule-out < 1.4%, high ≥ 5.7%). */
export const MODEL_THRESHOLDS: Thresholds = {
  rule_out: 0.014376903461145138,
  high_risk: 0.056837802046236306,
}

/** Thresholds of the before-labs model (mi_model_notrop_export.json). */
export const BEFORE_LABS_THRESHOLDS: Thresholds = {
  rule_out: 0.015512797281689299,
  high_risk: 0.05314590738288384,
}

export const MOCK_PREDICTION: Prediction = {
  probability: MOCK_PROBABILITY,
  probability_percent: Math.round(1000 * MOCK_PROBABILITY) / 10,
  risk_category: 'high',
  thresholds: MODEL_THRESHOLDS,
  top_factors: [
    { feature: 'eng_trop_rose_20pct', group: 'Troponin', direction: 'raises risk', log_odds_contribution: 0.786 },
    { feature: 'eng_ecg_ischaemia_count', group: 'ECG', direction: 'raises risk', log_odds_contribution: 0.743 },
    { feature: 'lab_high_sensitivity_troponin_i_max', group: 'Troponin', direction: 'raises risk', log_odds_contribution: 0.61 },
    { feature: 'cm_chronic_kidney_disease', group: 'Medical history', direction: 'raises risk', log_odds_contribution: 0.573 },
    { feature: 'sx_syncope_dizzy', group: 'Symptoms', direction: 'raises risk', log_odds_contribution: 0.528 },
    { feature: 'lab_high_sensitivity_troponin_i_first', group: 'Troponin', direction: 'raises risk', log_odds_contribution: 0.494 },
    { feature: 'ecg_q_wave_pathological', group: 'ECG', direction: 'raises risk', log_odds_contribution: 0.492 },
    { feature: 'sx_diaphoresis', group: 'Symptoms', direction: 'raises risk', log_odds_contribution: 0.47 },
  ],
  contribution_by_group: {
    Troponin: 2.556,
    Symptoms: 1.6,
    ECG: 1.178,
    'Medical history': 0.735,
    'Vital signs': 0.459,
    Demographics: 0.178,
    'Blood tests': 0.001,
  },
  missing_inputs: [],
  model: {
    type: 'logistic regression',
    cv_auroc_mean: 0.869,
    cv_auroc_sd: 0.0062,
    val_auroc: 0.8641,
    val_prauc: 0.4399,
    val_brier: 0.0382,
    val_calibration_slope: 0.981,
    val_calibration_intercept: -0.019,
    n_labelled: 12000,
    events: 637,
  },
  note: 'Decision support only. Probability from a model trained on synthetic data.',
}
