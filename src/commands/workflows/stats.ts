import { defineCommand } from 'citty'

import { apiPath } from '~/api/api-path'
import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { pc } from '~/output/colors'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'

interface WorkflowStats {
  workflowId: string
  totals: Record<string, number>
  steps: Array<{
    stepKey: string
    metrics: Record<string, number>
    variants: Array<{ variant: string, metrics: Record<string, number> }>
    winner: string | null
  }>
}

const metricPairs = (metrics: Record<string, number>): [string, string][] =>
  Object.entries(metrics).map(([key, value]) => [key, String(value)])

const counts = (metrics: Record<string, number>): boolean => Object.values(metrics).some((value) => value !== 0)

const hasActivity = (stats: WorkflowStats): boolean =>
  counts(stats.totals) || stats.steps.some((step) => typeof step.winner === 'string' || counts(step.metrics) || step.variants.some((variant) => counts(variant.metrics)))

export default defineCommand({
  meta: { name: 'stats', description: 'Get workflow totals and per-step metrics' },
  args: {
    ...globalArgs,
    id: { type: 'positional', description: 'Workflow ID', required: true }
  },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const stats = await withSpinner(
        { start: 'Fetching workflow stats...' },
        () => client.get<WorkflowStats>(apiPath`/workflows/${args.id}/stats`)
      )

      if (isJsonOutput(args)) {
        json(stats)

        return
      }

      const totals = metricPairs(stats.totals)

      if (!hasActivity(stats)) {
        console.log('\n  No activity recorded for this workflow.\n')

        return
      }

      console.log()

      if (totals.length === 0) {
        console.log('  No workflow totals recorded.')
      } else {
        keyValue(totals)
      }

      for (const step of stats.steps) {
        console.log()
        console.log(`  ${pc.bold(step.stepKey)}`)
        keyValue([...(typeof step.winner === 'string' ? [['Winner', step.winner] as [string, string]] : []), ...metricPairs(step.metrics)])

        for (const variant of step.variants) {
          console.log(`  ${pc.dim(`${step.stepKey} / ${variant.variant}`)}`)
          keyValue(metricPairs(variant.metrics))
        }
      }

      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
