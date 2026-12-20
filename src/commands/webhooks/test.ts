import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

interface TestResult {
  success: boolean
  status: number
  statusText: string
  message: string
}

export default defineCommand({
  meta: { name: 'test', description: 'Send a test webhook' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Webhook ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        {
          start: 'Sending test webhook...',
          success: (response) => response.success ? 'Test webhook sent' : 'Test webhook failed',
          failed: response => !response.success
        },
        () => client.post<TestResult>(apiPath`/webhooks/${args.id}/test`)
      )

      if (!result.success) {
        process.exitCode = 1
      }

      if (isJsonOutput(args)) {
        json(result)
      } else {
        console.log()
        keyValue([
          ['Status', `${result.status} ${result.statusText}`.trim()],
          ['Response', result.success ? 'OK' : result.message]
        ])
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
