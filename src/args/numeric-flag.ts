import { CliError } from '../lib/cli-error'

interface NumericRule {
  integer: boolean
  minimum: number
  exclusiveMinimum?: boolean
  maximum?: number
  invalid: string
}

const INTEGER = /^\d+$/
const DECIMAL = /^(\d+(\.\d*)?|\.\d+)$/

export const parseNumericFlag = (flag: string, value: string, rule: NumericRule): number => {
  const raw = value.trim()

  if (raw === '') {
    throw new CliError('USAGE_ERROR', `${flag} must not be empty`)
  }

  const parsed = Number(raw)
  const shaped = rule.integer ? INTEGER.test(raw) && Number.isSafeInteger(parsed) : DECIMAL.test(raw) && Number.isFinite(parsed)
  const aboveMinimum = rule.exclusiveMinimum === true ? parsed > rule.minimum : parsed >= rule.minimum

  if (!shaped || !aboveMinimum || (rule.maximum !== undefined && parsed > rule.maximum)) {
    throw new CliError('VALIDATION_ERROR', rule.invalid)
  }

  return parsed
}
