import { pc } from './colors'

export const BROADCAST_STATUSES = ['DRAFT', 'SCHEDULED', 'STARTING', 'SENDING', 'SENT', 'FAILED', 'CANCELLING', 'CANCELLED'] as const

export type BroadcastStatus = typeof BROADCAST_STATUSES[number]

const STATUS_COLORS: Record<BroadcastStatus, 'dim' | 'cyan' | 'yellow' | 'blue' | 'green' | 'red'> = {
  DRAFT: 'dim',
  SCHEDULED: 'cyan',
  STARTING: 'yellow',
  SENDING: 'blue',
  SENT: 'green',
  FAILED: 'red',
  CANCELLING: 'yellow',
  CANCELLED: 'red'
}

export const formatBroadcastStatus = (status: BroadcastStatus): string => pc[STATUS_COLORS[status] ?? 'white'](status)
