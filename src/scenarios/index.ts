import type { ChannelType, Connection, Network, Person } from '@/types'

// Deterministic, fictional sample networks. No randomness, dates or uuids.

type Edge = [from: number, to: number, channel: ChannelType, isBackup?: boolean]

export const DEMO_SCENARIO_ID = 'college-department'

const MEMBER_LABELS = ['Teacher', 'Parent', 'Staff'] as const

const pid = (n: number): string => `p${String(n).padStart(2, '0')}`

function buildNetwork(
  id: string,
  name: string,
  count: number,
  coordinators: number[],
  edges: Edge[],
): Network {
  const people: Person[] = []
  let coordSeq = 0
  for (let n = 1; n <= count; n++) {
    const isCoord = coordinators.includes(n)
    const label = isCoord
      ? `Coordinator ${++coordSeq}`
      : `${MEMBER_LABELS[n % MEMBER_LABELS.length]} ${n}`
    const i = n - 1
    people.push({
      id: pid(n),
      name: label,
      role: isCoord ? 'coordinator' : 'member',
      available: true,
      position: { x: (i % 8) * 160, y: Math.floor(i / 8) * 140 },
    })
  }
  const connections: Connection[] = edges.map(([from, to, channel, isBackup], i) => ({
    id: `c${String(i + 1).padStart(3, '0')}`,
    from: pid(from),
    to: pid(to),
    channel,
    isBackup: isBackup === true,
  }))
  return { id, name, people, connections }
}

/** 10 people, one coordinator, simple tree over Phone and SMS. */
export function makeSmallSchool(): Network {
  const tree: Array<[number, number]> = [
    [1, 2], [1, 3], [2, 4], [2, 5], [3, 6], [3, 7], [4, 8], [5, 9], [6, 10],
  ]
  const edges: Edge[] = tree.map(([f, t], i) => [f, t, i % 2 === 0 ? 'Phone' : 'SMS'])
  edges.push([7, 10, 'SMS', true], [8, 9, 'Phone', true])
  return buildNetwork('small-school', 'Small School Phone Tree', 10, [1], edges)
}

/** 20 people, two coordinators, two branches joined by a cross link. */
export function makeCollegeDepartment(): Network {
  const channels: ChannelType[] = ['Phone', 'SMS', 'Email']
  const tree: Array<[number, number]> = [
    // Branch A (coordinator p01)
    [1, 3], [1, 4], [1, 5], [3, 6], [3, 7], [4, 8], [4, 9], [5, 10],
    // Branch B (coordinator p02)
    [2, 11], [2, 12], [2, 13], [11, 14], [11, 15], [12, 16], [12, 17],
    [13, 18], [13, 19], [19, 20],
  ]
  const edges: Edge[] = tree.map(([f, t], i) => [f, t, channels[i % 3]])
  edges.push([1, 2, 'Email']) // cross link
  // These routes stay available during the guided SMS outage and restore parts of both branches.
  edges.push([5, 4, 'Radio', true], [17, 13, 'Radio', true], [5, 19, 'Email', true])
  return buildNetwork(DEMO_SCENARIO_ID, 'College Department Cascade', 20, [1, 2], edges)
}

/** 40 people, three coordinators, three clusters linked by Radio links. */
export function makeDistrictNetwork(): Network {
  const channels: ChannelType[] = ['Phone', 'SMS', 'Email']
  const clusters: number[][] = [
    Array.from({ length: 13 }, (_, i) => 1 + i), // p01-p13
    Array.from({ length: 13 }, (_, i) => 14 + i), // p14-p26
    Array.from({ length: 14 }, (_, i) => 27 + i), // p27-p40
  ]
  const edges: Edge[] = []
  for (const ids of clusters) {
    for (let k = 0; k < ids.length; k++) {
      for (const child of [2 * k + 1, 2 * k + 2]) {
        if (child < ids.length) edges.push([ids[k], ids[child], channels[k % 3]])
      }
    }
  }
  // Radio links p05->p14 and p20->p27 point at coordinators (p14, p27), which are\n  // already message sources, so they add no reach. Clusters are otherwise independent.
  edges.push([5, 14, 'Radio'], [20, 27, 'Radio'])
  // Backup candidates.
  edges.push([9, 16, 'Radio', true], [22, 30, 'Radio', true], [40, 13, 'SMS', true])
  return buildNetwork('district-mutual-aid', 'District Mutual Aid', 40, [1, 14, 27], edges)
}

export const SAMPLE_SCENARIOS: ReadonlyArray<{
  id: string
  name: string
  description: string
  build: () => Network
}> = [
  {
    id: 'small-school',
    name: 'Small School Phone Tree',
    description: '10 people, one coordinator, a simple phone and SMS tree.',
    build: makeSmallSchool,
  },
  {
    id: DEMO_SCENARIO_ID,
    name: 'College Department Cascade',
    description: '20 people, two coordinators, two branches with a cross link.',
    build: makeCollegeDepartment,
  },
  {
    id: 'district-mutual-aid',
    name: 'District Mutual Aid',
    description: '40 people, three coordinators, three clusters linked by Radio.',
    build: makeDistrictNetwork,
  },
]
