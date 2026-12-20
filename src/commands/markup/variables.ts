import { defineCommand } from 'citty'

import { rejectEmptyOperand } from '~/args/empty-flag'
import { ignoringGlobals } from '~/args/ignored-globals'
import { readTextFile } from '~/input/text-file'
import { countOf } from '~/output/plural'

export default ignoringGlobals(['api-key', 'base-url', 'profile'], defineCommand({
  meta: { name: 'variables', description: 'List variables used in a markup file' },
  args: {
    file: { type: 'positional', description: 'Markup file to scan', required: true }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.file, 'File')) {
      return
    }

    const content = await readTextFile(args.file)

    if (content === undefined) {
      return
    }

    const matches = content.matchAll(/\{\{(.+?)\}\}/g)
    const variables = new Set<string>()

    for (const match of matches) {
      const raw = match[1].trim()
      const varName = raw.split('??')[0].trim()

      variables.add(varName)
    }

    if (variables.size === 0) {
      console.log('No variables found.')

      return
    }

    console.log(`Found ${countOf(variables.size, 'variable')}:\n`)
    for (const v of variables) {
      console.log(`  {{${v}}}`)
    }
  }
}))
