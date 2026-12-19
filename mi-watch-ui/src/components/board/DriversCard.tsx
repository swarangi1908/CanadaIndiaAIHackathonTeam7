import { ArrowDownRight, ArrowUpRight, ChartBar, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ModelBadge } from '@/components/common/markers'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { featureLabel } from '@/lib/featureLabels'
import { DIRECTION_HEX, formatLogOdds } from '@/lib/risk'
import { cn } from '@/lib/utils'
import type { Prediction } from '@/types'

type GroupDatum = { group: string; value: number }

/** "Why this risk": grouped log-odds contributions plus the top individual factors. */
export function DriversCard({ prediction }: { prediction: Prediction }) {
  const [open, setOpen] = useState(false)
  const data: GroupDatum[] = Object.entries(prediction.contribution_by_group)
    .map(([group, value]) => ({ group, value }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
  const max = Math.max(0.4, ...data.map((d) => d.value))
  const min = Math.min(-0.4, ...data.map((d) => d.value))
  const domain: [number, number] = [min * 1.35, max * 1.3]
  const maxFactor = Math.max(...prediction.top_factors.map((f) => Math.abs(f.log_odds_contribution)), 0.01)

  return (
    <Card className="gap-3">
      <PanelHeader icon={ChartBar} title="Why this risk" subtitle="How much each group moves the model’s estimate (log-odds)" right={<ModelBadge />} />
      <CardContent className="space-y-3">
        <div className="flex items-center gap-4 text-[11px] text-slate-600">
          <span className="flex items-center gap-1">
            <span className="size-2.5 rounded-sm" style={{ background: DIRECTION_HEX.raises }} aria-hidden />
            <ArrowUpRight className="size-3 text-red-600" aria-hidden />
            raises risk
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2.5 rounded-sm" style={{ background: DIRECTION_HEX.lowers }} aria-hidden />
            <ArrowDownRight className="size-3 text-blue-600" aria-hidden />
            lowers risk
          </span>
        </div>

        <div style={{ height: data.length * 30 + 12 }} role="img" aria-label={data.map((d) => `${d.group} ${formatLogOdds(d.value)}`).join(', ')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 2, right: 8, bottom: 2, left: 4 }} barCategoryGap={7}>
              <XAxis type="number" domain={domain} hide />
              <YAxis type="category" dataKey="group" width={112} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#334155' }} />
              <ReferenceLine x={0} stroke="#94a3b8" />
              <Tooltip cursor={{ fill: '#f1f5f9' }} content={<DriverTooltip />} />
              <Bar dataKey="value" barSize={14} radius={3}>
                {data.map((d) => (
                  <Cell key={d.group} fill={d.value >= 0 ? DIRECTION_HEX.raises : DIRECTION_HEX.lowers} />
                ))}
                <LabelList
                  dataKey="value"
                  content={(props) => {
                    const x = Number(props.x ?? 0)
                    const y = Number(props.y ?? 0)
                    const w = Number(props.width ?? 0)
                    const h = Number(props.height ?? 0)
                    const v = Number(props.value ?? 0)
                    const right = Math.max(x, x + w)
                    const left = Math.min(x, x + w)
                    return (
                      <text
                        x={v >= 0 ? right + 6 : left - 6}
                        y={y + h / 2}
                        dy={4}
                        textAnchor={v >= 0 ? 'start' : 'end'}
                        fontSize={11}
                        fontWeight={600}
                        fill={Math.abs(v) < 0.005 ? '#64748b' : v > 0 ? '#b91c1c' : '#1d4ed8'}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatLogOdds(v)}
                      </text>
                    )
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm" className="w-full justify-between">
              Top individual factors ({prediction.top_factors.length})
              <ChevronDown className={cn('transition-transform', open && 'rotate-180')} aria-hidden />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ol className="mt-2 space-y-1.5">
              {prediction.top_factors.map((f) => {
                const raises = f.direction === 'raises risk'
                const Icon = raises ? ArrowUpRight : ArrowDownRight
                return (
                  <li key={f.feature} className="grid grid-cols-[minmax(0,1fr)_88px_auto] items-center gap-2 text-[12.5px]">
                    <div className="min-w-0">
                      <p className="truncate text-slate-800" title={f.feature}>
                        {featureLabel(f.feature)}
                      </p>
                      <p className="text-[10.5px] text-slate-400">
                        {f.group} · <span className={raises ? 'text-red-700' : 'text-blue-700'}>{f.direction}</span>
                      </p>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100" aria-hidden>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${(Math.abs(f.log_odds_contribution) / maxFactor) * 100}%`, background: raises ? DIRECTION_HEX.raises : DIRECTION_HEX.lowers }}
                      />
                    </div>
                    <span className={cn('flex items-center gap-0.5 font-semibold tabular-nums', raises ? 'text-red-700' : 'text-blue-700')}>
                      <Icon className="size-3" aria-hidden />
                      {formatLogOdds(f.log_odds_contribution)}
                    </span>
                  </li>
                )
              })}
            </ol>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}

function DriverTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: GroupDatum }> }) {
  const d = payload?.[0]?.payload
  if (!active || !d) return null
  const dir = d.value > 0.005 ? 'raises risk' : d.value < -0.005 ? 'lowers risk' : 'no meaningful effect'
  return (
    <div className="rounded-md border bg-white px-2.5 py-1.5 text-xs shadow-md">
      <p className="font-medium text-slate-900">{d.group}</p>
      <p className="text-slate-600 tabular-nums">
        {formatLogOdds(d.value)} log-odds · {dir}
      </p>
    </div>
  )
}
