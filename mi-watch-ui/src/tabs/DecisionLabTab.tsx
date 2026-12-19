import { FlaskConical } from 'lucide-react'
import { getDecisionLab } from '@/api/client'
import { ModelBadge } from '@/components/common/markers'
import { RiskCategoryChip } from '@/components/common/RiskCategoryChip'
import { niceScale } from '@/components/decision-lab/DeltaBar'
import { ScenarioCard } from '@/components/decision-lab/ScenarioCard'
import { ValueOfInformationCard } from '@/components/decision-lab/ValueOfInformationCard'
import { WhatIfCard } from '@/components/decision-lab/WhatIfCard'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatPct } from '@/lib/risk'
import { useApi } from '@/lib/useApi'

export function DecisionLabTab() {
  const { data: lab } = useApi('decision-lab', getDecisionLab)

  if (!lab) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-4 p-4" aria-busy="true">
        <Skeleton className="h-20 rounded-xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  const scale = niceScale(Math.max(...lab.scenarios.map((s) => Math.abs(s.probability - lab.current.probability) * 100)))
  const testLabel = (testId: string) => lab.valueOfInformation.find((v) => v.testId === testId)?.label ?? testId

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 p-4">
      <Card className="flex-row flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <FlaskConical className="size-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-base font-semibold text-slate-900">Decision Lab</h1>
            <p className="text-sm text-slate-500">What could the pending 6 h results change? Each scenario re-runs the model with one input changed.</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xs text-slate-500">Now</span>
          <span className="text-2xl font-semibold text-slate-900 tabular-nums">{formatPct(lab.current.probability)}</span>
          <RiskCategoryChip category={lab.current.risk_category} />
          <ModelBadge />
        </div>
      </Card>

      <section aria-label="Scenarios for pending results" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {lab.scenarios.map((s) => (
          <ScenarioCard
            key={s.id}
            scenario={s}
            testLabel={testLabel(s.testId)}
            current={lab.current.probability}
            currentCategory={lab.current.risk_category}
            scale={scale}
          />
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <ValueOfInformationCard lab={lab} />
        <WhatIfCard lab={lab} />
      </div>
    </div>
  )
}
