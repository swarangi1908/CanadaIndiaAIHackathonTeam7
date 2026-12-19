import { ShieldAlert } from 'lucide-react'
import { USE_MOCKS } from '@/api/client'

/** Persistent disclaimer. */
export function Footer() {
  return (
    <footer className="flex shrink-0 items-center justify-between gap-4 border-t bg-white px-5 py-2 text-xs">
      <p className="flex items-center gap-1.5 font-medium text-slate-700">
        <ShieldAlert className="size-3.5 text-slate-500" aria-hidden />
        Decision support only. Synthetic data. Not for clinical use.
      </p>
      {USE_MOCKS && <p className="hidden text-slate-400 sm:block">Static demo build · all AI and model outputs are mock snapshots</p>}
    </footer>
  )
}
