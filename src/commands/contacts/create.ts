import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { isCapabilityRestriction } from '~/api/capability-restriction'
import { createClient } from '~/api/client'
import { whenForbidden } from '~/api/forbidden-fallback'
import { listAll } from '~/api/list-all'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseContactDataFlags } from '~/input/contact-input'
import { emailAnswer, rejectInvalidEmails } from '~/input/email-rules'
import type { JsonObject } from '~/input/json-input'
import {
  error,
  json,
  success,
  usageError,
  warn
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { audienceHint } from '~/prompts/audience-pick'
import { canPrompt } from '~/prompts/can-prompt'
import { selectOption } from '~/prompts/select-option'
import type { Audience as AudienceRecord } from '~/types/audience-record'
import type { Contact as ContactRecord } from '~/types/contact-record'

type Audience = Pick<AudienceRecord, 'id' | 'name' | 'contactsCount'>

type Contact = Pick<ContactRecord, 'id' | 'externalId'>

export default defineCommand({
  meta: { name: 'create', description: 'Create a contact' },
  args: {
    ...globalArgs,
    email: { type: 'string', description: 'Contact email' },
    'external-id': { type: 'string', description: 'Your own ID for this contact' },
    'first-name': { type: 'string', description: 'First name' },
    'last-name': { type: 'string', description: 'Last name' },
    data: { type: 'string', description: 'Contact data as a JSON object' },
    subscribed: { type: 'boolean', description: 'Subscription status, subscribed when omitted (--no-subscribed to create unsubscribed); a remembered opt-out for the address takes precedence' },
    'audience-id': { type: 'string', description: 'Add the new contact to this audience after creation' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['audience-id', 'email', 'external-id', 'first-name', 'last-name', 'data']) || rejectInvalidEmails(args, { email: 'contact' })) {
      return
    }

    let email = args.email
    let firstName = args['first-name']
    let lastName = args['last-name']
    let audienceId = args['audience-id']
    const dataJson = args.data
    let data: JsonObject | undefined
    let promptedName = false

    try {
      data = parseContactDataFlags({ dataJson, firstName, lastName }, { allowNull: false })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (canPrompt() && !email) {
      const client = await createClient(getClientOpts(args))

      const emailResult = await p.text({
        message: 'Email',
        placeholder: 'contact@example.com',
        validate: emailAnswer('contact')
      })

      if (p.isCancel(emailResult)) {
        return
      }

      email = emailResult

      if (!firstName && dataJson === undefined) {
        const result = await p.text({ message: 'First name', placeholder: '(optional, press enter to skip)' })

        if (p.isCancel(result)) {
          return
        }

        if (result.trim()) {
          firstName = result
          promptedName = true
        }
      }

      if (!lastName && dataJson === undefined) {
        const result = await p.text({ message: 'Last name', placeholder: '(optional, press enter to skip)' })

        if (p.isCancel(result)) {
          return
        }

        if (result.trim()) {
          lastName = result
          promptedName = true
        }
      }

      if (!audienceId) {
        let audiences: Audience[]

        try {
          audiences = await withSpinner(
            { start: 'Loading audiences...' },
            () => listAll<Audience>(client, '/audiences').catch(whenForbidden<Audience[]>([]))
          )
        } catch (err: unknown) {
          error(err)
          process.exitCode = 1

          return
        }

        if (audiences.length > 0) {
          const result = await p.select({
            message: 'Add to audience',
            options: [
              { value: '__skip__', label: 'Skip' },
              ...audiences.map((a) => selectOption(a.id, a.name, audienceHint(a)))
            ]
          })

          if (p.isCancel(result)) {
            return
          }

          if (result !== '__skip__') {
            audienceId = result as string
          }
        }
      }
    }

    if (!email) {
      usageError('Email is required. Use --email.')
      process.exitCode = 1

      return
    }

    if (promptedName) {
      data = parseContactDataFlags({ firstName, lastName }, { allowNull: false })
    }

    const client = await createClient(getClientOpts(args))
    const body: Record<string, unknown> = { email }

    if (data !== undefined) {
      body.data = data
    }

    if (args['external-id'] !== undefined) {
      body.externalId = args['external-id']
    }

    if (args.subscribed !== undefined) {
      body.subscribed = args.subscribed
    }

    try {
      if (audienceId) {
        try {
          await client.get<Audience>(apiPath`/audiences/${audienceId}`)
        } catch (err: unknown) {
          if (!isCapabilityRestriction(err)) {
            throw err
          }
        }
      }

      const contact = await withSpinner(
        { start: 'Creating contact...' },
        () => client.post<Contact>('/contacts', body)
      )

      if (audienceId) {
        try {
          await client.post(apiPath`/audiences/${audienceId}/contacts`, { contactIds: [contact.id] })
        } catch (err: unknown) {
          warn(`Contact ${contact.id} was created but not added to the audience`)
          error(err, { contactId: contact.id })
          process.exitCode = 1

          return
        }
      }

      if (isJsonOutput(args)) {
        json(contact)
      } else {
        success(`Contact created (${contact.id})${audienceId ? ` and added to audience` : ''}`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
