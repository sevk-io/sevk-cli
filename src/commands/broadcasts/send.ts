import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient, SevkApiError } from '~/api/client'
import { lazyClient } from '~/api/lazy-client'
import { listAll } from '~/api/list-all'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { broadcastHint, broadcastLabel, type BroadcastSummary } from '~/output/broadcast-label'
import { followUpCommand } from '~/output/command-hint'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { formatUtc } from '~/output/utc-time'
import { canPrompt } from '~/prompts/can-prompt'
import { confirmAction } from '~/prompts/confirm'
import { selectOption } from '~/prompts/select-option'

interface SendBroadcastResponse {
  status: string
  scheduledAt: string | null
}

export default defineCommand({
  meta: { name: 'send', description: 'Send a broadcast' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Broadcast ID', required: false },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    let id = args.id

    if (id === undefined && canPrompt()) {
      let broadcasts: BroadcastSummary[]

      try {
        const result = await withSpinner(
          { start: 'Loading broadcasts...' },
          async () => listAll<BroadcastSummary>(await createClient(getClientOpts(args)), '/broadcasts', { status: 'DRAFT' })
        )

        broadcasts = result
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }

      if (broadcasts.length === 0) {
        error(`No draft broadcasts found. Create one first with \`${followUpCommand('sevk broadcasts create', args)}\`.`)
        process.exitCode = 1

        return
      }

      const result = await p.select({
        message: 'Select broadcast to send',
        options: broadcasts.map((b) => selectOption(b.id, b.name || b.subject, broadcastHint(b)))
      })

      if (p.isCancel(result)) {
        return
      }

      id = result as string
    }

    if (!id) {
      usageError('Broadcast ID is required.')
      process.exitCode = 1

      return
    }

    const connect = lazyClient(getClientOpts(args))
    const broadcastId = id

    const question = async (): Promise<string> => {
      const client = await connect()

      try {
        const broadcast = await client.get<BroadcastSummary>(apiPath`/broadcasts/${broadcastId}`)
        const label = broadcastLabel({ ...broadcast, id: broadcastId })

        return broadcast.scheduledAt && Date.parse(broadcast.scheduledAt) > Date.now()
          ? `Schedule broadcast ${label} for ${formatUtc(broadcast.scheduledAt)}?`
          : `Send broadcast ${label} now?`
      } catch (err: unknown) {
        if (err instanceof SevkApiError && err.statusCode === 404) {
          return `Send broadcast ${broadcastId} now?`
        }

        return `Send broadcast ${broadcastId}? Its schedule could not be checked.`
      }
    }

    if (!await confirmAction(question, args.yes)) {
      return
    }

    const client = await connect()

    try {
      const result = await withSpinner(
        { start: 'Submitting broadcast...' },
        () => client.post<SendBroadcastResponse>(apiPath`/broadcasts/${id}/send`)
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        if (result.status === 'SCHEDULED' && result.scheduledAt) {
          success(`Broadcast ${id} is scheduled to start sending at ${formatUtc(result.scheduledAt)}`)
        } else {
          success(`Broadcast ${id} is queued for sending`)
        }
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
