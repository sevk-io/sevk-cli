import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { pc } from '~/output/colors'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue, table } from '~/output/table'
import type { InboundVerification } from '~/types/domain'

const hostname = (value: string): string => value.toLowerCase().replace(/\.$/, '')

export default defineCommand({
  meta: { name: 'verify-inbound', description: 'Check the inbound MX record and the _sevk-challenge ownership TXT, and mark the domain inbound-verified when both match' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Domain ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const domain = await withSpinner(
        { start: 'Checking inbound DNS records...' },
        () => client.post<InboundVerification>(apiPath`/domains/${args.id}/inbound/verify`)
      )

      if (!domain.inboundVerified) {
        process.exitCode = 1
      }

      if (isJsonOutput(args)) {
        json(domain)

        return
      }

      const resolved = domain.inboundMxResolved
      const expected = domain.inboundExpectedTarget || '-'

      console.log()
      keyValue([
        ['Domain', domain.domain],
        ['Inbound verified', domain.inboundVerified ? pc.green('Yes') : pc.red('No')],
        ['Expected MX target', expected]
      ])

      console.log()
      console.log(pc.bold('Resolved MX records'))
      if (resolved.length === 0) {
        console.log(pc.dim('  No MX records resolved.'))
      } else {
        table(resolved, [
          { key: 'priority', label: 'Priority' },
          { key: 'exchange', label: 'Exchange' }
        ])
      }

      console.log()

      if (domain.inboundVerified) {
        success(`Domain ${pc.bold(domain.domain)} is inbound-verified`)
      } else if (domain.inboundExpectedTarget && !resolved.some(r => hostname(r.exchange) === hostname(expected))) {
        const foundTargets = resolved.map(r => r.exchange).join(', ') || 'none'

        error(`MX mismatch. Expected: ${expected}. Found: ${foundTargets}`)
      } else {
        error(`Inbound verification is not complete. Publish the MX record pointing to ${domain.inboundExpectedTarget || 'the sevk inbound MX hostname'} and the _sevk-challenge TXT record matching verificationToken, then retry.`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
