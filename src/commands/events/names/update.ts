import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEventSchemaFlag } from '~/input/event-input'
import type { EventDefinition, EventSchema } from '~/output/event-definition'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'

export default defineCommand({
  meta: { name: 'update', description: 'Replace the data schema of an event name' },
  args: {
    ...globalArgs,
    name: { type: 'positional', description: 'Event name', required: true },
    schema: { type: 'string', description: 'Data schema as a JSON object mapping each key to STRING, NUMBER, BOOLEAN or DATE, or null to clear it', required: true }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['schema'])) {
      return
    }

    let schema: EventSchema | null

    try {
      schema = parseEventSchemaFlag(args.schema, '--schema')
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    const body = { schema }

    try {
      const definition = await withSpinner(
        { start: 'Updating event name...' },
        () => client.put<EventDefinition>(apiPath`/events/names/${args.name}`, body)
      )

      if (isJsonOutput(args)) {
        json(definition)
      } else {
        success(`Event name updated (${definition.name})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
