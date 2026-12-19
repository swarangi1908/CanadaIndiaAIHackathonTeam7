import { cn } from '@/lib/utils'

function PersonGlyph({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 20 24" className={cn('h-full w-full', filled ? 'text-rose-600' : 'text-slate-200')} aria-hidden>
      <circle cx="10" cy="5.5" r="4.5" fill="currentColor" />
      <path d="M2 23.5v-6.2C2 13.8 5.6 11 10 11s8 2.8 8 6.3v6.2z" fill="currentColor" />
    </svg>
  )
}

/** 10 × 10 people; the first `n` are filled. Reads left-to-right, top-to-bottom. */
export function IconArray({ n, label }: { n: number; label: string }) {
  const count = Math.max(0, Math.min(100, Math.round(n)))
  return (
    <div role="img" aria-label={label} className="grid w-full max-w-[330px] grid-cols-10 gap-1">
      {Array.from({ length: 100 }, (_, i) => (
        <div key={i} className="aspect-[5/6]">
          <PersonGlyph filled={i < count} />
        </div>
      ))}
    </div>
  )
}
