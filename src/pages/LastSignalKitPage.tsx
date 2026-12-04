import { useSignalKit } from '@/store/networkStore'
import { Button } from '@/components/common/Button'
import { Tooltip } from '@/components/common/Tooltip'
import { PrintView } from '@/components/common/PrintView'
import { sectionClass } from '@/components/common/styles'

export function LastSignalKitPage() {
  const kit = useSignalKit()
  return (
    <div className="space-y-4">
      <div className={`no-print ${sectionClass} flex flex-wrap items-center justify-between gap-3`}>
        <p className="max-w-2xl text-sm text-slate-300">
          A printable emergency communication plan built from your network and the scenarios selected in
          the Revival Engine. Simulation only.
        </p>
        <Tooltip text="Opens the print dialog. Choose Save as PDF to export.">
          <Button variant="primary" size="lg" onClick={() => window.print()}>
            Print / Save as PDF
          </Button>
        </Tooltip>
      </div>
      <PrintView kit={kit} />
    </div>
  )
}
