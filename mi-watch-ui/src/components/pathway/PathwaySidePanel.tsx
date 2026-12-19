import { BookOpen, CircleDashed, FileText, SearchX, UserRound } from 'lucide-react'
import { CitationChip, SourceChip } from '@/components/common/chips'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { GuidelineSource, PathwayNode } from '@/types'

/** Details for the selected pathway node: patient data, retrieved guideline excerpts, sources. */
export function PathwaySidePanel({ node, sources }: { node: PathwayNode; sources: GuidelineSource[] }) {
  const nodeSources = node.sourceIds.map((id) => sources.find((s) => s.id === id)).filter((s): s is GuidelineSource => !!s)

  return (
    <Card className="min-h-0 gap-0 overflow-hidden py-0" aria-live="polite">
      <div className="border-b px-5 py-4">
        <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
          {node.kind === 'decision' ? 'Decision point' : node.kind === 'outcome' ? 'Branch' : node.kind === 'start' ? 'Start' : 'Pathway step'}
        </p>
        <h2 className="mt-0.5 text-lg font-semibold text-slate-900">{node.label}</h2>
        <span
          className={cn(
            'mt-2 inline-flex rounded px-1.5 py-0.5 text-xs font-semibold',
            node.onPatientPath ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-500',
          )}
        >
          {node.onPatientPath ? (node.answer ? `Mr. Shah: ${node.answer}` : 'On Mr. Shah’s path') : 'Not on Mr. Shah’s path'}
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <section aria-labelledby="ps-patient">
          <h3 id="ps-patient" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <UserRound className="size-3.5" aria-hidden /> Why Mr. Shah is here
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-700">{node.patientNote}</p>
          <SourceChip className="mt-2" />
        </section>

        <section aria-labelledby="ps-excerpt">
          <h3 id="ps-excerpt" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <FileText className="size-3.5" aria-hidden /> Guideline excerpt
          </h3>
          {node.excerpt.status === 'retrieved' && node.excerpt.quotes?.length ? (
            <div className="mt-1.5 space-y-3">
              {node.excerpt.quotes.map((q, i) => (
                <figure key={`${q.sourceId}-${q.page}-${i}`}>
                  <blockquote className="border-l-2 border-slate-300 pl-3 text-[13px] leading-relaxed whitespace-pre-line text-slate-700">“{q.text}”</blockquote>
                  <figcaption className="mt-1 flex flex-wrap items-center gap-1.5 pl-3 text-[11px] text-slate-500">
                    <CitationChip citation={{ sourceId: q.sourceId }} />
                    <span>p. {q.page}</span>
                    <span aria-hidden>·</span>
                    <span title="Cohere rerank relevance (0 to 1)">match {q.score.toFixed(2)}</span>
                  </figcaption>
                </figure>
              ))}
              <p className="text-[11px] text-slate-500">Quoted verbatim from the indexed CCS PDF. Retrieved by Cohere embed + rerank; not written by the AI.</p>
            </div>
          ) : node.excerpt.status === 'retrieved' && node.excerpt.text ? (
            <blockquote className="mt-1.5 border-l-2 border-slate-300 pl-3 text-[13px] text-slate-700">{node.excerpt.text}</blockquote>
          ) : node.excerpt.status === 'not-found' ? (
            <div className="mt-1.5 rounded-lg border border-dashed border-amber-300 bg-amber-50 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <SearchX className="size-3.5" aria-hidden /> No supporting passage found
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-amber-900">
                None of the four indexed CCS documents has a passage that matches this step closely enough to quote
                {node.excerpt.bestScore != null ? ` (best match ${node.excerpt.bestScore.toFixed(2)}, threshold 0.60)` : ''}. Review
                the step against local protocol.
              </p>
            </div>
          ) : (
            <div className="mt-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <CircleDashed className="size-3.5" aria-hidden /> Excerpt to be retrieved by Cohere
              </p>
              <div className="mt-2.5 space-y-1.5" aria-hidden>
                <div className="h-2 w-full rounded bg-slate-200" />
                <div className="h-2 w-11/12 rounded bg-slate-200" />
                <div className="h-2 w-4/5 rounded bg-slate-200" />
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500">
                Placeholder only. Guideline wording appears here after retrieval, quoted with its citation; it is never written by hand.
              </p>
            </div>
          )}
        </section>

        <section aria-labelledby="ps-sources">
          <h3 id="ps-sources" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <BookOpen className="size-3.5" aria-hidden /> Source
          </h3>
          <ul className="mt-1.5 space-y-2">
            {nodeSources.map((s) => (
              <li key={s.id} className="rounded-lg border border-slate-200 p-2.5">
                <p className="text-[13px] font-medium text-slate-800">{s.title}</p>
                <p className="text-[11px] text-slate-500">{s.publisher}</p>
                <CitationChip citation={{ sourceId: s.id }} className="mt-1.5" />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Card>
  )
}
