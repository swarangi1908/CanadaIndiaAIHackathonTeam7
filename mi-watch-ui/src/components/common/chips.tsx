import { BookOpen, Calculator, CircleDashed, FileText } from 'lucide-react'
import { getGuidelineSources } from '@/api/client'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useNavigation } from '@/lib/navigation'
import { useApi } from '@/lib/useApi'
import { cn } from '@/lib/utils'
import type { Citation, TabId } from '@/types'

const CHIP = 'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] leading-4 font-medium transition-colors'

/** Guideline citation. Click opens the related step in the CCS pathway. */
export function CitationChip({ citation, className }: { citation: Citation; className?: string }) {
  const { navigate } = useNavigation()
  const { data: sources } = useApi('guideline-sources', getGuidelineSources)
  const source = sources?.find((s) => s.id === citation.sourceId)
  const label = citation.label ?? source?.chip ?? citation.sourceId

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => navigate('pathway', source?.pathwayNodeId ?? null)}
          className={cn(CHIP, 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100', className)}
          aria-label={`Citation: ${source?.title ?? label}. Open in CCS pathway`}
        >
          <BookOpen className="size-3" aria-hidden />
          {label}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <p className="font-medium">{source?.title ?? label}</p>
        {source && <p className="opacity-80">{source.publisher}</p>}
        <p className="mt-1 opacity-80">Excerpt to be retrieved by Cohere. Click to open the CCS pathway.</p>
      </TooltipContent>
    </Tooltip>
  )
}

/** A claim whose source is still to be retrieved. */
export function PendingCitationChip({ className }: { className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span role="note" className={cn(CHIP, 'border-dashed border-slate-300 bg-white text-slate-500', className)}>
          <CircleDashed className="size-3" aria-hidden />
          Citation pending
        </span>
      </TooltipTrigger>
      <TooltipContent>No guideline source attached yet. Cohere retrieval will add one or remove the claim.</TooltipContent>
    </Tooltip>
  )
}

/** A claim taken from a document: by default the patient's own ED admission note. */
export function SourceChip({
  label = 'ED note',
  tooltip = 'Taken from the ED admission note (see the Board for highlighted evidence).',
  className,
}: {
  label?: string
  tooltip?: string
  className?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span role="note" className={cn(CHIP, 'border-slate-200 bg-white text-slate-600', className)}>
          <FileText className="size-3" aria-hidden />
          Source: {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

/** A claim computed by the ML model (e.g. a what-if). Optionally links to a tab. */
export function ModelSourceChip({ label = 'Model what-if', tab, className }: { label?: string; tab?: TabId; className?: string }) {
  const { navigate } = useNavigation()
  const content = (
    <>
      <Calculator className="size-3" aria-hidden />
      {label}
    </>
  )
  const cls = cn(CHIP, 'border-sky-200 bg-sky-50 text-sky-800', tab && 'hover:bg-sky-100', className)
  return tab ? (
    <button type="button" className={cls} onClick={() => navigate(tab)}>
      {content}
    </button>
  ) : (
    <span className={cls}>{content}</span>
  )
}
