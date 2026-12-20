import { pc } from './colors'

export interface InboundRoute {
  id: string
  name: string
  pattern: string
  target: string
  priority: number
  enabled: boolean
  projectId: string
  createdAt: string
  updatedAt: string
}

const enabledLabel = (enabled: boolean): string => enabled ? pc.green('Yes') : pc.red('No')

export const inboundRouteRows = (route: InboundRoute): [string, string][] => [
  ['ID', route.id],
  ['Name', route.name],
  ['Pattern', route.pattern],
  ['Target', route.target],
  ['Priority', String(route.priority)],
  ['Enabled', enabledLabel(route.enabled)]
]

export const inboundRouteColumns = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name', shorten: true },
  { key: 'pattern', label: 'Pattern' },
  { key: 'target', label: 'Target', shorten: true },
  { key: 'priority', label: 'Priority' },
  { key: 'enabled', label: 'Enabled', format: (value: unknown) => enabledLabel(value === true) }
]
