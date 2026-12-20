import { defineCommand } from 'citty'

import { createClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { pc } from '~/output/colors'
import { error, json } from '~/output/output'
import { withSpinner } from '~/output/spinner'
import { keyValue } from '~/output/table'
import type { FreeAllowance, Usage } from '~/types/usage'

type Rows = Array<[string, string]>

const formatLimit = (n: number | null): string => n === null ? '∞' : String(n)

const formatUsage = (current: number | null, limit: number | null): string => `${current ?? '-'} / ${formatLimit(limit)}`

const formatFreeTier = ({ used, limit }: FreeAllowance): string => `${used} / ${limit ?? 'None'}`

const formatBytes = (raw: string | null): string => {
  if (raw === null) {
    return '∞'
  }

  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let v = Number(raw)
  let i = 0

  while (v >= 1024 && i < units.length - 1) {
    v /= 1024; i++
  }

  return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${units[i]}`
}

const quotaState = (quota: { resetAt: string | null, pausedAt: string | null, pausedReason: string | null }): Rows => {
  const rows: Rows = []

  if (quota.resetAt) {
    rows.push(['Resets', new Date(quota.resetAt).toLocaleString()])
  }

  if (quota.pausedAt) {
    rows.push(['Paused', pc.red(new Date(quota.pausedAt).toLocaleString())])

    if (quota.pausedReason) {
      rows.push(['Reason', quota.pausedReason])
    }
  }

  return rows
}

const section = (title: string, rows: Rows): void => {
  console.log()
  console.log(pc.bold(`  ${title}`))
  console.log()
  keyValue(rows)
}

export default defineCommand({
  meta: { name: 'usage', description: 'View project usage and limits' },
  args: { ...globalArgs },
  async run({ args }) {
    const client = await createClient(getClientOpts(args))

    try {
      const data = await withSpinner(
        { start: 'Fetching usage...' },
        () => client.get<Usage>('/usage')
      )

      if (isJsonOutput(args)) {
        json(data)

        return
      }

      const { outbound, inbound, automation } = data

      section('Project Usage', [
        ['Project', data.projectName],
        ['Project ID', data.projectId]
      ])

      section('Resources', [
        ['Audiences', formatUsage(data.audiencesCount, data.audienceLimit)],
        ['Contacts', formatUsage(data.contactsCount, data.contactLimit)],
        ['Broadcasts this month', formatUsage(data.monthlyBroadcastsUsed, data.broadcastLimit)],
        ['Domains', formatUsage(data.domainsCount, data.domainLimit)],
        ['Webhooks', formatUsage(data.webhooksCount, data.webhookLimit)],
        ['Inbound Emails', String(data.inboundEmailsCount)],
        ['Storage', `${formatBytes(data.storageUsed)} / ${formatBytes(data.storageLimit)}`]
      ])

      section('Outbound', [
        ['Monthly', formatUsage(outbound.monthlyEmailsUsed, outbound.adminMonthlyEmailLimit)],
        ['Since reset', formatUsage(outbound.limitEmailsUsed, outbound.monthlyEmailLimit)],
        ['Remaining', formatLimit(outbound.monthlyRemaining)],
        ['User cap', outbound.monthlyEmailLimit === null ? '-' : String(outbound.monthlyEmailLimit)],
        ['Admin cap', outbound.adminMonthlyEmailLimit === null ? '-' : String(outbound.adminMonthlyEmailLimit)],
        ['Rate (per second)', formatLimit(outbound.rateLimit)],
        ['Free Emails', formatFreeTier(outbound.freeEmails)],
        ...quotaState(outbound)
      ])

      section('Inbound', [
        ['Monthly', formatUsage(inbound.monthlyEmailsUsed, inbound.monthlyEmailLimit)],
        ['Remaining', formatLimit(inbound.monthlyRemaining)],
        ['Free Emails', formatFreeTier(inbound.freeEmails)],
        ...quotaState(inbound)
      ])

      section('Automation', [
        ['Active workflows', formatUsage(automation.activeWorkflowCount, automation.activeWorkflowLimit)],
        ['Steps per workflow', String(automation.workflowStepLimit)],
        ['Monthly emails', formatUsage(automation.monthlyEmailsUsed, automation.monthlyEmailLimit)],
        ['Free Runs', formatFreeTier(automation.freeRuns)],
        ['Paid runs', String(automation.paidRunsUsed)],
        ['Events today', formatUsage(automation.dailyEventsUsed, automation.dailyEventLimit)],
        ['Emails per contact per day', formatLimit(automation.contactDailyEmailLimit)]
      ])

      console.log()
    } catch (err: unknown) {
      error(err)
      process.exitCode = 1

      return
    }
  }
})
