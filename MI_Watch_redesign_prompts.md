# Prompt 1: Backend changes (send first)

Make these changes to backend/ (keep everything that works):

1. **Model names from env, defaulting to the hackathon models.** Read COHERE_CHAT_MODEL (default "command-a-plus-05-2026"), COHERE_EMBED_MODEL (default "embed-v5.0-pro"), COHERE_RERANK_MODEL (default "rerank-v5.0-pro") from .env. If a call fails with an unknown-model error, log it and fall back to the current models (command-a-03-2025, embed-v4.0, rerank-v3.5). Show the active models in GET /health. If the embed model changes, rebuild the guideline cache.

2. **Warm everything at startup.** On app startup (lifespan), build or load the guideline index, pathway excerpts and Mr. Shah's extraction cache in the background so the first demo request is instant. GET /health reports `warm: true/false`.

3. **Accept any synthetic note, not only Mr. Shah.** Add POST /patients {note} → creates an id, runs extraction (cached by note hash), returns the id. All existing /patients/{id}/... endpoints work for any id. Keep "shah" preloaded.

4. **New endpoint POST /explain** `{patient_id, mode: "patient" | "clinician", language: "en" | "hi" | "pa" | "fr", scenario?: {trop6h, stSegment}}`:
   - Takes the current model output (or the what-if output if scenario is given): probability, category, top factors, missing inputs, atypical flag, not-in-model facts.
   - Retrieves CCS passages (existing search) relevant to the case.
   - Cohere writes, grounded ONLY in the model output + retrieved passages:
     - **clinician**: 4–6 concise bullets (risk + drivers, likely pathway per CCS-AMI wording, considerations: antiplatelet, kidney function/contrast, next best test from decision-lab ranking, secondary prevention); "review/consider" wording; no dosing.
     - **patient**: warm, plain language at a grade-6 reading level: what we found, what it means, what happens next, 3 questions to ask your doctor. For patient mode, prefer the "Your Health after a Heart Attack" guide. Avoid frightening wording; never give the probability without context ("about N out of 100 people with results like yours…").
   - Translate to the requested language with Cohere (keep medical terms accurate).
   - Return `{text_markdown, citations: [{source_id, source_title, page, quote}], mode, language, generated_at}` using Cohere's citation spans.
   - Cache by (patient, mode, language, scenario) so repeated clicks are instant.

5. **Relabel the 4th source honestly**: `ccs-secondary-prevention` is the CCS patient guide "Your Health after a Heart Attack", so title it that way and mark `audience: "patient"`. Use it mainly for patient mode.

6. **Resilience**: 20 s timeout and 2 retries (with backoff for 429) on every Cohere call; on failure return HTTP 503 with a clear message so the frontend can fall back to cached/mock content.

Then test: /health, /explain for shah in clinician/en and patient/hi, and a POST /patients with a short synthetic note. Show me the outputs.

---

# Prompt 2: Frontend redesign with MUI (send after Prompt 1 works)

Redesign mi-watch-ui into a simpler, polished, hospital-quality single-page app. **Before changing anything, commit the current version (or copy the folder to mi-watch-ui-v1) as a fallback.**

## Goals
- Fewer features, done beautifully. Feel like Mayo Clinic / Cleveland Clinic patient sites: calm, trustworthy, lots of whitespace, clear typography, strong hierarchy. Not a dense dashboard.
- One page app with a top navigation bar; clicking nav buttons switches sections with no page reload (react-router or state-based tabs, URL hash optional).

## Stack changes
- Replace Tailwind + shadcn with **MUI (Material UI v6+)**: @mui/material, @mui/icons-material, @emotion/react, @emotion/styled. Use **@mui/x-charts** (or keep Recharts if simpler) for the gauge, timeline and driver bars.
- Fonts: @fontsource/inter (body) and @fontsource/source-serif-4 (headings).
- Keep `src/types.ts` and `src/api/client.ts` (with the USE_MOCKS fallback per function). Remove components for features being dropped.

## Theme (createTheme)
- Primary navy #0B3D91, secondary teal #0E7C86, background #F6F8FB, paper #FFFFFF, text #1A2433.
- Risk colours: low #2E7D32, intermediate #ED6C02, high #C62828; raises-risk red, lowers-risk blue. Always pair colour with text.
- Headings in Source Serif 4, body in Inter, generous line height; border radius 14; soft shadows; buttons with no all-caps (textTransform: none).
- Responsive: looks great at 1440px and still works at 1024px and on a phone.

## Global layout
- **Thin top banner** (like hospital sites): "Decision support only · Synthetic data · Not for clinical use".
- **App bar**: logo + name "MI Watch" with a heart icon; nav buttons: Home · Assess · What-If · Ask the Guidelines · About the Model. On the right, a **mode switch** (segmented ToggleButtonGroup): **For Clinicians | For Patients**. Mode is global (React context) and changes wording everywhere; in Patient mode also show a language select (English, हिन्दी, ਪੰਜਾਬੀ, Français).
- Footer: disclaimer, links to the 4 CCS sources, team name.

## Sections (keep only these)

### 1. Home
- Hero: serif headline "Catching the heart attack that doesn't look like one." Subtext: one sentence on what MI Watch does. Primary button "Assess Mr. Shah", secondary "How it works".
- Three "How it works" cards with icons: Read the note (AI extracts and cites every value) → Calculate risk (validated model, never the LLM) → Act on guidelines (CCS-grounded next steps with sources).
- Trust strip with 4 stat tiles: Test AUROC 0.870 · Calibration slope 0.99 · Avg calibration error 0.3% · Grounded in 4 CCS documents.

### 2. Assess (the core demo)
- Step indicator (MUI Stepper): 1 Note → 2 Confirm → 3 Result.
- **Note card**: Mr. Shah's admission note (or paste a synthetic note → POST /patients). Evidence spans highlighted subtly.
- **Confirm card**: extracted values in grouped accordions (Patient, History, Symptoms, Troponin, Labs, Vitals, ECG) with an edit option and a "source" chip that highlights the quote in the note. A "Not used by the model" info box (NT-proBNP, SpO₂, smoking, family history…). Button "Confirm & calculate".
- **Result card** (the hero of the page):
  - Large semicircle gauge with the probability and category chip; zone bar with thresholds (rule-out < 1.4%, high ≥ 5.7%).
  - If atypical: an Alert "Atypical presentation: no chest pain, but breathlessness, sweating and nausea, a pattern often seen in people with diabetes."
  - Compact risk timeline: Arrival → 0 h → 3 h.
  - "What's driving this" horizontal bars by group with readable labels.
  - **Explanation panel** from POST /explain in the current mode/language, rendered markdown; each citation as a chip that opens a side Drawer with the exact quoted passage, source title and page. Clinician mode also shows "Copy clinical summary" (copies the explanation as text).
  - Patient mode: an icon array (10×10 people) "About N out of 100 people with results like yours had a heart attack", big friendly type, no jargon, the explanation, and "Questions to ask your doctor".

### 3. What-If (replaces Decision Lab)
- Like hospital risk calculators: left side controls (Slider: 6-hour troponin; ToggleButtons: repeat ECG ST segment Normal / Depression / Elevation), right side live gauge + change vs current ("+12 points").
- "Next best test" card from /patients/{id}/decision-lab: ranked list of which pending result would change the estimate most.
- Button "Explain this scenario" → POST /explain with scenario; shows grounded text + citation chips (don't call on every slider move).

### 4. Ask the Guidelines
- Search-style box with suggested question chips (GET /copilot/suggestions) → POST /copilot/ask.
- Answer card with citations; each citation expands to the verbatim CCS passage with page. Show "no supporting passage found" honestly when applicable.
- Small panel listing the 4 CCS sources and how much of each is indexed (GET /guidelines/sources).

### 5. About the Model
- Clean "model card" page: what it predicts, data (synthetic GEMINI-Vital, 12,000 labelled encounters, 5.3% MI), method (logistic regression, clinical features, leakage controls), results table:
  - Held-out **test**: AUROC 0.870, calibration slope 0.991, intercept −0.056, Eavg 0.003, Emax 0.047, R² 0.349
  - Validation: AUROC 0.864, Brier 0.038, PR-AUC 0.44; 5-fold CV 0.869 ± 0.006
  - Thresholds: rule-out < 1.4% (sensitivity 94%, NPV 99.3%); high ≥ 5.7%
  - Robustness: first troponin only 0.843; before-labs model 0.814
- Show the calibration image(s) from public/ (val_curves.png and the official evaluation PNG if present).
- Limitations and "how AI is used safely": the LLM extracts, retrieves, explains; it never produces the probability; every claim is cited.

## Drop
ED queue, separate Handoff tab, React Flow pathway diagram, separate Decision Lab tab, the dense three-column board, proactive action-card column. (Pathway info now appears inside the clinician explanation with citations.)

## Quality bar
- Loading states with MUI Skeletons; friendly error Alerts that fall back to cached/mock data so the demo never breaks.
- Subtle transitions (Fade/Grow) between sections; no layout jumps.
- Accessible: proper contrast, aria labels, keyboard navigable.
- No TypeScript errors; `npm run dev` works; update the README.

Build Home + Assess first and show me; then What-If, Ask, About.
