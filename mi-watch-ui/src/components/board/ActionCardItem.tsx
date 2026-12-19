import { ArrowRight, Check, ClipboardList, FlaskConical, HeartPulse, Pill, Route, ShieldAlert, Undo2, X, type LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { CitationChip, ModelSourceChip } from '@/components/common/chips'
import { AiBadge } from '@/components/common/markers'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useNavigation } from '@/lib/navigation'
import { cn } from '@/lib/utils'
import type { ActionCard, ActionKind } from '@/types'

export type ActionDecision = 'accepted' | 'dismissed'

const KIND: Record<ActionKind, { icon: LucideIcon; cls: string; label: string }> = {
  'next-test': { icon: FlaskConical, cls: 'bg-sky-50 text-sky-700', label: 'Next test' },
  pathway: { icon: Route, cls: 'bg-indigo-50 text-indigo-700', label: 'Pathway' },
  safety: { icon: ShieldAlert, cls: 'bg-amber-50 text-amber-700', label: 'Safety review' },
  therapy: { icon: Pill, cls: 'bg-pink-50 text-pink-700', label: 'Therapy' },
  handoff: { icon: ClipboardList, cls: 'bg-slate-100 text-slate-700', label: 'Handoff' },
  prevention: { icon: HeartPulse, cls: 'bg-teal-50 text-teal-700', label: 'Prevention' },
}

type Props = {
  card: ActionCard
  decision: ActionDecision | undefined
  onDecide: (decision: ActionDecision | undefined) => void
  animate: boolean
  index: number
}

export function ActionCardItem({ card, decision, onDecide, animate, index }: Props) {
  const { navigate } = useNavigation()
  const kind = KIND[card.kind]
  const Icon = kind.icon
  const style: CSSProperties | undefined = animate ? { animationDelay: `${150 + index * 160}ms` } : undefined

  if (decision === 'dismissed') {
    return (
      <div style={style} className={cn('flex items-center gap-2 rounded-xl border border-dashed bg-white/60 px-3 py-2', animate && 'animate-card-in')}>
        <X className="size-3.5 shrink-0 text-slate-400" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-xs text-slate-500">
          <span className="font-medium">Dismissed:</span> {card.title}
        </p>
        <Button variant="ghost" size="xs" onClick={() => onDecide(undefined)}>
          <Undo2 aria-hidden /> Undo
        </Button>
      </div>
    )
  }

  return (
    <Card
      style={style}
      aria-label={card.title}
      className={cn('gap-3 py-3.5', animate && 'animate-card-in', decision === 'accepted' && 'border-emerald-300 bg-emerald-50/40')}
    >
      <div className="flex items-start gap-3 px-4">
        <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', kind.cls)} title={kind.label}>
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[13px] leading-snug font-semibold text-slate-900">{card.title}</h3>
            <AiBadge className="mt-0.5" />
          </div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">{card.body}</p>
          {(card.citations.length > 0 || card.modelDerived || card.link) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {card.citations.map((c, i) => (
                <CitationChip key={`${c.sourceId}-${i}`} citation={c} />
              ))}
              {card.modelDerived && <ModelSourceChip label="Model what-if" />}
              {card.link && (
                <Button variant="link" size="xs" className="h-6 px-1 text-slate-700" onClick={() => navigate(card.link!.tab, card.link!.focus ?? null)}>
                  {card.link.label}
                  <ArrowRight aria-hidden />
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-end gap-1.5 border-t px-4 pt-2.5">
        {decision === 'accepted' ? (
          <>
            <span className="mr-auto flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="size-3.5" aria-hidden /> Accepted by clinician
            </span>
            <Button variant="ghost" size="xs" onClick={() => onDecide(undefined)}>
              <Undo2 aria-hidden /> Undo
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" size="xs" onClick={() => onDecide('dismissed')}>
              <X aria-hidden /> Dismiss
            </Button>
            <Button size="xs" onClick={() => onDecide('accepted')}>
              <Check aria-hidden /> Accept
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}
