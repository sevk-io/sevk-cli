import { defineCommand } from 'citty'

import { requireIdentifier } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEventSchemaFlag } from '~/input/event-input'
import type { EventDefinition, EventSchema } from '~/output/event-definition'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'

export default defineCommand({
  meta: { name: 'create', description: 'Create an event name before any event arrives' },
  args: {
    ...globalArgs,
    name: { type: 'positional', description: 'Event name', required: true },
    schema: { type: 'string', description: 'Data schema as a JSON object mapping each key to STRING, NUMBER, BOOLEAN or DATE' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['schema'])) {
      return
    }

    let body: { name: string, schema?: EventSchema | null }

    try {
      body = { name: requireIdentifier(args.name) }

      if (args.schema !== undefined) {
        body.schema = parseEventSchemaFlag(args.schema, '--schema')
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const definition = await withSpinner(
        { start: 'Creating event name...' },
        () => client.post<EventDefinition>('/events/names', body)
      )

      if (isJsonOutput(args)) {
        json(definition)
      } else {
        success(`Event name created (${definition.name})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
