import { formatPct, formatTick, zonePosition, ZONE_SCALE } from '@/lib/risk'
import { cn } from '@/lib/utils'
import type { Thresholds } from '@/types'

export type ZoneMarker = { probability: number; label: string; variant?: 'current' | 'compare' }

/**
 * Horizontal zone bar on a log scale (0.2% → 100%) with the rule-out and high-risk
 * thresholds marked. Zones are labelled in text so colour is never the only cue.
 */
export function RiskZoneBar({
  thresholds,
  markers,
  showTicks = true,
  className,
}: {
  thresholds: Thresholds
  markers: ZoneMarker[]
  showTicks?: boolean
  className?: string
}) {
  const ro = zonePosition(thresholds.rule_out) * 100
  const hi = zonePosition(thresholds.high_risk) * 100
  const zones = [
    { key: 'rule-out', label: `Rule-out < ${formatPct(thresholds.rule_out)}`, from: 0, to: ro, cls: 'bg-emerald-400' },
    { key: 'intermediate', label: 'Intermediate', from: ro, to: hi, cls: 'bg-amber-300' },
    { key: 'high', label: `High ≥ ${formatPct(thresholds.high_risk)}`, from: hi, to: 100, cls: 'bg-red-400' },
  ]

  return (
    <div className={cn('w-full', className)}>
      {/* Marker labels */}
      <div className="relative h-6">
        {markers.map((m) => {
          const left = zonePosition(m.probability) * 100
          return (
            <div
              key={m.label}
              className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap"
              style={{ left: `${Math.min(97, Math.max(3, left))}%` }}
            >
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                  m.variant === 'compare' ? 'bg-white text-slate-700 ring-1 ring-slate-300' : 'bg-slate-900 text-white',
                )}
              >
                {m.label}
              </span>
            </div>
          )
        })}
      </div>

      {/* Bar */}
      <div className="relative mt-1.5">
        <div className="flex h-2.5 overflow-hidden rounded-full" role="img" aria-label={zones.map((z) => z.label).join(', ')}>
          {zones.map((z) => (
            <div key={z.key} className={z.cls} style={{ width: `${z.to - z.from}%` }} />
          ))}
        </div>
        {[ro, hi].map((x) => (
          <div key={x} className="absolute -top-1 -bottom-1 w-px bg-slate-700/60" style={{ left: `${x}%` }} aria-hidden />
        ))}
        {markers.map((m) => (
          <div
            key={m.label}
            aria-hidden
            className={cn(
              'absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow',
              m.variant === 'compare' ? 'border-slate-500 bg-white' : 'border-white bg-slate-900',
            )}
            style={{ left: `${zonePosition(m.probability) * 100}%` }}
          />
        ))}
      </div>

      {/* Zone names */}
      <div className="relative mt-1.5 h-4 text-[11px] font-medium text-slate-600">
        {zones.map((z) => (
          <span
            key={z.key}
            className="absolute -translate-x-1/2 truncate text-center"
            style={{ left: `${(z.from + z.to) / 2}%`, maxWidth: `${Math.max(z.to - z.from, 12)}%` }}
          >
            {z.label}
          </span>
        ))}
      </div>

      {showTicks && (
        <div className="relative mt-1 h-3.5 text-[10px] text-slate-400 tabular-nums">
          {ZONE_SCALE.ticks.map((t, i) => (
            <span
              key={t}
              className={cn('absolute', i === 0 ? '' : i === ZONE_SCALE.ticks.length - 1 ? '-translate-x-full' : '-translate-x-1/2')}
              style={{ left: `${zonePosition(t) * 100}%` }}
            >
              {formatTick(t)}
            </span>
          ))}
          <span className="absolute right-0 -bottom-3.5 text-[9px] tracking-wide text-slate-400 uppercase">log scale</span>
        </div>
      )}
    </div>
  )
}
