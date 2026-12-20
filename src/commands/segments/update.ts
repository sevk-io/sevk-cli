import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { fileFieldsHelp } from '~/input/file-fields'
import { readJsonObjectFile } from '~/input/json-file'
import {
  parseSegmentDefinition,
  SEGMENT_UPDATE_FIELDS,
  type SegmentUpdate
} from '~/input/segment-input'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'

export default defineCommand({
  meta: { name: 'update', description: 'Update a segment' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Segment ID', required: true },
    name: { type: 'string', description: 'Segment name' },
    file: { type: 'string', description: fileFieldsHelp(SEGMENT_UPDATE_FIELDS) },
    'trigger-workflows': { type: 'boolean', description: 'Start workflows for contacts that enter or leave the segment because of the new rules' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['name', 'file'])) {
      return
    }

    let body: SegmentUpdate = {}

    if (args.file !== undefined) {
      try {
        body = parseSegmentDefinition(await readJsonObjectFile(args.file), false)
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args.name !== undefined) {
      body.name = args.name
    }

    const triggerWorkflows = args['trigger-workflows']

    if (triggerWorkflows !== undefined) {
      body.triggerWorkflows = triggerWorkflows
    }

    if (rejectEmptyUpdate(body, ['name', 'file'], ['triggerWorkflows'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const segment = await withSpinner(
        { start: 'Updating segment...' },
        () => client.put(apiPath`/segments/${args.id}`, body)
      )

      if (isJsonOutput(args)) {
        json(segment)
      } else {
        success('Segment updated')
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
