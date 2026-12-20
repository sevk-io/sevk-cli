import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json, success } from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'

interface CalculateResponse {
  contactsCount: number
  segmentId: string
  segmentName: string
  lastRunAt: string
}

export default defineCommand({
  meta: { name: 'calculate', description: 'Calculate segment size' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Segment ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Calculating segment size...' },
        () => client.post<CalculateResponse>(apiPath`/segments/${args.id}/calculate`)
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        success(`Segment "${result.segmentName}" contains ${countOf(result.contactsCount, 'contact')}`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
