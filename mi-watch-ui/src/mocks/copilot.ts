/**
 * "Ask copilot" suggestion chips and canned answers (static mock).
 * The live version will answer from the record, the model output and retrieved CCS text.
 */
import type { CopilotAnswer, CopilotSuggestion } from '@/types'
import { formatPct } from '@/lib/risk'
import { MOCK_PROBABILITY } from './prediction'
import { SCENARIO_PROBABILITIES } from './scenarios'

export const MOCK_SUGGESTIONS: CopilotSuggestion[] = [
  { id: 'flat-6h', question: 'What if troponin is flat at 6h?' },
  { id: 'ecg', question: 'Explain the ECG findings' },
  { id: 'no-chest-pain', question: 'Why no chest pain?' },
]

export const MOCK_ANSWERS: Record<string, CopilotAnswer> = {
  'flat-6h': {
    question: 'What if troponin is flat at 6h?',
    answer:
      `If the 6 h hs-troponin I is flat at about 345 ng/L, the model estimate is ${formatPct(SCENARIO_PROBABILITIES.trop6Flat)} ` +
      `(now ${formatPct(MOCK_PROBABILITY)}): still high. The rise already seen (185 → 342 ng/L) is what the model weighs most. ` +
      'Consider reviewing the troponin pattern against the CCS-AMI classification.',
    citations: [{ sourceId: 'ccs-ami' }],
    link: { tab: 'decision-lab', label: 'See scenarios' },
  },
  ecg: {
    question: 'Explain the ECG findings',
    answer:
      'The arrival ECG shows sinus rhythm at 96 bpm with T-wave inversions and pathological Q waves, and no ST elevation or depression. ' +
      'In the model these findings add +1.18 to the log-odds (ECG group). With no prior ECG, it is unclear whether the Q waves are new; ' +
      'consider comparing with any old tracings. Without ST elevation, the non-ST-elevation pathway is the one to review.',
    citations: [{ sourceId: 'ccs-stemi-2019' }],
    link: { tab: 'pathway', label: 'Open pathway', focus: 'ecg-ste' },
  },
  'no-chest-pain': {
    question: 'Why no chest pain?',
    answer:
      'Mr. Shah reports breathlessness, sweating, nausea and lightheadedness but denies chest pain or pressure. ' +
      'Presentations without chest pain are often described in people with diabetes, kidney disease and older age, all present here. ' +
      'In validation, the model’s AUROC for atypical presentations (no chest pain, anginal equivalent) was 0.828 (898 encounters, 64 MIs).',
    citations: [],
    citationPending: true,
    link: { tab: 'model-card', label: 'Model card subgroups' },
  },
}

export const FALLBACK_ANSWER: Omit<CopilotAnswer, 'question'> = {
  answer:
    'In this static demo the copilot only answers the suggested questions. When connected, it will answer from Mr. Shah’s record, ' +
    'the model output and the CCS guidelines, with citations.',
  citations: [],
}
