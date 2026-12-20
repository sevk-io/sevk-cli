import { CliError } from '../lib/cli-error'
import { csvDelimiter } from './csv-delimiter'

export interface CsvRow {
  row: number
  values: Record<string, string>
  extraFields: number
}

const HEADERS = ['email', 'externalId', 'subscribed', 'data']

export const parseCsv = (raw: string): { headers: string[], rows: CsvRow[] } => {
  const delimiter = csvDelimiter(raw)

  const records: Array<{ row: number, fields: string[] }> = []
  let row = 0
  let fields: string[] = []
  let current = ''
  let inQuotes = false
  let quotedField = false
  let quotedRecord = false
  const finishField = () => {
    fields.push(quotedField ? current : current.trim())
    current = ''
    quotedField = false
  }
  const finishRecord = () => {
    finishField()
    row += 1
    if (quotedRecord || fields.length > 1 || fields[0].length > 0) records.push({ row, fields })
    fields = []
    quotedRecord = false
  }

  for (let index = 0; index < raw.length; index++) {
    const character = raw[index]

    if (character === '"') {
      quotedRecord = true

      if (inQuotes && raw[index + 1] === '"') {
        current += '"'
        index++
      } else if (inQuotes) {
        inQuotes = false
      } else {
        if (!quotedField && current.trim() === '') current = ''
        inQuotes = true
        quotedField = true
      }
    } else if (character === delimiter && !inQuotes) {
      finishField()
    } else if ((character === '\n' || character === '\r') && !inQuotes) {
      finishRecord()
      if (character === '\r' && raw[index + 1] === '\n') index++
    } else if (inQuotes || !quotedField || character.trim() !== '') {
      current += character
    }
  }

  if (inQuotes) throw new CliError('VALIDATION_ERROR', 'CSV contains an unterminated quoted field.')
  finishRecord()

  const headers = (records.shift()?.fields ?? []).map(header => header.trim()).map(header =>
    HEADERS.find(name => name.toLowerCase() === header.toLowerCase()) ?? header)
  const duplicate = headers.find((name, column) => name !== '' && headers.indexOf(name) !== column)

  if (duplicate !== undefined) {
    throw new CliError('VALIDATION_ERROR', `CSV has more than one "${duplicate}" column.`)
  }

  const unnamed = headers.findIndex((name, column) => name === '' && records.some(({ fields }) => (fields[column] ?? '').trim() !== ''))

  if (unnamed >= 0) {
    throw new CliError('VALIDATION_ERROR', `CSV column ${unnamed + 1} has values but no header.`)
  }

  return {
    headers,
    rows: records.map(({ row, fields: values }) => ({
      row,
      values: Object.fromEntries(headers.flatMap((header, column) => header === '' ? [] : [[header, values[column] ?? '']])),
      extraFields: Math.max(0, values.length - headers.length)
    }))
  }
}
