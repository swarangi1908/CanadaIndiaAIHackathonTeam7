"""
POST /explain: a grounded explanation of the model's result for a clinician or for the patient.

Grounding: Cohere chat receives only
  1. a case document built from predict() (or the what-if scenario's predict()), the extraction and
     the Decision Lab ranking: probability, category, drivers, missing inputs, atypical flag, facts
     the model does not use, next best test; and
  2. CCS passages retrieved for the case (clinician mode: the clinical documents; patient mode: the
     CCS patient guide "Your Health after a Heart Attack").
Citations (grounding.py): Cohere's citation spans plus rerank verification of uncited sentences
become numbered markers [n] in the text and a citation list with the exact passage, source title and page. Translation (Cohere Translate) keeps the markers, so citations
still line up in Hindi, Punjabi and French.

The English text is generated once per (patient, record, mode, scenario) and every language is a
translation of it, so the four languages say the same thing. Everything is cached in memory.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
import threading
from concurrent.futures import ThreadPoolExecutor

from . import copilot, extraction, grounding, guidelines, llm, predictor, service

LANGUAGES = {"en": "English", "hi": "Hindi", "pa": "Punjabi (Gurmukhi script)", "fr": "French"}

_cache: dict[str, dict] = {}
_english: dict[str, dict] = {}
_lock = threading.Lock()

# --------------------------------------------------------------------------- readable model drivers

_SYMPTOMS = {
    "chest_pain": "chest pain", "dyspnea": "shortness of breath", "diaphoresis": "sweating", "nausea": "nausea",
    "syncope_dizzy": "lightheadedness or fainting", "fatigue": "fatigue or weakness", "palpitations": "palpitations",
}


def feature_label(feature: str) -> str:
    f = feature
    if f == "eng_trop_rose_20pct":
        return "troponin rose by 20% or more"
    if f == "eng_ecg_ischaemia_count":
        return "number of ischaemic ECG findings"
    if f.startswith("lab_"):
        body = f[4:]
        for suffix, word in (("_max", "highest"), ("_first", "first"), ("_last", "latest"), ("_min", "lowest")):
            if body.endswith(suffix):
                name = body[: -len(suffix)].replace("_", " ")
                name = name.replace("high sensitivity troponin i", "hs-troponin I")
                return f"{name} ({word} value)"
        return body.replace("_", " ")
    if f.startswith("cm_"):
        return "history of " + f[3:].replace("_", " ")
    if f.startswith("sx_"):
        return _SYMPTOMS.get(f[3:], f[3:].replace("_", " "))
    if f.startswith("ecg_"):
        parts = f[4:].split("_")
        if parts[:2] == ["q", "wave"]:
            return "pathological Q waves" if parts[-1] == "pathological" else "Q waves " + " ".join(parts[2:])
        return "ECG " + " ".join(parts)
    if f.startswith("vit_"):
        return f[4:].replace("_", " ")
    return f.replace("eng_", "").replace("_", " ")


# --------------------------------------------------------------------------- case document


def _scenario_record(record: dict, scenario: dict | None) -> dict:
    if not scenario:
        return record
    rec = predictor.with_troponin(record, predictor.troponin_series(record) + [float(scenario["trop6h"])])
    return predictor.with_st(rec, scenario["stSegment"])


def case_document(pid: str, record: dict, p: dict, scenario: dict | None) -> str:
    """Facts for the explanation. Every number comes from predict() or the extraction.

    `record` is the patient's real (confirmed) record; `p` is predict() for that record, or for the
    what-if scenario, which is then stated explicitly as hypothetical.
    """
    name = service.display_name(pid)
    lines = [copilot.patient_document(record, name.title(), prediction=p, note=service.note(pid))]
    if scenario:
        lines.append(
            f"IMPORTANT: this explanation is for a hypothetical what-if scenario, not observed results: "
            f"6-hour hs-troponin I {scenario['trop6h']:g} ng/L and repeat ECG ST segment "
            f"{scenario['stSegment'].lower()}. The probability above is the model's output for that scenario."
        )
    drivers = [f"{feature_label(f['feature'])} ({f['group']}, {f['direction']}, {f['log_odds_contribution']:+.2f})"
               for f in p["top_factors"][:6]]
    lines.append("Main model drivers, largest first: " + "; ".join(drivers) + ".")
    lines.append(("Model inputs missing (filled with typical values): " + ", ".join(p["missing_inputs"]) + ".")
                 if p["missing_inputs"] else "All model inputs are present.")
    n = round(p["probability"] * 100)
    lines.append(f"In plain numbers: out of 100 people with results like these, about {n} had a heart attack (myocardial infarction).")
    flag = service.atypical_flag(record)
    if flag:
        lines.append(f"Atypical presentation: {flag['detail']}")
    nu = service.get_extraction(pid)["result"]["notUsed"]
    head = [f"{x['label']}: {x['value']}" for x in nu if x.get("priority") == "headline"]
    if head:
        lines.append("Facts in the note that the model does not use: " + "; ".join(head) + ".")
    egfr = extraction.egfr(record)
    if egfr is not None:
        lines.append(f"Kidney function: eGFR {egfr:g} mL/min/1.73m2 ({'reduced' if egfr < 60 else 'not reduced'}).")
    lab = predictor.decision_lab(record)
    ranked = [v for v in lab["valueOfInformation"] if v["inModel"] and v["swing"]]
    if ranked:
        lines.append("Next best test (pending results ranked by how much they could change the estimate): " + "; ".join(
            f"{i + 1}. {v['label']} (range {v['low']['probability'] * 100:.1f}% to {v['high']['probability'] * 100:.1f}%)"
            for i, v in enumerate(ranked)) + ".")
    lines.append("The diagnosis is not confirmed yet. The model was trained on synthetic data and supports, not replaces, clinical judgement.")
    return "\n".join(lines)


# --------------------------------------------------------------------------- retrieval


def _queries(mode: str, record: dict) -> list[tuple[str, list[str] | None]]:
    st = (record.get("ecg") or {}).get("st_segment")
    if mode == "patient":
        src = ["ccs-secondary-prevention"]
        return [
            ("what happens next: tests, appointments and follow-up care", src),
            ("questions to ask your care team", src),
            ("medications after a heart attack", src),
            ("support, healthy lifestyle and cardiac rehabilitation", src),
        ]
    q = [
        ("classification of acute myocardial infarction: STEMI and type 1 NSTEMI", ["ccs-ami"]),
        ("antiplatelet therapy and P2Y12 inhibitor pretreatment in NSTE-ACS with planned invasive management",
         ["ccs-antiplatelet-2023"]),
        ("kidney function, contrast and bleeding risk considerations in acute coronary syndrome", None),
        ("secondary prevention after myocardial infarction: medications and cardiac rehabilitation", None),
    ]
    if st == "Elevation":
        q.insert(0, ("STEMI reperfusion: primary PCI and first medical contact to device time", ["ccs-stemi-2019"]))
    return q


def _retrieve(mode: str, record: dict) -> list[dict]:
    idx = guidelines.index()
    seen, out = set(), []
    for query, sources in _queries(mode, record):
        for h in idx.search(query, k=2, sources=sources):
            if h["id"] not in seen and h["score"] >= 0.3:
                seen.add(h["id"])
                out.append(h)
    return out[:8]


# --------------------------------------------------------------------------- prompts

COMMON = """Use only the documents: `case` holds the patient's data and the validated risk model's output; documents starting with `ccs-` are verbatim Canadian Cardiovascular Society passages.
- Never estimate, change or invent a probability or risk; quote only numbers from `case`.
- Guidance must come from a CCS passage that applies to this patient. Recommendations written only for STEMI do not apply without ST elevation.
- Never attribute a statement to CCS, "the guidelines" or "the patient guide" unless a ccs- passage says it. Facts from `case` are the patient's data, not guideline content.
- Do not give drug doses. Do not add knowledge that is not in the documents.
- If `case` says it is a what-if scenario, say clearly that the explanation is for a hypothetical scenario."""

CLINICIAN = f"""You write a concise clinical summary for an emergency physician assessing possible myocardial infarction.

{COMMON}

Match the guidance to the model's risk category (given in the user message):
- high: the likely pathway, using the wording of the CCS classification of acute MI where a passage supports it; then antiplatelet therapy, kidney function (eGFR) and contrast, the next best test, and secondary prevention, each only where the documents support it.
- intermediate or low: do not present acute coronary syndrome treatment (antiplatelet therapy, invasive strategy) as indicated and do not state a diagnosis. Focus on the next best test and what result would change the estimate; mention guidance only as what to review if the pending results rise.
- Never draw a treatment conclusion from a patient fact alone (for example from eGFR); state the fact and say to review it.

Output: 4 to 6 markdown bullets ("- "), each one or two short sentences. The first bullet gives the model's probability, category and main drivers. Use "consider" or "review"; never give a definitive order. No heading, no closing remarks."""

PATIENT = f"""You explain test results to a patient and their family in warm, calm, plain language at a grade-6 reading level.

{COMMON}
- The diagnosis is not confirmed. Do not say the patient had a heart attack; say the team is checking for one.
- Never give a percentage. Give the number as "about N out of 100 people with results like yours had a heart attack", using the number in `case`, and add context: the care team is watching closely and more tests are coming.
- Speak directly to the patient as "you" (never "the patient" or their name in the third person).
- Avoid frightening words. No medical jargon; if a term is needed (troponin, ECG), explain it in a few words.
- Do not list lab values, units or reference ranges; say in words what they show (for example "higher than normal").
- Do not promise or describe treatments the patient will receive now; the documents do not say what was given. "What happens next" covers the pending tests and that the care team will explain the plan.
- Steps from the CCS patient guide (medications, appointments, cardiac rehabilitation) describe care after a confirmed heart attack: present them only as "if a heart attack is confirmed".

Output markdown with exactly these four headings:
### What we found
### What it means
### What happens next
### Questions to ask your doctor
Under the last heading give exactly 3 numbered questions. Keep the whole text under 230 words."""


# --------------------------------------------------------------------------- generation


# A sentence that attributes something to the guidelines ("guide you" is not an attribution).
_ATTRIBUTION = re.compile(r"\bCCS\b|guidelines?\b|patient guide|\bthe guide\b", re.I)

# Wording rule: clinician suggestions say "consider"/"review", never a definitive order.
_ORDERS = {"initiate": "initiating", "start": "starting", "give": "giving", "administer": "administering",
           "begin": "beginning", "prescribe": "prescribing", "order": "ordering", "perform": "performing",
           "obtain": "obtaining", "arrange": "arranging", "commence": "commencing", "add": "adding",
           "refer": "referring", "proceed": "proceeding", "treat": "treating", "use": "using"}


def soften_orders(markdown: str) -> str:
    """Rewrite a bullet or sentence that opens with an order ("Initiate X") as "Consider initiating X"."""
    def fix(m: re.Match) -> str:
        verb = m.group(2)
        return f"{m.group(1)}Consider {_ORDERS[verb.lower()]}"
    pattern = r"(^\s*[-*]\s+|(?<=[.!?]\s))(" + "|".join(v.capitalize() for v in _ORDERS) + r")\b"
    return re.sub(pattern, fix, markdown, flags=re.M)


def _generate_english(pid: str, record: dict, mode: str, scenario: dict | None) -> dict:
    rec = _scenario_record(record, scenario)
    p = predictor.predict(rec)
    hits = _retrieve(mode, rec)
    docs = [{"id": "case", "data": {"title": "Patient case and model output", "text": case_document(pid, record, p, scenario)}}]
    by_id: dict[str, dict] = {}
    for i, h in enumerate(hits):
        doc_id = f"{h['source']}#{i}"
        by_id[doc_id] = h
        src = guidelines.SOURCE_BY_ID[h["source"]]
        docs.append({"id": doc_id, "data": {"title": f"{src['title']}, page {h['page']}", "text": h["text"]}})
    ask = (f"Write the clinical summary for this patient. Model risk category: {p['risk_category']}."
           if mode == "clinician" else "Explain these results to the patient.")
    res = llm.chat(
        [{"role": "system", "content": CLINICIAN if mode == "clinician" else PATIENT}, {"role": "user", "content": ask}],
        documents=docs,
        temperature=0.2,
    )
    generated_by = llm.last_model()
    # Citations are placed on the raw text (Cohere's offsets refer to it); the wording fix runs after.
    text, cites = grounding.cite(llm.text_of(res), res.message.citations, by_id)
    if mode == "clinician":
        text = soften_orders(text)
    # Sentences that name CCS / the guidelines but kept no citation after the checks.
    unverified = [t.strip(" -*") for t in re.split(r"(?<=[.!?])\s+|\n", text)
                  if re.search(_ATTRIBUTION, t) and not re.search(r"\[\d+\]", t) and len(t.strip()) > 20]
    return {
        "text": text.strip(),
        "citations": cites,
        "unverified": unverified,
        "model_output": {"probability": p["probability"], "risk_category": p["risk_category"],
                         "people_out_of_100": round(p["probability"] * 100)},
        "generated_by": generated_by,
    }


# "about N out of 100 people": the one number a patient must not misread. Translators sometimes
# swap the order ("95 में से 100" = "100 out of 95"), so the phrase is fixed and checked.
OUT_OF_100 = {
    "hi": ("100 में से लगभग {n} लोगों", r"100 में से (?:लगभग )?{n}\b", r"\b{n} में से 100\b", "100 में से {n}"),
    "pa": ("100 ਵਿੱਚੋਂ ਲਗਭਗ {n} ਲੋਕਾਂ", r"100 ?(?:ਵਿੱਚੋਂ|ਵਿਚੋਂ|ਚੋਂ) (?:ਲਗਭਗ )?{n}\b", r"\b{n} ?(?:ਵਿੱਚੋਂ|ਵਿਚੋਂ|ਚੋਂ) 100\b", "100 ਵਿੱਚੋਂ {n}"),
    "fr": ("environ {n} personnes sur 100", r"\b{n} (?:personnes )?sur 100\b", r"\b100 sur {n}\b", "{n} sur 100"),
}


def _check_out_of_100(out: str, markdown: str, language: str) -> tuple[str, bool]:
    """Fix a swapped "N out of 100" phrase. Returns (text, ok)."""
    m = re.search(r"about (\d+) out of 100", markdown)
    if not m or language not in OUT_OF_100:
        return out, True
    n = m.group(1)
    _, good, swapped, fixed = OUT_OF_100[language]
    if re.search(good.format(n=n), out):
        return out, True
    out, k = re.subn(swapped.format(n=n), fixed.format(n=n), out)
    return out, bool(k) and bool(re.search(good.format(n=n), out))


def _blocks(markdown: str, max_chars: int = 450) -> list[str]:
    """Split at blank lines and headings into blocks of at most ~max_chars, translated in parallel
    so each Cohere call stays well inside the 20 s timeout (Gurmukhi output is long)."""
    parts = [b for b in re.split(r"\n\s*\n|\n(?=#)", markdown) if b.strip()]
    blocks: list[str] = []
    for part in parts:
        if blocks and not part.lstrip().startswith("#") and len(blocks[-1]) + len(part) < max_chars:
            blocks[-1] += "\n\n" + part
        else:
            blocks.append(part)
    return blocks


def _translate(markdown: str, language: str) -> tuple[str, bool, str | None]:
    """Returns (translation, number_check_ok, model used)."""
    target = LANGUAGES[language]
    system = (
        f"Translate the user's text from English into {target}. Rules: keep the markdown structure exactly "
        "(headings, bullets, numbering); keep every bracketed citation marker such as [1] or [2] unchanged and in "
        "place; keep all numbers unchanged. Keep medical terms accurate: use the standard term in the target "
        "language and, the first time a key test is named (troponin, ECG), keep the English term in parentheses. "
        "Keep the tone warm and plain. Output only the translation."
    )
    m = re.search(r"about (\d+) out of 100 people", markdown)
    if m and language in OUT_OF_100:
        system += (f' Translate "about {m.group(1)} out of 100 people" exactly as '
                   f'"{OUT_OF_100[language][0].format(n=m.group(1))}" (adjust only the grammatical ending if needed).')

    def one(block: str) -> tuple[str, str | None]:
        res = llm.chat([{"role": "system", "content": system}, {"role": "user", "content": block}],
                       kind="translate", temperature=0)
        return llm.text_of(res), llm.last_model()

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(one, _blocks(markdown)))
    out = "\n\n".join(t for t, _ in results)
    model = results[-1][1] if results else None
    # The markers carry the citations: if translation lost any, append them so no citation disappears.
    missing = [mk for mk in re.findall(r"\[\d+\]", markdown) if mk not in out]
    out = out + ("\n\n" + " ".join(dict.fromkeys(missing)) if missing else "")
    out, ok = _check_out_of_100(out, markdown, language)
    return out, ok, model


def explain(pid: str, mode: str, language: str, scenario: dict | None = None) -> dict:
    record = service.current_record(pid)
    base_key = hashlib.sha256(json.dumps([pid, record, mode, scenario, llm.ACTIVE["chat"]], sort_keys=True,
                                         default=str).encode()).hexdigest()
    key = f"{base_key}:{language}"
    with _lock:
        if key in _cache:
            return {**_cache[key], "cached": True}
        english = _english.get(base_key)
    if english is None:
        english = _generate_english(pid, record, mode, scenario)
        with _lock:
            _english[base_key] = english
    number_ok, translated_by = True, None
    if language == "en":
        text = english["text"]
    else:
        text, number_ok, translated_by = _translate(english["text"], language)
    out = {
        "text_markdown": text,
        "citations": english["citations"],
        "unverified": english["unverified"],
        "mode": mode,
        "language": language,
        "scenario": scenario,
        "model_output": english["model_output"],
        "generated_by": english["generated_by"],
        "translated_by": translated_by,
        # False only if the translated "N out of 100" phrase could not be confirmed; show English then.
        "number_check_ok": number_ok,
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
    }
    with _lock:
        _cache[key] = out
    return {**out, "cached": False}
