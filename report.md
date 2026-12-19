# MI prediction: technical summary

- Data: 9000 train / 3000 validation encounters; MI prevalence 5.3%.
- Final model: logistic regression (C=0.03), feature set **C_clinical**, 105 model columns.
- CV AUROC 0.869 ± 0.0062; validation AUROC 0.8641, PR-AUC 0.4399 (prevalence 0.053), Brier 0.0382.
- Calibration slope 0.98, intercept -0.02.
- Rule-out threshold 0.0144 (target sensitivity 95% on train OOF); high-risk threshold 0.0568.
- Model comparison winner by pre-declared rule: LogReg.

## Experiment log
```
                   experiment       feature_set  n_model_cols  cv_auroc_mean  cv_auroc_sd  cv_prauc  cv_brier  val_auroc  val_prauc  val_brier
              LR C=0.3 A_full            A_full           141         0.8718       0.0060    0.4147    0.0394     0.8640     0.4367     0.0383
   LR C=0.3 B_leak_controlled B_leak_controlled            89         0.8621       0.0070    0.4024    0.0397     0.8515     0.4347     0.0384
          LR C=0.3 C_clinical        C_clinical           105         0.8666       0.0062    0.4087    0.0395     0.8585     0.4410     0.0383
         LR C=0.03 C_clinical        C_clinical           105         0.8690       0.0062    0.4134    0.0392     0.8641     0.4399     0.0382
          LR C=0.1 C_clinical        C_clinical           105         0.8673       0.0060    0.4101    0.0394     0.8609     0.4408     0.0382
          LR C=0.3 C_clinical        C_clinical           105         0.8666       0.0062    0.4087    0.0395     0.8585     0.4410     0.0383
          LR C=1.0 C_clinical        C_clinical           105         0.8660       0.0064    0.4073    0.0396     0.8568     0.4395     0.0383
            LogReg C_clinical        C_clinical           105         0.8690       0.0062    0.4134    0.0392     0.8641     0.4399     0.0382
            HistGB C_clinical        C_clinical           105         0.8539       0.0068    0.3761    0.0407     0.8475     0.4005     0.0396
      RandomForest C_clinical        C_clinical           105         0.8516       0.0124    0.3584    0.0417     0.8530     0.3413     0.0417
        ExtraTrees C_clinical        C_clinical           105         0.8572       0.0108    0.3797    0.0417     0.8556     0.3727     0.0416
SoftVote LR+HistGB C_clinical        C_clinical           105         0.8687       0.0038    0.4109    0.0392     0.8650     0.4369     0.0382
```

## Thresholds on validation
```
           threshold   sens   spec    ppv    npv     f1     TP      FP    FN      TN  flagged_%
rule_out       0.014  0.943  0.453  0.088  0.993  0.161  150.0  1553.0   9.0  1288.0     56.767
high_risk      0.057  0.704  0.854  0.213  0.981  0.327  112.0   414.0  47.0  2427.0     17.533
```

## Subgroups (validation)
```
                                    subgroup    n  events  auroc  mean_pred  observed
                                      Female 1495      63  0.884      0.042     0.042
                                        Male 1505      96  0.845      0.062     0.064
                                    Age < 65 1102      41  0.874      0.035     0.037
                                   Age >= 65 1898     118  0.858      0.062     0.062
                                    Diabetes  922      72  0.844      0.071     0.078
                                   eGFR < 60  779      42  0.881      0.071     0.054
                                  Chest pain  333      43  0.794      0.114     0.129
Atypical (no chest pain, anginal equivalent)  898      64  0.828      0.061     0.071
                           Troponin measured 1116     103  0.890      0.093     0.092
                       Troponin not measured 1884      56  0.784      0.028     0.030
                                  Hospital 1  358      19  0.903      0.038     0.053
                                  Hospital 2  473      24  0.932      0.060     0.051
                                  Hospital 3  589      36  0.905      0.058     0.061
                                  Hospital 4  723      37  0.811      0.052     0.051
                                  Hospital 5  857      43  0.818      0.050     0.050
```

## Robustness
```
                     scenario  auroc  prauc  brier
                  Full inputs 0.8641 0.4399 0.0382
Troponin masked at prediction 0.7975 0.3064 0.0442
          Only first troponin 0.8434 0.3874 0.0406
   Retrained without troponin 0.8143 0.3125 0.0429
Seed CV AUROC: [0.8638, 0.8625, 0.8617]
```

## Leakage notes
- No medication, diagnosis-code or treatment tables exist in this dataset, so no post-diagnosis treatment leakage is possible.
- Care-process signals (imaging orders, ECG performed, number of troponin tests, lab-missing indicators, income) reflect clinician suspicion or workflow; excluded from sets B/C. Set A reports their effect.
- Troponin is explicitly permitted by the organisers; the label is not defined by troponin alone.
- Single-feature screen flagged: none above AUROC 0.95.