export const UNSUBSCRIBE_SOURCES = ['USER', 'API', 'ADMIN', 'BOUNCE', 'COMPLAINT'] as const

export interface Contact {
  id: string
  email: string
  externalId: string | null
  subscribed: boolean
  data: Record<string, unknown> | null
  unsubscribedAt: string | null
  unsubscribedBy: typeof UNSUBSCRIBE_SOURCES[number] | null
  resubscriptionLocked: boolean
  bounceCount: number
  lastBouncedAt: string | null
  lastEventAt: string | null
  projectId: string
  createdAt: string
  updatedAt: string
}
