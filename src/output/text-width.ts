import { stripVTControlCharacters } from 'node:util'

const WIDE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[ᄀ-ᅟ⺀-꓏가-힣豈-﫿＀-｠]/u
const segmenter = new Intl.Segmenter()

const graphemeWidth = (grapheme: string): number => WIDE.test(grapheme) ? 2 : 1

const graphemes = (text: string): string[] => [...segmenter.segment(stripVTControlCharacters(text))].map(({ segment }) => segment)

export const displayWidth = (text: string): number =>
  graphemes(text).reduce((total, grapheme) => total + graphemeWidth(grapheme), 0)

export const truncateToWidth = (text: string, width: number): string => {
  if (displayWidth(text) <= width) {
    return text
  }

  let result = ''
  let used = 0

  for (const grapheme of graphemes(text)) {
    if (used + graphemeWidth(grapheme) > width - 1) {
      break
    }

    result += grapheme
    used += graphemeWidth(grapheme)
  }

  return `${result}…`
}

export const firstGraphemes = (text: string, count: number): string =>
  graphemes(text).slice(0, count).join('')
