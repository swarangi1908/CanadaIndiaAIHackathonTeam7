/**
 * The ONLY data-access layer. Components never import mocks directly.
 *
 * With VITE_API_URL set (see .env.example), the functions marked LIVE call the FastAPI backend in
 * ../backend; every other function still returns typed mock data. Without VITE_API_URL the whole
 * app runs on mocks and makes no network calls. Signatures and return types never change.
 */
import type {
  ActionCard,
  CopilotAnswer,
  CopilotSuggestion,
  DecisionLabData,
  ExtractedField,
  ExtractionResult,
  GuidelineSource,
  HandoffDraft,
  HandoffVariant,
  LanguageCode,
  ModelCardData,
  PathwayData,
  PathwayExcerpt,
  PatientSummary,
  PatientViewContent,
  Prediction,
  QueuePatient,
  RiskTimeline,
  WhatIfInput,
  WhatIfResult,
} from '@/types'
import { locateEvidence } from '@/lib/evidence'
import { categoryFor } from '@/lib/risk'
import { MOCK_ACTIONS } from '@/mocks/actions'
import { FALLBACK_ANSWER, MOCK_ANSWERS, MOCK_SUGGESTIONS } from '@/mocks/copilot'
import { MOCK_FIELDS, MOCK_NOT_USED, MOCK_SYMPTOM_FLAGS } from '@/mocks/extraction'
import { MOCK_HANDOFFS } from '@/mocks/handoff'
import { MOCK_MODEL_CARD } from '@/mocks/modelCard'
import { MR_SHAH_COMPLAINT_TEXT, MR_SHAH_NOTE, MR_SHAH_NOTE_ID } from '@/mocks/mrShahNote'
import { MOCK_PATHWAY } from '@/mocks/pathway'
import { MOCK_PATIENT } from '@/mocks/patient'
import { MOCK_PATIENT_VIEW, PATIENT_VIEW_LANGUAGES } from '@/mocks/patientView'
import { MOCK_PREDICTION, MODEL_THRESHOLDS } from '@/mocks/prediction'
import { MOCK_QUEUE } from '@/mocks/queue'
import { MOCK_DECISION_LAB, mockWhatIfProbability } from '@/mocks/scenarios'
import { MOCK_TIMELINE } from '@/mocks/timeline'

/** Backend base URL, e.g. http://localhost:8000. Unset = fully offline mock mode. */
const API_URL: string | undefined = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || undefined
const PATIENT_ID = 'shah'

/** True when the app runs entirely on mock data (drives the "mock" badges). */
export const USE_MOCKS = !API_URL

const MOCK_LATENCY_MS = 180

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`${res.status} ${res.statusText} for ${path}${detail ? `: ${detail.slice(0, 200)}` : ''}`)
  }
  return (await res.json()) as T
}

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

function mock<T>(value: T, ms = MOCK_LATENCY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms))
}

/** LIVE · Backend: GET /patients/{id}/summary */
export function getPatient(): Promise<PatientSummary> {
  if (API_URL) return api(`/patients/${PATIENT_ID}/summary`)
  return mock(MOCK_PATIENT)
}

/**
 * LIVE · Backend: GET /patients/{id}/extraction (Cohere extraction with evidence offsets).
 * The mock locates each evidence snippet in the note at runtime.
 */
export function getExtraction(): Promise<ExtractionResult> {
  if (API_URL) return api(`/patients/${PATIENT_ID}/extraction`)
  const fields: ExtractedField[] = MOCK_FIELDS.map(({ evidenceText, ...field }) => ({
    ...field,
    evidence: evidenceText ? locateEvidence(MR_SHAH_NOTE, evidenceText) : undefined,
  }))
  const notUsed = MOCK_NOT_USED.map(({ evidenceText, ...fact }) => ({
    ...fact,
    evidence: evidenceText ? locateEvidence(MR_SHAH_NOTE, evidenceText) : undefined,
  }))
  if (import.meta.env.DEV) {
    const missing = [...MOCK_FIELDS, ...MOCK_NOT_USED].filter(
      (f) => f.evidenceText && !locateEvidence(MR_SHAH_NOTE, f.evidenceText),
    )
    if (missing.length) console.warn('[mock extraction] evidence not found in note:', missing.map((f) => f.key))
  }
  return mock({
    noteId: MR_SHAH_NOTE_ID,
    note: MR_SHAH_NOTE,
    fields,
    notUsed,
    complaintText: MR_SHAH_COMPLAINT_TEXT,
    symptomFlags: MOCK_SYMPTOM_FLAGS,
    extractedBy: 'Cohere (mock extraction)',
  })
}

/** LIVE · Backend: POST /predict → MIPredictor.predict(record) for the current confirmed record. */
export function getPrediction(): Promise<Prediction> {
  if (API_URL) return api('/predict', post({ patient_id: PATIENT_ID }))
  return mock(MOCK_PREDICTION)
}

/**
 * LIVE · Backend: POST /predict with the clinician-confirmed fields mapped back to the model record.
 * The confirmed record then drives every later prediction (timeline, Decision Lab, what-if).
 * Mock: ignores the edits and returns the snapshot.
 */
export function runPrediction(fields: ExtractedField[]): Promise<Prediction> {
  if (API_URL) return api('/predict', post({ patient_id: PATIENT_ID, fields }))
  return mock(MOCK_PREDICTION, 600)
}

/** LIVE · Backend: GET /patients/{id}/risk-timeline (one predict() per timepoint). */
export function getRiskTimeline(): Promise<RiskTimeline> {
  if (API_URL) return api(`/patients/${PATIENT_ID}/risk-timeline`)
  return mock(MOCK_TIMELINE)
}

/** Backend: GET /patients/{id}/actions (Cohere tool-using agent, guideline-cited cards). */
export function getActions(): Promise<ActionCard[]> {
  return mock(MOCK_ACTIONS)
}

/** Backend: GET /copilot/suggestions */
export function getCopilotSuggestions(): Promise<CopilotSuggestion[]> {
  if (API_URL) return api('/copilot/suggestions')
  return mock(MOCK_SUGGESTIONS, 0)
}

/** Backend: POST /copilot/ask { question } (Cohere chat with retrieval + citations). */
export function askCopilot(question: string, suggestionId?: string): Promise<CopilotAnswer> {
  if (API_URL) return api('/copilot/ask', post({ patient_id: PATIENT_ID, question }))
  const canned = suggestionId ? MOCK_ANSWERS[suggestionId] : undefined
  return mock(canned ?? { question, ...FALLBACK_ANSWER }, 650)
}

/** LIVE · Backend: GET /patients/{id}/decision-lab (predict() per scenario + value-of-information ranking). */
export function getDecisionLab(): Promise<DecisionLabData> {
  if (API_URL) return api(`/patients/${PATIENT_ID}/decision-lab`)
  return mock(MOCK_DECISION_LAB)
}

/**
 * LIVE · Backend: POST /whatif (the real model re-run with the what-if changes applied).
 * Mock: a simple local function (mockWhatIfProbability), clearly labelled as mock in the UI.
 */
export function getWhatIf(input: WhatIfInput): Promise<WhatIfResult> {
  if (API_URL) return api('/whatif', post({ patient_id: PATIENT_ID, ...input }))
  const probability = mockWhatIfProbability(input)
  return mock({ input, probability, risk_category: categoryFor(probability, MODEL_THRESHOLDS), isMock: true }, 0)
}

/** Backend: GET /pathway/ccs-acs?patient={id} (nodes, patient path, retrieved excerpts). */
export async function getPathway(): Promise<PathwayData> {
  if (!API_URL) return mock(MOCK_PATHWAY)
  // The layout (nodes, edges, Mr. Shah's path) stays in the frontend; the backend supplies the
  // indexed sources and the verbatim excerpts retrieved for each node.
  const [sources, excerpts] = await Promise.all([
    getGuidelineSources(),
    api<Record<string, Omit<PathwayExcerpt, 'text'>>>('/pathway/ccs-acs/excerpts'),
  ])
  const nodes = MOCK_PATHWAY.nodes.map((n) => {
    const e = excerpts[n.id]
    if (!e) return n
    const quoted = [...new Set((e.quotes ?? []).map((q) => q.sourceId))]
    return {
      ...n,
      sourceIds: quoted.length ? quoted : n.sourceIds,
      excerpt: { ...e, text: e.quotes?.[0]?.text ?? null },
    }
  })
  return { ...MOCK_PATHWAY, nodes, sources }
}

/** Backend: GET /guidelines/sources (the four CCS documents indexed for retrieval). */
export function getGuidelineSources(): Promise<GuidelineSource[]> {
  if (API_URL) return api('/guidelines/sources')
  return mock(MOCK_PATHWAY.sources, 0)
}

/** Backend: GET /patients/{id}/handoff?variant=sbar|cardiology (Cohere draft with citations). */
export function getHandoff(variant: HandoffVariant): Promise<HandoffDraft> {
  return mock(MOCK_HANDOFFS[variant])
}

/** Backend: POST /patients/{id}/handoff/regenerate { variant }. Mock: returns the same draft. */
export function regenerateHandoff(variant: HandoffVariant): Promise<HandoffDraft> {
  return mock(MOCK_HANDOFFS[variant], 900)
}

/** Backend: GET /patients/{id}/patient-view?lang=en|hi|pa|fr (Cohere plain language + translation). */
export function getPatientView(lang: LanguageCode): Promise<PatientViewContent> {
  return mock(MOCK_PATIENT_VIEW[lang], 120)
}

/** Backend: GET /patient-view/languages */
export function getPatientViewLanguages(): Promise<{ code: LanguageCode; nativeName: string; englishName: string }[]> {
  return mock(PATIENT_VIEW_LANGUAGES, 0)
}

/** Backend: GET /queue (one predict() per patient, sorted by risk). */
export function getQueue(): Promise<QueuePatient[]> {
  return mock([...MOCK_QUEUE].sort((a, b) => b.probability - a.probability))
}

/** Backend: GET /model-card (static JSON from report.md / mi_model_export.json). */
export function getModelCard(): Promise<ModelCardData> {
  return mock(MOCK_MODEL_CARD)
}
