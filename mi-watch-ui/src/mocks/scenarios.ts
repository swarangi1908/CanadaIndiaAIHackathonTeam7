/**
 * Decision Lab scenarios for Mr. Shah's pending results.
 *
 * Scenario probabilities are snapshots of mi_predictor.py runs on the MR_SHAH record with
 * the one input changed (captured 2026-12-10). They are MOCK data: the backend will run
 * MIPredictor.predict() for each scenario instead.
 */
import type { DecisionLabData, PendingTestId, RiskCategory, Scenario, Thresholds, ValueOfInformationItem, WhatIfInput } from '@/types'
import { categoryFor, logit, sigmoid } from '@/lib/risk'
import { MOCK_PROBABILITY, MODEL_THRESHOLDS } from './prediction'

export const SCENARIO_PROBABILITIES = {
  trop6Rising: 0.9632207278336149, // troponin [185, 342, 520]
  trop6Flat: 0.9487140659082673, // troponin [185, 342, 345]
  ecgStDepression: 0.9775241654517806, // st_segment "Depression"
  ecgUnchanged: MOCK_PROBABILITY, // same inputs as now
  repeatBloods: MOCK_PROBABILITY, // creatinine/K repeated: model uses first values only
}

/** Scenario plus a short phrase for generated sentences ("a 6 h troponin of 520 ng/L"). */
export type MockScenario = Scenario & { phrase: string }

export const MOCK_SCENARIOS: MockScenario[] = [
  {
    id: 'trop6-rising',
    testId: 'troponin-6h',
    title: '6 h troponin rising',
    assumption: 'hs-troponin I 520 ng/L at 6 h',
    probability: SCENARIO_PROBABILITIES.trop6Rising,
    risk_category: 'high',
    phrase: 'a 6 h troponin of 520 ng/L',
  },
  {
    id: 'trop6-flat',
    testId: 'troponin-6h',
    title: '6 h troponin flat',
    assumption: 'hs-troponin I 345 ng/L at 6 h',
    probability: SCENARIO_PROBABILITIES.trop6Flat,
    risk_category: 'high',
    phrase: 'a flat 6 h troponin (345 ng/L)',
  },
  {
    id: 'ecg-st-depression',
    testId: 'repeat-ecg',
    title: 'Repeat ECG: new ST depression',
    assumption: 'ST segment normal → depressed',
    probability: SCENARIO_PROBABILITIES.ecgStDepression,
    risk_category: 'high',
    phrase: 'new ST depression',
  },
  {
    id: 'ecg-unchanged',
    testId: 'repeat-ecg',
    title: 'Repeat ECG: unchanged',
    assumption: 'Same findings as the arrival ECG',
    probability: SCENARIO_PROBABILITIES.ecgUnchanged,
    risk_category: 'high',
    phrase: 'an unchanged ECG',
  },
]

/** Copy for each pending test. `phrase` is used in generated card titles. */
export const TEST_META: Record<PendingTestId, { label: string; phrase: string; note: string }> = {
  'repeat-ecg': {
    label: 'Repeat ECG',
    phrase: 'a repeat ECG',
    note: 'New ST depression raises the estimate; an unchanged ECG leaves it where it is.',
  },
  'troponin-6h': {
    label: 'hs-troponin I at 6 h',
    phrase: 'repeat hs-troponin at 6 h',
    note: 'The rise already seen (185 → 342 ng/L) carries most of the troponin signal.',
  },
  'repeat-bloods': {
    label: 'Repeat routine bloods',
    phrase: 'repeat routine bloods',
    note: 'The model uses the first result of each routine lab, so a repeat cannot change the estimate.',
  },
}

/**
 * Rank pending tests by how far their plausible results move the estimate ("swing").
 * Mock logic: the backend agent will compute this from real model runs.
 */
export function rankValueOfInformation(
  current: number,
  scenarios: Scenario[],
  thresholds: Thresholds,
): ValueOfInformationItem[] {
  const currentCategory: RiskCategory = categoryFor(current, thresholds)
  const byTest = new Map<PendingTestId, Scenario[]>()
  for (const s of scenarios) byTest.set(s.testId, [...(byTest.get(s.testId) ?? []), s])

  const modelled: ValueOfInformationItem[] = [...byTest.entries()].map(([testId, list]) => {
    const sorted = [...list].sort((a, b) => a.probability - b.probability)
    const low = sorted[0]
    const high = sorted[sorted.length - 1]
    return {
      testId,
      label: TEST_META[testId].label,
      inModel: true,
      swing: high.probability - low.probability,
      low: { label: low.title, probability: low.probability },
      high: { label: high.title, probability: high.probability },
      changesCategory: list.some((s) => categoryFor(s.probability, thresholds) !== currentCategory),
      note: TEST_META[testId].note,
    }
  })

  modelled.push({
    testId: 'repeat-bloods',
    label: TEST_META['repeat-bloods'].label,
    inModel: true,
    swing: SCENARIO_PROBABILITIES.repeatBloods - current,
    changesCategory: false,
    note: TEST_META['repeat-bloods'].note,
  })

  modelled.sort((a, b) => (b.swing ?? 0) - (a.swing ?? 0))

  const notModelled: ValueOfInformationItem[] = [
    {
      testId: 'echo',
      label: 'Echocardiography',
      inModel: false,
      swing: null,
      changesCategory: false,
      note: 'Not a model input. Value has to be judged clinically.',
    },
    {
      testId: 'ntprobnp',
      label: 'NT-proBNP trend',
      inModel: false,
      swing: null,
      changesCategory: false,
      note: 'Not a model input (see “Not used by the model” on the Board).',
    },
  ]

  return [...modelled, ...notModelled]
}

/** 6 h troponin slider and repeat-ECG options for the what-if panel. */
export const WHAT_IF_CONFIG: DecisionLabData['whatIf'] = {
  trop6h: { min: 100, max: 2000, default: 520, unit: 'ng/L', current3h: 342 },
  stOptions: [
    { value: 'Normal', label: 'Unchanged' },
    { value: 'Depression', label: 'New ST depression' },
    { value: 'Elevation', label: 'New ST elevation' },
  ],
}

/**
 * MOCK what-if: a simple local function, NOT the live model.
 *
 * For Mr. Shah's record only, changing just the 6 h troponin and the repeat-ECG ST segment
 * moves the exported logistic model's log-odds by
 *   A·[ln(1+max(342, x)) − ln(343)] + B·[ln(1+x) − ln(343)] + ST[segment]
 * (constants fitted by finite differences against mi_model_export.json). The backend will
 * re-run MIPredictor.predict() with the modified record instead.
 */
const WHAT_IF_CONSTANTS = {
  troponin3h: 342,
  aMax: 0.8872833799873667,
  bLast: -0.037912095169839906,
  st: { Normal: 0, Depression: 0.862287977473378, Elevation: 2.5980548482934824 },
} as const

export function mockWhatIfProbability({ trop6h, stSegment }: WhatIfInput, baseProbability = MOCK_PROBABILITY): number {
  const c = WHAT_IF_CONSTANTS
  const ref = Math.log1p(c.troponin3h)
  const x = Math.max(0, trop6h)
  const delta = c.aMax * (Math.log1p(Math.max(c.troponin3h, x)) - ref) + c.bLast * (Math.log1p(x) - ref) + c.st[stSegment]
  return sigmoid(logit(baseProbability) + delta)
}

export const MOCK_DECISION_LAB: DecisionLabData = {
  current: { probability: MOCK_PROBABILITY, risk_category: categoryFor(MOCK_PROBABILITY, MODEL_THRESHOLDS), thresholds: MODEL_THRESHOLDS },
  scenarios: MOCK_SCENARIOS,
  valueOfInformation: rankValueOfInformation(MOCK_PROBABILITY, MOCK_SCENARIOS, MODEL_THRESHOLDS),
  whatIf: WHAT_IF_CONFIG,
}
