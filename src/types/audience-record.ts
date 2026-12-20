export const AUDIENCE_VISIBILITIES = ['PUBLIC', 'PRIVATE'] as const

export interface Audience {
  id: string
  name: string
  description: string | null
  visibility: typeof AUDIENCE_VISIBILITIES[number]
  projectId: string
  createdAt: string
  updatedAt: string
  contactsCount: number
  subscribedContactsCount: number
  broadcastsCount: number
  topicsCount: number
  segmentsCount: number
}
