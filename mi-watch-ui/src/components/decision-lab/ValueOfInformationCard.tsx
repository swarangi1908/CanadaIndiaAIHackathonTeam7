import { Info, ListOrdered } from 'lucide-react'
import { MockTag, ModelBadge } from '@/components/common/markers'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Card, CardContent } from '@/components/ui/card'
import { formatPct } from '@/lib/risk'
import { cn } from '@/lib/utils'
import type { DecisionLabData } from '@/types'

export function ValueOfInformationCard({ lab }: { lab: DecisionLabData }) {
  const modelled = lab.valueOfInformation.filter((v) => v.inModel)
  const outside = lab.valueOfInformation.filter((v) => !v.inModel)
  const maxSwing = Math.max(...modelled.map((v) => v.swing ?? 0), 0.0001)
  const anyChange = modelled.some((v) => v.changesCategory)

  return (
    <Card className="gap-4">
      <PanelHeader
        icon={ListOrdered}
        title="Value of information"
        subtitle="Which pending result moves the estimate most"
        right={
          <>
            <ModelBadge />
            <MockTag tooltip="Ranking computed from the mock scenario snapshots. The backend agent will compute it from live model runs." />
          </>
        }
      />
      <CardContent className="space-y-4">
        {!anyChange && (
          <div className="flex gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-slate-700">
            <Info className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden />
            <p>
              Mr. Shah is already in the high zone ({formatPct(lab.current.probability)}). No pending result here is likely to change the
              risk category, so the ranking shows how far each result could move the estimate within it.
            </p>
          </div>
        )}

        <ol className="space-y-3">
          {modelled.map((v, i) => {
            const swingPts = (v.swing ?? 0) * 100
            return (
              <li key={v.testId} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
                <span
                  className={cn(
                    'grid size-7 place-items-center rounded-full text-xs font-semibold',
                    i === 0 ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600',
                  )}
                  aria-label={`Rank ${i + 1}`}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{v.label}</h3>
                    <span className="text-sm font-semibold text-slate-800 tabular-nums">
                      {swingPts.toFixed(1)} pts <span className="text-xs font-normal text-slate-500">swing</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100" aria-hidden>
                    <div className="h-full rounded-full bg-slate-800" style={{ width: `${Math.max(((v.swing ?? 0) / maxSwing) * 100, swingPts > 0 ? 3 : 0)}%` }} />
                  </div>
                  {v.low && v.high && (
                    <p className="text-xs text-slate-600 tabular-nums">
                      {v.low.label}: {formatPct(v.low.probability)} → {v.high.label}: {formatPct(v.high.probability)}
                    </p>
                  )}
                  <p className="text-xs text-slate-500">{v.note}</p>
                  <span
                    className={cn(
                      'inline-block rounded px-1.5 py-0.5 text-[11px] font-medium',
                      v.changesCategory ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600',
                    )}
                  >
                    {v.changesCategory ? 'Could change the risk category' : 'Category: no change'}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="border-t pt-3">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Outside the model</p>
          <ul className="mt-1.5 space-y-1">
            {outside.map((v) => (
              <li key={v.testId} className="flex items-baseline gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-600">{v.label}</span>
                <span>{v.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}
