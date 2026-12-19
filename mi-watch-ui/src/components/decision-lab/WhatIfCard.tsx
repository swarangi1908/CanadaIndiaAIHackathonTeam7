import { RotateCcw, SlidersHorizontal, TriangleExclamationPoint } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { getWhatIf, USE_MOCKS } from '@/api/client'
import { CitationChip } from '@/components/common/chips'
import { MockTag, ModelBadge } from '@/components/common/markers'
import { PanelHeader } from '@/components/common/PanelHeader'
import { RiskCategoryChip } from '@/components/common/RiskCategoryChip'
import { RiskZoneBar } from '@/components/common/RiskZoneBar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatDeltaPts, formatPct } from '@/lib/risk'
import { usePersistentState } from '@/lib/store'
import { cn } from '@/lib/utils'
import type { DecisionLabData, StSegment, WhatIfResult } from '@/types'

/**
 * Slider positions are indexes into a ladder of round troponin values, so every arrow-key
 * step lands on a new value: 5 ng/L steps to 500, 10 to 1,000, 25 above. Spacing is close to
 * a log scale over 100–2,000 ng/L.
 */
function troponinLadder(min: number, max: number): number[] {
  const out: number[] = []
  for (let v = min; v <= max; ) {
    out.push(v)
    v += v < 500 ? 5 : v < 1000 ? 10 : 25
  }
  return out
}

function nearestIndex(ladder: number[], v: number): number {
  let best = 0
  for (let i = 1; i < ladder.length; i++) if (Math.abs(ladder[i] - v) < Math.abs(ladder[best] - v)) best = i
  return best
}

export function WhatIfCard({ lab }: { lab: DecisionLabData }) {
  const cfg = lab.whatIf.trop6h
  const [trop6h, setTrop6h] = usePersistentState('lab.trop6h', cfg.default)
  const [st, setSt] = usePersistentState<StSegment>('lab.st', 'Normal')
  const [result, setResult] = useState<WhatIfResult | null>(null)
  const ladder = useMemo(() => troponinLadder(cfg.min, cfg.max), [cfg.min, cfg.max])
  const lastIndex = ladder.length - 1
  const pos = nearestIndex(ladder, trop6h)
  const current3hAt = (nearestIndex(ladder, cfg.current3h) / lastIndex) * 100

  useEffect(() => {
    // Live mode: wait for the slider to settle so a drag sends one model run, not dozens.
    let alive = true
    const timer = setTimeout(
      () => void getWhatIf({ trop6h, stSegment: st }).then((r) => alive && setResult(r)),
      USE_MOCKS ? 0 : 150,
    )
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [trop6h, st])

  const changePct = ((trop6h - cfg.current3h) / cfg.current3h) * 100
  const current = lab.current.probability

  return (
    <Card className="gap-4">
      <PanelHeader
        icon={SlidersHorizontal}
        title="What-if"
        subtitle="Try values for the pending results"
        right={
          USE_MOCKS ? (
            <MockTag tooltip="Simple local function fitted to the exported model for Mr. Shah only. The backend re-runs MIPredictor.predict() instead." />
          ) : (
            <ModelBadge />
          )
        }
      />
      <CardContent className="space-y-5">
        {USE_MOCKS ? (
          <p className="rounded-md border border-dashed border-slate-400 bg-slate-50 px-3 py-1.5 text-center text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
            Mock what-if · local approximation, not the live model
          </p>
        ) : (
          <p className="text-xs text-slate-500">Each change re-runs the validated model with the 6 h result added to Mr. Shah’s record.</p>
        )}

        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label className="text-[13px] font-medium text-slate-800" id="trop6h-label">
              6 h hs-troponin I
            </label>
            <span className="text-sm font-semibold text-slate-900 tabular-nums">
              {trop6h} {cfg.unit}
              <span className="ml-1.5 text-xs font-normal text-slate-500">
                vs {cfg.current3h} at 3 h ({changePct >= 0 ? '+' : '−'}
                {Math.abs(changePct).toFixed(0)}%)
              </span>
            </span>
          </div>
          <Slider
            min={0}
            max={lastIndex}
            step={1}
            value={[pos]}
            onValueChange={([i]) => setTrop6h(ladder[i] ?? cfg.default)}
            aria-labelledby="trop6h-label"
            thumbLabel="6 hour troponin"
            thumbValueText={`${trop6h} ${cfg.unit}`}
          />
          <div className="relative h-3.5 text-[10px] text-slate-400 tabular-nums">
            <span className="absolute left-0">{cfg.min}</span>
            <span className="absolute -translate-x-1/2" style={{ left: `${current3hAt}%` }}>
              {cfg.current3h} (3 h)
            </span>
            <span className="absolute right-0">{cfg.max.toLocaleString('en-US')} ng/L</span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-medium text-slate-800" id="st-label">
            Repeat ECG: ST segment
          </p>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={st}
            onValueChange={(v) => v && setSt(v as StSegment)}
            aria-labelledby="st-label"
            className="w-full"
          >
            {lab.whatIf.stOptions.map((o) => (
              <ToggleGroupItem key={o.value} value={o.value} className="text-xs">
                {o.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        {result && (
          <div className="space-y-3 rounded-lg border border-slate-200 p-3" aria-live="polite">
            <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
              <span className="text-4xl leading-none font-semibold text-slate-900 tabular-nums">{formatPct(result.probability)}</span>
              <span
                className={cn(
                  'pb-0.5 text-sm font-semibold tabular-nums',
                  Math.abs(result.probability - current) < 0.0005 ? 'text-slate-500' : result.probability > current ? 'text-red-700' : 'text-blue-700',
                )}
              >
                {formatDeltaPts(current, result.probability)} vs now
              </span>
              <RiskCategoryChip category={result.risk_category} className="mb-0.5 ml-auto" />
            </div>
            <RiskZoneBar
              thresholds={lab.current.thresholds}
              markers={[
                { probability: current, label: `now ${formatPct(current)}`, variant: 'compare' },
                { probability: result.probability, label: `what-if ${formatPct(result.probability)}` },
              ]}
              showTicks={false}
            />
          </div>
        )}

        {st === 'Elevation' && (
          <div className="flex gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-[12.5px] text-amber-950 ring-1 ring-amber-300 ring-inset">
            <TriangleExclamationPoint className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
            <div className="space-y-1.5">
              <p>New ST elevation would move Mr. Shah off the NSTEMI path. Consider reviewing the STEMI pathway.</p>
              <CitationChip citation={{ sourceId: 'ccs-stemi-2019' }} />
            </div>
          </div>
        )}
        {trop6h < cfg.current3h && (
          <p className="text-xs text-slate-500">
            A 6 h value below 342 ng/L is a fall after the 3 h peak. The model keeps the highest value, so the estimate barely moves.
          </p>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setTrop6h(cfg.default)
            setSt('Normal')
          }}
        >
          <RotateCcw aria-hidden /> Reset
        </Button>
      </CardContent>
    </Card>
  )
}
