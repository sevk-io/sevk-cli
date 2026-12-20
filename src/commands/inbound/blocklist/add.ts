import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { error, json, usageError } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import { BLOCKLIST_TYPES, type BlocklistEntry } from '~/types/blocklist-entry'

export default defineCommand({
  meta: { name: 'add', description: 'Add an entry to the inbound blocklist' },
  args: {
    ...globalArgs,
    type: { type: 'string', description: `Entry type: ${BLOCKLIST_TYPES.join('|')}` },
    value: { type: 'string', description: 'Value to block (email, domain, or IP)' },
    reason: { type: 'string', description: 'Reason for blocking' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['value'])) {
      return
    }

    if (args.type === undefined) {
      usageError(`Type is required. Use --type ${BLOCKLIST_TYPES.join('|')}.`)
      process.exitCode = 1

      return
    }

    let type: typeof BLOCKLIST_TYPES[number]

    try {
      type = parseEnumFlag(String(args.type), '--type', BLOCKLIST_TYPES, {
        uppercase: true
      })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (!args.value) {
      usageError('Value is required. Use --value.')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    const body: Record<string, string> = {
      type,
      value: String(args.value)
    }

    if (args.reason !== undefined) {
      body.reason = String(args.reason)
    }

    try {
      const entry = await withSpinner(
        { start: 'Adding to blocklist...', success: 'Added to blocklist' },
        () => client.post<BlocklistEntry>('/inbound-settings/blocklist', body)
      )

      if (isJsonOutput(args)) {
        json(entry)
      } else {
        console.log()
        keyValue([
          ['ID', entry.id],
          ['Type', entry.type],
          ['Value', entry.value],
          ['Reason', entry.reason ?? '-']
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
