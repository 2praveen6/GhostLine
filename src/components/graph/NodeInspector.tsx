import type { Connection, Person } from '@/types'
import { btnDangerClass, btnSecondaryClass, inputClass } from '@/components/common/styles'

interface NodeInspectorProps {
  person: Person
  connections: readonly Connection[]
  nameOf: (id: string) => string
  onUpdate: (id: string, patch: Partial<Pick<Person, 'name' | 'role' | 'available'>>) => void
  onRemove: (id: string) => void
  onClose: () => void
}

export function NodeInspector({
  person,
  connections,
  nameOf,
  onUpdate,
  onRemove,
  onClose,
}: NodeInspectorProps) {
  const outgoing = connections.filter((c) => c.from === person.id)
  const incoming = connections.filter((c) => c.to === person.id)

  const describe = (c: Connection, otherId: string) =>
    `${nameOf(otherId)} (${c.channel}${c.isBackup ? ', backup' : ''})`

  return (
    <aside
      aria-label={`Inspector for ${person.name}`}
      className="mt-3 rounded border border-slate-700 p-3 text-sm"
    >
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">Selected: {person.name}</h3>
        <button type="button" className={btnSecondaryClass} onClick={onClose}>
          Close
        </button>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="inspector-name" className="block text-xs">Name</label>
          <input
            id="inspector-name"
            className={inputClass}
            value={person.name}
            onChange={(e) => onUpdate(person.id, { name: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="inspector-role" className="block text-xs">Role</label>
          <select
            id="inspector-role"
            className={inputClass}
            value={person.role}
            onChange={(e) => onUpdate(person.id, { role: e.target.value as Person['role'] })}
          >
            <option value="coordinator">coordinator</option>
            <option value="member">member</option>
          </select>
        </div>
        <div className="flex items-center gap-1">
          <input
            id="inspector-available"
            type="checkbox"
            checked={person.available}
            onChange={(e) => onUpdate(person.id, { available: e.target.checked })}
          />
          <label htmlFor="inspector-available" className="text-xs">Available</label>
        </div>
        <button
          type="button"
          className={btnDangerClass}
          onClick={() => {
            if (window.confirm(`Delete ${person.name} and their connections?`)) onRemove(person.id)
          }}
        >
          Delete person
        </button>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div>
          <h4 className="text-xs font-semibold text-slate-300">Outgoing ({outgoing.length})</h4>
          <ul className="list-disc pl-5">
            {outgoing.map((c) => (
              <li key={c.id}>To {describe(c, c.to)}</li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold text-slate-300">Incoming ({incoming.length})</h4>
          <ul className="list-disc pl-5">
            {incoming.map((c) => (
              <li key={c.id}>From {describe(c, c.from)}</li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  )
}
