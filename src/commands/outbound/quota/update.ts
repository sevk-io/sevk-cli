import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseMonthlyLimit } from '~/args/monthly-limit-flag'
import { type OutboundQuota, outboundQuotaRows } from '~/output/outbound-quota'
import { error, json, usageError } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'update', description: 'Update the outbound monthly quota (user-set cap)' },
  args: {
    ...globalArgs,
    'monthly-email-limit': { type: 'string', description: 'Monthly email limit (positive integer, or "null" to remove the user-set cap)' }
  },
  async run({ args }) {
    if (args['monthly-email-limit'] === undefined) {
      usageError('No fields to update. Use --monthly-email-limit <number|null>.')
      process.exitCode = 1

      return
    }

    let monthlyEmailLimit: number | null

    try {
      monthlyEmailLimit = parseMonthlyLimit(args['monthly-email-limit'])
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const quota = await withSpinner(
        { start: 'Updating quota...', success: 'Quota updated' },
        () => client.put<OutboundQuota>('/outbound-settings/quota', { monthlyEmailLimit })
      )

      if (isJsonOutput(args)) {
        json(quota)

        return
      }

      console.log()
      keyValue(outboundQuotaRows(quota))
      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
