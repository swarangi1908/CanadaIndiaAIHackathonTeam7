import { Hourglass, TrendingUp } from 'lucide-react'
import { CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AiBadge, ModelBadge } from '@/components/common/markers'
import { PanelHeader } from '@/components/common/PanelHeader'
import { RiskCategoryChip } from '@/components/common/RiskCategoryChip'
import { Card, CardContent } from '@/components/ui/card'
import { formatDeltaPts, formatLogOdds, formatPct } from '@/lib/risk'
import { cn } from '@/lib/utils'
import type { RiskTimeline, TimelinePoint, TimelinePointId } from '@/types'

type Datum = { key: string; label: string; p?: number; projLow?: number; projHigh?: number }

type Props = {
  timeline: RiskTimeline
  selectedId: TimelinePointId
  onSelect: (id: TimelinePointId) => void
}

export function RiskTimelineCard({ timeline, selectedId, onSelect }: Props) {
  const { points, projection } = timeline
  const last = points[points.length - 1]
  const thresholds = last.thresholds

  const data: Datum[] = points.map((pt, i) => ({
    key: pt.id,
    label: pt.label,
    p: pt.probability * 100,
    ...(i === points.length - 1 && projection ? { projLow: pt.probability * 100, projHigh: pt.probability * 100 } : {}),
  }))
  if (projection) {
    data.push({ key: 'projection', label: projection.label, projLow: projection.low.probability * 100, projHigh: projection.high.probability * 100 })
  }

  const selectedIndex = points.findIndex((p) => p.id === selectedId)
  const selected = points[selectedIndex] ?? last
  const previous = selectedIndex > 0 ? points[selectedIndex - 1] : null

  const select = (key: string | undefined) => {
    const pt = points.find((p) => p.id === key || p.label === key)
    if (pt) onSelect(pt.id)
  }

  return (
    <Card className="gap-3">
      <PanelHeader icon={TrendingUp} title="Risk timeline" subtitle="Click a point to see what changed" right={<ModelBadge />} />
      <CardContent className="space-y-3">
        <div className="h-44 w-full" role="img" aria-label={`Risk ${points.map((p) => `${p.label} ${formatPct(p.probability)}`).join(', ')}`}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 14, right: 22, bottom: 0, left: 0 }}
              onClick={(state) => select(state?.activeLabel === undefined ? undefined : String(state.activeLabel))}
              style={{ cursor: 'pointer' }}
            >
              <ReferenceArea y1={0} y2={thresholds.rule_out * 100} fill="#10b981" fillOpacity={0.18} ifOverflow="hidden" />
              <ReferenceArea y1={thresholds.rule_out * 100} y2={thresholds.high_risk * 100} fill="#f59e0b" fillOpacity={0.2} ifOverflow="hidden" />
              <ReferenceArea y1={thresholds.high_risk * 100} y2={100} fill="#ef4444" fillOpacity={0.05} ifOverflow="hidden" />
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748b' }} interval={0} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v}%`} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} width={40} />
              <ReferenceLine
                y={thresholds.high_risk * 100}
                stroke="#ef4444"
                strokeDasharray="4 3"
                label={{ value: `high ≥ ${formatPct(thresholds.high_risk)}`, position: 'insideTopRight', fontSize: 10, fill: '#b91c1c' }}
              />
              <Tooltip content={<TimelineTooltip />} cursor={{ stroke: '#cbd5e1' }} />
              <Line dataKey="projHigh" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.5} dot={{ r: 3, fill: '#fff', stroke: '#94a3b8' }} activeDot={false} isAnimationActive={false} />
              <Line dataKey="projLow" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.5} dot={{ r: 3, fill: '#fff', stroke: '#94a3b8' }} activeDot={false} isAnimationActive={false} />
              <Line
                dataKey="p"
                stroke="#0f172a"
                strokeWidth={2.5}
                activeDot={false}
                dot={(props: { cx?: number; cy?: number; index?: number; payload?: Datum }) => {
                  const { cx, cy, payload, index } = props
                  if (cx == null || cy == null || payload?.p == null) return <g key={`dot-${index}`} />
                  const isSelected = payload.key === selected.id
                  return (
                    <g key={`dot-${payload.key}`} onClick={() => select(payload.key)} style={{ cursor: 'pointer' }}>
                      <circle cx={cx} cy={cy} r={14} fill="transparent" />
                      <circle cx={cx} cy={cy} r={isSelected ? 7 : 5} fill={isSelected ? '#0f172a' : '#fff'} stroke="#0f172a" strokeWidth={2} />
                    </g>
                  )
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Accessible point selector (mirrors the chart) */}
        <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Timeline points">
          {points.map((pt) => (
            <button
              key={pt.id}
              type="button"
              role="tab"
              aria-selected={pt.id === selected.id}
              onClick={() => onSelect(pt.id)}
              className={cn(
                'rounded-lg border px-2 py-1.5 text-left transition-colors',
                pt.id === selected.id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:bg-slate-50',
              )}
            >
              <span className={cn('block text-[11px]', pt.id === selected.id ? 'text-slate-300' : 'text-slate-500')}>
                {pt.label} · {pt.sublabel}
              </span>
              <span className="block text-sm font-semibold tabular-nums">{formatPct(pt.probability)}</span>
            </button>
          ))}
          {projection && (
            <div className="rounded-lg border border-dashed border-slate-300 px-2 py-1.5 text-left">
              <span className="flex items-center gap-1 text-[11px] text-slate-500">
                <Hourglass className="size-3" aria-hidden />
                {projection.label} · {projection.sublabel}
              </span>
              <span className="block text-sm font-semibold text-slate-500 tabular-nums">
                {formatPct(projection.low.probability)}–{formatPct(projection.high.probability)}
              </span>
            </div>
          )}
        </div>

        <PointDetail point={selected} previous={previous} />
      </CardContent>
    </Card>
  )
}

function PointDetail({ point, previous }: { point: TimelinePoint; previous: TimelinePoint | null }) {
  const groups = Object.keys({ ...(previous?.contribution_by_group ?? {}), ...point.contribution_by_group })
  const rows = groups
    .map((g) => ({ g, before: previous?.contribution_by_group[g], after: point.contribution_by_group[g] ?? 0 }))
    .sort((a, b) => Math.abs(b.after) - Math.abs(a.after))

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[13px] font-semibold text-slate-900">
          {point.label} <span className="font-normal text-slate-500">· {point.sublabel}</span>
        </h3>
        <RiskCategoryChip category={point.risk_category} size="sm" />
        {previous && (
          <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums ring-1 ring-slate-200">
            {formatDeltaPts(previous.probability, point.probability)} vs {previous.label}
          </span>
        )}
        <span className="text-[11px] text-slate-500">
          {point.modelLabel} (AUROC {point.modelValAuroc.toFixed(3)})
        </span>
        <AiBadge className="ml-auto" tooltip="Explanation written by the AI from the model output (mock). Numbers come from the model." />
      </div>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-slate-700">
        {point.whatChanged.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="mt-2.5 flex flex-wrap gap-1">
        <span className="text-[11px] text-slate-500">New inputs:</span>
        {point.inputsAdded.map((i) => (
          <span key={i} className="rounded bg-white px-1.5 text-[11px] text-slate-700 ring-1 ring-slate-200">
            {i}
          </span>
        ))}
      </div>
      <table className="mt-2.5 w-full text-[11.5px] tabular-nums">
        <caption className="sr-only">Contribution to log-odds by group</caption>
        <thead>
          <tr className="text-left text-slate-500">
            <th className="font-normal">Group</th>
            {previous && <th className="text-right font-normal">{previous.label}</th>}
            <th className="text-right font-normal">{point.label}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ g, before, after }) => (
            <tr key={g} className="text-slate-700">
              <td className="py-px">{g}</td>
              {previous && <td className="text-right text-slate-400">{before === undefined ? '—' : formatLogOdds(before)}</td>}
              <td className={cn('text-right font-medium', after > 0.005 ? 'text-red-700' : after < -0.005 ? 'text-blue-700' : 'text-slate-500')}>
                {formatLogOdds(after)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TimelineTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Datum }> }) {
  const d = payload?.[0]?.payload
  if (!active || !d) return null
  return (
    <div className="rounded-md border bg-white px-2.5 py-1.5 text-xs shadow-md">
      <p className="font-medium text-slate-900">{d.label}</p>
      {d.p != null && <p className="text-slate-700 tabular-nums">{d.p.toFixed(1)}%</p>}
      {d.p == null && d.projLow != null && d.projHigh != null && (
        <p className="text-slate-600 tabular-nums">
          Pending: {d.projLow.toFixed(1)}% (flat) to {d.projHigh.toFixed(1)}% (rising)
        </p>
      )}
    </div>
  )
}
