export interface Webhook {
  id: string
  url: string
  events: string[]
  enabled: boolean
  hasSecret: boolean
  failureCount: number
  lastFailureAt: string | null
  lastDeliveryAt: string | null
  disabledAt: string | null
  projectId: string
  createdAt: string
  updatedAt: string
}

export interface CreatedWebhook extends Webhook {
  secret: string
}

export const webhookRows = (webhook: Webhook): [string, string][] => [
  ['ID', webhook.id],
  ['URL', webhook.url],
  ['Events', webhook.events.join(', ')],
  ['Enabled', webhook.enabled ? 'Yes' : 'No']
]
