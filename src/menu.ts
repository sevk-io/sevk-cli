import { exec } from 'node:child_process'

import { settings } from '@clack/core'
import * as p from '@clack/prompts'
import { type CommandDef, parseArgs, runCommand } from 'citty'

import { version } from '../package.json'
import { getClientOpts, globalArgs } from './args/args'
import activity from './commands/activity/index'
import audiences from './commands/audiences/index'
import broadcasts from './commands/broadcasts/index'
import config from './commands/config'
import contacts from './commands/contacts/index'
import doctor from './commands/doctor'
import domains from './commands/domains/index'
import emails from './commands/emails/index'
import events from './commands/events/index'
import inbound from './commands/inbound/index'
import markup from './commands/markup/index'
import outbound from './commands/outbound/index'
import segments from './commands/segments/index'
import subscriptions from './commands/subscriptions/index'
import templates from './commands/templates/index'
import topics from './commands/topics/index'
import usage from './commands/usage'
import webhooks from './commands/webhooks/index'
import whoami from './commands/whoami'
import workflows from './commands/workflows/index'
import { broadcastHint, type BroadcastSummary } from './output/broadcast-label'
import type { BroadcastStatus } from './output/broadcast-status'
import { pc } from './output/colors'
import { inboundHint, type InboundSummary } from './output/inbound-label'
import { error, setMenuMode, takeMenuBackPressed } from './output/output'
import { firstGraphemes } from './output/text-width'
import { WORKFLOW_STATUSES } from './output/workflow-status'
import { audiencePick } from './prompts/audience-pick'
import { promptBroadcastTargetArgs } from './prompts/broadcast-target-args'
import { actionArgv, type MenuAction } from './prompts/menu-action'
import {
  audienceEdit,
  contactEdit,
  templateEdit,
  topicEdit,
  webhookEdit
} from './prompts/menu-edit-specs'
import { requiredAnswer } from './prompts/required-answer'
import { audienceResource, pickResource, type ResourcePick } from './prompts/resource-picker'

interface CommandRef {
  subCommands?: Record<string, CommandRef>
  meta?: { name?: string, description?: string }
  run?: (...args: unknown[]) => unknown
}

const asRef = (cmd: unknown): CommandRef => cmd as CommandRef

const directCommands: Record<string, CommandRef> = {
  usage: asRef(usage),
  doctor: asRef(doctor),
  whoami: asRef(whoami)
}

const pickDomain: ResourcePick = { endpoint: '/domains', labelKey: 'domain', hint: item => item.region as string | undefined }
const pickContact: ResourcePick = { endpoint: '/contacts', labelKey: 'email' }
const pickEvent: ResourcePick = { endpoint: '/events', labelKey: 'name', hint: item => item.contactId as string | undefined }
const pickWorkflow: ResourcePick = { endpoint: '/workflows', labelKey: 'name', hint: item => item.status as string | undefined }
const pickUnarchivedWorkflow: ResourcePick = { ...pickWorkflow, statuses: WORKFLOW_STATUSES.filter(status => status !== 'ARCHIVED') }
const pickActiveWorkflow: ResourcePick = { ...pickWorkflow, statuses: ['ACTIVE'] }

const pickBroadcast: ResourcePick = { endpoint: '/broadcasts', labelKey: 'name', hint: item => broadcastHint(item as BroadcastSummary) }
const pickDraftBroadcast: ResourcePick = { ...pickBroadcast, statuses: ['DRAFT'] satisfies BroadcastStatus[] }
const pickCancellableBroadcast: ResourcePick = { ...pickBroadcast, statuses: ['SCHEDULED', 'STARTING', 'SENDING'] satisfies BroadcastStatus[] }
const pickDeletableBroadcast: ResourcePick = { ...pickBroadcast, statuses: ['DRAFT', 'CANCELLED', 'FAILED'] satisfies BroadcastStatus[] }
const pickTemplate: ResourcePick = { endpoint: '/templates', labelKey: 'title' }
const pickWebhook: ResourcePick = { endpoint: '/webhooks', labelKey: 'url' }
const pickInboundEmail: ResourcePick = { endpoint: '/inbound', labelKey: 'subject', hint: item => inboundHint(item as InboundSummary) }

const groupedCommands: Record<string, { actions: MenuAction[], ref: CommandRef }> = {
  emails: {
    ref: asRef(emails),
    actions: [
      { value: 'send', label: 'Send an email' },
      { value: 'send-batch', label: 'Send emails from a file', arg: 'File path', argHint: 'emails.json' },
      { value: 'update', label: 'Reschedule an email', arg: 'Email ID' },
      { value: 'cancel', label: 'Cancel a scheduled email', arg: 'Email ID' }
    ]
  },
  contacts: {
    ref: asRef(contacts),
    actions: [
      { value: 'list', label: 'List contacts' },
      { value: 'create', label: 'Create a contact' },
      { value: 'get', label: 'Get contact details', pick: pickContact },
      { value: 'update', label: 'Update a contact', pick: pickContact, edit: contactEdit },
      { value: 'delete', label: 'Delete a contact', pick: pickContact },
      { value: 'create-batch', label: 'Create contacts from a file', arg: 'File path', argHint: 'contacts.csv' },
      { value: 'update-batch', label: 'Update contacts from a file', arg: 'File path', argHint: 'contacts.json' },
      { value: 'activity', label: 'View contact activity', pick: pickContact },
      { value: 'events', label: 'View contact events', pick: pickContact }
    ]
  },
  events: {
    ref: asRef(events),
    actions: [
      { value: 'list', label: 'List events' },
      { value: 'get', label: 'Get event details', pick: pickEvent },
      { value: 'send-batch', label: 'Send events from a file', arg: 'File path', argHint: 'events.json' },
      { value: 'names_list', label: 'List event names' },
      { value: 'names_get', label: 'Get an event name', arg: 'Event name', argHint: 'order.paid' },
      { value: 'names_create', label: 'Create an event name', arg: 'Event name', argHint: 'order.paid' },
      { value: 'names_delete', label: 'Delete an event name', arg: 'Event name', argHint: 'order.paid' }
    ]
  },
  workflows: {
    ref: asRef(workflows),
    actions: [
      { value: 'list', label: 'List workflows' },
      { value: 'create', label: 'Create a workflow', arg: 'File path', argHint: 'workflow.json', argFlag: 'file' },
      { value: 'get', label: 'Get workflow details', pick: pickWorkflow },
      { value: 'duplicate', label: 'Duplicate a workflow', pick: pickWorkflow },
      { value: 'stats', label: 'View workflow stats', pick: pickWorkflow },
      { value: 'publish', label: 'Publish a workflow', pick: pickUnarchivedWorkflow },
      { value: 'pause', label: 'Pause a workflow', pick: pickActiveWorkflow },
      { value: 'archive', label: 'Archive a workflow', pick: pickUnarchivedWorkflow },
      { value: 'delete', label: 'Delete a workflow', pick: pickWorkflow }
    ]
  },
  audiences: {
    ref: asRef(audiences),
    actions: [
      { value: 'list', label: 'List audiences' },
      { value: 'create', label: 'Create an audience' },
      { value: 'get', label: 'Get audience details', pick: audiencePick },
      { value: 'update', label: 'Update an audience', pick: audiencePick, edit: audienceEdit },
      { value: 'delete', label: 'Delete an audience', pick: audiencePick },
      { value: '_topics', label: '🏷️ Manage topics' },
      { value: '_segments', label: '🎯 Manage segments' }
    ]
  },
  broadcasts: {
    ref: asRef(broadcasts),
    actions: [
      { value: 'list', label: 'List broadcasts' },
      { value: 'create', label: 'Create a broadcast' },
      { value: 'send', label: 'Send a broadcast', pick: pickDraftBroadcast },
      { value: 'get', label: 'Get broadcast details', pick: pickBroadcast },
      { value: 'analytics', label: 'View analytics', pick: pickBroadcast },
      { value: 'status', label: 'Check status', pick: pickBroadcast },
      { value: 'estimate-recipients', label: 'Estimate target recipients', collect: promptBroadcastTargetArgs },
      { value: 'cancel', label: 'Cancel a broadcast', pick: pickCancellableBroadcast },
      { value: 'delete', label: 'Delete a broadcast', pick: pickDeletableBroadcast }
    ]
  },
  templates: {
    ref: asRef(templates),
    actions: [
      { value: 'list', label: 'List templates' },
      { value: 'create', label: 'Create a template' },
      { value: 'get', label: 'Get template details', pick: pickTemplate },
      { value: 'update', label: 'Update a template', pick: pickTemplate, edit: templateEdit },
      { value: 'duplicate', label: 'Duplicate a template', pick: pickTemplate },
      { value: 'delete', label: 'Delete a template', pick: pickTemplate }
    ]
  },
  domains: {
    ref: asRef(domains),
    actions: [
      { value: 'list', label: 'List domains' },
      { value: 'create', label: 'Add a domain' },
      { value: 'get', label: 'Get domain details', pick: pickDomain },
      { value: 'verify', label: 'Verify a domain', pick: pickDomain },
      { value: 'dns-records', label: 'View DNS records', pick: pickDomain },
      { value: 'regions', label: 'List regions' },
      { value: 'delete', label: 'Delete a domain', pick: pickDomain }
    ]
  },
  webhooks: {
    ref: asRef(webhooks),
    actions: [
      { value: 'list', label: 'List webhooks' },
      { value: 'create', label: 'Create a webhook' },
      { value: 'get', label: 'Get webhook details', pick: pickWebhook },
      { value: 'update', label: 'Update a webhook', pick: pickWebhook, edit: webhookEdit },
      { value: 'rotate', label: 'Rotate signing secret', pick: pickWebhook },
      { value: 'test', label: 'Test a webhook', pick: pickWebhook },
      { value: 'events', label: 'List webhook events' },
      { value: 'delete', label: 'Delete a webhook', pick: pickWebhook }
    ]
  },
  inbound: {
    ref: asRef(inbound),
    actions: [
      { value: 'list', label: 'List inbound emails' },
      { value: 'get', label: 'Get inbound email details', pick: pickInboundEmail },
      { value: 'delete', label: 'Delete an inbound email', pick: pickInboundEmail },
      { value: 'stats', label: 'Show inbound stats' }
    ]
  },
  outbound: {
    ref: asRef(outbound),
    actions: [
      { value: 'quota_get', label: '📊 Show outbound quota' },
      { value: 'quota_update', label: '✏️ Update user-set cap', arg: 'Monthly email limit (positive integer, or "null" to clear)', argHint: 'e.g. 10000 or null', argFlag: 'monthly-email-limit' },
      { value: 'quota_resume', label: '▶ Resume sending' },
      { value: 'quota_reset-limit', label: '♻️ Reset limit usage' },
      { value: 'quota_pause', label: '⏸ Pause sending' }
    ]
  },
  activity: {
    ref: asRef(activity),
    actions: [
      { value: 'list', label: 'List activity' },
      { value: 'stats', label: 'View activity stats' }
    ]
  },
  topics: {
    ref: asRef(topics),
    actions: [
      { value: 'list', label: 'List topics' },
      { value: 'create', label: 'Create a topic' },
      { value: 'get', label: 'Get topic details', pick: { endpoint: '', labelKey: 'name' } },
      { value: 'update', label: 'Update a topic', pick: { endpoint: '', labelKey: 'name' }, edit: topicEdit },
      { value: 'delete', label: 'Delete a topic', pick: { endpoint: '', labelKey: 'name' } }
    ]
  },
  segments: {
    ref: asRef(segments),
    actions: [
      { value: 'list', label: 'List segments' },
      { value: 'create', label: 'Create a segment', arg: 'Segment name', argFlag: 'name' },
      { value: 'get', label: 'Get segment details', pick: { endpoint: '', labelKey: 'name' } },
      { value: 'calculate', label: 'Calculate segment size', pick: { endpoint: '', labelKey: 'name' } },
      { value: 'delete', label: 'Delete a segment', pick: { endpoint: '', labelKey: 'name' } }
    ]
  },
  subscriptions: {
    ref: asRef(subscriptions),
    actions: [
      { value: 'subscribe', label: 'Subscribe a contact' },
      { value: 'unsubscribe', label: 'Unsubscribe a contact' }
    ]
  },
  markup: {
    ref: asRef(markup),
    actions: [
      { value: 'render', label: 'Render markup to HTML' },
      { value: 'variables', label: 'List variables in markup', arg: 'File path', argHint: 'template.sevk' }
    ]
  },
  config: {
    ref: asRef(config),
    actions: [
      { value: 'show', label: 'Show current configuration' },
      { value: 'set-url', label: 'Set API base URL' },
      { value: 'remove-url', label: 'Remove custom base URL' }
    ]
  }
}

const runMenuCommand = async (cmd: CommandRef, rawArgs: string[]): Promise<void> => {
  try {
    await runCommand(cmd as CommandDef, { rawArgs })
  } catch (err: unknown) {
    error(err)
  }

  process.exitCode = undefined
}

const waitForEnter = (): Promise<void> => {
  return new Promise((resolve) => {
    console.log()
    console.log(pc.dim('  ← Enter to go back'))
    process.stdin.setRawMode?.(true)
    process.stdin.resume()
    process.stdin.once('data', () => {
      process.stdin.setRawMode?.(false)
      process.stdin.pause()
      resolve()
    })
  })
}

const pauseUnlessBackPressed = async (): Promise<void> => {
  if (!takeMenuBackPressed()) {
    await waitForEnter()
  }
}

export const openMenu = async (globalFlags: string[]): Promise<void> => {
  const clientOptions = getClientOpts(parseArgs<typeof globalArgs>(globalFlags, globalArgs))

  process.on('SIGINT', () => {
    console.log()
    process.exit(0)
  })

  settings.aliases.delete('escape')

  setMenuMode(true)

  console.log()
  console.log(`  ${pc.bold('sevk')} ${pc.dim(`v${version}`)}`)
  console.log()

  while (true) {
    const group = await p.select({
      message: 'What would you like to do?',
      options: [
        { value: 'emails', label: '📧 Emails', hint: 'Send and manage emails' },
        { value: 'contacts', label: '👤 Contacts', hint: 'Manage contacts' },
        { value: 'events', label: '⚡ Events', hint: 'Send and inspect events' },
        { value: 'workflows', label: '🔀 Workflows', hint: 'Manage automation workflows' },
        { value: 'audiences', label: '👥 Audiences', hint: 'Manage audiences' },
        { value: 'broadcasts', label: '📢 Broadcasts', hint: 'Send broadcasts' },
        { value: 'templates', label: '📝 Templates', hint: 'Manage templates' },
        { value: 'domains', label: '🌐 Domains', hint: 'Manage domains' },
        { value: 'webhooks', label: '🔗 Webhooks', hint: 'Manage webhooks' },
        { value: 'inbound', label: '📥 Inbound', hint: 'Manage incoming email' },
        { value: 'outbound', label: '📤 Outbound', hint: 'Manage outbound quota & pause' },
        { value: 'activity', label: '📊 Activity', hint: 'View activity logs' },
        { value: 'subscriptions', label: '🔔 Subscriptions', hint: 'Subscribe/unsubscribe' },
        { value: 'markup', label: '🖼️ Markup', hint: 'Render sevk Markup' },
        { value: 'usage', label: '📈 Usage', hint: 'View usage & limits' },
        { value: 'doctor', label: '🩺 Doctor', hint: 'Check environment' },
        { value: 'config', label: '⚙️ Config', hint: 'Manage CLI settings' },
        { value: 'whoami', label: '🔑 Who Am I', hint: 'Show auth status' },
        { value: 'bugreport', label: '🐛 Bug Report', hint: 'Report an issue' },
        { value: 'exit', label: '👋 Exit' }
      ]
    })

    if (p.isCancel(group) || group === 'exit') {
      console.log(`  ${pc.dim('Goodbye!')}`)
      console.log()
      process.exit(0)
    }

    const key = group as string

    if (key === 'bugreport') {
      const description = await p.text({
        message: 'Describe the issue',
        placeholder: 'What went wrong?',
        validate: requiredAnswer()
      })

      if (p.isCancel(description)) {
        continue
      }

      const subject = encodeURIComponent(`[CLI Bug] ${firstGraphemes(description as string, 50)}`)
      const body = encodeURIComponent(`**Description:**\n${description}\n\n**CLI Version:** ${version}\n**Platform:** ${process.platform} ${process.arch}\n**Runtime:** ${typeof Bun !== 'undefined' ? 'Bun' : 'Node.js'} ${process.version}`)
      const url = `mailto:dev@sevk.io?subject=${subject}&body=${body}`

      const openCmd = process.platform === 'win32' ? 'start ""' : process.platform === 'darwin' ? 'open' : 'xdg-open'

      exec(`${openCmd} "${url}"`)

      console.log()
      console.log(`  ${pc.green('✔')} Opening mail client...`)
      console.log(`  ${pc.dim('Or email directly:')} dev@sevk.io`)
      await waitForEnter()
      continue
    }

    if (directCommands[key]) {
      await runMenuCommand(directCommands[key], globalFlags)
      await pauseUnlessBackPressed()
      continue
    }

    const grouped = groupedCommands[key]

    if (!grouped) {
      continue
    }

    actionLoop: while (true) {
      const action = await p.select({
        message: `${key} →`,
        options: [
          ...grouped.actions.map(a => ({ value: a.value, label: a.label })),
          { value: 'back', label: '← Back' }
        ]
      })

      if (p.isCancel(action) || action === 'back') {
        break
      }

      if (action === '_topics' || action === '_segments') {
        const audienceId = await pickResource(audiencePick, clientOptions)

        if (!audienceId) {
          continue actionLoop
        }

        const subGroup = action === '_topics' ? 'topics' : 'segments'
        const nestedActions = groupedCommands[subGroup].actions

        nestedLoop: while (true) {
          const subAction = await p.select({
            message: `${subGroup} →`,
            options: [
              ...nestedActions.map(a => ({ value: a.value, label: a.label })),
              { value: 'back', label: '← Back' }
            ]
          })

          if (p.isCancel(subAction) || subAction === 'back') {
            break nestedLoop
          }

          const nestedDef = nestedActions.find(a => a.value === subAction)
          const ref = asRef(subGroup === 'topics' ? topics : segments)
          const subCmd = ref.subCommands?.[subAction as string]

          if (subCmd) {
            if (!nestedDef) {
              continue nestedLoop
            }

            const argv = await actionArgv(nestedDef, clientOptions, globalFlags, {
              flags: [`--audience-id=${audienceId}`],
              pick: nestedDef.pick ? audienceResource(subGroup, audienceId, nestedDef.pick.labelKey) : undefined
            })

            if (!argv) {
              continue nestedLoop
            }

            await runMenuCommand(subCmd, argv)
            await pauseUnlessBackPressed()
          }
        }

        continue actionLoop
      }

      const actionDef = grouped.actions.find(a => a.value === action)
      let subCmd: CommandRef | undefined = grouped.ref.subCommands?.[action as string]

      if (!subCmd && typeof action === 'string' && action.includes('_')) {
        const segments = (action as string).split('_')
        let cursor: CommandRef | undefined = grouped.ref

        for (const seg of segments) {
          cursor = cursor?.subCommands?.[seg]
          if (!cursor) {
            break
          }
        }

        if (cursor) {
          subCmd = cursor
        }
      }

      if (subCmd) {
        if (!actionDef) {
          continue actionLoop
        }

        const argv = await actionArgv(actionDef, clientOptions, globalFlags)

        if (!argv) {
          continue actionLoop
        }

        await runMenuCommand(subCmd, argv)
        await pauseUnlessBackPressed()
      }
    }
  }
}
