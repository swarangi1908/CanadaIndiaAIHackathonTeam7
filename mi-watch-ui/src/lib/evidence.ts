import type { Evidence } from '@/types'

/** Find the n-th occurrence (1-based) of `text` in the note. Returns undefined if absent. */
export function locateEvidence(note: string, text: string, occurrence = 1): Evidence | undefined {
  let from = 0
  let idx = -1
  for (let i = 0; i < occurrence; i++) {
    idx = note.indexOf(text, from)
    if (idx < 0) return undefined
    from = idx + 1
  }
  return { text, start: idx, end: idx + text.length }
}

export type EvidenceGroup = 'troponin' | 'ecg' | 'symptoms' | 'history' | 'labs' | 'vitals' | 'demographics' | 'not-used'

export type HighlightSpan = {
  id: string
  start: number
  end: number
  group: EvidenceGroup | 'heading'
  /** Every field / fact key whose evidence is exactly this span. */
  keys: string[]
  labels: string[]
}

export type TextSegment = { start: number; end: number; text: string; spans: HighlightSpan[] }

const FIELD_GROUP_TO_EVIDENCE: Record<string, EvidenceGroup> = {
  Demographics: 'demographics',
  History: 'history',
  Symptoms: 'symptoms',
  Troponin: 'troponin',
  Labs: 'labs',
  Vitals: 'vitals',
  ECG: 'ecg',
}

export function evidenceGroupFor(fieldGroup: string): EvidenceGroup {
  return FIELD_GROUP_TO_EVIDENCE[fieldGroup] ?? 'demographics'
}

type SpanInput = { key: string; label: string; group: EvidenceGroup; evidence?: Evidence }

/** Merge items that point at the same [start, end) into one highlight with several keys. */
export function buildSpans(items: SpanInput[]): HighlightSpan[] {
  const byRange = new Map<string, HighlightSpan>()
  for (const item of items) {
    const ev = item.evidence
    if (!ev || ev.start < 0) continue
    const id = `${ev.start}-${ev.end}`
    const existing = byRange.get(id)
    if (existing) {
      existing.keys.push(item.key)
      existing.labels.push(item.label)
    } else {
      byRange.set(id, { id, start: ev.start, end: ev.end, group: item.group, keys: [item.key], labels: [item.label] })
    }
  }
  return [...byRange.values()].sort((a, b) => a.start - b.start)
}

/** All-caps section headings ("HISTORY OF PRESENTING ILLNESS") as non-interactive spans. */
export function headingSpans(note: string): HighlightSpan[] {
  const spans: HighlightSpan[] = []
  const re = /^[A-Z][A-Z \-/&]{2,}$/gm
  for (const m of note.matchAll(re)) {
    const start = m.index ?? 0
    spans.push({ id: `h-${start}`, start, end: start + m[0].length, group: 'heading', keys: [], labels: [] })
  }
  return spans
}

/**
 * Split text at every span boundary. Each segment lists the spans covering it, so
 * overlapping evidence still renders (the innermost span is listed first).
 */
export function segmentText(text: string, spans: HighlightSpan[]): TextSegment[] {
  const bounds = new Set<number>([0, text.length])
  for (const s of spans) {
    bounds.add(Math.max(0, Math.min(text.length, s.start)))
    bounds.add(Math.max(0, Math.min(text.length, s.end)))
  }
  const points = [...bounds].sort((a, b) => a - b)
  const segments: TextSegment[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i]
    const end = points[i + 1]
    if (end <= start) continue
    const covering = spans
      .filter((s) => s.start <= start && s.end >= end)
      .sort((a, b) => a.end - a.start - (b.end - b.start))
    segments.push({ start, end, text: text.slice(start, end), spans: covering })
  }
  return segments
}
