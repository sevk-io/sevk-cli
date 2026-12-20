import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import {
  error,
  json,
  success
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { formatWorkflowStatus, type WorkflowStatus } from '~/output/workflow-status'
import { confirmAction } from '~/prompts/confirm'

interface Workflow {
  id: string
  status: WorkflowStatus
}

export default defineCommand({
  meta: { name: 'archive', description: 'Archive a workflow and cancel its running and waiting executions' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const path = apiPath`/workflows/${args.id}/archive`

    if (!await confirmAction(`Archive workflow ${args.id}? Its running and waiting executions are cancelled.`, args.yes)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const workflow = await withSpinner(
        { start: 'Archiving workflow...' },
        () => client.post<Workflow>(path)
      )

      if (isJsonOutput(args)) {
        json(workflow)
      } else {
        success(`Workflow archived (${formatWorkflowStatus(workflow.status)})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
