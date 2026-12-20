import { splitAtTerminator } from '../args/argv-terminator'
import { parseNumericFlag } from '../args/numeric-flag'
import { CliError } from '../lib/cli-error'
import { pc } from '../output/colors'
import { API_KEY_PLACEHOLDER, operandArgs, quoteArg } from '../output/command-hint'
import { error, markMenuBackPressed } from '../output/output'

export const cursorPaginationArgs = {
  limit: { type: 'string' as const, description: 'Items per page (1-100)', default: '20' },
  after: { type: 'string' as const, description: 'Cursor of the next page: the nextCursor of the previous response' },
  before: { type: 'string' as const, description: 'Cursor of the previous page: the prevCursor of the previous response' }
} as const

export const paginationArgs = {
  page: { type: 'string' as const, description: 'Page number, starting at 1 (cannot be combined with --after or --before)' },
  ...cursorPaginationArgs
} as const

export type PaginationArgs = {
  page?: string
  limit?: string
  after?: string
  before?: string
}

export type PaginationRequest = {
  page?: string | number
  limit?: string | number
  after?: string
  before?: string
}

export type PaginationResult<T> = {
  items: T[]
  total?: number
  totalPages?: number
  page?: number
  hasMore?: boolean
  nextCursor?: string | null
  prevCursor?: string | null
}

export const assertCursorExclusive = (args: PaginationArgs): void => {
  if (args.after !== undefined && args.before !== undefined) {
    throw new CliError('USAGE_ERROR', '--after and --before are mutually exclusive, pass only one')
  }

  if (args.page !== undefined && (args.after !== undefined || args.before !== undefined)) {
    throw new CliError('USAGE_ERROR', '--page and cursor flags are mutually exclusive, pass only one pagination mode')
  }
}

export const paginationQuery = (
  pagination: PaginationRequest
): Record<string, string | number | boolean | undefined> => {
  const query: Record<string, string | number | boolean | undefined> = {}

  if (pagination.after !== undefined) {
    query.after = pagination.after
  } else if (pagination.before !== undefined) {
    query.before = pagination.before
  } else if (pagination.page !== undefined) {
    query.page = pagination.page
  }

  if (pagination.limit !== undefined) {
    query.limit = pagination.limit
  }

  return query
}

const PAGE_OPTIONS = ['--page', '--after', '--before']
const UNREPEATED_OPTIONS = ['--api-key', '--json', '--no-json', '--quiet', '--no-quiet', '-q']
const VALUE_OPTIONS = [...PAGE_OPTIONS, '--api-key']
const MAX_OFFSET = 50_000

const quoteOption = (option: string): string => {
  const equals = option.indexOf('=')

  return option.startsWith('--') && equals > 0 ? `${option.slice(0, equals + 1)}${quoteArg(option.slice(equals + 1))}` : quoteArg(option)
}

const repeatedOptions = (options: readonly string[]): string[] => {
  const repeated: string[] = []

  for (let index = 0; index < options.length; index += 1) {
    const [name] = options[index].split('=', 1)

    if (name === '--api-key' && !repeated.includes(API_KEY_PLACEHOLDER)) {
      repeated.push(API_KEY_PLACEHOLDER)
    }

    if (!PAGE_OPTIONS.includes(name) && !UNREPEATED_OPTIONS.includes(name)) {
      repeated.push(quoteOption(options[index]))
    } else if (VALUE_OPTIONS.includes(name) && !options[index].includes('=')) {
      index += 1
    }
  }

  return repeated
}

export const printPaginationInfo = (
  command: string,
  rawArgs: readonly string[],
  args: PaginationArgs,
  result: { total?: number, totalPages?: number, hasMore?: boolean, nextCursor?: string | null, prevCursor?: string | null } | undefined
): void => {
  const totals = result ?? {}
  const { options, operands } = splitAtTerminator(rawArgs)
  const pageCommand = (cursorOption?: string) => [command, ...repeatedOptions(options), ...(cursorOption ? [cursorOption] : []), ...operandArgs(operands.slice(1))].join(' ')

  if (totals.hasMore !== undefined && (totals.nextCursor !== undefined || totals.prevCursor !== undefined)) {
    const wentBackward = Boolean(args.before)
    const hasPrevious = wentBackward ? totals.hasMore : Boolean(args.after)
    const hasNext = wentBackward || totals.hasMore
    const lines: string[] = []

    if (hasPrevious && totals.prevCursor) {
      lines.push(pc.dim(`prev: ${pageCommand(`--before ${quoteArg(totals.prevCursor)}`)}`))
    }

    if (hasNext && totals.nextCursor) {
      lines.push(pc.dim(`next: ${pageCommand(`--after ${quoteArg(totals.nextCursor)}`)}`))
    }

    if (lines.length > 0) {
      console.log(`\n${lines.join('\n')}`)
    }

    return
  }

  const total = totals.total

  if (!total) {
    return
  }

  const page = Number(args.page || 1)
  const limit = Number(args.limit || 20)
  const totalPages = totals.totalPages ?? Math.ceil(total / limit)

  if (page > totalPages) {
    console.log(`\n${pc.dim(`last: ${pageCommand(`--page ${totalPages}`)}`)}`)

    return
  }

  if (totalPages <= 1) {
    return
  }

  const parts: string[] = []

  if (page > 1) {
    parts.push(pc.dim(`prev: ${pageCommand(`--page ${page - 1}`)}`))
  }

  parts.push(`${pc.bold(`${page}`)}/${totalPages} (${total} total)`)

  const lastOffsetPage = Math.floor(MAX_OFFSET / limit) + 1

  if (page < totalPages && page < lastOffsetPage) {
    parts.push(pc.dim(`next: ${pageCommand(`--page ${page + 1}`)}`))
  } else if (page < totalPages) {
    parts.push(pc.dim(`cursors: ${pageCommand()}  pages past ${lastOffsetPage} need cursor pagination`))
  }

  console.log(`\n${parts.join('  ')}`)
}

const waitForKey = (): Promise<'left' | 'right' | 'escape'> => {
  return new Promise((resolve) => {
    process.stdin.setRawMode?.(true)
    process.stdin.resume()

    const onData = (data: Buffer) => {
      process.stdin.setRawMode?.(false)
      process.stdin.pause()
      process.stdin.removeListener('data', onData)

      const seq = data.toString()

      if (seq === '\x1b[D' || seq === 'h') {
        return resolve('left')
      }

      if (seq === '\x1b[C' || seq === 'l') {
        return resolve('right')
      }

      return resolve('escape')
    }

    process.stdin.on('data', onData)
  })
}

export const interactivePaginate = async <T>(opts: {
  fetch: (pagination: PaginationRequest) => Promise<PaginationResult<T>>
  render: (items: T[]) => void
  limit: number
}): Promise<void> => {
  const { limit } = opts
  let current: PaginationRequest = { limit }
  const history: PaginationRequest[] = []

  while (true) {
    console.clear()

    const result = await opts.fetch(current)

    opts.render(result.items)

    const canGoBack = history.length > 0
    const nextCursor = result.hasMore === true ? result.nextCursor : null

    if (!canGoBack && !nextCursor) {
      break
    }

    const parts: string[] = []

    if (canGoBack) {
      parts.push(pc.dim('← prev'))
    }

    parts.push(pc.bold(`Page ${history.length + 1}`))

    if (nextCursor) {
      parts.push(pc.dim('next →'))
    }

    parts.push(pc.dim('enter: back'))
    console.log(`\n${parts.join('  ')}`)

    const key = await waitForKey()

    if (key === 'left' && canGoBack) {
      current = history.pop() ?? current
    } else if (key === 'right' && nextCursor) {
      history.push(current)
      current = { after: nextCursor, limit }
    } else if (key === 'escape') {
      markMenuBackPressed()

      break
    }
  }
}

export const rejectInvalidPagination = (args: PaginationArgs): boolean => {
  try {
    assertCursorExclusive(args)

    if (args.page !== undefined) {
      parseNumericFlag('--page', args.page, { integer: true, minimum: 1, invalid: 'Invalid --page. Use a positive integer.' })
    }

    if (args.limit !== undefined) {
      parseNumericFlag('--limit', args.limit, { integer: true, minimum: 1, maximum: 100, invalid: 'Invalid --limit. Use an integer between 1 and 100.' })
    }

    return false
  } catch (err: unknown) {
    error(err)
    process.exitCode = 1

    return true
  }
}
