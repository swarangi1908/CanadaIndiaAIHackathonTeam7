import { TriangleExclamationPoint } from 'lucide-react'
import { getPatient, getPrediction } from '@/api/client'
import { RiskCategoryChip } from '@/components/common/RiskCategoryChip'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatPct } from '@/lib/risk'
import { useApi } from '@/lib/useApi'
import { cn } from '@/lib/utils'
import type { PatientSummary } from '@/types'

/** Sticky patient banner: identity, 0–6 h window, atypical-pattern badge, current risk. */
export function PatientBanner() {
  const { data: patient } = useApi('patient', getPatient)
  const { data: prediction } = useApi('prediction', getPrediction)

  if (!patient) {
    return (
      <div className="flex items-center gap-6 px-5 py-3">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-6 flex-1" />
        <Skeleton className="h-7 w-72" />
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 px-5 py-2.5">
      <div className="flex items-center gap-3">
        <div className="grid size-9 place-items-center rounded-full bg-slate-900 text-sm font-semibold text-white" aria-hidden>
          S
        </div>
        <div>
          <p className="text-[15px] font-semibold tracking-wide text-slate-900">
            {patient.displayName} · {patient.age}
            {patient.sex} · <span className="font-normal text-slate-600">arrived {patient.hoursSinceArrival}h ago</span>
          </p>
          <p className="text-xs text-slate-500">Emergency department · challenge case (synthetic)</p>
        </div>
      </div>

      <WindowProgress patient={patient} className="min-w-[260px] flex-1 basis-[280px] xl:max-w-[520px]" />

      {patient.atypicalFlag && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[13px] font-semibold text-red-800 ring-1 ring-amber-400/70 ring-inset"
            >
              <TriangleExclamationPoint className="size-4 text-red-600" aria-hidden />
              {patient.atypicalFlag.label}
            </span>
          </TooltipTrigger>
          <TooltipContent>{patient.atypicalFlag.detail}</TooltipContent>
        </Tooltip>
      )}

      <div className="ml-auto flex items-center gap-2.5">
        <span className="text-xs text-slate-500">Model risk</span>
        {prediction ? (
          <>
            <span className="text-xl font-semibold text-slate-900 tabular-nums">{formatPct(prediction.probability)}</span>
            <RiskCategoryChip category={prediction.risk_category} />
          </>
        ) : (
          <Skeleton className="h-7 w-28" />
        )}
      </div>
    </div>
  )
}

/** Horizontal 0–6 h bar with a "now" marker and the troponin/ECG events. */
function WindowProgress({ patient, className }: { patient: PatientSummary; className?: string }) {
  const { windowHours, hoursSinceArrival, events } = patient
  const pct = (h: number) => `${(h / windowHours) * 100}%`
  const hours = Array.from({ length: windowHours + 1 }, (_, i) => i)

  return (
    <div className={cn('pt-3.5', className)} aria-label={`${hoursSinceArrival} of ${windowHours} hours since arrival`} role="img">
      <div className="relative">
        {/* now label */}
        <span
          className="absolute -top-4 -translate-x-1/2 rounded bg-slate-900 px-1.5 text-[10px] leading-4 font-semibold text-white"
          style={{ left: pct(hoursSinceArrival) }}
        >
          now · {hoursSinceArrival} h
        </span>
        <div className="relative h-2 rounded-full bg-slate-200">
          <div className="absolute inset-y-0 left-0 rounded-full bg-slate-700" style={{ width: pct(hoursSinceArrival) }} />
          {events.map((ev) => (
            <Tooltip key={ev.hour}>
              <TooltipTrigger asChild>
                <span
                  className={cn(
                    'absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2',
                    ev.status === 'done' ? 'border-slate-700 bg-white' : 'border-dashed border-slate-400 bg-slate-100',
                  )}
                  style={{ left: pct(ev.hour) }}
                  aria-label={`${ev.label}: ${ev.detail}`}
                />
              </TooltipTrigger>
              <TooltipContent>
                <span className="font-medium">{ev.label}</span> · {ev.detail}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>
      <div className="relative mt-1 h-3.5 text-[10px] text-slate-500 tabular-nums">
        {hours.map((h) => (
          <span
            key={h}
            className={cn(
              'absolute',
              h === 0 ? '' : h === windowHours ? '-translate-x-full' : '-translate-x-1/2',
              h === hoursSinceArrival && 'font-semibold text-slate-800',
            )}
            style={{ left: pct(h) }}
          >
            {h}h
          </span>
        ))}
      </div>
    </div>
  )
}
