import { DEMO_STEP_COUNT, useDemoStore } from '@/store/demoStore'
import { useNetworkStore } from '@/store/networkStore'
import { btnClass, btnSecondaryClass } from '@/components/common/styles'
import type { PageId } from './nav'

const STEPS: ReadonlyArray<{ title: string; page: PageId; text: string }> = [
  {
    title: 'Build',
    page: 'builder',
    text: 'This is a 20-person phone tree. Coordinators start the message and each person forwards it along the connections.',
  },
  {
    title: 'Break',
    page: 'scan',
    text: 'Break something. Knock out a channel and see who loses their route.',
  },
  {
    title: 'Scan',
    page: 'scan',
    text: 'Check the reachability and isolated cards: those numbers on screen show who the message no longer reaches.',
  },
  {
    title: 'Revive',
    page: 'revival',
    text: 'Look at the recommendations: backup links you already permitted, chosen within your budget. Compare the numbers on screen before and after.',
  },
  {
    title: 'Prepare',
    page: 'kit',
    text: 'Turn the plan into a printable Last Signal Kit for your team.',
  },
]

export function DemoGuide({ onNavigate }: { onNavigate: (id: PageId) => void }) {
  const active = useDemoStore((s) => s.active)
  const step = useDemoStore((s) => s.step)
  const next = useDemoStore((s) => s.next)
  const back = useDemoStore((s) => s.back)
  const exit = useDemoStore((s) => s.exit)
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
      exit()
      return
    }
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
          {step === 4 && (
            <button type="button" className={btnClass} onClick={() => window.print()}>
              Print / Save as PDF
            </button>
          )}
          <button type="button" className={btnSecondaryClass} onClick={onBack} disabled={step === 0}>
            Back
          </button>
          <button type="button" className={btnSecondaryClass} onClick={onNext}>
            {isLast ? 'Finish' : 'Next'}
          </button>
          <button type="button" className={btnSecondaryClass} onClick={exit}>
            Exit demo
          </button>
        </div>
      </div>
    </section>
  )
}
