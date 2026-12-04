import { DEMO_STEP_COUNT, useDemoStore } from '@/store/demoStore'
import { useNetworkStore } from '@/store/networkStore'
import { btnClass, btnSecondaryClass } from '@/components/common/styles'
import type { PageId } from './nav'

const STEPS: ReadonlyArray<{ title: string; page: PageId; text: string }> = [
  {
    title: 'Build',
    page: 'builder',
    text: 'Two coordinators start the message in this fictional 20-person network. Each person forwards it along the marked connections.',
  },
  {
    title: 'Break',
    page: 'scan',
    text: 'Simulate an SMS outage. See who loses their route when text messages stop getting through.',
  },
  {
    title: 'Scan',
    page: 'scan',
    text: 'Check the reachability score and the isolated members. Working Phone, Email and Radio links can still carry messages.',
  },
  {
    title: 'Revive',
    page: 'revival',
    text: 'Compare reachability with and without the approved backups. Try Apply recommendations, then Undo to restore the original network.',
  },
  {
    title: 'Prepare',
    page: 'kit',
    text: 'Use Print / Save as PDF for the call routes, backups and resilience results. Finish returns to your own project.',
  },
]

export function DemoGuide({ onNavigate, onExit }: { onNavigate: (id: PageId) => void; onExit: () => void }) {
  const active = useDemoStore((s) => s.active)
  const step = useDemoStore((s) => s.step)
  const next = useDemoStore((s) => s.next)
  const back = useDemoStore((s) => s.back)
  const smsFailed = useNetworkStore((s) => s.failures.failedChannels.includes('SMS'))
  const toggleChannel = useNetworkStore((s) => s.toggleChannelFailure)
  const setScenarioKeys = useNetworkStore((s) => s.setScenarioKeys)

  if (!active) return null
  const current = STEPS[step]
  const isLast = step === DEMO_STEP_COUNT - 1

  const goTo = (target: number): void => {
    const s = STEPS[target]
    if (target === 3) setScenarioKeys(['current'])
    onNavigate(s.page)
  }
  const onNext = (): void => {
    if (isLast) {
      onExit()
      return
    }
    if (step === 1 && !smsFailed) toggleChannel('SMS')
    next()
    goTo(step + 1)
  }
  const onBack = (): void => {
    back()
    goTo(Math.max(0, step - 1))
  }

  return (
    <section
      aria-label="Guided demo"
      className="no-print border-b border-violet/40 bg-surface2 px-4 py-3"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3">
        <div aria-live="polite" className="min-w-0 flex-1 text-sm">
          <p className="font-semibold text-violet">
            Step {step + 1}/{DEMO_STEP_COUNT}: {current.title}
          </p>
          <p className="text-slate-200">{current.text}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {step === 1 &&
            (smsFailed ? (
              <span className="text-xs text-warn">SMS outage is active.</span>
            ) : (
              <button type="button" className={btnClass} onClick={() => toggleChannel('SMS')}>
                Simulate SMS outage
              </button>
            ))}
          <button type="button" className={btnSecondaryClass} onClick={onBack} disabled={step === 0}>
            Back
          </button>
          <button type="button" className={btnSecondaryClass} onClick={onNext}>
            {isLast ? 'Finish' : 'Next'}
          </button>
          <button type="button" className={btnSecondaryClass} onClick={onExit}>
            Exit demo
          </button>
        </div>
      </div>
    </section>
  )
}
