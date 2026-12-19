import { Activity, Droplets, Hourglass } from 'lucide-react'
import { RiskCategoryChip } from '@/components/common/RiskCategoryChip'
import { Card } from '@/components/ui/card'
import { formatDeltaPts, formatPct } from '@/lib/risk'
import { cn } from '@/lib/utils'
import type { RiskCategory, Scenario } from '@/types'
import { DeltaBar } from './DeltaBar'

type Props = { scenario: Scenario; testLabel: string; current: number; currentCategory: RiskCategory; scale: number }

export function ScenarioCard({ scenario, testLabel, current, currentCategory, scale }: Props) {
  const deltaPts = (scenario.probability - current) * 100
  const Icon = scenario.testId === 'repeat-ecg' ? Activity : Droplets
  const changes = scenario.risk_category !== currentCategory

  return (
    <Card className="gap-3 py-4">
      <div className="flex items-center gap-1.5 px-4 text-[11px] font-medium tracking-wide text-slate-500 uppercase">
        <Hourglass className="size-3" aria-hidden />
        Pending · <Icon className="size-3" aria-hidden /> {testLabel}
      </div>
      <div className="px-4">
        <h3 className="text-sm font-semibold text-slate-900">{scenario.title}</h3>
        <p className="text-xs text-slate-500">{scenario.assumption}</p>
      </div>
      <div className="flex items-end gap-2 px-4">
        <span className="text-3xl leading-none font-semibold text-slate-900 tabular-nums">{formatPct(scenario.probability)}</span>
        <span
          className={cn(
            'pb-0.5 text-sm font-semibold tabular-nums',
            Math.abs(deltaPts) < 0.05 ? 'text-slate-500' : deltaPts > 0 ? 'text-red-700' : 'text-blue-700',
          )}
        >
          {formatDeltaPts(current, scenario.probability)}
        </span>
        <RiskCategoryChip category={scenario.risk_category} size="sm" className="mb-0.5 ml-auto" />
      </div>
      <div className="px-4">
        <DeltaBar deltaPts={deltaPts} scale={scale} label={`Change versus now: ${formatDeltaPts(current, scenario.probability)}`} />
      </div>
      <p className={cn('px-4 text-[11px]', changes ? 'font-semibold text-amber-800' : 'text-slate-500')}>
        {changes ? 'Changes the risk category' : 'Same risk category as now'}
      </p>
    </Card>
  )
}
