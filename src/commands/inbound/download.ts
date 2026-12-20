import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { InboundAttachmentDownload } from '~/types/inbound-email'

export default defineCommand({
  meta: { name: 'download', description: 'Get a short-lived download URL for an inbound attachment' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Inbound email ID', required: true },
    'attachment-id': { type: 'positional', description: 'Attachment ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Generating download URL...' },
        () => client.get<InboundAttachmentDownload>(apiPath`/inbound/${args.id}/attachments/${args['attachment-id']}/download`)
      )

      if (isJsonOutput(args)) {
        json(result)

        return
      }

      console.log()
      keyValue([
        ['Filename', result.filename],
        ['Content type', result.contentType],
        ['URL', result.url]
      ])
      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
