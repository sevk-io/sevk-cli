import type { AB_TEST_METRICS } from '../input/ab-test'
import type { BroadcastStatus } from '../output/broadcast-status'
import type { EmailType } from './email-record'

export const BROADCAST_STYLES = ['HTML', 'MARKUP'] as const

export const BROADCAST_TARGET_TYPES = ['ALL', 'AUDIENCE', 'SEGMENT', 'TOPIC'] as const

export const BROADCAST_EMAIL_STATUSES = ['PENDING', 'SENT', 'DELIVERED', 'BOUNCED', 'OPENED', 'COMPLAINT', 'FAILED', 'SUPPRESSED'] as const

export const AB_TEST_STATUSES = ['SCHEDULED', 'TESTING', 'EVALUATING', 'ROLLING_OUT', 'COMPLETED', 'FAILED'] as const

interface ContactListReference {
  id: string
  name: string
  contactsCount: number
  subscribedContactsCount: number
  broadcastsCount: number
}

export interface BroadcastAudience extends ContactListReference {
  topicsCount: number
  segmentsCount: number
}

export type BroadcastTopic = ContactListReference

export interface BroadcastSegment {
  id: string
  name: string
}

export interface BroadcastDomain {
  id: string
  domain: string
  senderName: string | null
  verified: boolean
}

interface BroadcastCounters {
  recipientCount: number
  sentCount: number
  failedCount: number
  deliveredCount: number
  openedCount: number
  clickedCount: number
  bouncedCount: number
  complainedCount: number
  unsubscribedCount: number
}

export interface Broadcast extends BroadcastCounters {
  id: string
  name: string
  subject: string
  body: string
  email: string | null
  senderName: string | null
  replyTo: string | null
  replyToInbound: boolean
  status: BroadcastStatus
  deliveredAt: string | null
  scheduledAt: string | null
  sentAt: string | null
  completedAt: string | null
  includeListUnsubscribeHeader: boolean
  openTracking: boolean | null
  clickTracking: boolean | null
  style: typeof BROADCAST_STYLES[number]
  projectId: string
  targetType: typeof BROADCAST_TARGET_TYPES[number]
  audienceId: string | null
  topicId: string | null
  segmentId: string | null
  domainId: string | null
  createdAt: string
  updatedAt: string
  estimatedCost: string | null
  actualCost: string | null
  audience: BroadcastAudience | null
  topic: BroadcastTopic | null
  segment: BroadcastSegment | null
  domain: BroadcastDomain | null
}

export interface BroadcastVariantRecord extends BroadcastCounters {
  id: string
  broadcastId: string
  label: string
  subject: string | null
  body: string | null
  senderName: string | null
  isWinner: boolean
  createdAt: string
  updatedAt: string
}

export interface BroadcastAbTest {
  id: string
  broadcastId: string
  testPercent: number
  evalAfterMinutes: number
  scheduledEvalAt: string | null
  winnerMetric: typeof AB_TEST_METRICS[number]
  winnerVariantId: string | null
  evaluatedAt: string | null
  status: typeof AB_TEST_STATUSES[number]
  createdAt: string
  updatedAt: string
}

export interface BroadcastDetail extends Broadcast {
  variants: BroadcastVariantRecord[]
  abTest: BroadcastAbTest | null
}

export type ActiveBroadcast = Pick<Broadcast, 'id' | 'name' | 'status' | 'sentCount' | 'failedCount' | 'recipientCount' | 'scheduledAt'> & {
  abTest: Pick<BroadcastAbTest, 'status' | 'scheduledEvalAt' | 'testPercent'> | null
}

export interface BroadcastProgress {
  id: string
  name: string
  status: BroadcastStatus
  recipientCount: number
  sentCount: number
  failedCount: number
  pendingCount: number
  createdAt: string
  sentAt: string | null
  completedAt: string | null
  scheduledAt: string | null
  step?: string
  stepLabel?: string
  stepIndex?: number
  stepCount?: number
  stepProgress?: number
  warning?: { type: 'FAILED_EMAILS', message: string, failedCount: number }
  progress?: {
    percentage: number
    sentCount: number
    recipientCount: number
    pendingCount: number
    estimatedTimeRemainingMs: number | null
  }
  schedule?: {
    scheduledAt: string | null
    timeUntilSendMs: number
    isPastDue: boolean
  }
  completion?: { completedAt: string | null, sentCount: number, successRate: number }
}

export interface BroadcastEmail {
  id: string
  messageId: string | null
  to: string
  subject: string
  status: typeof BROADCAST_EMAIL_STATUSES[number]
  type: EmailType
  openedAt: string | null
  clickedAt: string | null
  unsubscribedAt: string | null
  createdAt: string
  contact: { id: string | null, email: string }
}

export interface BroadcastTestResult {
  testEmailCount: number
  message: string
}

export interface BroadcastCostEstimate {
  estimatedCost: string
  emailPrice: string
  recipientCount: number
  currentBalance: string
  hasSufficientBalance: boolean
  shortfall: string
  availableFreeEmailsCount: number
  freeEmailsCount: number
  paidEmailsCount: number
}
