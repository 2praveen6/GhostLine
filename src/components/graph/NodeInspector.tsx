import React from 'react'
import type { GraphNode } from '@/types'
import { useGraphStore } from '@/store/graphStore'
import { Panel } from '@/components/common/Panel'
import { Button } from '@/components/common/Button'
import { Badge } from '@/components/common/Badge'

interface NodeInspectorProps {
  node: GraphNode
  onClose: () => void
}

export function NodeInspector({ node, onClose }: NodeInspectorProps) {
  const { patchNode, deleteNode } = useGraphStore()

  return (
    <Panel title="Node Inspector" className="w-72">
      <div className="space-y-3 text-sm text-slate-300">
        <div>
          <span className="text-slate-500 text-xs uppercase tracking-wide">ID</span>
          <p className="font-mono text-xs mt-0.5 truncate">{node.id}</p>
        </div>
        <div>
          <label className="text-slate-500 text-xs uppercase tracking-wide">Label</label>
          <input
            className="mt-1 w-full bg-slate-700 rounded px-2 py-1 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            value={node.label}
            onChange={(e) => patchNode(node.id, { label: e.target.value })}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-500 text-xs uppercase tracking-wide">Status</span>
          <Badge color={node.failed ? 'red' : 'green'}>{node.failed ? 'Failed' : 'Active'}</Badge>
          <Button
            size="sm"
            variant={node.failed ? 'secondary' : 'danger'}
            onClick={() => patchNode(node.id, { failed: !node.failed })}
          >
            {node.failed ? 'Restore' : 'Fail'}
          </Button>
        </div>
        <div className="flex gap-2 pt-2 border-t border-slate-700">
          <Button size="sm" variant="danger" onClick={() => { deleteNode(node.id); onClose() }}>
            Delete
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Panel>
  )
}
