import {
  error,
  json,
  shouldOutputJson,
  success
} from '../output/output'
import { confirmAction } from '../prompts/confirm'
import { removeProfile } from './config'

export const removeSavedProfile = async (name: string, args: { yes?: boolean, json?: boolean }): Promise<void> => {
  if (!await confirmAction(`Remove profile "${name}"?`, args.yes)) {
    return
  }

  if (!await removeProfile(name)) {
    error(`Profile "${name}" not found`)
    process.exitCode = 1

    return
  }

  if (shouldOutputJson(args)) {
    json({ success: true, removed: name })
  } else {
    success(`Profile "${name}" removed`)
  }
}
