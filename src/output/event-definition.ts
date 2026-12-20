export const EVENT_DATA_TYPES = ['STRING', 'NUMBER', 'BOOLEAN', 'DATE'] as const

export type EventDataType = (typeof EVENT_DATA_TYPES)[number]

export type EventSchema = Record<string, EventDataType>

export interface EventDefinition {
  name: string
  schema: EventSchema | null
  dataKeys: string[]
  lastSeenAt: string | null
  createdAt: string
}

const schemaText = (schema: EventSchema | null): string => schema === null
  ? '-'
  : Object.entries(schema).map(([key, type]) => `${key}: ${type}`).join(', ') || '{}'

export const eventDefinitionColumns = [
  { key: 'name', label: 'Name' },
  { key: 'schema', label: 'Schema', format: (v: unknown) => schemaText(v as EventSchema | null) },
  { key: 'dataKeys', label: 'Data Keys', format: (v: unknown) => (v as string[]).join(', ') || '-' },
  { key: 'lastSeenAt', label: 'Last Seen', format: (v: unknown) => typeof v === 'string' ? new Date(v).toLocaleString() : '-' }
]

export const eventDefinitionPairs = (definition: EventDefinition): [string, string][] => [
  ['Name', definition.name],
  ['Schema', schemaText(definition.schema)],
  ['Data Keys', definition.dataKeys.join(', ') || '-'],
  ['Last Seen', definition.lastSeenAt ? new Date(definition.lastSeenAt).toLocaleString() : '-'],
  ['Created', new Date(definition.createdAt).toLocaleString()]
]
