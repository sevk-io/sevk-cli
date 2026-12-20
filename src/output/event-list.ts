export interface EventOutcome {
  workflowId: string
  workflowName: string | null
  executionId: string | null
  outcome: string
}

export interface EventItem {
  id: string
  name: string
  contactId: string
  contactEmail: string | null
  data: Record<string, unknown>
  source: 'API' | 'SYSTEM'
  backfill: boolean
  depth: number
  outcomes: EventOutcome[] | null
  occurredAt: string
  dispatchedAt: string | null
  createdAt: string
}

export const eventFilterArgs = {
  name: { type: 'string' as const, description: 'Filter by event name' },
  from: { type: 'string' as const, description: 'Only events that occurred at or after this RFC 3339 time' },
  to: { type: 'string' as const, description: 'Only events that occurred at or before this RFC 3339 time' }
} as const

export const eventFilterQuery = (args: { name?: string, from?: string, to?: string }) => {
  const query: Record<string, string> = {}

  if (args.name !== undefined) {
    query.name = args.name
  }

  if (args.from !== undefined) {
    query.from = args.from
  }

  if (args.to !== undefined) {
    query.to = args.to
  }

  return query
}

export const eventColumns = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'contact', label: 'Contact' },
  { key: 'source', label: 'Source' },
  { key: 'occurredAt', label: 'Occurred', format: (v: unknown) => new Date(String(v)).toLocaleString() }
]

export const eventRows = (items: EventItem[]) => items.map(item => ({ ...item, contact: item.contactEmail ?? item.contactId }))

export const outcomeLine = (outcome: EventOutcome): [string, string] => [
  outcome.workflowName === null ? `Workflow ${outcome.workflowId}` : `Workflow ${outcome.workflowName} (${outcome.workflowId})`,
  outcome.executionId ? `${outcome.outcome} (${outcome.executionId})` : outcome.outcome
]
