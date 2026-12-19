/**
 * Proactive copilot action cards (mock). Wording rule: suggest ("review", "consider")
 * and cite a guideline; never instruct definitively.
 *
 * Card 1 is generated from the Decision Lab ranking so it always agrees with the model's
 * what-if numbers. With the current scenarios the repeat ECG ranks first (+2.9 pts for new
 * ST depression vs +1.5 pts for a 6 h troponin of 520 ng/L).
 */
import type { ActionCard, PendingTestId } from '@/types'
import { formatPct } from '@/lib/risk'
import { MOCK_PROBABILITY, MODEL_THRESHOLDS } from './prediction'
import { MOCK_SCENARIOS, rankValueOfInformation, TEST_META, type MockScenario } from './scenarios'

function nextBestTestCard(): ActionCard {
  const ranked = rankValueOfInformation(MOCK_PROBABILITY, MOCK_SCENARIOS, MODEL_THRESHOLDS).filter(
    (v) => v.inModel && (v.swing ?? 0) > 0,
  )
  const [first, second] = ranked
  const topScenario = (testId: string): MockScenario | undefined =>
    MOCK_SCENARIOS.filter((s) => s.testId === testId).sort((a, b) => b.probability - a.probability)[0]
  const points = (testId: string) => {
    const s = topScenario(testId)
    return s ? `${s.phrase} would add ${((s.probability - MOCK_PROBABILITY) * 100).toFixed(1)} pts` : ''
  }
  const anyCategoryChange = ranked.some((v) => v.changesCategory)
  const testId = first.testId as PendingTestId

  return {
    id: 'next-test',
    kind: 'next-test',
    modelDerived: true,
    title: `Next best test: ${TEST_META[testId].phrase} would change the risk estimate most`,
    body:
      `Risk is already ${formatPct(MOCK_PROBABILITY)}. In the model, ${points(first.testId)}` +
      (second ? `; ${points(second.testId)}.` : '.') +
      (anyCategoryChange ? ' One result could change the category.' : ' Neither would change the category.'),
    citations: [],
    link: { tab: 'decision-lab', label: 'Open Decision Lab' },
  }
}

export const MOCK_ACTIONS: ActionCard[] = [
  nextBestTestCard(),
  {
    id: 'ccs-ami-pathway',
    kind: 'pathway',
    title: 'CCS-AMI: rising troponin without ST elevation suggests a non-ST-elevation MI pathway',
    body: 'hs-troponin I rose 185 → 342 ng/L with T-wave inversions and Q waves but no ST elevation. Consider reviewing the NSTEMI pathway.',
    citations: [{ sourceId: 'ccs-ami' }],
    link: { tab: 'pathway', label: 'Open CCS pathway', focus: 'nstemi' },
  },
  {
    id: 'renal-review',
    kind: 'safety',
    title: 'Review: eGFR 34. Consider contrast and medication implications before angiography',
    body: 'CKD G3b (creatinine 186 µmol/L). Current medicines include metformin and empagliflozin; review renal precautions with the team.',
    citations: [{ sourceId: 'ccs-antiplatelet-2023', label: 'CCS / antiplatelet 2023' }],
  },
  {
    id: 'antiplatelet',
    kind: 'therapy',
    title: 'Antiplatelet therapy: review per 2023 CCS/CAIC focused update; patient already on ASA 81 mg',
    body: 'Consider the choice and timing of additional antiplatelet therapy alongside bleeding risk and kidney function.',
    citations: [{ sourceId: 'ccs-antiplatelet-2023' }],
    link: { tab: 'pathway', label: 'See pathway step', focus: 'antiplatelet' },
  },
  {
    id: 'sbar',
    kind: 'handoff',
    title: 'Draft SBAR handoff for cardiology',
    body: 'A draft is ready from the confirmed extraction and the model output. Review and edit before sending.',
    citations: [],
    link: { tab: 'handoff', label: 'Open handoff' },
  },
  {
    id: 'secondary-prevention',
    kind: 'prevention',
    title: 'Secondary prevention: statin, BP, diabetes, smoking history',
    body: 'On atorvastatin 40 mg; BP 148/92 mmHg; glucose 12.4 mmol/L; ex-smoker (30 pack-years). Consider reviewing against the pathway when planning discharge.',
    citations: [{ sourceId: 'ccs-secondary-prevention', label: 'CCS Secondary Prevention Pathway' }],
  },
]
