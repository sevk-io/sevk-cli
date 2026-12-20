const DELIMITERS = [',', ';'] as const

const headerLine = (raw: string): string => {
  let quoted = false
  let line = ''

  for (const character of raw) {
    if (character === '"') quoted = !quoted

    if (!quoted && (character === '\r' || character === '\n')) {
      if (line.trim() !== '') break

      line = ''
    } else {
      line += character
    }
  }

  return line
}

const headerCells = (line: string, delimiter: string): string[] => {
  const cells: string[] = []
  let quoted = false
  let current = ''

  for (const character of line) {
    if (character === '"') quoted = !quoted
    else if (character === delimiter && !quoted) {
      cells.push(current.trim().toLowerCase())
      current = ''
    } else current += character
  }

  return [...cells, current.trim().toLowerCase()]
}

const firstDelimiter = (line: string): string => {
  let quoted = false

  for (const character of line) {
    if (character === '"') quoted = !quoted
    else if (!quoted && (DELIMITERS as readonly string[]).includes(character)) return character
  }

  return ','
}

export const csvDelimiter = (raw: string): string => {
  const line = headerLine(raw)
  const withEmail = DELIMITERS.filter(delimiter => headerCells(line, delimiter).includes('email'))

  return withEmail.length === 1 ? withEmail[0] : firstDelimiter(line)
}
