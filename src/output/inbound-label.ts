import { shortId } from '../prompts/select-option'
import type { InboundListItem } from '../types/inbound-email'
import { formatUtc } from './utc-time'

export type InboundSummary = Pick<InboundListItem, 'id' | 'from' | 'subject' | 'receivedAt'>

const received = (email: InboundSummary): string => `received ${formatUtc(email.receivedAt)}`

export const inboundHint = (email: InboundSummary): string =>
  `${email.from} · ${received(email)}`

export const inboundLabel = (email: InboundSummary): string =>
  [
    `from ${email.from}`,
    email.subject ? `"${email.subject}"` : undefined,
    received(email),
    `id ${shortId(email.id)}`
  ].filter(Boolean).join(', ')
