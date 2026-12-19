import { ArrowRight, HeartCrack, Users } from 'lucide-react'
import { getQueue } from '@/api/client'
import { CitationChip } from '@/components/common/chips'
import { AiBadge, MockTag, ModelBadge } from '@/components/common/markers'
import { PanelHeader } from '@/components/common/PanelHeader'
import { RiskCategoryChip } from '@/components/common/RiskCategoryChip'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useNavigation } from '@/lib/navigation'
import { CATEGORY_META, formatPct, TONE_STYLES, zonePosition } from '@/lib/risk'
import { useApi } from '@/lib/useApi'
import { cn } from '@/lib/utils'
import type { QueuePatient } from '@/types'

const WINDOW_MIN = 360

function sinceArrival(min: number) {
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`
}

export function QueueTab() {
  const { data: queue } = useApi('queue', getQueue)
  const { navigate } = useNavigation()

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 p-4">
      <Card className="gap-4">
        <PanelHeader
          icon={Users}
          title="ED Queue"
          subtitle="Chest-pain and anginal-equivalent presentations in the 6-hour window · sorted by model risk"
          right={
            <>
              <ModelBadge />
              <MockTag tooltip="Synthetic queue: every patient except Mr. Shah is invented, including names and risk numbers." />
            </>
          }
        />
        {!queue ? (
          <div className="space-y-2 px-5" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : (
          <div className="px-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Patient</TableHead>
                  <TableHead>Chief complaint</TableHead>
                  <TableHead>Model risk</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Flags</TableHead>
                  <TableHead>Since arrival</TableHead>
                  <TableHead>
                    <span className="inline-flex items-center gap-1.5">
                      Next action <AiBadge tooltip="Next-action suggestions drafted by the AI (mock)." />
                    </span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queue.map((p) => (
                  <QueueRow key={p.id} patient={p} onOpen={() => navigate('board')} />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <p className="px-5 text-xs text-slate-500">
          Only Mr. Shah has a full record in this demo. “Silent MI pattern” = no chest pain, an anginal-equivalent symptom and a risk above the
          rule-out zone.
        </p>
      </Card>
    </div>
  )
}

function QueueRow({ patient: p, onOpen }: { patient: QueuePatient; onOpen: () => void }) {
  const tone = TONE_STYLES[CATEGORY_META[p.risk_category].tone]
  return (
    <TableRow
      onClick={p.hasFullRecord ? onOpen : undefined}
      className={cn(p.hasFullRecord ? 'cursor-pointer bg-indigo-50/50 hover:bg-indigo-50' : 'text-slate-700')}
    >
      <TableCell className="whitespace-nowrap">
        {p.hasFullRecord ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpen()
            }}
            className="group flex flex-col items-start rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <span className="font-semibold text-slate-900">{p.name}</span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-indigo-700">
              Open board
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0} className="cursor-default font-medium underline decoration-slate-300 decoration-dotted underline-offset-4">
                {p.name}
              </span>
            </TooltipTrigger>
            <TooltipContent side="right">Synthetic queue patient: no full record in this demo.</TooltipContent>
          </Tooltip>
        )}
        <span className="block text-xs text-slate-500">
          {p.age} {p.sex === 'M' ? 'M' : 'F'}
        </span>
      </TableCell>
      <TableCell className="max-w-[240px] min-w-[120px] text-[13px]">{p.chiefComplaint}</TableCell>
      <TableCell className="whitespace-nowrap">
        <span className="font-semibold text-slate-900 tabular-nums">{formatPct(p.probability)}</span>
        <div className="mt-1 h-1.5 w-24 rounded-full bg-slate-100" aria-hidden>
          <div className={cn('h-full rounded-full', tone.fill)} style={{ width: `${Math.max(zonePosition(p.probability) * 100, 4)}%` }} />
        </div>
      </TableCell>
      <TableCell>
        <RiskCategoryChip category={p.risk_category} size="sm" />
      </TableCell>
      <TableCell>
        {p.silentMI ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-red-800 ring-1 ring-amber-400/70 ring-inset">
            <HeartCrack className="size-3 text-red-600" aria-hidden /> Silent MI pattern
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <span className="text-[13px] tabular-nums">{sinceArrival(p.minutesSinceArrival)}</span>
        <div className="mt-1 h-1.5 w-24 rounded-full bg-slate-100" aria-hidden>
          <div className="h-full rounded-full bg-slate-600" style={{ width: `${Math.min(100, (p.minutesSinceArrival / WINDOW_MIN) * 100)}%` }} />
        </div>
      </TableCell>
      <TableCell className="min-w-[200px] text-[13px]">
        <span className={cn(p.citations.length === 0 && 'text-slate-500')}>{p.nextAction}</span>
        {p.citations.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
            {p.citations.map((c) => (
              <CitationChip key={c.sourceId} citation={c} />
            ))}
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}
