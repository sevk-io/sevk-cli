import { parseEnumFlag } from './enum-flag'
import { listEntries } from './list-flag'

const ACTIVITY_ACTIONS = [
  'REQUESTED',
  'SENT',
  'DELIVERED',
  'OPENED',
  'CLICKED',
  'BOUNCED',
  'COMPLAINT',
  'FAILED',
  'SUBSCRIBED',
  'UNSUBSCRIBED',
  'DELAYED',
  'REJECTED'
] as const

export type ActivityAction = typeof ACTIVITY_ACTIONS[number]

export const parseActivityActionList = (value: readonly string[]): ActivityAction[] =>
  listEntries('action', value).map(action => parseEnumFlag(action, '--action', ACTIVITY_ACTIONS, { uppercase: true }))
