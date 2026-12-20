import { describe, expect, test } from 'bun:test'

import inboundList from '../src/commands/inbound/list'
import inboundStats from '../src/commands/inbound/stats'
import { runCliCommand } from './helpers/command'

describe('inbound filters', () => {
  test.each([
    [['--is-spam', '--no-is-virus'], { isSpam: 'true', isVirus: 'false' }],
    [['--no-is-spam', '--is-virus'], { isSpam: 'false', isVirus: 'true' }],
    [[], {}]
  ] as const)('preserves flag options %j', async (flags, expected) => {
    const result = await runCliCommand(inboundList, ['--status', 'blocked', ...flags])

    expect(result.exitCode, result.stderr.join('\n')).toBe(0)
    expect(result.requests).toHaveLength(1)
    expect(result.requests[0].url.pathname).toBe('/inbound')
    expect(Object.fromEntries(result.requests[0].url.searchParams)).toEqual({ limit: '20', status: 'BLOCKED', ...expected })
  })

  test('shows spam and monthly blocklist rejections separately from processing statuses', async () => {
    const result = await runCliCommand(inboundStats, [], {
      json: false,
      respond: () => Response.json({
        totalCount: 49,
        countsByStatus: { RECEIVED: 0, PROCESSED: 48, BOUNCED: 0, BLOCKED: 1, FAILED: 0 },
        spamCount: 1,
        blocklistRejectedCount: 3
      })
    })

    expect(result.exitCode, result.stderr.join('\n')).toBe(0)
    expect(result.requests).toHaveLength(1)
    const output = result.stdout.join('\n')
    expect(output).toMatch(/Total stored\s+49/)
    expect(output).toMatch(/Pending\s+0/)
    expect(output).toMatch(/Processed\s+48/)
    expect(output).toMatch(/Blocked\s+1/)
    expect(output).toMatch(/Spam\s+1/)
    expect(output).toMatch(/Blocklist rejected this month\s+3/)
  })
})
