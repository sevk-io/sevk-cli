import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { pc } from '~/output/colors'
import { error, json } from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'
import { keyValue, table } from '~/output/table'
import type { InboundEmail } from '~/types/inbound-email'

export default defineCommand({
  meta: { name: 'get', description: 'Get an inbound email' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Inbound email ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const inbound = await withSpinner(
        { start: 'Fetching inbound email...' },
        () => client.get<InboundEmail>(apiPath`/inbound/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(inbound)

        return
      }

            console.log()
      keyValue([
        ['ID', inbound.id],
        ['Message ID', inbound.messageId || '-'],
        ['From', inbound.from],
        ['To', inbound.to],
        ['CC', inbound.cc.join(', ') || '-'],
        ['Subject', inbound.subject || pc.dim('(no subject)')],
        ['Status', inbound.status],
        ['Spam', inbound.isSpam ? pc.red('Yes') : pc.green('No')],
        ['Virus', inbound.isVirus ? pc.red('Yes') : pc.green('No')],
        ['Spam score', inbound.spamScore === null ? '-' : String(inbound.spamScore)],
        ['Size', countOf(inbound.rawSize, 'byte')],
        ['Domain ID', inbound.domainId || '-'],
        ['Received', new Date(inbound.receivedAt).toLocaleString()],
        ['Created', new Date(inbound.createdAt).toLocaleString()]
      ])

      const { attachments } = inbound

      if (attachments.length > 0) {
        console.log()
        console.log(pc.bold('Attachments'))
        table(attachments, [
          { key: 'id', label: 'ID' },
          { key: 'filename', label: 'Filename', shorten: true },
          { key: 'contentType', label: 'Type' },
          { key: 'size', label: 'Size', format: (v: number) => countOf(v, 'byte') }
        ])
      }

      if (inbound.replyToEmail) {
        console.log()
        console.log(pc.bold('Reply to email'))
        keyValue([
          ['ID', inbound.replyToEmail.id],
          ['Subject', inbound.replyToEmail.subject || '-'],
          ['To', inbound.replyToEmail.to || '-']
        ])
      }

      if (inbound.replyToBroadcast) {
        console.log()
        console.log(pc.bold('Reply to broadcast'))
        keyValue([
          ['ID', inbound.replyToBroadcast.id],
          ['Name', inbound.replyToBroadcast.name]
        ])
      }

      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
