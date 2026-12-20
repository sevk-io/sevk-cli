import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { formatWorkflowStatus, type WorkflowStatus } from '~/output/workflow-status'

interface Workflow {
  id: string
  status: WorkflowStatus
}

export default defineCommand({
  meta: { name: 'pause', description: 'Pause an active workflow' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const workflow = await withSpinner(
        { start: 'Pausing workflow...' },
        () => client.post<Workflow>(apiPath`/workflows/${args.id}/pause`)
      )

      if (isJsonOutput(args)) {
        json(workflow)
      } else {
        success(`Workflow paused (${formatWorkflowStatus(workflow.status)})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
