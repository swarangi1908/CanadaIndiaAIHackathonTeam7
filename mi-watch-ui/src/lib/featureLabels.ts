/**
 * Human-readable labels for model columns (mi_model_export.json → columns).
 * Known columns are listed explicitly; anything else falls back to a prefix rule.
 */
const KNOWN: Record<string, string> = {
  age: 'Age',
  sex_male: 'Male sex',
  eng_trop_rose_20pct: 'Troponin rose ≥ 20% between tests',
  eng_trop_log_rise: 'Size of the troponin rise',
  eng_trop_above_url: 'Troponin above the upper reference limit',
  eng_trop_x_low_egfr: 'Troponin level with reduced kidney function',
  lab_high_sensitivity_troponin_i_first: 'First hs-troponin I',
  lab_high_sensitivity_troponin_i_max: 'Highest hs-troponin I',
  lab_high_sensitivity_troponin_i_last: 'Latest hs-troponin I',
  eng_ecg_ischaemia_count: 'Number of ischaemic ECG findings',
  ecg_q_wave_pathological: 'Pathological Q waves',
  ecg_t_wave_inverted: 'T-wave inversion',
  ecg_st_segment_depression: 'ST depression',
  ecg_st_segment_elevation: 'ST elevation',
  ecg_st_segment_normal: 'Normal ST segment',
  eng_egfr: 'eGFR (from creatinine)',
  eng_egfr_lt60: 'eGFR below 60',
  eng_shock_index: 'Shock index (HR / SBP)',
  eng_pulse_pressure: 'Pulse pressure',
  eng_urea_creat_ratio: 'Urea : creatinine ratio',
  eng_hr_range: 'Heart-rate range',
  eng_n_comorbidities: 'Number of comorbidities',
  eng_n_symptoms: 'Number of symptoms in the note',
  eng_atypical: 'Atypical presentation (no chest pain)',
  cm_chronic_kidney_disease: 'Chronic kidney disease',
  cm_diabetes: 'Diabetes',
  cm_peripheral_vascular_disease: 'Peripheral vascular disease',
  sx_syncope_dizzy: 'Lightheadedness or dizziness (note text)',
  sx_diaphoresis: 'Sweating (note text)',
  sx_dyspnea: 'Breathlessness (note text)',
  sx_nausea: 'Nausea (note text)',
  sx_fatigue: 'Fatigue (note text)',
  sx_chest_pain: 'Chest pain (note text)',
  ar_lightheadedness: 'Lightheadedness (reason for visit)',
  ar_sweating: 'Sweating (reason for visit)',
  ar_shortness_of_breath: 'Shortness of breath (reason for visit)',
  ar_chest_discomfort: 'Chest discomfort (reason for visit)',
}

const VITALS: Record<string, string> = {
  hr: 'Heart rate',
  sbp: 'Systolic BP',
  dbp: 'Diastolic BP',
  respiratory_rate: 'Respiratory rate',
  temperature: 'Temperature',
}

function titleCase(snake: string): string {
  const s = snake.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function featureLabel(feature: string): string {
  if (KNOWN[feature]) return KNOWN[feature]
  const vit = feature.match(/^vit_(.+)_(first|min|max)$/)
  if (vit) return `${VITALS[vit[1]] ?? titleCase(vit[1])} (${vit[2]})`
  const lab = feature.match(/^lab_(.+)_first$/)
  if (lab) return `${titleCase(lab[1])} (first result)`
  if (feature.startsWith('cm_')) return `History: ${titleCase(feature.slice(3))}`
  if (feature.startsWith('ar_')) return `${titleCase(feature.slice(3))} (reason for visit)`
  if (feature.startsWith('sx_')) return `${titleCase(feature.slice(3))} (note text)`
  if (feature.startsWith('ecg_')) return `ECG: ${titleCase(feature.slice(4))}`
  if (feature.endsWith('_missing')) return `${featureLabel(feature.replace(/_missing$/, ''))}: missing`
  return titleCase(feature.replace(/^eng_/, ''))
}
