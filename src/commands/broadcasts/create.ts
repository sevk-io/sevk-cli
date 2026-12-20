import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { isCapabilityRestriction } from '~/api/capability-restriction'
import { createClient, SevkApiError } from '~/api/client'
import { listAll } from '~/api/list-all'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseNullableBooleanFlag } from '~/args/boolean-flag'
import { rejectConflictingFlags } from '~/args/conflicting-flags'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { reportMissingFlags } from '~/args/missing-flags'
import { optionValues, repeatableOption } from '~/args/repeatable-option'
import type { BroadcastVariant } from '~/args/variant-flag'
import { parseVariantOptions } from '~/args/variant-flag'
import {
  AB_TEST_DEFAULTS,
  type AbTestConfig,
  abTestHelp,
  parseAbTestShorthand
} from '~/input/ab-test'
import { assertBroadcastRelationships, assertBroadcastTarget } from '~/input/broadcast-input'
import { rejectInvalidEmails } from '~/input/email-rules'
import { readNonEmptyTextFile } from '~/input/text-file'
import { followUpCommand } from '~/output/command-hint'
import {
  error,
  isInteractive,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { audienceHint } from '~/prompts/audience-pick'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'
import { selectOption } from '~/prompts/select-option'
import { promptSenderAddress } from '~/prompts/sender-address'
import type { Audience as AudienceRecord } from '~/types/audience-record'
import { BROADCAST_STYLES, BROADCAST_TARGET_TYPES } from '~/types/broadcast'
import type { Domain as DomainResponse } from '~/types/domain'

type Domain = Pick<DomainResponse, 'id' | 'domain' | 'region' | 'verified'>

type Audience = Pick<AudienceRecord, 'id' | 'name' | 'contactsCount'>

interface CreatedBroadcast {
  id: string
}

export default defineCommand({
  meta: { name: 'create', description: 'Create a broadcast' },
  args: {
    ...globalArgs,
    name: { type: 'string', description: 'Broadcast name' },
    subject: { type: 'string', description: 'Email subject' },
    email: { type: 'string', description: 'Sender email (must belong to the domain)' },
    'sender-name': { type: 'string', description: 'Sender display name' },
    'domain-id': { type: 'string', description: 'Project domain ID to send from (verify it before sending)' },
    'reply-to': { type: 'string', description: 'Reply-to email' },
    'reply-to-inbound': { type: 'boolean', description: 'Route replies to your inbound address (mutually exclusive with --reply-to)' },
    'include-list-unsubscribe-header': { type: 'boolean', description: 'Toggle RFC 8058 List-Unsubscribe headers (default on)' },
    body: { type: 'string', description: 'Body content (sevk markup or HTML, depending on --style)' },
    'body-file': { type: 'string', description: 'Read body content from file' },
    style: { type: 'string', description: 'Body style: MARKUP (default) or HTML' },
    'target-type': { type: 'string', description: 'Target type: AUDIENCE (default), TOPIC, SEGMENT, or ALL' },
    'audience-id': { type: 'string', description: 'Target audience ID (for AUDIENCE)' },
    'topic-id': { type: 'string', description: 'Target topic ID (for TOPIC)' },
    'segment-id': { type: 'string', description: 'Target segment ID (for SEGMENT)' },
    'scheduled-at': { type: 'string', description: 'ISO timestamp saved on the draft; run `sevk broadcasts send` to queue it for that time' },
    'open-tracking': { type: 'string', description: 'Open tracking: on|off|default (default falls back to domain setting)' },
    'click-tracking': { type: 'string', description: 'Click tracking: on|off|default (default falls back to domain setting)' },
    'ab-test-percent': { type: 'string', description: abTestHelp(true).percent },
    'ab-test-eval-minutes': { type: 'string', description: abTestHelp(true).minutes },
    'ab-test-metric': { type: 'string', description: abTestHelp(true).metric },
    variant: repeatableOption({ type: 'string', description: 'Variant JSON object, repeatable, two to four in all. Example: --variant \'{"label":"A","subject":"Hello"}\' --variant \'{"label":"B","subject":"Hi"}\'' }),
    variants: { type: 'string', description: 'A/B variants as a JSON array of two to four. Example: --variants \'[{"label":"A","subject":"Hi"},{"label":"B","subject":"Hello"}]\'' }
  },
  async run({ args, cmd }) {
    if (
      rejectEmptyFlags(args, ['name', 'subject', 'sender-name', 'email', 'domain-id', 'reply-to', 'body', 'body-file', 'audience-id', 'topic-id', 'segment-id', 'variants']) ||
      rejectConflictingFlags(args, ['body', 'body-file']) ||
      rejectConflictingFlags(args, ['variant', 'variants']) ||
      rejectInvalidEmails(args, { email: 'broadcastSender', 'reply-to': 'broadcastReplyTo' })
    ) {
      return
    }

    let { name, subject } = args
    let email = args.email
    let senderName = args['sender-name']
    let domainId = args['domain-id']
    let body = args.body
    let style: typeof BROADCAST_STYLES[number]
    let targetType: typeof BROADCAST_TARGET_TYPES[number]

    try {
      style = parseEnumFlag(args.style, '--style', BROADCAST_STYLES, {
        defaultValue: 'MARKUP',
        uppercase: true
      })
      targetType = parseEnumFlag(args['target-type'], '--target-type', BROADCAST_TARGET_TYPES, {
        defaultValue: 'AUDIENCE',
        uppercase: true
      })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    let variants: BroadcastVariant[] | undefined

    try {
      variants = parseVariantOptions({ variants: args.variants, variant: optionValues(cmd, 'variant', args.variant) }) ?? undefined
      assertBroadcastRelationships({ variants, replyTo: args['reply-to'], replyToInbound: args['reply-to-inbound'] })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const hasAbTestFlags =
      args['ab-test-percent'] !== undefined ||
      args['ab-test-eval-minutes'] !== undefined ||
      args['ab-test-metric'] !== undefined

    if (!variants && hasAbTestFlags) {
      usageError('variants and abTest must be provided together')
      process.exitCode = 1

      return
    }

    let openTracking: boolean | null | undefined
    let clickTracking: boolean | null | undefined
    let abTest: AbTestConfig | undefined

    try {
      openTracking = parseNullableBooleanFlag(args['open-tracking'], '--open-tracking')
      clickTracking = parseNullableBooleanFlag(args['click-tracking'], '--click-tracking')

      if (variants) {
        abTest = {
          ...AB_TEST_DEFAULTS,
          ...parseAbTestShorthand({ percent: args['ab-test-percent'], minutes: args['ab-test-eval-minutes'], metric: args['ab-test-metric'] })
        }
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    let audienceId = args['audience-id']
    const topicId = args['topic-id']
    const segmentId = args['segment-id']

    if (args['body-file']) {
      const fileContent = await readNonEmptyTextFile('--body-file', args['body-file'])

      if (fileContent === undefined) {
        return
      }

      body = fileContent
    }

    const missingRequired = !name || !subject || !domainId || !senderName || (targetType === 'AUDIENCE' && !audienceId)

    if (isInteractive() && (missingRequired || !email)) {
      const client = await createClient(getClientOpts(args))
      let askedRequired = false

      if (!name && canPrompt()) {
        askedRequired = true

        const result = await p.text({ message: 'Broadcast name', validate: requiredAnswer() })

        if (p.isCancel(result)) {
          return
        }

        name = result
      }

      if (!domainId || !email) {
        let domain: Domain | undefined

        if (domainId) {
          if (!email && canPrompt()) {
            const givenDomainId = domainId

            try {
              domain = await withSpinner(
                { start: 'Loading domain...' },
                () => client.get<Domain>(apiPath`/domains/${givenDomainId}`).catch((err: unknown) => {
                  if (isCapabilityRestriction(err) || (err instanceof SevkApiError && err.statusCode === 404)) {
                    return undefined
                  }

                  throw err
                })
              )
            } catch (err: unknown) {
              error(err)
              process.exitCode = 1

              return
            }
          }
        } else {
          let domains: Domain[] = []

          const choosing = canPrompt()

          try {
            const result = await withSpinner(
              { start: 'Loading domains...' },
              () => listAll<Domain>(
                client,
                '/domains',
                { verified: 'true' },
                (found) => !choosing && found.filter((d) => d.verified).length > 1
              )
            )

            domains = result.filter((d) => d.verified)
          } catch (err: unknown) {
            error(err)
            process.exitCode = 1

            return
          }

          if (domains.length === 0) {
            error(`No verified domains found. Add and verify a domain first with \`${followUpCommand('sevk domains create', args)}\`.`)
            process.exitCode = 1

            return
          }

          if (domains.length === 1) {
            domain = domains[0]
          } else if (choosing) {
            askedRequired = true

            const result = await p.select({
              message: 'Select a verified domain',
              options: domains.map((d) => selectOption(d.id, d.domain, d.region))
            })

            if (p.isCancel(result)) {
              return
            }

            domain = domains.find((d) => d.id === result)
          }

          if (domain) {
            domainId = domain.id
          }
        }

        if (domain && !email && canPrompt()) {
          const picked = await promptSenderAddress(domain.domain, 'Sender email', 'broadcastSender')

          if (picked === undefined) {
            return
          }

          email = picked
        }
      }

      if (!senderName && canPrompt()) {
        askedRequired = true

        const result = await p.text({
          message: 'Sender display name',
          placeholder: 'My App',
          validate: requiredAnswer()
        })

        if (p.isCancel(result)) {
          return
        }

        senderName = result
      }

      if (!subject && canPrompt()) {
        askedRequired = true

        const result = await p.text({ message: 'Subject', validate: requiredAnswer() })

        if (p.isCancel(result)) {
          return
        }

        subject = result as string
      }

      if (targetType === 'AUDIENCE' && !audienceId && canPrompt()) {
        let audiences: Audience[]

        try {
          audiences = await withSpinner(
            { start: 'Loading audiences...' },
            () => listAll<Audience>(client, '/audiences')
          )
        } catch (err: unknown) {
          error(err)
          process.exitCode = 1

          return
        }

        if (audiences.length === 0) {
          error(`No audiences found. Create one first with \`${followUpCommand('sevk audiences create', args)}\`, or pick another --target-type.`)
          process.exitCode = 1

          return
        }

        askedRequired = true

        const result = await p.select({
          message: 'Target audience',
          options: audiences.map((a) => selectOption(a.id, a.name, audienceHint(a)))
        })

        if (p.isCancel(result)) {
          return
        }

        audienceId = result
      }

      let source = 'none'

      if (askedRequired && body === undefined && args.variant === undefined && args.variants === undefined && canPrompt()) {
        const picked = await p.select({
          message: 'Content',
          options: [
            { value: 'write', label: style === 'HTML' ? 'Write HTML' : 'Write sevk markup' },
            { value: 'file', label: 'From file' },
            { value: 'none', label: 'No content yet' }
          ]
        })

        if (p.isCancel(picked)) {
          return
        }

        source = picked
      }

      if (source !== 'none') {
        const entered = await p.text({
          message: source === 'file' ? 'File path' : 'Content',
          placeholder: source === 'file' ? 'newsletter.sevk' : '<section><paragraph>Hello</paragraph></section>',
          validate: requiredAnswer()
        })

        if (p.isCancel(entered)) {
          return
        }

        if (source === 'file') {
          const fileContent = await readNonEmptyTextFile('Content file', entered)

          if (fileContent === undefined) {
            return
          }

          body = fileContent
        } else {
          body = entered
        }
      }
    }

    if (!name || !subject || !senderName || !domainId) {
      reportMissingFlags({ name, subject, 'sender-name': senderName, 'domain-id': domainId })

      return
    }

    try {
      assertBroadcastTarget({ targetType, audienceId, topicId, segmentId })
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    const payload: Record<string, unknown> = {
      name,
      subject,
      senderName,
      domainId,
      style,
      targetType
    }

    if (email) {
      payload.email = email
    }

    if (args['reply-to']) {
      payload.replyTo = args['reply-to']
    }

    if (args['reply-to-inbound'] !== undefined) {
      payload.replyToInbound = args['reply-to-inbound']
    }

    if (args['include-list-unsubscribe-header'] !== undefined) {
      payload.includeListUnsubscribeHeader = args['include-list-unsubscribe-header']
    }

    if (body !== undefined) {
      payload.body = body
    }

    if (audienceId) {
      payload.audienceId = audienceId
    }

    if (topicId) {
      payload.topicId = topicId
    }

    if (segmentId) {
      payload.segmentId = segmentId
    }

    if (args['scheduled-at']) {
      payload.scheduledAt = args['scheduled-at']
    }

    if (openTracking !== undefined && openTracking !== null) {
      payload.openTracking = openTracking
    }

    if (clickTracking !== undefined && clickTracking !== null) {
      payload.clickTracking = clickTracking
    }

    if (variants && abTest) {
      payload.variants = variants
      payload.abTest = abTest
    }

    try {
      const broadcast = await withSpinner(
        { start: 'Creating broadcast...' },
        () => client.post<CreatedBroadcast>('/broadcasts', payload)
      )

      if (isJsonOutput(args)) {
        json(broadcast)
      } else {
        success(`Broadcast created (${broadcast.id})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
