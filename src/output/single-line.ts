const LINE_BREAK = /\r\n|[\r\n\p{Zl}\p{Zp}]/gu

const CONTROL = /\p{Cc}/gu

const ESCAPE = String.fromCharCode(27)

export const singleLine = (text: string): string => text
  .replace(LINE_BREAK, '⏎')
  .replace(CONTROL, character => character === ESCAPE ? character : ' ')
