# MI Watch: the six-hour copilot

*Catching the heart attack that doesn't look like one, hour by hour.*

MI Watch is a decision-support prototype for the emergency department, built by Team 7 for the
**Canada–India AI Hackathon (Cohere + Health Data Nexus)**. It follows a patient with suspected
myocardial infarction (MI) through the first six hours (arrival, 0 h, 3 h and 6 h troponin), shows a
validated risk estimate at each step, and links every suggestion to the Canadian Cardiovascular
Society (CCS) guidelines.

> **Decision support only. Synthetic data. Not for clinical use.** The demo patient, Mr. Shah, and
> every other patient in this repository are synthetic.

---

## Contents

- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [How Cohere is used](#how-cohere-is-used)
- [The risk model](#the-risk-model)
- [Repository layout](#repository-layout)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Troubleshooting](#troubleshooting)
- [Safety and limitations](#safety-and-limitations)
- [Sources and licences](#sources-and-licences)

---

## What it does

The demo case is Mr. Shah, 64, who arrives short of breath and sweating but **without chest pain**:
an atypical presentation that is easy to under-call. MI Watch:

1. **Reads the admission note.** Cohere extracts the model's inputs (age, vitals, troponin values,
   ECG findings, history), and every value is highlighted where it appears in the note so a clinician
   can check and edit it before anything is calculated.
2. **Estimates MI risk with a validated model**, not with the language model. At 3 h, Mr. Shah's
   estimate is **94.8% (high)**, up from 77.2% at arrival.
3. **Shows what would change the estimate.** The Decision Lab ranks pending tests by how much they
   could move the risk, and a what-if lets you try a 6 h troponin value or a new ECG finding.
4. **Grounds suggestions in the CCS guidelines.** The copilot answers questions using retrieved
   guideline passages, quoting the page each claim comes from. If no passage supports an answer, it
   says so instead of guessing.

### Screens

| Tab | What it shows |
|---|---|
| **Board** | Admission note with evidence highlights, editable extracted values, risk card and zone bar, risk timeline, risk drivers, suggested actions, and the Ask-the-copilot panel |
| **Decision Lab** | Pending-result scenarios, value-of-information ranking, troponin and ECG what-if |
| **CCS Pathway** | The CCS acute-coronary-syndrome pathway with Mr. Shah's route and verbatim guideline excerpts per step |
| **Handoff** | SBAR and cardiology-consult drafts (sample text) |
| **Patient view** | Plain-language summary with a 10×10 icon array, in English, Hindi, Punjabi and French |
| **ED Queue** | A sample queue sorted by risk (all patients except Mr. Shah are invented) |
| **Model card** | Validation metrics, thresholds, robustness, subgroups, leakage controls and limitations |

---

## How it works

```
        Browser (React, http://localhost:5173)
                     │  JSON over HTTP
                     ▼
        FastAPI backend (http://127.0.0.1:8000)
          │                         │
          │ risk numbers            │ language tasks
          ▼                         ▼
   mi_predictor.py             Cohere API
   + exported models           (chat, embed, rerank, translate)
   (runs locally,                   │
    no AI involved)                 ▼
                          CCS guideline PDFs
                          (indexed and searched)
```

**Separation of duties:** the probability always comes from `mi_predictor.py`. The language model
reads notes, finds guideline passages and writes explanations. It never estimates risk.

---

## How Cohere is used

| Task | Cohere model | Details |
|---|---|---|
| Reading the admission note | `command-a-plus-05-2026` | Structured JSON output limited to the model's vocabulary; each value carries a quote that is located in the note |
| Guideline search | `embed-v5.0-pro` + `rerank-v5.0-pro` | The four CCS PDFs are split into ~400 passages and embedded; searches are reranked |
| Copilot answers | `command-a-plus-05-2026` | Grounded on the confirmed patient record, the model output and the retrieved CCS passages |
| Citation checking | `rerank-v5.0-pro` | Each cited sentence is scored against its passage; weak citations are dropped and supported sentences without a citation are cited |
| Translations | `command-a-translate-08-2025` | Hindi, Punjabi and French, with a check that "N out of 100" numbers survive translation |

If a configured model is unavailable, the backend falls back to `command-a-03-2025`, `embed-v4.0`
or `rerank-v3.5`; `GET /health` reports which models are active.

---

## The risk model

A logistic regression (C = 0.03) on 105 model columns (the `C_clinical` feature set), trained on
9,000 synthetic encounters and validated on 3,000 (MI prevalence 5.3%). Full details are in
[`report.md`](report.md) and [`experiment_log.csv`](experiment_log.csv).

| Metric | Value |
|---|---|
| Cross-validated AUROC | 0.869 ± 0.006 |
| Validation AUROC | 0.864 |
| Validation PR-AUC | 0.440 (prevalence 0.053) |
| Validation Brier score | 0.038 |
| Calibration slope / intercept | 0.98 / −0.02 |

**Risk zones (validation set):**

| Zone | Threshold | Sensitivity | Specificity | NPV |
|---|---|---|---|---|
| Rule-out | < 1.44% | 94.3% | 45.3% | 99.3% |
| High risk | ≥ 5.68% | 70.4% | 85.4% | 98.1% |

**Robustness:** AUROC 0.843 with only the first troponin, and 0.814 for the separate before-labs
model used at arrival (`mi_model_notrop_export.json`).

Logistic regression beat histogram gradient boosting, random forest, extra trees and a soft-vote
ensemble under a rule fixed before the comparison. Validation curves are in
[`val_curves.png`](val_curves.png).

**Model files (workspace root, used read-only by the backend):**

- `mi_predictor.py` reproduces the training notebook's feature engineering and the logistic
  regression without scikit-learn.
- `mi_model_export.json` holds the full model.
- `mi_model_notrop_export.json` holds the before-labs model, which uses no troponin.

---

## Repository layout

```
.
├── README.md                    This file
├── report.md                    Model technical summary (metrics, thresholds, subgroups, leakage)
├── experiment_log.csv           Every model experiment with CV and validation scores
├── val_curves.png               Validation ROC / PR / calibration curves
├── mi_predictor.py              Risk predictor (pure Python + NumPy/pandas)
├── mi_model_export.json         Full model
├── mi_model_notrop_export.json  Before-labs model
├── Heart Attack Challenge.pdf   Challenge brief
├── guidelines-ccms/             The four CCS guideline PDFs used for retrieval
├── backend/                     FastAPI + Cohere service      → see backend/README.md
│   ├── app/                       API, extraction, guideline search, copilot, citations
│   ├── data/mr_shah_note.txt      The synthetic demo admission note
│   └── cache/                     Saved guideline index and Mr. Shah's extraction
└── mi-watch-ui/                 React + Vite frontend         → see mi-watch-ui/README.md
```

---

## Quick start

### Prerequisites

- **Python 3.12**
- **Node.js 20** or later (tested on 20.16)
- A **Cohere API key** from https://dashboard.cohere.com/api-keys (a free trial key works; see
  [Configuration](#configuration))

### 1. Backend

From the repository root:

```bash
# once: create the virtual environment and install dependencies
python -m venv .venv
.venv/Scripts/python -m pip install -r backend/requirements.txt     # Windows
# .venv/bin/python -m pip install -r backend/requirements.txt       # macOS / Linux

# once: add your Cohere key
cp backend/.env.example backend/.env
#   then edit backend/.env and set COHERE_API_KEY=...

# every time: start the backend (from the backend folder)
cd backend
../.venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

On Windows PowerShell the same commands are:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env     # then add your key
cd backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

The backend is ready when you see `Uvicorn running on http://127.0.0.1:8000`. Check
http://127.0.0.1:8000/health: it should show `"warm": true`.

### 2. Frontend

In a **second** terminal:

```bash
cd mi-watch-ui
npm install                                         # once
echo VITE_API_URL=http://127.0.0.1:8000 > .env.local  # once: use the live backend
npm run dev
```

Open http://localhost:5173. The top bar shows a green **Live backend** pill when it is connected.

Run `npm` commands from inside `mi-watch-ui/`; the repository root has no `package.json`.

### Offline mode (no backend, no key)

Leave `VITE_API_URL` unset (delete `mi-watch-ui/.env.local`, or put `#` in front of the line) and
run only the frontend. Every screen then uses built-in sample data. The model numbers in the samples
are real snapshots for Mr. Shah, but nothing is computed live, and the copilot gives canned answers.

### What still works if Cohere is unavailable

The risk prediction, timeline, Decision Lab and what-if never call Cohere, and Mr. Shah's extraction
and the guideline index are saved in `backend/cache/`. Without a working key, only the copilot and
reading new notes stop working.

---

## Configuration

All backend settings live in `backend/.env` (never committed; see `backend/.env.example`).

| Setting | Default | Purpose |
|---|---|---|
| `COHERE_API_KEY` | (none) | Required for the copilot and for reading new notes |
| `COHERE_CALLS_PER_MIN` | `0` (no limit) | Client-side rate limit. **Set to `9` for a Cohere trial key**, which allows 10 calls a minute; calls then wait instead of failing with HTTP 429 |
| `WARM_EXPLAIN` | `0` | `1` pre-generates Mr. Shah's explanations at startup (about 20 Cohere calls) |
| `COHERE_CHAT_MODEL`, `COHERE_EMBED_MODEL`, `COHERE_RERANK_MODEL`, `COHERE_TRANSLATE_MODEL` | the models above | Override the Cohere models. Changing the embed model rebuilds the guideline index |
| `COHERE_TIMEOUT_S` / `COHERE_RETRIES` | `20` / `2` | Per-call timeout and retries |
| `EXTRACTION_TIMEOUT_S` | `120` | Timeout for reading a whole admission note |
| `CORS_ORIGINS` | ports 5173 | Extra allowed frontend origins (any `localhost` port is already allowed) |

**Trial keys are slow for the copilot.** Each answer takes about 11 Cohere calls (search, answer and
citation checks), so with `COHERE_CALLS_PER_MIN=9` the first answer is quick and later ones can take
one to two minutes. Repeated questions are answered from memory instantly. A production key removes
the wait.

---

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `npm error ... Could not read package.json` | `npm` was run from the repository root. `cd mi-watch-ui` first |
| Vite says `Port 5173 is in use` and starts on 5174 | `npm run dev` is already running in another terminal. Use that one, or stop it with Ctrl+C |
| Blank page after updating the code | The browser is holding old files. Hard refresh with Ctrl+Shift+R, or open a new tab |
| Backend log shows `OPTIONS ... 400 Bad Request` | The frontend's address isn't allowed. Any `localhost` port is allowed by default; add other addresses to `CORS_ORIGINS` |
| `429 Too Many Requests` / "Trial key ... 10 API calls / minute" | Set `COHERE_CALLS_PER_MIN=9` in `backend/.env` and restart the backend |
| `API key rejected; check COHERE_API_KEY` | The key is missing, mistyped or expired. Update `backend/.env` and restart the backend |
| `422 No valid response generated` in the log | Intermittent Cohere generation failure. The backend retries automatically; no action needed |
| `error while attempting to bind on address ... 8000` | A backend is already running. Stop it with Ctrl+C, or close its terminal |

The backend doesn't reload code automatically. Restart it after changing code or `.env`.

---

## Safety and limitations

- **Not a medical device.** The model was trained and validated only on **synthetic** data and has not
  been validated on real patients.
- **The language model never computes risk.** It extracts inputs (which a clinician confirms), finds
  guideline passages and drafts text.
- **Clinical wording is advisory.** Suggestions say "review" or "consider" and cite a guideline; they
  never instruct.
- **Citations are verbatim.** Every guideline claim links to the exact passage and page, and
  unsupported claims are flagged.
- **Known model quirks:**
  - A *falling* 6 h troponin slightly raises the estimate, because the latest value has a small
    negative coefficient and the model also uses the maximum.
  - The final model keeps five troponin missing-value indicators, although `report.md` lists
    lab-missing indicators among the excluded care-process signals.
- **Subgroup performance varies.** Validation AUROC is lower for chest-pain presentations (0.79) and
  when troponin was not measured (0.78). See `report.md`.
- **Translations are AI-generated** and need review by fluent speakers before any real use.

---

## Sources and licences

The code in this repository is released under the [MIT License](LICENSE).

The guideline PDFs in `guidelines-ccms/` and the hackathon documents belong to their publishers. They
are included only to reproduce the hackathon demo and are **not** covered by the MIT License:

| File | Document |
|---|---|
| `2019-STEMI-Guidelines.pdf` | 2019 CCS/CAIC focused update of the STEMI guidelines, *Can J Cardiol*, doi:10.1016/j.cjca.2018.11.031 |
| `PIIS0828282X2301735X.pdf` | CCS classification of acute atherothrombotic MI, *Can J Cardiol* 2023, doi:10.1016/j.cjca.2023.09.020 |
| `PIIS0828282X2301841X.pdf` | 2023 CCS/CAIC focused update of the antiplatelet guidelines, *Can J Cardiol*, doi:10.1016/j.cjca.2023.10.013 |
| `CCS-AfterYourHeartAttack-EN_Oct2026.pdf` | "Your Health after a Heart Attack", CCS patient guide, https://ccs.ca/ |
