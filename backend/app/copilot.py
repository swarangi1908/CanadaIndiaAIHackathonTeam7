"""
Ask-copilot: Cohere chat grounded on two kinds of documents.

1. The patient record as confirmed on the Board, with the validated model's output and the
   Decision Lab scenarios (every number in it comes from predict(), never from the LLM).
2. The CCS guideline passages that rerank highest for the question (verbatim PDF text).

Cohere returns citation spans that point at the documents it used. Guideline citations are
passed to the frontend with their page and quote; when an answer cites no guideline passage,
`citationPending` is set so the UI shows that the claim still needs a source.
"""

from __future__ import annotations

import hashlib
import json
import re
import threading

from . import config, extraction, grounding, guidelines, llm, predictor

SUGGESTIONS = [
    {"id": "flat-6h", "question": "What if troponin is flat at 6h?"},
    {"id": "ecg", "question": "Explain the ECG findings"},
    {"id": "no-chest-pain", "question": "Why no chest pain?"},
    {"id": "antiplatelet", "question": "What do the CCS guidelines say about P2Y12 pretreatment?"},
]

SYSTEM = """You are MI Watch, a decision-support copilot for an emergency physician assessing possible myocardial infarction in the first six hours.

Documents:
- `patient-record`: the patient's confirmed data, the validated risk model's output and its what-if scenarios. Use it for every fact about the patient and every model number.
- Documents whose id starts with `ccs-`: verbatim passages from Canadian Cardiovascular Society guidelines. Use them for guidance.

Rules:
- Questions about the patient or the model: answer from patient-record.
- Never estimate, adjust or invent a risk or probability. Quote model numbers exactly as written in patient-record. If asked for the risk under inputs that patient-record does not list, say the copilot cannot estimate it and suggest editing the value on the Board (Confirm & run model) or using the Decision Lab, which re-run the validated model.
- Check that each CCS passage applies to this patient. Recommendations written only for STEMI do not apply when patient-record shows no ST elevation: do not present them as advice for this patient. Passages about NSTE-ACS or NSTEMI, or about ACS in general, do apply.
- Guidance: use only CCS passages that directly address the question, and phrase it as "consider" or "review". Never give a definitive instruction or order. Ignore CCS passages that are off-topic; never mention them.
- Only when no applicable CCS passage addresses the question, say in one sentence that the indexed CCS documents do not cover it. Never say this and then quote guidance on the same point.
- Never say the CCS documents do not cover a question that is about the patient's own data or the model: answer it from patient-record.
- Do not add knowledge that is not in the documents.
- Do not give drug doses.
- Plain clinical English, at most 90 words, one or two short paragraphs, no headings, no bullet lists."""

_cache: dict[str, dict] = {}
_lock = threading.Lock()


UNITS = {
    "hr": ("heart rate", "beats/min"), "sbp": ("systolic BP", "mmHg"), "dbp": ("diastolic BP", "mmHg"),
    "respiratory_rate": ("respiratory rate", "/min"), "temperature": ("temperature", "°C"),
    "glucose": ("glucose", "mmol/L"), "potassium": ("potassium", "mmol/L"), "creatinine": ("creatinine", "µmol/L"),
    "haemoglobin": ("haemoglobin", "g/L"), "sodium": ("sodium", "mmol/L"), "wbc": ("WBC", "×10⁹/L"),
    "urea": ("urea", "mmol/L"),
}


def _measure(key: str, values) -> str:
    name, unit = UNITS.get(key, (key, ""))
    return f"{name} {_fmt_series(values)} {unit}".strip()


def _subgroups() -> dict[str, tuple[int, int, float]]:
    """Validation subgroup table from report.md (read-only): name -> (n, events, AUROC)."""
    out = {}
    path = config.WORKSPACE_DIR / "report.md"
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            m = re.match(r"\s*(.+?)\s+(\d+)\s+(\d+)\s+(0\.\d+)\s+0\.\d+\s+0\.\d+\s*$", line)
            if m:
                out[m.group(1)] = (int(m.group(2)), int(m.group(3)), float(m.group(4)))
    return out


SUBGROUPS = _subgroups()


def _patient_subgroups(record: dict, egfr: float | None) -> list[str]:
    reasons = record.get("admission_reasons", [])
    names = ["Male" if record.get("sex") == "M" else "Female", "Age >= 65" if record.get("age", 0) >= 65 else "Age < 65"]
    if "Diabetes" in record.get("comorbidities", []):
        names.append("Diabetes")
    if egfr is not None and egfr < 60:
        names.append("eGFR < 60")
    if "Chest discomfort" in reasons:  # model vocabulary for chest pain
        names.append("Chest pain")
    elif any(r in reasons for r in ("Shortness of breath", "Sweating", "Nausea", "Lightheadedness")):
        names.append("Atypical (no chest pain, anginal equivalent)")
    names.append("Troponin measured" if (record.get("labs") or {}).get(predictor.TROP) else "Troponin not measured")
    return [f"{n}: AUROC {SUBGROUPS[n][2]} ({SUBGROUPS[n][0]} encounters, {SUBGROUPS[n][1]} MIs)" for n in names if n in SUBGROUPS]


def _fmt_series(values) -> str:
    return ", ".join(f"{v:g}" for v in values)


def patient_document(record: dict, name: str = "Mr. Shah", prediction: dict | None = None, note: str = "") -> str:
    """Plain-text summary of the confirmed record and the model output (numbers from predict())."""
    p = prediction or predictor.predict(record)
    lab = predictor.decision_lab(record)
    trop = (record.get("labs") or {}).get(predictor.TROP, [])
    ecg = record.get("ecg") or {}
    vit = record.get("vitals", {})
    labs = {k: v for k, v in record.get("labs", {}).items() if k != predictor.TROP}
    sex = {"M": "male", "F": "female"}.get(record.get("sex"), record.get("sex"))
    lines = [
        f"Patient: {name}, {record.get('age')}-year-old {sex}, in the emergency department"
        + (" about 3 hours after arrival." if len(trop) >= 2 else "."),
        f"Presenting complaint (from the note): {record.get('complaint_text', '').strip()}",
        f"Medical history: {', '.join(record.get('comorbidities', [])) or 'none recorded'}.",
        f"Reasons for admission: {', '.join(record.get('admission_reasons', [])) or 'none recorded'}.",
        (f"High-sensitivity troponin I (ng/L), in order: {_fmt_series(trop)} "
         f"(upper reference limit {predictor.TROP_URL['M' if record.get('sex') == 'M' else 'F']} ng/L for "
         f"{'men' if record.get('sex') == 'M' else 'women'}). The 6-hour sample is pending." if trop
         else "High-sensitivity troponin I: not yet measured."),
        "ECG: " + (", ".join(f"{k.replace('_', ' ')} {v}" for k, v in ecg.items() if v) or "not recorded")
        + "."
        + (" No previous ECG is available for comparison." if re.search(r"no (previous|prior|old) ecg", note, re.I) else "")
        + " A repeat ECG is pending.",
        "Vital signs: " + "; ".join(_measure(k, v) for k, v in vit.items()) + ".",
        "Blood tests: " + "; ".join(_measure(k, v) for k, v in labs.items()) + ".",
    ]
    egfr = extraction.egfr(record)
    if egfr:
        lines.append(f"eGFR (CKD-EPI 2021, derived): {egfr:g} mL/min/1.73m2.")
    th = p["thresholds"]
    groups = ", ".join(f"{g} {v:+.2f}" for g, v in p["contribution_by_group"].items())
    lines += [
        f"Validated risk model (logistic regression, validation AUROC {p['model']['val_auroc']}): "
        f"probability of MI {p['probability_percent']}%, category {p['risk_category']} "
        f"(rule-out below {th['rule_out'] * 100:.1f}%, high risk at or above {th['high_risk'] * 100:.1f}%).",
        f"Model log-odds contribution by input group: {groups}.",
        "Model what-if scenarios for the pending tests: "
        + "; ".join(f"{s['title']} ({s['assumption']}): {s['probability'] * 100:.1f}%" for s in lab["scenarios"])
        + ".",
        "Model validation performance in the subgroups this patient belongs to: "
        + "; ".join(_patient_subgroups(record, egfr)) + ".",
        "The model was trained on synthetic data. It supports, and does not replace, clinical judgement.",
    ]
    return "\n".join(lines)


def _retrieval_query(question: str, record: dict) -> str:
    """Add the patient's presentation so retrieval favours guidance for his pathway."""
    st = (record.get("ecg") or {}).get("st_segment")
    context = "suspected ST-elevation myocardial infarction (STEMI)" if st == "Elevation" else (
        "suspected non-ST-elevation acute coronary syndrome (NSTE-ACS), no ST elevation on ECG"
    )
    return f"{question} (patient context: {context})"


def _fold_bullets(text: str) -> str:
    """The UI shows prose: turn a "- item" list into one sentence ("a, b and c.")."""
    out, items = [], []
    for line in text.splitlines() + [""]:
        m = re.match(r"\s*[-•*]\s+(.*)", line)
        if m:
            items.append(m.group(1).rstrip(".;"))
            continue
        if items:
            after_colon = bool(out) and out[-1].rstrip().endswith(":")
            # Lower-case each item's first letter unless it starts an acronym (ST, ECG...).
            low = [i if (len(i) > 1 and i[1].isupper()) or (n == 0 and not after_colon) else i[0].lower() + i[1:] for n, i in enumerate(items)]
            joined = ", ".join(low[:-1]) + (" and " if len(low) > 1 else "") + low[-1]
            if after_colon:
                out[-1] = out[-1].rstrip() + " " + joined + "."
            else:
                out.append(joined + ".")
            items = []
        out.append(line)
    return "\n".join(out).strip()


_NOT_COVERED = re.compile(r"do(es)? not (cover|address|provide)|not covered", re.I)


def _link(question: str) -> dict | None:
    q = question.lower()
    if re.search(r"troponin|6 ?h|what if|scenario|pending", q):
        return {"tab": "decision-lab", "label": "See scenarios"}
    if re.search(r"\becg\b|st[- ]?(elevation|segment)", q):
        return {"tab": "pathway", "label": "Open pathway", "focus": "ecg-ste"}
    if re.search(r"antiplatelet|p2y12|dapt|asa|ticagrelor|prasugrel|clopidogrel", q):
        return {"tab": "pathway", "label": "Open pathway", "focus": "antiplatelet"}
    return None


def ask(question: str, record: dict, name: str = "Mr. Shah", note: str = "") -> dict:
    question = question.strip()
    key = hashlib.sha256(json.dumps([question.lower(), record, name, llm.ACTIVE["chat"]], sort_keys=True).encode()).hexdigest()
    with _lock:
        if key in _cache:
            return _cache[key]

    hits = guidelines.index().search(_retrieval_query(question, record), k=4)
    docs = [{"id": "patient-record", "data": {"title": "Patient record and model output", "text": patient_document(record, name, note=note)}}]
    by_id: dict[str, dict] = {}
    for i, h in enumerate(hits):
        doc_id = f"{h['source']}#{i}"
        by_id[doc_id] = h
        src = guidelines.SOURCE_BY_ID[h["source"]]
        docs.append({"id": doc_id, "data": {"title": f"{src['chip']}, page {h['page']}", "text": h["text"]}})

    res = llm.chat(
        [{"role": "system", "content": SYSTEM}, {"role": "user", "content": question}],
        documents=docs,
        temperature=0.2,
    )
    answer = llm.text_of(res)
    generated_by = llm.last_model()

    used_record = any(getattr(src, "id", None) == "patient-record"
                      for c in res.message.citations or [] for src in c.sources or [])
    marked, cites = grounding.cite(answer, res.message.citations, by_id)
    quotes = [{"sourceId": c["source_id"], "page": c["page"], "text": c["quote"], "score": c["score"], "via": c["via"],
               "marker": c["marker"]} for c in cites]
    citations, seen = [], set()
    for q in quotes:
        if q["sourceId"] in seen:
            continue
        seen.add(q["sourceId"])
        pages = sorted({x["page"] for x in quotes if x["sourceId"] == q["sourceId"]})
        chip = guidelines.SOURCE_BY_ID[q["sourceId"]]["chip"]
        citations.append({"sourceId": q["sourceId"], "label": f"{chip} p. {', '.join(map(str, pages))}"})

    out = {
        "question": question,
        "answer": _fold_bullets(answer),
        "answer_marked": _fold_bullets(marked),
        "citations_detail": cites,
        "citations": citations,
        "citationPending": not citations,
        "quotes": quotes,
        "usedPatientRecord": used_record,
        "generatedBy": generated_by,
    }
    link = _link(question)
    if link:
        out["link"] = link
    with _lock:
        _cache[key] = out
    return out
