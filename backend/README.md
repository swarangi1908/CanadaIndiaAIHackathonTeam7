# MI Watch backend

FastAPI service behind the MI Watch frontend (`../mi-watch-ui`). It runs on the laptop: no patient
data leaves the machine except the text sent to Cohere for extraction, retrieval and drafting.

What runs where:

| Piece | Done by |
|---|---|
| Risk numbers (probability, timeline, scenarios, what-if) | `mi_predictor.py` with the exported models (workspace root, used read-only). The LLM never estimates risk. |
| Reading an admission note into model inputs | Cohere `command-a-plus-05-2026` (thinking budget 2048) with a vocabulary-constrained JSON schema; every value carries a quote located in the note at runtime |
| Guideline search | Cohere `embed-v5.0-pro` recall + `rerank-v5.0-pro` over the four PDFs in `../guidelines-ccms/` |
| Pathway excerpts | Verbatim PDF passages (with page) that rerank ≥ 0.62; otherwise the node says no passage was found |
| Explanations (`/explain`) | Cohere chat grounded only on the model output + retrieved CCS passages, for clinicians or patients; Cohere Translate (`command-a-translate-08-2025`) for Hindi, Punjabi, French |
| Ask copilot | Cohere chat grounded on the confirmed record + model output and the reranked CCS passages |

Models come from `.env` (see `.env.example`). An unknown model is logged and replaced by the previous
generation (`command-a-03-2025`, `embed-v4.0`, `rerank-v3.5`); `/health` shows the active ones.

### Citations

Every guideline citation carries the verbatim passage, source title and page (`grounding.py`):

1. Cohere's citation spans that point at a CCS passage become numbered markers `[n]`.
2. Each span is checked with Rerank against its passage; spans below 0.30 are dropped (Cohere sometimes
   cites a passage that only shares words with the claim).
3. `command-a-plus` often cites only the patient document, so every uncited sentence is scored against
   the retrieved passages; a passage scoring ≥ 0.50 is cited as `via: "rerank-verified"`.
4. Sentences that still name CCS or the guidelines without a citation are listed in `unverified`.

### Resilience

Every Cohere call has a 20 s timeout and 2 retries (backoff; longer after a 429; Cohere's intermittent
422 "no valid response" is retried too). If a generation call keeps failing, the fallback model is tried
once for that call. Anything still failing returns **HTTP 503** `{detail, fallback: true}` so the
frontend can show cached or mock content. For a Cohere trial key (10 calls a minute), set
`COHERE_CALLS_PER_MIN=9` in `.env`: calls then queue instead of failing with 429. Model-only endpoints (`/predict`, `/whatif`, timeline,
decision lab) never call Cohere. Exceptions to the 20 s timeout: extraction (120 s, a whole note into
~30 cited fields) and translation, which is split into blocks translated in parallel so each call stays short.

## Run

```bash
# once
cp .env.example .env               # then put your Cohere key in .env
../.venv/Scripts/python.exe -m pip install -r requirements.txt

# every time (from this folder)
../.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Then in `../mi-watch-ui`, set `VITE_API_URL=http://127.0.0.1:8000` in `.env.local` and run `npm run dev`.
Use `127.0.0.1`, not `localhost`: on Windows `localhost` tries IPv6 first and adds ~200 ms per request.

`--reload` is best avoided on Windows: its file watcher can stall. Restart the server after code changes.

## Startup

On start the server warms up in the background (`GET /health` → `warm: true` when done):

- **Guideline index** (~25 s on first build): the four PDFs are split into ~400 English chunks (French
  abstracts, author blocks and reference lists dropped; Elsevier font glyphs such as `‡`→`≥` fixed) and
  embedded. Cached in `cache/guidelines_*.{json,npy}`; rebuilt when a PDF, the chunker or the embed model changes.
- **Pathway excerpts** (~20 s): one retrieval per node, cached in `cache/pathway_excerpts.json`.
- **Mr. Shah's extraction**: cached in `cache/extraction_shah.json` (verified field by field; re-run with
  `?refresh=true`).
- **Default explanations** for Mr. Shah (clinician and patient, English), in memory: only with
  `WARM_EXPLAIN=1`, because they take about 20 Cohere calls.

New notes from `POST /patients` are extracted in ~25 s and cached in `cache/extraction_<id>.json`; the id
is derived from the note text, so the same note always maps to the same patient, also after a restart.

The guideline index, pathway excerpts and Mr. Shah's extraction are committed, so a fresh clone starts
without calling Cohere; other files in `cache/` (notes pasted in while testing) are gitignored. Delete
`cache/` to rebuild everything.

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/health` | `warm`, warm-up steps, configured and active models, fallbacks used |
| POST | `/patients` `{note}` | `{id, created, fields, dropped, summary}`: registers a synthetic note and extracts it |
| GET | `/patients/{id}/summary` | header data, atypical-presentation flag |
| GET | `/patients/{id}/extraction?refresh=` | `ExtractionResult`: fields with evidence offsets, facts not used by the model, symptom flags |
| POST | `/predict` `{patient_id, fields?}` | `Prediction`. With `fields`, the confirmed values replace the record used by every endpoint below |
| GET | `/patients/{id}/risk-timeline` | arrival / 0 h / 3 h probabilities and the 6 h projection |
| GET | `/patients/{id}/decision-lab` | scenarios, value-of-information ranking, what-if config |
| POST | `/whatif` `{patient_id, trop6h, stSegment}` | model re-run with a hypothetical 6 h troponin and repeat-ECG ST finding |
| POST | `/explain` `{patient_id, mode, language, scenario?}` | `{text_markdown, citations[{marker, source_id, source_title, page, quote, via}], unverified, mode, language, model_output, generated_by, translated_by, number_check_ok, generated_at, cached}` |
| GET | `/guidelines/sources` | the four CCS documents, `audience`, how much of each is indexed |
| GET | `/guidelines/search?q=&k=` | verbatim passages with source, page and rerank score |
| GET | `/pathway/ccs-acs/excerpts` | per pathway node: `retrieved` quotes or `not-found` |
| GET | `/copilot/suggestions` | suggested questions |
| POST | `/copilot/ask` `{patient_id, question}` | answer, CCS citations with pages, quoted passages, `citationPending` |

`mode` is `clinician` (4–6 bullets, "review/consider", guidance matched to the risk category, no dosing)
or `patient` (grade-6 language, "about N out of 100 people…", four sections, 3 questions, prefers the CCS
patient guide). `language` is `en`, `hi`, `pa` or `fr`; the English text is generated once and translated,
and the translated "N out of 100" phrase is checked (`number_check_ok`). Responses are cached per
(patient, record, mode, language, scenario).

Unknown patient ids return 404.

## Guideline documents

| Source id | File | Document |
|---|---|---|
| `ccs-stemi-2019` | `2019-STEMI-Guidelines.pdf` | 2019 CCS/CAIC STEMI focused update |
| `ccs-ami` | `PIIS0828282X2301735X.pdf` | CCS classification of acute atherothrombotic MI (tissue-injury stages), 2023 |
| `ccs-antiplatelet-2023` | `PIIS0828282X2301841X.pdf` | CCS/CAIC 2023 antiplatelet focused update |
| `ccs-secondary-prevention` | `CCS-AfterYourHeartAttack-EN_Oct2026.pdf` | "Your Health after a Heart Attack", the CCS patient guide (`audience: "patient"`) |

None of the four contains the universal-definition troponin criteria, so the pathway's troponin
nodes show "no supporting passage found" rather than a weak match.

