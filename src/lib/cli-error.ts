import type { CliErrorCode } from '../types/cli-error-code'

export class CliError extends Error {
  readonly code: CliErrorCode
  readonly fields?: Record<string, string[]>

  constructor(code: CliErrorCode, message: string, fields?: Record<string, string[]>) {
    super(message)

    this.name = 'CliError'
    this.code = code
    this.fields = fields
  }
}
