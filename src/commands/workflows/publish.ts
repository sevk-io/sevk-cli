import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { error, json, success } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { formatWorkflowStatus, type WorkflowStatus } from '~/output/workflow-status'

interface Workflow {
  id: string
  status: WorkflowStatus
  publishedVersionId: string | null
}

export default defineCommand({
  meta: { name: 'publish', description: 'Publish the current draft; a new workflow version is created only when the draft changed' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const workflow = await withSpinner(
        { start: 'Publishing workflow...' },
        () => client.post<Workflow>(apiPath`/workflows/${args.id}/publish`)
      )

      if (isJsonOutput(args)) {
        json(workflow)
      } else {
        success(`Workflow published (${formatWorkflowStatus(workflow.status)})`)
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
