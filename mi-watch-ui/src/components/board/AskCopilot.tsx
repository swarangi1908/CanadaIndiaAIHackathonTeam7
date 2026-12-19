import { ArrowRight, Loader2, MessageSquareText, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { askCopilot, getCopilotSuggestions, USE_MOCKS } from '@/api/client'
import { CitationChip, PendingCitationChip, SourceChip } from '@/components/common/chips'
import { AiBadge } from '@/components/common/markers'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useNavigation } from '@/lib/navigation'
import { usePersistentState } from '@/lib/store'
import { useApi } from '@/lib/useApi'
import type { CopilotAnswer } from '@/types'

/** Secondary "Ask copilot" box: suggestion chips; canned answers in mock mode, grounded Cohere answers in live mode. */
export function AskCopilot() {
  const { navigate } = useNavigation()
  const { data: suggestions } = useApi('copilot-suggestions', getCopilotSuggestions)
  const [answer, setAnswer] = usePersistentState<CopilotAnswer | null>('board.copilotAnswer', null)
  const [pending, setPending] = useState<string | null>(null)
  const [text, setText] = useState('')

  const ask = async (question: string, suggestionId?: string) => {
    setPending(question)
    try {
      setAnswer(await askCopilot(question, suggestionId))
    } catch (e) {
      toast.error('Copilot could not answer', { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setPending(null)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const q = text.trim()
    if (!q) return
    const match = suggestions?.find((s) => s.question.toLowerCase() === q.toLowerCase())
    setText('')
    void ask(q, match?.id)
  }

  return (
    <Card className="gap-3 py-4">
      <div className="flex items-center gap-2 px-4">
        <MessageSquareText className="size-4 text-slate-500" aria-hidden />
        <h2 className="text-[13px] font-semibold text-slate-900">Ask copilot</h2>
        <AiBadge />
        <span
          className="ml-auto text-[11px] whitespace-nowrap text-slate-400"
          title={USE_MOCKS ? undefined : 'Answers cite the confirmed record, the validated model output and retrieved CCS passages.'}
        >
          {USE_MOCKS ? 'Static demo answers' : 'Record · model · CCS'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 px-4">
        {suggestions?.map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={!!pending}
            onClick={() => void ask(s.question, s.id)}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
          >
            {s.question}
          </button>
        ))}
      </div>

      {(pending || answer) && (
        <div className="mx-4 rounded-lg border border-violet-100 bg-violet-50/40 p-3" aria-live="polite">
          <p className="text-xs font-medium text-slate-500">{pending ?? answer?.question}</p>
          {pending ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-slate-500">
              <Loader2 className="size-3.5 animate-spin" aria-hidden /> Thinking…
            </p>
          ) : (
            answer && (
              <>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-800">{answer.answer}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {answer.usedPatientRecord && (
                    <SourceChip label="Record + model" tooltip="Cites the confirmed patient record and the validated model's output." />
                  )}
                  {answer.citations.map((c, i) => (
                    <CitationChip key={`${c.sourceId}-${i}`} citation={c} />
                  ))}
                  {answer.citationPending && <PendingCitationChip />}
                  {answer.link && (
                    <Button variant="link" size="xs" className="h-6 px-1 text-slate-700" onClick={() => navigate(answer.link!.tab, answer.link!.focus ?? null)}>
                      {answer.link.label}
                      <ArrowRight aria-hidden />
                    </Button>
                  )}
                </div>
                {!!answer.quotes?.length && (
                  <details className="mt-2 text-[12px] text-slate-600">
                    <summary className="cursor-pointer text-[11px] font-medium text-slate-500 hover:text-slate-700">
                      Quoted CCS passages ({answer.quotes.length})
                    </summary>
                    <div className="mt-1.5 space-y-2">
                      {answer.quotes.map((q, i) => (
                        <figure key={`${q.sourceId}-${q.page}-${i}`}>
                          <blockquote className="border-l-2 border-violet-200 pl-2.5 leading-relaxed whitespace-pre-line">“{q.text}”</blockquote>
                          <figcaption className="mt-0.5 pl-2.5 text-[11px] text-slate-500">
                            <CitationChip citation={{ sourceId: q.sourceId }} /> p. {q.page}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </details>
                )}
              </>
            )
          )}
        </div>
      )}

      <form onSubmit={onSubmit} className="flex gap-2 px-4">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask copilot…" aria-label="Ask copilot a question" className="h-8 bg-white text-[13px] md:text-[13px]" />
        <Button type="submit" size="icon-sm" aria-label="Send question" disabled={!text.trim() || !!pending}>
          <Send aria-hidden />
        </Button>
      </form>
    </Card>
  )
}
