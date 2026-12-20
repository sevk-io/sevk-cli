import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { pc } from '~/output/colors'
import { followUpCommand } from '~/output/command-hint'
import { type OutboundQuota, outboundQuotaRows } from '~/output/outbound-quota'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'pause', description: 'Manually pause outbound transactional sending (does not affect broadcasts)' },
  args: { ...globalArgs },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const quota = await withSpinner(
        { start: 'Pausing outbound...', success: 'Outbound paused' },
        () => client.post<OutboundQuota>('/outbound-settings/quota/pause')
      )

      if (isJsonOutput(args)) {
        json(quota)

        return
      }

      console.log()
      keyValue(outboundQuotaRows(quota))
      console.log()
      console.log(pc.dim(`  Run \`${followUpCommand('sevk outbound quota resume', args)}\` to resume.`))
      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
