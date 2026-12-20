import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectConflictingFlags } from '~/args/conflicting-flags'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { readNonEmptyTextFile } from '~/input/text-file'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { type Template, TEMPLATE_STYLES } from '~/types/template-record'

export default defineCommand({
  meta: { name: 'update', description: 'Update a template' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Template ID', required: true },
    title: { type: 'string', description: 'Template title' },
    content: { type: 'string', description: 'Template content (HTML or sevk markup)' },
    'content-file': { type: 'string', description: 'Read content from file' },
    style: { type: 'string', description: 'Template style: HTML or MARKUP' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['title', 'content', 'content-file'])) {
      return
    }

    if (rejectConflictingFlags(args, ['content', 'content-file'])) {
      return
    }

    const body: Record<string, string> = {}

    if (args.title !== undefined) {
      body.title = args.title
    }

    if (args.content !== undefined) {
      body.content = args.content
    }

    if (args.style !== undefined) {
      try {
        body.style = parseEnumFlag(args.style, '--style', TEMPLATE_STYLES, {
          uppercase: true
        })
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args['content-file'] !== undefined) {
      const fileContent = await readNonEmptyTextFile('--content-file', args['content-file'])

      if (fileContent === undefined) {
        return
      }

      body.content = fileContent
    }

    if (rejectEmptyUpdate(body, ['title', 'content', 'content-file', 'style'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const template = await withSpinner(
        { start: 'Updating template...' },
        () => client.put<Template>(apiPath`/templates/${args.id}`, body)
      )

      if (isJsonOutput(args)) {
        json(template)
      } else {
        success(`Template updated: ${template.title}`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
