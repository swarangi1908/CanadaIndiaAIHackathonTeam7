import { Trophy } from 'lucide-react'
import { SourceChip } from '@/components/common/chips'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Card } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { ModelCardData } from '@/types'
import { ACCENT_BG, AxisTicks, Gridlines, linearScale, MUTED_BG, ticksBetween } from './chart'

/** Dot + whisker: cross-validated AUROC, mean ± 1 SD across folds. Chosen model in the accent hue. */
export function ComparisonCard({ rows }: { rows: ModelCardData['comparison'] }) {
  const sorted = [...rows].sort((a, b) => b.cvAuroc - a.cvAuroc)
  const lo = Math.floor(Math.min(...sorted.map((r) => r.cvAuroc - r.cvSd)) * 100) / 100
  const hi = Math.ceil(Math.max(...sorted.map((r) => r.cvAuroc + r.cvSd)) * 100) / 100
  const x = linearScale(lo, hi)
  const ticks = ticksBetween(lo, hi, 0.01)
  const chosen = sorted.find((r) => r.chosen)
  const runnerUp = sorted.find((r) => !r.chosen)
  const gap = chosen && runnerUp ? Math.abs(chosen.cvAuroc - runnerUp.cvAuroc) : null

  return (
    <Card>
      <PanelHeader
        icon={Trophy}
        title="Model comparison"
        subtitle="Cross-validated AUROC, mean ± 1 SD across folds (same clinical feature set)"
        right={<SourceChip label="report.md" tooltip="From the experiment log in report.md, shown unchanged." />}
      />
      <div className="px-5">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Cross-validated and validation AUROC by model</caption>
          <thead>
            <tr>
              <th scope="col" className="w-[30%] pb-1 text-left text-xs font-medium text-slate-500">
                Model
              </th>
              <th scope="col" className="pb-1 text-left text-xs font-medium text-slate-500">
                <span className="sr-only">Cross-validated AUROC plot</span>
                <AxisTicks ticks={ticks} x={x} />
              </th>
              <th scope="col" className="w-32 pb-1 text-right text-xs font-medium text-slate-500">
                CV AUROC
              </th>
              <th scope="col" className="w-20 pb-1 text-right text-xs font-medium text-slate-500">
                Validation
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.model}>
                <th scope="row" className="py-1.5 pr-3 text-left align-middle font-normal">
                  <span className={cn('text-[13px] leading-snug', r.chosen ? 'font-medium text-slate-900' : 'text-slate-700')}>{r.model}</span>
                  {r.chosen && (
                    <span className="ml-1.5 inline-flex items-center rounded-full bg-sky-50 px-1.5 py-px text-[10px] font-semibold tracking-wide text-sky-800 uppercase ring-1 ring-sky-700/20 ring-inset">
                      Chosen
                    </span>
                  )}
                </th>
                <td className="relative p-0 align-middle">
                  <Gridlines ticks={ticks} x={x} />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="relative h-10 cursor-default" aria-hidden>
                        <span
                          className={cn('absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full', r.chosen ? ACCENT_BG : MUTED_BG)}
                          style={{ left: `${x(r.cvAuroc - r.cvSd)}%`, width: `${x(r.cvAuroc + r.cvSd) - x(r.cvAuroc - r.cvSd)}%` }}
                        />
                        <span
                          className={cn(
                            'absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white',
                            r.chosen ? ACCENT_BG : MUTED_BG,
                          )}
                          style={{ left: `${x(r.cvAuroc)}%` }}
                        />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      <p className="font-medium">{r.model}</p>
                      <p className="tabular-nums">
                        CV AUROC {r.cvAuroc.toFixed(4)} ± {r.cvSd.toFixed(4)} · validation {r.valAuroc.toFixed(4)}
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </td>
                <td className="py-1.5 pl-3 text-right align-middle text-[13px] whitespace-nowrap text-slate-900 tabular-nums">
                  {r.cvAuroc.toFixed(4)} <span className="text-xs text-slate-500">± {r.cvSd.toFixed(4)}</span>
                </td>
                <td className="py-1.5 pl-3 text-right align-middle text-[13px] text-slate-700 tabular-nums">{r.valAuroc.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-5 text-xs leading-relaxed text-slate-500">
        Winner by the pre-declared rule in report.md: <span className="font-medium text-slate-700">{chosen?.model ?? '—'}</span>.
        {runnerUp && gap !== null && (
          <>
            {' '}
            {runnerUp.model} was within {gap < 0.001 ? '0.001' : gap.toFixed(3)} in cross-validation; a single logistic regression keeps every
            risk explainable through its coefficients.
          </>
        )}
      </p>
    </Card>
  )
}
