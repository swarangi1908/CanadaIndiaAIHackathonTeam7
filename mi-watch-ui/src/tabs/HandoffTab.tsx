import { BookOpen, ClipboardList, Copy, ListChecks, Loader2, RefreshCw, UserPen } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { getGuidelineSources, getHandoff, regenerateHandoff } from '@/api/client'
import { CitationChip, SourceChip } from '@/components/common/chips'
import { AiBadge, MockTag } from '@/components/common/markers'
import { PanelHeader } from '@/components/common/PanelHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { usePersistentState } from '@/lib/store'
import { useApi } from '@/lib/useApi'
import { cn } from '@/lib/utils'
import type { HandoffDraft, HandoffVariant, SbarKey } from '@/types'

const LETTER: Record<SbarKey, string> = { situation: 'S', background: 'B', assessment: 'A', recommendation: 'R' }

export function HandoffTab() {
  const [variant, setVariant] = usePersistentState<HandoffVariant>('handoff.variant', 'sbar')
  const [edits, setEdits] = usePersistentState<Record<string, string>>('handoff.edits', {})
  const [regenerating, setRegenerating] = useState(false)
  const { data: draft } = useApi(`handoff:${variant}`, () => getHandoff(variant))
  const { data: sources } = useApi('guideline-sources', getGuidelineSources)

  const textFor = (d: HandoffDraft, key: SbarKey) => edits[`${d.variant}.${key}`] ?? d.sections.find((s) => s.key === key)?.text ?? ''
  const editedKeys = draft ? draft.sections.filter((s) => `${draft.variant}.${s.key}` in edits && edits[`${draft.variant}.${s.key}`] !== s.text) : []

  const copy = async () => {
    if (!draft) return
    const text = [draft.title, '', ...draft.sections.flatMap((s) => [`${LETTER[s.key]}: ${s.title}`, textFor(draft, s.key), ''])].join('\n').trim()
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Copied to clipboard', { description: `${draft.title}: review before sending.` })
    } catch {
      toast.error('Could not copy', { description: 'Clipboard access was blocked by the browser.' })
    }
  }

  const regenerate = async () => {
    setRegenerating(true)
    try {
      await regenerateHandoff(variant)
      setEdits((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith(`${variant}.`))))
      toast.success('Draft regenerated', { description: 'Static demo: the same mock draft is restored and your edits are cleared.' })
    } finally {
      setRegenerating(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-[1280px] gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="gap-4">
        <PanelHeader
          icon={ClipboardList}
          title={draft?.title ?? 'Handoff'}
          subtitle={draft ? `For: ${draft.audience} · drafted by ${draft.generatedBy}` : 'Loading draft…'}
          right={
            <>
              <AiBadge tooltip="Drafted by the AI from the confirmed extraction and the model output (mock). Review and edit before sending." />
              <MockTag tooltip="Static mock draft. Regenerate will call the backend once connected." />
            </>
          }
        />
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={variant}
              onValueChange={(v) => v && setVariant(v as HandoffVariant)}
              aria-label="Draft version"
            >
              <ToggleGroupItem value="sbar" className="flex-none px-3 text-xs">
                SBAR handoff
              </ToggleGroupItem>
              <ToggleGroupItem value="cardiology" className="flex-none px-3 text-xs">
                Cardiology consult version
              </ToggleGroupItem>
            </ToggleGroup>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => void copy()} disabled={!draft}>
                <Copy aria-hidden /> Copy
              </Button>
              <Button variant="outline" size="sm" onClick={() => void regenerate()} disabled={!draft || regenerating}>
                {regenerating ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
                Regenerate
              </Button>
            </div>
          </div>

          {!draft ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
          ) : (
            <div className={cn('space-y-4 transition-opacity', regenerating && 'opacity-50')}>
              {draft.sections.map((s) => {
                const id = `sbar-${draft.variant}-${s.key}`
                const edited = editedKeys.some((e) => e.key === s.key)
                return (
                  <section key={s.key} className="grid grid-cols-[36px_minmax(0,1fr)] gap-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-slate-900 text-sm font-bold text-white" aria-hidden>
                      {LETTER[s.key]}
                    </span>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <label htmlFor={id} className="text-sm font-semibold text-slate-900">
                          {s.title}
                        </label>
                        {edited && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 text-[10px] leading-4 font-medium text-amber-900">
                            <UserPen className="size-3" aria-hidden /> Edited by clinician
                          </span>
                        )}
                      </div>
                      <Textarea
                        id={id}
                        value={textFor(draft, s.key)}
                        onChange={(e) => setEdits((prev) => ({ ...prev, [`${draft.variant}.${s.key}`]: e.target.value }))}
                        className="min-h-24 bg-white text-[13.5px] leading-relaxed md:text-[13.5px]"
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SourceChip />
                        {s.citations.map((c, i) => (
                          <CitationChip key={`${c.sourceId}-${i}`} citation={c} />
                        ))}
                      </div>
                    </div>
                  </section>
                )
              })}
            </div>
          )}
          <p className="text-xs text-slate-500">
            Suggestions use “consider” and “review” and cite their source. The clinician signs off on the final wording.
          </p>
        </CardContent>
      </Card>

      <aside className="space-y-4">
        <Card className="gap-3">
          <PanelHeader icon={ListChecks} title="Built from" />
          <CardContent>
            <ul className="space-y-1.5 text-[13px] text-slate-700">
              {(draft?.builtFrom ?? []).map((b) => (
                <li key={b} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden />
                  {b}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card className="gap-3">
          <PanelHeader icon={BookOpen} title="Guideline sources" subtitle="Excerpts pending retrieval" />
          <CardContent>
            <ul className="space-y-2.5">
              {(sources ?? []).map((s) => (
                <li key={s.id}>
                  <p className="text-[13px] font-medium text-slate-800">{s.title}</p>
                  <CitationChip citation={{ sourceId: s.id }} className="mt-1" />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}
