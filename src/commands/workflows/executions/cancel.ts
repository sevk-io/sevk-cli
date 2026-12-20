import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import {
  error,
  json,
  success
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { confirmAction } from '~/prompts/confirm'
import type { ExecutionChange } from '~/types/workflow-execution'

export default defineCommand({
  meta: { name: 'cancel', description: 'Cancel a running or waiting execution' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true },
    'execution-id': { type: 'string', description: 'Execution ID', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['execution-id'])) {
      return
    }

    const path = apiPath`/workflows/${args.id}/executions/${args['execution-id']}/cancel`

    if (!await confirmAction(`Cancel execution ${args['execution-id']}?`, args.yes)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const execution = await withSpinner(
        { start: 'Cancelling execution...' },
        () => client.post<ExecutionChange>(path)
      )

      if (isJsonOutput(args)) {
        json(execution)
      } else {
        success(`Execution cancelled (${execution.status})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
