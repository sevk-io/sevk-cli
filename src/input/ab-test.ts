import { parseEnumFlag } from '../args/enum-flag'
import { parseIntegerFlag } from '../args/integer-flag'
import { CliError } from '../lib/cli-error'
import { parseJson } from '../lib/exact-json'
import { assertJsonObject, assertOnlyKeys } from './json-input'

export const AB_TEST_METRICS = ['OPEN_RATE', 'CLICK_RATE'] as const

type AbTestMetric = typeof AB_TEST_METRICS[number]

export interface AbTestConfig {
  testPercent: number
  evalAfterMinutes: number
  winnerMetric?: AbTestMetric
}

export const AB_TEST_LIMITS = {
  testPercent: { minimum: 5, maximum: 50 },
  evalAfterMinutes: { minimum: 5, maximum: 4320 }
} as const

export const AB_TEST_DEFAULTS: Required<AbTestConfig> = { testPercent: 20, evalAfterMinutes: 240, winnerMetric: 'OPEN_RATE' }

export interface AbTestShorthand {
  percent?: string
  minutes?: string
  metric?: string
}

const limitedInteger = (value: unknown, key: keyof typeof AB_TEST_LIMITS): boolean =>
  typeof value === 'number' && Number.isInteger(value) && value >= AB_TEST_LIMITS[key].minimum && value <= AB_TEST_LIMITS[key].maximum

const parseConfig = (value: unknown): AbTestConfig | null => {
  if (value === null) return null

  const config = assertJsonObject(value, 'A/B test config')

  assertOnlyKeys(config, ['testPercent', 'evalAfterMinutes', 'winnerMetric'], 'A/B test config')

  for (const key of ['testPercent', 'evalAfterMinutes'] as const) {
    if (!limitedInteger(config[key], key)) {
      throw new CliError('VALIDATION_ERROR', `A/B test ${key} must be an integer from ${AB_TEST_LIMITS[key].minimum} to ${AB_TEST_LIMITS[key].maximum}`)
    }
  }

  if (config.winnerMetric !== undefined && !(AB_TEST_METRICS as readonly unknown[]).includes(config.winnerMetric)) {
    throw new CliError('VALIDATION_ERROR', `A/B test winnerMetric must be one of: ${AB_TEST_METRICS.join(', ')}`)
  }

  return config as unknown as AbTestConfig
}

export const parseAbTestFlag = (value: string): AbTestConfig | null => {
  let parsed: unknown

  try {
    parsed = parseJson(value)
  } catch {
    throw new CliError('VALIDATION_ERROR', 'Invalid --ab-test. Use a JSON object or null.')
  }

  return parseConfig(parsed)
}

export const parseAbTestShorthand = (flags: AbTestShorthand): Partial<Required<AbTestConfig>> => {
  const change: Partial<Required<AbTestConfig>> = {}

  if (flags.percent !== undefined) {
    change.testPercent = parseIntegerFlag(flags.percent, '--ab-test-percent', AB_TEST_LIMITS.testPercent.minimum, AB_TEST_LIMITS.testPercent.maximum)
  }

  if (flags.minutes !== undefined) {
    change.evalAfterMinutes = parseIntegerFlag(flags.minutes, '--ab-test-eval-minutes', AB_TEST_LIMITS.evalAfterMinutes.minimum, AB_TEST_LIMITS.evalAfterMinutes.maximum)
  }

  if (flags.metric !== undefined) {
    change.winnerMetric = parseEnumFlag(flags.metric.replace(/-/g, '_'), '--ab-test-metric', AB_TEST_METRICS, { uppercase: true })
  }

  return change
}

export const abTestHelp = (withDefaults: boolean) => ({
  percent: `A/B test sample size as percent (${AB_TEST_LIMITS.testPercent.minimum}-${AB_TEST_LIMITS.testPercent.maximum}${withDefaults ? `, default ${AB_TEST_DEFAULTS.testPercent}` : ''})`,
  minutes: `A/B test eval window in minutes after the last test send (${AB_TEST_LIMITS.evalAfterMinutes.minimum}-${AB_TEST_LIMITS.evalAfterMinutes.maximum}${withDefaults ? `, default ${AB_TEST_DEFAULTS.evalAfterMinutes}` : ''})`,
  metric: `A/B winner metric: ${AB_TEST_METRICS.map(metric => withDefaults && metric === AB_TEST_DEFAULTS.winnerMetric ? `${metric} (default)` : metric).join(' or ')}`
})
