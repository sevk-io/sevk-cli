import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

interface InboundStats {
  totalCount: number
  countsByStatus: { RECEIVED: number, PROCESSED: number, BOUNCED: number, BLOCKED: number, FAILED: number }
  spamCount: number
  blocklistRejectedCount: number
}

export default defineCommand({
  meta: { name: 'stats', description: 'Show inbound email stats' },
  args: {
    ...globalArgs,
    'domain-id': { type: 'string', description: 'Scope stats to a specific domain' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['domain-id'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    const query: Record<string, string | number | boolean | undefined> = {}

    if (args['domain-id'] !== undefined) {
      query.domainId = args['domain-id']
    }

    try {
      const stats = await withSpinner(
        { start: 'Fetching inbound stats...' },
        () => client.get<InboundStats>('/inbound/stats', query)
      )

      if (isJsonOutput(args)) {
        json(stats)

        return
      }

      const blocklistRow: Array<[string, string]> = args['domain-id'] === undefined
        ? [['Blocklist rejected this month', String(stats.blocklistRejectedCount)]]
        : []

      console.log()
      keyValue([
        ['Total stored', String(stats.totalCount)],
        ['Pending', String(stats.countsByStatus.RECEIVED)],
        ['Processed', String(stats.countsByStatus.PROCESSED)],
        ['Bounced', String(stats.countsByStatus.BOUNCED)],
        ['Blocked', String(stats.countsByStatus.BLOCKED)],
        ['Spam', String(stats.spamCount)],
        ...blocklistRow,
        ['Failed', String(stats.countsByStatus.FAILED)]
      ])
      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
