import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseBooleanFlag } from '~/args/boolean-flag'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseNumericFlag } from '~/args/numeric-flag'
import { PRIORITY_RULE } from '~/args/route-priority'
import { rejectInvalidEmails } from '~/input/email-rules'
import { type InboundRoute, inboundRouteRows } from '~/output/inbound-route'
import { error, json, usageError } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'create', description: 'Create an inbound forward route' },
  args: {
    ...globalArgs,
    name: { type: 'string', description: 'Route name' },
    pattern: { type: 'string', description: 'Pattern to match the recipient (e.g. support@*)' },
    target: { type: 'string', description: 'Forward target email address' },
    priority: { type: 'string', description: 'Priority (0-1000, higher runs first)', default: '0' },
    enabled: { type: 'string', description: 'Enable route: true or false', default: 'true' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['priority', 'name', 'pattern', 'target']) || rejectInvalidEmails(args, { target: 'forwardTarget' })) {
      return
    }

    if (!args.name) {
      usageError('Name is required. Use --name.')
      process.exitCode = 1

      return
    }

    if (!args.pattern) {
      usageError('Pattern is required. Use --pattern.')
      process.exitCode = 1

      return
    }

    if (!args.target) {
      usageError('Target is required. Use --target.')
      process.exitCode = 1

      return
    }

    let enabled: boolean

    try {
      enabled = parseBooleanFlag(args.enabled, '--enabled')
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    let priorityNum: number

    try {
      priorityNum = parseNumericFlag('--priority', String(args.priority ?? '0'), PRIORITY_RULE)
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    const body: Record<string, string | number | boolean> = {
      name: String(args.name),
      pattern: String(args.pattern),
      target: String(args.target),
      priority: priorityNum,
      enabled
    }

    try {
      const route = await withSpinner(
        { start: 'Creating route...', success: 'Route created' },
        () => client.post<InboundRoute>('/inbound-settings/routes', body)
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
