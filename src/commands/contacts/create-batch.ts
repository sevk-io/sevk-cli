import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags, rejectEmptyOperand } from '~/args/empty-flag'
import {
  invalidCsvRows,
  parseContactCsv,
  withCsvRowFields,
  withCsvRows
} from '~/input/contact-csv'
import { contactFileFormat } from '~/input/contact-file-format'
import type { CreateContactBatchBody } from '~/input/contact-input'
import { batchBody, parseJsonFile } from '~/input/json-file'
import { readUtf8File } from '~/input/utf8-file'
import { batchFailureLines, batchSummary } from '~/output/batch-results'
import { error, json } from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'
import type { ContactBatchResponse } from '~/types/contact-summary'

export default defineCommand({
  meta: { name: 'create-batch', description: 'Create a batch of contacts from a CSV or JSON file' },
  args: {
    ...globalArgs,
    file: { type: 'positional', description: 'Path to a .csv or .json file (any other file is JSON when it starts with [ or {); JSON accepts an array or {contacts:[...]}', required: true },
    'audience-id': { type: 'string', description: 'Target audience ID' },
    'topic-id': { type: 'string', description: 'Target topic ID (also attaches to the topic\'s parent audience)' },
    'trigger-workflows': { type: 'boolean', description: 'Record automation events as single writes do: contact.created for new contacts and segment entered or left (default: off)' }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.file, 'File') || rejectEmptyFlags(args, ['audience-id', 'topic-id'])) {
      return
    }

    let body: CreateContactBatchBody
    let rows: ReturnType<typeof parseContactCsv> = []

    try {
      const content = await readUtf8File(args.file)

      if (contactFileFormat(args.file, content) === 'json') {
        body = batchBody(args.file, parseJsonFile(args.file, content), 'contacts')
      } else {
        rows = parseContactCsv(content)
        body = { contacts: rows.flatMap(row => 'contact' in row ? [row.contact] : []) }
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const { contacts } = body
    const invalidRows = invalidCsvRows(rows)

    if (args['audience-id']) {
      body.audienceId = args['audience-id']
    }

    if (args['topic-id']) {
      body.topicId = args['topic-id']
    }

    const triggerWorkflows = args['trigger-workflows']

    if (triggerWorkflows !== undefined) {
      body.triggerWorkflows = triggerWorkflows
    }

    try {
      let result: ContactBatchResponse

      if (invalidRows.length > 0) {
        result = { results: invalidRows, successCount: 0, failedCount: invalidRows.length }
      } else {
        const client = await createClient(getClientOpts(args))

        result = withCsvRows(rows, await withSpinner(
          {
            start: `Creating ${countOf(contacts.length, 'contact')}...`
          },
          () => client.post<ContactBatchResponse>('/contacts/batch', body)
        ))
      }

      if (isJsonOutput(args)) {
        json(result)
      } else {
        batchSummary(result, `${countOf(result.successCount, 'row')} processed${result.failedCount > 0 ? `, ${result.failedCount} failed` : ''}`, `Import rejected: no contacts imported (${result.failedCount} failed)`)

        for (const line of batchFailureLines(result, (index, failure) =>
          failure.row === undefined ? String(contacts[index]?.email ?? `#${index + 1}`) : `row ${failure.row}`)) {
          console.log(line)
        }
      }
      if (result.failedCount > 0) {
        process.exitCode = 1
      }
    } catch (err: unknown) {
      error(withCsvRowFields(rows, err))
      process.exitCode = 1

      return
    }
  }
})
