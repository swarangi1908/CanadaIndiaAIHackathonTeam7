/**
 * Mock Cohere extraction for Mr. Shah, mapped to the model's vocabulary
 * (mi_model_export.json → vocab). Evidence is stored as the snippet text only;
 * api/client.ts finds start/end in the note at runtime (no hard-coded offsets).
 */
import type { ExtractedField, NotUsedFact } from '@/types'

/** A field before its evidence has been located in the note. */
export type MockField = Omit<ExtractedField, 'evidence'> & { evidenceText?: string }
export type MockNotUsedFact = Omit<NotUsedFact, 'evidence'> & { evidenceText?: string }

const PRESENCE = ['Present', 'Absent']

/** Model vocabulary for ECG fields (mi_model_export.json → vocab.ecg). */
export const ECG_VOCAB = {
  rhythm: ['Atrial fibrillation', 'Normal sinus', 'Sinus bradycardia', 'Sinus tachycardia'],
  st_segment: ['Depression', 'Elevation', 'Normal'],
  t_wave: ['Inverted', 'Nonspecific abnormality', 'Normal', 'Peaked'],
  q_wave: ['Normal', 'Pathological'],
}

export const MOCK_FIELDS: MockField[] = [
  // Demographics
  { key: 'age', label: 'Age', group: 'Demographics', value: 64, unit: 'years', modelInput: 'age', evidenceText: '64-year-old man' },
  { key: 'sex', label: 'Sex', group: 'Demographics', value: 'M', modelInput: 'sex', options: ['M', 'F'], evidenceText: '64-year-old man' },

  // History (model comorbidity categories)
  { key: 'cm_diabetes', label: 'Diabetes', group: 'History', value: 'Present', modelInput: 'Diabetes', options: PRESENCE, evidenceText: 'Type 2 diabetes mellitus (15 years)' },
  { key: 'cm_ckd', label: 'Chronic kidney disease', group: 'History', value: 'Present', modelInput: 'Chronic kidney disease', options: PRESENCE, evidenceText: 'Chronic kidney disease, stage G3b' },
  { key: 'cm_pvd', label: 'Peripheral vascular disease', group: 'History', value: 'Present', modelInput: 'Peripheral vascular disease', options: PRESENCE, evidenceText: 'Peripheral arterial disease' },

  // Symptoms (model admission-reason categories)
  { key: 'ar_sob', label: 'Shortness of breath', group: 'Symptoms', value: 'Present', modelInput: 'Shortness of breath', options: PRESENCE, evidenceText: 'acute onset of shortness of breath' },
  { key: 'ar_sweating', label: 'Sweating', group: 'Symptoms', value: 'Present', modelInput: 'Sweating', options: PRESENCE, evidenceText: 'profuse sweating' },
  { key: 'ar_nausea', label: 'Nausea', group: 'Symptoms', value: 'Present', modelInput: 'Nausea', options: PRESENCE, evidenceText: 'associated nausea' },
  { key: 'ar_lightheaded', label: 'Lightheadedness', group: 'Symptoms', value: 'Present', modelInput: 'Lightheadedness', options: PRESENCE, evidenceText: 'lightheadedness' },
  { key: 'ar_fatigue', label: 'Fatigue or weakness', group: 'Symptoms', value: 'Present', modelInput: 'Fatigue or weakness', options: PRESENCE, evidenceText: 'increasing fatigue' },
  { key: 'ar_exercise', label: 'Reduced exercise tolerance', group: 'Symptoms', value: 'Present', modelInput: 'Reduced exercise tolerance', options: PRESENCE, evidenceText: 'exertional dyspnoea' },
  { key: 'ar_chest', label: 'Chest pain or discomfort', group: 'Symptoms', value: 'Absent', modelInput: 'Chest discomfort', options: PRESENCE, evidenceText: 'denies chest pain or pressure' },

  // Troponin (High-sensitivity troponin I, series [185, 342])
  { key: 'trop_first', label: 'hs-troponin I: first (0 h)', group: 'Troponin', value: 185, unit: 'ng/L', modelInput: 'lab_high_sensitivity_troponin_i_first', evidenceText: '185 ng/L' },
  { key: 'trop_max', label: 'hs-troponin I: max', group: 'Troponin', value: 342, unit: 'ng/L', modelInput: 'lab_high_sensitivity_troponin_i_max', evidenceText: '342 ng/L' },
  { key: 'trop_latest', label: 'hs-troponin I: latest (3 h)', group: 'Troponin', value: 342, unit: 'ng/L', modelInput: 'lab_high_sensitivity_troponin_i_last', evidenceText: '342 ng/L' },

  // Labs (first values; the model uses the first result of each)
  { key: 'lab_glucose', label: 'Glucose', group: 'Labs', value: 12.4, unit: 'mmol/L', modelInput: 'glucose', evidenceText: 'glucose 12.4 mmol/L' },
  { key: 'lab_potassium', label: 'Potassium', group: 'Labs', value: 4.8, unit: 'mmol/L', modelInput: 'potassium', evidenceText: 'K 4.8 mmol/L' },
  { key: 'lab_creatinine', label: 'Creatinine', group: 'Labs', value: 186, unit: 'µmol/L', modelInput: 'creatinine', evidenceText: 'creatinine 186 µmol/L' },
  { key: 'lab_egfr', label: 'eGFR (computed by the model)', group: 'Labs', value: 34, unit: 'mL/min/1.73 m²', modelInput: 'eng_egfr (CKD-EPI 2021 from creatinine, age, sex)', derived: true, evidenceText: 'eGFR 34 mL/min/1.73 m²' },
  { key: 'lab_haemoglobin', label: 'Haemoglobin', group: 'Labs', value: 118, unit: 'g/L', modelInput: 'haemoglobin', evidenceText: 'Hb 118 g/L' },
  { key: 'lab_sodium', label: 'Sodium', group: 'Labs', value: 136, unit: 'mmol/L', modelInput: 'sodium', evidenceText: 'Na 136 mmol/L' },
  { key: 'lab_wbc', label: 'White cell count', group: 'Labs', value: 10.8, unit: '×10⁹/L', modelInput: 'wbc', evidenceText: 'WBC 10.8 × 10⁹/L' },
  { key: 'lab_urea', label: 'Urea', group: 'Labs', value: 13.8, unit: 'mmol/L', modelInput: 'urea', evidenceText: 'urea 13.8 mmol/L' },

  // Vitals
  { key: 'vit_hr', label: 'Heart rate', group: 'Vitals', value: 98, unit: 'bpm', modelInput: 'hr', evidenceText: 'HR 98 bpm' },
  { key: 'vit_sbp', label: 'Systolic BP', group: 'Vitals', value: 148, unit: 'mmHg', modelInput: 'sbp', evidenceText: 'BP 148/92 mmHg' },
  { key: 'vit_dbp', label: 'Diastolic BP', group: 'Vitals', value: 92, unit: 'mmHg', modelInput: 'dbp', evidenceText: 'BP 148/92 mmHg' },
  { key: 'vit_rr', label: 'Respiratory rate', group: 'Vitals', value: 24, unit: 'breaths/min', modelInput: 'respiratory_rate', evidenceText: 'RR 24/min' },
  { key: 'vit_temp', label: 'Temperature', group: 'Vitals', value: 36.5, unit: '°C', modelInput: 'temperature', evidenceText: 'temperature 36.5 °C' },

  // ECG (model vocabulary)
  { key: 'ecg_rhythm', label: 'Rhythm', group: 'ECG', value: 'Normal sinus', modelInput: 'rhythm', options: ECG_VOCAB.rhythm, evidenceText: 'Normal sinus rhythm at 96 bpm' },
  { key: 'ecg_st', label: 'ST segment', group: 'ECG', value: 'Normal', modelInput: 'st_segment', options: ECG_VOCAB.st_segment, evidenceText: 'No ST-segment elevation or depression' },
  { key: 'ecg_t', label: 'T wave', group: 'ECG', value: 'Inverted', modelInput: 't_wave', options: ECG_VOCAB.t_wave, evidenceText: 'T-wave inversions' },
  { key: 'ecg_q', label: 'Q wave', group: 'ECG', value: 'Pathological', modelInput: 'q_wave', options: ECG_VOCAB.q_wave, evidenceText: 'pathological Q waves' },
]

export const MOCK_NOT_USED: MockNotUsedFact[] = [
  // Headline facts (always visible)
  { key: 'nu_ntprobnp', label: 'NT-proBNP', value: '1,240 ng/L', reason: 'Not one of the model’s lab tests', priority: 'headline', evidenceText: 'NT-proBNP 1,240 ng/L' },
  { key: 'nu_spo2', label: 'SpO₂', value: '94% on room air', reason: 'The model’s vital signs have no SpO₂', priority: 'headline', evidenceText: 'SpO₂ 94% on room air' },
  { key: 'nu_smoking', label: 'Smoking history', value: 'Ex-smoker, 30 pack-years', reason: 'No smoking category in the model', priority: 'headline', evidenceText: 'Ex-smoker, 30 pack-years; quit 5 years ago' },
  { key: 'nu_family', label: 'Family history', value: 'Father MI at 58', reason: 'No family-history category in the model', priority: 'headline', evidenceText: 'Father died of myocardial infarction at age 58' },
  { key: 'nu_htn', label: 'Hypertension', value: 'Present', reason: 'Not in the model’s comorbidity list', priority: 'headline', evidenceText: 'Hypertension' },
  { key: 'nu_lipids', label: 'Dyslipidaemia', value: 'Present', reason: 'Not in the model’s comorbidity list', priority: 'headline', evidenceText: 'Dyslipidaemia' },
  { key: 'nu_obesity', label: 'Obesity', value: 'BMI 32.5', reason: 'Not in the comorbidity list; BMI is not an input', priority: 'headline', evidenceText: 'Obesity' },

  // More (behind a toggle)
  { key: 'nu_prior_ecg', label: 'No prior ECG', value: 'No comparison', reason: 'The model cannot tell whether ECG findings are new', priority: 'more', evidenceText: 'No prior ECG available for comparison' },
  { key: 'nu_prior_mi', label: 'No prior MI', value: 'Stated', reason: 'No prior-MI category in the model', priority: 'more', evidenceText: 'No prior myocardial infarction' },
  { key: 'nu_meds', label: 'Medications', value: '11 listed, incl. ASA 81 mg', reason: 'No medication inputs in the dataset', priority: 'more', evidenceText: 'Perindopril 4 mg, amlodipine 10 mg, bisoprolol 5 mg, indapamide 1.25 mg, metformin 500 mg BID, empagliflozin 10 mg, semaglutide 1 mg weekly, insulin glargine 24 units nightly, atorvastatin 40 mg, ASA 81 mg, pantoprazole 40 mg' },
  { key: 'nu_cxr', label: 'Chest X-ray', value: 'Mild pulmonary vascular congestion', reason: 'Imaging findings are not inputs; imaging orders are excluded as a care-process signal', priority: 'more', evidenceText: 'Mild pulmonary vascular congestion' },
  { key: 'nu_osa', label: 'OSA on CPAP', value: 'Present', reason: 'Not in the model’s comorbidity list', priority: 'more', evidenceText: 'Obstructive sleep apnoea on CPAP' },
  { key: 'nu_gerd', label: 'GERD', value: 'Present', reason: 'Not in the model’s comorbidity list', priority: 'more', evidenceText: 'Gastro-oesophageal reflux disease (GERD)' },
  { key: 'nu_weight', label: 'Weight / BMI', value: '94 kg / 32.5', reason: 'Not a model input', priority: 'more', evidenceText: 'Weight 94 kg, BMI 32.5' },
  { key: 'nu_other_labs', label: 'Other labs', value: 'Platelets, Cl, HCO₃, Mg, Ca, albumin, ALT, AST, lactate', reason: 'Not among the model’s 8 lab tests', priority: 'more' },
]

/** What the model's own regex parser (mi_predictor.symptom_flags) finds in the complaint text. */
export const MOCK_SYMPTOM_FLAGS: { flag: string; label: string; present: boolean; negated?: boolean }[] = [
  { flag: 'sx_dyspnea', label: 'Breathlessness', present: true },
  { flag: 'sx_diaphoresis', label: 'Sweating', present: true },
  { flag: 'sx_nausea', label: 'Nausea', present: true },
  { flag: 'sx_syncope_dizzy', label: 'Lightheadedness', present: true },
  { flag: 'sx_fatigue', label: 'Fatigue', present: true },
  { flag: 'sx_chest_pain', label: 'Chest pain', present: false, negated: true },
  { flag: 'sx_radiating', label: 'Radiating pain', present: false },
  { flag: 'sx_palpitations', label: 'Palpitations', present: false },
  { flag: 'sx_epigastric', label: 'Epigastric pain', present: false },
]
