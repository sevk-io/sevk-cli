import type { StringArgDef } from 'citty'

import { CliError } from '../lib/cli-error'

const repeatableOptions = new WeakSet<object>()

export const repeatableOption = <T extends StringArgDef>(definition: T): T => {
  repeatableOptions.add(definition)

  return definition
}

export const isRepeatableOption = (definition: object): boolean => repeatableOptions.has(definition)

export const optionValues = (
  command: { args?: unknown },
  name: string,
  value: string | readonly string[] | undefined
): string[] | undefined => {
  const definition = (command.args as Record<string, object> | undefined)?.[name]

  if (!definition || !repeatableOptions.has(definition)) {
    throw new CliError('INTERNAL_ERROR', `--${name} is not declared as a list option`)
  }

  return value === undefined ? undefined : typeof value === 'string' ? [value] : [...value]
}
