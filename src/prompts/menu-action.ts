import * as p from '@clack/prompts'

import type { CreateClientOptions } from '../types/client-types'
import { type EditSpec, promptEdits } from './menu-edit'
import { requiredAnswer } from './required-answer'
import { pickResource, type ResourcePick } from './resource-picker'

export interface MenuAction {
  value: string
  label: string
  arg?: string
  argHint?: string
  argFlag?: string
  pick?: ResourcePick
  edit?: EditSpec
  collect?: (clientOptions: CreateClientOptions) => Promise<string[] | null>
}

interface ActionArgs {
  flags: string[]
  positionals: string[]
}

const gatherActionArgs = async (
  action: MenuAction,
  clientOptions: CreateClientOptions,
  pick: ResourcePick | undefined
): Promise<ActionArgs | null> => {
  if (action.collect) {
    const flags = await action.collect(clientOptions)

    return flags ? { flags, positionals: [] } : null
  }

  if (pick) {
    const id = await pickResource(pick, clientOptions)

    if (!id) {
      return null
    }

    if (!action.edit) {
      return { flags: [], positionals: [id] }
    }

    const flags = await promptEdits(action.edit, id, clientOptions)

    return flags ? { flags, positionals: [id] } : null
  }

  if (action.arg) {
    const value = await p.text({
      message: action.arg,
      placeholder: action.argHint || '',
      validate: requiredAnswer()
    })

    if (p.isCancel(value)) {
      return null
    }

    return action.argFlag ? { flags: [`--${action.argFlag}=${value}`], positionals: [] } : { flags: [], positionals: [value] }
  }

  return { flags: [], positionals: [] }
}

export const actionArgv = async (
  action: MenuAction,
  clientOptions: CreateClientOptions,
  globalFlags: readonly string[],
  context: { flags?: readonly string[], pick?: ResourcePick } = {}
): Promise<string[] | null> => {
  const gathered = await gatherActionArgs(action, clientOptions, context.pick ?? action.pick)

  if (!gathered) {
    return null
  }

  return [
    ...(context.flags ?? []),
    ...gathered.flags,
    ...globalFlags,
    ...(gathered.positionals.length > 0 ? ['--', ...gathered.positionals] : [])
  ]
}
