import { CliError } from '../lib/cli-error'
import { nonEmptyEntries } from './list-flag'

export interface BroadcastVariant {
  label: string
  subject?: string
  body?: string
  senderName?: string
}

interface VariantOptions {
  variants?: string
  variant?: readonly string[]
}

const MIN_VARIANTS = 2
const MAX_VARIANTS = 4

const CONTENT_KEYS = ['subject', 'body', 'senderName']

const isVariant = (value: unknown): value is BroadcastVariant => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  const fields = value as Record<string, unknown>

  return typeof fields.label === 'string'
    && fields.label.trim() !== ''
    && Object.keys(fields).every(key => key === 'label' || CONTENT_KEYS.includes(key))
    && CONTENT_KEYS.every(key => fields[key] === undefined || typeof fields[key] === 'string')
    && CONTENT_KEYS.some(key => typeof fields[key] === 'string')
}

const decodeJson = (raw: string, invalid: () => CliError): unknown => {
  try {
    return JSON.parse(raw)
  } catch {
    throw invalid()
  }
}

const parseVariantFlag = (raw: string): BroadcastVariant => {
  const invalid = () => new CliError('VALIDATION_ERROR', `Invalid --variant value: ${raw}`)
  const value = decodeJson(raw, invalid)

  if (!isVariant(value)) {
    throw invalid()
  }

  return value
}

const parseVariantsJson = (raw: string, allowNull: boolean): BroadcastVariant[] | null => {
  const invalid = () => new CliError('VALIDATION_ERROR', 'Invalid --variants')
  const value = decodeJson(raw, invalid)

  if (value === null && allowNull) {
    return null
  }

  if (!Array.isArray(value) || value.length < MIN_VARIANTS || value.length > MAX_VARIANTS || !value.every(isVariant)) {
    throw invalid()
  }

  return value
}

export const parseVariantOptions = (options: VariantOptions, allowNull = false): BroadcastVariant[] | null | undefined => {
  if (options.variants !== undefined) {
    return parseVariantsJson(options.variants, allowNull)
  }

  if (options.variant === undefined) {
    return undefined
  }

  const variants = nonEmptyEntries('variant', options.variant).map(parseVariantFlag)

  if (variants.length < MIN_VARIANTS || variants.length > MAX_VARIANTS) {
    throw new CliError('VALIDATION_ERROR', `A/B tests require ${MIN_VARIANTS} to ${MAX_VARIANTS} variants`)
  }

  return variants
}
