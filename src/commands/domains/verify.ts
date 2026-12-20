import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { pc } from '~/output/colors'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import type { DomainDetail } from '~/types/domain'

export default defineCommand({
  meta: { name: 'verify', description: 'Check ownership, DKIM, MAIL FROM and the sending identity, and mark the domain verified when all pass' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Domain ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const domain = await withSpinner(
        { start: 'Checking domain verification...' },
        () => client.post<DomainDetail>(apiPath`/domains/${args.id}/verify`)
      )

      if (!domain.verified) {
        process.exitCode = 1
      }

      if (isJsonOutput(args)) {
        json(domain)

        return
      }

      if (domain.verified) {
        success(`Domain ${pc.bold(domain.domain)} is verified`)
      } else {
        error(`Domain ${domain.domain} is not yet verified`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
