import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { type InboundQuota, inboundQuotaRows } from '~/output/inbound-quota'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'resume', description: 'Clear the monthly-cap pause and resume inbound processing' },
  args: { ...globalArgs },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const quota = await withSpinner(
        {
          start: 'Resuming inbound processing...',
          success: result => result.pausedAt ? `Inbound processing is still paused (${result.pausedReason ?? 'unknown reason'})` : 'Inbound processing resumed',
          failed: result => Boolean(result.pausedAt)
        },
        () => client.post<InboundQuota>('/inbound-settings/quota/resume')
      )

      if (quota.pausedAt) {
        process.exitCode = 1
      }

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
