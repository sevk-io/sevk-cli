import { pc } from './colors'
import { singleLine } from './single-line'
import { displayWidth, truncateToWidth } from './text-width'

interface Column {
  key: string
  label: string
  shorten?: boolean
  format?(value: unknown): string
}

const padEnd = (str: string, width: number): string => {
  const diff = width - displayWidth(str)

  return diff > 0 ? str + ' '.repeat(diff) : str
}

export const table = (data: readonly object[], columns: Column[]): void => {
  if (data.length === 0) {
    console.log(pc.dim('  No results found.'))

    return
  }

  const cell = (row: object, key: string): unknown => (row as Record<string, unknown>)[key]
  const text = (row: object, col: Column): string => singleLine(col.format ? col.format(cell(row, col.key)) : String(cell(row, col.key) ?? ''))

  const widths = columns.map((col, i) => {
    const headerLen = displayWidth(col.label)
    const maxDataLen = data.reduce((max, row) => {
      const val = text(row, col)

      return Math.max(max, displayWidth(val))
    }, 0)
    const natural = Math.max(headerLen, maxDataLen) + 2

    return col.shorten && i < columns.length - 1 ? Math.min(natural, 40) : natural
  })

  const header = columns.map((col, i) => pc.bold(padEnd(col.label, widths[i]))).join('  ')

  console.log(header)
  console.log(pc.dim('─'.repeat(widths.reduce((a, b) => a + b + 2, -2))))

  for (const row of data) {
    const line = columns
      .map((col, i) => {
        const raw = text(row, col)

        return padEnd(truncateToWidth(raw, widths[i]), widths[i])
      })
      .join('  ')

    console.log(line)
  }
}

export const keyValue = (pairs: [string, string][]): void => {
  const lines = pairs.map(([key, value]) => [singleLine(key), singleLine(String(value))])
  const maxKey = lines.reduce((max, [key]) => Math.max(max, displayWidth(key)), 0)

  for (const [key, value] of lines) {
    console.log(`  ${pc.dim(padEnd(key, maxKey + 2))}${value}`)
  }
}
