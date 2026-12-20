import type { GlobalArgs } from '../args/args'

export const API_KEY_PLACEHOLDER = '--api-key=YOUR_API_KEY'

const LOGIN_KEY_PLACEHOLDER = '--key=YOUR_API_KEY'

export const quoteArg = (arg: string): string => {
  if (/^[\w%+=:./-]+$/.test(arg)) {
    return arg
  }

  if (!/['‘-‛]/.test(arg)) {
    return `'${arg}'`
  }

  if (!/[\\$`"!“-„]/.test(arg)) {
    return `"${arg}"`
  }

  return `'${arg.replaceAll("'", "'\\''")}'`
}

export const operandArgs = (operands: readonly string[]): string[] =>
  operands.some(operand => operand.startsWith('-')) ? ['--', ...operands.map(quoteArg)] : operands.map(quoteArg)

const connectionArgs = (connection: GlobalArgs, keyPlaceholder: string): string[] => [
  ...(connection.profile === undefined ? [] : [`--profile=${quoteArg(connection.profile)}`]),
  ...(connection['base-url'] === undefined ? [] : [`--base-url=${quoteArg(connection['base-url'])}`]),
  ...(connection['api-key'] === undefined ? [] : [keyPlaceholder])
]

export const followUpCommand = (command: string, connection: GlobalArgs, operands: readonly string[] = []): string =>
  [command, ...connectionArgs(connection, API_KEY_PLACEHOLDER), ...operandArgs(operands)].join(' ')

export const loginCommand = (connection: GlobalArgs): string =>
  ['sevk login', ...connectionArgs(connection, LOGIN_KEY_PLACEHOLDER)].join(' ')
