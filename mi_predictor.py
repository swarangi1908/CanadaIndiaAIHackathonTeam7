"""
MI risk predictor for the app (Stage 2).

Loads mi_model_export.json and reproduces the notebook's feature building,
engineering, preprocessing and logistic regression exactly. No scikit-learn needed.

    from mi_predictor import MIPredictor
    P = MIPredictor("mi_model_export.json")
    result = P.predict(record)      # record = structured patient dict (see MR_SHAH below)

The ML model is the only source of the probability. An LLM may extract the record
from a note and explain the result, but never computes the risk itself.
"""

import json
import math
import re

import numpy as np
import pandas as pd

ECG_COLS = ["rhythm", "st_segment", "t_wave", "q_wave", "affected_region", "conduction_abnormality"]


def safe(name):
    return re.sub(r"[^a-z0-9]+", "_", str(name).lower()).strip("_")


# ---------------------------------------------------------------------------
# Identical copy of the notebook's add_engineered (engineering_version 1)
# ---------------------------------------------------------------------------
def _col(X, name):
    return X[name] if name in X.columns else pd.Series(np.nan, index=X.index)


def add_engineered(X, trop_prefix, trop_url):
    X = X.copy()
    tf, tm = _col(X, f"{trop_prefix}_first"), _col(X, f"{trop_prefix}_max")
    male = _col(X, "sex_male").fillna(0)
    age = _col(X, "age")
    X["eng_trop_log_rise"] = np.log1p(tm.clip(lower=0)) - np.log1p(tf.clip(lower=0))
    X["eng_trop_rose_20pct"] = ((tm >= 1.2 * tf) & tf.notna()).astype(int)
    url = np.where(male == 1, trop_url["M"], trop_url["F"])
    X["eng_trop_above_url"] = (tm > url).astype(int)
    scr = _col(X, "lab_creatinine_first") / 88.4
    kappa = np.where(male == 1, 0.9, 0.7)
    alpha = np.where(male == 1, -0.302, -0.241)
    ratio = scr / kappa
    egfr = (142 * np.minimum(ratio, 1) ** alpha * np.maximum(ratio, 1) ** -1.200
            * 0.9938 ** age * np.where(male == 1, 1.0, 1.012))
    X["eng_egfr"] = egfr
    X["eng_egfr_lt60"] = (egfr < 60).astype(int)
    X["eng_trop_x_low_egfr"] = np.log1p(tm.clip(lower=0)) * X["eng_egfr_lt60"]
    X["eng_shock_index"] = _col(X, "vit_hr_first") / _col(X, "vit_sbp_first")
    X["eng_pulse_pressure"] = _col(X, "vit_sbp_first") - _col(X, "vit_dbp_first")
    X["eng_urea_creat_ratio"] = _col(X, "lab_urea_first") / (_col(X, "lab_creatinine_first") / 1000)
    X["eng_hr_range"] = _col(X, "vit_hr_max") - _col(X, "vit_hr_min")
    ecg_isch = ["ecg_st_segment_elevation", "ecg_st_segment_depression", "ecg_t_wave_inverted", "ecg_q_wave_pathological"]
    X["eng_ecg_ischaemia_count"] = sum(_col(X, c).fillna(0) for c in ecg_isch)
    X["eng_n_comorbidities"] = X[[c for c in X.columns if c.startswith("cm_")]].sum(axis=1)
    X["eng_n_symptoms"] = X[[c for c in X.columns if c.startswith("sx_")]].sum(axis=1)
    chest = (_col(X, "sx_chest_pain").fillna(0) + _col(X, "ar_chest_discomfort").fillna(0)) > 0
    equiv = sum(_col(X, c).fillna(0) for c in ["sx_dyspnea", "sx_diaphoresis", "sx_nausea",
                                              "ar_shortness_of_breath", "ar_sweating", "ar_nausea"]) > 0
    X["eng_atypical"] = (~chest & equiv).astype(int)
    return X


class MIPredictor:
    def __init__(self, path="mi_model_export.json"):
        with open(path) as f:
            self.m = json.load(f)
        m = self.m
        self.vocab = m["vocab"]
        self.tn = m["troponin_prefix"]
        self.trop_test = self.vocab["troponin_test"]
        self.patterns = m["symptom_patterns"]
        self.negation = m["negation_pattern"]
        self.fill = pd.Series(m["fill"])
        self.mean = pd.Series(m["mean"])
        self.std = pd.Series(m["std"])
        self.coef = pd.Series(m["coefficients"])

    # ----- what the app needs to collect (useful for the extraction prompt) -----
    def input_spec(self):
        v = self.vocab
        return {
            "age": "years", "sex": "M or F",
            "comorbidities": v["comorbidities"], "admission_reasons": v["admission_reasons"],
            "imaging": v["imaging"],
            "labs": {t: v["lab_units"].get(t) for t in v["lab_tests"]},
            "vitals": {t: v["vital_units"].get(t) for t in v["vital_types"]},
            "ecg": v["ecg"], "complaint_text": "free text",
        }

    def symptom_flags(self, text):
        text = text.lower() if isinstance(text, str) else ""
        out = {}
        for name, pat in self.patterns.items():
            present = 0
            for s in re.split(r"[.;\n]", text):
                for mt in re.finditer(pat, s):
                    if not re.search(self.negation, s[max(0, mt.start() - 40):mt.start()]):
                        present = 1
            out[f"sx_{name}"] = present
        return out

    def base_features(self, r):
        v = self.vocab
        x = {"age": float(r["age"]) if r.get("age") is not None else np.nan,
             "sex_male": int(r.get("sex") == "M"),
             "income_quintile": np.nan if r.get("income_quintile") is None else float(r["income_quintile"])}
        for prefix, key, cats in [("cm", "comorbidities", v["comorbidities"]),
                                  ("ar", "admission_reasons", v["admission_reasons"]),
                                  ("img", "imaging", v["imaging"])]:
            have = set(r.get(key) or [])
            for c in cats:
                x[f"{prefix}_{safe(c)}"] = int(c in have)
        labs = r.get("labs") or {}
        for test in v["lab_tests"]:
            vals = [float(a) for a in (labs.get(test) or []) if a is not None]
            s = f"lab_{safe(test)}"
            x[f"{s}_first"] = vals[0] if vals else np.nan
            if test == self.trop_test:
                x[f"{s}_max"] = max(vals) if vals else np.nan
                x[f"{s}_last"] = vals[-1] if vals else np.nan
                x[f"{s}_n_tests"] = float(len(vals))
        vit = r.get("vitals") or {}
        for stat, fn in [("first", lambda a: a[0]), ("min", min), ("max", max)]:
            for vt in v["vital_types"]:
                vals = [float(a) for a in (vit.get(vt) or []) if a is not None]
                x[f"vit_{safe(vt)}_{stat}"] = fn(vals) if vals else np.nan
        ecg = r.get("ecg")
        x["ecg_done"] = int(ecg is not None)
        for col, cats in v["ecg"].items():
            val = None if not ecg else ecg.get(col)
            for c in cats:
                x[f"ecg_{col}_{safe(c)}"] = int(val is not None and str(val) == c)
        x.update(self.symptom_flags(r.get("complaint_text", "")))
        return pd.DataFrame([x])

    def _transform(self, X):
        m = self.m
        X = add_engineered(X, self.tn, m["troponin_url_ng_per_l"])
        X = X.reindex(columns=m["input_columns"])
        for c in m["missing_flag_cols"]:
            X[f"{c}_missing"] = X[c].isna().astype(int)
        for c in m["log_cols"]:
            X[c] = np.log1p(X[c].clip(lower=0))
        X = X.fillna(self.fill)[m["columns"]].astype(float)
        return (X - self.mean[m["columns"]]) / self.std[m["columns"]], X

    def predict(self, record):
        base = self.base_features(record)
        Z, X = self._transform(base)
        contrib = (Z.iloc[0] * self.coef[Z.columns])
        logit = self.m["intercept"] + contrib.sum()
        p = 1 / (1 + math.exp(-logit))

        th = self.m["thresholds"]
        category = ("low (rule-out zone)" if p < th["rule_out"]
                    else "high" if p >= th["high_risk"] else "intermediate")

        groups = self.m["groups"]
        by_group = contrib.groupby(lambda c: groups.get(c, "Other")).sum().sort_values(key=abs, ascending=False)
        top = contrib.sort_values(key=abs, ascending=False).head(8)
        missing = self._missing_inputs(record)

        return {
            "probability": float(p),
            "probability_percent": round(100 * p, 1),
            "risk_category": category,
            "thresholds": th,
            "top_factors": [{"feature": c, "group": groups.get(c, "Other"),
                             "direction": "raises risk" if v > 0 else "lowers risk",
                             "log_odds_contribution": round(float(v), 3)} for c, v in top.items()],
            "contribution_by_group": {g: round(float(v), 3) for g, v in by_group.items()},
            "missing_inputs": missing,
            "model": {"type": "logistic regression", **self.m["metrics"]},
            "note": "Decision support only. Probability from a model trained on synthetic data.",
        }

    def _missing_inputs(self, r):
        miss = []
        labs = r.get("labs") or {}
        if not labs.get(self.trop_test):
            miss.append(f"{self.trop_test} (most important input)")
        elif len(labs.get(self.trop_test)) < 2:
            miss.append(f"repeat {self.trop_test} (needed to see a rise)")
        if not r.get("ecg"):
            miss.append("ECG")
        for t in self.vocab["lab_tests"]:
            if t != self.trop_test and not labs.get(t):
                miss.append(t)
        for t in self.vocab["vital_types"]:
            if not (r.get("vitals") or {}).get(t):
                miss.append(t)
        return miss


# Mr. Shah, mapped to the dataset's vocabulary (from the challenge admission note)
MR_SHAH = {
    "age": 64, "sex": "M", "income_quintile": None,
    "comorbidities": ["Diabetes", "Chronic kidney disease", "Peripheral vascular disease"],
    "admission_reasons": ["Shortness of breath", "Sweating", "Nausea", "Lightheadedness",
                          "Fatigue or weakness", "Reduced exercise tolerance"],
    "imaging": ["X-ray"],
    "labs": {"High-sensitivity troponin I": [185, 342], "glucose": [12.4], "potassium": [4.8],
             "creatinine": [186], "haemoglobin": [118], "sodium": [136], "wbc": [10.8], "urea": [13.8]},
    "vitals": {"hr": [98], "sbp": [148], "dbp": [92], "respiratory_rate": [24], "temperature": [36.5]},
    "ecg": {"rhythm": "Normal sinus", "st_segment": "Normal", "t_wave": "Inverted",
            "q_wave": "Pathological", "affected_region": None, "conduction_abnormality": None},
    "complaint_text": ("Acute onset of shortness of breath and profuse sweating while walking to his car. "
                       "Associated nausea and lightheadedness. Denies chest pain or pressure. "
                       "Increasing fatigue and exertional dyspnea over the preceding week."),
}

if __name__ == "__main__":
    P = MIPredictor()
    out = P.predict(MR_SHAH)
    print(json.dumps(out, indent=2))
