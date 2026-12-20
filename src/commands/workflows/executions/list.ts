import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import type { PaginationRequest, PaginationResult } from '~/api/pagination'
import {
  paginationArgs,
  paginationQuery,
  rejectInvalidPagination
} from '~/api/pagination'
import { getClientOpts, globalArgs } from '~/args/args'
import { parseEnumFlag } from '~/args/enum-flag'
import { runListCommand } from '~/command/list-command'
import { pc } from '~/output/colors'
import { error } from '~/output/output'
import { table } from '~/output/table'
import { EXECUTION_STATUSES, type ExecutionStatus, type WorkflowExecution } from '~/types/workflow-execution'

const statusColor: Record<ExecutionStatus, (s: string) => string> = {
  RUNNING: pc.blue,
  WAITING: pc.yellow,
  COMPLETED: pc.green,
  EXITED: pc.dim,
  FAILED: pc.red,
  CANCELLED: pc.red
}

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'contact', label: 'Contact' },
  { key: 'status', label: 'Status', format: (v: ExecutionStatus) => (statusColor[v] ?? pc.white)(v) },
  { key: 'currentStepKey', label: 'Step', format: (v: unknown) => typeof v === 'string' && v ? v : '-' },
  { key: 'blockedReason', label: 'Blocked', shorten: true, format: (v: unknown) => typeof v === 'string' && v ? pc.yellow(v) : '-' },
  { key: 'startedAt', label: 'Started', format: (v: string) => new Date(v).toLocaleString() }
]

const rows = (items: WorkflowExecution[]) => items.map(item => ({ ...item, contact: item.contactEmail ?? item.contactId }))

export default defineCommand({
  meta: { name: 'list', description: 'List executions of a workflow' },
  args: {
    ...globalArgs,
    ...paginationArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true },
    status: { type: 'string', description: `Filter by status (${EXECUTION_STATUSES.join(', ')})` }
  },
  async run({ args, rawArgs }) {
    if (rejectInvalidPagination(args)) {
      return
    }

    let status: string | undefined

    try {
      status = parseEnumFlag(args.status, '--status', EXECUTION_STATUSES, { uppercase: true })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    const endpoint = apiPath`/workflows/${args.id}/executions`

    const buildQuery = (pagination: PaginationRequest) => {
      const q = paginationQuery(pagination)

      if (status !== undefined) {
        q.status = status
      }

      return q
    }

    await runListCommand({
      name: 'sevk workflows executions list',
      rawArgs,
      args,
      loading: 'Fetching executions...',
      fetch: pagination => client.get<PaginationResult<WorkflowExecution>>(endpoint, buildQuery(pagination)),
      render: (items) => table(rows(items), columns)
    })
  }
})
