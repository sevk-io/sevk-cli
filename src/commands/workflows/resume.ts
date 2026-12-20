import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseEnumFlag } from '~/args/enum-flag'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { formatWorkflowStatus, type WorkflowStatus } from '~/output/workflow-status'

const PENDING_MODES = ['SEND', 'SKIP'] as const

interface Workflow {
  id: string
  status: WorkflowStatus
}

export default defineCommand({
  meta: { name: 'resume', description: 'Resume a paused workflow' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true },
    pending: { type: 'string', description: 'Sends that came due while paused: SEND or SKIP', required: true }
  },
  async run({ args }) {
    let pending: typeof PENDING_MODES[number]

    try {
      pending = parseEnumFlag(args.pending, '--pending', PENDING_MODES, { uppercase: true })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const workflow = await withSpinner(
        { start: 'Resuming workflow...' },
        () => client.post<Workflow>(apiPath`/workflows/${args.id}/resume`, { pending })
      )

      if (isJsonOutput(args)) {
        json(workflow)
      } else {
        success(`Workflow resumed (${formatWorkflowStatus(workflow.status)})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
