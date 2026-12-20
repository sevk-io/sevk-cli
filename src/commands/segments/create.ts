import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { parseEnumFlag } from '~/args/enum-flag'
import { fileFieldsHelp } from '~/input/file-fields'
import { readJsonObjectFile } from '~/input/json-file'
import {
  BOOLEAN_OPERATORS,
  parseSegmentDefinition,
  SEGMENT_FILE_FIELDS,
  type SegmentDefinition
} from '~/input/segment-input'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'

interface Segment {
  id: string
}

export default defineCommand({
  meta: { name: 'create', description: 'Create a segment from a JSON rules file' },
  args: {
    ...globalArgs,
    'audience-id': { type: 'string', description: 'Audience ID', required: true },
    name: { type: 'string', description: 'Segment name', required: true },
    file: { type: 'string', description: fileFieldsHelp(SEGMENT_FILE_FIELDS, ['rules', 'operator']) },
    operator: { type: 'string', description: `Top-level operator: ${BOOLEAN_OPERATORS.join(' or ')} (default: AND, ignored when --file is given)` }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['file', 'audience-id', 'name'])) {
      return
    }

    let definition: SegmentDefinition

    if (args.file) {
      try {
        definition = parseSegmentDefinition(
          await readJsonObjectFile(args.file),
          true
        ) as SegmentDefinition
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    } else {
      try {
        definition = { rules: [], operator: parseEnumFlag(args.operator, '--operator', BOOLEAN_OPERATORS, { defaultValue: 'AND', uppercase: true }) }
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    const client = await createClient(getClientOpts(args))
    const payload = {
      ...definition,
      audienceId: args['audience-id'],
      name: args.name
    }

    try {
      const segment = await withSpinner(
        { start: 'Creating segment...' },
        () => client.post<Segment>('/segments', payload)
      )

      if (isJsonOutput(args)) {
        json(segment)
      } else {
        success(`Segment created (${segment.id})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
