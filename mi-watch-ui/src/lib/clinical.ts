/**
 * CKD-EPI 2021 (race-free) eGFR in mL/min/1.73 m². Same formula as add_engineered()
 * in mi_predictor.py, so the table shows the eGFR the model itself will compute.
 */
export function ckdEpi2021(creatinineUmolL: number, age: number, sex: 'M' | 'F'): number {
  const scr = creatinineUmolL / 88.4
  const male = sex === 'M'
  const kappa = male ? 0.9 : 0.7
  const alpha = male ? -0.302 : -0.241
  const ratio = scr / kappa
  return 142 * Math.min(ratio, 1) ** alpha * Math.max(ratio, 1) ** -1.2 * 0.9938 ** age * (male ? 1 : 1.012)
}
