import * as p from '@clack/prompts'

import { CliError } from '../lib/cli-error'
import { error } from '../output/output'
import { canPrompt } from './can-prompt'

export const confirmAction = async (
  message: string | (() => Promise<string>),
  confirmed?: boolean | readonly boolean[],
  initialValue = true
): Promise<boolean> => {
  if (confirmed) {
    return true
  }

  if (!canPrompt()) {
    error(new CliError('CONFIRMATION_REQUIRED', 'This command needs confirmation. Pass --yes to run it without a prompt.'))
    process.exitCode = 1

    return false
  }

  return await p.confirm({ message: typeof message === 'string' ? message : await message(), initialValue }) === true
}
