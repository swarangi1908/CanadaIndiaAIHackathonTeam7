import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import { CircleDot, GitBranch, Flag, Milestone } from 'lucide-react'
import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import type { PathwayData, PathwayNode, PathwayNodeKind } from '@/types'

type FlowNodeData = { node: PathwayNode; selected: boolean }
type FlowNode = Node<FlowNodeData, 'pathway'>

const KIND: Record<PathwayNodeKind, { label: string; icon: typeof GitBranch }> = {
  start: { label: 'Start', icon: CircleDot },
  decision: { label: 'Decision', icon: GitBranch },
  step: { label: 'Step', icon: Milestone },
  outcome: { label: 'Branch', icon: Flag },
}

const HIDDEN_HANDLE = { opacity: 0, width: 6, height: 6, minWidth: 0, minHeight: 0, border: 'none' }

function PathwayNodeView({ data }: NodeProps<FlowNode>) {
  const { node, selected } = data
  const kind = KIND[node.kind]
  const Icon = kind.icon
  return (
    <div
      className={cn(
        'w-[230px] cursor-pointer rounded-xl border bg-white px-3 py-2 shadow-sm transition-shadow hover:shadow-md',
        node.onPatientPath ? 'border-indigo-300' : 'border-dashed border-slate-300 bg-slate-50 text-slate-500',
        node.kind === 'decision' && node.onPatientPath && 'border-l-4 border-l-indigo-500',
        selected && 'ring-2 ring-indigo-500 ring-offset-2',
      )}
    >
      <Handle type="target" position={Position.Top} id="top" style={HIDDEN_HANDLE} isConnectable={false} />
      <Handle type="target" position={Position.Left} id="left" style={HIDDEN_HANDLE} isConnectable={false} />
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-[10px] font-medium tracking-wide text-slate-400 uppercase">
          <Icon className="size-3" aria-hidden />
          {kind.label}
        </span>
        {node.onPatientPath ? (
          <span className="rounded bg-indigo-50 px-1.5 py-px text-[11px] font-semibold text-indigo-700">
            Mr. Shah{node.answer ? `: ${node.answer}` : '’s path'}
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">Not on his path</span>
        )}
      </div>
      <div className={cn('mt-0.5 text-[13px] leading-snug font-semibold', node.onPatientPath ? 'text-slate-900' : 'text-slate-500')}>{node.label}</div>
      <Handle type="source" position={Position.Bottom} id="bottom" style={HIDDEN_HANDLE} isConnectable={false} />
      <Handle type="source" position={Position.Right} id="right" style={HIDDEN_HANDLE} isConnectable={false} />
    </div>
  )
}

const nodeTypes = { pathway: PathwayNodeView }

export function PathwayFlow({ data, selectedId, onSelect }: { data: PathwayData; selectedId: string; onSelect: (id: string) => void }) {
  const nodes: FlowNode[] = useMemo(
    () =>
      data.nodes.map((n) => ({
        id: n.id,
        type: 'pathway' as const,
        position: n.position,
        data: { node: n, selected: n.id === selectedId },
        ariaLabel: `${n.label}${n.onPatientPath ? ' (on Mr. Shah’s path)' : ''}`,
      })),
    [data.nodes, selectedId],
  )

  const edges: Edge[] = useMemo(
    () =>
      data.edges.map((e) => {
        const s = data.nodes.find((n) => n.id === e.source)
        const t = data.nodes.find((n) => n.id === e.target)
        const sideways = !!s && !!t && s.position.y === t.position.y
        const color = e.onPatientPath ? '#4f46e5' : '#cbd5e1'
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: sideways ? 'right' : 'bottom',
          targetHandle: sideways ? 'left' : 'top',
          type: 'smoothstep',
          animated: e.onPatientPath,
          label: e.label,
          style: { stroke: color, strokeWidth: e.onPatientPath ? 2.25 : 1.5 },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
          labelStyle: { fontSize: 11, fontWeight: 700, fill: e.onPatientPath ? '#3730a3' : '#94a3b8' },
          labelBgStyle: { fill: '#ffffff' },
          labelBgPadding: [5, 2] as [number, number],
          labelBgBorderRadius: 4,
        }
      }),
    [data.edges, data.nodes],
  )

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodeClick={(_, node) => onSelect(node.id)}
      fitView
      fitViewOptions={{ padding: 0.08 }}
      minZoom={0.4}
      maxZoom={1.6}
      nodesDraggable={false}
      nodesConnectable={false}
      edgesFocusable={false}
      zoomOnScroll={false}
      panOnScroll={false}
      preventScrolling={false}
    >
      <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#cbd5e1" />
      <Controls showInteractive={false} position="bottom-left" />
    </ReactFlow>
  )
}
