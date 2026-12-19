import { ChevronDown, EyeOff, FileSearch } from 'lucide-react'
import { AiBadge } from '@/components/common/markers'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import type { NotUsedFact } from '@/types'

type Props = {
  facts: NotUsedFact[]
  open: boolean
  onOpenChange: (open: boolean) => void
  activeKeys: string[] | null
  pulseTarget: boolean
  pulseKey: number
  onSourceClick: (key: string) => void
}

/** Facts in the note the model cannot use, shown so nothing is silently ignored. */
export function NotUsedPanel({ facts, open, onOpenChange, activeKeys, pulseTarget, pulseKey, onSourceClick }: Props) {
  const headline = facts.filter((f) => f.priority === 'headline')
  const more = facts.filter((f) => f.priority === 'more')

  const row = (f: NotUsedFact) => {
    const active = !!activeKeys?.includes(f.key)
    const pulsing = active && pulseTarget
    return (
      <li
        key={pulsing ? `${f.key}-${pulseKey}` : f.key}
        data-row-key={f.key}
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md px-2 py-1.5',
          active && 'bg-slate-100 ring-1 ring-slate-300',
          pulsing && 'animate-row-pulse',
        )}
      >
        <div className="min-w-0">
          <p className="text-[13px] text-slate-800">
            <span className="font-medium">{f.label}</span>
            <span className="text-slate-400"> · </span>
            <span className="tabular-nums">{f.value}</span>
          </p>
          <p className="text-[11px] text-slate-500">{f.reason}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          disabled={!f.evidence}
          onClick={() => onSourceClick(f.key)}
          aria-label={`Show ${f.label} in the note`}
          title={f.evidence ? `Source: “${f.evidence.text.length > 60 ? `${f.evidence.text.slice(0, 60)}…` : f.evidence.text}”` : 'No single source span'}
          className="text-slate-500 hover:text-slate-900"
        >
          <FileSearch />
        </Button>
      </li>
    )
  }

  return (
    <section className="mx-3 mt-4 mb-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-3" aria-labelledby="not-used-title">
      <div className="flex items-start justify-between gap-2 px-2">
        <div>
          <h3 id="not-used-title" className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
            <EyeOff className="size-3.5 text-slate-500" aria-hidden />
            Not used by the model
          </h3>
          <p className="text-[11px] text-slate-500">Shown so nothing in the note is ignored.</p>
        </div>
        <AiBadge tooltip="Found by the AI extraction (mock). The model has no input for these facts." />
      </div>
      <ul className="mt-2 space-y-0.5">{headline.map(row)}</ul>
      {more.length > 0 && (
        <Collapsible open={open} onOpenChange={onOpenChange}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="xs" className="mt-1 ml-1 text-slate-600">
              <ChevronDown className={cn('transition-transform', open && 'rotate-180')} aria-hidden />
              {open ? 'Show fewer' : `${more.length} more facts not used`}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="mt-1 space-y-0.5">{more.map(row)}</ul>
          </CollapsibleContent>
        </Collapsible>
      )}
    </section>
  )
}
