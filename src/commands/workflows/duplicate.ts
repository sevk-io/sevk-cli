import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { type WorkflowStatus } from '~/output/workflow-status'

interface Workflow {
  id: string
  name: string
  status: WorkflowStatus
}

export default defineCommand({
  meta: { name: 'duplicate', description: 'Copy a workflow into a new draft' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID to duplicate', required: true },
    name: { type: 'string', description: 'Name of the copy (defaults to the source name with " (copy)")' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['name'])) {
      return
    }

    const client = await createClient(getClientOpts(args))
    const body = args.name === undefined ? undefined : { name: args.name }

    try {
      const workflow = await withSpinner(
        { start: 'Duplicating workflow...' },
        () => client.post<Workflow>(apiPath`/workflows/${args.id}/duplicate`, body)
      )

      if (isJsonOutput(args)) {
        json(workflow)
      } else {
        success(`Workflow duplicated (${workflow.id})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
