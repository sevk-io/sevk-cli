import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { pc } from '~/output/colors'
import { dnsRecordColumns, dnsRecordRows } from '~/output/dns-record'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue, table } from '~/output/table'
import type { DomainDetail } from '~/types/domain'

export default defineCommand({
  meta: { name: 'get', description: 'Get domain details and DNS records' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Domain ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const domain = await withSpinner(
        { start: 'Fetching domain...' },
        () => client.get<DomainDetail>(apiPath`/domains/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(domain)

        return
      }

      console.log()
      keyValue([
        ['ID', domain.id],
        ['Domain', domain.domain],
        ['Email', domain.email],
        ['Sender name', domain.senderName || '-'],
        ['Region', domain.region],
        ['Verified', domain.verified ? pc.green('Yes') : pc.red('No')],
        ['Click tracking', domain.clickTracking ? pc.green('On') : pc.dim('Off')],
        ['Open tracking', domain.openTracking ? pc.green('On') : pc.dim('Off')],
        ['TLS policy', domain.tlsPolicy],
        ['Inbound prefix', domain.inboundPrefix || '(none)'],
        ['Inbound enabled', domain.inboundEnabled ? pc.green('Yes') : pc.red('No')],
        ['Inbound verified', domain.inboundVerified ? pc.green('Yes') : pc.red('No')],
        ['Created', new Date(domain.createdAt).toLocaleString()]
      ])

      console.log()

      if (domain.dnsRecords) {
        console.log(pc.bold('DNS records'))
        table(dnsRecordRows(domain.dnsRecords), dnsRecordColumns)
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
