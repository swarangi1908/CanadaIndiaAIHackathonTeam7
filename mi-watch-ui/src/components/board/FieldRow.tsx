import { FileSearch, Undo2, UserPen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { ExtractedField } from '@/types'

type Props = {
  field: ExtractedField
  value: string
  edited: boolean
  invalid: boolean
  active: boolean
  pulsing: boolean
  pulseKey: number
  hovered: boolean
  onChange: (value: string) => void
  onRevert: () => void
  onSourceClick: () => void
  onHover: (keys: string[] | null) => void
}

/** One editable row of the extraction table. */
export function FieldRow({
  field,
  value,
  edited,
  invalid,
  active,
  pulsing,
  pulseKey,
  hovered,
  onChange,
  onRevert,
  onSourceClick,
  onHover,
}: Props) {
  const inputId = `field-${field.key}`
  return (
    <div
      key={pulsing ? `${field.key}-${pulseKey}` : field.key}
      data-row-key={field.key}
      onMouseEnter={() => onHover([field.key])}
      onMouseLeave={() => onHover(null)}
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] items-center gap-2 rounded-md px-2 py-1 transition-colors',
        edited && 'bg-amber-50/70',
        hovered && !active && 'bg-slate-50',
        active && 'bg-slate-100 ring-1 ring-slate-300',
        pulsing && 'animate-row-pulse',
      )}
    >
      <div className="min-w-0">
        <label htmlFor={inputId} className="block truncate text-[13px] text-slate-700" title={field.modelInput ? `Model input: ${field.modelInput}` : undefined}>
          {field.label}
        </label>
        {edited && (
          <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 text-[10px] leading-4 font-medium text-amber-900">
            <UserPen className="size-3" aria-hidden />
            Edited by clinician
          </span>
        )}
      </div>

      <div className="flex min-w-0 items-center gap-1.5">
        {field.derived ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span id={inputId} tabIndex={0} className="text-sm font-medium text-slate-900 tabular-nums underline decoration-slate-300 decoration-dotted underline-offset-4">
                {value || '—'}
              </span>
            </TooltipTrigger>
            <TooltipContent>Computed from creatinine, age and sex (CKD-EPI 2021), the same way the model does. Not editable.</TooltipContent>
          </Tooltip>
        ) : field.options ? (
          <select
            id={inputId}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="border-input h-8 w-full min-w-0 rounded-md border bg-white px-2 text-[13px] shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {field.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : (
          <Input
            id={inputId}
            value={value}
            inputMode={typeof field.value === 'number' ? 'decimal' : 'text'}
            aria-invalid={invalid || undefined}
            onChange={(e) => onChange(e.target.value)}
            className="h-8 bg-white px-2 text-[13px] tabular-nums md:text-[13px]"
          />
        )}
        {field.unit && <span className="shrink-0 text-[11px] whitespace-nowrap text-slate-500">{field.unit}</span>}
      </div>

      <div className="flex w-[52px] items-center justify-end gap-0.5">
        {edited && (
          <Button variant="ghost" size="icon-xs" onClick={onRevert} aria-label={`Revert ${field.label} to extracted value`} title="Revert to extracted value">
            <Undo2 />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onSourceClick}
          disabled={!field.evidence}
          aria-label={`Show source of ${field.label} in the note`}
          title={field.evidence ? `Source: “${field.evidence.text}”` : 'No source span'}
          className="text-slate-500 hover:text-slate-900"
        >
          <FileSearch />
        </Button>
      </div>
    </div>
  )
}
