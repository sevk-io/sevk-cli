import { defineCommand } from 'citty'

import { createClient } from '../api/client'
import type { SevkClient } from '../api/sevk-client'
import { getClientOpts, globalArgs, isJsonOutput } from '../args/args'
import { listEntries } from '../args/list-flag'
import { optionValues, repeatableOption } from '../args/repeatable-option'
import { error, json, success } from '../output/output'
import { countOf } from '../output/plural'
import { withSpinner } from '../output/spinner'

interface AddContactsTarget {
  label: 'audience' | 'topic'
  idLabel: string
  addContacts: (client: SevkClient, id: string, body: { contactIds: string[] }) => Promise<{ addedCount: number }>
}

export const addContactsCommand = (resource: AddContactsTarget) => defineCommand({
  meta: { name: 'add-contacts', description: `Add contacts to ${resource.label === 'audience' ? 'an' : 'a'} ${resource.label}` },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: resource.idLabel, required: true },
    'contact-ids': repeatableOption({ type: 'string', description: 'Contact ID(s), comma-separated', required: true })
  },
  async run({ args, cmd }) {
    let contactIds: string[]

    try {
      contactIds = listEntries('contact-ids', optionValues(cmd, 'contact-ids', args['contact-ids']) ?? [])
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: `Adding contacts to ${resource.label}...` },
        () => resource.addContacts(client, args.id, { contactIds })
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        success(`${countOf(result.addedCount, 'contact')} added to ${resource.label}`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
