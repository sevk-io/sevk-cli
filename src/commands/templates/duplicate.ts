import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import type { Template } from '~/types/template-record'

export default defineCommand({
  meta: { name: 'duplicate', description: 'Duplicate a template' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Template ID to duplicate', required: true },
    title: { type: 'string', description: 'Title of the copy (defaults to the source title with " (copy)")' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['title'])) {
      return
    }

    const client = await createClient(getClientOpts(args))
    const body = args.title === undefined ? undefined : { title: args.title }

    try {
      const template = await withSpinner(
        { start: 'Duplicating template...' },
        () => client.post<Template>(apiPath`/templates/${args.id}/duplicate`, body)
      )

      if (isJsonOutput(args)) {
        json(template)
      } else {
        success(`Template duplicated (${template.id})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
