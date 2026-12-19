# Build the static UI for "MI Watch" (hackathon demo app)

## Context
We are in the Canada–India AI Hackathon (Cohere + Health Data Nexus). Challenge: help physicians identify acute myocardial infarction (MI, heart attack) in the first 6 hours after hospital presentation, and advise next steps.

We already trained a calibrated logistic regression model (exported as `mi_model_export.json`, plus a "before labs" model `mi_model_notrop_export.json`). `mi_predictor.py` runs it and returns a JSON result. `report.md`, `experiment_log.csv` and `val_curves.png` contain the model's validation results. These files are in this workspace: read them for field names and metrics, but **do not modify them**.

The full app will later have a FastAPI backend that calls the model and Cohere (extraction, tool-using agents, guideline retrieval with citations, translation). **For now, build only the static frontend with realistic mock data**, structured so we can swap mocks for API calls later.

## The product
**MI Watch: the six-hour copilot.** Tagline: *"Catching the heart attack that doesn't look like one, hour by hour."*

It is NOT a chatbot. It is a **live patient board for the 6-hour window** where AI results appear as structured panels and proactive "action cards" that the clinician reviews and accepts. A small "Ask copilot" input exists but is secondary.

Users: emergency/ward physicians (main view) and patients (Patient view tab).

Demo case: **Mr. Shah** (from the challenge). He has no chest pain but has shortness of breath, sweating, diabetes, kidney disease, a rising troponin and ischaemic ECG changes: an atypical ("silent") MI presentation.

## Tech stack
- React + Vite + TypeScript
- Tailwind CSS + shadcn/ui components
- Recharts (risk gauge/bar, timeline, driver bars)
- React Flow (`@xyflow/react`) for the CCS pathway flowchart
- lucide-react icons
- No backend, no API keys, no network calls. All data from typed mock files.

## Project structure
```
mi-watch-ui/
  src/
    types.ts                 # TypeScript types mirroring the future API (see below)
    mocks/
      mrShahNote.ts          # full admission note text (below)
      extraction.ts          # extracted fields with evidence spans
      prediction.ts          # shape of MIPredictor.predict() output
      timeline.ts            # risk at arrival / 0h / 3h
      actions.ts             # copilot action cards
      scenarios.ts           # Decision Lab scenarios
      pathway.ts             # CCS pathway nodes + citations
      handoff.ts             # SBAR draft
      patientView.ts         # plain-language text in English, Hindi, Punjabi, French
      queue.ts               # 6 synthetic ED patients
      modelCard.ts           # real metrics from report.md
    api/client.ts            # functions returning mocks now (getPrediction(), etc.), async, same signatures the backend will use
    components/ ...
    pages/ or tabs/ ...
  public/val_curves.png      # copy from workspace root
```

## Layout
Top **patient banner** (sticky): `MR. SHAH · 64M · arrived 3h ago`, a horizontal 0h–6h progress bar with a marker at 3h, and a red/amber badge **"⚠ Atypical MI pattern: no chest pain"**.

Below it, **tabs**: Board | Decision Lab | CCS Pathway | Handoff | Patient view | ED Queue | Model card

### Tab 1: Board (main screen, three columns)
**Left: Source note + extraction**
- The admission note rendered as text, with **highlighted evidence spans** (colour by group: troponin, ECG, symptoms, history, labs, vitals).
- An **editable table of extracted values** grouped as Demographics, History, Symptoms, Troponin (first/max/latest), Labs, Vitals, ECG. Each row has a small "source" icon: clicking it scrolls to and pulses the matching highlight in the note. Editing a value marks the row "edited by clinician".
- A "Confirm & run model" button (static: just shows a toast).
- **"Not used by the model" panel**: facts in the note the model can't use: NT-proBNP 1,240 ng/L, SpO₂ 94%, 30 pack-year ex-smoker, father MI at 58, hypertension, dyslipidaemia, obesity. Caption: "Shown so nothing in the note is ignored."

**Centre: Risk**
- Large risk display: probability % + category chip (rule-out / intermediate / high) + a horizontal zone bar with the two thresholds marked (rule-out < 1.4%, high ≥ 5.7%). Use a placeholder probability constant `MOCK_PROBABILITY` (clearly labelled "mock") in `prediction.ts`; we'll replace it with the real `mi_predictor.py` output.
- **Risk timeline** (line/step chart): Arrival (before-labs model) → 0h (first troponin 185) → 3h (troponin 342). Each point clickable to show what changed.
- **"Why this risk" driver bars**: grouped contributions (Troponin, ECG, Symptoms, Medical history, Blood tests, Vital signs, Demographics), positive = raises risk (red), negative = lowers (blue), plus an expandable list of individual top factors with human-readable labels.
- Small footer: "Probability from a validated ML model (AUROC 0.864). The AI never estimates risk itself."

**Right: Copilot actions (proactive cards)**
Cards appear with a subtle fade-in sequence on load, each with title, 1–2 line body, a citation chip where relevant, and Accept / Dismiss buttons:
1. "Next best test: repeat hs-troponin at 6h would change the risk estimate most" (link to Decision Lab)
2. "CCS-AMI: rising troponin without ST elevation suggests a non-ST-elevation MI pathway" [CCS-AMI]
3. "Review: eGFR 34. Consider contrast and medication implications before angiography" [CCS / antiplatelet 2023]
4. "Antiplatelet therapy: review per 2023 CCS/CAIC focused update; patient already on ASA 81 mg" [Antiplatelet 2023]
5. "Draft SBAR handoff for cardiology" (link to Handoff tab)
6. "Secondary prevention: statin, BP, diabetes, smoking history" [CCS Secondary Prevention Pathway]

Under the cards, a small "Ask copilot…" input with 3 suggestion chips ("What if troponin is flat at 6h?", "Explain the ECG findings", "Why no chest pain?"). Static: show a canned answer bubble.

Wording rule for all clinical text: suggestions say "review" / "consider" and cite a guideline; never instruct definitively.

### Tab 2: Decision Lab
- Scenario cards for pending results: "6h troponin rising (e.g. 520)", "6h troponin flat (e.g. 345)", "Repeat ECG: new ST depression", "Repeat ECG: unchanged".
- Each shows the resulting (mock) probability and the change vs current, with a small bar.
- A ranked "Value of information" list: which test changes the decision most.
- Sliders for troponin and a toggle for ECG findings that update a mock what-if probability (simple local function, clearly labelled mock).

### Tab 3: CCS Pathway
- React Flow diagram: Suspected ACS → ECG: ST elevation? (No) → Troponin pattern: rising? (Yes) → Likely NSTEMI pathway → Risk stratification / antiplatelet / invasive strategy → Secondary prevention. Mr. Shah's path highlighted.
- Clicking a node opens a side panel with a short guideline excerpt placeholder, source name, and citation chip. Sources: the 4 CCS documents (2019 STEMI focused update; CCS-AMI classification; 2023 antiplatelet focused update; CCS Secondary Prevention Pathway). Use placeholder excerpt text marked "excerpt to be retrieved by Cohere"; do not invent guideline wording.

### Tab 4: Handoff
- SBAR note (Situation, Background, Assessment, Recommendation) in an editable textarea, prefilled with a mock draft built from Mr. Shah's data, with citation chips. Buttons: Copy, "Regenerate" (static), "Cardiology consult version".

### Tab 5: Patient view
- Clean, friendly, large-type layout for Mr. Shah.
- Icon array (10×10 people) showing "of 100 people with results like yours, about N had a heart attack" (N from mock probability).
- Sections: What we found, What happens next, Questions to ask your doctor.
- Language switcher: English | हिन्दी | ਪੰਜਾਬੀ | Français (mock translations in `patientView.ts`; mark non-English text as "AI translation, to be generated by Cohere").
- A "Read aloud" button (static).

### Tab 6: ED Queue
- Table of 6 synthetic patients (made-up names, ages, chief complaints) sorted by risk, with category chips, a "silent MI" badge where applicable, time since arrival, and a "next action" column. Mr. Shah is one row; clicking him goes to the Board.

### Tab 7: Model card
Use the **real** numbers (also verify against `report.md`):
- Logistic regression (C = 0.03), clinical feature set, 9,000 train / 3,000 validation encounters, MI prevalence 5.3%
- Validation AUROC **0.864**; 5-fold CV AUROC **0.869 ± 0.006**; training AUROC 0.888
- PR-AUC **0.44** (chance 0.053); Brier **0.038** (baseline 0.050)
- Thresholds: rule-out < 1.4% (validation sensitivity 94.3%, NPV 99.3%); high ≥ 5.7% (sensitivity 70.4%, specificity 85.4%, PPV 21.3%)
- Robustness: first troponin only 0.843; troponin masked 0.798; before-labs model 0.814
- Model comparison: LogReg 0.869 CV vs HistGB 0.854, Random Forest 0.852, Extra Trees 0.857
- Leakage controls: care-process features (imaging orders, ECG-done flag, troponin test count, lab-missing flags, income) excluded; cost only 0.005 AUROC
- Show `public/val_curves.png`
- "Iteration story" mini-timeline: baseline 0.851 → clinical features + regularisation 0.864
- Limitations: synthetic data, not for clinical use; history categories lack hypertension/smoking/prior MI; no SpO₂ in vitals; troponin URL assumed

## Mock data shapes (mirror the future API)
`prediction.ts` must match `mi_predictor.py`'s `predict()` output:
```ts
type Prediction = {
  probability: number; probability_percent: number;
  risk_category: "low (rule-out zone)" | "intermediate" | "high";
  thresholds: { rule_out: number; high_risk: number };
  top_factors: { feature: string; group: string; direction: "raises risk" | "lowers risk"; log_odds_contribution: number }[];
  contribution_by_group: Record<string, number>;
  missing_inputs: string[];
  model: Record<string, number | string>;
  note: string;
};
```
Extraction fields with evidence:
```ts
type ExtractedField = { key: string; label: string; group: string; value: string | number | null; unit?: string;
  evidence?: { text: string; start: number; end: number }; edited?: boolean };
```
Compute `start`/`end` by finding the evidence text in the note string at runtime (don't hard-code offsets).

## Mr. Shah's data (use exactly)
- 64-year-old man; presenting ~3h after acute shortness of breath and profuse sweating while walking to his car; nausea, lightheadedness; **denies chest pain or pressure**; a week of increasing fatigue and exertional dyspnoea.
- History: type 2 diabetes (15 y), CKD stage G3b, hypertension, dyslipidaemia, peripheral arterial disease, obesity, OSA on CPAP, GERD. No prior MI. Ex-smoker 30 pack-years (quit 5 y ago). Father died of MI at 58.
- Meds: perindopril 4 mg, amlodipine 10 mg, bisoprolol 5 mg, indapamide 1.25 mg, metformin 500 mg BID, empagliflozin 10 mg, semaglutide 1 mg weekly, insulin glargine 24 units nightly, atorvastatin 40 mg, ASA 81 mg, pantoprazole 40 mg.
- Vitals: BP 148/92, HR 98, RR 24, T 36.5 °C, SpO₂ 94% RA, weight 94 kg, BMI 32.5.
- Labs: Hb 118 g/L, WBC 10.8, platelets 264, Na 136, K 4.8, Cl 103, HCO₃ 22, urea 13.8 mmol/L, creatinine 186 µmol/L, eGFR 34, glucose 12.4 mmol/L, Mg 0.82, Ca 2.28, albumin 38, ALT 32, AST 46, **hs-troponin I 185 ng/L → 342 ng/L at 3h**, NT-proBNP 1,240 ng/L, lactate 1.8.
- ECG: normal sinus rhythm 96 bpm; **T-wave inversions and pathological Q waves; no ST elevation**; no prior ECG.
- CXR: mild pulmonary vascular congestion.

Model-input mapping for the extraction table: comorbidities = Diabetes, Chronic kidney disease, Peripheral vascular disease; admission reasons = Shortness of breath, Sweating, Nausea, Lightheadedness, Fatigue or weakness, Reduced exercise tolerance; labs = glucose, potassium, creatinine, haemoglobin, sodium, wbc, urea, troponin first 185 / max 342 / latest 342; vitals = hr, sbp, dbp, respiratory_rate, temperature; ECG = rhythm "Normal sinus", st_segment "Normal", t_wave "Inverted", q_wave "Pathological"; imaging = X-ray.

Write the full note into `mrShahNote.ts` as a realistic paragraph-formatted admission note built from the data above.

## Design
- Clinical, calm, trustworthy: light theme, white cards on a soft slate background, generous spacing, rounded-xl, subtle shadows.
- Risk colours: rule-out green, intermediate amber, high red; raises-risk red, lowers-risk blue. Always pair colour with text/icons (accessible).
- Typography: Inter or system UI; numbers large and tabular.
- Desktop-first (1440px) but usable at 1024px.
- Small "AI" sparkle marker on every AI-generated element, and "Source" / citation chips everywhere a claim comes from a document.
- A persistent footer disclaimer: "Decision support only. Synthetic data. Not for clinical use."

## Constraints
- No real patient data other than the challenge's Mr. Shah case. Queue patients are invented.
- No API keys, no fetch calls. Keep all data access behind `api/client.ts` so it can switch to the FastAPI backend later.
- Don't invent guideline text: use clearly marked placeholders for excerpts.
- Clean, typed, componentised code; no giant single file.

## Done when
- `npm install && npm run dev` runs with no errors or TypeScript errors.
- All 7 tabs render with mock data; note-highlight ↔ table linking works; tabs, sliders and language switcher are interactive.
- Write a short README explaining the structure and exactly which mock functions in `api/client.ts` to replace with backend calls.

Start by reading `report.md` and `mi_predictor.py` to confirm field names and metrics, then scaffold the project and build it tab by tab, starting with the Board.
