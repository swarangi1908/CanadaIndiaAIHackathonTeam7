import type { RiskCategory, Thresholds } from '@/types'

/** Same rule as MIPredictor.predict(). */
export function categoryFor(p: number, t: Thresholds): RiskCategory {
  if (p < t.rule_out) return 'low (rule-out zone)'
  return p >= t.high_risk ? 'high' : 'intermediate'
}

export type RiskTone = 'green' | 'amber' | 'red'

export const CATEGORY_META: Record<RiskCategory, { short: string; label: string; tone: RiskTone }> = {
  'low (rule-out zone)': { short: 'Rule-out', label: 'Low (rule-out zone)', tone: 'green' },
  intermediate: { short: 'Intermediate', label: 'Intermediate', tone: 'amber' },
  high: { short: 'High', label: 'High risk', tone: 'red' },
}

export const TONE_STYLES: Record<RiskTone, { chip: string; text: string; fill: string; hex: string; soft: string }> = {
  green: {
    chip: 'bg-emerald-50 text-emerald-800 ring-emerald-600/30',
    text: 'text-emerald-700',
    fill: 'bg-emerald-500',
    hex: '#059669',
    soft: 'bg-emerald-100',
  },
  amber: {
    chip: 'bg-amber-50 text-amber-900 ring-amber-600/35',
    text: 'text-amber-700',
    fill: 'bg-amber-400',
    hex: '#d97706',
    soft: 'bg-amber-100',
  },
  red: {
    chip: 'bg-red-50 text-red-800 ring-red-600/30',
    text: 'text-red-700',
    fill: 'bg-red-500',
    hex: '#dc2626',
    soft: 'bg-red-100',
  },
}

/** Raises risk = red, lowers risk = blue (always paired with text/icons in the UI). */
export const DIRECTION_HEX = { raises: '#dc2626', lowers: '#2563eb' } as const

const MINUS = '−'

export function formatPct(p: number, digits = 1): string {
  return `${(p * 100).toFixed(digits)}%`
}

/** Change between two probabilities in percentage points, e.g. "+1.5 pts". */
export function formatDeltaPts(from: number, to: number, digits = 1): string {
  const pts = (to - from) * 100
  const s = Math.abs(pts).toFixed(digits)
  if (Number(s) === 0) return `±${s} pts`
  return `${pts > 0 ? '+' : MINUS}${s} pts`
}

/** Signed log-odds contribution, e.g. "+0.79". */
export function formatLogOdds(v: number, digits = 2): string {
  const s = Math.abs(v).toFixed(digits)
  if (Number(s) === 0) return s
  return `${v > 0 ? '+' : MINUS}${s}`
}

export function logit(p: number): number {
  return Math.log(p / (1 - p))
}

export function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x))
}

/** Log scale used by every risk zone bar: 0.2% → 100%. */
export const ZONE_SCALE = { min: 0.002, max: 1, ticks: [0.002, 0.014, 0.057, 0.25, 1] } as const

/** Position (0–1) of a probability on the log-scaled zone bar. */
export function zonePosition(p: number): number {
  const clamped = Math.min(ZONE_SCALE.max, Math.max(ZONE_SCALE.min, p))
  return Math.log(clamped / ZONE_SCALE.min) / Math.log(ZONE_SCALE.max / ZONE_SCALE.min)
}

export function formatTick(p: number): string {
  if (p >= 0.1) return `${Math.round(p * 100)}%`
  return `${(p * 100).toFixed(1)}%`
}
