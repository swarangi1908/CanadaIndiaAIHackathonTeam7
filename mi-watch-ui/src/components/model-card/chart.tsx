/**
 * Tiny chart helpers for the model card (plain HTML, no chart library needed).
 * Emphasis form: the row that matters is the accent hue, the rest the muted gray,
 * and every value is also printed as text.
 */

export const ACCENT_BG = 'bg-sky-700'
export const MUTED_BG = 'bg-slate-400'

/** Position (0–100%) of v inside [min, max], clamped. */
export function linearScale(min: number, max: number) {
  return (v: number) => ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * 100
}

/** Ticks every `step` from min to max inclusive (rounded to avoid float drift). */
export function ticksBetween(min: number, max: number, step: number): number[] {
  const out: number[] = []
  for (let v = min; v <= max + step / 1000; v += step) out.push(Math.round(v * 1000) / 1000)
  return out
}

export function AxisTicks({
  ticks,
  x,
  format = (t) => t.toFixed(2),
}: {
  ticks: number[]
  x: (v: number) => number
  format?: (t: number) => string
}) {
  return (
    <div className="relative h-4 text-[10px] font-normal text-slate-500 tabular-nums" aria-hidden>
      {ticks.map((t, i) => (
        <span
          key={t}
          className="absolute top-0"
          style={{
            left: `${x(t)}%`,
            transform: i === 0 ? undefined : i === ticks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
          }}
        >
          {format(t)}
        </span>
      ))}
    </div>
  )
}

/** Solid hairline gridlines; place inside a `relative` box that spans the plot height. */
export function Gridlines({ ticks, x }: { ticks: number[]; x: (v: number) => number }) {
  return (
    <>
      {ticks.map((t) => (
        <span key={t} className="absolute inset-y-0 w-px bg-slate-200" style={{ left: `${x(t)}%` }} aria-hidden />
      ))}
    </>
  )
}
