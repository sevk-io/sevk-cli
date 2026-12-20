import { parseEnumFlag } from './enum-flag'
import { listEntries } from './list-flag'

export const WEBHOOK_EVENT_TYPES = [
  'email.sent',
  'email.delivered',
  'email.opened',
  'email.clicked',
  'email.bounced',
  'email.complained',
  'email.rejected',
  'email.delayed',
  'email.rendering_failed',
  'contact.subscribed',
  'contact.unsubscribed',
  'broadcast.started',
  'broadcast.finished',
  'email.received',
  'workflow.execution.started',
  'workflow.execution.completed',
  'workflow.execution.exited',
  'workflow.execution.failed',
  'workflow.execution.cancelled'
] as const

export type WebhookEventType = typeof WEBHOOK_EVENT_TYPES[number]

export const parseWebhookEventList = (value: readonly string[]): WebhookEventType[] =>
  listEntries('events', value).map(event => parseEnumFlag(event, '--events', WEBHOOK_EVENT_TYPES))
