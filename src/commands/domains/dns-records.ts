import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { type DnsRecord, dnsRecordColumns, dnsRecordRows } from '~/output/dns-record'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { table } from '~/output/table'

export default defineCommand({
  meta: { name: 'dns-records', description: 'Get DNS records for a domain' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Domain ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Fetching DNS records...' },
        () => client.get<{ items: DnsRecord[] }>(apiPath`/domains/${args.id}/dns-records`)
      )

      const records = result.items

      if (isJsonOutput(args)) {
        json(result)

        return
      }

      if (records.length === 0) {
        console.log('No DNS records found.')

        return
      }

      console.log()
      table(dnsRecordRows(records), dnsRecordColumns)
      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
