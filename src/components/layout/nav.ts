export type PageId = 'command' | 'projects' | 'builder' | 'scan' | 'revival' | 'kit' | 'drill'

export interface NavItem {
  id: PageId
  label: string
  initials: string
  group: string
  subtitle: string
}

/** Ordered by the product flow: Build → Break/Scan → Revive → Prepare. */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'command', label: 'Command Center', initials: 'CC', group: 'Overview', subtitle: 'Live snapshot of your emergency communication network.' },
  { id: 'projects', label: 'Projects', initials: 'Pr', group: 'Build', subtitle: 'Save, switch, export and import networks.' },
  { id: 'builder', label: 'Network Builder', initials: 'NB', group: 'Build', subtitle: 'Define people, roles and who calls whom.' },
  { id: 'scan', label: 'Ghost Scan', initials: 'GS', group: 'Break / Scan', subtitle: 'Break channels, people or links and see who is cut off.' },
  { id: 'revival', label: 'Revival Engine', initials: 'RE', group: 'Revive', subtitle: 'Recommend backup links within your budget.' },
  { id: 'kit', label: 'Last Signal Kit', initials: 'LK', group: 'Prepare', subtitle: 'A printable emergency communication plan.' },
  { id: 'drill', label: 'Drill', initials: 'Dr', group: 'Prepare', subtitle: 'Practice scenarios with your team.' },
]

export const SIDEBAR_KEY = 'ghostline:sidebar'

export function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === 'collapsed'
  } catch {
    return false
  }
}

export function writeSidebarCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? 'collapsed' : 'expanded')
  } catch {
    /* UI preference only; ignore storage failures */
  }
}
