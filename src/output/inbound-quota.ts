import type { InboundAllowance } from '../types/usage'
import { pc } from './colors'

export interface InboundQuota extends InboundAllowance {
  projectId: string
  emailPrice: string
  resetAt: string
  createdAt: string
  updatedAt: string
}

const countOr = (value: number | null, absent: string): string => value === null ? pc.dim(absent) : String(value)

export const inboundQuotaRows = (quota: InboundQuota): [string, string][] => [
  ['Used (this month)', String(quota.monthlyEmailsUsed)],
  ['Remaining', countOr(quota.monthlyRemaining, 'unlimited')],
  ['Monthly limit', countOr(quota.monthlyEmailLimit, 'unlimited')],
  ['Free emails used', String(quota.freeEmails.used)],
  ['Free monthly allowance', countOr(quota.freeEmails.limit, 'no free tier')],
  ['Reset at', new Date(quota.resetAt).toLocaleString()],
  ['Paused', quota.pausedAt ? pc.red('Yes') : pc.green('No')],
  ['Paused reason', quota.pausedReason ?? '-'],
  ['Inbound price (per email)', quota.emailPrice]
]
