import { Sparkles } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { getActions, getExtraction, getPrediction, getRiskTimeline, runPrediction, USE_MOCKS } from '@/api/client'
import { ActionCardItem, type ActionDecision } from '@/components/board/ActionCardItem'
import { AskCopilot } from '@/components/board/AskCopilot'
import { DriversCard } from '@/components/board/DriversCard'
import { ExtractionPanel, type FieldView } from '@/components/board/ExtractionPanel'
import { NotePanel, type BoardFocus } from '@/components/board/NotePanel'
import { RiskCard } from '@/components/board/RiskCard'
import { RiskTimelineCard } from '@/components/board/RiskTimelineCard'
import { AiBadge } from '@/components/common/markers'
import { Skeleton } from '@/components/ui/skeleton'
import { ckdEpi2021 } from '@/lib/clinical'
import { buildSpans, evidenceGroupFor, type HighlightSpan } from '@/lib/evidence'
import { usePersistentState } from '@/lib/store'
import { CATEGORY_META, formatPct } from '@/lib/risk'
import { invalidate, useApi } from '@/lib/useApi'
import type { ExtractedField, TimelinePointId } from '@/types'

const asText = (v: ExtractedField['value']) => (v == null ? '' : String(v))

function toExtractedField(f: FieldView): ExtractedField {
  const value = typeof f.value === 'number' ? Number(f.display) : f.display
  return {
    key: f.key,
    label: f.label,
    group: f.group,
    value: f.derived ? f.value : value,
    unit: f.unit,
    evidence: f.evidence,
    edited: f.edited,
    modelInput: f.modelInput,
  }
}

export function BoardTab() {
  const extraction = useApi('extraction', getExtraction)
  const prediction = useApi('prediction', getPrediction)
  const timeline = useApi('timeline', getRiskTimeline)
  const actions = useApi('actions', getActions)

  const [edits, setEdits] = usePersistentState<Record<string, string>>('board.edits', {})
  const [decisions, setDecisions] = usePersistentState<Record<string, ActionDecision>>('board.decisions', {})
  const [timelineSel, setTimelineSel] = usePersistentState<TimelinePointId>('board.timeline', '3h')
  const [cardsSeen, setCardsSeen] = usePersistentState('board.cardsSeen', false)
  const [animateCards] = useState(() => !cardsSeen) // fade-in only on the first visit

  const [focus, setFocus] = useState<BoardFocus | null>(null)
  const [hoverKeys, setHoverKeys] = useState<string[] | null>(null)
  const [confirming, setConfirming] = useState(false)
  const pulseCounter = useRef(0)

  useEffect(() => {
    if (actions.data) setCardsSeen(true)
  }, [actions.data, setCardsSeen])

  const rawFields = extraction.data?.fields

  /** Fields with clinician edits applied; eGFR recomputed from (possibly edited) creatinine. */
  const fields: FieldView[] = useMemo(() => {
    if (!rawFields) return []
    const current = (key: string) => {
      const f = rawFields.find((x) => x.key === key)
      if (!f) return ''
      return key in edits ? edits[key] : asText(f.value)
    }
    return rawFields.map((f) => {
      if (f.derived && f.key === 'lab_egfr') {
        const cr = Number(current('lab_creatinine'))
        const age = Number(current('age'))
        const ok = Number.isFinite(cr) && cr > 0 && Number.isFinite(age) && age > 0
        const egfr = ok ? Math.round(ckdEpi2021(cr, age, current('sex') === 'F' ? 'F' : 'M')) : null
        return { ...f, value: egfr, display: egfr == null ? '' : String(egfr), edited: false, invalid: false }
      }
      const display = f.key in edits ? edits[f.key] : asText(f.value)
      const edited = f.key in edits && edits[f.key] !== asText(f.value)
      const invalid = typeof f.value === 'number' && (display.trim() === '' || !Number.isFinite(Number(display)))
      return { ...f, display, edited, invalid }
    })
  }, [rawFields, edits])

  const spans: HighlightSpan[] = useMemo(() => {
    if (!extraction.data) return []
    return buildSpans([
      ...extraction.data.fields.map((f) => ({ key: f.key, label: f.label, group: evidenceGroupFor(f.group), evidence: f.evidence })),
      ...extraction.data.notUsed.map((f) => ({ key: f.key, label: `${f.label} (not used by the model)`, group: 'not-used' as const, evidence: f.evidence })),
    ])
  }, [extraction.data])

  const editedCount = fields.filter((f) => f.edited).length

  const focusOn = (keys: string[], target: BoardFocus['target']) => {
    pulseCounter.current += 1
    setFocus({ keys, target, n: pulseCounter.current })
  }

  const onEdit = (key: string, value: string) => {
    const original = asText(rawFields?.find((f) => f.key === key)?.value ?? null)
    setEdits((prev) => {
      const next = { ...prev }
      if (value === original) delete next[key]
      else next[key] = value
      return next
    })
  }

  const onRevert = (key: string) =>
    setEdits((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })

  const onConfirm = async () => {
    const invalid = fields.filter((f) => f.invalid)
    if (invalid.length) {
      toast.error('Check the highlighted values', { description: `${invalid.map((f) => f.label).join(', ')} must be numbers.` })
      return
    }
    setConfirming(true)
    try {
      const result = await runPrediction(fields.map(toExtractedField))
      const edits = editedCount ? `${editedCount} value${editedCount > 1 ? 's' : ''} edited by clinician. ` : ''
      if (USE_MOCKS) {
        toast.success('Values confirmed', { description: `${edits}Static demo: the model re-runs here once the backend is connected.` })
      } else {
        // The confirmed record now drives every prediction: refresh whatever depends on it.
        invalidate(['prediction', 'timeline', 'decision-lab', 'patient'])
        toast.success(`Model re-run: ${formatPct(result.probability)} (${CATEGORY_META[result.risk_category].label})`, {
          description: `${edits}The timeline and Decision Lab now use the confirmed values.`,
        })
      }
    } catch (err) {
      toast.error('Could not run the model', { description: err instanceof Error ? err.message : String(err) })
    } finally {
      setConfirming(false)
    }
  }

  if (!extraction.data || !prediction.data || !timeline.data) return <BoardSkeleton />

  const cards = actions.data ?? []
  const reviewed = cards.filter((c) => decisions[c.id]).length

  return (
    <div className="grid gap-4 p-4 lg:h-full lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)_minmax(0,0.92fr)]">
      {/* Left: source note + extraction */}
      <section aria-label="Source note and extracted values" className="flex flex-col gap-4 lg:min-h-0">
        <NotePanel
          className="max-h-[55vh] lg:max-h-none lg:flex-[5]"
          note={extraction.data.note}
          spans={spans}
          focus={focus}
          hoverKeys={hoverKeys}
          onHover={setHoverKeys}
          onSpanClick={(span) => focusOn(span.keys, 'table')}
        />
        <ExtractionPanel
          className="max-h-[85vh] lg:max-h-none lg:flex-[6]"
          extraction={extraction.data}
          fields={fields}
          editedCount={editedCount}
          focus={focus}
          hoverKeys={hoverKeys}
          onHover={setHoverKeys}
          onEdit={onEdit}
          onRevert={onRevert}
          onSourceClick={(key) => focusOn([key], 'note')}
          onConfirm={() => void onConfirm()}
          confirming={confirming}
        />
      </section>

      {/* Centre: risk */}
      <section aria-label="Risk" className="space-y-4 lg:min-h-0 lg:overflow-y-auto lg:px-0.5 lg:pb-1">
        <RiskCard prediction={prediction.data} isMock={USE_MOCKS} />
        <RiskTimelineCard timeline={timeline.data} selectedId={timelineSel} onSelect={setTimelineSel} />
        <DriversCard prediction={prediction.data} />
        <p className="px-1 text-[11px] leading-relaxed text-slate-500">
          Probability from a validated ML model (AUROC {Number(prediction.data.model.val_auroc ?? 0.864).toFixed(3)}). The AI never
          estimates risk itself.
        </p>
      </section>

      {/* Right: copilot actions */}
      <section aria-label="Copilot actions" className="space-y-3 lg:min-h-0 lg:overflow-y-auto lg:px-0.5 lg:pb-1">
        <div className="px-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Sparkles className="size-4 text-violet-600" aria-hidden />
              Copilot actions
              <AiBadge tooltip="Proactive suggestions drafted by the AI (Cohere tool-using agent, mock). Each one cites its source. Nothing is applied automatically." />
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {reviewed} of {cards.length} reviewed
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">Suggestions to review. Each cites its source; nothing is applied automatically.</p>
        </div>

        {actions.loading && !actions.data
          ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)
          : cards.map((card, i) => (
              <ActionCardItem
                key={card.id}
                card={card}
                index={i}
                animate={animateCards}
                decision={decisions[card.id]}
                onDecide={(d) =>
                  setDecisions((prev) => {
                    const next = { ...prev }
                    if (d) next[card.id] = d
                    else delete next[card.id]
                    return next
                  })
                }
              />
            ))}

        <AskCopilot />
      </section>
    </div>
  )
}

function BoardSkeleton() {
  return (
    <div className="grid gap-4 p-4 lg:h-full lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)_minmax(0,0.92fr)]" aria-busy="true" aria-label="Loading board">
      <div className="space-y-4">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-60 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    </div>
  )
}
