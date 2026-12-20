import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { assertBroadcastTarget } from '~/input/broadcast-input'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import { BROADCAST_TARGET_TYPES } from '~/types/broadcast'

interface RecipientEstimate {
  recipientCount: number
}

export default defineCommand({
  meta: { name: 'estimate-recipients', description: 'Estimate recipients for a broadcast target' },
  args: {
    ...globalArgs,
    'target-type': { type: 'string', description: 'Target type: ALL, AUDIENCE, TOPIC, or SEGMENT', required: true },
    'audience-id': { type: 'string', description: 'Target audience ID (for AUDIENCE)' },
    'topic-id': { type: 'string', description: 'Target topic ID (for TOPIC)' },
    'segment-id': { type: 'string', description: 'Target segment ID (for SEGMENT)' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['audience-id', 'topic-id', 'segment-id'])) {
      return
    }

    try {
      const targetType = parseEnumFlag(
        args['target-type'],
        '--target-type',
        BROADCAST_TARGET_TYPES,
        { uppercase: true }
      )
      const body = {
        targetType,
        ...(args['audience-id'] !== undefined ? { audienceId: args['audience-id'] } : {}),
        ...(args['topic-id'] !== undefined ? { topicId: args['topic-id'] } : {}),
        ...(args['segment-id'] !== undefined ? { segmentId: args['segment-id'] } : {})
      }

      assertBroadcastTarget(body)
      const client = await createClient(getClientOpts(args))
      const result = await withSpinner(
        { start: 'Estimating recipients...' },
        () => client.post<RecipientEstimate>('/broadcasts/estimate-recipients', body)
      )

      if (isJsonOutput(args)) json(result)
      else {
        console.log()
        keyValue([['Recipients', String(result.recipientCount)]])
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1
    }
  }
})
