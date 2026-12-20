import * as p from '@clack/prompts'

import { listProfiles } from '../config/config'
import { error, usageError } from '../output/output'
import { canPrompt } from './can-prompt'

interface ProfilePick {
  message: string
  missing: string
  hint?: (profile: { name: string, active: boolean }) => string | undefined
}

export const pickProfile = async ({ message, missing, hint }: ProfilePick): Promise<string | undefined> => {
  const profiles = await listProfiles()

  if (profiles.length === 0) {
    error('No profiles found.')
    process.exitCode = 1

    return undefined
  }

  if (!canPrompt()) {
    usageError(missing)
    process.exitCode = 1

    return undefined
  }

  const result = await p.select({
    message,
    options: profiles.map(profile => ({
      value: profile.name,
      label: profile.name,
      ...(hint ? { hint: hint(profile) } : {})
    }))
  })

  return p.isCancel(result) ? undefined : result
}
