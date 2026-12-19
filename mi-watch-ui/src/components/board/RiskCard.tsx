import { Activity, CircleCheck, CircleDashed } from 'lucide-react'
import { MockTag, ModelBadge } from '@/components/common/markers'
import { PanelHeader } from '@/components/common/PanelHeader'
import { RiskCategoryChip } from '@/components/common/RiskCategoryChip'
import { RiskZoneBar } from '@/components/common/RiskZoneBar'
import { Card, CardContent } from '@/components/ui/card'
import { CATEGORY_META, formatPct, TONE_STYLES } from '@/lib/risk'
import { cn } from '@/lib/utils'
import type { Prediction } from '@/types'

function categorySentence(p: Prediction): string {
  const { rule_out, high_risk } = p.thresholds
  if (p.risk_category === 'high') return `At or above the high-risk threshold (≥ ${formatPct(high_risk)})`
  if (p.risk_category === 'intermediate') return `Between the rule-out (${formatPct(rule_out)}) and high-risk (${formatPct(high_risk)}) thresholds`
  return `Below the rule-out threshold (< ${formatPct(rule_out)})`
}

export function RiskCard({ prediction, isMock }: { prediction: Prediction; isMock: boolean }) {
  const tone = TONE_STYLES[CATEGORY_META[prediction.risk_category].tone]
  const auroc = Number(prediction.model.val_auroc ?? 0.864)

  return (
    <Card className="gap-4">
      <PanelHeader
        icon={Activity}
        title="Risk of acute MI"
        subtitle="Probability from the validated model · after the 3 h troponin"
        right={
          <>
            <ModelBadge auroc={auroc} />
            {isMock && <MockTag tooltip="MOCK_PROBABILITY: a static snapshot of mi_predictor.py output for Mr. Shah. Replace getPrediction() with the backend call." />}
          </>
        }
      />
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <p className={cn('text-6xl leading-none font-semibold tracking-tight tabular-nums', tone.text)} aria-label={`Probability ${formatPct(prediction.probability)}`}>
            {formatPct(prediction.probability)}
          </p>
          <div className="space-y-1.5 pb-1">
            <RiskCategoryChip category={prediction.risk_category} size="lg" />
            <p className="text-xs text-slate-500">{categorySentence(prediction)}</p>
          </div>
        </div>

        <RiskZoneBar thresholds={prediction.thresholds} markers={[{ probability: prediction.probability, label: formatPct(prediction.probability) }]} />

        <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          {prediction.missing_inputs.length === 0 ? (
            <>
              <CircleCheck className="mt-px size-3.5 shrink-0 text-emerald-600" aria-hidden />
              <span>All model inputs present (troponin series, ECG, labs, vitals).</span>
            </>
          ) : (
            <>
              <CircleDashed className="mt-px size-3.5 shrink-0 text-amber-600" aria-hidden />
              <span>Missing: {prediction.missing_inputs.join(', ')}</span>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
