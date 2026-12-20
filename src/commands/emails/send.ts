import { readFile, stat } from 'node:fs/promises'
import { basename, extname } from 'node:path'

import * as p from '@clack/prompts'
import { render } from 'sevk'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { whenForbidden } from '~/api/forbidden-fallback'
import { type IdempotencyHeader, idempotencyHeader } from '~/api/idempotency-key'
import { listAll } from '~/api/list-all'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { parseNullableBooleanFlag } from '~/args/boolean-flag'
import { rejectConflictingFlags } from '~/args/conflicting-flags'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { listEntries } from '~/args/list-flag'
import { reportMissingFlags } from '~/args/missing-flags'
import { optionValues, repeatableOption } from '~/args/repeatable-option'
import { attachmentPaths, isExistingFile, splitFileEntries } from '~/input/attachment-paths'
import { assertContentId } from '~/input/content-id'
import { contentTypeFor } from '~/input/content-type'
import type {
  EmailAttachment,
  SendEmailRequest
} from '~/input/email-input'
import { parseEmailHeaders } from '~/input/email-input'
import { assertRecipientList, assertRecipientTotal } from '~/input/email-recipients'
import { assertEmailFlag, emailAnswer } from '~/input/email-rules'
import { readNonEmptyTextFile } from '~/input/text-file'
import { CliError } from '~/lib/cli-error'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'
import { promptSenderAddress } from '~/prompts/sender-address'
import type { Domain as DomainResponse } from '~/types/domain'

const MAX_ATTACHMENTS = 10
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024

type Domain = Pick<DomainResponse, 'domain' | 'verified'>

interface SendResponse {
  ids: string[]
}

const separatorIndex = (entry: string, flag: '--cid' | '--inline'): number => {
  const searchFrom = flag === '--inline' && /^[A-Za-z]:[\\/]/.test(entry) ? 2 : 0

  return entry.indexOf(':', searchFrom)
}

const splitCidEntry = (entry: string, flag: '--cid' | '--inline'): [string, string] => {
  const idx = separatorIndex(entry, flag)

  if (idx <= 0 || idx === entry.length - 1) {
    const left = flag === '--cid' ? 'filename' : 'path'

    throw new CliError('VALIDATION_ERROR', `Invalid ${flag} value "${entry}". Expected "${left}:cid".`)
  }

  const contentId = entry.slice(idx + 1)

  assertContentId(flag, contentId)

  return [entry.slice(0, idx), contentId]
}

const wholeEntryFile = (entry: string, flag: '--cid' | '--inline'): string | undefined => {
  const idx = separatorIndex(entry, flag)

  return idx > 0 && !entry.slice(idx + 1).includes(',') ? entry.slice(0, idx) : undefined
}

const parseCidMap = async (
  raw: readonly string[] | undefined,
  attachedNames: ReadonlyMap<string, number>
): Promise<Map<string, string>> => {
  const map = new Map<string, string>()
  const entries = await splitFileEntries('cid', raw, {
    resolves: (candidate) => attachedNames.has(wholeEntryFile(candidate, '--cid') ?? ''),
    complete: (candidate) => wholeEntryFile(candidate, '--cid') !== undefined
  })

  for (const entry of entries) {
    const [filename, cid] = splitCidEntry(entry, '--cid')

    if (map.has(filename)) {
      throw new CliError('USAGE_ERROR', `--cid "${filename}" is given more than once. Use --inline <path>:<cid> for each file.`)
    }

    map.set(filename, cid)
  }

  return map
}

const parseInlineEntries = async (raw: readonly string[] | undefined): Promise<{ path: string, cid: string }[]> => {
  const out: { path: string, cid: string }[] = []
  const entries = await splitFileEntries('inline', raw, {
    resolves: async (candidate) => {
      const path = wholeEntryFile(candidate, '--inline')

      return path !== undefined && await isExistingFile(path)
    },
    complete: (candidate) => wholeEntryFile(candidate, '--inline') !== undefined
  })

  for (const entry of entries) {
    const [path, cid] = splitCidEntry(entry, '--inline')

    out.push({ path, cid })
  }

  return out
}

const loadMarkupFile = async (path: string): Promise<string | undefined> => {
  const markup = await readNonEmptyTextFile('Markup file', path)

  if (markup === undefined) {
    return
  }

  try {
    return render(markup)
  } catch (err: unknown) {
    error(err instanceof Error && err.message ? err.message : `Cannot render markup file: ${path}`)
    process.exitCode = 1

    return
  }
}

const exceedsTotal = (totalBytes: number): CliError => {
  return new CliError('VALIDATION_ERROR', `Attachments exceed ${MAX_ATTACHMENT_BYTES / 1024 / 1024} MiB total: ${totalBytes} bytes (limit ${MAX_ATTACHMENT_BYTES} bytes)`)
}

const assertAttachmentLimits = async (paths: string[]): Promise<void> => {
  if (paths.length > MAX_ATTACHMENTS) {
    throw new CliError('VALIDATION_ERROR', `Too many attachments: ${paths.length} (max ${MAX_ATTACHMENTS})`)
  }

  let totalBytes = 0

  for (const path of paths) {
    const stats = await stat(path).catch(() => {
      throw new CliError('VALIDATION_ERROR', `Cannot read file: ${path}`)
    })

    if (!stats.isFile()) {
      throw new CliError('VALIDATION_ERROR', `Attachment is not a regular file: ${path}`)
    }

    if (stats.size === 0) {
      throw new CliError('VALIDATION_ERROR', `Attachment is empty: ${path}`)
    }

    totalBytes += stats.size
  }

  if (totalBytes > MAX_ATTACHMENT_BYTES) {
    throw exceedsTotal(totalBytes)
  }
}

interface AttachmentSource {
  path: string
  filename: string
  contentId?: string
}

const loadAttachments = async (sources: AttachmentSource[]): Promise<EmailAttachment[]> => {
  const attachments: EmailAttachment[] = []
  let totalBytes = 0
  const readBounded = async (path: string): Promise<Buffer> => {
    const buf = await readFile(path).catch(() => {
      throw new CliError('VALIDATION_ERROR', `Cannot read file: ${path}`)
    })

    totalBytes += buf.byteLength

    if (totalBytes > MAX_ATTACHMENT_BYTES) {
      throw exceedsTotal(totalBytes)
    }

    return buf
  }

  for (const { path, filename, contentId } of sources) {
    const buf = await readBounded(path)
    const att: EmailAttachment = {
      filename,
      content: buf.toString('base64'),
      contentType: contentTypeFor(path)
    }

    if (contentId) {
      att.contentId = contentId
    }

    attachments.push(att)
  }

  return attachments
}

export default defineCommand({
  meta: { name: 'send', description: 'Send an email' },
  args: {
    ...globalArgs,
    from: { type: 'string', description: 'Sender (e.g. "Name <email@domain.com>")' },
    to: repeatableOption({ type: 'string', description: 'Recipient(s), comma-separated' }),
    subject: { type: 'string', description: 'Email subject' },
    html: { type: 'string', description: 'HTML body' },
    text: { type: 'string', description: 'Plain text body' },
    markup: { type: 'string', description: 'sevk markup body' },
    'html-file': { type: 'string', description: 'Read HTML from file' },
    'text-file': { type: 'string', description: 'Read text from file' },
    'markup-file': { type: 'string', description: 'Read sevk markup from file' },
    'reply-to': repeatableOption({ type: 'string', description: 'Reply-to address(es), comma-separated' }),
    cc: repeatableOption({ type: 'string', description: 'CC address(es), comma-separated' }),
    bcc: repeatableOption({ type: 'string', description: 'BCC address(es), comma-separated' }),
    attach: repeatableOption({ type: 'string', description: 'Attachment file path(s), comma-separated (max 10 files, 10 MiB total)' }),
    'open-tracking': { type: 'string', description: 'Open tracking: on|off|default (default uses the domain setting)' },
    'click-tracking': { type: 'string', description: 'Click tracking: on|off|default (default uses the domain setting)' },
    headers: { type: 'string', description: 'Email headers as a JSON object with string values' },
    cid: repeatableOption({ type: 'string', description: 'Mark attached files as inline by filename, "filename:cid" (comma-separated for multiple)' }),
    inline: repeatableOption({ type: 'string', description: 'Inline attachment(s), "path:cid" (comma-separated for multiple)' }),
    'idempotency-key': { type: 'string', description: 'Optional Idempotency-Key header (1-255 chars). Retries with the same key and body within 24h replay the stored response once sevk reserved the send. A request rejected before that, for example for quota or balance, releases its key.' },
    'scheduled-at': { type: 'string', description: 'RFC 3339 delivery time, up to 30 days ahead (attachments are not supported)' }
  },
  async run({ args, cmd }) {
    if (
      rejectEmptyFlags(args, ['from', 'subject', 'html', 'text', 'markup', 'html-file', 'text-file', 'markup-file', 'attach', 'cid', 'inline', 'headers', 'idempotency-key', 'scheduled-at']) ||
      rejectConflictingFlags(args, ['html', 'html-file', 'markup', 'markup-file']) ||
      rejectConflictingFlags(args, ['text', 'text-file'])
    ) {
      return
    }

    let { from, subject } = args
    let to: string[] | undefined
    let html = args.html
    let text = args.text
    let replyTo: string[] | undefined
    let cc: string[] | undefined
    let bcc: string[] | undefined
    let attachedFiles: AttachmentSource[]
    let attachedNames: Map<string, number>
    let cidByFilename: Map<string, string>
    let sources: AttachmentSource[]
    let openTracking: boolean | null | undefined
    let clickTracking: boolean | null | undefined
    let headers: SendEmailRequest['headers']
    let extraHeaders: IdempotencyHeader | undefined

    try {
      to = args.to === undefined ? undefined : listEntries('to', optionValues(cmd, 'to', args.to) ?? [])
      replyTo = args['reply-to'] === undefined ? undefined : listEntries('reply-to', optionValues(cmd, 'reply-to', args['reply-to']) ?? [])
      cc = args.cc === undefined ? undefined : listEntries('cc', optionValues(cmd, 'cc', args.cc) ?? [])
      bcc = args.bcc === undefined ? undefined : listEntries('bcc', optionValues(cmd, 'bcc', args.bcc) ?? [])

      assertEmailFlag('--from', from, 'from')
      assertEmailFlag('--to', to, 'recipient')
      assertEmailFlag('--reply-to', replyTo, 'recipient')
      assertEmailFlag('--cc', cc, 'recipient')
      assertEmailFlag('--bcc', bcc, 'recipient')
      assertRecipientList('--to', to)
      assertRecipientList('--reply-to', replyTo)
      assertRecipientList('--cc', cc)
      assertRecipientList('--bcc', bcc)

      if (to !== undefined) {
        assertRecipientTotal(to, cc, bcc)
      }

      attachedFiles = (await attachmentPaths(optionValues(cmd, 'attach', args.attach))).map(path => ({ path, filename: basename(path) }))
      attachedNames = new Map<string, number>()

      for (const { filename } of attachedFiles) {
        attachedNames.set(filename, (attachedNames.get(filename) ?? 0) + 1)
      }

      cidByFilename = await parseCidMap(optionValues(cmd, 'cid', args.cid), attachedNames)

      const inlineFiles = (await parseInlineEntries(optionValues(cmd, 'inline', args.inline))).map(({ path, cid }) => ({ path, filename: basename(path), contentId: cid }))

      sources = [...attachedFiles.map(file => ({ ...file, contentId: cidByFilename.get(file.filename) })), ...inlineFiles]
      await assertAttachmentLimits(sources.map(({ path }) => path))
      openTracking = parseNullableBooleanFlag(args['open-tracking'], '--open-tracking')
      clickTracking = parseNullableBooleanFlag(args['click-tracking'], '--click-tracking')
      headers = args.headers === undefined ? undefined : parseEmailHeaders(args.headers)
      extraHeaders = idempotencyHeader(args['idempotency-key'])
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const unmatchedCid = [...cidByFilename.keys()].find((filename) => !attachedNames.has(filename))

    if (unmatchedCid !== undefined) {
      usageError(`--cid "${unmatchedCid}" matches no --attach file`)
      process.exitCode = 1

      return
    }

    const ambiguousCid = [...cidByFilename.keys()].find((filename) => (attachedNames.get(filename) ?? 0) > 1)

    if (ambiguousCid !== undefined) {
      usageError(`--cid "${ambiguousCid}" matches more than one --attach file. Use --inline <path>:<cid> for each of them.`)
      process.exitCode = 1

      return
    }

    if (sources.length > 0 && args['scheduled-at'] !== undefined) {
      error('Attachments are not supported for scheduled email')
      process.exitCode = 1

      return
    }

    let attachments: EmailAttachment[]

    try {
      attachments = await loadAttachments(sources)
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    if (args['html-file']) {
      const fileContent = await readNonEmptyTextFile('--html-file', args['html-file'])

      if (fileContent === undefined) {
        return
      }

      html = fileContent
    }

    if (args['text-file']) {
      const fileContent = await readNonEmptyTextFile('--text-file', args['text-file'])

      if (fileContent === undefined) {
        return
      }

      text = fileContent
    }

    if (args['markup-file']) {
      const rendered = await loadMarkupFile(args['markup-file'])

      if (rendered === undefined) {
        return
      }

      html = rendered
    }

    if (args.markup) {
      html = render(args.markup)
    }

    if (canPrompt() && (!from || !to || !subject || (!html && !text))) {
      const client = await createClient(getClientOpts(args))

      if (!from) {
        let domains: Domain[]

        try {
          domains = (await withSpinner(
            { start: 'Loading verified domains...' },
            () => listAll<Domain>(client, '/domains', { verified: 'true' }).catch(whenForbidden<Domain[]>([]))
          )).filter((d) => d.verified)
        } catch (err: unknown) {
          error(err)
          process.exitCode = 1

          return
        }

        const hostnames = [...new Set(domains.map((d) => d.domain))]

        if (hostnames.length > 0) {
          const hostname = hostnames.length === 1
            ? hostnames[0]
            : await (async (): Promise<string | undefined> => {
              const result = await p.select({
                message: 'Select a verified domain',
                options: hostnames.map((h) => ({ value: h, label: h }))
              })

              if (p.isCancel(result)) {
                return
              }

              return result
            })()

          if (!hostname) {
            return
          }

          const picked = await promptSenderAddress(hostname, 'From address', 'from')

          if (picked === undefined) {
            return
          }

          from = picked
        } else {
          const result = await p.text({
            message: 'From',
            placeholder: 'Name <email@domain.com>',
            validate: emailAnswer('from')
          })

          if (p.isCancel(result)) {
            return
          }

          from = result
        }
      }

      if (!to) {
        const result = await p.text({
          message: 'To',
          placeholder: 'recipient@example.com (comma-separated for multiple)',
          validate: requiredAnswer()
        })

        if (p.isCancel(result)) {
          return
        }

        try {
          to = listEntries('to', [result])
          assertEmailFlag('--to', to, 'recipient')
          assertRecipientList('--to', to)
          assertRecipientTotal(to, cc, bcc)
        } catch (err: unknown) {
          error(err)
          process.exitCode = 1

          return
        }
      }

      if (!subject) {
        const result = await p.text({
          message: 'Subject',
          validate: requiredAnswer()
        })

        if (p.isCancel(result)) {
          return
        }

        subject = result as string
      }

      if (!html && !text) {
        const bodyType = await p.select({
          message: 'Body type',
          options: [
            { value: 'text', label: 'Plain text' },
            { value: 'html', label: 'HTML' },
            { value: 'markup', label: 'sevk markup' },
            { value: 'file', label: 'From file (.html or .sevk)' }
          ]
        })

        if (p.isCancel(bodyType)) {
          return
        }

        if (bodyType === 'file') {
          const filePath = await p.text({
            message: 'File path',
            placeholder: 'email.html or email.sevk',
            validate: requiredAnswer()
          })

          if (p.isCancel(filePath)) {
            return
          }

          if (extname(filePath).toLowerCase() === '.sevk') {
            const rendered = await loadMarkupFile(filePath)

            if (rendered === undefined) {
              return
            }

            html = rendered
          } else {
            const fileContent = await readNonEmptyTextFile('HTML file', filePath)

            if (fileContent === undefined) {
              return
            }

            html = fileContent
          }
        } else if (bodyType === 'markup') {
          const content = await p.text({
            message: 'sevk markup',
            placeholder: '<section><heading>Hello</heading><paragraph>World</paragraph></section>',
            validate: requiredAnswer()
          })

          if (p.isCancel(content)) {
            return
          }

          html = render(content as string)
        } else if (bodyType === 'html') {
          const content = await p.text({ message: 'HTML body', validate: requiredAnswer() })

          if (p.isCancel(content)) {
            return
          }

          html = content as string
        } else {
          const content = await p.text({ message: 'Text body', validate: requiredAnswer() })

          if (p.isCancel(content)) {
            return
          }

          text = content as string
        }
      }
    }

    if (!from || !to || !subject) {
      reportMissingFlags({ from, to, subject })

      return
    }

    if (!html && !text) {
      usageError('Missing email body: provide non-empty --html, --text, --markup, --html-file, --text-file, or --markup-file')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    const body: SendEmailRequest = {
      from,
      to: to.length === 1 ? to[0] : to,
      subject
    }

    if (html) {
      body.html = html
    }

    if (text) {
      body.text = text
    }

    if (replyTo !== undefined) {
      body.replyTo = replyTo
    }

    if (cc !== undefined) {
      body.cc = cc
    }

    if (bcc !== undefined) {
      body.bcc = bcc
    }

    if (args['scheduled-at'] !== undefined) {
      body.scheduledAt = args['scheduled-at']
    }

    if (attachments.length > 0) {
      body.attachments = attachments
    }

    if (openTracking !== undefined) {
      body.openTracking = openTracking
    }

    if (clickTracking !== undefined) {
      body.clickTracking = clickTracking
    }

    if (headers !== undefined) {
      body.headers = headers
    }

    try {
      const result = await withSpinner(
        { start: body.scheduledAt ? 'Scheduling email...' : 'Sending email...' },
        () => client.post<SendResponse>('/emails', body, extraHeaders)
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        success(`Email accepted (${result.ids.join(', ')})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
