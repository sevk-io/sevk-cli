import { CliError } from '../lib/cli-error'
import { parseJson } from '../lib/exact-json'
import { isJsonObject, type JsonObject } from './json-input'
import { readUtf8File } from './utf8-file'

const parseError = (path: string, reason: string): CliError =>
  new CliError('VALIDATION_ERROR', `Cannot parse file ${path}: ${reason}`)

export const parseJsonFile = (path: string, content: string): unknown => {
  try {
    return parseJson(content)
  } catch (err: unknown) {
    throw parseError(path, err instanceof Error ? err.message : String(err))
  }
}

const readJson = async (path: string): Promise<unknown> => parseJsonFile(path, await readUtf8File(path))

export const readJsonObjectFile = async (path: string): Promise<JsonObject> => {
  const value = await readJson(path)

  if (!isJsonObject(value)) {
    throw parseError(path, 'the file must hold a JSON object')
  }

  return value
}

export const batchBody = <T extends object>(path: string, value: unknown, key: keyof T & string): T => {
  const items: unknown = Array.isArray(value) ? value : isJsonObject(value) ? value[key] : undefined

  if (!Array.isArray(items)) {
    throw parseError(path, `the file must hold a JSON array or an object with a "${key}" array`)
  }

  return (Array.isArray(value) ? { [key]: value } : value) as T
}

export const readBatchFile = async <T extends object>(path: string, key: keyof T & string): Promise<T> =>
  batchBody<T>(path, await readJson(path), key)
