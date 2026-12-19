import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Label · value · context. Large values use proportional figures (no tabular-nums). */
export function StatTile({
  label,
  value,
  context,
  footnote,
  className,
}: {
  label: string
  value: ReactNode
  context?: ReactNode
  /** Marker such as "†" pointing to a footnote below the tiles. */
  footnote?: string
  className?: string
}) {
  return (
    <div className={cn('rounded-xl border bg-white px-4 py-3.5 shadow-sm', className)}>
      <p className="text-xs font-medium text-slate-500">
        {label}
        {footnote && (
          <sup className="ml-0.5 text-slate-500" aria-label="see footnote">
            {footnote}
          </sup>
        )}
      </p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
      {context && <p className="mt-1 text-xs leading-snug text-slate-500">{context}</p>}
    </div>
  )
}
