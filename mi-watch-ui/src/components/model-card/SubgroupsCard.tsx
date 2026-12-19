import { ArrowDown, ArrowUp, UsersRound } from 'lucide-react'
import { Fragment } from 'react'
import { SourceChip } from '@/components/common/chips'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatPct } from '@/lib/risk'
import { cn } from '@/lib/utils'
import type { SubgroupRow } from '@/types'
import { ACCENT_BG, AxisTicks, linearScale, MUTED_BG, ticksBetween } from './chart'

const MIN = 0.75
const MAX = 0.95
const x = linearScale(MIN, MAX)
const TICKS = ticksBetween(MIN, MAX, 0.05)
/** Calibration gaps of 1 percentage point or more are tagged (0.0095 absorbs float noise). */
const CALIBRATION_TAG = 0.0095

const SECTIONS: { kind: SubgroupRow['kind']; title: string }[] = [
  { kind: 'patient', title: 'Patient groups' },
  { kind: 'site', title: 'Hospitals' },
]

/** Subgroup AUROC (dot on a shared axis, overall line for reference) and calibration in the large. */
export function SubgroupsCard({ rows, overall }: { rows: SubgroupRow[]; overall: number }) {
  const events = rows.map((r) => r.events)

  return (
    <Card>
      <PanelHeader
        icon={UsersRound}
        title="Subgroups (validation)"
        subtitle="Discrimination and calibration by group. Rows tagged Mr. Shah are groups he belongs to."
        right={<SourceChip label="report.md" tooltip="From report.md (subgroups, validation), shown unchanged." />}
      />
      <div className="px-2">
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Subgroup</TableHead>
              <TableHead className="text-right">n</TableHead>
              <TableHead className="text-right">MIs</TableHead>
              <TableHead className="h-auto w-[34%] min-w-[220px] py-1.5">
                <div className="flex items-center justify-between gap-2 pr-[3.25rem]">
                  <span>AUROC</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-normal text-slate-500">
                    <span className="h-3 w-px bg-slate-500" aria-hidden />
                    overall {overall.toFixed(3)}
                  </span>
                </div>
                <div className="pr-[3.25rem]">
                  <AxisTicks ticks={TICKS} x={x} />
                </div>
              </TableHead>
              <TableHead className="text-right">Mean predicted</TableHead>
              <TableHead>Observed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SECTIONS.map((section) => {
              const sectionRows = rows.filter((r) => r.kind === section.kind)
              if (sectionRows.length === 0) return null
              return (
                <Fragment key={section.kind}>
                  <TableRow className="bg-slate-50 hover:bg-slate-50">
                    <TableCell colSpan={6} className="py-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      {section.title}
                    </TableCell>
                  </TableRow>
                  {sectionRows.map((r) => (
                    <SubgroupTableRow key={r.subgroup} r={r} overall={overall} />
                  ))}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      </div>
      <p className="px-5 text-xs leading-relaxed text-slate-500">
        Event counts are small ({Math.min(...events)}–{Math.max(...events)} MIs per group), so subgroup AUROCs are imprecise. Mean predicted
        vs observed MI rate checks calibration within each group; gaps of 1 percentage point or more are tagged.
      </p>
    </Card>
  )
}

function SubgroupTableRow({ r, overall }: { r: SubgroupRow; overall: number }) {
  const gap = r.meanPred - r.observed
  const tag = Math.abs(gap) >= CALIBRATION_TAG ? (gap > 0 ? 'over' : 'under') : null

  return (
    <TableRow className={cn(r.appliesToPatient && 'bg-sky-50/40')}>
      <TableCell className="text-[13px]">
        <span className={cn(r.appliesToPatient ? 'font-medium text-slate-900' : 'text-slate-700')}>{r.subgroup}</span>
        {r.appliesToPatient && (
          <span className="ml-1.5 inline-flex items-center rounded-full bg-sky-50 px-1.5 py-px text-[10px] font-semibold text-sky-800 ring-1 ring-sky-700/20 ring-inset">
            Mr. Shah
          </span>
        )}
      </TableCell>
      <TableCell className="text-right text-[13px] text-slate-700">{r.n.toLocaleString('en-US')}</TableCell>
      <TableCell className="text-right text-[13px] text-slate-700">{r.events}</TableCell>
      <TableCell className="py-0">
        <div className="flex items-center gap-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="relative h-8 flex-1 cursor-default" aria-hidden>
                <span className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
                <span className="absolute inset-y-1.5 w-px bg-slate-500" style={{ left: `${x(overall)}%` }} />
                <span
                  className={cn(
                    'absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white',
                    r.appliesToPatient ? ACCENT_BG : MUTED_BG,
                  )}
                  style={{ left: `${x(r.auroc)}%` }}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent side="top">
              <p className="font-medium">{r.subgroup}</p>
              <p className="tabular-nums">
                AUROC {r.auroc.toFixed(3)} · {r.events} MIs in {r.n.toLocaleString('en-US')} encounters
              </p>
            </TooltipContent>
          </Tooltip>
          <span className="w-10 text-right text-[13px] font-medium text-slate-900">{r.auroc.toFixed(3)}</span>
        </div>
      </TableCell>
      <TableCell className="text-right text-[13px] text-slate-700">{formatPct(r.meanPred)}</TableCell>
      <TableCell className="text-[13px] whitespace-nowrap text-slate-700">
        {formatPct(r.observed)}
        {tag && (
          <span className="ml-2 inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-px text-[11px] font-medium text-slate-700 ring-1 ring-slate-400/30 ring-inset">
            {tag === 'over' ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
            {tag === 'over' ? 'Over-predicts' : 'Under-predicts'}
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}
