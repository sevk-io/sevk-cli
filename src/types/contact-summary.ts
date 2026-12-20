import type { BatchResults } from '../output/batch-results'

export interface ContactSummary {
  id: string
  email: string
  externalId: string | null
  subscribed: boolean
  createdAt: string
}

export type ContactBatchResponse = BatchResults<ContactSummary>
