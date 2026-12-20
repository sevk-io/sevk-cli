import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { type InboundSecurityConfig, printInboundSecurity } from '~/output/inbound-security'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'

export default defineCommand({
  meta: { name: 'get', description: 'Show inbound security config for a domain' },
  args: {
    ...globalArgs,
    'domain-id': { type: 'positional', description: 'Domain ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const cfg = await withSpinner(
        { start: 'Fetching security config...' },
        () => client.get<InboundSecurityConfig>(apiPath`/inbound-settings/security/${args['domain-id']}`)
      )

      if (isJsonOutput(args)) {
        json(cfg)

        return
      }

      printInboundSecurity(cfg)
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
