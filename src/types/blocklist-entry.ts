export const BLOCKLIST_TYPES = ['EMAIL', 'DOMAIN', 'IP'] as const

export interface BlocklistEntry {
  id: string
  type: typeof BLOCKLIST_TYPES[number]
  value: string
  reason: string | null
  projectId: string
  createdAt: string
}
