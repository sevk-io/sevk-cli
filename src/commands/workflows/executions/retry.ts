import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import type { ExecutionChange } from '~/types/workflow-execution'

export default defineCommand({
  meta: { name: 'retry', description: 'Retry the failed step of an execution' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true },
    'execution-id': { type: 'string', description: 'Execution ID', required: true }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['execution-id'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const execution = await withSpinner(
        { start: 'Retrying execution...' },
        () => client.post<ExecutionChange>(apiPath`/workflows/${args.id}/executions/${args['execution-id']}/retry`)
      )

      if (isJsonOutput(args)) {
        json(execution)
      } else {
        success(`Execution retried (${execution.status})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
