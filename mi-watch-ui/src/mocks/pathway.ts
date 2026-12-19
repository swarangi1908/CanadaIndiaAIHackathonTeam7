/**
 * CCS pathway flowchart + the four guideline sources.
 *
 * Guideline excerpts are deliberately NOT written here: every node carries a placeholder
 * ("excerpt to be retrieved by Cohere"). `patientNote` only restates Mr. Shah's own data.
 */
import type { GuidelineSource, PathwayData, PathwayEdge, PathwayNode } from '@/types'

export const GUIDELINE_SOURCES: GuidelineSource[] = [
  {
    id: 'ccs-stemi-2019',
    chip: 'CCS STEMI 2019',
    title: '2019 STEMI focused update',
    publisher: 'Canadian Cardiovascular Society',
    pathwayNodeId: 'ecg-ste',
  },
  {
    id: 'ccs-ami',
    chip: 'CCS-AMI',
    title: 'CCS-AMI classification',
    publisher: 'Canadian Cardiovascular Society',
    pathwayNodeId: 'nstemi',
  },
  {
    id: 'ccs-antiplatelet-2023',
    chip: 'Antiplatelet 2023',
    title: '2023 CCS/CAIC focused update on antiplatelet therapy',
    publisher: 'Canadian Cardiovascular Society / Canadian Association of Interventional Cardiology',
    pathwayNodeId: 'antiplatelet',
  },
  {
    id: 'ccs-secondary-prevention',
    chip: 'CCS Secondary Prevention',
    title: 'CCS Secondary Prevention Pathway',
    publisher: 'Canadian Cardiovascular Society',
    pathwayNodeId: 'secondary',
  },
]

const PENDING = { status: 'pending' as const, text: null }

const NODES: PathwayNode[] = [
  {
    id: 'suspected-acs',
    label: 'Suspected ACS',
    kind: 'start',
    onPatientPath: true,
    patientNote:
      'Acute shortness of breath, profuse sweating, nausea and lightheadedness in a 64-year-old with diabetes and CKD. Denies chest pain.',
    sourceIds: ['ccs-ami'],
    excerpt: PENDING,
    position: { x: 300, y: 0 },
  },
  {
    id: 'ecg-ste',
    label: 'ECG: ST elevation?',
    kind: 'decision',
    onPatientPath: true,
    answer: 'No',
    patientNote: 'Arrival ECG: no ST-segment elevation. T-wave inversions and pathological Q waves; no prior ECG to compare.',
    sourceIds: ['ccs-stemi-2019'],
    excerpt: PENDING,
    position: { x: 300, y: 105 },
  },
  {
    id: 'stemi',
    label: 'STEMI pathway',
    kind: 'outcome',
    onPatientPath: false,
    patientNote: 'Not on Mr. Shah’s path: no ST elevation on the arrival ECG. New ST elevation on a repeat ECG would lead here.',
    sourceIds: ['ccs-stemi-2019'],
    excerpt: PENDING,
    position: { x: 640, y: 105 },
  },
  {
    id: 'trop-rising',
    label: 'Troponin pattern: rising?',
    kind: 'decision',
    onPatientPath: true,
    answer: 'Yes',
    patientNote: 'hs-troponin I 185 → 342 ng/L between 0 h and 3 h (+85%), above the assumed male upper reference limit (34 ng/L).',
    sourceIds: ['ccs-ami'],
    excerpt: PENDING,
    position: { x: 300, y: 210 },
  },
  {
    id: 'not-rising',
    label: 'No rise: reassess',
    kind: 'outcome',
    onPatientPath: false,
    patientNote: 'Not on Mr. Shah’s path: his troponin is rising.',
    sourceIds: ['ccs-ami'],
    excerpt: PENDING,
    position: { x: 640, y: 210 },
  },
  {
    id: 'nstemi',
    label: 'Likely NSTEMI pathway',
    kind: 'step',
    onPatientPath: true,
    patientNote: 'Rising troponin with ischaemic ECG changes and no ST elevation. Model estimate 94.8% (high zone).',
    sourceIds: ['ccs-ami'],
    excerpt: PENDING,
    position: { x: 300, y: 315 },
  },
  {
    id: 'risk-strat',
    label: 'Risk stratification',
    kind: 'step',
    onPatientPath: true,
    patientNote: 'Model estimate 94.8% (high zone). Diabetes, CKD G3b (eGFR 34), age 64.',
    sourceIds: ['ccs-ami'],
    excerpt: PENDING,
    position: { x: 20, y: 430 },
  },
  {
    id: 'antiplatelet',
    label: 'Antiplatelet therapy',
    kind: 'step',
    onPatientPath: true,
    patientNote: 'Already on ASA 81 mg. Kidney function (eGFR 34) to be considered.',
    sourceIds: ['ccs-antiplatelet-2023'],
    excerpt: PENDING,
    position: { x: 300, y: 430 },
  },
  {
    id: 'invasive',
    label: 'Invasive strategy',
    kind: 'step',
    onPatientPath: true,
    patientNote: 'Timing of angiography to be reviewed; contrast precautions relevant with eGFR 34.',
    sourceIds: ['ccs-antiplatelet-2023'],
    excerpt: PENDING,
    position: { x: 580, y: 430 },
  },
  {
    id: 'secondary',
    label: 'Secondary prevention',
    kind: 'step',
    onPatientPath: true,
    patientNote:
      'On atorvastatin 40 mg. BP 148/92 mmHg, glucose 12.4 mmol/L, ex-smoker (30 pack-years), father with MI at 58.',
    sourceIds: ['ccs-secondary-prevention'],
    excerpt: PENDING,
    position: { x: 300, y: 545 },
  },
]

const EDGES: PathwayEdge[] = [
  { id: 'e-acs-ecg', source: 'suspected-acs', target: 'ecg-ste', onPatientPath: true },
  { id: 'e-ecg-stemi', source: 'ecg-ste', target: 'stemi', label: 'Yes', onPatientPath: false },
  { id: 'e-ecg-trop', source: 'ecg-ste', target: 'trop-rising', label: 'No', onPatientPath: true },
  { id: 'e-trop-norise', source: 'trop-rising', target: 'not-rising', label: 'No', onPatientPath: false },
  { id: 'e-trop-nstemi', source: 'trop-rising', target: 'nstemi', label: 'Yes', onPatientPath: true },
  { id: 'e-nstemi-risk', source: 'nstemi', target: 'risk-strat', onPatientPath: true },
  { id: 'e-nstemi-anti', source: 'nstemi', target: 'antiplatelet', onPatientPath: true },
  { id: 'e-nstemi-inv', source: 'nstemi', target: 'invasive', onPatientPath: true },
  { id: 'e-risk-sec', source: 'risk-strat', target: 'secondary', onPatientPath: true },
  { id: 'e-anti-sec', source: 'antiplatelet', target: 'secondary', onPatientPath: true },
  { id: 'e-inv-sec', source: 'invasive', target: 'secondary', onPatientPath: true },
]

export const MOCK_PATHWAY: PathwayData = { nodes: NODES, edges: EDGES, sources: GUIDELINE_SOURCES }
