import { randomUUID } from 'node:crypto'

const NUMBER_TOKEN = /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y
const JSON_INTEGER = /^-?(?:0|[1-9]\d*)$/

const isInexactInteger = (token: string): boolean =>
  JSON_INTEGER.test(token) && !Number.isSafeInteger(Number(token))

const stringEnd = (text: string, start: number): number => {
  let index = start + 1

  while (index < text.length && text[index] !== '"') {
    index += text[index] === '\\' ? 2 : 1
  }

  return index + 1
}

const markIntegers = (text: string, marker: string): string => {
  const parts: string[] = []
  let copied = 0
  let index = 0

  while (index < text.length) {
    const character = text[index]

    if (character === '"') {
      index = stringEnd(text, index)
    } else if (character === '-' || (character >= '0' && character <= '9')) {
      NUMBER_TOKEN.lastIndex = index

      const token = NUMBER_TOKEN.exec(text)?.[0] ?? character

      if (isInexactInteger(token)) {
        parts.push(text.slice(copied, index), `"${marker}${token}"`)
        copied = index + token.length
      }

      index += token.length
    } else {
      index += 1
    }
  }

  parts.push(text.slice(copied))

  return parts.join('')
}

export const parseJson = (text: string): unknown => {
  const marker = `${randomUUID()}:`

  return JSON.parse(markIntegers(text, marker), (key, value: unknown) => {
    if (key.startsWith(marker)) {
      throw new SyntaxError('Unexpected number in JSON object key')
    }

    return typeof value === 'string' && value.startsWith(marker) ? BigInt(value.slice(marker.length)) : value
  })
}

export const stringifyJson = (value: unknown, space?: number): string => {
  const marker = `${randomUUID()}:`
  const text = JSON.stringify(value, (_key, item: unknown) => typeof item === 'bigint' ? `${marker}${item}` : item, space)

  return text === undefined ? text : text.replace(new RegExp(`"${marker}(-?\\d+)"`, 'g'), '$1')
}
