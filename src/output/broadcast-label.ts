import { shortId } from '../prompts/select-option'
import type { Broadcast } from '../types/broadcast'
import { formatUtc } from './utc-time'

export const ALL_TARGET_LABEL = 'All subscribed contacts'

interface Named {
  id: string
  name: string
}

export type BroadcastSummary = Pick<Broadcast, 'id' | 'name' | 'subject' | 'status' | 'scheduledAt' | 'targetType' | 'audience' | 'topic' | 'segment'>

const targetRecord = (broadcast: BroadcastSummary): { kind: string, title: string, record?: Named | null } | undefined => {
  switch (broadcast.targetType) {
    case 'AUDIENCE':
      return { kind: 'audience', title: 'Audience', record: broadcast.audience }
    case 'TOPIC':
      return { kind: 'topic', title: 'Topic', record: broadcast.topic }
    case 'SEGMENT':
      return { kind: 'segment', title: 'Segment', record: broadcast.segment }
    default:
      return undefined
  }
}

export const broadcastTarget = (broadcast: BroadcastSummary): string | undefined => {
  if (broadcast.targetType === 'ALL') {
    return ALL_TARGET_LABEL
  }

  const target = targetRecord(broadcast)

  return target ? `${target.title}: ${target.record?.name ?? '(deleted)'}` : undefined
}

const targetId = (broadcast: BroadcastSummary): string | undefined => {
  const target = targetRecord(broadcast)

  return target?.record?.id ? `${target.kind} id ${shortId(target.record.id)}` : undefined
}

export const broadcastHint = (broadcast: BroadcastSummary): string =>
  [
    broadcast.status,
    broadcast.subject,
    broadcastTarget(broadcast),
    broadcast.scheduledAt ? `scheduled ${formatUtc(broadcast.scheduledAt)}` : undefined
  ].filter(Boolean).join(' · ')

export const broadcastLabel = (broadcast: BroadcastSummary): string => {
  if (!broadcast.name) {
    return broadcast.id
  }

  const target = broadcastTarget(broadcast)
  const details = [
    broadcast.subject ? `subject: ${broadcast.subject}` : undefined,
    target ? `to ${target}` : undefined,
    targetId(broadcast),
    `broadcast id ${shortId(broadcast.id)}`
  ].filter(Boolean)

  return `"${broadcast.name}" (${details.join(', ')})`
}
