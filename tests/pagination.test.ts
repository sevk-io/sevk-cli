import {
  afterEach,
  describe,
  expect,
  it,
  spyOn
} from 'bun:test'

import { SevkApiError, SevkClient } from '../src/api/client'
import {
  assertCursorExclusive,
  paginationQuery,
  printPaginationInfo
} from '../src/api/pagination'
import domainsList from '../src/commands/domains/list'
import { runCliCommand } from './helpers/command'

const originalFetch = globalThis.fetch
const RAW_ARGS = ['--search=new user', '--limit=5', '--profile=ci', '--api-key=sevk_test_hint_fixture', '--base-url=https://api.example.com', '--json']

afterEach(() => {
  globalThis.fetch = originalFetch
})

const hints = (rawArgs: readonly string[], args: { page?: string, limit?: string, after?: string, before?: string }, result: Parameters<typeof printPaginationInfo>[3]): string[] => {
  const lines: string[] = []
  const log = spyOn(console, 'log').mockImplementation((...values) => { lines.push(Bun.stripANSI(values.join(' '))) })

  try {
    printPaginationInfo('sevk contacts list', rawArgs, args, result)
  } finally {
    log.mockRestore()
  }

  return lines.join('\n').split('\n').map(line => line.trim()).filter(Boolean)
}

describe('CLI pagination', () => {
  it('defaults to cursor mode by omitting page and cursor parameters', async () => {
    const result = await runCliCommand(domainsList, [])

    expect(result.exitCode).toBe(0)
    expect(result.requests).toHaveLength(1)
    expect(result.requests[0].url.pathname).toBe('/domains')
    expect(Object.fromEntries(result.requests[0].url.searchParams)).toEqual({ limit: '20' })
  })

  it('keeps explicit page requests as offset opt-in', () => {
    expect(paginationQuery({ page: '3', limit: '20' })).toEqual({
      page: '3',
      limit: '20'
    })
  })

  it('forwards cursor requests without page', () => {
    expect(paginationQuery({ after: 'contact_1', limit: 10 })).toEqual({
      after: 'contact_1',
      limit: 10
    })
    expect(paginationQuery({ before: 'contact_2', limit: 10 })).toEqual({
      before: 'contact_2',
      limit: 10
    })
  })

  it('rejects mixed pagination modes before making a request', () => {
    expect(() => assertCursorExclusive({ after: 'a', before: 'b' })).toThrow()
    expect(() => assertCursorExclusive({ page: '2', after: 'a' })).toThrow()
    expect(() => assertCursorExclusive({ page: '2', before: 'b' })).toThrow()
  })

  it('preserves the backend error when explicit offset pagination is disabled', async () => {
    const disabledOffsetFetch: typeof fetch = Object.assign(
      async () => new Response(JSON.stringify({
        message: 'Page-based pagination is disabled; use cursor pagination (`after`/`before`)',
        code: 'BAD_REQUEST',
        statusCode: 400
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      }),
      { preconnect: originalFetch.preconnect }
    )
    globalThis.fetch = disabledOffsetFetch

    const client = new SevkClient('sevk_test', 'http://localhost:4000')
    const request = client.get('/contacts', paginationQuery({ page: 1, limit: 20 }))

    await expect(request).rejects.toBeInstanceOf(SevkApiError)
    await expect(request).rejects.toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Page-based pagination is disabled; use cursor pagination (`after`/`before`)'
    })
  })
})

describe('pagination hints', () => {
  const base = "sevk contacts list --search='new user' --limit=5 --profile=ci --api-key=YOUR_API_KEY --base-url=https://api.example.com"

  it.each([
    ['the final page reached with --after', { after: 'c5' }, { hasMore: false, nextCursor: null, prevCursor: 'c4' }, [`prev: ${base} --before c4`]],
    ['the first page reached with --before', { before: 'c5' }, { hasMore: false, nextCursor: 'c6', prevCursor: null }, [`next: ${base} --after c6`]],
    ['a middle page reached with --after', { after: 'c5' }, { hasMore: true, nextCursor: 'c9', prevCursor: 'c4' }, [`prev: ${base} --before c4`, `next: ${base} --after c9`]],
    ['a middle page reached with --before', { before: 'c5' }, { hasMore: true, nextCursor: 'c6', prevCursor: 'c1' }, [`prev: ${base} --before c1`, `next: ${base} --after c6`]],
    ['the initial page', {}, { hasMore: true, nextCursor: 'c9', prevCursor: 'c0' }, [`next: ${base} --after c9`]],
    ['the only page', {}, { hasMore: false, nextCursor: null, prevCursor: null }, []],
    ['an empty page reached with --after', { after: 'c5' }, { items: [], hasMore: false, nextCursor: null, prevCursor: 'c3' }, [`prev: ${base} --before c3`]],
    ['an --after page without a previous cursor', { after: 'c5' }, { hasMore: false, nextCursor: null, prevCursor: null }, []]
  ])('%s prints every available direction', (_label, args, result, expected) => {
    const { after, before } = args as { after?: string, before?: string }
    const printed = hints([...RAW_ARGS, ...(after ? [`--after=${after}`] : []), ...(before ? [`--before=${before}`] : [])], args, result)

    expect(printed).toEqual(expected)
    expect(printed.join('\n')).not.toContain('sevk_test_hint_fixture')
  })

  it('offset pagination prints both neighbours of a middle page', () => {
    expect(hints(['--page=2', '--limit=5', '--api-key=sevk_test_hint_fixture'], { page: '2', limit: '5' }, { total: 15 })).toEqual([
      'prev: sevk contacts list --limit=5 --api-key=YOUR_API_KEY --page 1  2/3 (15 total)  next: sevk contacts list --limit=5 --api-key=YOUR_API_KEY --page 3'
    ])
  })

  it('an id after -- is shown without the terminator unless it starts with a dash', () => {
    expect(hints(['--', 'audience-1'], {}, { hasMore: true, nextCursor: 'c9', prevCursor: null })).toEqual(['next: sevk contacts list --after c9 audience-1'])
    expect(hints(['--', '-audience-1'], {}, { hasMore: true, nextCursor: 'c9', prevCursor: null })).toEqual(['next: sevk contacts list --after c9 -- -audience-1'])
  })

  it.each([
    ['C:\\Reports', "--search='C:\\Reports'"],
    ['new user', "--search='new user'"],
    ['$HOME', "--search='$HOME'"],
    ['say "hi"', `--search='say "hi"'`],
    ["O'Brien", `--search="O'Brien"`],
    ["it's $5", `--search='it'\\''s $5'`],
    ['', "--search=''"],
    ['plain.value-1', '--search=plain.value-1'],
    ['a,b', "--search='a,b'"],
    ['@team', "--search='@team'"],
    ['O\u2019Reilly', '--search="O\u2019Reilly"'],
    ['O\u2018Reilly', '--search="O\u2018Reilly"'],
    ['\u201Alow', '--search="\u201Alow"'],
    ['\u201Bhigh', '--search="\u201Bhigh"'],
    ['\u201Chi\u201D', "--search='\u201Chi\u201D'"],
    ['\u201Elow\u201C', "--search='\u201Elow\u201C'"],
    ['O\u2019Reilly \u201Chi\u201D', "--search='O\u2019Reilly \u201Chi\u201D'"],
    ["O'Reilly \u201Ehi\u201D", "--search='O'\\''Reilly \u201Ehi\u201D'"],
    ['it\u2019s $5', "--search='it\u2019s $5'"]
  ])('quotes %j so bash and PowerShell read the same value', (value, printed) => {
    expect(hints([`--search=${value}`], {}, { hasMore: true, nextCursor: 'c9', prevCursor: null })).toEqual([`next: sevk contacts list ${printed} --after c9`])
  })

  it.each([
    [['--api-key', 'sevk_test_hint_fixture', '--limit=5'], 'next: sevk contacts list --api-key=YOUR_API_KEY --limit=5 --after c9'],
    [['--limit=5', '--api-key=sevk_test_hint_fixture', '--api-key=sevk_test_hint_fixture'], 'next: sevk contacts list --limit=5 --api-key=YOUR_API_KEY --after c9'],
    [['--profile=ci', '--limit=5'], 'next: sevk contacts list --profile=ci --limit=5 --after c9'],
    [['--limit=5'], 'next: sevk contacts list --limit=5 --after c9']
  ])('a key given with --api-key %j leaves a placeholder and never the key', (rawArgs, expected) => {
    const printed = hints(rawArgs, {}, { hasMore: true, nextCursor: 'c9', prevCursor: null })

    expect(printed).toEqual([expected])
    expect(printed.join('\n')).not.toContain('sevk_test_hint_fixture')
  })

  it.each([
    [{ page: '500', limit: '100' }, 'next: sevk contacts list --limit=100 --page 501'],
    [{ page: '2501', limit: '20' }, 'cursors: sevk contacts list --limit=20  pages past 2501 need cursor pagination'],
    [{ page: '501', limit: '100' }, 'cursors: sevk contacts list --limit=100  pages past 501 need cursor pagination'],
    [{ page: '2500', limit: '20' }, 'next: sevk contacts list --limit=20 --page 2501']
  ])('an offset page %j never points past the 50,000 row offset ceiling', (args, next) => {
    const printed = hints([`--page=${args.page}`, `--limit=${args.limit}`], args, { total: 60000 })

    expect(printed).toHaveLength(1)
    expect(printed[0]).toEndWith(next)
    expect(printed[0]).toContain(`prev: sevk contacts list --limit=${args.limit} --page ${Number(args.page) - 1}`)
  })

  it('quotes a cursor and an operand the same way', () => {
    expect(hints(['--', 'C:\\x y'], {}, { hasMore: true, nextCursor: 'c 9', prevCursor: null })).toEqual(["next: sevk contacts list --after 'c 9' 'C:\\x y'"])
  })
})
