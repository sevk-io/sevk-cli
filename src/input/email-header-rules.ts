import { CliError } from '../lib/cli-error'
import { isReservedHeader } from './reserved-headers'

const MAX_HEADERS = 50
const MAX_VALUE_BYTES = 1024
const MAX_LINE_BYTES = 998
const MAX_THREADING_TOKEN_BYTES = 997
const MAX_REFERENCES_BYTES = 16_384
const MAX_TOTAL_BYTES = 16_384
const HEADER_NAME = /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/
const PRINTABLE_OR_TAB = /^[\t\x20-\x7e]*$/

const bytes = (value: string): number => Buffer.byteLength(value, 'utf8')

const hasControlCharacters = (value: string): boolean =>
  [...value].some(character => {
    const code = character.charCodeAt(0)

    return (code < 32 && character !== '\t') || code === 127
  })

const headerError = (headers: Record<string, string>): string | undefined => {
  const entries = Object.entries(headers)

  if (entries.length > MAX_HEADERS) {
    return `Email headers must not contain more than ${MAX_HEADERS} entries`
  }

  const names = new Set<string>()
  let total = 0

  for (const [name, value] of entries) {
    if (!HEADER_NAME.test(name)) {
      return 'Email header names must contain 1 to 64 ASCII letters, digits or hyphens and start with a letter or digit'
    }

    if (isReservedHeader(name)) {
      return `Header "${name}" is managed by sevk`
    }

    const normalized = name.toLowerCase()

    if (names.has(normalized)) {
      return `Duplicate email header "${name}"`
    }

    names.add(normalized)

    if (hasControlCharacters(value)) {
      return `Email header "${name}" must be a string without control characters other than tabs`
    }

    const valueBytes = bytes(value)

    if (normalized === 'in-reply-to' || normalized === 'references') {
      if (value.split(/[ \t]/).some(token => bytes(token) > MAX_THREADING_TOKEN_BYTES)) {
        return `Threading header token must not exceed ${MAX_THREADING_TOKEN_BYTES} UTF-8 bytes`
      }

      if (normalized === 'in-reply-to' && valueBytes > MAX_LINE_BYTES) {
        return `In-Reply-To must not exceed ${MAX_LINE_BYTES} UTF-8 bytes`
      }

      if (normalized === 'references' && valueBytes > MAX_REFERENCES_BYTES) {
        return `References must not exceed ${MAX_REFERENCES_BYTES} UTF-8 bytes`
      }

      continue
    }

    if (valueBytes > MAX_VALUE_BYTES) {
      return `Email header "${name}" must not exceed ${MAX_VALUE_BYTES} UTF-8 bytes`
    }

    if (PRINTABLE_OR_TAB.test(value) && name.length + 2 + valueBytes > MAX_LINE_BYTES) {
      return `Email header "${name}" must fit within a ${MAX_LINE_BYTES}-byte MIME line`
    }

    total += name.length + 2 + valueBytes + 2
  }

  return total > MAX_TOTAL_BYTES ? `Email headers must not exceed ${MAX_TOTAL_BYTES} UTF-8 bytes in total` : undefined
}

export const assertEmailHeaders = (headers: Record<string, string>): void => {
  const message = headerError(headers)

  if (message !== undefined) {
    throw new CliError('VALIDATION_ERROR', message)
  }
}
