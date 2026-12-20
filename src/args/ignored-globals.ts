import type { CommandDef } from 'citty'

import type { globalArgs } from './args'

type GlobalFlag = keyof typeof globalArgs

const ignored = new WeakMap<object, readonly GlobalFlag[]>()

export const ignoringGlobals = <T extends object>(flags: readonly GlobalFlag[], command: T): T => {
  ignored.set(command, flags)

  return command
}

export const ignoredGlobals = (command: CommandDef): readonly GlobalFlag[] => ignored.get(command) ?? []
