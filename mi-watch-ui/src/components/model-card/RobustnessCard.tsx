import { ShieldCheck } from 'lucide-react'
import { SourceChip } from '@/components/common/chips'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Card } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { ModelCardData } from '@/types'
import { ACCENT_BG, AxisTicks, Gridlines, linearScale, MUTED_BG, ticksBetween } from './chart'

const MIN = 0.5
const MAX = 1
const x = linearScale(MIN, MAX)
const TICKS = ticksBetween(MIN, MAX, 0.1)

/** Meter list: validation AUROC as inputs are removed. Bars start at 0.5 (chance). */
export function RobustnessCard({ rows, seedCvAuroc }: { rows: ModelCardData['robustness']; seedCvAuroc: number[] }) {
  const full = rows[0]
  return (
    <Card>
      <PanelHeader
        icon={ShieldCheck}
        title="Robustness: validation AUROC with fewer inputs"
        subtitle="Bars start at 0.5, the AUROC of a coin flip"
        right={<SourceChip label="report.md" tooltip="From report.md (robustness section), shown unchanged." />}
      />
      <div className="px-5">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Validation AUROC, PR-AUC and Brier score for each input scenario</caption>
          <thead>
            <tr>
              <th scope="col" className="w-[44%] pb-1 text-left text-xs font-medium text-slate-500">
                Scenario
              </th>
              <th scope="col" className="pb-1 text-left text-xs font-medium text-slate-500">
                <span className="sr-only">AUROC bar</span>
                <AxisTicks ticks={TICKS} x={x} format={(t) => t.toFixed(1)} />
              </th>
              <th scope="col" className="w-20 pb-1 text-right text-xs font-medium text-slate-500">
                AUROC
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isFull = r === full
              return (
                <tr key={r.scenario}>
                  <th scope="row" className="py-2 pr-3 text-left align-middle font-normal">
                    <span className={cn('block text-[13px] leading-snug', isFull ? 'font-medium text-slate-900' : 'text-slate-700')}>
                      {r.scenario}
                    </span>
                    <span className="block text-xs text-slate-500 tabular-nums">
                      PR-AUC {r.prauc.toFixed(3)} · Brier {r.brier.toFixed(4)}
                    </span>
                  </th>
                  <td className="relative p-0 align-middle">
                    <Gridlines ticks={TICKS} x={x} />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="relative flex h-11 cursor-default items-center" aria-hidden>
                          <div
                            className={cn('h-2.5 rounded-r-[4px]', isFull ? ACCENT_BG : MUTED_BG)}
                            style={{ width: `${x(r.auroc)}%` }}
                          />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        <p className="font-medium">{r.scenario}</p>
                        <p className="tabular-nums">
                          AUROC {r.auroc.toFixed(4)}
                          {!isFull && ` (${(r.auroc - full.auroc).toFixed(4).replace('-', '−')} vs full inputs)`}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </td>
                  <td className="py-2 pl-3 text-right align-middle text-[13px] font-medium text-slate-900 tabular-nums">
                    {r.auroc.toFixed(4)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="space-y-1 px-5 text-xs leading-relaxed text-slate-500">
        <p>The Board’s arrival estimate uses the before-labs model; the 0 h and 3 h estimates use the full model.</p>
        <p className="tabular-nums">Cross-validation repeated with {seedCvAuroc.length} random seeds: AUROC {seedCvAuroc.map((v) => v.toFixed(4)).join(', ')}.</p>
      </div>
    </Card>
  )
}
