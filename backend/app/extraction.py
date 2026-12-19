"""
Cohere extraction: admission note -> the model's input record, with verbatim evidence.

The LLM only reads the note. Every value is checked against the model vocabulary and every
evidence quote is located in the note (offsets computed here, never taken from the LLM).
Anything that cannot be verified is dropped. The risk itself comes only from predictor.py.
"""

import json
import re

from . import config, llm
from .predictor import FULL, TROP

V = FULL.vocab
LAB_TESTS = [t for t in V["lab_tests"] if t != TROP]

# Display metadata for the extraction table (keys match the frontend contract).
LAB_META = {
    "glucose": ("lab_glucose", "Glucose", "mmol/L"),
    "potassium": ("lab_potassium", "Potassium", "mmol/L"),
    "creatinine": ("lab_creatinine", "Creatinine", "µmol/L"),
    "haemoglobin": ("lab_haemoglobin", "Haemoglobin", "g/L"),
    "sodium": ("lab_sodium", "Sodium", "mmol/L"),
    "wbc": ("lab_wbc", "White cell count", "×10⁹/L"),
    "urea": ("lab_urea", "Urea", "mmol/L"),
}
VITAL_META = {
    "hr": ("vit_hr", "Heart rate", "bpm"),
    "sbp": ("vit_sbp", "Systolic BP", "mmHg"),
    "dbp": ("vit_dbp", "Diastolic BP", "mmHg"),
    "respiratory_rate": ("vit_rr", "Respiratory rate", "breaths/min"),
    "temperature": ("vit_temp", "Temperature", "°C"),
}
ECG_META = {
    "rhythm": ("ecg_rhythm", "Rhythm"),
    "st_segment": ("ecg_st", "ST segment"),
    "t_wave": ("ecg_t", "T wave"),
    "q_wave": ("ecg_q", "Q wave"),
}
SYMPTOM_LABELS = {
    "chest_pain": "Chest pain", "dyspnea": "Shortness of breath", "diaphoresis": "Sweating",
    "nausea": "Nausea", "syncope_dizzy": "Light-headedness or syncope", "palpitations": "Palpitations",
    "fatigue": "Fatigue", "radiating": "Radiating pain", "epigastric": "Epigastric pain",
}
PRESENCE = ["Present", "Absent"]


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


# ---------------------------------------------------------------------------
# Evidence location (offsets computed here, never trusted from the LLM)
# ---------------------------------------------------------------------------
def locate(note: str, text: str | None) -> dict | None:
    if not text or not text.strip():
        return None
    q = text.strip()
    i = note.find(q)
    if i < 0:
        i = note.lower().find(q.lower())
    if i < 0:
        # tolerate whitespace differences
        pattern = r"\s+".join(re.escape(w) for w in q.split())
        m = re.search(pattern, note, flags=re.IGNORECASE)
        if not m:
            return None
        return {"text": note[m.start():m.end()], "start": m.start(), "end": m.end()}
    return {"text": note[i:i + len(q)], "start": i, "end": i + len(q)}


# ---------------------------------------------------------------------------
# The LLM call
# ---------------------------------------------------------------------------
def _ev(extra: dict | None = None) -> dict:
    props = {"evidence": {"type": "string"}}
    props.update(extra or {})
    return {"type": "object", "properties": props, "required": list(props)}


SCHEMA = {
    "type": "object",
    "properties": {
        "age": _ev({"value": {"type": "number"}}),
        "sex": _ev({"value": {"type": "string", "enum": ["M", "F"]}}),
        "comorbidities": {"type": "array", "items": _ev({"category": {"type": "string", "enum": V["comorbidities"]}})},
        "admission_reasons": {"type": "array", "items": _ev({"category": {"type": "string", "enum": V["admission_reasons"]}})},
        "chest_pain": _ev({"status": {"type": "string", "enum": ["present", "denied", "not mentioned"]}}),
        "troponin": {"type": "array", "items": _ev({"value": {"type": "number"}, "hours_after_first": {"type": "number"}})},
        "labs": {"type": "array", "items": _ev({"test": {"type": "string", "enum": LAB_TESTS}, "value": {"type": "number"}})},
        "vitals": {"type": "array", "items": _ev({"type": {"type": "string", "enum": V["vital_types"]}, "value": {"type": "number"}})},
        "ecg": {
            "type": "object",
            "properties": {col: _ev({"value": {"type": "string", "enum": V["ecg"][col] + ["Not reported"]}}) for col in ECG_META},
            "required": list(ECG_META),
        },
        "imaging": {"type": "array", "items": _ev({"category": {"type": "string", "enum": V["imaging"]}})},
        "complaint_text": {"type": "string"},
        "not_used": {
            "type": "array",
            "items": _ev({
                "label": {"type": "string"}, "value": {"type": "string"}, "reason": {"type": "string"},
                "priority": {"type": "string", "enum": ["headline", "more"]},
            }),
        },
    },
    "required": ["age", "sex", "comorbidities", "admission_reasons", "chest_pain", "troponin", "labs",
                 "vitals", "ecg", "imaging", "complaint_text", "not_used"],
}

SYSTEM = """You extract structured inputs for a validated heart-attack risk model from an emergency admission note.
Rules:
- Use ONLY information written in the note. Never guess or infer values that are not stated.
- Map findings to the allowed categories exactly as listed. Map synonyms (for example "peripheral arterial disease" -> "Peripheral vascular disease", "diaphoresis" -> "Sweating", "exertional dyspnea" -> "Reduced exercise tolerance", "fatigue" -> "Fatigue or weakness"). If a condition has no matching category, leave it out of that list and report it under not_used.
- "admission_reasons" are presenting symptoms. Do not include symptoms the patient denies.
- chest_pain.status: "denied" if the note says the patient denies chest pain or pressure.
- troponin: every high-sensitivity troponin I result in time order, with hours after the first result (0 for the first).
- labs: the FIRST result of each listed test only. Convert units only if the note uses different units than the model expects (creatinine umol/L, glucose mmol/L, haemoglobin g/L, wbc 10^9/L, urea mmol/L).
- ECG: use "Not reported" if the note does not mention that ECG feature. "No ST-segment elevation" with no depression mentioned means ST segment "Normal".
- evidence: a SHORT phrase copied character-for-character from the note (5 to 80 characters) that supports the value. Do not paraphrase. Use "" only if there is truly no supporting text.
- complaint_text: copy the history-of-presenting-illness paragraph that describes the symptoms, verbatim.
- not_used: every clinically relevant fact in the note that the model has NO input for, so nothing in the note is ignored. Include: labs outside the model's list, SpO2, weight/BMI, smoking history, family history, conditions outside the comorbidity list, medications (one entry summarising them), allergies, physical-exam findings, ECG details outside the ECG categories (for example "no previous ECG for comparison"), and chest X-ray findings.
  Do NOT include anything the model already uses or derives: the eGFR is computed by the model from creatinine, age and sex, so leave it out.
  Write a short value and a short factual reason why the model cannot use it (for example "Not one of the model's lab tests", "No smoking category in the model").
  priority "headline" = cardiac risk markers and coronary risk factors a cardiologist would want flagged (for example NT-proBNP, SpO2, smoking history, family history of premature coronary disease, hypertension, dyslipidemia, obesity). Everything else is "more"."""


def _prompt(note: str) -> str:
    spec = {
        "comorbidities": V["comorbidities"], "admission_reasons": V["admission_reasons"],
        "lab_tests_and_units": {t: V["lab_units"].get(t) for t in LAB_TESTS},
        "troponin": f"{TROP} (ng/L)",
        "vitals_and_units": {t: V["vital_units"].get(t) for t in V["vital_types"]},
        "ecg": {c: V["ecg"][c] for c in ECG_META}, "imaging": V["imaging"],
    }
    return f"Model input vocabulary:\n{json.dumps(spec, indent=1)}\n\nAdmission note:\n<<<\n{note}\n>>>"


def run_llm(note: str) -> dict:
    return llm.chat_json(SYSTEM, _prompt(note), SCHEMA, timeout=config.EXTRACTION_TIMEOUT_S,
                         thinking_budget=config.EXTRACTION_THINKING_BUDGET)


# ---------------------------------------------------------------------------
# LLM output -> verified record + extraction table
# ---------------------------------------------------------------------------
def build(note: str, raw: dict) -> dict:
    """Validate the LLM output and build {record, result} where result is the frontend ExtractionResult."""
    dropped: list[str] = []
    fields: list[dict] = []

    def ev(item: dict | None, what: str) -> dict | None:
        found = locate(note, (item or {}).get("evidence"))
        if (item or {}).get("evidence") and not found:
            dropped.append(f"evidence for {what} not found in note")
        return found

    def add(key, label, group, value, unit=None, evidence=None, model_input=None, options=None, derived=False):
        f = {"key": key, "label": label, "group": group, "value": value}
        if unit:
            f["unit"] = unit
        if evidence:
            f["evidence"] = evidence
        if model_input:
            f["modelInput"] = model_input
        if options:
            f["options"] = options
        if derived:
            f["derived"] = True
        fields.append(f)

    # Demographics
    age = raw.get("age") or {}
    sex = raw.get("sex") or {}
    age_v = age.get("value") if isinstance(age.get("value"), (int, float)) else None
    sex_v = sex.get("value") if sex.get("value") in ("M", "F") else None
    add("age", "Age", "Demographics", age_v, "years", ev(age, "age"), "age")
    add("sex", "Sex", "Demographics", sex_v, None, ev(sex, "sex"), "sex", ["M", "F"])

    # History (comorbidity categories)
    comorb = []
    for c in raw.get("comorbidities") or []:
        cat = c.get("category")
        if cat not in V["comorbidities"] or cat in comorb:
            continue
        comorb.append(cat)
        add(f"cm_{slug(cat)}", cat, "History", "Present", None, ev(c, cat), cat, PRESENCE)

    # Symptoms (admission-reason categories) + explicit chest pain status
    reasons = []
    for a in raw.get("admission_reasons") or []:
        cat = a.get("category")
        if cat not in V["admission_reasons"] or cat in reasons or cat == "Chest discomfort":
            continue
        reasons.append(cat)
        add(f"ar_{slug(cat)}", cat, "Symptoms", "Present", None, ev(a, cat), cat, PRESENCE)
    chest = raw.get("chest_pain") or {}
    # A "Chest discomfort" admission reason also counts (the LLM sometimes files chest pressure there and
    # leaves chest_pain "not mentioned"); an explicit denial still wins.
    chest_reason = next((a for a in raw.get("admission_reasons") or []
                         if a.get("category") == "Chest discomfort" and a.get("evidence")), None)
    if chest.get("status") != "denied" and chest_reason and chest.get("status") != "present":
        chest = {"status": "present", "evidence": chest_reason["evidence"]}
    chest_present = chest.get("status") == "present"
    if chest_present:
        reasons.append("Chest discomfort")
    add("ar_chest", "Chest pain or discomfort", "Symptoms", "Present" if chest_present else "Absent",
        None, ev(chest, "chest pain"), "Chest discomfort", PRESENCE)

    # Troponin series
    trop_items = sorted((t for t in raw.get("troponin") or [] if isinstance(t.get("value"), (int, float))),
                        key=lambda t: t.get("hours_after_first") or 0)
    trop = [float(t["value"]) for t in trop_items]
    if trop:
        imax = max(range(len(trop)), key=lambda i: trop[i])
        last_h = trop_items[-1].get("hours_after_first") or 0
        add("trop_first", "hs-troponin I: first (0 h)", "Troponin", trop[0], "ng/L", ev(trop_items[0], "first troponin"),
            "lab_high_sensitivity_troponin_i_first")
        add("trop_max", "hs-troponin I: max", "Troponin", trop[imax], "ng/L", ev(trop_items[imax], "max troponin"),
            "lab_high_sensitivity_troponin_i_max")
        add("trop_latest", f"hs-troponin I: latest ({last_h:g} h)", "Troponin", trop[-1], "ng/L",
            ev(trop_items[-1], "latest troponin"), "lab_high_sensitivity_troponin_i_last")

    # Labs (first values)
    labs: dict[str, list[float]] = {TROP: trop} if trop else {}
    lab_items = {}
    for item in raw.get("labs") or []:
        t = item.get("test")
        if t in LAB_META and t not in lab_items and isinstance(item.get("value"), (int, float)):
            lab_items[t] = item
    for t, (key, label, unit) in LAB_META.items():
        item = lab_items.get(t)
        if item:
            labs[t] = [float(item["value"])]
        add(key, label, "Labs", float(item["value"]) if item else None, unit, ev(item, label) if item else None, t)
        if t == "creatinine":
            add("lab_egfr", "eGFR (computed by the model)", "Labs", None, "mL/min/1.73 m²",
                locate(note, _egfr_line(note)), "eng_egfr (CKD-EPI 2021 from creatinine, age, sex)", derived=True)

    # Vitals
    vitals: dict[str, list[float]] = {}
    vit_items = {}
    for item in raw.get("vitals") or []:
        t = item.get("type")
        if t in VITAL_META and t not in vit_items and isinstance(item.get("value"), (int, float)):
            vit_items[t] = item
    for t, (key, label, unit) in VITAL_META.items():
        item = vit_items.get(t)
        if item:
            vitals[t] = [float(item["value"])]
        add(key, label, "Vitals", float(item["value"]) if item else None, unit, ev(item, label) if item else None, t)

    # ECG
    ecg_raw = raw.get("ecg") or {}
    ecg = {"affected_region": None, "conduction_abnormality": None}
    any_ecg = False
    for col, (key, label) in ECG_META.items():
        item = ecg_raw.get(col) or {}
        val = item.get("value") if item.get("value") in V["ecg"][col] else None
        ecg[col] = val
        any_ecg = any_ecg or val is not None
        add(key, label, "ECG", val, None, ev(item, f"ECG {label}") if val else None, col, V["ecg"][col])

    imaging = []
    for item in raw.get("imaging") or []:
        if item.get("category") in V["imaging"] and item["category"] not in imaging:
            imaging.append(item["category"])

    complaint = (raw.get("complaint_text") or "").strip()
    if complaint and not locate(note, complaint):
        dropped.append("complaint_text was not verbatim; used the note's presenting-illness section instead")
        complaint = _hpi_section(note)

    record = {
        "age": age_v, "sex": sex_v, "income_quintile": None,
        "comorbidities": comorb, "admission_reasons": reasons, "imaging": imaging,
        "labs": labs, "vitals": vitals, "ecg": ecg if any_ecg else None, "complaint_text": complaint,
    }

    # eGFR value as the model computes it
    for f in fields:
        if f["key"] == "lab_egfr":
            f["value"] = egfr(record)

    not_used = []
    for i, n in enumerate(raw.get("not_used") or []):
        if not n.get("label"):
            continue
        not_used.append({
            "key": f"nu_{slug(n['label'])}_{i}", "label": n["label"], "value": _short(n.get("value") or ""),
            "reason": n.get("reason") or "Not a model input",
            "priority": "headline" if n.get("priority") == "headline" else "more",
            **({"evidence": e} if (e := locate(note, n.get("evidence"))) else {}),
        })

    result = {
        "noteId": f"{config.PATIENT_ID}-admission-note",
        "note": note,
        "fields": fields,
        "notUsed": not_used,
        "complaintText": complaint,
        "symptomFlags": symptom_flags(complaint),
        "extractedBy": f"Cohere {config.CHAT_MODEL}",
    }
    return {"record": record, "result": result, "dropped": dropped}


def _short(text: str, limit: int = 90) -> str:
    """One line, capped; the full text stays visible through the note highlight."""
    flat = " ".join(text.split())
    return flat if len(flat) <= limit else flat[: limit - 1].rsplit(" ", 1)[0] + "…"


def _egfr_line(note: str) -> str | None:
    m = re.search(r"(estimated gfr|egfr)[^\n]*", note, flags=re.IGNORECASE)
    return m.group(0) if m else None


def _hpi_section(note: str) -> str:
    m = re.search(r"HISTORY OF PRESENTING ILLNESS\s*\n(.+?)(\n\s*\n|$)", note, flags=re.DOTALL | re.IGNORECASE)
    return m.group(1).strip() if m else ""


def egfr(record: dict) -> float | None:
    """CKD-EPI 2021, exactly as the model's feature engineering computes it."""
    cr = (record.get("labs") or {}).get("creatinine")
    if not cr or record.get("age") is None or record.get("sex") not in ("M", "F"):
        return None
    male = record["sex"] == "M"
    scr = cr[0] / 88.4
    kappa, alpha = (0.9, -0.302) if male else (0.7, -0.241)
    ratio = scr / kappa
    val = 142 * min(ratio, 1) ** alpha * max(ratio, 1) ** -1.2 * 0.9938 ** record["age"] * (1.0 if male else 1.012)
    return round(val, 1)


def symptom_flags(text: str) -> list[dict]:
    present = FULL.symptom_flags(text)
    low = (text or "").lower()
    out = []
    for name, pat in FULL.patterns.items():
        is_present = bool(present.get(f"sx_{name}"))
        matched = re.search(pat, low) is not None
        out.append({"flag": f"sx_{name}", "label": SYMPTOM_LABELS.get(name, name), "present": is_present,
                    **({"negated": True} if matched and not is_present else {})})
    return out


# ---------------------------------------------------------------------------
# Clinician-confirmed fields -> record (for POST /predict after "Confirm & run model")
# ---------------------------------------------------------------------------
def record_from_fields(fields: list[dict], base: dict) -> dict:
    by_key = {f["key"]: f for f in fields}

    def num(key):
        v = (by_key.get(key) or {}).get("value")
        try:
            return float(v) if v not in (None, "") else None
        except (TypeError, ValueError):
            return None

    rec = json.loads(json.dumps(base))  # imaging and complaint text are not editable
    rec["age"] = num("age")
    rec["sex"] = (by_key.get("sex") or {}).get("value") or base.get("sex")
    rec["comorbidities"] = [f["modelInput"] for f in fields
                            if f["key"].startswith("cm_") and f.get("value") == "Present" and f.get("modelInput") in V["comorbidities"]]
    rec["admission_reasons"] = [f["modelInput"] for f in fields
                                if f["key"].startswith("ar_") and f.get("value") == "Present" and f.get("modelInput") in V["admission_reasons"]]

    first, mx, last = num("trop_first"), num("trop_max"), num("trop_latest")
    # The model uses only first, max and latest, so [first, max, latest] (deduplicated) rebuilds the same features.
    series = [first] if first is not None else []
    if mx is not None and mx not in (first, last):
        series.append(mx)
    if last is not None and (not series or last != series[-1]):
        series.append(last)
    labs = {TROP: series} if series else {}
    for t, (key, _, _) in LAB_META.items():
        if (v := num(key)) is not None:
            labs[t] = [v]
    rec["labs"] = labs
    rec["vitals"] = {t: [v] for t, (key, _, _) in VITAL_META.items() if (v := num(key)) is not None}

    ecg = {"affected_region": None, "conduction_abnormality": None}
    for col, (key, _) in ECG_META.items():
        v = (by_key.get(key) or {}).get("value")
        ecg[col] = v if v in V["ecg"][col] else None
    rec["ecg"] = ecg if any(ecg[c] for c in ECG_META) else None
    return rec
