import { SevkApiError } from '../api/sevk-api-error'
import { globalBooleanEnabled } from '../args/cli-args'
import { isJsonObject } from '../input/json-input'
import { CliError } from '../lib/cli-error'
import { stringifyJson } from '../lib/exact-json'
import { pc, stderrPc } from './colors'
import { isTerminalOutput } from './terminal-output'

export const requestsJsonOutput = (argv: readonly string[]): boolean =>
  globalBooleanEnabled(argv, '--json') || globalBooleanEnabled(argv, '--quiet')

export const isInteractive = (): boolean => {
  return isTerminalOutput() && !requestsJsonOutput(process.argv.slice(2))
}

let _menuMode = false
let _menuBackPressed = false

export const setMenuMode = (v: boolean): void => {
  _menuMode = v
}

export const isMenuMode = (): boolean => _menuMode

export const markMenuBackPressed = (): void => {
  _menuBackPressed = true
}

export const takeMenuBackPressed = (): boolean => {
  const pressed = _menuBackPressed

  _menuBackPressed = false

  return pressed
}

export const json = (data: unknown): void => {
  console.log(stringifyJson(data, 2))
}

export const success = (message: string): void => {
  console.log(isInteractive() ? pc.green(`✓ ${message}`) : message)
}

export const failure = (message: string): void => {
  console.log(isInteractive() ? pc.red(`✗ ${message}`) : message)
}

const apiErrorBody = (input: SevkApiError): Record<string, unknown> => {
  const body = input.responseBody
  const retryAfter = input.retryAfter === undefined ? {} : { retryAfter: input.retryAfter }

  if (isJsonObject(body) && typeof body.message === 'string' && typeof body.code === 'string') {
    return { ...body, statusCode: body.statusCode ?? input.statusCode, ...retryAfter }
  }

  return {
    message: input.message,
    code: input.code,
    ...(input.statusCode > 0 ? { statusCode: input.statusCode } : {}),
    ...retryAfter
  }
}

export const errorBody = (input: unknown): Record<string, unknown> => {
  if (typeof input === 'string') {
    return { message: input, code: 'VALIDATION_ERROR' }
  }

  if (input instanceof SevkApiError) {
    return apiErrorBody(input)
  }

  if (input instanceof CliError) {
    return {
      message: input.message,
      code: input.code,
      ...(input.fields ? { fields: input.fields } : {})
    }
  }

  return {
    message: (input instanceof Error ? input.message : String(input)) || 'Unknown error',
    code: 'INTERNAL_ERROR'
  }
}

export const error = (input: unknown, extra: Record<string, unknown> = {}): void => {
  const body = { ...errorBody(input), ...extra }

  if (!isInteractive()) {
    console.error(stringifyJson(body))

    return
  }

  const retryAfter = input instanceof SevkApiError ? input.retryAfter : undefined

  console.error(stderrPc.red(`✗ ${String(body.message)}${retryAfter === undefined ? '' : ` (retry after ${retryAfter}s)`}`))

  if (isJsonObject(body.fields)) {
    for (const [field, messages] of Object.entries(body.fields)) {
      for (const line of Array.isArray(messages) ? messages : [messages]) {
        console.error(stderrPc.red(`  ${field}: ${String(line)}`))
      }
    }
  }
}

export const usageError = (message: string): void => {
  error(new CliError('USAGE_ERROR', message))
}

export const warn = (message: string): void => {
  if (isInteractive()) {
    console.warn(stderrPc.yellow(`! ${message}`))
  }
}

export const info = (message: string): void => {
  if (isInteractive()) {
    console.log(pc.dim(message))
  }
}

export const shouldOutputJson = (opts: { json?: boolean, quiet?: boolean }): boolean => {
  return !!opts.json || !!opts.quiet || !isInteractive()
}
