import { useState } from 'react'
import { useNetworkStore } from '@/store/networkStore'
import {
  btnClass,
  btnDangerClass,
  btnSecondaryClass,
  inputClass,
  sectionClass,
  tdClass,
  thClass,
} from '@/components/common/styles'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { exportFileName, exportProject, parseImport, readFileText } from '@/storage/jsonIO'
import { Badge } from '@/components/common/Badge'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusDot } from '@/components/common/StatusDot'
import { Tooltip } from '@/components/common/Tooltip'
import type { ProjectData } from '@/types'

export function ProjectsPage() {
  const id = useNetworkStore((s) => s.currentProjectId)
  const name = useNetworkStore((s) => s.currentProjectName)
  const projects = useNetworkStore((s) => s.projects)
  const persistence = useNetworkStore((s) => s.persistence)
  const original = useNetworkStore((s) => s.original)
  const failures = useNetworkStore((s) => s.failures)
  const budget = useNetworkStore((s) => s.backupBudget)
  const renameProject = useNetworkStore((s) => s.renameCurrentOrProject)
  const newProject = useNetworkStore((s) => s.newProject)
  const openProject = useNetworkStore((s) => s.openProject)
  const removeProject = useNetworkStore((s) => s.removeProject)
  const importData = useNetworkStore((s) => s.importProjectData)

  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [newScenario, setNewScenario] = useState(SAMPLE_SCENARIOS[0].id)
  const [newError, setNewError] = useState<string | null>(null)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [renameError, setRenameError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [importErrors, setImportErrors] = useState<string[]>([])
  const [pending, setPending] = useState<ProjectData | null>(null)

  const statusText =
    persistence.status === 'saving'
      ? 'Saving…'
      : persistence.status === 'error'
        ? (persistence.message ?? 'Save failed.')
        : persistence.status === 'loading'
          ? 'Loading…'
          : persistence.lastSavedAt
            ? `Saved at ${new Date(persistence.lastSavedAt).toLocaleTimeString()}`
            : 'Not saved yet'

  const statusTone =
    persistence.status === 'error'
      ? 'bad'
      : persistence.status === 'saved'
        ? 'good'
        : persistence.status === 'saving' || persistence.status === 'loading'
          ? 'warn'
          : 'neutral'

  const onSaveName = async (): Promise<void> => {
    if (!id) return
    const err = await renameProject(id, nameDraft ?? name)
    setNameError(err)
    if (!err) setNameDraft(null)
  }

  const onExport = (): void => {
    const text = exportProject({ name, network: original, failures, backupBudget: budget })
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = exportFileName(name)
    a.click()
    URL.revokeObjectURL(url)
  }

  const onFile = async (file: File | undefined): Promise<void> => {
    setPending(null)
    setImportErrors([])
    if (!file) return
    try {
      const result = parseImport(await readFileText(file))
      if (result.ok) setPending(result.data)
      else setImportErrors(result.errors)
    } catch (e) {
      setImportErrors([e instanceof Error ? e.message : 'Could not read the file.'])
    }
  }

  const onReplace = async (): Promise<void> => {
    if (!pending) return
    if (!window.confirm('Replace the current network? Unsaved changes will be lost.')) return
    const err = await importData(pending, 'replace')
    if (err) setImportErrors([err])
    else setPending(null)
  }

  const onImportNew = async (): Promise<void> => {
    if (!pending) return
    const err = await importData(pending, 'new')
    if (err) setImportErrors([err])
    else setPending(null)
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">
        Projects are stored only in this browser (IndexedDB). Nothing is uploaded.
      </p>

      <section className={sectionClass} aria-label="Current project">
        <h2 className="mb-2 text-lg font-semibold">Current project</h2>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm" htmlFor="project-name">
            Project name
          </label>
          <input
            id="project-name"
            className={inputClass}
            value={nameDraft ?? name}
            maxLength={200}
            onChange={(e) => setNameDraft(e.target.value)}
          />
          <button type="button" className={btnClass} onClick={() => void onSaveName()} disabled={!id}>
            Save name
          </button>
        </div>
        {nameError && (
          <p role="alert" className="mt-1 text-sm text-fail">
            {nameError}
          </p>
        )}
        <p
          aria-live="polite"
          className="mt-2 inline-flex items-center rounded-full border border-line bg-midnight px-3 py-1"
        >
          <StatusDot tone={statusTone} label={statusText} />
        </p>
      </section>

      <section className={sectionClass} aria-label="New project">
        <h2 className="mb-2 text-lg font-semibold">New project</h2>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void newProject(newName, newScenario).then((err) => {
              setNewError(err)
              if (!err) setNewName('')
            })
          }}
        >
          <label className="text-sm" htmlFor="new-project-name">
            Name
          </label>
          <input
            id="new-project-name"
            className={inputClass}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <label className="text-sm" htmlFor="new-project-scenario">
            Sample scenario
          </label>
          <select
            id="new-project-scenario"
            className={inputClass}
            value={newScenario}
            onChange={(e) => setNewScenario(e.target.value)}
          >
            {SAMPLE_SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button type="submit" className={btnClass}>
            Create project
          </button>
        </form>
        {newError && (
          <p role="alert" className="mt-1 text-sm text-fail">
            {newError}
          </p>
        )}
      </section>

      <section className={sectionClass} aria-label="Saved projects">
        <h2 className="mb-2 text-lg font-semibold">Saved projects</h2>
        {listError && (
          <p role="alert" className="mb-2 text-sm text-fail">
            {listError}
          </p>
        )}
        {renameError && (
          <p role="alert" className="mb-2 text-sm text-fail">
            {renameError}
          </p>
        )}
        {projects.length === 0 ? (
          <EmptyState
            title="No saved projects yet"
            text="Create a project above or import a JSON file below."
          />
        ) : (
        <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th scope="col" className={thClass}>Name</th>
              <th scope="col" className={thClass}>Last updated</th>
              <th scope="col" className={thClass}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-t border-line">
                <td className={tdClass}>
                  {renameId === p.id ? (
                    <input
                      aria-label={`New name for ${p.name}`}
                      className={inputClass}
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                    />
                  ) : (
                    <>
                      {p.name}
                      {p.id === id && (
                        <span className="ml-2">
                          <Badge color="green">Current</Badge>
                        </span>
                      )}
                    </>
                  )}
                </td>
                <td className={tdClass}>{new Date(p.updatedAt).toLocaleString()}</td>
                <td className={`${tdClass} space-x-2`}>
                  <button
                    type="button"
                    className={btnClass}
                    disabled={p.id === id}
                    aria-label={`Open ${p.name}`}
                    onClick={() => void openProject(p.id).then(setListError)}
                  >
                    Open
                  </button>
                  {renameId === p.id ? (
                    <button
                      type="button"
                      className={btnClass}
                      aria-label={`Save new name for ${p.name}`}
                      onClick={() =>
                        void renameProject(p.id, renameDraft).then((err) => {
                          setRenameError(err)
                          if (!err) setRenameId(null)
                        })
                      }
                    >
                      Save
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={btnClass}
                      aria-label={`Rename ${p.name}`}
                      onClick={() => {
                        setRenameId(p.id)
                        setRenameDraft(p.name)
                        setRenameError(null)
                      }}
                    >
                      Rename
                    </button>
                  )}
                  <button
                    type="button"
                    className={btnDangerClass}
                    aria-label={`Delete ${p.name}`}
                    onClick={() => {
                      if (window.confirm(`Delete project ${p.name}? This cannot be undone.`)) {
                        void removeProject(p.id)
                      }
                    }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        )}
      </section>

      <section className={sectionClass} aria-label="Export and import">
        <h2 className="mb-2 text-lg font-semibold">Export and import</h2>
        <p className="mb-2 text-sm text-slate-400">
          Export downloads a JSON file you can keep or share. Import accepts JSON files up to 1 MB.
        </p>
        <Tooltip text="Download the current project as a JSON file.">
          <button type="button" className={btnSecondaryClass} onClick={onExport}>
            Export current project (JSON)
          </button>
        </Tooltip>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className="text-sm" htmlFor="import-file">
            Import project file
          </label>
          <input
            id="import-file"
            type="file"
            accept=".json,application/json"
            className={inputClass}
            onChange={(e) => {
              void onFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        {importErrors.length > 0 && (
          <ul role="alert" className="mt-2 list-disc rounded-lg border border-fail bg-fail/10 p-3 pl-8 text-sm text-fail">
            {importErrors.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        )}
        {pending && (
          <div className="mt-3 text-sm">
            <p>
              Ready to import “{pending.name}”: {pending.network.people.length} people,{' '}
              {pending.network.connections.length} connections.
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" className={btnClass} onClick={() => void onReplace()}>
                Replace current network
              </button>
              <button type="button" className={btnClass} onClick={() => void onImportNew()}>
                Import as new project
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
