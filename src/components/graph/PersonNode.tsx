import { Handle, Position, type NodeProps } from 'reactflow'
import type { GraphStatus } from '@/types'
import type { PersonNodeData } from './flowElements'

export const STATUS_TEXT: Record<GraphStatus, string> = {
  coordinator: 'Source',
  reached: 'Reached',
  isolated: 'Isolated',
  unavailable: 'Unavailable',
}

const STATUS_ICON: Record<GraphStatus, string> = {
  coordinator: '★',
  reached: '✓',
  isolated: '!',
  unavailable: '✕',
}

const STATUS_CLASS: Record<GraphStatus, string> = {
  coordinator: 'bg-violet text-midnight border-violet-300',
  reached: 'bg-slate-700 text-slate-100 border-slate-500 ring-2 ring-[#34D399]',
  isolated: 'bg-slate-700 text-slate-100 border-slate-500 ring-2 ring-[#F87171]',
  unavailable: 'bg-gray-700 text-slate-300 border-dashed border-gray-400 opacity-80',
}

export function personNodeLabel(name: string, role: string, status: GraphStatus): string {
  return `${name}, ${role}, ${STATUS_TEXT[status].toLowerCase()}`
}

/** Presentational body. Status is supplied by the caller from engine results. */
export function PersonNodeBody({ name, role, status }: Omit<PersonNodeData, 'editable'>) {
  return (
    <div
      aria-label={personNodeLabel(name, role, status)}
      className={`rounded-lg border-2 px-2 py-1 text-xs ${STATUS_CLASS[status]}`}
    >
      <div className={`font-semibold ${status === 'unavailable' ? 'line-through' : ''}`}>{name}</div>
      <div className="flex items-center gap-1">
        <span className="rounded bg-black/30 px-1 text-[10px] uppercase">{role}</span>
        <span>
          <span aria-hidden="true">{STATUS_ICON[status]}</span> {STATUS_TEXT[status]}
        </span>
      </div>
    </div>
  )
}

export function PersonNode({ data }: NodeProps<PersonNodeData>) {
  return (
    <>
      <Handle type="target" position={Position.Top} isConnectable={data.editable} />
      <PersonNodeBody name={data.name} role={data.role} status={data.status} />
      <Handle type="source" position={Position.Bottom} isConnectable={data.editable} />
    </>
  )
}
