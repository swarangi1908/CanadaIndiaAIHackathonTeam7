/**
 * Synthetic ED queue. Every patient except Mr. Shah is invented for the demo,
 * including their names and risk numbers.
 */
import type { QueuePatient } from '@/types'
import { categoryFor } from '@/lib/risk'
import { MOCK_PROBABILITY, MODEL_THRESHOLDS } from './prediction'

function patient(p: Omit<QueuePatient, 'risk_category'>): QueuePatient {
  return { ...p, risk_category: categoryFor(p.probability, MODEL_THRESHOLDS) }
}

export const MOCK_QUEUE: QueuePatient[] = [
  patient({
    id: 'shah',
    name: 'Mr. Shah',
    age: 64,
    sex: 'M',
    chiefComplaint: 'Shortness of breath, sweating',
    probability: MOCK_PROBABILITY,
    silentMI: true,
    minutesSinceArrival: 180,
    nextAction: 'Review NSTEMI pathway; cardiology handoff drafted',
    citations: [{ sourceId: 'ccs-ami' }],
    hasFullRecord: true,
  }),
  patient({
    id: 'okafor',
    name: 'Mr. D. Okafor',
    age: 58,
    sex: 'M',
    chiefComplaint: 'Chest pressure radiating to left arm',
    probability: 0.312,
    silentMI: false,
    minutesSinceArrival: 130,
    nextAction: 'Consider cardiology review; 3 h troponin due',
    citations: [{ sourceId: 'ccs-ami' }],
    hasFullRecord: false,
  }),
  patient({
    id: 'lefebvre',
    name: 'Ms. A. Lefebvre',
    age: 71,
    sex: 'F',
    chiefComplaint: 'Epigastric discomfort, nausea',
    probability: 0.126,
    silentMI: true,
    minutesSinceArrival: 80,
    nextAction: 'Review ECG for ischaemic change; 3 h troponin due',
    citations: [{ sourceId: 'ccs-ami' }],
    hasFullRecord: false,
  }),
  patient({
    id: 'kowalczyk',
    name: 'Mrs. M. Kowalczyk',
    age: 78,
    sex: 'F',
    chiefComplaint: 'Breathless on exertion, fatigue',
    probability: 0.041,
    silentMI: true,
    minutesSinceArrival: 220,
    nextAction: 'Consider 6 h troponin and echocardiography',
    citations: [{ sourceId: 'ccs-ami' }],
    hasFullRecord: false,
  }),
  patient({
    id: 'tran',
    name: 'Mr. J. Tran',
    age: 45,
    sex: 'M',
    chiefComplaint: 'Palpitations',
    probability: 0.019,
    silentMI: false,
    minutesSinceArrival: 50,
    nextAction: 'Awaiting first troponin (status, no suggestion yet)',
    citations: [],
    hasFullRecord: false,
  }),
  patient({
    id: 'martin',
    name: 'Ms. P. Martin',
    age: 33,
    sex: 'F',
    chiefComplaint: 'Sharp chest pain, worse on breathing',
    probability: 0.006,
    silentMI: false,
    minutesSinceArrival: 245,
    nextAction: 'Review against the rule-out pathway',
    citations: [{ sourceId: 'ccs-ami' }],
    hasFullRecord: false,
  }),
]
