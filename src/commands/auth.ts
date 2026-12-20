import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { globalArgs } from '~/args/args'
import { rejectEmptyOperand } from '~/args/empty-flag'
import { ignoringGlobals } from '~/args/ignored-globals'
import {
  listProfiles,
  renameProfile,
  setActiveProfile
} from '~/config/config'
import { removeSavedProfile } from '~/config/profile-removal'
import { pc } from '~/output/colors'
import { loginCommand } from '~/output/command-hint'
import {
  error,
  json,
  shouldOutputJson,
  success,
  usageError
} from '~/output/output'
import { table } from '~/output/table'
import { canPrompt } from '~/prompts/can-prompt'
import { pickProfile } from '~/prompts/profile-picker'
import { requiredAnswer } from '~/prompts/required-answer'

const list = ignoringGlobals(['api-key'], defineCommand({
  meta: { name: 'list', description: 'List all saved profiles' },
  args: {
    profile: globalArgs.profile,
    'base-url': globalArgs['base-url'],
    json: { type: 'boolean', description: 'Output as JSON' }
  },
  async run({ args }) {
    const profiles = await listProfiles()

    if (profiles.length === 0) {
      if (shouldOutputJson(args)) {
        json([])
      } else {
        console.log(`No profiles found. Run \`${loginCommand(args)}\` to add one.`)
      }

      return
    }

    if (shouldOutputJson(args)) {
      json(profiles)

      return
    }

    table(profiles, [
      { key: 'name', label: 'Profile' },
      { key: 'active', label: 'Active', format: (v: boolean) => (v ? pc.green('●') : pc.dim('○')) },
      { key: 'baseUrl', label: 'Base URL', format: (v: string) => v || pc.dim('default') }
    ])
  }
}))

const switchProfile = ignoringGlobals(['api-key', 'base-url', 'profile'], defineCommand({
  meta: { name: 'switch', description: 'Switch active profile' },
  args: {
    name: { type: 'positional', description: 'Profile to activate', required: false },
    json: { type: 'boolean', description: 'Output as JSON' }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.name, 'Profile name')) {
      return
    }

    const name = args.name || await pickProfile({ message: 'Select profile', missing: 'Profile name is required in non-interactive mode.', hint: profile => profile.active ? 'current' : undefined })

    if (!name) {
      return
    }

    if (await setActiveProfile(name)) {
      if (shouldOutputJson(args)) {
        json({ active: name })
      } else {
        success(`Switched to profile "${name}"`)
      }
    } else {
      error(`Profile "${name}" not found`)
      process.exitCode = 1

      return
    }
  }
}))

const rename = ignoringGlobals(['api-key', 'base-url', 'profile'], defineCommand({
  meta: { name: 'rename', description: 'Rename a profile' },
  args: {
    old: { type: 'positional', description: 'Current profile name', required: false },
    new: { type: 'positional', description: 'New profile name', required: false },
    json: { type: 'boolean', description: 'Output as JSON' }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.old, 'Old profile name') || rejectEmptyOperand(args.new, 'New profile name')) {
      return
    }

    const oldName = args.old || await pickProfile({ message: 'Select profile to rename', missing: 'Old profile name is required in non-interactive mode.' })

    if (!oldName) {
      return
    }

    let newName = args.new

    if (!newName) {
      if (!canPrompt()) {
        usageError('New profile name is required in non-interactive mode.')
        process.exitCode = 1

        return
      }

      const result = await p.text({
        message: 'New name',
        validate: requiredAnswer()
      })

      if (p.isCancel(result)) {
        return
      }

      newName = result
    }

    if (await renameProfile(oldName, newName)) {
      if (shouldOutputJson(args)) {
        json({ success: true, old: oldName, new: newName })
      } else {
        success(`Profile "${oldName}" renamed to "${newName}"`)
      }
    } else {
      error(`Cannot rename: "${oldName}" not found or "${newName}" already exists`)
      process.exitCode = 1

      return
    }
  }
}))

const remove = ignoringGlobals(['api-key', 'base-url', 'profile'], defineCommand({
  meta: { name: 'remove', description: 'Remove a profile' },
  args: {
    name: { type: 'positional', description: 'Profile to remove', required: false },
    json: { type: 'boolean', description: 'Output as JSON' },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    if (rejectEmptyOperand(args.name, 'Profile name')) {
      return
    }

    const name = args.name || await pickProfile({ message: 'Select profile to remove', missing: 'Profile name is required in non-interactive mode.' })

    if (!name) {
      return
    }

    await removeSavedProfile(name, args)
  }
}))

export default ignoringGlobals(['api-key', 'base-url'], defineCommand({
  meta: { name: 'auth', description: 'Manage authentication profiles' },
  subCommands: { list, switch: switchProfile, rename, remove }
}))
