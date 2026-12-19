/**
 * Types mirroring the future FastAPI backend.
 *
 * `Prediction` matches mi_predictor.py → MIPredictor.predict() exactly.
 * `ExtractedField` matches the Cohere extraction output (evidence offsets into the note).
 * Everything else is the contract the backend should return for each panel.
 */

// ---------------------------------------------------------------------------
// Model output (mi_predictor.py)
// ---------------------------------------------------------------------------

/** Risk category strings exactly as MIPredictor.predict() returns them. */
export type RiskCategory = 'low (rule-out zone)' | 'intermediate' | 'high'

export type Direction = 'raises risk' | 'lowers risk'

export type Thresholds = { rule_out: number; high_risk: number }

export type TopFactor = {
  /** Model column name, e.g. "eng_trop_rose_20pct". Human labels live in lib/featureLabels.ts. */
  feature: string
  /** Contribution group from the model export, e.g. "Troponin". */
  group: string
  direction: Direction
  log_odds_contribution: number
}

/** Shape of MIPredictor.predict() output. */
export type Prediction = {
  probability: number
  probability_percent: number
  risk_category: RiskCategory
  thresholds: Thresholds
  top_factors: TopFactor[]
  contribution_by_group: Record<string, number>
  missing_inputs: string[]
  model: Record<string, number | string>
  note: string
}

// ---------------------------------------------------------------------------
// Extraction (Cohere) with evidence spans
// ---------------------------------------------------------------------------

export type Evidence = { text: string; start: number; end: number }

/** Table groups for the extraction table, in display order. */
export type FieldGroup = 'Demographics' | 'History' | 'Symptoms' | 'Troponin' | 'Labs' | 'Vitals' | 'ECG'

export type ExtractedField = {
  key: string
  label: string
  group: string
  value: string | number | null
  unit?: string
  evidence?: Evidence
  edited?: boolean
  /** Optional UI hints (the backend may omit them). */
  modelInput?: string
  options?: string[]
  /** Computed rather than read from the note (e.g. eGFR derived from creatinine). */
  derived?: boolean
}

/** A fact in the note that the model has no input for. */
export type NotUsedFact = {
  key: string
  label: string
  value: string
  reason: string
  evidence?: Evidence
  /** "headline" facts are always visible; "more" sit behind a toggle. */
  priority: 'headline' | 'more'
}

export type ExtractionResult = {
  noteId: string
  note: string
  fields: ExtractedField[]
  notUsed: NotUsedFact[]
  /** Symptom words the model's own text parser finds in the complaint text. */
  complaintText: string
  symptomFlags: { flag: string; label: string; present: boolean; negated?: boolean }[]
  extractedBy: string
}

// ---------------------------------------------------------------------------
// Patient banner
// ---------------------------------------------------------------------------

export type WindowEvent = { hour: number; label: string; detail: string; status: 'done' | 'pending' }

export type PatientSummary = {
  id: string
  displayName: string
  age: number
  sex: 'M' | 'F'
  hoursSinceArrival: number
  windowHours: number
  atypicalFlag: { label: string; detail: string } | null
  events: WindowEvent[]
}

// ---------------------------------------------------------------------------
// Risk timeline
// ---------------------------------------------------------------------------

export type TimelinePointId = 'arrival' | '0h' | '3h'

export type TimelinePoint = {
  id: TimelinePointId
  label: string
  sublabel: string
  model: 'before-labs' | 'full'
  modelLabel: string
  modelValAuroc: number
  probability: number
  risk_category: RiskCategory
  thresholds: Thresholds
  contribution_by_group: Record<string, number>
  inputsAdded: string[]
  /** AI-written explanation of what changed since the previous point. */
  whatChanged: string[]
  missing_inputs: string[]
}

export type TimelineProjection = {
  label: string
  sublabel: string
  low: { probability: number; label: string }
  high: { probability: number; label: string }
}

export type RiskTimeline = { points: TimelinePoint[]; projection: TimelineProjection | null }

// ---------------------------------------------------------------------------
// Copilot actions + ask copilot
// ---------------------------------------------------------------------------

export type TabId = 'board' | 'decision-lab' | 'pathway' | 'handoff' | 'patient' | 'queue' | 'model-card'

export type SourceId = 'ccs-stemi-2019' | 'ccs-ami' | 'ccs-antiplatelet-2023' | 'ccs-secondary-prevention'

/** A guideline citation. `label` overrides the chip text (e.g. "CCS / antiplatelet 2023"). */
export type Citation = { sourceId: SourceId; label?: string }

export type AppLink = { tab: TabId; label: string; focus?: string }

export type ActionKind = 'next-test' | 'pathway' | 'safety' | 'therapy' | 'handoff' | 'prevention'

export type ActionCard = {
  id: string
  kind: ActionKind
  title: string
  body: string
  citations: Citation[]
  link?: AppLink
  /** True when the card comes from the model's what-if rather than a guideline. */
  modelDerived?: boolean
}

export type CopilotSuggestion = { id: string; question: string }

export type CopilotAnswer = {
  question: string
  answer: string
  citations: Citation[]
  /** Shown when a claim still needs a retrieved source. */
  citationPending?: boolean
  link?: AppLink
  /** Live mode: the CCS passages the answer cites, verbatim. */
  quotes?: GuidelineQuote[]
  /** Live mode: the answer cites the confirmed patient record / model output. */
  usedPatientRecord?: boolean
  generatedBy?: string
}

// ---------------------------------------------------------------------------
// Decision Lab
// ---------------------------------------------------------------------------

export type PendingTestId = 'repeat-ecg' | 'troponin-6h' | 'repeat-bloods'

export type Scenario = {
  id: string
  testId: PendingTestId
  title: string
  assumption: string
  probability: number
  risk_category: RiskCategory
}

export type ValueOfInformationItem = {
  testId: string
  label: string
  inModel: boolean
  /** Spread between the lowest and highest scenario probability (0–1). null when not a model input. */
  swing: number | null
  low?: { label: string; probability: number }
  high?: { label: string; probability: number }
  changesCategory: boolean
  note: string
}

export type StSegment = 'Normal' | 'Depression' | 'Elevation'

export type WhatIfInput = { trop6h: number; stSegment: StSegment }

export type WhatIfResult = {
  input: WhatIfInput
  probability: number
  risk_category: RiskCategory
  /** Always true until the backend re-runs the real model. */
  isMock: boolean
}

export type DecisionLabData = {
  current: { probability: number; risk_category: RiskCategory; thresholds: Thresholds }
  scenarios: Scenario[]
  valueOfInformation: ValueOfInformationItem[]
  whatIf: {
    trop6h: { min: number; max: number; default: number; unit: string; current3h: number }
    stOptions: { value: StSegment; label: string }[]
  }
}

// ---------------------------------------------------------------------------
// CCS pathway
// ---------------------------------------------------------------------------

export type GuidelineSource = {
  id: SourceId
  /** Short chip label. */
  chip: string
  /** Document name as provided by the team; the full reference comes from retrieval. */
  title: string
  publisher: string
  /** Pathway node opened when the citation chip is clicked. */
  pathwayNodeId: string
}

export type PathwayNodeKind = 'start' | 'decision' | 'step' | 'outcome'

export type PathwayNode = {
  id: string
  label: string
  kind: PathwayNodeKind
  onPatientPath: boolean
  /** For decision nodes: Mr. Shah's answer. */
  answer?: string
  /** Why the patient is (or is not) on this node, from his own data. */
  patientNote: string
  sourceIds: SourceId[]
  excerpt: PathwayExcerpt
  position: { x: number; y: number }
}

/** A passage copied verbatim from an indexed CCS PDF. */
export type GuidelineQuote = { sourceId: SourceId; page: number; text: string; score: number }

/**
 * `pending`: not retrieved yet (mock mode). `retrieved`: verbatim quotes from the CCS PDFs.
 * `not-found`: no passage in the four indexed documents scored high enough to support this step.
 */
export type PathwayExcerpt = {
  status: 'pending' | 'retrieved' | 'not-found'
  text: string | null
  quotes?: GuidelineQuote[]
  bestScore?: number | null
}

export type PathwayEdge = { id: string; source: string; target: string; label?: string; onPatientPath: boolean }

export type PathwayData = { nodes: PathwayNode[]; edges: PathwayEdge[]; sources: GuidelineSource[] }

// ---------------------------------------------------------------------------
// Handoff
// ---------------------------------------------------------------------------

export type HandoffVariant = 'sbar' | 'cardiology'

export type SbarKey = 'situation' | 'background' | 'assessment' | 'recommendation'

export type HandoffSection = { key: SbarKey; title: string; text: string; citations: Citation[] }

export type HandoffDraft = {
  variant: HandoffVariant
  title: string
  audience: string
  sections: HandoffSection[]
  generatedBy: string
  builtFrom: string[]
}

// ---------------------------------------------------------------------------
// Patient view
// ---------------------------------------------------------------------------

export type LanguageCode = 'en' | 'hi' | 'pa' | 'fr'

export type PatientViewSection = { id: 'found' | 'next' | 'questions'; heading: string; items: string[] }

export type PatientViewContent = {
  lang: LanguageCode
  nativeName: string
  englishName: string
  htmlLang: string
  isAiTranslation: boolean
  title: string
  subtitle: string
  /** Contains {n}: number out of 100. */
  iconArrayCaption: string
  iconArrayNote: string
  sections: PatientViewSection[]
  ui: { readAloud: string; reading: string }
}

// ---------------------------------------------------------------------------
// ED queue
// ---------------------------------------------------------------------------

export type QueuePatient = {
  id: string
  name: string
  age: number
  sex: 'M' | 'F'
  chiefComplaint: string
  probability: number
  risk_category: RiskCategory
  silentMI: boolean
  minutesSinceArrival: number
  /** Suggested next step ("review" / "consider" wording) and the guideline it cites. */
  nextAction: string
  citations: Citation[]
  hasFullRecord: boolean
}

// ---------------------------------------------------------------------------
// Model card
// ---------------------------------------------------------------------------

export type ThresholdRow = {
  name: string
  rule: string
  threshold: number
  sensitivity: number
  specificity: number
  ppv: number
  npv: number
  flaggedPct: number
  tp: number
  fp: number
  fn: number
  tn: number
}

export type SubgroupRow = {
  subgroup: string
  kind: 'patient' | 'site'
  n: number
  events: number
  auroc: number
  /** Calibration in the large: mean predicted vs observed MI rate. */
  meanPred: number
  observed: number
  /** Subgroups Mr. Shah belongs to. */
  appliesToPatient?: boolean
}

export type ModelCardData = {
  name: string
  algorithm: string
  featureSet: string
  nModelColumns: number
  outcome: string
  data: { train: number; validation: number; prevalence: number; labelled: number; events: number }
  headline: {
    valAuroc: number
    cvAurocMean: number
    cvAurocSd: number
    trainAuroc: number
    trainAurocNote: string
    prAuc: number
    prAucChance: number
    brier: number
    brierBaseline: number
    calibrationSlope: number
    calibrationIntercept: number
  }
  thresholds: ThresholdRow[]
  robustness: { scenario: string; auroc: number; prauc: number; brier: number }[]
  comparison: { model: string; cvAuroc: number; cvSd: number; valAuroc: number; chosen: boolean }[]
  iteration: { step: string; detail: string; valAuroc: number; cvAuroc: number; status: 'rejected' | 'kept' | 'final' }[]
  subgroups: SubgroupRow[]
  seedCvAuroc: number[]
  leakage: { excluded: string[]; cost: string; notes: string[] }
  limitations: string[]
  curvesImage: string
}
