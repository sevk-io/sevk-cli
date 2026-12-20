import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyOperand } from '~/args/empty-flag'
import type { UpdateContactBatchBody } from '~/input/contact-input'
import { readBatchFile } from '~/input/json-file'
import { assertOnlyKeys, isJsonObject } from '~/input/json-input'
import { batchFailureLines, batchSummary } from '~/output/batch-results'
import {
  error,
  json,
  warn
} from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'
import type { ContactBatchResponse } from '~/types/contact-summary'

const BATCH_FIELDS = ['contacts', 'triggerWorkflows']
const CONTACT_FIELDS = ['email', 'externalId', 'subscribed', 'data']

export default defineCommand({
  meta: { name: 'update-batch', description: 'Update a batch of contacts from a JSON file ({contacts: [{email, externalId?, subscribed?, data?}]})' },
  args: {
    ...globalArgs,
    file: { type: 'positional', description: 'Path to JSON file with updates', required: true },
    'trigger-workflows': { type: 'boolean', description: 'Record automation events as single updates do: contact.updated for changed fields, subscription changes and segment entered or left (default: off)' }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.file, 'File')) {
      return
    }

    let body: UpdateContactBatchBody

    try {
      body = await readBatchFile(args.file, 'contacts')
      assertOnlyKeys({ ...body }, BATCH_FIELDS, 'Contacts file')
      body.contacts.forEach((contact, index) => {
        if (isJsonObject(contact)) assertOnlyKeys(contact, CONTACT_FIELDS, `Contact ${index + 1}`)
      })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const { contacts } = body
    const client = await createClient(getClientOpts(args))

    const triggerWorkflows = args['trigger-workflows']

    if (triggerWorkflows !== undefined) {
      body.triggerWorkflows = triggerWorkflows
    }

    try {
      const result = await withSpinner(
        { start: 'Updating contacts...' },
        () => client.put<ContactBatchResponse>('/contacts/batch', body)
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        batchSummary(result, `${result.successCount} updated, ${result.failedCount} failed`, `No contacts updated (${result.failedCount} failed)`)
        if (result.failedCount > 0) {
          warn(`${countOf(result.failedCount, 'error')}:`)
          for (const line of batchFailureLines(result, index => String(contacts[index]?.email ?? `#${index + 1}`))) {
            console.log(line)
          }
        }
      }
      if (result.failedCount > 0) {
        process.exitCode = 1
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
