import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseBooleanFlag } from '~/args/boolean-flag'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { parseNumericFlag } from '~/args/numeric-flag'
import { PRIORITY_RULE } from '~/args/route-priority'
import { rejectInvalidEmails } from '~/input/email-rules'
import { type InboundRoute, inboundRouteRows } from '~/output/inbound-route'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'update', description: 'Update an inbound forward route' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Route ID', required: true },
    name: { type: 'string', description: 'Route name' },
    pattern: { type: 'string', description: 'Pattern to match the recipient' },
    target: { type: 'string', description: 'Forward target email address' },
    priority: { type: 'string', description: 'Priority (0-1000)' },
    enabled: { type: 'string', description: 'Enable/disable route: true or false' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['priority', 'name', 'pattern', 'target']) || rejectInvalidEmails(args, { target: 'forwardTarget' })) {
      return
    }

    const body: Record<string, string | number | boolean> = {}

    if (args.name !== undefined) {
      body.name = args.name
    }

    if (args.pattern !== undefined) {
      body.pattern = args.pattern
    }

    if (args.target !== undefined) {
      body.target = args.target
    }

    if (args.priority !== undefined) {
      try {
        body.priority = parseNumericFlag('--priority', String(args.priority), PRIORITY_RULE)
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args.enabled !== undefined) {
      try {
        body.enabled = parseBooleanFlag(args.enabled, '--enabled')
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (rejectEmptyUpdate(body, ['name', 'pattern', 'target', 'priority', 'enabled'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const route = await withSpinner(
        { start: 'Updating route...', success: 'Route updated' },
        () => client.put<InboundRoute>(apiPath`/inbound-settings/routes/${args.id}`, body)
      )

      if (isJsonOutput(args)) {
        json(route)
      } else {
        console.log()
        keyValue(inboundRouteRows(route))
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
