import { defineCommand } from 'citty'

import { requireIdentifier } from '../api/api-path'
import { createClient } from '../api/client'
import type { SevkClient } from '../api/sevk-client'
import { getClientOpts, globalArgs, isJsonOutput } from '../args/args'
import { rejectEmptyFlags } from '../args/empty-flag'
import { error, json, success } from '../output/output'
import { withSpinner } from '../output/spinner'
import { confirmAction } from '../prompts/confirm'

interface RemoveContactTarget {
  label: 'audience' | 'topic'
  idLabel: string
  removeContact: (client: SevkClient, id: string, contactId: string) => Promise<{ contactId: string, removed: true }>
}

export const removeContactCommand = (resource: RemoveContactTarget) => defineCommand({
  meta: { name: 'remove-contact', description: `Remove a contact from ${resource.label === 'audience' ? 'an' : 'a'} ${resource.label}` },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: resource.idLabel, required: true },
    'contact-id': { type: 'string', description: 'Contact ID to remove', required: true },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['contact-id'])) {
      return
    }

    try {
      requireIdentifier(args.id)
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (!await confirmAction(`Remove contact ${args['contact-id']} from ${resource.label} ${args.id}?`, args.yes)) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: `Removing contact from ${resource.label}...` },
        () => resource.removeContact(client, args.id, args['contact-id'])
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        success(`Contact removed from ${resource.label}`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
