import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { type InboundRoute, inboundRouteRows } from '~/output/inbound-route'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'get', description: 'Get an inbound forward route' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Route ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const route = await withSpinner(
        { start: 'Fetching route...' },
        () => client.get<InboundRoute>(apiPath`/inbound-settings/routes/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(route)

        return
      }

      console.log()
      keyValue([...inboundRouteRows(route), ['Created', new Date(route.createdAt).toLocaleString()]])
      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
