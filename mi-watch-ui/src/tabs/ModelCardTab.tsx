import { BadgeCheck, ChartLine } from 'lucide-react'
import { getModelCard } from '@/api/client'
import { SourceChip } from '@/components/common/chips'
import { PanelHeader } from '@/components/common/PanelHeader'
import { ComparisonCard } from '@/components/model-card/ComparisonCard'
import { IterationCard } from '@/components/model-card/IterationCard'
import { LeakageCard, LimitationsCard } from '@/components/model-card/LeakageLimitationsCards'
import { RobustnessCard } from '@/components/model-card/RobustnessCard'
import { StatTile } from '@/components/model-card/StatTile'
import { SubgroupsCard } from '@/components/model-card/SubgroupsCard'
import { ThresholdsCard } from '@/components/model-card/ThresholdsCard'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatPct } from '@/lib/risk'
import { useApi } from '@/lib/useApi'
import type { ModelCardData } from '@/types'

const MINUS = '−'
const REPORT_TOOLTIP = 'From report.md (validation results), shown unchanged.'

function fmtInt(n: number) {
  return n.toLocaleString('en-US')
}

function signed2(v: number) {
  return `${v < 0 ? MINUS : ''}${Math.abs(v).toFixed(2)}`
}

export function ModelCardTab() {
  const { data: card } = useApi('model-card', getModelCard)

  if (!card) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-4 p-4" aria-busy="true">
        <Skeleton className="h-36 rounded-xl" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    )
  }

  const h = card.headline

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 p-4">
      <ModelCardHeader card={card} />

      <section aria-label="Headline metrics" className="space-y-2">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <StatTile
            label="Cross-validated AUROC"
            value={`${h.cvAurocMean.toFixed(3)} ± ${h.cvAurocSd.toFixed(3)}`}
            context={`5-fold cross-validation on the ${fmtInt(card.data.train)} training encounters`}
            footnote="†"
          />
          <StatTile
            label="Training AUROC"
            value={h.trainAuroc.toFixed(3)}
            context={`${(h.trainAuroc - h.valAuroc).toFixed(3)} above validation`}
            footnote="†"
          />
          <StatTile
            label="PR-AUC"
            value={h.prAuc.toFixed(2)}
            context={`Chance level ${h.prAucChance.toFixed(3)} (the MI prevalence): ${(h.prAuc / h.prAucChance).toFixed(1)}× chance`}
          />
          <StatTile
            label="Brier score"
            value={h.brier.toFixed(3)}
            context={`No-skill baseline ${h.brierBaseline.toFixed(3)}; lower is better`}
          />
          <StatTile
            label="Calibration"
            value={`slope ${h.calibrationSlope.toFixed(2)}`}
            context={`Intercept ${signed2(h.calibrationIntercept)}; ideal is slope 1, intercept 0`}
          />
        </div>
        <p className="text-xs text-slate-500">
          † {h.trainAurocNote}
        </p>
      </section>

      <Card>
        <PanelHeader
          icon={ChartLine}
          title="Validation curves"
          subtitle={`ROC, precision–recall and calibration on the ${fmtInt(card.data.validation)} validation encounters`}
          right={<SourceChip label="val_curves.png" tooltip="Figure exported with the model’s validation results, shown unchanged." />}
        />
        <div className="px-5">
          <img
            src={card.curvesImage}
            width={1800}
            height={540}
            loading="lazy"
            alt={`Three validation plots. ROC curve with AUROC ${h.valAuroc.toFixed(3)}; precision–recall curve with average precision ${h.prAuc.toFixed(3)}; calibration plot with Brier score ${h.brier.toFixed(4)}.`}
            className="h-auto w-full rounded-lg border border-slate-200"
          />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <ThresholdsCard rows={card.thresholds} />
        <RobustnessCard rows={card.robustness} seedCvAuroc={card.seedCvAuroc} />
      </div>

      <IterationCard steps={card.iteration} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ComparisonCard rows={card.comparison} />
        <LeakageCard leakage={card.leakage} />
      </div>

      <SubgroupsCard rows={card.subgroups} overall={h.valAuroc} />

      <LimitationsCard items={card.limitations} />
    </div>
  )
}

function ModelCardHeader({ card }: { card: ModelCardData }) {
  const h = card.headline
  const valEvents = card.thresholds[0] ? card.thresholds[0].tp + card.thresholds[0].fn : null

  return (
    <Card className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <BadgeCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-slate-900">Model card · {card.name}</h1>
            <p className="text-sm text-slate-500">
              The validated model behind every risk number in MI Watch. The AI drafts text; it never estimates risk.
            </p>
            <dl className="mt-3 grid gap-x-8 gap-y-2 text-[13px] sm:grid-cols-2">
              <HeaderItem label="Algorithm" value={card.algorithm} />
              <HeaderItem label="Feature set" value={`${card.featureSet} · ${card.nModelColumns} model columns`} />
              <HeaderItem label="Outcome" value={card.outcome} />
              <HeaderItem
                label="Data"
                value={`${fmtInt(card.data.train)} train / ${fmtInt(card.data.validation)} validation encounters · MI prevalence ${formatPct(card.data.prevalence)}`}
              />
            </dl>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs font-medium text-slate-500">Validation AUROC</p>
          <p className="text-5xl leading-tight font-semibold text-slate-900">{h.valAuroc.toFixed(3)}</p>
          <p className="text-xs text-slate-500">
            {fmtInt(card.data.validation)} held-out encounters{valEvents !== null && `, ${valEvents} MIs`}
          </p>
          <SourceChip label="report.md" tooltip={REPORT_TOOLTIP} className="mt-2" />
        </div>
      </div>
    </Card>
  )
}

function HeaderItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-slate-800">{value}</dd>
    </div>
  )
}
