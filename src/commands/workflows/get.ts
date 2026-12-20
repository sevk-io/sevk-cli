import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import type { WorkflowTrigger } from '~/input/workflow-input'
import { pc } from '~/output/colors'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import { formatWorkflowStatus, type WorkflowStatus } from '~/output/workflow-status'
import type { EmailType } from '~/types/email-record'

interface WorkflowStep {
  key: string
  type: string
}

interface Workflow {
  id: string
  name: string
  status: WorkflowStatus
  emailType: EmailType
  ignoreFrequencyLimit: boolean
  trigger: WorkflowTrigger
  steps: WorkflowStep[]
  audienceId: string | null
  topicId: string | null
  blockedExecutionCount: number
  hasUnpublishedChanges: boolean
  publishedVersion: {
    id: string
    number: number
    emailType: EmailType
    trigger: WorkflowTrigger
    steps: WorkflowStep[]
    createdAt: string
  } | null
  firstExecutionAt: string | null
  createdAt: string
  updatedAt: string
}

export default defineCommand({
  meta: { name: 'get', description: 'Get workflow details' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const workflow = await withSpinner(
        { start: 'Fetching workflow...' },
        () => client.get<Workflow>(apiPath`/workflows/${args.id}`)
      )

      if (isJsonOutput(args)) {
        json(workflow)
      } else {
        const live = workflow.publishedVersion ?? workflow
        const draft = workflow.publishedVersion ? 'Draft ' : ''
        const pairs: [string, string][] = [
          ['ID', workflow.id],
          ['Name', workflow.name],
          ['Status', formatWorkflowStatus(workflow.status)],
          ['Type', live.emailType],
          ['Trigger', live.trigger.type],
          ['Steps', String(live.steps.length)],
          [`${draft}Frequency Override`, workflow.ignoreFrequencyLimit ? 'Yes' : 'No'],
          [`${draft}Audience`, workflow.audienceId ?? '-'],
          [`${draft}Topic`, workflow.topicId ?? '-'],
          ['Published Version', workflow.publishedVersion
            ? `${workflow.publishedVersion.number} (${new Date(workflow.publishedVersion.createdAt).toLocaleString()})`
            : '-']
        ]

        if (workflow.hasUnpublishedChanges) {
          pairs.push(['Unpublished Changes', pc.yellow('Yes')])
        }

        if (workflow.blockedExecutionCount > 0) {
          pairs.push(['Blocked Executions', pc.yellow(String(workflow.blockedExecutionCount))])
        }

        if (workflow.firstExecutionAt) {
          pairs.push(['First Execution', new Date(workflow.firstExecutionAt).toLocaleString()])
        }

        pairs.push(['Created', new Date(workflow.createdAt).toLocaleString()])
        pairs.push(['Updated', new Date(workflow.updatedAt).toLocaleString()])

        console.log()
        keyValue(pairs)
        console.log()
      }
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
