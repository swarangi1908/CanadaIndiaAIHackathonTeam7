"""
The only source of risk numbers. Wraps mi_predictor.MIPredictor (workspace root, used read-only)
for the full model and the before-labs model, and builds the timeline, the Decision Lab scenarios,
the value-of-information ranking and the what-if by re-running predict() on modified records.
"""

import copy
import math
import sys

from . import config

sys.dont_write_bytecode = True  # keep the workspace root free of __pycache__
sys.path.insert(0, str(config.WORKSPACE_DIR))
from mi_predictor import MIPredictor  # noqa: E402

FULL = MIPredictor(str(config.FULL_MODEL_PATH))
BEFORE_LABS = MIPredictor(str(config.NOTROP_MODEL_PATH))
TROP = FULL.trop_test  # "High-sensitivity troponin I"
TROP_URL = FULL.m["troponin_url_ng_per_l"]
FULL_AUROC = FULL.m["metrics"]["val_auroc"]
BEFORE_LABS_AUROC = BEFORE_LABS.m["metrics"]["val_auroc"]


def predict(record: dict) -> dict:
    return FULL.predict(record)


def category(p: float, thresholds: dict) -> str:
    if p < thresholds["rule_out"]:
        return "low (rule-out zone)"
    return "high" if p >= thresholds["high_risk"] else "intermediate"


def troponin_series(record: dict) -> list[float]:
    return [float(v) for v in (record.get("labs") or {}).get(TROP) or [] if v is not None]


def with_troponin(record: dict, series: list[float]) -> dict:
    r = copy.deepcopy(record)
    r.setdefault("labs", {})[TROP] = list(series)
    return r


def with_st(record: dict, st: str) -> dict:
    r = copy.deepcopy(record)
    ecg = dict(r.get("ecg") or {})
    ecg["st_segment"] = st
    r["ecg"] = ecg
    return r


# ---------------------------------------------------------------------------
# Risk timeline: arrival (before-labs model) -> first troponin -> latest troponin
# ---------------------------------------------------------------------------
def _fmt(v: float) -> str:
    return f"{v:g}"


def _signed(v: float) -> str:
    return f"{'+' if v >= 0 else '−'}{abs(v):.2f}"


def timeline(record: dict) -> dict:
    trop = troponin_series(record)
    male = record.get("sex") == "M"
    url = TROP_URL["M" if male else "F"]

    arrival_rec = copy.deepcopy(record)
    arrival_rec["labs"] = {}
    arrival = BEFORE_LABS.predict(arrival_rec)
    bl_th = BEFORE_LABS.m["thresholds"]

    raising = [g for g, v in arrival["contribution_by_group"].items() if v > 0.25]
    points = [{
        "id": "arrival", "label": "Arrival", "sublabel": "before labs",
        "model": "before-labs", "modelLabel": "Before-labs model", "modelValAuroc": BEFORE_LABS_AUROC,
        "probability": arrival["probability"], "risk_category": category(arrival["probability"], bl_th),
        "thresholds": bl_th, "contribution_by_group": arrival["contribution_by_group"],
        "inputsAdded": ["Age and sex", "History", "Symptoms", "Vital signs", "Arrival ECG"],
        "whatChanged": [
            f"Triage estimate from the before-labs model (validation AUROC {BEFORE_LABS_AUROC:.3f}), before any blood results.",
            (f"Main drivers: {', '.join(g.lower() for g in raising)}." if raising else "No single group dominates yet."),
            "Labs not yet resulted are filled with typical values, so blood tests contribute almost nothing here.",
        ],
        "missing_inputs": arrival["missing_inputs"],
    }]

    if trop:
        first = FULL.predict(with_troponin(record, trop[:1]))
        t_first = first["contribution_by_group"].get("Troponin", 0.0)
        points.append({
            "id": "0h", "label": "0 h", "sublabel": f"troponin {_fmt(trop[0])}",
            "model": "full", "modelLabel": "Full model", "modelValAuroc": FULL_AUROC,
            "probability": first["probability"], "risk_category": first["risk_category"],
            "thresholds": first["thresholds"], "contribution_by_group": first["contribution_by_group"],
            "inputsAdded": [f"First hs-troponin I: {_fmt(trop[0])} ng/L", "Routine bloods"],
            "whatChanged": [
                (f"First hs-troponin I is {_fmt(trop[0])} ng/L, "
                 f"{'above' if trop[0] > url else 'at or below'} the assumed upper reference limit "
                 f"for {'men' if male else 'women'} ({_fmt(url)} ng/L)."),
                f"Switched to the full model (validation AUROC {FULL_AUROC:.3f}); troponin adds {_signed(t_first)} to the log-odds.",
                "A repeat troponin is needed to see whether it is rising.",
            ],
            "missing_inputs": first["missing_inputs"],
        })

    if len(trop) >= 2:
        now = FULL.predict(record)
        t_now = now["contribution_by_group"].get("Troponin", 0.0)
        rise = (max(trop) - trop[0]) / trop[0] * 100 if trop[0] else 0.0
        flag = max(trop) >= 1.2 * trop[0]
        th = now["thresholds"]
        where = ("above the high-risk threshold" if now["probability"] >= th["high_risk"]
                 else "in the rule-out zone" if now["probability"] < th["rule_out"] else "in the intermediate zone")
        points.append({
            "id": "3h", "label": "3 h", "sublabel": f"troponin {_fmt(trop[-1])}",
            "model": "full", "modelLabel": "Full model", "modelValAuroc": FULL_AUROC,
            "probability": now["probability"], "risk_category": now["risk_category"],
            "thresholds": th, "contribution_by_group": now["contribution_by_group"],
            "inputsAdded": [f"Repeat hs-troponin I: {_fmt(trop[-1])} ng/L"],
            "whatChanged": [
                (f"Troponin {'rose' if rise > 0 else 'changed'} from {_fmt(trop[0])} to {_fmt(max(trop))} ng/L "
                 f"({rise:+.0f}%){', which sets the model’s “rose ≥ 20%” flag' if flag else ''}."),
                f"The troponin contribution moves from {_signed(t_first)} to {_signed(t_now)} log-odds.",
                f"The estimate is {where} ({th['high_risk'] * 100:.1f}%).",
            ],
            "missing_inputs": now["missing_inputs"],
        })

    lab = decision_lab(record)
    by_id = {s["id"]: s for s in lab["scenarios"]}
    rising_6h, flat_6h = six_hour_values(record)
    return {
        "points": points,
        "projection": {
            "label": "6 h", "sublabel": "pending",
            "low": {"probability": by_id["trop6-flat"]["probability"], "label": f"flat ({_fmt(flat_6h)} ng/L)"},
            "high": {"probability": by_id["trop6-rising"]["probability"], "label": f"rising ({_fmt(rising_6h)} ng/L)"},
        } if len(trop) >= 2 else None,
    }


# ---------------------------------------------------------------------------
# Decision Lab: one predict() per scenario, ranked by how far each test moves the estimate
# ---------------------------------------------------------------------------
def six_hour_values(record: dict) -> tuple[float, float]:
    """(rising, flat) hypothetical 6 h troponins relative to the patient's latest value.

    flat = latest rounded up to 5 ng/L; rising = about +52%, rounded to 10 ng/L, and at least twice
    the upper reference limit. For Mr. Shah (latest 342) this gives exactly the validated 520 / 345. Without a troponin yet, the two
    scenarios are 5x and 0.5x the upper reference limit.
    """
    trop = troponin_series(record)
    if not trop:
        url = TROP_URL["M" if record.get("sex") == "M" else "F"]
        return float(url * 5), float(round(url * 0.5))
    last = trop[-1]
    url = TROP_URL["M" if record.get("sex") == "M" else "F"]
    # "Rising" must be a real rise: at least twice the upper reference limit for low values.
    rising = max(round(last * 1.52 / 10) * 10, 2 * url)
    return float(rising), float(math.ceil(last / 5) * 5)

TEST_META = {
    "repeat-ecg": {"label": "Repeat ECG",
                   "note": "New ST depression raises the estimate; an unchanged ECG leaves it where it is."},
    "troponin-6h": {"label": "hs-troponin I at 6 h",
                    "note": "The rise already seen carries most of the troponin signal."},
    "repeat-bloods": {"label": "Repeat routine bloods",
                      "note": "The model uses the first result of each routine lab, so a repeat cannot change the estimate."},
}


def decision_lab(record: dict) -> dict:
    now = FULL.predict(record)
    p_now, th = now["probability"], now["thresholds"]
    trop = troponin_series(record)
    rising_6h, flat_6h = six_hour_values(record)

    def scen(sid, test, title, assumption, rec):
        p = FULL.predict(rec)["probability"]
        return {"id": sid, "testId": test, "title": title, "assumption": assumption,
                "probability": p, "risk_category": category(p, th)}

    st_now = (record.get("ecg") or {}).get("st_segment") or "Normal"
    scenarios = [
        scen("trop6-rising", "troponin-6h", "6 h troponin rising" if trop else "6 h troponin elevated",
             f"hs-troponin I {_fmt(rising_6h)} ng/L at 6 h", with_troponin(record, trop + [rising_6h])),
        scen("trop6-flat", "troponin-6h", "6 h troponin flat" if trop else "6 h troponin normal",
             f"hs-troponin I {_fmt(flat_6h)} ng/L at 6 h", with_troponin(record, trop + [flat_6h])),
        scen("ecg-st-depression", "repeat-ecg", "Repeat ECG: new ST depression",
             f"ST segment {st_now.lower()} → depressed", with_st(record, "Depression")),
        scen("ecg-unchanged", "repeat-ecg", "Repeat ECG: unchanged", "Same findings as the arrival ECG", copy.deepcopy(record)),
    ]

    cat_now = category(p_now, th)
    ranked = []
    for test in ["troponin-6h", "repeat-ecg"]:
        group = sorted((s for s in scenarios if s["testId"] == test), key=lambda s: s["probability"])
        lo, hi = group[0], group[-1]
        ranked.append({
            "testId": test, "label": TEST_META[test]["label"], "inModel": True,
            "swing": hi["probability"] - lo["probability"],
            "low": {"label": lo["title"], "probability": lo["probability"]},
            "high": {"label": hi["title"], "probability": hi["probability"]},
            "changesCategory": any(s["risk_category"] != cat_now for s in group),
            "note": TEST_META[test]["note"],
        })
    ranked.append({"testId": "repeat-bloods", "label": TEST_META["repeat-bloods"]["label"], "inModel": True,
                   "swing": 0.0, "changesCategory": False, "note": TEST_META["repeat-bloods"]["note"]})
    ranked.sort(key=lambda v: v["swing"], reverse=True)
    ranked += [
        {"testId": "echo", "label": "Echocardiography", "inModel": False, "swing": None, "changesCategory": False,
         "note": "Not a model input. Value has to be judged clinically."},
        {"testId": "ntprobnp", "label": "NT-proBNP trend", "inModel": False, "swing": None, "changesCategory": False,
         "note": "Not a model input (see “Not used by the model” on the Board)."},
    ]

    return {
        "current": {"probability": p_now, "risk_category": cat_now, "thresholds": th},
        "scenarios": scenarios,
        "valueOfInformation": ranked,
        "whatIf": {
            "trop6h": {"min": 100 if trop and trop[-1] >= 100 else 5, "max": 2000, "default": rising_6h, "unit": "ng/L",
                       "current3h": trop[-1] if trop else 0},
            "stOptions": [{"value": "Normal", "label": "Unchanged"},
                          {"value": "Depression", "label": "New ST depression"},
                          {"value": "Elevation", "label": "New ST elevation"}],
        },
    }


def what_if(record: dict, trop6h: float, st: str) -> dict:
    rec = with_st(with_troponin(record, troponin_series(record) + [float(trop6h)]), st)
    out = FULL.predict(rec)
    return {"input": {"trop6h": trop6h, "stSegment": st}, "probability": out["probability"],
            "risk_category": out["risk_category"], "isMock": False}


def logit(p: float) -> float:
    return math.log(p / (1 - p))
