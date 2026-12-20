import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { broadcastTarget } from '~/output/broadcast-label'
import { formatBroadcastStatus } from '~/output/broadcast-status'
import { error, json } from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { BroadcastDetail } from '~/types/broadcast'

const senderLine = (broadcast: BroadcastDetail): string => {
  const address = broadcast.email ?? (broadcast.domain ? `no-reply@${broadcast.domain.domain}` : null)

  if (address) {
    return broadcast.senderName ? `${broadcast.senderName} <${address}>` : address
  }

  return broadcast.senderName ? `${broadcast.senderName} (default address)` : '-'
}

export default defineCommand({
  meta: { name: 'get', description: 'Get broadcast details' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const b = await withSpinner(
        { start: 'Fetching broadcast...' },
        () => client.get<BroadcastDetail>(apiPath`/broadcasts/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(b)
      } else {
        const from = senderLine(b)

        const target = broadcastTarget(b) ?? '-'

        const status = formatBroadcastStatus(b.status)

        const pairs: [string, string][] = [
          ['ID', b.id],
          ['Name', b.name],
          ['Subject', b.subject],
          ['From', from],
          ['Status', status],
          ['Target', target],
          ['Style', b.style],
          ['Sent', String(b.sentCount)],
          ['Failed', String(b.failedCount)]
        ]

        if (b.audience) {
          pairs.push(['Audience', `${b.audience.name} (${countOf(b.audience.contactsCount, 'contact')})`])
        }

        if (b.domain) {
          pairs.push(['Domain', b.domain.domain])
        }

        if (b.scheduledAt) {
          pairs.push(['Scheduled', new Date(b.scheduledAt).toLocaleString()])
        }

        if (b.sentAt) {
          pairs.push(['Sent At', new Date(b.sentAt).toLocaleString()])
        }

        if (b.completedAt) {
          pairs.push(['Completed', new Date(b.completedAt).toLocaleString()])
        }

        pairs.push(['Created', new Date(b.createdAt).toLocaleString()])
        pairs.push(['Updated', new Date(b.updatedAt).toLocaleString()])

        console.log()
        keyValue(pairs)
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
