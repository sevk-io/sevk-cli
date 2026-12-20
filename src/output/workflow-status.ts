import { pc } from './colors'

export const WORKFLOW_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED'] as const

export type WorkflowStatus = typeof WORKFLOW_STATUSES[number]

const STATUS_COLORS: Record<WorkflowStatus, 'dim' | 'green' | 'yellow' | 'red'> = {
  DRAFT: 'dim',
  ACTIVE: 'green',
  PAUSED: 'yellow',
  ARCHIVED: 'red'
}

export const formatWorkflowStatus = (status: WorkflowStatus): string => pc[STATUS_COLORS[status] ?? 'white'](status)
