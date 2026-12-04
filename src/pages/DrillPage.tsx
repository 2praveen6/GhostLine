import { useMemo } from 'react'
import { DRILLS } from '@/engine/drills'
import { SAMPLE_SCENARIOS } from '@/scenarios'
import { useDrillStore } from '@/store/drillStore'
import { DrillPanel } from '@/components/simulation/DrillPanel'
import { btnClass, sectionClass } from '@/components/common/styles'

export function DrillPage() {
  const drillId = useDrillStore((s) => s.drillId)
  const start = useDrillStore((s) => s.startDrill)

  const cards = useMemo(
    () =>
      DRILLS.map((d) => {
        const sc = SAMPLE_SCENARIOS.find((s) => s.id === d.scenarioId)
        return { def: d, scenarioName: sc?.name ?? d.scenarioId, people: sc ? sc.build().people.length : 0 }
      }),
    [],
  )

  return (
    <div className="space-y-4">
      <p className="text-sm text-[#FBBF24]">
        Guided drills use fictional sample networks, not your project. Simulation only.
      </p>
      {drillId ? (
        <DrillPanel />
      ) : (
        <ul className="grid gap-4 md:grid-cols-3" aria-label="Available drills">
          {cards.map(({ def, scenarioName, people }) => (
            <li key={def.id} className={sectionClass}>
              <h2 className="text-lg font-semibold">{def.title}</h2>
              <p className="text-xs text-slate-400">
                {scenarioName} · {people} people
              </p>
              <p className="my-3 text-sm">{def.intro}</p>
              <button type="button" className={btnClass} onClick={() => start(def.id)}>
                Start drill
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
