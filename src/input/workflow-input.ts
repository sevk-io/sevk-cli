import { isJsonObject } from './json-input'

const WORKFLOW_TRIGGER_TYPES = ['EVENT', 'SEGMENT', 'DATE', 'CONTACT_UPDATED'] as const

export interface WorkflowTrigger {
  type: (typeof WORKFLOW_TRIGGER_TYPES)[number]
}

export const isWorkflowTrigger = (value: unknown): value is WorkflowTrigger =>
  isJsonObject(value) && WORKFLOW_TRIGGER_TYPES.some(type => type === value.type)
