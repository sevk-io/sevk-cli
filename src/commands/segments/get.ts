import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { Segment } from '~/types/segment-record'

export default defineCommand({
  meta: { name: 'get', description: 'Get segment details' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Segment ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const segment = await withSpinner(
        { start: 'Fetching segment...' },
        () => client.get<Segment>(apiPath`/segments/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(segment)
      } else {
        console.log()
        keyValue([
          ['ID', segment.id],
          ['Name', segment.name],
          ['Operator', segment.operator],
          ['Rules', String(segment.rules.length)],
          ['Limit to topics', segment.limitToTopics.join(', ') || '-'],
          ['Last run', segment.lastRunAt ? `${new Date(segment.lastRunAt).toLocaleString()} (${countOf(segment.lastRunCount ?? 0, 'contact')})` : 'Never'],
          ['Created', new Date(segment.createdAt).toLocaleString()]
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
