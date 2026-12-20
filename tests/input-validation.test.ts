import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, test } from 'bun:test'

import { idempotencyHeader } from '../src/api/idempotency-key'
import { parseActivityActionList } from '../src/args/activity-action'
import { parseEnumFlag } from '../src/args/enum-flag'
import { parseWebhookEventList, WEBHOOK_EVENT_TYPES } from '../src/args/webhook-event'
import createBroadcast from '../src/commands/broadcasts/create'
import { buildDomainsListQuery } from '../src/commands/domains/list'
import sendEmail from '../src/commands/emails/send'
import { parseAbTestFlag } from '../src/input/ab-test'
import {
  assertBroadcastRelationships,
  assertBroadcastTarget,
  assertUpdateBroadcastRelationships
} from '../src/input/broadcast-input'
import { parseSegmentDefinition } from '../src/input/segment-input'
import { runCliCommand } from './helpers/command'

const thrownBy = (run: () => unknown): unknown => {
  try {
    run()
  } catch (err: unknown) {
    return err
  }

  return undefined
}

describe('CLI request input validation', () => {
  test('send posts custom headers alongside threading', async () => {
    const custom = { 'X-Ticket-ID': crypto.randomUUID(), 'X-Label': 'Eylül faturası' }
    const result = await runCliCommand(sendEmail, [
      '--from', 'sender@example.com', '--to', 'person@example.com',
      '--subject', 'Receipt', '--text', 'Hello',
      '--headers', JSON.stringify({ 'In-Reply-To': '<parent@example.com>', ...custom })
    ])

    expect(result.exitCode, result.stderr.join('\n')).toBe(0)
    expect(result.requests).toHaveLength(1)
    expect(result.requests[0].body).toMatchObject({ headers: { 'In-Reply-To': '<parent@example.com>', ...custom } })
  })

  test('send rejects non-string custom header values before a request', async () => {
    const result = await runCliCommand(sendEmail, [
      '--from', 'sender@example.com', '--to', 'person@example.com',
      '--subject', 'Receipt', '--text', 'Hello', '--headers', '{"X-ID":42}'
    ])

    expect(result.exitCode).toBe(1)
    expect(result.requests).toHaveLength(0)
  })

  test('parses activity action filters as a non-empty allowlisted array', () => {
    expect(parseActivityActionList(['SENT, OPENED'])).toEqual(['SENT', 'OPENED'])
    expect(parseActivityActionList(['sent, opened'])).toEqual(['SENT', 'OPENED'])
    expect(() => parseActivityActionList([''])).toThrow('--action contains an empty entry')
    expect(() => parseActivityActionList(['SENT,UNKNOWN'])).toThrow('--action must be one of: REQUESTED, SENT')
  })

  test('normalizes enum flags and rejects unsupported values', () => {
    const values = ['HTML', 'MARKUP'] as const

    expect(parseEnumFlag('html', '--style', values, { uppercase: true })).toBe('HTML')
    expect(parseEnumFlag(undefined, '--style', values, { defaultValue: 'HTML' })).toBe('HTML')
    expect(() => parseEnumFlag('', '--style', values, { defaultValue: 'HTML' }))
      .toThrow('--style must not be empty')
    expect(() => parseEnumFlag('text', '--style', values, { uppercase: true }))
      .toThrow('--style must be one of: HTML, MARKUP')
  })

  test('keeps both boolean values in the domains verified query', () => {
    expect(buildDomainsListQuery({}, undefined)).toEqual({})
    expect(buildDomainsListQuery({}, true)).toEqual({ verified: 'true' })
    expect(buildDomainsListQuery({}, false)).toEqual({ verified: 'false' })
  })

  test('send posts file and inline attachments without caller-declared size', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'sevk-cli-attachments-'))
    const path = join(directory, 'note.txt')
    writeFileSync(path, 'Hello')
    try {
      const result = await runCliCommand(sendEmail, [
        '--from', 'sender@example.com', '--to', 'person@example.com',
        '--subject', 'Hello', '--text', 'Hello',
        '--attach', path, '--inline', `${path}:note`
      ])

      expect(result.exitCode, result.stderr.join('\n')).toBe(0)
      expect(result.requests).toHaveLength(1)
      expect(result.requests[0].url.pathname).toBe('/emails')
      expect(result.requests[0].method).toBe('POST')
      expect(result.requests[0].body).toMatchObject({
        attachments: [
          { filename: 'note.txt', content: 'SGVsbG8=', contentType: 'text/plain' },
          { filename: 'note.txt', content: 'SGVsbG8=', contentType: 'text/plain', contentId: 'note' }
        ]
      })
      const { attachments } = result.requests[0].body as { attachments: Record<string, unknown>[] }
      for (const attachment of attachments) {
        expect(attachment).not.toHaveProperty('size')
        expect(attachment).not.toHaveProperty('cid')
      }
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  test('send rejects a --cid filename that matches no attachment before sending', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'sevk-cli-attachments-'))
    const path = join(directory, 'logo.png')
    writeFileSync(path, 'png')
    try {
      const result = await runCliCommand(sendEmail, [
        '--from', 'sender@example.com', '--to', 'person@example.com',
        '--subject', 'Hello', '--text', 'Hello',
        '--attach', path, '--cid', 'log.png:brand'
      ])

      expect(result.exitCode).toBe(1)
      expect(result.stderr.join('\n')).toContain('log.png')
      expect(JSON.parse(result.stderr.join('\n'))).toMatchObject({ code: 'USAGE_ERROR' })
      expect(result.requests).toHaveLength(0)
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  test('send marks the attachment named by --cid as inline', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'sevk-cli-attachments-'))
    const path = join(directory, 'logo.png')
    writeFileSync(path, 'png')
    try {
      const result = await runCliCommand(sendEmail, [
        '--from', 'sender@example.com', '--to', 'person@example.com',
        '--subject', 'Hello', '--text', 'Hello',
        '--attach', path, '--cid', 'logo.png:brand'
      ])

      expect(result.exitCode, result.stderr.join('\n')).toBe(0)
      expect(result.requests).toHaveLength(1)
      expect(result.requests[0].body).toMatchObject({
        attachments: [{ filename: 'logo.png', contentType: 'image/png', contentId: 'brand' }]
      })
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  test('rejects malformed segment rules', () => {
    expect(() => parseSegmentDefinition({
      rules: [{ field: 'email', operator: 'unknown', value: 'x' }],
      operator: 'AND'
    }, true)).toThrow('invalid operator')

    expect(() => parseSegmentDefinition({
      rules: [],
      operator: 'XOR'
    }, true)).toThrow('operator must be AND or OR')

    expect(() => parseSegmentDefinition({
      rules: [{ field: 'email', operator: 'EQUALS', value: 'x', groupId: 'missing' }],
      operator: 'AND',
      groups: [{ id: 'declared', operator: 'AND' }]
    }, true)).toThrow('Every rule groupId must reference a declared group')

    expect(() => parseSegmentDefinition({
      rules: [{ field: 'email', operator: 'EQUALS', value: 'x', groupId: 'known' }],
      operator: 'AND',
      groups: [{ id: 'known', operator: 'AND' }]
    }, true)).not.toThrow()
  })

  test('rejects incomplete A/B test config', () => {
    expect(() => parseAbTestFlag('{"testPercent":20}')).toThrow('evalAfterMinutes must be an integer')
  })

  test('rejects invalid broadcast create relationships', () => {
    const base = {
      name: 'Newsletter',
      subject: 'Hello',
      senderName: 'Sevk',
      domainId: 'domain_1'
    }
    const abTest = { testPercent: 20, evalAfterMinutes: 60 }

    expect(() => assertBroadcastRelationships({
      ...base,
      targetType: 'ALL',
      variants: [
        { label: 'same', subject: 'A' },
        { label: 'same', subject: 'B' }
      ],
      abTest
    })).toThrow('Variant labels must be unique')
    expect(() => assertBroadcastRelationships({
      ...base,
      targetType: 'ALL',
      replyTo: 'reply@example.com',
      replyToInbound: true
    })).toThrow('--reply-to and --reply-to-inbound cannot both be set')
  })

  test.each([
    ['AUDIENCE', 'audience-id'],
    ['TOPIC', 'topic-id'],
    ['SEGMENT', 'segment-id']
  ])('broadcast create with a %s target and no --%s is a usage error before a request', async (targetType, flag) => {
    const result = await runCliCommand(createBroadcast, [
      '--name=Newsletter', '--subject=Hello', '--sender-name=Sevk', '--domain-id=domain-1', `--target-type=${targetType}`
    ])

    expect(result.exitCode).toBe(1)
    expect(result.requests).toHaveLength(0)
    expect(JSON.parse(result.stderr.join('\n'))).toEqual({ code: 'USAGE_ERROR', message: `${targetType} target requires --${flag}` })
  })

  test.each([
    ['AUDIENCE', 'audience-id', 'audienceId'],
    ['TOPIC', 'topic-id', 'topicId'],
    ['SEGMENT', 'segment-id', 'segmentId']
  ])('broadcast create with a %s target sends its --%s', async (targetType, flag, field) => {
    const result = await runCliCommand(createBroadcast, [
      '--name=Newsletter', '--subject=Hello', '--sender-name=Sevk', '--domain-id=domain-1', `--target-type=${targetType}`, `--${flag}=target-1`
    ])

    expect(result.exitCode, result.stderr.join('\n')).toBe(0)
    expect(result.requests.map(request => `${request.method} ${request.url.pathname}`)).toEqual(['POST /broadcasts'])
    expect(result.requests[0].body).toMatchObject({ targetType, [field]: 'target-1' })
  })

  test('rejects invalid broadcast update relationships', () => {
    expect(() => assertUpdateBroadcastRelationships({ audienceId: null }))
      .toThrow('--target-type is required when changing a target id')
    expect(() => assertUpdateBroadcastRelationships({ targetType: 'AUDIENCE' }))
      .toThrow('AUDIENCE target requires --audience-id')
    expect(() => assertUpdateBroadcastRelationships({ targetType: 'TOPIC' }))
      .toThrow('TOPIC target requires --topic-id')
    expect(() => assertUpdateBroadcastRelationships({ targetType: 'SEGMENT' }))
      .toThrow('SEGMENT target requires --segment-id')
    expect(() => assertUpdateBroadcastRelationships({
      variants: null,
      abTest: { testPercent: 20, evalAfterMinutes: 60 }
    })).toThrow('variants: null clears the A/B test')
    expect(() => assertUpdateBroadcastRelationships({
      replyTo: 'reply@example.com',
      replyToInbound: true
    })).toThrow('--reply-to and --reply-to-inbound cannot both be set')
  })

  test('rejects incomplete broadcast targets', () => {
    expect(() => assertBroadcastTarget({ targetType: 'AUDIENCE' }))
      .toThrow('AUDIENCE target requires --audience-id')
    expect(() => assertBroadcastTarget({ targetType: 'TOPIC' }))
      .toThrow('TOPIC target requires --topic-id')
    expect(() => assertBroadcastTarget({ targetType: 'SEGMENT' }))
      .toThrow('SEGMENT target requires --segment-id')
    expect(() => assertBroadcastTarget({ targetType: 'ALL' }))
      .not.toThrow()
  })

  test('rejects empty and unknown webhook event names before sending', () => {
    expect(parseWebhookEventList(['email.sent, broadcast.finished'])).toEqual([
      'email.sent',
      'broadcast.finished'
    ])
    expect(parseWebhookEventList(['workflow.execution.started,workflow.execution.completed,workflow.execution.exited,workflow.execution.failed,workflow.execution.cancelled'])).toEqual([
      'workflow.execution.started',
      'workflow.execution.completed',
      'workflow.execution.exited',
      'workflow.execution.failed',
      'workflow.execution.cancelled'
    ])
    for (const value of ['workflow.execution.paused', 'email.sent,totally.invalid', 'email.failed', 'EMAIL.SENT']) {
      expect(thrownBy(() => parseWebhookEventList([value])))
        .toMatchObject({ code: 'VALIDATION_ERROR', message: `--events must be one of: ${WEBHOOK_EVENT_TYPES.join(', ')}` })
    }
    expect(() => parseWebhookEventList(['']))
      .toThrow('--events contains an empty entry')
  })

  test('enforces the API idempotency-key wire constraints', () => {
    expect(idempotencyHeader(undefined)).toBeUndefined()
    expect(idempotencyHeader('retry-1')).toEqual({ 'Idempotency-Key': 'retry-1' })
    expect(() => idempotencyHeader('')).toThrow('between 1 and 255')
    expect(() => idempotencyHeader('x'.repeat(256))).toThrow('between 1 and 255')
    expect(() => idempotencyHeader('bad\nkey')).toThrow('printable ASCII')
  })

})
