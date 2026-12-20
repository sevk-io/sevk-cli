import type { ArgDef, CommandDef } from 'citty'

import { CliError } from '../lib/cli-error'
import { globalArgs } from './args'
import { splitAtTerminator } from './argv-terminator'
import { parseBooleanFlag } from './boolean-flag'
import { ignoredGlobals } from './ignored-globals'
import { isRepeatableOption } from './repeatable-option'

const GLOBAL_BOOLEAN_OPTIONS = new Map([
  ['--json', '--json'],
  ['--quiet', '--quiet'],
  ['-q', '--quiet']
])
const GLOBAL_STRING_OPTIONS = new Set(['api-key', 'base-url', 'profile'])
const NEGATED_GLOBAL_BOOLEANS = new Set(['--no-json', '--no-quiet'])
const HELP_OPTIONS = new Set(['--help', '-h'])
const BOOLEAN_VALUE_TOKENS = new Set(['true', 'false', ''])

interface OptionTable {
  options: Map<string, ArgDef>
  aliases: Map<string, string>
}

interface OptionToken {
  name: string
  definition: ArgDef
  negated: boolean
  value?: string
}

interface OptionGroup {
  name: string
  repeatable: boolean
  token: string
}

interface CommandWalk {
  command: CommandDef
  current: string
  parents: string[]
  path: string[]
  positionals: string[]
  groups: OptionGroup[]
  version: boolean
}

interface CommandLine {
  command: CommandDef
  parents: string[]
  argv: string[]
  version: boolean
}

interface WalkedCommandLine {
  command: CommandDef
  parents: string[]
  parse: () => CommandLine
}

const staticObject = <T extends object>(value: unknown, label: string): T | undefined => {
  if (value === undefined) return undefined
  if (!value || typeof value !== 'object' || 'then' in value) {
    throw new CliError('USAGE_ERROR', `CLI ${label} must be statically defined`)
  }

  return value as T
}

const subCommandsOf = (command: CommandDef): Record<string, CommandDef> | undefined => {
  const subCommands = staticObject<Record<string, CommandDef>>(command.subCommands, 'subcommands')

  return subCommands && Object.keys(subCommands).length > 0 ? subCommands : undefined
}

const declaredArgs = (command: CommandDef): Record<string, ArgDef> =>
  staticObject<Record<string, ArgDef>>(command.args, 'arguments') ?? {}

const aliasesOf = (definition: ArgDef): string[] => {
  const alias = 'alias' in definition ? definition.alias : undefined

  return Array.isArray(alias) ? alias : alias ? [alias] : []
}

const acceptedArgs = (command: CommandDef): Record<string, ArgDef> => {
  const accepted = { ...subCommandsOf(command) ? {} : declaredArgs(command) }

  for (const [name, global] of Object.entries(globalArgs as Record<string, ArgDef>)) {
    const own = accepted[name]
    const alias = [...new Set([...own ? aliasesOf(own) : [], ...aliasesOf(global)])]

    accepted[name] = { ...own ?? global, ...alias.length > 0 ? { alias } : {} } as ArgDef
  }

  return accepted
}

export const helpArgs = (command: CommandDef): Record<string, ArgDef> => {
  const own = declaredArgs(command)
  const skipped = ignoredGlobals(command).filter(name => !Object.hasOwn(own, name))

  return Object.fromEntries(Object.entries(acceptedArgs(command)).filter(([name]) => !(skipped as readonly string[]).includes(name)))
}

const optionTable = (command: CommandDef): OptionTable => {
  const options = new Map<string, ArgDef>()
  const aliases = new Map<string, string>()

  for (const [name, definition] of Object.entries(acceptedArgs(command))) {
    if (definition.type === 'positional') continue

    options.set(name, definition)

    for (const letter of aliasesOf(definition)) aliases.set(letter, name)
  }

  return { options, aliases }
}

const positionalCount = (command: CommandDef): number =>
  Object.values(declaredArgs(command)).filter(definition => definition.type === 'positional').length

const booleanValue = (flag: string, value: string | undefined): boolean => {
  if (value === undefined) return true

  try {
    return parseBooleanFlag(value, flag)
  } catch (err: unknown) {
    throw new CliError('USAGE_ERROR', err instanceof Error ? err.message : String(err))
  }
}

const canonicalGlobalBoolean = (token: string): string | undefined => {
  const [name] = token.split('=', 1)
  const canonical = GLOBAL_BOOLEAN_OPTIONS.get(name)

  return canonical === undefined ? undefined : `${canonical}${token.slice(name.length)}`
}

const readOption = (table: OptionTable, token: string): OptionToken | undefined => {
  const equals = token.indexOf('=')
  const value = equals < 0 ? undefined : token.slice(equals + 1)

  if (token.startsWith('--')) {
    const rawName = token.slice(2, equals < 0 ? undefined : equals)
    const definition = table.options.get(rawName)

    if (definition) return { name: rawName, definition, negated: false, value }

    const negated = rawName.startsWith('no-') ? table.options.get(rawName.slice(3)) : undefined

    return negated?.type === 'boolean' && value === undefined
      ? { name: rawName.slice(3), definition: negated, negated: true }
      : undefined
  }

  const letter = token.slice(1, equals < 0 ? undefined : equals)
  const name = letter.length === 1 ? table.aliases.get(letter) : undefined
  const definition = name === undefined ? undefined : table.options.get(name)

  return name !== undefined && definition ? { name, definition, negated: false, value } : undefined
}

const isOptionToken = (token: string): boolean => token.startsWith('-') && token !== '-'

const isRecognised = (table: OptionTable, token: string, atRoot: boolean): boolean =>
  HELP_OPTIONS.has(token) || (atRoot && token === '--version') || (isOptionToken(token) && token !== '--' && readOption(table, token) !== undefined)

const unknownOption = (token: string): CliError => {
  if (token.startsWith('--')) return new CliError('USAGE_ERROR', `Unknown option: ${token.split('=', 1)[0]}`)

  const letter = token.slice(1).split('=', 1)[0]

  return new CliError('USAGE_ERROR', `Unknown option: ${letter.length === 1 ? `-${letter}` : token}`)
}

const keptGroups = (groups: readonly OptionGroup[]): string[] => {
  const last = new Map(groups.map((group, index) => [group.name, index]))

  return groups.filter((group, index) => group.repeatable || last.get(group.name) === index).map(group => group.token)
}

export const isGlobalArg = (token: string): boolean => {
  const [name] = token.split('=', 1)

  return GLOBAL_BOOLEAN_OPTIONS.has(name) || NEGATED_GLOBAL_BOOLEANS.has(token) || GLOBAL_STRING_OPTIONS.has(name.slice(2)) || name === '-p'
}

export const globalBooleanEnabled = (argv: readonly string[], flag: string): boolean => {
  let enabled = false

  const options = splitAtTerminator(argv).options

  for (let index = 0; index < options.length; index += 1) {
    const token = options[index]
    const canonical = canonicalGlobalBoolean(token)
    const negated = token === `--no-${flag.slice(2)}`

    if (negated) enabled = false
    if (canonical === undefined || canonical.split('=', 1)[0] !== flag) continue

    const separate = !canonical.includes('=') && BOOLEAN_VALUE_TOKENS.has(options[index + 1])

    try {
      enabled = booleanValue(flag, separate ? options[index + 1] : canonical.includes('=') ? canonical.slice(flag.length + 1) : undefined)
    } catch {
      enabled = true
    }
  }

  return enabled
}

const walkCommandLine = (walk: CommandWalk, argv: readonly string[]): void => {
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    const subCommands = subCommandsOf(walk.command)

    if (token === '--') {
      walk.positionals.push(...argv.slice(index + 1))
      break
    }

    if (!isOptionToken(token)) {
      if (!subCommands) {
        walk.positionals.push(token)
        continue
      }

      const next = subCommands[token]

      if (!next) throw new CliError('USAGE_ERROR', `Unknown command \`${token}\``)

      walk.parents.push(walk.current)
      walk.path.push(token)
      walk.current = token
      walk.command = next
      continue
    }

    if (HELP_OPTIONS.has(token)) {
      continue
    }

    if (token === '--version' && walk.path.length === 0) {
      walk.version = true
      continue
    }

    const table = optionTable(walk.command)
    const option = readOption(table, token)

    if (!option) throw unknownOption(token)

    if (option.definition.type === 'boolean') {
      const separate = option.value === undefined && !option.negated && BOOLEAN_VALUE_TOKENS.has(argv[index + 1])
      const value = booleanValue(`--${option.name}`, separate ? argv[index + 1] : option.value)

      if (separate) index += 1
      walk.groups.push({ name: option.name, repeatable: false, token: option.negated || !value ? `--no-${option.name}` : `--${option.name}` })
      continue
    }

    let value = option.value

    if (value === undefined) {
      const next = argv[index + 1]

      if (next === undefined || next === '--' || isRecognised(table, next, walk.path.length === 0)) {
        throw new CliError('USAGE_ERROR', `${token} requires a value`)
      }

      if (/^--\w/.test(next)) {
        throw unknownOption(next)
      }

      if (next.startsWith('--')) {
        throw new CliError('USAGE_ERROR', `${token} cannot take a separate word starting with --. Use ${token}=<value>`)
      }

      value = next
      index += 1
    }

    if (value === '' && GLOBAL_STRING_OPTIONS.has(option.name)) {
      throw new CliError('USAGE_ERROR', `--${option.name} must not be empty`)
    }

    walk.groups.push({ name: option.name, repeatable: isRepeatableOption(option.definition), token: `--${option.name}=${value}` })
  }
}

const startWalk = (root: CommandDef, name: string): CommandWalk =>
  ({ command: root, current: name, parents: [], path: [], positionals: [], groups: [], version: false })

const finishCommandLine = (walk: CommandWalk): CommandLine => {
  const { command, parents, path, positionals, groups, version } = walk

  if (subCommandsOf(command) && positionals.length > 0) {
    throw new CliError('USAGE_ERROR', `Unknown command \`${positionals[0]}\``)
  }

  if (version && path.length > 0) {
    throw new CliError('USAGE_ERROR', 'Unknown option: --version')
  }

  const surplus = positionals[positionalCount(command)]

  if (!subCommandsOf(command) && surplus !== undefined) {
    throw new CliError('USAGE_ERROR', `Unexpected argument: ${surplus}`)
  }

  return {
    command,
    parents,
    argv: [...path, ...keptGroups(groups), ...(positionals.length > 0 ? ['--', ...positionals] : [])],
    version
  }
}

export const walkArguments = (root: CommandDef, name: string, argv: readonly string[]): WalkedCommandLine => {
  const walk = startWalk(root, name)
  let failure: CliError | undefined

  try {
    walkCommandLine(walk, argv)
  } catch (err: unknown) {
    if (!(err instanceof CliError)) throw err

    failure = err
  }

  return {
    command: walk.command,
    parents: walk.parents,
    parse: () => {
      if (failure) throw failure

      return finishCommandLine(walk)
    }
  }
}

export const parseCommandLine = (root: CommandDef, name: string, argv: readonly string[]): CommandLine =>
  walkArguments(root, name, argv).parse()
