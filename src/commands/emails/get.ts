import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { EmailRecord } from '~/types/email-record'

export default defineCommand({
  meta: { name: 'get', description: 'Get email details' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Email ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const email = await withSpinner(
        { start: 'Fetching email...' },
        () => client.get<EmailRecord>(apiPath`/emails/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(email)
      } else {
        console.log()
        keyValue([
          ['ID', email.id],
          ['To', email.to ?? ''],
          ['Subject', email.subject ?? ''],
          ['Status', email.status],
          ...(email.scheduledAt ? [['Scheduled', new Date(email.scheduledAt).toLocaleString()] as [string, string]] : []),
          ...(email.cancelledAt ? [['Cancelled', new Date(email.cancelledAt).toLocaleString()] as [string, string]] : []),
          ...(email.workflowId ? [['Workflow', email.workflowId] as [string, string]] : []),
          ...(email.workflowExecutionId ? [['Execution', email.workflowExecutionId] as [string, string]] : []),
          ...(email.workflowStepKey ? [['Step', email.workflowStepKey] as [string, string]] : []),
          ['Created', new Date(email.createdAt).toLocaleString()]
        ])
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
