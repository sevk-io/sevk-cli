import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseMonthlyLimit } from '~/args/monthly-limit-flag'
import { type InboundQuota, inboundQuotaRows } from '~/output/inbound-quota'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'update', description: 'Update the inbound monthly quota' },
  args: {
    ...globalArgs,
    'monthly-email-limit': { type: 'string', description: 'Monthly email limit (positive integer, or "null" to remove the cap)', required: true }
  },
  async run({ args }) {
    let monthlyEmailLimit: number | null

    try {
      monthlyEmailLimit = parseMonthlyLimit(String(args['monthly-email-limit'] ?? ''))
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const quota = await withSpinner(
        { start: 'Updating quota...', success: 'Quota updated' },
        () => client.put<InboundQuota>('/inbound-settings/quota', { monthlyEmailLimit })
      )

      if (isJsonOutput(args)) {
        json(quota)

        return
      }

      console.log()
      keyValue(inboundQuotaRows(quota))
      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
