import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { ActivityStats } from '~/types/activity-stats'

export default defineCommand({
  meta: { name: 'stats', description: 'Get project activity statistics' },
  args: {
    ...globalArgs
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const data = await withSpinner(
        { start: 'Fetching stats...' },
        () => client.get<ActivityStats>('/activity/stats')
      )

      if (isJsonOutput(args)) {
        json(data)
      } else {
        console.log()
        keyValue([
          ['Sent', String(data.sentCount)],
          ['Delivered', String(data.deliveredCount)],
          ['Opened', String(data.openedCount)],
          ['Clicked', String(data.clickedCount)],
          ['Bounced', String(data.bouncedCount)],
          ['Marketing', String(data.marketingCount)],
          ['Transactional', String(data.transactionalCount)]
        ])
        console.log()
        keyValue([
          ['Delivery Rate', `${data.rates.delivery}%`],
          ['Open Rate', `${data.rates.open}%`],
          ['Click Rate', `${data.rates.click}%`],
          ['Bounce Rate', `${data.rates.bounce}%`]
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
