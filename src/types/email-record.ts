export const EMAIL_STATUSES = ['PENDING', 'SCHEDULED', 'SENT', 'DELIVERED', 'BOUNCED', 'OPENED', 'COMPLAINT', 'FAILED', 'SUPPRESSED', 'CANCELLED'] as const

export const EMAIL_TYPES = ['MARKETING', 'TRANSACTIONAL'] as const

export type EmailStatus = typeof EMAIL_STATUSES[number]

export type EmailType = typeof EMAIL_TYPES[number]

export interface EmailRecord {
  id: string
  messageId: string | null
  providerMessageId: string | null
  to: string | null
  from: string | null
  subject: string | null
  html: string | null
  text: string | null
  status: EmailStatus
  type: EmailType
  userAgent: string | null
  openedAt: string | null
  clickedAt: string | null
  unsubscribedAt: string | null
  scheduledAt: string | null
  cancelledAt: string | null
  projectId: string
  broadcastId: string | null
  broadcastVariantId: string | null
  contactId: string | null
  workflowId: string | null
  workflowExecutionId: string | null
  workflowStepKey: string | null
  createdAt: string
  updatedAt: string
}
