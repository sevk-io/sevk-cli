import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { type EventDefinition, eventDefinitionPairs } from '~/output/event-definition'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'get', description: 'Get an event name with its schema' },
  args: {
    ...globalArgs,
    name: { type: 'positional', description: 'Event name', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const definition = await withSpinner(
        { start: 'Fetching event name...' },
        () => client.get<EventDefinition>(apiPath`/events/names/${args.name}`)
      )

      if (isJsonOutput(args)) {
        json(definition)
      } else {
        console.log()
        keyValue(eventDefinitionPairs(definition))
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
