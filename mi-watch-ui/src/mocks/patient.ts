import type { PatientSummary } from '@/types'

/** Banner data for the demo patient. */
export const MOCK_PATIENT: PatientSummary = {
  id: 'shah',
  displayName: 'MR. SHAH',
  age: 64,
  sex: 'M',
  hoursSinceArrival: 3,
  windowHours: 6,
  atypicalFlag: {
    label: 'Atypical MI pattern: no chest pain',
    detail:
      'Breathlessness, sweating, nausea and lightheadedness without chest pain, in a patient with diabetes and chronic kidney disease.',
  },
  events: [
    { hour: 0, label: '0 h', detail: 'Triage, ECG, first hs-troponin I: 185 ng/L', status: 'done' },
    { hour: 3, label: '3 h', detail: 'Repeat hs-troponin I: 342 ng/L', status: 'done' },
    { hour: 6, label: '6 h', detail: 'Repeat hs-troponin I and ECG: pending', status: 'pending' },
  ],
}
