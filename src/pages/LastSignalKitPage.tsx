import { useSignalKit } from '@/store/networkStore'
import { btnClass } from '@/components/common/styles'
import { PrintView } from '@/components/common/PrintView'

export function LastSignalKitPage() {
  const kit = useSignalKit()
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Last Signal Kit</h2>
          <p className="text-sm text-slate-400">
            A printable emergency communication plan built from your network and the scenarios selected in
            the Revival Engine. Simulation only.
          </p>
        </div>
        <button type="button" className={btnClass} onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>
      <PrintView kit={kit} />
    </div>
  )
}
