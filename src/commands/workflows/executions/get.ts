import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue, table } from '~/output/table'
import type { WorkflowExecutionDetail } from '~/types/workflow-execution'

const stepColumns = [
  { key: 'stepKey', label: 'Step' },
  { key: 'type', label: 'Type' },
  { key: 'status', label: 'Status' },
  { key: 'attemptCount', label: 'Attempts' },
  { key: 'detail', label: 'Detail', shorten: true },
  { key: 'startedAt', label: 'Started', format: (v: unknown) => new Date(String(v)).toLocaleString() }
]

export default defineCommand({
  meta: { name: 'get', description: 'Get an execution with its steps' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true },
    'execution-id': { type: 'string', description: 'Execution ID', required: true }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['execution-id'])) {
      return
    }

    const client = await createClient(getClientOpts(args))

    try {
      const execution = await withSpinner(
        { start: 'Fetching execution...' },
        () => client.get<WorkflowExecutionDetail>(apiPath`/workflows/${args.id}/executions/${args['execution-id']}`)
      )

      if (isJsonOutput(args)) {
        json(execution)

        return
      }

      const pairs: [string, string][] = [
        ['ID', execution.id],
        ['Workflow', execution.workflowId],
        ['Contact', execution.contactEmail ?? execution.contactId],
        ['Status', execution.status],
        ['Current Step', execution.currentStepKey ?? '-']
      ]

      if (execution.isTest) {
        pairs.push(['Test', 'Yes'])
      }

      if (execution.waitEventName) {
        pairs.push(['Waiting For', execution.waitEventName])
      }

      if (execution.resumeAt) {
        pairs.push(['Resumes', new Date(execution.resumeAt).toLocaleString()])
      }

      if (execution.blockedReason) {
        pairs.push(['Blocked', execution.blockedReason])
      }

      if (execution.exitReason) {
        pairs.push(['Exit Reason', execution.exitReason])
      }

      if (execution.error) {
        pairs.push(['Error', execution.error])
      }

      pairs.push(['Started', new Date(execution.startedAt).toLocaleString()])
      pairs.push(['Completed', execution.completedAt ? new Date(execution.completedAt).toLocaleString() : '-'])

      console.log()
      keyValue(pairs)
      console.log()
      table(execution.steps.map(step => ({
        ...step,
        detail: step.error ?? step.skipReason ?? '-'
      })), stepColumns)
      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
