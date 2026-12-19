import { DIRECTION_HEX } from '@/lib/risk'

/** Diverging bar for a change in percentage points, centred on 0, scale ±`scale` pts. */
export function DeltaBar({ deltaPts, scale, label }: { deltaPts: number; scale: number; label?: string }) {
  const clamped = Math.max(-scale, Math.min(scale, deltaPts))
  const width = (Math.abs(clamped) / scale) * 50
  const positive = clamped >= 0
  return (
    <div className="w-full" role="img" aria-label={label ?? `${deltaPts >= 0 ? '+' : ''}${deltaPts.toFixed(1)} percentage points`}>
      <div className="relative h-2 rounded-full bg-slate-100">
        <div className="absolute top-[-3px] bottom-[-3px] left-1/2 w-px bg-slate-400" aria-hidden />
        <div
          className="absolute inset-y-0 rounded-full"
          style={{
            left: positive ? '50%' : `${50 - width}%`,
            width: `${Math.max(width, deltaPts === 0 ? 0 : 0.8)}%`,
            background: positive ? DIRECTION_HEX.raises : DIRECTION_HEX.lowers,
          }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400 tabular-nums">
        <span>−{scale} pts</span>
        <span>0</span>
        <span>+{scale} pts</span>
      </div>
    </div>
  )
}

/** Round up to 1, 2, 5, 10, 20… for a readable scale. */
export function niceScale(maxAbs: number, min = 2): number {
  const target = Math.max(maxAbs, min)
  const steps = [1, 2, 5, 10, 20, 50, 100]
  return steps.find((s) => s >= target) ?? 100
}
