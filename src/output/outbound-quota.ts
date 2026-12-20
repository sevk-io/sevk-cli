import type { OutboundAllowance } from '../types/usage'
import { pc } from './colors'

export interface OutboundQuota extends OutboundAllowance {
  resetAt: string
  projectId: string
  createdAt: string
  updatedAt: string
  emailPrice: string
}

const countOr = (value: number | null, absent: string): string => value === null ? pc.dim(absent) : String(value)

export const outboundQuotaRows = (quota: OutboundQuota): [string, string][] => [
  ['Used (this month)', String(quota.monthlyEmailsUsed)],
  ['Used since reset', String(quota.limitEmailsUsed)],
  ['Remaining', countOr(quota.monthlyRemaining, 'unlimited')],
  ['Effective limit', countOr(quota.effectiveMonthlyEmailLimit, 'unlimited')],
  ['User-set cap', countOr(quota.monthlyEmailLimit, 'none')],
  ['Admin ceiling', countOr(quota.adminMonthlyEmailLimit, 'none')],
  ['Free emails used', String(quota.freeEmails.used)],
  ['Free monthly allowance', countOr(quota.freeEmails.limit, 'no free tier')],
  ['Per-second rate limit', countOr(quota.rateLimit, 'none')],
  ['Reset at', new Date(quota.resetAt).toLocaleString()],
  ['Paused', quota.pausedAt ? pc.red('Yes') : pc.green('No')],
  ['Paused reason', quota.pausedReason ?? '-'],
  ['Email price', quota.emailPrice]
]
