import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { type OutboundQuota, outboundQuotaRows } from '~/output/outbound-quota'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'resume', description: 'Resume outbound sending by clearing any pause (including MANUAL_SUSPEND)' },
  args: { ...globalArgs },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const quota = await withSpinner(
        { start: 'Resuming outbound sending...', success: 'Outbound sending resumed' },
        () => client.post<OutboundQuota>('/outbound-settings/quota/resume')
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
