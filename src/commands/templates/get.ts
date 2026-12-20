import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { Template } from '~/types/template-record'

export default defineCommand({
  meta: { name: 'get', description: 'Get template details' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Template ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const template = await withSpinner(
        { start: 'Fetching template...' },
        () => client.get<Template>(apiPath`/templates/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(template)
      } else {
        console.log()
        keyValue([
          ['ID', template.id],
          ['Title', template.title],
          ['Style', template.style],
          ['Created', new Date(template.createdAt).toLocaleString()],
          ['Updated', new Date(template.updatedAt).toLocaleString()]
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
