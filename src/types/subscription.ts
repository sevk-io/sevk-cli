import type { ContactSummary } from './contact-summary'

export interface UnsubscribeResponse {
  changed: boolean
  contact: ContactSummary
}

export interface SubscribeResponse extends UnsubscribeResponse {
  audience: { id: string, name: string } | null
}
