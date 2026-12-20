import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { BroadcastCostEstimate } from '~/types/broadcast'

export default defineCommand({
  meta: { name: 'estimate-cost', description: 'Estimate broadcast sending cost' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const data = await withSpinner(
        { start: 'Estimating cost...' },
        () => client.get<BroadcastCostEstimate>(apiPath`/broadcasts/${args.id}/estimate-cost`)
      )

      if (isJsonOutput(args)) {
        json(data)
      } else {
        console.log()
        keyValue([
          ['Recipients', String(data.recipientCount)],
          ['Email Price', `$${data.emailPrice}`],
          ['Free Emails Available', String(data.availableFreeEmailsCount)],
          ['Free Emails to Use', String(data.freeEmailsCount)],
          ['Paid Emails', String(data.paidEmailsCount)],
          ['Estimated Cost', `$${data.estimatedCost}`],
          ['Current Balance', `$${data.currentBalance}`],
          ['Sufficient Balance', data.hasSufficientBalance ? 'Yes' : 'No'],
          ...(Number(data.shortfall) > 0 ? [['Shortfall', `$${data.shortfall}`] as [string, string]] : [])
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
