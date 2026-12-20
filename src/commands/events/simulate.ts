import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { eventArgs, readEventBody } from '~/command/event-command'
import { pc } from '~/output/colors'
import { type EventOutcome, outcomeLine } from '~/output/event-list'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

interface SimulateEventResponse {
  outcomes: EventOutcome[]
}

export default defineCommand({
  meta: { name: 'simulate', description: 'Show what workflows would do with an event, without recording it' },
  args: {
    ...globalArgs,
    ...eventArgs({
      contactData: 'Contact data to merge before workflows are checked, as a JSON object',
      backfill: 'Check the event as a backfilled one'
    })
  },
  async run({ args }) {
    const body = readEventBody(args)

    if (body === undefined) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Simulating event...' },
        () => client.post<SimulateEventResponse>('/events/simulate', body)
      )

      if (isJsonOutput(args)) {
        json(result)

        return
      }

      console.log()

      if (result.outcomes.length === 0) {
        console.log(pc.dim('  No workflow reacts to this event.'))
      } else {
        keyValue(result.outcomes.map(outcomeLine))
      }

      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
