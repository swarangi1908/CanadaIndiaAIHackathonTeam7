import { FileText } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, type KeyboardEvent } from 'react'
import { SourceChip } from '@/components/common/chips'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Card } from '@/components/ui/card'
import { headingSpans, segmentText, type HighlightSpan } from '@/lib/evidence'
import { cn } from '@/lib/utils'
import { EVIDENCE_STYLES, LEGEND_ORDER } from './evidenceStyles'

export type BoardFocus = { keys: string[]; target: 'note' | 'table'; n: number }

type Props = {
  note: string
  spans: HighlightSpan[]
  focus: BoardFocus | null
  hoverKeys: string[] | null
  onSpanClick: (span: HighlightSpan) => void
  onHover: (keys: string[] | null) => void
  className?: string
}

const intersects = (a: string[], b: string[] | null | undefined) => !!b && a.some((k) => b.includes(k))

/** The admission note with clickable evidence highlights (click → matching table row). */
export function NotePanel({ note, spans, focus, hoverKeys, onSpanClick, onHover, className }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const segments = useMemo(() => segmentText(note, [...spans, ...headingSpans(note)]), [note, spans])

  // Table → note: scroll the first matching highlight into view.
  useEffect(() => {
    if (!focus || focus.target !== 'note' || !scrollRef.current) return
    const selector = focus.keys.map((k) => `mark[data-keys~="${CSS.escape(k)}"]`).join(',')
    const el = scrollRef.current.querySelector<HTMLElement>(selector)
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focus])

  return (
    <Card className={cn('min-h-0 gap-3 overflow-hidden pb-0', className)}>
      <PanelHeader
        icon={FileText}
        title="Admission note"
        subtitle="ED admission note · evidence highlighted by group"
        right={<SourceChip label="ED note" />}
      />
      <ul className="flex flex-wrap gap-x-3 gap-y-1 px-5 text-[11px] text-slate-600" aria-label="Highlight legend">
        {LEGEND_ORDER.map((g) => (
          <li key={g} className="flex items-center gap-1">
            <span className={cn('inline-block size-2.5 rounded-sm border', EVIDENCE_STYLES[g].swatch)} aria-hidden />
            {EVIDENCE_STYLES[g].label}
          </li>
        ))}
      </ul>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto border-t bg-slate-50/40 px-5 py-4">
        <p className="font-sans text-[13px] leading-6 whitespace-pre-wrap text-slate-800">
          {segments.map((seg) => {
            const span = seg.spans[0]
            if (!span) return <Fragment key={seg.start}>{seg.text}</Fragment>
            if (span.group === 'heading') {
              return (
                <span key={seg.start} className="text-[11px] font-semibold tracking-[0.08em] text-slate-500">
                  {seg.text}
                </span>
              )
            }
            const keys = seg.spans.flatMap((s) => s.keys)
            const labels = seg.spans.flatMap((s) => s.labels)
            const style = EVIDENCE_STYLES[span.group]
            const active = intersects(keys, focus?.keys)
            const pulsing = active && focus?.target === 'note'
            const hovered = intersects(keys, hoverKeys)
            const activate = () => onSpanClick(span)
            const onKeyDown = (e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                activate()
              }
            }
            return (
              <mark
                key={pulsing ? `${seg.start}-${focus?.n ?? 0}` : seg.start}
                data-keys={keys.join(' ')}
                role="button"
                tabIndex={0}
                title={`${style.label}: ${labels.join(', ')}. Click to show in the table.`}
                aria-label={`Evidence for ${labels.join(', ')}. Show in the table.`}
                onClick={activate}
                onKeyDown={onKeyDown}
                onMouseEnter={() => onHover(keys)}
                onMouseLeave={() => onHover(null)}
                className={cn(
                  '-mx-0.5 rounded-[3px] px-0.5 underline decoration-2 underline-offset-[3px] transition-[filter,box-shadow] outline-none box-decoration-clone',
                  'focus-visible:ring-2 focus-visible:ring-slate-900/60',
                  style.mark,
                  hovered && 'brightness-95',
                  active && 'ring-2 ring-slate-900/70',
                  pulsing && 'animate-evidence-pulse',
                )}
              >
                {seg.text}
              </mark>
            )
          })}
        </p>
      </div>
    </Card>
  )
}
