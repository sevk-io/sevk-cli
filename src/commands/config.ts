import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { rejectEmptyOperand } from '~/args/empty-flag'
import { ignoringGlobals } from '~/args/ignored-globals'
import {
  getProfileBaseUrl,
  listProfiles,
  resolveProfileName,
  updateProfileBaseUrl,
  validateBaseUrl
} from '~/config/config'
import { pc } from '~/output/colors'
import {
  error,
  json,
  shouldOutputJson,
  success,
  usageError
} from '~/output/output'
import { keyValue } from '~/output/table'
import { canPrompt } from '~/prompts/can-prompt'
import { confirmAction } from '~/prompts/confirm'

const setUrl = ignoringGlobals(['api-key', 'base-url'], defineCommand({
  meta: { name: 'set-url', description: 'Set API base URL for a profile' },
  args: {
    url: { type: 'positional', description: 'API base URL (e.g. https://api.example.com)', required: false },
    profile: { type: 'string', description: 'Profile to update (default: SEVK_PROFILE, then the active profile)' },
    json: { type: 'boolean', description: 'Output as JSON' }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.url, 'URL')) {
      return
    }

    const profile = await resolveProfileName(args.profile)
    let url = args.url

    if (!url && canPrompt()) {
      const currentUrl = await getProfileBaseUrl(profile)
      const result = await p.text({
        message: 'API base URL',
        placeholder: 'https://api.example.com',
        initialValue: currentUrl,
        validate: (v) => {
          if (!v?.trim()) {
            return 'Required'
          }

          try {
            new URL(v)
          } catch {
            return 'Must be a valid URL'
          }
        }
      })

      if (p.isCancel(result)) {
        return
      }

      url = result
    }

    if (!url) {
      usageError('URL is required.')
      process.exitCode = 1

      return
    }

    const urlErr = validateBaseUrl(url)

    if (urlErr) {
      error(urlErr)
      process.exitCode = 1

      return
    }

    if (await updateProfileBaseUrl(profile, url)) {
      if (shouldOutputJson(args)) {
        json({ profile, baseUrl: url })
      } else {
        success(`Base URL of profile "${profile}" set to ${url}`)
      }
    } else {
      error(`Profile "${profile}" not found.`)
      process.exitCode = 1

      return
    }
  }
}))

const removeUrl = ignoringGlobals(['api-key', 'base-url'], defineCommand({
  meta: { name: 'remove-url', description: 'Remove custom base URL (revert to default)' },
  args: {
    profile: { type: 'string', description: 'Profile to update (default: SEVK_PROFILE, then the active profile)' },
    json: { type: 'boolean', description: 'Output as JSON' },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    const profile = await resolveProfileName(args.profile)

    if (!await confirmAction(`Remove the custom base URL of profile "${profile}"?`, args.yes)) {
      return
    }

    if (await updateProfileBaseUrl(profile, null)) {
      if (shouldOutputJson(args)) {
        json({ profile, baseUrl: null })
      } else {
        success(`Base URL of profile "${profile}" removed, will use default`)
      }
    } else {
      error(`Profile "${profile}" not found.`)
      process.exitCode = 1

      return
    }
  }
}))

const show = ignoringGlobals(['api-key', 'base-url'], defineCommand({
  meta: { name: 'show', description: 'Show current configuration' },
  args: {
    profile: { type: 'string', description: 'Profile to show (default: SEVK_PROFILE, then the active profile)' },
    json: { type: 'boolean', description: 'Output as JSON' }
  },
  async run({ args }) {
    const profiles = await listProfiles()
    const targetName = await resolveProfileName(args.profile)
    const target = profiles.find((p) => p.name === targetName)

    if (!target) {
      error(`Profile "${targetName}" not found.`)
      process.exitCode = 1

      return
    }

    if (shouldOutputJson(args)) {
      json(target)

      return
    }

    console.log()
    keyValue([
      ['Profile', target.name],
      ['Active', target.active ? 'Yes' : 'No'],
      ['Base URL', target.baseUrl || pc.dim('https://api.sevk.io (default)')]
    ])
    console.log()
  }
}))

export default ignoringGlobals(['api-key', 'base-url'], defineCommand({
  meta: { name: 'config', description: 'Manage CLI configuration' },
  subCommands: { show, 'set-url': setUrl, 'remove-url': removeUrl }
}))
