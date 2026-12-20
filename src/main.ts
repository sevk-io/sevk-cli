import { defineCommand } from 'citty'

import { version } from '../package.json'
import { isGlobalArg } from './args/cli-args'
import { subCommands } from './commands'
import { CliError } from './lib/cli-error'
import { openMenu } from './menu'
import { canPrompt } from './prompts/can-prompt'

export const main = defineCommand({
  meta: {
    name: 'sevk',
    version,
    description: 'sevk CLI - Manage your email infrastructure from the terminal'
  },
  subCommands,
  async run({ rawArgs }) {
    if (!rawArgs.every(isGlobalArg)) {
      return
    }

    if (!canPrompt()) {
      throw new CliError('USAGE_ERROR', 'No command specified. Run `sevk --help` for the list of commands.')
    }

    await openMenu(rawArgs)
  }
})
