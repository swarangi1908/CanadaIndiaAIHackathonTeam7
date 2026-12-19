import { SlidersHorizontal } from 'lucide-react'
import { SourceChip } from '@/components/common/chips'
import { PanelHeader } from '@/components/common/PanelHeader'
import { RiskCategoryChip } from '@/components/common/RiskCategoryChip'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatPct } from '@/lib/risk'
import type { RiskCategory, ThresholdRow } from '@/types'

const REPORT_TOOLTIP = 'From report.md (validation results), shown unchanged.'

function fmtInt(n: number) {
  return n.toLocaleString('en-US')
}

/** Rule-out and high-risk cut-offs as they performed on the validation set. */
export function ThresholdsCard({ rows }: { rows: ThresholdRow[] }) {
  const ruleOut = rows.find((r) => r.name === 'Rule-out')
  const high = rows.find((r) => r.name === 'High risk')

  return (
    <Card>
      <PanelHeader
        icon={SlidersHorizontal}
        title="Decision thresholds (validation)"
        subtitle="How the two cut-offs performed on the held-out encounters"
        right={<SourceChip label="report.md" tooltip={REPORT_TOOLTIP} />}
      />
      <div className="px-2">
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Cut-off</TableHead>
              <TableHead className="text-right">Sensitivity</TableHead>
              <TableHead className="text-right">Specificity</TableHead>
              <TableHead className="text-right">PPV</TableHead>
              <TableHead className="text-right">NPV</TableHead>
              <TableHead className="text-right">At or above</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const category: RiskCategory = r.name === 'Rule-out' ? 'low (rule-out zone)' : 'high'
              return (
                <TableRow key={r.name} className="hover:bg-transparent">
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <RiskCategoryChip category={category} size="sm" />
                      <span className="text-xs text-slate-500">{r.rule}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{formatPct(r.sensitivity)}</TableCell>
                  <TableCell className="text-right">{formatPct(r.specificity)}</TableCell>
                  <TableCell className="text-right">{formatPct(r.ppv)}</TableCell>
                  <TableCell className="text-right">{formatPct(r.npv)}</TableCell>
                  <TableCell className="text-right">{r.flaggedPct.toFixed(1)}%</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <ul className="space-y-2.5 px-5 text-[13px] leading-relaxed text-slate-700">
        {ruleOut && <RuleOutSummary r={ruleOut} />}
        {high && <HighRiskSummary r={high} />}
      </ul>
    </Card>
  )
}

function Counts({ r }: { r: ThresholdRow }) {
  return (
    <span className="mt-0.5 block text-xs text-slate-500 tabular-nums">
      TP {fmtInt(r.tp)} · FP {fmtInt(r.fp)} · FN {fmtInt(r.fn)} · TN {fmtInt(r.tn)}
    </span>
  )
}

function RuleOutSummary({ r }: { r: ThresholdRow }) {
  const total = r.tp + r.fp + r.fn + r.tn
  const below = r.tn + r.fn
  const mis = r.tp + r.fn
  return (
    <li className="rounded-lg bg-emerald-50/60 px-3 py-2 ring-1 ring-emerald-600/15 ring-inset">
      <span className="font-medium text-slate-900">Rule-out zone:</span> {fmtInt(below)} of {fmtInt(total)} encounters (
      {formatPct(below / total)}) fell below the cut-off, including {r.fn} of {mis} MIs. NPV {formatPct(r.npv)}. The cut-off targets 95%
      sensitivity on out-of-fold training predictions.
      <Counts r={r} />
    </li>
  )
}

function HighRiskSummary({ r }: { r: ThresholdRow }) {
  const total = r.tp + r.fp + r.fn + r.tn
  const flagged = r.tp + r.fp
  const mis = r.tp + r.fn
  return (
    <li className="rounded-lg bg-red-50/60 px-3 py-2 ring-1 ring-red-600/15 ring-inset">
      <span className="font-medium text-slate-900">High risk:</span> {fmtInt(flagged)} of {fmtInt(total)} encounters (
      {formatPct(flagged / total)}) were flagged, catching {r.tp} of {mis} MIs ({formatPct(r.sensitivity)}). About 1 in{' '}
      {Math.round(1 / r.ppv)} flagged encounters was an MI (PPV {formatPct(r.ppv)}).
      <Counts r={r} />
    </li>
  )
}
