import type { BroadcastStatus } from '../output/broadcast-status'
import type { EmailStatus } from './email-record'

export const INBOUND_STATUSES = ['RECEIVED', 'PROCESSED', 'BOUNCED', 'BLOCKED', 'FAILED'] as const

export interface InboundAttachment {
  id: string
  createdAt: string
  filename: string
  contentType: string
  contentId: string | null
  size: number
}

export interface InboundReplyToEmailSummary {
  id: string
  subject: string | null
  to: string | null
}

export interface InboundReplyToEmail extends InboundReplyToEmailSummary {
  createdAt: string
  status: EmailStatus
  contactId: string | null
  messageId: string | null
  from: string | null
  broadcastId: string | null
}

export interface InboundReplyToBroadcastSummary {
  id: string
  name: string
}

export interface InboundReplyToBroadcast extends InboundReplyToBroadcastSummary {
  createdAt: string
  subject: string
  status: BroadcastStatus
}

export interface InboundListItem {
  id: string
  messageId: string | null
  from: string
  to: string
  subject: string | null
  status: typeof INBOUND_STATUSES[number]
  isSpam: boolean
  isVirus: boolean
  spamScore: number | null
  rawSize: number
  domainId: string | null
  replyToEmailId: string | null
  replyToBroadcastId: string | null
  receivedAt: string
  createdAt: string
  replyToEmail: InboundReplyToEmailSummary | null
  replyToBroadcast: InboundReplyToBroadcastSummary | null
}

export interface InboundEmail extends Omit<InboundListItem, 'replyToEmail' | 'replyToBroadcast'> {
  updatedAt: string
  projectId: string
  inReplyTo: string | null
  references: string[]
  cc: string[]
  text: string | null
  html: string | null
  headers: unknown
  processedAt: string | null
  replyToEmail: InboundReplyToEmail | null
  replyToBroadcast: InboundReplyToBroadcast | null
  attachments: InboundAttachment[]
}

export interface InboundAttachmentDownload {
  url: string
  filename: string
  contentType: string
}
