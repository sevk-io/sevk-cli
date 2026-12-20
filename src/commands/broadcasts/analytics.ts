import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

interface Analytics {
  attemptedCount: number
  sentCount: number
  deliveredCount: number
  openedCount: number
  clickedCount: number
  clickCount: number
  bouncedCount: number
  failedCount: number
  unsubscribedCount: number
  rates: {
    delivery: number
    open: number
    click: number
    bounce: number
    unsubscribe: number
  }
}

export default defineCommand({
  meta: { name: 'analytics', description: 'Get broadcast analytics' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const data = await withSpinner(
        { start: 'Fetching analytics...' },
        () => client.get<Analytics>(apiPath`/broadcasts/${args.id}/analytics`)
      )

      if (isJsonOutput(args)) {
        json(data)
      } else {
        console.log()
        keyValue([
          ['Attempted', String(data.attemptedCount)],
          ['Sent', String(data.sentCount)],
          ['Delivered', String(data.deliveredCount)],
          ['Opened', String(data.openedCount)],
          ['Clicked', String(data.clickedCount)],
          ['Total Clicks', String(data.clickCount)],
          ['Bounced', String(data.bouncedCount)],
          ['Failed', String(data.failedCount)],
          ['Unsubscribed', String(data.unsubscribedCount)]
        ])
        console.log()
        keyValue([
          ['Delivery Rate', `${data.rates.delivery}%`],
          ['Open Rate', `${data.rates.open}%`],
          ['Click Rate', `${data.rates.click}%`],
          ['Bounce Rate', `${data.rates.bounce}%`],
          ['Unsubscribe Rate', `${data.rates.unsubscribe}%`]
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
