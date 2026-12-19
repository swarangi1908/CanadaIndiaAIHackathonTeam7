/**
 * Mr. Shah's admission note (challenge case), written only from the facts given in the brief.
 * Evidence spans in extraction.ts are located in this string at runtime, so the wording here
 * can change freely as long as each evidence snippet still appears in it.
 */
export const MR_SHAH_NOTE_ID = 'note-shah-ed-admission'

export const MR_SHAH_NOTE = `EMERGENCY DEPARTMENT ADMISSION NOTE

Patient: Mr. Shah
Age / sex: 64 / M
Source of history: patient

CHIEF COMPLAINT
Shortness of breath and sweating; no chest pain.

HISTORY OF PRESENTING ILLNESS
Mr. Shah is a 64-year-old man who presents approximately 3 hours after the acute onset of shortness of breath and profuse sweating while walking to his car. He reports associated nausea and lightheadedness. He denies chest pain or pressure. Over the preceding week he has noticed increasing fatigue and exertional dyspnoea.

PAST MEDICAL HISTORY
Type 2 diabetes mellitus (15 years). Chronic kidney disease, stage G3b. Hypertension. Dyslipidaemia. Peripheral arterial disease. Obesity. Obstructive sleep apnoea on CPAP. Gastro-oesophageal reflux disease (GERD). No prior myocardial infarction.

MEDICATIONS
Perindopril 4 mg, amlodipine 10 mg, bisoprolol 5 mg, indapamide 1.25 mg, metformin 500 mg BID, empagliflozin 10 mg, semaglutide 1 mg weekly, insulin glargine 24 units nightly, atorvastatin 40 mg, ASA 81 mg, pantoprazole 40 mg.

SOCIAL AND FAMILY HISTORY
Ex-smoker, 30 pack-years; quit 5 years ago. Father died of myocardial infarction at age 58.

VITAL SIGNS
BP 148/92 mmHg, HR 98 bpm, RR 24/min, temperature 36.5 °C, SpO₂ 94% on room air. Weight 94 kg, BMI 32.5.

INVESTIGATIONS
Haematology: Hb 118 g/L, WBC 10.8 × 10⁹/L, platelets 264 × 10⁹/L.
Chemistry: Na 136 mmol/L, K 4.8 mmol/L, Cl 103 mmol/L, HCO₃ 22 mmol/L, urea 13.8 mmol/L, creatinine 186 µmol/L (eGFR 34 mL/min/1.73 m²), glucose 12.4 mmol/L, Mg 0.82 mmol/L, Ca 2.28 mmol/L, albumin 38 g/L, ALT 32 U/L, AST 46 U/L, lactate 1.8 mmol/L.
Cardiac markers: high-sensitivity troponin I 185 ng/L at presentation (0 h), rising to 342 ng/L at 3 h. NT-proBNP 1,240 ng/L.

ECG
Normal sinus rhythm at 96 bpm. T-wave inversions and pathological Q waves. No ST-segment elevation or depression. No prior ECG available for comparison.

CHEST X-RAY
Mild pulmonary vascular congestion.`

/** Complaint text sent to the model's symptom parser (same wording as MR_SHAH in mi_predictor.py). */
export const MR_SHAH_COMPLAINT_TEXT =
  'Acute onset of shortness of breath and profuse sweating while walking to his car. ' +
  'Associated nausea and lightheadedness. Denies chest pain or pressure. ' +
  'Increasing fatigue and exertional dyspnea over the preceding week.'
