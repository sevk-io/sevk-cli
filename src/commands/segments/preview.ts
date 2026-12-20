import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { fileFieldsHelp } from '~/input/file-fields'
import { readJsonObjectFile } from '~/input/json-file'
import {
  parseSegmentDefinition,
  SEGMENT_FILE_FIELDS,
  type SegmentDefinition
} from '~/input/segment-input'
import { error, json, success } from '~/output/output'
import { countOf } from '~/output/plural'
import { withSpinner } from '~/output/spinner'

interface PreviewContact {
  id: string
  email: string
  subscribed: boolean
  createdAt: string
}

interface PreviewResponse {
  contactsCount: number
  contacts: PreviewContact[]
}

export default defineCommand({
  meta: { name: 'preview', description: 'Preview segment size with given rules' },
  args: {
    ...globalArgs,
    'audience-id': { type: 'string', description: 'Audience ID', required: true },
    file: { type: 'string', description: fileFieldsHelp(SEGMENT_FILE_FIELDS, ['rules', 'operator']), required: true }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['audience-id', 'file'])) {
      return
    }

    let body: SegmentDefinition

    try {
      body = parseSegmentDefinition(
        await readJsonObjectFile(args.file),
        true
      ) as SegmentDefinition
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const result = await withSpinner(
        { start: 'Previewing segment...' },
        () => client.post<PreviewResponse>('/segments/preview', { ...body, audienceId: args['audience-id'] })
      )

      if (isJsonOutput(args)) {
        json(result)
      } else {
        success(`Preview: ${countOf(result.contactsCount, 'contact')} ${result.contactsCount === 1 ? 'matches' : 'match'}`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
