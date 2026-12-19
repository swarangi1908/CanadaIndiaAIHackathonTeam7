/**
 * Risk at arrival / 0 h / 3 h. Probabilities and group contributions are snapshots of
 * mi_predictor.py runs on the MR_SHAH record (captured 2026-12-10):
 *   arrival = before-labs model (mi_model_notrop_export.json), no lab results yet
 *   0 h     = full model, troponin [185]
 *   3 h     = full model, troponin [185, 342]  (same as MOCK_PREDICTION)
 * The 6 h projection uses the Decision Lab scenarios (flat 345 / rising 520 ng/L).
 */
import type { RiskTimeline } from '@/types'
import { BEFORE_LABS_THRESHOLDS, MOCK_PREDICTION, MODEL_THRESHOLDS } from './prediction'
import { SCENARIO_PROBABILITIES } from './scenarios'

export const MOCK_TIMELINE: RiskTimeline = {
  points: [
    {
      id: 'arrival',
      label: 'Arrival',
      sublabel: 'before labs',
      model: 'before-labs',
      modelLabel: 'Before-labs model',
      modelValAuroc: 0.8143,
      probability: 0.7720833796292551,
      risk_category: 'high',
      thresholds: BEFORE_LABS_THRESHOLDS,
      contribution_by_group: {
        Symptoms: 1.707,
        ECG: 1.349,
        'Medical history': 0.99,
        'Vital signs': 0.546,
        Demographics: 0.153,
        'Blood tests': -0.014,
      },
      inputsAdded: ['Age and sex', 'History', 'Symptoms', 'Vital signs', 'Arrival ECG'],
      whatChanged: [
        'Triage estimate from the before-labs model (validation AUROC 0.814), before any blood results.',
        'Already in the high zone: ischaemic ECG (T-wave inversions, pathological Q waves), anginal-equivalent symptoms and chronic kidney disease.',
        'Labs not yet resulted are filled with typical values, so blood tests contribute almost nothing here.',
      ],
      missing_inputs: [
        'High-sensitivity troponin I (most important input)',
        'creatinine',
        'glucose',
        'haemoglobin',
        'potassium',
        'sodium',
        'urea',
        'wbc',
      ],
    },
    {
      id: '0h',
      label: '0 h',
      sublabel: 'troponin 185',
      model: 'full',
      modelLabel: 'Full model',
      modelValAuroc: 0.8641,
      probability: 0.8241272012204582,
      risk_category: 'high',
      thresholds: MODEL_THRESHOLDS,
      contribution_by_group: {
        Symptoms: 1.6,
        Troponin: 1.191,
        ECG: 1.178,
        'Medical history': 0.735,
        'Vital signs': 0.459,
        Demographics: 0.178,
        'Blood tests': 0.001,
      },
      inputsAdded: ['First hs-troponin I: 185 ng/L', 'Routine bloods (creatinine 186 µmol/L, glucose 12.4 mmol/L and others)'],
      whatChanged: [
        'First hs-troponin I is 185 ng/L, above the assumed upper reference limit for men (34 ng/L).',
        'Switched to the full model (validation AUROC 0.864); troponin now adds +1.19 to the log-odds.',
        'A repeat troponin is needed to see whether it is rising.',
      ],
      missing_inputs: ['repeat High-sensitivity troponin I (needed to see a rise)'],
    },
    {
      id: '3h',
      label: '3 h',
      sublabel: 'troponin 342',
      model: 'full',
      modelLabel: 'Full model',
      modelValAuroc: 0.8641,
      probability: MOCK_PREDICTION.probability,
      risk_category: MOCK_PREDICTION.risk_category,
      thresholds: MODEL_THRESHOLDS,
      contribution_by_group: MOCK_PREDICTION.contribution_by_group,
      inputsAdded: ['Repeat hs-troponin I: 342 ng/L'],
      whatChanged: [
        'Troponin rose from 185 to 342 ng/L (+85%), which sets the model’s “rose ≥ 20%” flag.',
        'The troponin contribution more than doubles (+1.19 → +2.56 log-odds).',
        'The estimate is now well above the high-risk threshold (5.7%).',
      ],
      missing_inputs: MOCK_PREDICTION.missing_inputs,
    },
  ],
  projection: {
    label: '6 h',
    sublabel: 'pending',
    low: { probability: SCENARIO_PROBABILITIES.trop6Flat, label: 'flat (345 ng/L)' },
    high: { probability: SCENARIO_PROBABILITIES.trop6Rising, label: 'rising (520 ng/L)' },
  },
}
