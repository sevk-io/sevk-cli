import { CliError } from '../lib/cli-error'

const decoder = new TextDecoder('utf-8', { fatal: true })

export const decodeUtf8 = (bytes: Uint8Array, source: string): string => {
  try {
    return decoder.decode(bytes)
  } catch {
    throw new CliError('VALIDATION_ERROR', `File is not valid UTF-8: ${source}. Save it as UTF-8 and try again.`)
  }
}
