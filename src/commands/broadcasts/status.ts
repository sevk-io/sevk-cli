import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { formatBroadcastStatus } from '~/output/broadcast-status'
import { formatDuration } from '~/output/duration'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { BroadcastProgress } from '~/types/broadcast'

export default defineCommand({
  meta: { name: 'status', description: 'Get broadcast sending status' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const data = await withSpinner(
        { start: 'Fetching status...' },
        () => client.get<BroadcastProgress>(apiPath`/broadcasts/${args.id}/status`)
      )

      if (isJsonOutput(args)) {
        json(data)
      } else {
        console.log()
        keyValue([
          ['ID', data.id],
          ['Name', data.name || '-'],
          ['Status', formatBroadcastStatus(data.status)],
          ['Recipients', String(data.recipientCount)],
          ['Sent', String(data.sentCount)],
          ['Failed', String(data.failedCount)],
          ['Pending', String(data.pendingCount)]
        ])

        if (data.step !== undefined) {
          const position = data.stepIndex !== undefined && data.stepCount !== undefined ? ` (${data.stepIndex} of ${data.stepCount})` : ''

          console.log()
          keyValue([
            ['Step', `${data.stepLabel ?? data.step}${position}`],
            ...(data.stepProgress !== undefined ? [['Step progress', `${Math.round(data.stepProgress)}%`] as [string, string]] : [])
          ])
        }

        if (data.progress) {
          console.log()
          keyValue([
            ['Progress', `${data.progress.percentage}%`],
            ['Est. Remaining', data.progress.estimatedTimeRemainingMs !== null ? formatDuration(data.progress.estimatedTimeRemainingMs) : '-']
          ])
        }

        if (data.schedule) {
          console.log()
          keyValue([
            ['Scheduled At', data.schedule.scheduledAt ?? '-'],
            ['Sends In', data.schedule.isPastDue ? 'Past due' : formatDuration(data.schedule.timeUntilSendMs)]
          ])
        }

        if (data.completion) {
          console.log()
          keyValue([
            ['Completed At', data.completion.completedAt ?? '-'],
            ['Success Rate', `${data.completion.successRate}%`]
          ])
        }

        if (data.warning) {
          console.log()
          console.log(`  ⚠ ${data.warning.message}`)
        }

        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
