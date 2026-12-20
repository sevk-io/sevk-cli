import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectConflictingFlags } from '~/args/conflicting-flags'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { readNonEmptyTextFile } from '~/input/text-file'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'
import { type Template, TEMPLATE_STYLES } from '~/types/template-record'

export default defineCommand({
  meta: { name: 'create', description: 'Create a template' },
  args: {
    ...globalArgs,
    title: { type: 'string', description: 'Template title' },
    content: { type: 'string', description: 'Template content (HTML or sevk markup)' },
    'content-file': { type: 'string', description: 'Read content from file' },
    style: { type: 'string', description: 'Template style: HTML or MARKUP (default: MARKUP)' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['content-file', 'title', 'content']) || rejectConflictingFlags(args, ['content', 'content-file'])) {
      return
    }

    let parsedStyle: typeof TEMPLATE_STYLES[number] | undefined

    try {
      parsedStyle = parseEnumFlag(args.style, '--style', TEMPLATE_STYLES, { uppercase: true })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    let title = args.title
    let content = args.content

    if (args['content-file']) {
      const fileContent = await readNonEmptyTextFile('--content-file', args['content-file'])

      if (fileContent === undefined) {
        return
      }

      content = fileContent
    }

    if (canPrompt()) {
      if (!title) {
        const result = await p.text({ message: 'Template title', validate: requiredAnswer() })

        if (p.isCancel(result)) {
          return
        }

        title = result
      }

      if (!parsedStyle) {
        const result = await p.select({
          message: 'Style',
          options: [
            { value: 'MARKUP', label: 'sevk Markup' },
            { value: 'HTML', label: 'HTML' }
          ]
        })

        if (p.isCancel(result)) {
          return
        }

        parsedStyle = result as typeof TEMPLATE_STYLES[number]
      }

      if (!content) {
        const result = await p.text({
          message: 'Content',
          placeholder: parsedStyle === 'MARKUP' ? '<section><heading>Hello</heading></section>' : '<h1>Hello</h1>',
          validate: requiredAnswer(2)
        })

        if (p.isCancel(result)) {
          return
        }

        content = result as string
      }
    }

    if (!title) {
      usageError('Title is required. Use --title.')
      process.exitCode = 1

      return
    }

    if (!content) {
      usageError('Content is required. Use --content or --content-file.')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    const body: Record<string, string> = { title, content }

    body.style = parsedStyle ?? 'MARKUP'

    try {
      const template = await withSpinner(
        { start: 'Creating template...' },
        () => client.post<Template>('/templates', body)
      )

      if (isJsonOutput(args)) {
        json(template)
      } else {
        success(`Template created: ${template.title} (${template.id})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
