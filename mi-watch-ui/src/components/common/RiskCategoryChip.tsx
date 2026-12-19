import { OctagonExclamationPoint, ShieldCheck, TriangleExclamationPoint } from 'lucide-react'
import { CATEGORY_META, TONE_STYLES, type RiskTone } from '@/lib/risk'
import { cn } from '@/lib/utils'
import type { RiskCategory } from '@/types'

const ICONS: Record<RiskTone, typeof ShieldCheck> = {
  green: ShieldCheck,
  amber: TriangleExclamationPoint,
  red: OctagonExclamationPoint,
}

const SIZES = {
  sm: 'gap-1 px-2 py-0.5 text-[11px] [&>svg]:size-3',
  md: 'gap-1 px-2.5 py-0.5 text-xs [&>svg]:size-3.5',
  lg: 'gap-1.5 px-3 py-1 text-sm [&>svg]:size-4',
}

/** Category chip: colour is always paired with an icon and text. */
export function RiskCategoryChip({
  category,
  size = 'md',
  className,
}: {
  category: RiskCategory
  size?: keyof typeof SIZES
  className?: string
}) {
  const meta = CATEGORY_META[category]
  const Icon = ICONS[meta.tone]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full font-semibold ring-1 ring-inset',
        TONE_STYLES[meta.tone].chip,
        SIZES[size],
        className,
      )}
    >
      <Icon aria-hidden />
      {meta.short}
    </span>
  )
}
