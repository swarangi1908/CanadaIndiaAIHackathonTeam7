import { HeartPulse } from 'lucide-react'
import { USE_MOCKS } from '@/api/client'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export function TopBar() {
  return (
    <div className="flex h-11 items-center justify-between gap-4 border-b border-slate-100 px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-7 place-items-center rounded-lg bg-slate-900 text-red-400">
          <HeartPulse className="size-4" aria-hidden />
        </span>
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="text-[15px] font-semibold tracking-tight text-slate-900">MI Watch</span>
          <span className="text-sm text-slate-500">the six-hour copilot</span>
          <span className="hidden truncate text-sm text-slate-400 italic xl:inline">
            · Catching the heart attack that doesn’t look like one, hour by hour.
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-xs">
        {!USE_MOCKS && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/30 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
                <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
                Live backend
              </span>
            </TooltipTrigger>
            <TooltipContent>
              Note extraction (Cohere) and every risk number (the validated model) come from the FastAPI backend. Parts not yet
              connected keep their AI and mock labels.
            </TooltipContent>
          </Tooltip>
        )}
        {USE_MOCKS && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="rounded-full border border-dashed border-slate-400 px-2 py-0.5 font-medium text-slate-600">
                Demo · mock data
              </span>
            </TooltipTrigger>
            <TooltipContent>
              All data comes from typed mock files via api/client.ts. No network calls are made. Switch the client to the FastAPI
              backend to go live.
            </TooltipContent>
          </Tooltip>
        )}
        <span className="hidden text-slate-500 md:inline">Canada–India AI Hackathon · Cohere + Health Data Nexus</span>
      </div>
    </div>
  )
}
