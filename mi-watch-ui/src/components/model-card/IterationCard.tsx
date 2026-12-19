import { ChevronRight, History } from 'lucide-react'
import { Fragment } from 'react'
import { SourceChip } from '@/components/common/chips'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { ModelCardData } from '@/types'

const MINUS = '−'

function signed(v: number) {
  const s = Math.abs(v).toFixed(4)
  return `${v < 0 ? MINUS : '+'}${s}`
}

/** Mini timeline: leakage-controlled baseline → clinical features → regularisation; the set-aside run shown apart. */
export function IterationCard({ steps }: { steps: ModelCardData['iteration'] }) {
  const path = steps.filter((s) => s.status !== 'rejected')
  const rejected = steps.filter((s) => s.status === 'rejected')
  const first = path[0]
  const last = path[path.length - 1]

  return (
    <Card>
      <PanelHeader
        icon={History}
        title="Iteration story"
        subtitle="Validation AUROC at each step, from the leakage-controlled baseline to the final model"
        right={<SourceChip label="report.md" tooltip="From the experiment log in report.md, shown unchanged." />}
      />
      <div className="px-5">
        <ol className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
          {path.map((s, i) => {
            const prev = path[i - 1]
            const isFinal = s.status === 'final'
            return (
              <Fragment key={s.step}>
                {i > 0 && (
                  <li aria-hidden className="hidden shrink-0 items-center text-slate-400 lg:flex">
                    <ChevronRight className="size-5" />
                  </li>
                )}
                <li
                  className={cn(
                    'flex-1 rounded-lg border px-3.5 py-3',
                    isFinal ? 'border-sky-700/30 bg-sky-50/60' : 'border-slate-200 bg-white',
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[13px] font-medium text-slate-900">{s.step}</p>
                    {isFinal && <span className="text-[10px] font-semibold tracking-wide text-sky-800 uppercase">Final</span>}
                  </div>
                  <p className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-xl font-semibold text-slate-900">{s.valAuroc.toFixed(4)}</span>
                    {prev && <span className="text-xs font-medium text-slate-600 tabular-nums">{signed(s.valAuroc - prev.valAuroc)}</span>}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">validation · CV {s.cvAuroc.toFixed(4)}</p>
                  <p className="mt-1.5 text-xs leading-snug text-slate-600">{s.detail}</p>
                </li>
              </Fragment>
            )
          })}
        </ol>
        {first && last && first !== last && (
          <p className="mt-3 text-[13px] text-slate-700">
            <span className="font-medium text-slate-900 tabular-nums">
              {first.valAuroc.toFixed(4)} → {last.valAuroc.toFixed(4)}
            </span>{' '}
            ({signed(last.valAuroc - first.valAuroc)} validation AUROC) from the baseline to the final model.
          </p>
        )}
      </div>
      {rejected.map((s) => (
        <div key={s.step} className="mx-5 rounded-lg border border-dashed border-slate-300 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
          <span className="font-medium text-slate-800">Set aside: {s.step}</span>
          <span className="tabular-nums">
            {' '}
            · validation {s.valAuroc.toFixed(4)} · CV {s.cvAuroc.toFixed(4)}.
          </span>{' '}
          {s.detail}
          {last && (
            <>
              {' '}
              The final model reaches {last.valAuroc.toFixed(4)} on validation without these features.
            </>
          )}
        </div>
      ))}
    </Card>
  )
}
