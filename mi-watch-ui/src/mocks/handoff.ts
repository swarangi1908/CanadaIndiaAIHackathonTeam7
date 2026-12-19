/**
 * AI-drafted handoff notes (mock). Built only from Mr. Shah's note and the model output.
 * Inline [labels] match the citation chips under each section, so copied text keeps them.
 */
import type { HandoffDraft, HandoffVariant } from '@/types'
import { formatPct } from '@/lib/risk'
import { MOCK_PROBABILITY } from './prediction'
import { MOCK_TIMELINE } from './timeline'

const p = (id: string) => formatPct(MOCK_TIMELINE.points.find((pt) => pt.id === id)?.probability ?? MOCK_PROBABILITY)
const NOW = formatPct(MOCK_PROBABILITY)

const BUILT_FROM = [
  'Confirmed extraction from the ED admission note',
  `Model output: ${NOW} (high), validated logistic regression`,
  'Risk timeline: arrival, 0 h, 3 h',
  'CCS sources (excerpts pending retrieval)',
]

const SBAR: HandoffDraft = {
  variant: 'sbar',
  title: 'SBAR handoff',
  audience: 'Cardiology / admitting team',
  generatedBy: 'Cohere (mock draft)',
  builtFrom: BUILT_FROM,
  sections: [
    {
      key: 'situation',
      title: 'Situation',
      text:
        'Mr. Shah, 64-year-old man, in the ED 3 h after arrival with acute shortness of breath and profuse sweating that began while walking to his car, ' +
        `with nausea and lightheadedness. Denies chest pain or pressure. Model-estimated probability of acute MI ${NOW} (high-risk zone, threshold ≥ 5.7%).`,
      citations: [],
    },
    {
      key: 'background',
      title: 'Background',
      text:
        'Type 2 diabetes (15 y), CKD G3b (creatinine 186 µmol/L, eGFR 34), hypertension, dyslipidaemia, peripheral arterial disease, obesity, ' +
        'OSA on CPAP, GERD. No prior MI. Ex-smoker, 30 pack-years (quit 5 y ago). Father died of MI at 58. ' +
        'Medications include ASA 81 mg, atorvastatin 40 mg, bisoprolol 5 mg, perindopril 4 mg, amlodipine 10 mg, indapamide 1.25 mg, ' +
        'metformin 500 mg BID, empagliflozin 10 mg, semaglutide 1 mg weekly, insulin glargine 24 units nightly, pantoprazole 40 mg.',
      citations: [],
    },
    {
      key: 'assessment',
      title: 'Assessment',
      text:
        'hs-troponin I 185 → 342 ng/L over 3 h (+85%). ECG: sinus rhythm 96 bpm, T-wave inversions and pathological Q waves, no ST elevation; no prior ECG. ' +
        'BP 148/92, HR 98, RR 24, SpO₂ 94% RA. NT-proBNP 1,240 ng/L; CXR mild pulmonary vascular congestion. ' +
        `Model risk ${p('arrival')} at arrival (before labs) → ${p('0h')} at 0 h → ${NOW} at 3 h; main drivers: troponin rise, ischaemic ECG, ` +
        'anginal-equivalent symptoms, CKD. Pattern consistent with a possible non-ST-elevation MI with an atypical presentation [CCS-AMI].',
      citations: [{ sourceId: 'ccs-ami' }],
    },
    {
      key: 'recommendation',
      title: 'Recommendation',
      text:
        'Consider cardiology review for the NSTEMI pathway [CCS-AMI]. ' +
        'Review antiplatelet therapy per the 2023 CCS/CAIC focused update; already on ASA 81 mg [Antiplatelet 2023]. ' +
        'Consider renal implications (eGFR 34) for contrast and medication dosing before angiography [CCS / antiplatelet 2023]. ' +
        'Consider repeat ECG and 6 h hs-troponin per local protocol. ' +
        'Review secondary prevention when appropriate [CCS Secondary Prevention Pathway].',
      citations: [
        { sourceId: 'ccs-ami' },
        { sourceId: 'ccs-antiplatelet-2023' },
        { sourceId: 'ccs-antiplatelet-2023', label: 'CCS / antiplatelet 2023' },
        { sourceId: 'ccs-secondary-prevention', label: 'CCS Secondary Prevention Pathway' },
      ],
    },
  ],
}

const CARDIOLOGY: HandoffDraft = {
  variant: 'cardiology',
  title: 'Cardiology consult request',
  audience: 'On-call cardiology',
  generatedBy: 'Cohere (mock draft)',
  builtFrom: BUILT_FROM,
  sections: [
    {
      key: 'situation',
      title: 'Reason for consult',
      text:
        'Requesting cardiology review of Mr. Shah, 64-year-old man, with a possible non-ST-elevation MI and an atypical presentation (no chest pain). ' +
        'Question: suitability and timing of invasive assessment given CKD G3b.',
      citations: [],
    },
    {
      key: 'background',
      title: 'Background',
      text:
        'Type 2 diabetes, CKD G3b (eGFR 34), hypertension, dyslipidaemia, peripheral arterial disease, obesity, OSA. No prior MI. ' +
        'Ex-smoker 30 pack-years; father MI at 58. On ASA 81 mg, atorvastatin 40 mg, bisoprolol, perindopril, metformin, empagliflozin, semaglutide, insulin glargine.',
      citations: [],
    },
    {
      key: 'assessment',
      title: 'Findings',
      text:
        'Onset ~3 h before arrival: shortness of breath, diaphoresis, nausea, lightheadedness. hs-troponin I 185 → 342 ng/L (0 → 3 h). ' +
        'ECG: T-wave inversions, pathological Q waves, no ST elevation; no prior ECG. Creatinine 186 µmol/L, glucose 12.4 mmol/L, NT-proBNP 1,240 ng/L. ' +
        `Model-estimated MI probability ${NOW} (high) [CCS-AMI].`,
      citations: [{ sourceId: 'ccs-ami' }],
    },
    {
      key: 'recommendation',
      title: 'Questions for cardiology',
      text:
        '1. Do you agree with managing on the NSTEMI pathway? [CCS-AMI]\n' +
        '2. Choice and timing of antiplatelet therapy beyond ASA 81 mg [Antiplatelet 2023]\n' +
        '3. Timing of angiography and renal precautions with eGFR 34 [CCS / antiplatelet 2023]',
      citations: [
        { sourceId: 'ccs-ami' },
        { sourceId: 'ccs-antiplatelet-2023' },
        { sourceId: 'ccs-antiplatelet-2023', label: 'CCS / antiplatelet 2023' },
      ],
    },
  ],
}

export const MOCK_HANDOFFS: Record<HandoffVariant, HandoffDraft> = { sbar: SBAR, cardiology: CARDIOLOGY }
