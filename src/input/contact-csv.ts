import { SevkApiError } from '../api/sevk-api-error'
import { CliError } from '../lib/cli-error'
import { parseJson } from '../lib/exact-json'
import { type BatchItemFailure, type BatchResults, isBatchFailure } from '../output/batch-results'
import type { CreateContactInput } from './contact-input'
import { type CsvRow, parseCsv } from './csv-input'
import { emailError } from './email-rules'
import { isJsonObject, type JsonObject } from './json-input'

type ContactCsvRow = { row: number, contact: CreateContactInput } | (BatchItemFailure & { row: number })

const rowFailure = (row: number, field: string, message: string): BatchItemFailure & { row: number } => ({
  row,
  error: { code: 'VALIDATION_ERROR', message, fields: { [field]: [message] } }
})

const parseData = (value: string): JsonObject | null => {
  try {
    const parsed = parseJson(value)

    return isJsonObject(parsed) ? parsed : null
  } catch {
    return null
  }
}

const parseSubscribed = (value: string): boolean | null => {
  const lower = value.toLowerCase()

  if (lower === 'true' || lower === '1' || lower === 'yes') {
    return true
  }

  if (lower === 'false' || lower === '0' || lower === 'no') {
    return false
  }

  return null
}

const parseRow = ({ row, values, extraFields }: CsvRow): ContactCsvRow => {
  const { email, externalId, subscribed: subscribedCell, data: dataCell, ...columns } = values

  if (extraFields > 0) {
    return rowFailure(row, 'row', 'The row contains more fields than the header')
  }

  if (email.trim() === '') {
    return rowFailure(row, 'email', 'Email is required')
  }

  const emailMessage = email.trim() === email ? emailError('contact', email) : 'Invalid email address'

  if (emailMessage !== undefined) {
    return rowFailure(row, 'email', emailMessage)
  }

  const data = dataCell ? parseData(dataCell) : {}

  if (data === null) {
    return rowFailure(row, 'data', 'Must be a JSON object')
  }

  const subscribed = subscribedCell ? parseSubscribed(subscribedCell) : undefined

  if (subscribed === null) {
    return rowFailure(row, 'subscribed', 'Must be true/false, 1/0 or yes/no')
  }

  for (const [name, value] of Object.entries(columns)) {
    if (value !== '' && !Object.hasOwn(data, name)) {
      data[name] = value
    }
  }

  return {
    row,
    contact: {
      email,
      ...(externalId ? { externalId } : {}),
      ...(subscribed !== undefined ? { subscribed } : {}),
      ...(dataCell || Object.keys(data).length > 0 ? { data } : {})
    }
  }
}

export const parseContactCsv = (raw: string): ContactCsvRow[] => {
  const { headers, rows } = parseCsv(raw)

  if (rows.length === 0) {
    throw new CliError('VALIDATION_ERROR', 'CSV file is empty or malformed.')
  }

  if (!headers.includes('email')) {
    throw new CliError('VALIDATION_ERROR', 'CSV must include an "email" column.')
  }

  return rows.map(parseRow)
}

export const invalidCsvRows = (rows: ContactCsvRow[]): BatchItemFailure[] =>
  rows.flatMap(row => 'error' in row ? [row] : [])

export const withCsvRows = <T>(rows: ContactCsvRow[], response: BatchResults<T>): BatchResults<T> => ({
  ...response,
  results: response.results.map((item, index) => isBatchFailure(item) ? { row: rows[index]?.row, ...item } : item)
})

export const withCsvRowFields = (rows: ContactCsvRow[], err: unknown): unknown => {
  if (!(err instanceof SevkApiError) || !err.fields) {
    return err
  }

  const fields = Object.fromEntries(Object.entries(err.fields).map(([field, messages]) =>
    [field.replace(/^contacts\.(\d+)/, (match, index) => rows[Number(index)] ? `rows.${rows[Number(index)].row}` : match), messages]))
  const responseBody = isJsonObject(err.responseBody) ? { ...err.responseBody, fields } : err.responseBody

  return new SevkApiError(err.message, err.statusCode, err.code, fields, err.retryAfter, responseBody, err.details)
}
