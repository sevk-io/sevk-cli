import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseNullableBooleanFlag } from '~/args/boolean-flag'
import { rejectConflictingFlags } from '~/args/conflicting-flags'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { optionValues, repeatableOption } from '~/args/repeatable-option'
import type { BroadcastVariant } from '~/args/variant-flag'
import { parseVariantOptions } from '~/args/variant-flag'
import {
  AB_TEST_DEFAULTS,
  type AbTestConfig,
  abTestHelp,
  parseAbTestFlag,
  parseAbTestShorthand
} from '~/input/ab-test'
import { assertUpdateBroadcastRelationships } from '~/input/broadcast-input'
import { rejectInvalidEmails } from '~/input/email-rules'
import { readTextFile } from '~/input/text-file'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { BROADCAST_STYLES, BROADCAST_TARGET_TYPES, type BroadcastDetail } from '~/types/broadcast'

export default defineCommand({
  meta: { name: 'update', description: 'Update a draft broadcast' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: true },
    name: { type: 'string', description: 'Broadcast name' },
    subject: { type: 'string', description: 'Email subject' },
    'sender-name': { type: 'string', description: 'Sender display name' },
    email: { type: 'string', description: 'Sender email (must belong to the domain)' },
    'domain-id': { type: 'string', description: 'Project domain ID to send from (verify it before sending)' },
    'reply-to': { type: 'string', description: 'Reply-to email (empty string to clear)' },
    'reply-to-inbound': { type: 'boolean', description: 'Route replies to your inbound address (mutually exclusive with --reply-to)' },
    body: { type: 'string', description: 'Body content (sevk markup or HTML, depending on --style)' },
    'body-file': { type: 'string', description: 'Read body content from file' },
    style: { type: 'string', description: 'Body style: MARKUP or HTML' },
    'target-type': { type: 'string', description: 'Target type: AUDIENCE, TOPIC, SEGMENT, or ALL' },
    'audience-id': { type: 'string', description: 'Target audience ID' },
    'topic-id': { type: 'string', description: 'Target topic ID' },
    'segment-id': { type: 'string', description: 'Target segment ID' },
    'scheduled-at': { type: 'string', description: 'ISO timestamp saved on the draft, or "null" to clear it; run `sevk broadcasts send` to queue it for that time' },
    'include-list-unsubscribe-header': { type: 'boolean', description: 'Toggle RFC 8058 List-Unsubscribe headers' },
    'open-tracking': { type: 'string', description: 'Open tracking: on|off|default (default clears the override)' },
    'click-tracking': { type: 'string', description: 'Click tracking: on|off|default (default clears the override)' },
    'ab-test-percent': { type: 'string', description: abTestHelp(false).percent },
    'ab-test-eval-minutes': { type: 'string', description: abTestHelp(false).minutes },
    'ab-test-metric': { type: 'string', description: abTestHelp(false).metric },
    variant: repeatableOption({ type: 'string', description: 'Variant JSON object, repeatable, two to four in all. Example: --variant \'{"label":"A","subject":"Hello"}\' --variant \'{"label":"B","subject":"Hi"}\'' }),
    variants: { type: 'string', description: 'A/B variants as a JSON array' },
    'ab-test': { type: 'string', description: 'Exact A/B config object or null, independent of variants' },
    'remove-ab-test': { type: 'boolean', description: 'Remove the A/B test config and all variants from this draft' }
  },
  async run({ args, cmd }) {
    if (rejectEmptyFlags(args, ['name', 'subject', 'sender-name', 'email', 'domain-id', 'scheduled-at', 'variants', 'body-file', 'ab-test'])) {
      return
    }

    if (
      rejectConflictingFlags(args, ['body', 'body-file']) ||
      rejectConflictingFlags(args, ['variant', 'variants']) ||
      rejectInvalidEmails(args, { email: 'broadcastSender', 'reply-to': 'broadcastReplyTo' })
    ) {
      return
    }

    const payload: Record<string, unknown> = {}
    let abTestChange: Partial<Required<AbTestConfig>> | undefined

    if (args.name !== undefined) {
      payload.name = args.name
    }

    if (args.subject !== undefined) {
      payload.subject = args.subject
    }

    if (args['sender-name'] !== undefined) {
      payload.senderName = args['sender-name']
    }

    if (args.email !== undefined) {
      payload.email = args.email
    }

    if (args['domain-id'] !== undefined) {
      payload.domainId = args['domain-id']
    }

    if (args['reply-to'] !== undefined) {
      payload.replyTo = args['reply-to'] || null
    }

    if (args['reply-to-inbound'] !== undefined) {
      payload.replyToInbound = args['reply-to-inbound']
    }

    if (args.style !== undefined) {
      try {
        payload.style = parseEnumFlag(args.style, '--style', BROADCAST_STYLES, {
          uppercase: true
        })
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args['target-type'] !== undefined) {
      try {
        payload.targetType = parseEnumFlag(
          args['target-type'],
          '--target-type',
          BROADCAST_TARGET_TYPES,
          { uppercase: true }
        )
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args['audience-id'] !== undefined) {
      payload.audienceId = args['audience-id'] || null
    }

    if (args['topic-id'] !== undefined) {
      payload.topicId = args['topic-id'] || null
    }

    if (args['segment-id'] !== undefined) {
      payload.segmentId = args['segment-id'] || null
    }

    if (args['scheduled-at'] !== undefined) {
      payload.scheduledAt = args['scheduled-at'] === 'null' ? null : args['scheduled-at']
    }

    if (args['include-list-unsubscribe-header'] !== undefined) {
      payload.includeListUnsubscribeHeader = args['include-list-unsubscribe-header']
    }

    let openTracking: boolean | null | undefined
    let clickTracking: boolean | null | undefined

    try {
      openTracking = parseNullableBooleanFlag(args['open-tracking'], '--open-tracking')
      clickTracking = parseNullableBooleanFlag(args['click-tracking'], '--click-tracking')
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (openTracking !== undefined) {
      payload.openTracking = openTracking
    }

    if (clickTracking !== undefined) {
      payload.clickTracking = clickTracking
    }

    if (args.body !== undefined) {
      payload.body = args.body
    }

    if (args['body-file'] !== undefined) {
      payload.body = await readTextFile(args['body-file'])

      if (payload.body === undefined) {
        return
      }
    }

    const hasOtherAbTestFlags =
      args.variant !== undefined ||
      args.variants !== undefined ||
      args['ab-test'] !== undefined ||
      args['ab-test-percent'] !== undefined ||
      args['ab-test-eval-minutes'] !== undefined ||
      args['ab-test-metric'] !== undefined

    if (args['remove-ab-test'] && hasOtherAbTestFlags) {
      usageError('--remove-ab-test cannot be combined with variant or A/B config flags')
      process.exitCode = 1

      return
    }

    if (args['remove-ab-test']) {
      payload.variants = null
      payload.abTest = null
    } else {
      let variants: BroadcastVariant[] | null | undefined

      try {
        variants = parseVariantOptions({ variants: args.variants, variant: optionValues(cmd, 'variant', args.variant) }, true)
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }

      if (variants !== undefined) {
        payload.variants = variants
      }

      const givesAbTestShorthand =
        args['ab-test-percent'] !== undefined ||
        args['ab-test-eval-minutes'] !== undefined ||
        args['ab-test-metric'] !== undefined

      if (args['ab-test'] !== undefined && givesAbTestShorthand) {
        usageError('--ab-test cannot be combined with --ab-test-percent, --ab-test-eval-minutes or --ab-test-metric')
        process.exitCode = 1

        return
      }

      if (args['ab-test'] !== undefined) {
        try {
          payload.abTest = parseAbTestFlag(String(args['ab-test']))
        } catch (err: unknown) {
          error(err)
          process.exitCode = 1

          return
        }
      } else if (givesAbTestShorthand) {
        try {
          abTestChange = parseAbTestShorthand({ percent: args['ab-test-percent'], minutes: args['ab-test-eval-minutes'], metric: args['ab-test-metric'] })
        } catch (err: unknown) {
          error(err)
          process.exitCode = 1

          return
        }
      }
    }

    if (
      abTestChange?.testPercent !== undefined &&
      abTestChange.evalAfterMinutes !== undefined &&
      abTestChange.winnerMetric !== undefined
    ) {
      payload.abTest = {
        testPercent: abTestChange.testPercent,
        evalAfterMinutes: abTestChange.evalAfterMinutes,
        winnerMetric: abTestChange.winnerMetric
      }
      abTestChange = undefined
    }

    try {
      assertUpdateBroadcastRelationships({ ...payload, ...(abTestChange ? { abTest: abTestChange } : {}) })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (rejectEmptyUpdate({ ...payload, ...(abTestChange ? { abTest: abTestChange } : {}) }, [
      'name',
      'subject',
      'sender-name',
      'email',
      'domain-id',
      'reply-to',
      'reply-to-inbound',
      'body',
      'body-file',
      'style',
      'target-type',
      'audience-id',
      'topic-id',
      'segment-id',
      'scheduled-at',
      'include-list-unsubscribe-header',
      'open-tracking',
      'click-tracking',
      'ab-test-percent',
      'ab-test-eval-minutes',
      'ab-test-metric',
      'variant',
      'variants',
      'ab-test',
      'remove-ab-test'
    ])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    if (abTestChange) {
      const change = abTestChange

      try {
        const { abTest } = await client.get<Pick<BroadcastDetail, 'abTest'>>(apiPath`/broadcasts/${args.id}`)

        payload.abTest = {
          testPercent: abTest?.testPercent ?? AB_TEST_DEFAULTS.testPercent,
          evalAfterMinutes: abTest?.evalAfterMinutes ?? AB_TEST_DEFAULTS.evalAfterMinutes,
          winnerMetric: abTest?.winnerMetric ?? AB_TEST_DEFAULTS.winnerMetric,
          ...change
        }
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    try {
      const broadcast = await withSpinner(
        { start: 'Updating broadcast...' },
        () => client.put<unknown>(apiPath`/broadcasts/${args.id}`, payload)
      )

      if (isJsonOutput(args)) {
        json(broadcast)
      } else {
        success('Broadcast updated')
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
