import { Loader2, Play, TableProperties, TextQuote } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AiBadge } from '@/components/common/markers'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { evidenceGroupFor } from '@/lib/evidence'
import { cn } from '@/lib/utils'
import type { ExtractedField, ExtractionResult } from '@/types'
import { EVIDENCE_STYLES } from './evidenceStyles'
import { FieldRow } from './FieldRow'
import type { BoardFocus } from './NotePanel'
import { NotUsedPanel } from './NotUsedPanel'

const GROUP_ORDER = ['Demographics', 'History', 'Symptoms', 'Troponin', 'Labs', 'Vitals', 'ECG']
const GROUP_HINT: Record<string, string> = {
  History: 'model comorbidity categories',
  Symptoms: 'reasons for visit',
  Troponin: 'hs-troponin I · first / max / latest',
  Labs: 'first result of each',
  Vitals: 'first reading',
  ECG: 'model vocabulary',
}

export type FieldView = ExtractedField & { display: string; invalid: boolean }

type Props = {
  extraction: ExtractionResult
  fields: FieldView[]
  editedCount: number
  focus: BoardFocus | null
  hoverKeys: string[] | null
  onHover: (keys: string[] | null) => void
  onEdit: (key: string, value: string) => void
  onRevert: (key: string) => void
  onSourceClick: (key: string) => void
  onConfirm: () => void
  confirming: boolean
  className?: string
}

export function ExtractionPanel({
  extraction,
  fields,
  editedCount,
  focus,
  hoverKeys,
  onHover,
  onEdit,
  onRevert,
  onSourceClick,
  onConfirm,
  confirming,
  className,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreKeys = useMemo(() => extraction.notUsed.filter((f) => f.priority === 'more').map((f) => f.key), [extraction.notUsed])

  // Note → table: open the "more" list if needed, then scroll to the first matching row.
  useEffect(() => {
    if (!focus || focus.target !== 'table') return
    if (focus.keys.some((k) => moreKeys.includes(k))) setMoreOpen(true)
    const id = window.setTimeout(() => {
      const selector = focus.keys.map((k) => `[data-row-key="${CSS.escape(k)}"]`).join(',')
      scrollRef.current?.querySelector<HTMLElement>(selector)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 30)
    return () => window.clearTimeout(id)
  }, [focus, moreKeys])

  const grouped = useMemo(
    () => GROUP_ORDER.map((g) => ({ group: g, items: fields.filter((f) => f.group === g) })).filter((g) => g.items.length),
    [fields],
  )
  const pulseTable = focus?.target === 'table'

  return (
    <Card className={cn('min-h-0 gap-0 overflow-hidden py-0', className)}>
      <div className="border-b py-3">
        <PanelHeader
          icon={TableProperties}
          title="Extracted values"
          subtitle={`${fields.length} model inputs · edit to correct, then confirm`}
          right={<AiBadge tooltip="Extracted from the note by the AI (Cohere, mock). Every value links to its evidence; check before confirming." />}
        />
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto pb-2">
        {grouped.map(({ group, items }) => (
          <div key={group} role="group" aria-label={group}>
            <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-slate-100 bg-white/95 px-4 py-1.5 backdrop-blur">
              <span className={cn('size-2.5 rounded-sm border', EVIDENCE_STYLES[evidenceGroupFor(group)].swatch)} aria-hidden />
              <span className="text-[11px] font-semibold tracking-wide text-slate-600 uppercase">{group}</span>
              {GROUP_HINT[group] && <span className="truncate text-[11px] text-slate-400">{GROUP_HINT[group]}</span>}
            </div>
            <div className="px-2 py-1">
              {items.map((f) => (
                <FieldRow
                  key={f.key}
                  field={f}
                  value={f.display}
                  edited={!!f.edited}
                  invalid={f.invalid}
                  active={!!focus?.keys.includes(f.key)}
                  pulsing={pulseTable && !!focus?.keys.includes(f.key)}
                  pulseKey={focus?.n ?? 0}
                  hovered={!!hoverKeys?.includes(f.key)}
                  onChange={(v) => onEdit(f.key, v)}
                  onRevert={() => onRevert(f.key)}
                  onSourceClick={() => onSourceClick(f.key)}
                  onHover={onHover}
                />
              ))}
              {group === 'Symptoms' && <SymptomParserNote extraction={extraction} />}
            </div>
          </div>
        ))}

        <NotUsedPanel
          facts={extraction.notUsed}
          open={moreOpen}
          onOpenChange={setMoreOpen}
          activeKeys={focus?.keys ?? null}
          pulseTarget={pulseTable}
          pulseKey={focus?.n ?? 0}
          onSourceClick={onSourceClick}
        />
      </div>

      <div className="flex items-center justify-between gap-3 border-t bg-white px-4 py-3">
        <p className="text-xs text-slate-500">
          {editedCount > 0 ? (
            <span className="font-medium text-amber-800">
              {editedCount} value{editedCount > 1 ? 's' : ''} edited by clinician
            </span>
          ) : (
            'Review each value against its evidence'
          )}
        </p>
        <Button size="sm" onClick={onConfirm} disabled={confirming}>
          {confirming ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />}
          Confirm &amp; run model
        </Button>
      </div>
    </Card>
  )
}

/** Shows what the model's own text parser reads from the complaint text (incl. negation). */
function SymptomParserNote({ extraction }: { extraction: ExtractionResult }) {
  return (
    <div className="mx-2 mt-1.5 mb-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2">
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
        <TextQuote className="size-3.5" aria-hidden />
        The model also scans the complaint text for symptom words:
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1" aria-label="Symptom words found by the model's parser">
        {extraction.symptomFlags
          .filter((s) => s.present || s.negated)
          .map((s) => (
            <li
              key={s.flag}
              className={cn(
                'rounded px-1.5 py-0.5 text-[11px]',
                s.present ? 'bg-orange-100 text-orange-900' : 'bg-white text-slate-500 line-through ring-1 ring-slate-200',
              )}
              title={s.negated ? 'Negated in the text (“denies”), so not counted' : 'Found in the complaint text'}
            >
              {s.label}
              {s.negated && <span className="sr-only"> (negated, not counted)</span>}
            </li>
          ))}
      </ul>
      <p className="mt-1 text-[10px] text-slate-400">Chest pain is negated (“denies”), so it is not counted.</p>
    </div>
  )
}
