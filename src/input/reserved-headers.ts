const RESERVED_HEADERS = new Set([
  'from',
  'sender',
  'to',
  'cc',
  'bcc',
  'reply-to',
  'subject',
  'date',
  'message-id',
  'return-path',
  'received',
  'delivered-to',
  'envelope-to',
  'mime-version',
  'dkim-signature',
  'domainkey-signature',
  'authentication-results',
  'received-spf',
  'feedback-id',
  'auto-submitted',
  'list-unsubscribe',
  'list-unsubscribe-post',
  'x-email-type',
  'x-original-message-id',
  'x-idempotency-key'
])

const RESERVED_PREFIXES = ['content-', 'resent-', 'arc-', 'x-ses-', 'x-sevk-']

export const isReservedHeader = (name: string): boolean => {
  const normalized = name.toLowerCase()

  return RESERVED_HEADERS.has(normalized) || RESERVED_PREFIXES.some(prefix => normalized.startsWith(prefix))
}
