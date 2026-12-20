import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseBooleanFlag } from '~/args/boolean-flag'
import { rejectConflictingFlags } from '~/args/conflicting-flags'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { clearableListEntries } from '~/args/list-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { parseNumericFlag } from '~/args/numeric-flag'
import { optionValues, repeatableOption } from '~/args/repeatable-option'
import { assertEmailFlag } from '~/input/email-rules'
import { type InboundSecurityConfig, printInboundSecurity } from '~/output/inbound-security'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'

export default defineCommand({
  meta: { name: 'update', description: 'Update inbound security config for a domain' },
  args: {
    ...globalArgs,
    'domain-id': { type: 'positional', description: 'Domain ID', required: true },
    'dmarc-strict': { type: 'string', description: 'Reject mail failing DMARC: true or false' },
    'spf-required': { type: 'string', description: 'Require SPF pass: true or false' },
    'spam-threshold': { type: 'string', description: 'Spam score threshold: a positive number, or null to use the default' },
    'catch-all-enabled': { type: 'string', description: 'Accept any local part: true or false' },
    'accepted-recipients': repeatableOption({ type: 'string', description: 'Comma-separated full recipient addresses; used when catch-all delivery is off (empty string clears the list)' }),
    'max-attachment-size': { type: 'string', description: 'Max attachment size in bytes' },
    'allowed-mime-types': repeatableOption({ type: 'string', description: 'Comma-separated MIME types (use empty string to clear)' }),
    'allowed-mime-types-json': { type: 'string', description: 'Exact MIME type array as JSON; preserves commas and whitespace in items' }
  },
  async run({ args, cmd }) {
    if (rejectEmptyFlags(args, ['allowed-mime-types-json']) || rejectConflictingFlags(args, ['allowed-mime-types', 'allowed-mime-types-json'])) {
      return
    }

    const body: Record<string, boolean | number | string[] | null> = {}

    let dmarc: boolean | undefined
    let spf: boolean | undefined
    let catchAll: boolean | undefined

    try {
      dmarc = parseBooleanFlag(args['dmarc-strict'], '--dmarc-strict')
      spf = parseBooleanFlag(args['spf-required'], '--spf-required')
      catchAll = parseBooleanFlag(args['catch-all-enabled'], '--catch-all-enabled')
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (dmarc !== undefined) {
      body.dmarcStrict = dmarc
    }

    if (spf !== undefined) {
      body.spfRequired = spf
    }

    if (args['spam-threshold'] !== undefined) {
      const raw = String(args['spam-threshold'])

      try {
        body.spamThreshold = raw.trim().toLowerCase() === 'null'
          ? null
          : parseNumericFlag('--spam-threshold', raw, { integer: false, minimum: 0, exclusiveMinimum: true, invalid: 'Invalid --spam-threshold. Use a positive number or "null".' })
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (catchAll !== undefined) {
      body.catchAllEnabled = catchAll
    }

    if (args['accepted-recipients'] !== undefined) {
      try {
        body.acceptedRecipients = clearableListEntries('accepted-recipients', optionValues(cmd, 'accepted-recipients', args['accepted-recipients']) ?? [])
        assertEmailFlag('--accepted-recipients', body.acceptedRecipients, 'acceptedRecipient')
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args['max-attachment-size'] !== undefined) {
      try {
        body.maxAttachmentSize = parseNumericFlag('--max-attachment-size', String(args['max-attachment-size']), { integer: true, minimum: 0, exclusiveMinimum: true, invalid: 'Invalid --max-attachment-size. Use a positive integer.' })
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args['allowed-mime-types-json'] !== undefined) {
      try {
        const parsed: unknown = JSON.parse(String(args['allowed-mime-types-json']))

        if (!Array.isArray(parsed) || !parsed.every(item => typeof item === 'string')) {
          throw new Error()
        }

        body.allowedMimeTypes = parsed
      } catch {
        error('Invalid --allowed-mime-types-json. Use a JSON array of strings.')
        process.exitCode = 1

        return
      }
    }

    if (args['allowed-mime-types'] !== undefined) {
      try {
        body.allowedMimeTypes = clearableListEntries('allowed-mime-types', optionValues(cmd, 'allowed-mime-types', args['allowed-mime-types']) ?? [])
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (rejectEmptyUpdate(body, [
      'dmarc-strict',
      'spf-required',
      'spam-threshold',
      'catch-all-enabled',
      'accepted-recipients',
      'max-attachment-size',
      'allowed-mime-types',
      'allowed-mime-types-json'
    ])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const cfg = await withSpinner(
        { start: 'Updating security config...', success: 'Security config updated' },
        () => client.put<InboundSecurityConfig>(apiPath`/inbound-settings/security/${args['domain-id']}`, body)
      )

      if (isJsonOutput(args)) {
        json(cfg)

        return
      }

      printInboundSecurity(cfg)
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
