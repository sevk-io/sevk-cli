import type { ActivityAction } from '../args/activity-action'

export const ACTIVITY_EVENT_TYPES = ['EMAIL', 'SUBSCRIPTION'] as const

export type ActivityEventType = typeof ACTIVITY_EVENT_TYPES[number]

export interface ActivityItem {
  id: string
  eventType: ActivityEventType
  action: ActivityAction
  description: string | null
  contact: { id: string, email: string | null } | null
  email: { id: string, subject: string | null, to: string | null } | null
  broadcast: { id: string, name: string | null } | null
  link: string | null
  userAgent: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
}
