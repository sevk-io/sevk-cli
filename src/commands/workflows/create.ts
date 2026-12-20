import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { fileFieldsHelp } from '~/input/file-fields'
import { readJsonObjectFile } from '~/input/json-file'
import { assertOnlyKeys, type JsonObject } from '~/input/json-input'
import { WORKFLOW_CREATE_FIELDS } from '~/input/workflow-fields'
import { isWorkflowTrigger } from '~/input/workflow-input'
import {
  error,
  json,
  success,
  usageError
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { type WorkflowStatus } from '~/output/workflow-status'

interface Workflow {
  id: string
  name: string
  status: WorkflowStatus
}

export default defineCommand({
  meta: { name: 'create', description: 'Create a draft workflow from a JSON definition file' },
  args: {
    ...globalArgs,
    file: { type: 'string', description: fileFieldsHelp(WORKFLOW_CREATE_FIELDS, ['trigger']), required: true },
    name: { type: 'string', description: 'Workflow name (overrides the name in the file)' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['file'])) {
      return
    }

    let definition: JsonObject

    try {
      definition = await readJsonObjectFile(args.file)
      assertOnlyKeys(definition, WORKFLOW_CREATE_FIELDS, 'Workflow file')
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }

    const { name: fileName, trigger, ...rest } = definition
    const name = args.name ?? fileName

    if (typeof name !== 'string' || name.length === 0) {
      usageError('Name is required. Use --name or a name field in the file.')
      process.exitCode = 1

      return
    }

    if (!isWorkflowTrigger(trigger)) {
      error('The workflow definition needs a trigger object whose type is EVENT, SEGMENT, DATE or CONTACT_UPDATED.')
      process.exitCode = 1

      return
    }

    const client = await createClient(getClientOpts(args))
    const body = { ...rest, name, trigger }

    try {
      const workflow = await withSpinner(
        { start: 'Creating workflow...' },
        () => client.post<Workflow>('/workflows', body)
      )

      if (isJsonOutput(args)) {
        json(workflow)
      } else {
        success(`Workflow created (${workflow.id})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
