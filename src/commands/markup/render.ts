import { writeFile } from 'node:fs/promises'

import * as p from '@clack/prompts'
import { render } from 'sevk'
import { defineCommand } from 'citty'

import { rejectEmptyFlags, rejectEmptyOperand } from '~/args/empty-flag'
import { ignoringGlobals } from '~/args/ignored-globals'
import { readNonEmptyTextFile } from '~/input/text-file'
import { decodeUtf8 } from '~/input/utf8'
import { copyToClipboard } from '~/output/clipboard'
import { pc } from '~/output/colors'
import { error, usageError } from '~/output/output'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'

export default ignoringGlobals(['api-key', 'base-url', 'profile'], defineCommand({
  meta: { name: 'render', description: 'Render sevk markup to HTML' },
  args: {
    file: { type: 'positional', description: 'Markup file to render', required: false },
    markup: { type: 'string', alias: 'm', description: 'Markup string to render' },
    output: { type: 'string', alias: 'o', description: 'Output file (default: stdout)' },
    copy: { type: 'boolean', alias: 'c', description: 'Copy output to clipboard' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['markup', 'output']) || rejectEmptyOperand(args.file, 'File')) {
      return
    }

    let markup: string

    if (args.markup) {
      markup = args.markup
    } else if (args.file) {
      const content = await readNonEmptyTextFile('Markup file', args.file)

      if (content === undefined) {
        return
      }

      markup = content
    } else if (canPrompt()) {
      const source = await p.select({
        message: 'Input source',
        options: [
          { value: 'file', label: 'From file' },
          { value: 'inline', label: 'Write markup inline' }
        ]
      })

      if (p.isCancel(source)) {
        return
      }

      if (source === 'file') {
        const filePath = await p.text({
          message: 'File path',
          placeholder: 'template.sevk',
          validate: requiredAnswer()
        })

        if (p.isCancel(filePath)) {
          return
        }

        const content = await readNonEmptyTextFile('Markup file', filePath)

        if (content === undefined) {
          return
        }

        markup = content
      } else {
        const content = await p.text({
          message: 'sevk markup',
          placeholder: '<section><heading>Hello</heading></section>',
          validate: requiredAnswer()
        })

        if (p.isCancel(content)) {
          return
        }

        markup = content as string
      }
    } else {
      const chunks: Buffer[] = []

      if (process.stdin.isTTY !== true) {
        for await (const chunk of process.stdin) {
          chunks.push(chunk)
        }
      }

      try {
        markup = decodeUtf8(Buffer.concat(chunks), 'stdin')
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }

      if (!markup.trim()) {
        usageError('No input. Provide a file, --markup, or pipe via stdin.')
        process.exitCode = 1

        return
      }
    }

    try {
      const html = render(markup)

      if (args.output) {
        await writeFile(args.output, html, 'utf-8')
        console.log(`Rendered to ${args.output}`)
      }
      if (args.copy) {
        await copyToClipboard(html)
        console.log(`${pc.green('✔')} Copied to clipboard`)
      } else if (!args.output && canPrompt()) {
        const output = await p.select({
          message: 'Output',
          options: [
            { value: 'clipboard', label: 'Copy to clipboard' },
            { value: 'stdout', label: 'Print to stdout' },
            { value: 'file', label: 'Save to file' }
          ]
        })

        if (p.isCancel(output)) {
          return
        }

        if (output === 'clipboard') {
          await copyToClipboard(html)
          console.log(`${pc.green('✔')} Copied to clipboard`)
        } else if (output === 'file') {
          const outPath = await p.text({
            message: 'Output file',
            placeholder: 'output.html',
            validate: requiredAnswer()
          })

          if (p.isCancel(outPath)) {
            return
          }

          await writeFile(outPath, html, 'utf-8')
          console.log(`${pc.green('✔')} Rendered to ${outPath}`)
        } else {
          console.log()
          process.stdout.write(html)
          console.log()
        }
      } else if (!args.output) {
        process.stdout.write(html)
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)

      error(`Render failed: ${message}`)
      process.exitCode = 1

      return
    }
  }
}))
