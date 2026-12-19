import { Calculator, Sparkles } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

/** Small "AI" sparkle shown on every AI-generated element. */
export function AiBadge({
  className,
  tooltip = 'AI-generated (Cohere, mock in this demo). Review before use.',
}: {
  className?: string
  tooltip?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="note"
          aria-label="AI-generated content"
          className={cn(
            'inline-flex shrink-0 items-center gap-0.5 rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-violet-700 uppercase ring-1 ring-violet-600/20 ring-inset',
            className,
          )}
        >
          <Sparkles className="size-3" aria-hidden />
          AI
        </span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

/** Marks numbers that come from the validated ML model, never from the AI. */
export function ModelBadge({ className, auroc = 0.864 }: { className?: string; auroc?: number }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="note"
          aria-label="Calculated by the validated ML model"
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-sky-800 uppercase ring-1 ring-sky-700/20 ring-inset',
            className,
          )}
        >
          <Calculator className="size-3" aria-hidden />
          ML model
        </span>
      </TooltipTrigger>
      <TooltipContent>
        Calculated by the validated logistic regression (validation AUROC {auroc.toFixed(3)}). The AI never estimates risk.
      </TooltipContent>
    </Tooltip>
  )
}

/** Dashed "mock" tag for values that are static placeholders in this demo. */
export function MockTag({ tooltip, className }: { tooltip: string; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="note"
          aria-label={`Mock: ${tooltip}`}
          className={cn(
            'inline-flex shrink-0 items-center rounded border border-dashed border-slate-400 px-1 text-[10px] leading-4 font-semibold tracking-wider text-slate-500 uppercase',
            className,
          )}
        >
          mock
        </span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}
