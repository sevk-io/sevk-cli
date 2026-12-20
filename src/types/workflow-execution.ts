export const EXECUTION_STATUSES = ['RUNNING', 'WAITING', 'COMPLETED', 'EXITED', 'FAILED', 'CANCELLED'] as const

export type ExecutionStatus = typeof EXECUTION_STATUSES[number]

export interface ExecutionChange {
  id: string
  status: ExecutionStatus
}

export const EXECUTION_STEP_STATUSES = ['PENDING', 'COMPLETED', 'SKIPPED', 'FAILED', 'TIMED_OUT', 'RECEIVED', 'CANCELLED'] as const

export interface WorkflowExecution {
  id: string
  workflowId: string
  workflowVersionId: string | null
  contactId: string
  contactEmail: string | null
  triggerEventId: string | null
  status: ExecutionStatus
  currentStepKey: string | null
  resumeAt: string | null
  waitEventName: string | null
  pendingEdge: string | null
  entryKey: string
  isTest: boolean
  context: Record<string, unknown>
  depth: number
  blockedReason: string | null
  blockedAt: string | null
  exitReason: string | null
  error: string | null
  startedAt: string
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ExecutionStep {
  id: string
  executionId: string
  stepKey: string
  type: string
  status: typeof EXECUTION_STEP_STATUSES[number]
  skipReason: string | null
  attemptCount: number
  startedAt: string
  completedAt: string | null
  output: unknown
  error: string | null
}

export interface WorkflowExecutionDetail extends WorkflowExecution {
  steps: ExecutionStep[]
}
