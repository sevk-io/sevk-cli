import { CliError } from '../lib/cli-error'

export const requireIdentifier = (value: string): string => {
  if (value === '') {
    throw new CliError('USAGE_ERROR', 'ID or name must not be empty')
  }

  return value
}

const encodeSegment = (segment: string | number): string =>
  encodeURIComponent(typeof segment === 'string' ? requireIdentifier(segment) : String(segment))

export const apiPath = (strings: TemplateStringsArray, ...segments: Array<string | number>): string => {
  return strings.reduce((result, part, index) => result + encodeSegment(segments[index - 1]) + part)
}
