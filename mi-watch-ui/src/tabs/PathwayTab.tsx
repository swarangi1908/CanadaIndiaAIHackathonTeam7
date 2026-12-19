import { Route } from 'lucide-react'
import { useEffect } from 'react'
import { getPathway } from '@/api/client'
import { PanelHeader } from '@/components/common/PanelHeader'
import { PathwayFlow } from '@/components/pathway/PathwayFlow'
import { PathwaySidePanel } from '@/components/pathway/PathwaySidePanel'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useNavigation } from '@/lib/navigation'
import { usePersistentState } from '@/lib/store'
import { useApi } from '@/lib/useApi'

export function PathwayTab() {
  const { data } = useApi('pathway', getPathway)
  const { focus } = useNavigation()
  const [selectedId, setSelectedId] = usePersistentState('pathway.selected', 'nstemi')

  // Citation chips elsewhere link here with a node to open (#pathway/<node>).
  useEffect(() => {
    if (focus && data?.nodes.some((n) => n.id === focus)) setSelectedId(focus)
  }, [focus, data, setSelectedId])

  if (!data) {
    return (
      <div className="grid gap-4 p-4 lg:h-full lg:grid-cols-[minmax(0,1fr)_380px]" aria-busy="true">
        <Skeleton className="h-[560px] rounded-xl lg:h-full" />
        <Skeleton className="h-[560px] rounded-xl lg:h-full" />
      </div>
    )
  }

  const selected = data.nodes.find((n) => n.id === selectedId) ?? data.nodes[0]

  return (
    <div className="grid gap-4 p-4 lg:h-full lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="min-h-[600px] gap-0 overflow-hidden py-0 lg:min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b py-3 pr-5">
          <PanelHeader icon={Route} title="CCS pathway: suspected ACS" subtitle="Click a step for guideline sources" />
          <ul className="flex items-center gap-4 text-[11px] text-slate-600" aria-label="Legend">
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-5 rounded bg-indigo-600" aria-hidden /> Mr. Shah’s path
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-5 rounded bg-slate-300" aria-hidden /> Other branches
            </li>
          </ul>
        </div>
        <div className="relative min-h-[520px] flex-1">
          <div className="absolute inset-0">
            <PathwayFlow data={data} selectedId={selected.id} onSelect={setSelectedId} />
          </div>
        </div>
      </Card>
      <PathwaySidePanel node={selected} sources={data.sources} />
    </div>
  )
}
