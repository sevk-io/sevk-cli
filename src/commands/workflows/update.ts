import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { rejectEmptyUpdate } from '~/args/no-fields'
import { fileFieldsHelp } from '~/input/file-fields'
import { readJsonObjectFile } from '~/input/json-file'
import { assertOnlyKeys, type JsonObject } from '~/input/json-input'
import { WORKFLOW_UPDATE_FIELDS } from '~/input/workflow-fields'
import {
  error,
  json,
  success
} from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { formatWorkflowStatus, type WorkflowStatus } from '~/output/workflow-status'

interface Workflow {
  id: string
  name: string
  status: WorkflowStatus
}

export default defineCommand({
  meta: { name: 'update', description: 'Update a workflow' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true },
    file: { type: 'string', description: fileFieldsHelp(WORKFLOW_UPDATE_FIELDS) },
    name: { type: 'string', description: 'Workflow name' },
    'expected-updated-at': { type: 'string', description: 'updatedAt of the workflow you loaded; the update is refused when it was saved since' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['name', 'file', 'expected-updated-at'])) {
      return
    }

    let body: JsonObject = {}

    if (args.file !== undefined) {
      try {
        body = await readJsonObjectFile(args.file)
        assertOnlyKeys(body, WORKFLOW_UPDATE_FIELDS, 'Workflow file')
      } catch (err: unknown) {
        error(err)
        process.exitCode = 1

        return
      }
    }

    if (args.name !== undefined) {
      body.name = args.name
    }

    if (args['expected-updated-at'] !== undefined) {
      body.expectedUpdatedAt = args['expected-updated-at']
    }

    if (rejectEmptyUpdate(body, ['file', 'name'], ['expectedUpdatedAt'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const workflow = await withSpinner(
        { start: 'Updating workflow...' },
        () => client.put<Workflow>(apiPath`/workflows/${args.id}`, body)
      )

      if (isJsonOutput(args)) {
        json(workflow)
      } else {
        success(`Workflow updated (${formatWorkflowStatus(workflow.status)})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
