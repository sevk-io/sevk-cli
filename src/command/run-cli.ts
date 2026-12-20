import { stripVTControlCharacters } from 'node:util'

import { type CommandDef, renderUsage, runCommand } from 'citty'

import { splitAtTerminator } from '../args/argv-terminator'
import { helpArgs, walkArguments } from '../args/cli-args'
import { CliError } from '../lib/cli-error'
import { pc } from '../output/colors'
import {
  error,
  isInteractive,
  json,
  requestsJsonOutput
} from '../output/output'

interface ResolvedCommand {
  command: CommandDef
  parents: string[]
}

const usageText = async ({ command, parents }: ResolvedCommand): Promise<string> => {
  const usage = await renderUsage({ ...command, args: helpArgs(command) }, parents.length > 0 ? { meta: { name: parents.join(' ') } } : undefined)

  const highlighted = usage.replace(/`([^`]+)`/g, (_match, text: string) => pc.cyan(text))

  return pc.isColorSupported ? highlighted : stripVTControlCharacters(highlighted)
}

const usageFailure = (err: unknown): CliError | undefined => {
  if (err instanceof CliError && err.code === 'USAGE_ERROR') {
    return err
  }

  if (err instanceof Error && err.name === 'CLIError') {
    return new CliError('USAGE_ERROR', stripVTControlCharacters(err.message))
  }

  return undefined
}

export const runCli = async (main: CommandDef, name: string, version: string, argv: string[]): Promise<void> => {
  let resolved: ResolvedCommand = { command: main, parents: [] }

  try {
    const walked = walkArguments(main, name, argv)

    resolved = { command: walked.command, parents: walked.parents }

    const { options } = splitAtTerminator(argv)
    const jsonOutput = requestsJsonOutput(options)

    if (options.includes('--help') || options.includes('-h')) {
      const usage = await usageText(resolved)

      if (jsonOutput) json({ usage: stripVTControlCharacters(usage) })
      else console.log(usage)

      return
    }

    const commandLine = walked.parse()

    if (commandLine.version) {
      if (jsonOutput) json({ version })
      else console.log(version)

      return
    }

    await runCommand(main, { rawArgs: commandLine.argv })
  } catch (err: unknown) {
    const failure = usageFailure(err)

    if (failure && isInteractive()) {
      console.log(await usageText(resolved))
    }

    error(failure ?? err)
    process.exitCode = 1
  }
}
