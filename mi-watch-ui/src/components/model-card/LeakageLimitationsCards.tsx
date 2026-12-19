import { Ban, CircleAlert, ShieldOff } from 'lucide-react'
import { SourceChip } from '@/components/common/chips'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Card } from '@/components/ui/card'
import type { ModelCardData } from '@/types'

export function LeakageCard({ leakage }: { leakage: ModelCardData['leakage'] }) {
  return (
    <Card>
      <PanelHeader
        icon={ShieldOff}
        title="Leakage controls"
        subtitle="Care-process signals reflect clinician suspicion, not the patient, so they were excluded"
        right={<SourceChip label="report.md" tooltip="From report.md (leakage notes and experiment log)." />}
      />
      <div className="space-y-3 px-5">
        <ul className="flex flex-wrap gap-1.5" aria-label="Excluded features">
          {leakage.excluded.map((f) => (
            <li
              key={f}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
            >
              <Ban className="size-3 text-slate-500" aria-hidden />
              {f}
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-slate-700">{leakage.cost}</p>
        <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-snug text-slate-700 marker:text-slate-400">
          {leakage.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

export function LimitationsCard({ items }: { items: string[] }) {
  return (
    <Card>
      <PanelHeader icon={CircleAlert} title="Limitations" subtitle="Read before trusting any number on this screen" />
      <ul className="space-y-2 px-5 text-[13px] leading-snug text-slate-700">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </Card>
  )
}
