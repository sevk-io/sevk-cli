import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { type IdempotencyHeader, idempotencyHeader } from '~/api/idempotency-key'
import { listAll } from '~/api/list-all'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { listEntries } from '~/args/list-flag'
import { optionValues, repeatableOption } from '~/args/repeatable-option'
import { assertEmailFlag } from '~/input/email-rules'
import { CliError } from '~/lib/cli-error'
import { broadcastHint, type BroadcastSummary } from '~/output/broadcast-label'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'
import { selectOption } from '~/prompts/select-option'
import type { BroadcastTestResult } from '~/types/broadcast'

const MAX_TEST_RECIPIENTS = 10

const testRecipients = (values: readonly string[]): string[] => {
  const emails = listEntries('emails', values)

  assertEmailFlag('--emails', emails, 'testRecipient')

  if (emails.length > MAX_TEST_RECIPIENTS) {
    throw new CliError('VALIDATION_ERROR', `Test recipients must contain between 1 and ${MAX_TEST_RECIPIENTS} email addresses.`)
  }

  return emails
}

export default defineCommand({
  meta: { name: 'test', description: 'Send a test email for a broadcast' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: false },
    'idempotency-key': { type: 'string', description: 'Optional Idempotency-Key header (1-255 chars). Retries with the same key and body within 24h replay the response only if sevk queued the test emails. A rejected request releases its key.' },
    emails: repeatableOption({ type: 'string', description: 'Test recipient email(s), comma-separated (max 10)' })
  },
  async run({ args, cmd }) {
    if (rejectEmptyFlags(args, ['idempotency-key'])) {
      return
    }

    let id = args.id
    let emails: string[] | undefined
    let extraHeaders: IdempotencyHeader | undefined

    try {
      const given = optionValues(cmd, 'emails', args.emails)

      emails = given === undefined ? undefined : testRecipients(given)
      extraHeaders = idempotencyHeader(args['idempotency-key'])
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (canPrompt() && id !== '') {
      if (!id) {
        let broadcasts: BroadcastSummary[]

        try {
          const result = await withSpinner(
            { start: 'Loading broadcasts...' },
            async () => listAll<BroadcastSummary>(await createClient(getClientOpts(args)), '/broadcasts')
          )

          broadcasts = result
        } catch (err: unknown) {
          error(err)
          process.exitCode = 1

          return
        }

        if (broadcasts.length === 0) {
          error('No broadcasts found.')
          process.exitCode = 1

          return
        }

        const result = await p.select({
          message: 'Select broadcast',
          options: broadcasts.map((b) => selectOption(b.id, b.name || b.subject, broadcastHint(b)))
        })

        if (p.isCancel(result)) {
          return
        }

        id = result as string
      }

      if (!emails) {
        const result = await p.text({
          message: 'Send test to',
          placeholder: 'you@example.com',
          validate: requiredAnswer()
        })

        if (p.isCancel(result)) {
          return
        }

        try {
          emails = testRecipients([result])
        } catch (err: unknown) {
          error(err)
          process.exitCode = 1

          return
        }
      }
    }

    if (!id) {
      usageError('Broadcast ID is required.')
      process.exitCode = 1

      return
    }

    if (!emails) {
      usageError('Recipient is required. Use --emails.')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    try {
      const result = await withSpinner(
        { start: 'Queueing test emails...' },
        () => client.post<BroadcastTestResult>(
          apiPath`/broadcasts/${id}/test`,
          { emails },
          extraHeaders
        )
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        success(`${countOf(result.testEmailCount, 'test email')} queued for ${emails.join(', ')}`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
