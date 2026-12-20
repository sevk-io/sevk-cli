import { describe, expect, test } from 'bun:test'
import { defineCommand } from 'citty'

import { parseCommandLine } from '../src/args/cli-args'
import { resolveApiKey } from '../src/config/config'

const command = defineCommand({
  subCommands: {
    domains: defineCommand({
      subCommands: {
        update: defineCommand({
          args: {
            id: { type: 'positional' },
            'open-tracking': { type: 'boolean' },
            'base-url': { type: 'string' },
            'api-key': { type: 'string' },
            profile: { type: 'string', alias: 'p' },
            json: { type: 'boolean' },
            quiet: { type: 'boolean', alias: 'q' }
          }
        })
      }
    })
  }
})

describe('CLI argument boundary', () => {
  test('rejects an explicitly empty API key instead of falling back', async () => {
    await expect(resolveApiKey({ apiKey: '' }))
      .rejects.toThrow('Invalid --api-key')
  })

  test('reads separated and equals-form global flags into one argv after the command path', () => {
    expect(parseCommandLine(command, 'sevk', [
      '--api-key', 'sevk_test', '--profile=ci', 'domains', 'update', 'domain-1',
      '--base-url', 'https://api.example', '--json'
    ]).argv).toEqual([
      'domains', 'update',
      '--api-key=sevk_test', '--profile=ci', '--base-url=https://api.example', '--json',
      '--', 'domain-1'
    ])
  })

  test('accepts only options declared by the selected leaf command', () => {
    expect(parseCommandLine(command, 'sevk', [
      'domains', 'update', 'domain-1', '--open-tracking', 'false', '--api-key', 'key'
    ]).argv).toEqual(['domains', 'update', '--no-open-tracking', '--api-key=key', '--', 'domain-1'])

    expect(() => parseCommandLine(command, 'sevk', [
      'domains', 'update', 'domain-1', '--open-trakcing', 'false'
    ])).toThrow('Unknown option: --open-trakcing')
  })

  test('rejects missing global string values instead of corrupting dispatch', () => {
    expect(() => parseCommandLine(command, 'sevk', ['--api-key', '--json', 'domains']))
      .toThrow('--api-key requires a value')
  })
})
