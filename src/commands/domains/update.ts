import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseBooleanFlag } from '~/args/boolean-flag'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { rejectInvalidEmails } from '~/input/email-rules'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import { type DomainDetail, TLS_POLICIES } from '~/types/domain'

export default defineCommand({
  meta: { name: 'update', description: 'Update a domain' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Domain ID', required: true },
    email: { type: 'string', description: 'Sender email address' },
    'sender-name': { type: 'string', description: 'Sender display name' },
    'click-tracking': { type: 'boolean', description: 'Enable click tracking' },
    'open-tracking': { type: 'boolean', description: 'Enable open tracking' },
    'tls-policy': { type: 'string', description: 'TLS policy: OPTIONAL or REQUIRE' },
    'inbound-enabled': { type: 'string', description: 'Enable inbound on this domain: true or false' },
    'inbound-prefix': { type: 'string', description: 'Inbound subdomain label; empty string receives on the domain directly. Receiving hostnames matching em<number>.mail.<domain> are reserved for bounce handling' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['email']) || rejectInvalidEmails(args, { email: 'domainSender' })) {
      return
    }

    const body: Record<string, string | boolean> = {}

    if (args['inbound-prefix'] !== undefined) {
      body.inboundPrefix = args['inbound-prefix']
    }

    if (args.email !== undefined) {
      body.email = args.email
    }

    if (args['sender-name'] !== undefined) {
      body.senderName = String(args['sender-name'])
    }

    const clickTracking = args['click-tracking']

    if (clickTracking !== undefined) {
      body.clickTracking = clickTracking
    }

    const openTracking = args['open-tracking']

    if (openTracking !== undefined) {
      body.openTracking = openTracking
    }

    if (args['tls-policy'] !== undefined) {
      try {
        body.tlsPolicy = parseEnumFlag(args['tls-policy'], '--tls-policy', TLS_POLICIES, { uppercase: true })
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args['inbound-enabled'] !== undefined) {
      try {
        body.inboundEnabled = parseBooleanFlag(args['inbound-enabled'], '--inbound-enabled')
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (rejectEmptyUpdate(body, [
      'email',
      'sender-name',
      'click-tracking',
      'open-tracking',
      'tls-policy',
      'inbound-enabled',
      'inbound-prefix'
    ])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Updating domain...', success: 'Domain updated' },
        () => client.put<DomainDetail>(apiPath`/domains/${args.id}`, body)
      )

      const domain = result

      if (isJsonOutput(args)) {
        json(domain)
      } else {
        console.log()
        keyValue([
          ['ID', domain.id],
          ['Domain', domain.domain],
          ['Email', domain.email],
          ['Sender Name', domain.senderName || '-'],
          ['Click Tracking', domain.clickTracking ? 'enabled' : 'disabled'],
          ['Open Tracking', domain.openTracking ? 'enabled' : 'disabled']
        ])
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
