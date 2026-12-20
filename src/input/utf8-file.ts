import { readFile } from 'node:fs/promises'

import { CliError } from '../lib/cli-error'
import { decodeUtf8 } from './utf8'

export const readUtf8File = async (path: string): Promise<string> => {
  let bytes: Uint8Array

  try {
    bytes = await readFile(path)
  } catch {
    throw new CliError('VALIDATION_ERROR', `Cannot read file: ${path}`)
  }

  return decodeUtf8(bytes, path)
}
