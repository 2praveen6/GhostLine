import { useState } from 'react'
import type { ChannelType, Person } from '@/types'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { useNetworkStore, useValidation } from '@/store/networkStore'
import {
  CHANNELS,
  btnClass,
  btnDangerClass,
  inputClass,
  sectionClass,
  tdClass,
  thClass,
} from '@/components/common/styles'

export function NetworkBuilderPage() {
  const original = useNetworkStore((s) => s.original)
  const selectedScenarioId = useNetworkStore((s) => s.selectedScenarioId)
  const loadScenario = useNetworkStore((s) => s.loadScenario)
  const addPerson = useNetworkStore((s) => s.addPerson)
  const updatePerson = useNetworkStore((s) => s.updatePerson)
  const removePerson = useNetworkStore((s) => s.removePerson)
  const addConnection = useNetworkStore((s) => s.addConnection)
  const removeConnection = useNetworkStore((s) => s.removeConnection)
  const validation = useValidation()

  const [newName, setNewName] = useState('')
  const [newRole, setNewRole] = useState<Person['role']>('member')
  const [personError, setPersonError] = useState<string | null>(null)

  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [channel, setChannel] = useState<ChannelType>('Phone')
  const [isBackup, setIsBackup] = useState(false)
  const [connError, setConnError] = useState<string | null>(null)

  const nameOf = (id: string): string => original.people.find((p) => p.id === id)?.name ?? id

  return (
    <div className="space-y-6">
      <section className={sectionClass} aria-labelledby="scenario-heading">
        <h2 id="scenario-heading" className="mb-2 text-lg font-semibold">
          Scenario
        </h2>
        <label htmlFor="scenario-select" className="mr-2 text-sm">
          Sample scenario (fictional data)
        </label>
        <select
          id="scenario-select"
          className={inputClass}
          value={selectedScenarioId}
          onChange={(e) => loadScenario(e.target.value)}
        >
          {SAMPLE_SCENARIOS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <p className="mt-2 text-sm text-slate-400">
          {original.name}: {original.people.length} people, {original.connections.length}{' '}
          connections. Loading a scenario replaces your edits.
        </p>
      </section>

      <section className={sectionClass} aria-labelledby="validation-heading">
        <h2 id="validation-heading" className="mb-2 text-lg font-semibold">
          Validation
        </h2>
        {validation.valid ? (
          <p className="text-sm text-[#34D399]">No issues found.</p>
        ) : (
          <ul className="list-disc pl-5 text-sm text-[#FBBF24]">
            {validation.issues.map((i, n) => (
              <li key={`${i.code}-${i.id}-${n}`}>{i.message}</li>
            ))}
          </ul>
        )}
      </section>

      <section className={sectionClass} aria-labelledby="people-heading">
        <h2 id="people-heading" className="mb-2 text-lg font-semibold">
          People
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">People in the network</caption>
            <thead>
              <tr>
                <th scope="col" className={thClass}>ID</th>
                <th scope="col" className={thClass}>Name</th>
                <th scope="col" className={thClass}>Role</th>
                <th scope="col" className={thClass}>Available</th>
                <th scope="col" className={thClass}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {original.people.map((p) => (
                <tr key={p.id} className="border-t border-slate-700">
                  <td className={tdClass}>{p.id}</td>
                  <td className={tdClass}>
                    <input
                      aria-label={`Name of ${p.id}`}
                      className={inputClass}
                      value={p.name}
                      onChange={(e) => updatePerson(p.id, { name: e.target.value })}
                    />
                  </td>
                  <td className={tdClass}>
                    <select
                      aria-label={`Role of ${p.name}`}
                      className={inputClass}
                      value={p.role}
                      onChange={(e) =>
                        updatePerson(p.id, { role: e.target.value as Person['role'] })
                      }
                    >
                      <option value="coordinator">coordinator</option>
                      <option value="member">member</option>
                    </select>
                  </td>
                  <td className={tdClass}>
                    <input
                      type="checkbox"
                      aria-label={`${p.name} is available`}
                      checked={p.available}
                      onChange={(e) => updatePerson(p.id, { available: e.target.checked })}
                    />
                  </td>
                  <td className={tdClass}>
                    <button
                      type="button"
                      className={btnDangerClass}
                      aria-label={`Remove ${p.name}`}
                      onClick={() => removePerson(p.id)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            const err = addPerson(newName, newRole)
            setPersonError(err)
            if (!err) setNewName('')
          }}
        >
          <div>
            <label htmlFor="new-person-name" className="block text-sm">Name</label>
            <input
              id="new-person-name"
              className={inputClass}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="new-person-role" className="block text-sm">Role</label>
            <select
              id="new-person-role"
              className={inputClass}
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as Person['role'])}
            >
              <option value="member">member</option>
              <option value="coordinator">coordinator</option>
            </select>
          </div>
          <button type="submit" className={btnClass}>Add person</button>
        </form>
        {personError && (
          <p role="alert" className="mt-2 text-sm text-[#F87171]">{personError}</p>
        )}
      </section>

      <section className={sectionClass} aria-labelledby="connections-heading">
        <h2 id="connections-heading" className="mb-2 text-lg font-semibold">
          Connections
        </h2>
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Directed connections</caption>
            <thead>
              <tr>
                <th scope="col" className={thClass}>ID</th>
                <th scope="col" className={thClass}>From</th>
                <th scope="col" className={thClass}>To</th>
                <th scope="col" className={thClass}>Channel</th>
                <th scope="col" className={thClass}>Backup</th>
                <th scope="col" className={thClass}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {original.connections.map((c) => (
                <tr key={c.id} className="border-t border-slate-700">
                  <td className={tdClass}>{c.id}</td>
                  <td className={tdClass}>{nameOf(c.from)}</td>
                  <td className={tdClass}>{nameOf(c.to)}</td>
                  <td className={tdClass}>{c.channel}</td>
                  <td className={tdClass}>{c.isBackup ? 'Yes' : 'No'}</td>
                  <td className={tdClass}>
                    <button
                      type="button"
                      className={btnDangerClass}
                      aria-label={`Remove connection ${c.id} from ${nameOf(c.from)} to ${nameOf(c.to)}`}
                      onClick={() => removeConnection(c.id)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            setConnError(addConnection(from, to, channel, isBackup))
          }}
        >
          <div>
            <label htmlFor="conn-from" className="block text-sm">From</label>
            <select id="conn-from" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)}>
              <option value="">Select…</option>
              {original.people.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="conn-to" className="block text-sm">To</label>
            <select id="conn-to" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">Select…</option>
              {original.people.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="conn-channel" className="block text-sm">Channel</label>
            <select
              id="conn-channel"
              className={inputClass}
              value={channel}
              onChange={(e) => setChannel(e.target.value as ChannelType)}
            >
              {CHANNELS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <input
              id="conn-backup"
              type="checkbox"
              checked={isBackup}
              onChange={(e) => setIsBackup(e.target.checked)}
            />
            <label htmlFor="conn-backup" className="text-sm">Backup link</label>
          </div>
          <button type="submit" className={btnClass}>Add connection</button>
        </form>
        {connError && <p role="alert" className="mt-2 text-sm text-[#F87171]">{connError}</p>}
      </section>
    </div>
  )
}
