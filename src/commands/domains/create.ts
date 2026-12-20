import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { emailAnswer, rejectInvalidEmails } from '~/input/email-rules'
import { followUpCommand } from '~/output/command-hint'
import {
  error,
  json,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import { canPrompt } from '~/prompts/can-prompt'
import { requiredAnswer } from '~/prompts/required-answer'
import type { DomainDetail } from '~/types/domain'

export default defineCommand({
  meta: { name: 'create', description: 'Add a new domain' },
  args: {
    ...globalArgs,
    domain: { type: 'string', description: 'Domain name (e.g. example.com)' },
    email: { type: 'string', description: 'Default From address (required)' },
    'sender-name': { type: 'string', description: 'Fallback sender name' },
    region: { type: 'string', description: 'AWS SES region' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['domain', 'email', 'region']) || rejectInvalidEmails(args, { email: 'domainSender' })) {
      return
    }

    let domainName = args.domain
    let email = args.email

    if (!domainName && canPrompt()) {
      const result = await p.text({
        message: 'Domain name',
        placeholder: 'example.com',
        validate: requiredAnswer()
      })

      if (p.isCancel(result)) {
        return
      }

      domainName = result
    }

    if (!domainName) {
      usageError('Domain name is required. Use --domain.')
      process.exitCode = 1

      return
    }

    if (!email && canPrompt()) {
      const result = await p.text({
        message: 'Default From email',
        placeholder: `hello@${domainName}`,
        validate: emailAnswer('domainSender')
      })

      if (p.isCancel(result)) {
        return
      }

      email = result
    }

    if (!email) {
      usageError('Email is required. Use --email.')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    const body: Record<string, string> = { domain: domainName, email }

    if (args['sender-name'] !== undefined) {
      body.senderName = args['sender-name']
    }

    if (args.region !== undefined) {
      body.region = args.region
    }

    try {
      const domain = await withSpinner(
        { start: 'Creating domain...', success: 'Domain created' },
        () => client.post<DomainDetail>('/domains', body)
      )

      if (isJsonOutput(args)) {
        json(domain)
      } else {
        console.log()
        keyValue([
          ['ID', domain.id],
          ['Domain', domain.domain],
          ['Email', domain.email],
          ['Region', domain.region || '-']
        ])
        console.log()
        console.log('Configure your DNS records to verify this domain.')
        console.log(`Run \`${followUpCommand('sevk domains dns-records', args, [domain.id])}\` to see the DNS records.`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
