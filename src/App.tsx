import { useState } from 'react'
import { ProjectsPage } from '@/pages/ProjectsPage'
import { NetworkBuilderPage } from '@/pages/NetworkBuilderPage'
import { GhostScanPage } from '@/pages/GhostScanPage'
import { RevivalEnginePage } from '@/pages/RevivalEnginePage'
import { LastSignalKitPage } from '@/pages/LastSignalKitPage'
import { DrillPage } from '@/pages/DrillPage'
import { CommandCenterPage } from '@/pages/CommandCenterPage'
import { AppShell } from '@/components/layout/AppShell'
import { DemoGuide } from '@/components/layout/DemoGuide'
import { PageHeader } from '@/components/common/PageHeader'
import { NAV_ITEMS } from '@/components/layout/nav'
import type { PageId } from '@/components/layout/nav'
import { useDemoStore } from '@/store/demoStore'
import { useNetworkStore } from '@/store/networkStore'

function PageBody({ page, onNavigate }: { page: PageId; onNavigate: (id: PageId) => void }) {
  switch (page) {
    case 'command':
      return <CommandCenterPage onNavigate={onNavigate} />
    case 'projects':
      return <ProjectsPage />
    case 'builder':
      return <NetworkBuilderPage />
    case 'scan':
      return <GhostScanPage />
    case 'revival':
      return <RevivalEnginePage />
    case 'kit':
      return <LastSignalKitPage />
    case 'drill':
      return <DrillPage />
  }
}

export default function App() {
  const [page, setPage] = useState<PageId>('command')
  const endDemo = (): void => {
    useNetworkStore.getState().endDemo()
    useDemoStore.getState().exit()
  }
  const navigateFromSidebar = (target: PageId): void => {
    if (useDemoStore.getState().active) endDemo()
    setPage(target)
  }
  const closeDemo = (): void => {
    endDemo()
    setPage('command')
  }
  const item = NAV_ITEMS.find((n) => n.id === page) ?? NAV_ITEMS[0]
  return (
    <AppShell
      active={page}
      onNavigate={navigateFromSidebar}
      banner={<DemoGuide onNavigate={setPage} onExit={closeDemo} />}
    >
      {page !== 'command' && <PageHeader title={item.label} subtitle={item.subtitle} />}
      <PageBody page={page} onNavigate={setPage} />
    </AppShell>
  )
}
