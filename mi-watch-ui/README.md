# MI Watch: the six-hour copilot (frontend)

*Catching the heart attack that doesn't look like one, hour by hour.*

A static React frontend for the Canada–India AI Hackathon demo. It shows Mr. Shah's live patient board, guideline-cited AI action cards and the validated risk model's output. It runs in two modes: **mock mode** (typed mock data, no backend, no keys, no network) and **live mode**, where the FastAPI backend in `../backend` serves the real model, the Cohere extraction, guideline retrieval and the copilot. Decision support only. Synthetic data. Not for clinical use.

## Run it

Requires Node 20 or later (tested on 20.16).


```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck (tsc -b) + production build into dist/
npm run typecheck  # types only
```

Vite is pinned to v6 because Vite 7+ needs Node ≥ 20.19. Once Node is upgraded, Vite can be upgraded too.

Stack: React 19, Vite 6, TypeScript (strict), Tailwind CSS v4, shadcn/ui-style components (Radix), Recharts, React Flow (`@xyflow/react`), lucide-react, sonner.

## Tabs

| Tab | What it shows | Client functions |
|---|---|---|
| Board | Admission note with evidence highlights, linked to an editable extraction table; risk card and zone bar; risk timeline; risk drivers; action cards; Ask copilot | `getExtraction`, `getPrediction`, `runPrediction`, `getRiskTimeline`, `getActions`, `getCopilotSuggestions`, `askCopilot` |
| Decision Lab | Four pending-result scenarios, value-of-information ranking, troponin and ECG what-if | `getDecisionLab`, `getWhatIf` |
| CCS Pathway | React Flow pathway with Mr. Shah's path; side panel with excerpt placeholders and sources | `getPathway`, `getGuidelineSources` |
| Handoff | Editable SBAR and cardiology-consult drafts, with Copy and Regenerate | `getHandoff`, `regenerateHandoff` |
| Patient view | Plain-language summary, 10×10 icon array, four languages, Read aloud (static) | `getPatientView`, `getPatientViewLanguages` |
| ED Queue | Six patients sorted by risk (all but Mr. Shah invented); clicking Mr. Shah opens the Board | `getQueue` |
| Model card | Validation metrics, thresholds, robustness, model comparison, iteration story, subgroups, leakage controls, limitations | `getModelCard` |

The patient banner uses `getPatient` and `getPrediction`. Each tab has its own URL hash (`#board`, `#decision-lab`, `#pathway/<nodeId>`, `#handoff`, `#patient`, `#queue`, `#model-card`), so tabs can be linked and the back button works.

## Structure

```
src/
  types.ts            The data contract: every type the backend must return
  api/client.ts       The ONLY data-access layer (mock today, FastAPI later)
  mocks/              Typed mock data; imported only by api/client.ts
    mrShahNote.ts       The ED admission note (from the challenge brief)
    extraction.ts       Extracted fields + "not used by the model" facts (evidence as text, located at runtime)
    prediction.ts       MOCK_PROBABILITY and the predict() snapshot, thresholds
    timeline.ts  scenarios.ts  actions.ts  copilot.ts  pathway.ts
    handoff.ts  patientView.ts  queue.ts  modelCard.ts  patient.ts
  tabs/               One component per tab
  components/
    board/ decision-lab/ pathway/ patient/ model-card/   Tab-specific pieces
    common/           Shared chips (citation/source), AI and model badges, risk chip, zone bar
    layout/           Top bar, patient banner, footer
    ui/               shadcn/ui-style primitives
  lib/
    useApi.ts         Fetch-and-cache hook (one request per key per page load)
    store.ts          Session state that survives tab switches (edits, decisions, slider values)
    navigation.tsx    Hash-based tab navigation
    evidence.ts       Finds evidence snippets in the note and builds highlight spans
    risk.ts           Categories, thresholds, colours, formatting
public/val_curves.png Validation curves (copied unchanged from the workspace root)
```

## Live mode (FastAPI backend)

Start the backend (see `../backend/README.md`), then put this in `.env.local` (gitignored; `.env.example` has the same line):

```bash
VITE_API_URL=http://127.0.0.1:8000
```

Restart `npm run dev` if it does not pick the change up. With `VITE_API_URL` set, `USE_MOCKS` is false: the top bar shows a green "Live backend" pill, and the mock badges and banners for live features disappear. Leave it unset for mock mode.

Components never import from `src/mocks/`. All data goes through `src/api/client.ts`; each function checks `API_URL` and falls back to its mock. Functions marked LIVE below call the backend.

| Function in `api/client.ts` | Backend | Returns | Status |
|---|---|---|---|
| `getPatient()` | `GET /patients/{id}/summary` | `PatientSummary` | LIVE |
| `getExtraction()` | `GET /patients/{id}/extraction` | `ExtractionResult` | LIVE (Cohere; evidence offsets found in the real note) |
| `getPrediction()` | `POST /predict` | `Prediction` | LIVE (`MIPredictor.predict()`) |
| `runPrediction(fields)` | `POST /predict` with confirmed fields | `Prediction` | LIVE; the Board then invalidates prediction, timeline, Decision Lab and header |
| `getRiskTimeline()` | `GET /patients/{id}/risk-timeline` | `RiskTimeline` | LIVE |
| `getDecisionLab()` | `GET /patients/{id}/decision-lab` | `DecisionLabData` | LIVE |
| `getWhatIf(input)` | `POST /whatif` | `WhatIfResult` | LIVE, debounced 150 ms |
| `getGuidelineSources()` | `GET /guidelines/sources` | `GuidelineSource[]` | LIVE |
| `getPathway()` | `GET /pathway/ccs-acs/excerpts` | `PathwayData` | LIVE excerpts and sources; the layout stays in `mocks/pathway.ts` |
| `getCopilotSuggestions()` | `GET /copilot/suggestions` | `CopilotSuggestion[]` | LIVE |
| `askCopilot(question)` | `POST /copilot/ask` | `CopilotAnswer` | LIVE (Cohere chat grounded on record, model and CCS passages) |
| `getActions()` | `GET /patients/{id}/actions` | `ActionCard[]` | mock: six static cards |
| `getHandoff(variant)` | `GET /patients/{id}/handoff?variant=` | `HandoffDraft` | mock: static drafts |
| `regenerateHandoff(variant)` | `POST /patients/{id}/handoff/regenerate` | `HandoffDraft` | mock |
| `getPatientView(lang)` | `GET /patients/{id}/patient-view?lang=` | `PatientViewContent` | mock: static text per language |
| `getPatientViewLanguages()` | `GET /patient-view/languages` | language list | mock |
| `getQueue()` | `GET /queue` | `QueuePatient[]` | mock: invented patients (by design) |
| `getModelCard()` | `GET /model-card` | `ModelCardData` | mock: numbers from report.md |

Notes:

- **Prediction contract.** `Prediction` mirrors the JSON from `MIPredictor.predict()`. The UI never computes risk itself.
- **Evidence offsets.** Each extracted field may carry `evidence: { text, start, end }`, with offsets into `note`. The highlights and the note ↔ table linking need only these.
- **Caching.** `useApi(key, fetcher)` fetches each key once per page load; `invalidate(keys)` in `lib/useApi.ts` refetches after a change (used by Confirm & run model). Put every parameter in the key (e.g. `patient-view:${lang}`).
- **Pathway excerpts** are verbatim PDF passages with page numbers. A node with no passage above the rerank threshold shows "No supporting passage found" instead of a weak match.

## Mock data: what is real and what is not

- **Model numbers are real.** They are snapshots from running `mi_predictor.py` read-only on Mr. Shah's record:
  - 94.8% (high) at 3 h. This is `MOCK_PROBABILITY` in `mocks/prediction.ts`.
  - Timeline: 77.2% at arrival (before-labs model), 82.4% at 0 h, 94.8% at 3 h.
  - Scenarios: 96.3% if the 6 h troponin rises to 520, 94.9% if flat at 345, 97.8% with new ST depression, unchanged with an unchanged ECG.
- **The what-if is a local mock.** `mockWhatIfProbability` in `mocks/scenarios.ts` is a closed-form shortcut fitted to the exported model. It matches `predict()` for Mr. Shah's record only and is labelled as mock in the UI.
- **Action card 1 is derived from the value-of-information ranking.** For Mr. Shah, a repeat ECG would change the estimate more than a 6 h troponin, so the card recommends reviewing the ECG first. If the ranking changes, the card reverts to the troponin wording.
- **No invented guideline text.** Every excerpt is a placeholder ("Excerpt to be retrieved by Cohere"), and citation chips name the source document.
- **Translations are mock text.** The Hindi, Punjabi and French versions are marked "AI translation, to be generated by Cohere". Have them reviewed by native speakers before any real use.
- **Queue patients other than Mr. Shah are invented.**
- **Model card numbers come from report.md.** Training AUROC 0.888 and the fold count come from the brief and are footnoted, because report.md lists neither.

## Notes from reading the model files

- **Falling troponin quirk.** The latest troponin has a small negative coefficient, so a *falling* 6 h value slightly raises risk (100 ng/L gives 95.1% vs 94.8% now). The model also uses the maximum value, so the estimate barely moves. The what-if explains this when the slider goes below 342 ng/L.
- **Before-labs metrics.** In `mi_model_notrop_export.json`, the `metrics` block repeats the full model's CV AUROC, PR-AUC and Brier; only `val_auroc` (0.8143) is specific to that model.
- **Troponin missing-value flags.** The final model keeps 5 troponin missing-value indicator columns, although report.md says lab-missing indicators were excluded. The Model card's leakage section notes this.

## Conventions

- **AI-generated content** carries a violet "AI" sparkle.
- **Model numbers** carry a blue "ML model" badge.
- **Static placeholders** carry a dashed "mock" tag.
- **Claims from a document** carry a source or citation chip. Citation chips open the matching CCS pathway step.
- **Colour is never the only signal.** Risk colours (green / amber / red) always come with an icon and a label.
- **Clinical wording** says "review" or "consider" and cites a guideline; it never gives orders.
