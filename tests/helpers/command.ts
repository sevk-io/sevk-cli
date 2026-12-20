import { spyOn } from 'bun:test'
import { type ArgsDef, type CommandDef, runCommand } from 'citty'

import { parseCommandLine } from '../../src/args/cli-args'
import * as output from '../../src/output/output'

export const runCliCommand = async <Args extends ArgsDef>(command: CommandDef<Args>, args: string[], options?: {
  respond?: (request: { url: URL, method: string, body: Record<string, unknown> }) => Response
  interactive?: boolean
  terminalInput?: boolean
  json?: boolean
}) => {
  const requests: { url: URL, method: string, headers: Headers, body: Record<string, unknown>, rawBody: string }[] = []
  const stdout: string[] = []
  const stderr: string[] = []
  const previousExitCode = process.exitCode ?? 0
  const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(Object.assign(async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const request = new Request(input, init)
    const rawBody = await request.text()
    const body = rawBody ? JSON.parse(rawBody) as Record<string, unknown> : {}
    requests.push({ url: new URL(request.url), method: request.method, headers: request.headers, body, rawBody })

    return options?.respond ? options.respond({ url: new URL(request.url), method: request.method, body }) : Response.json({ id: 'command-result', items: [], ...body })
  }, { preconnect: () => {} }))
  const stdoutSpy = spyOn(console, 'log').mockImplementation((...values) => { stdout.push(Bun.stripANSI(values.join(' '))) })
  const stderrSpy = spyOn(console, 'error').mockImplementation((...values) => { stderr.push(Bun.stripANSI(values.join(' '))) })
  const tty = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY')
  const interactiveSpy = spyOn(output, 'isInteractive').mockReturnValue(options?.interactive ?? false)

  try {
    Object.defineProperty(process.stdin, 'isTTY', { configurable: true, value: options?.terminalInput ?? options?.interactive ?? false })
    process.exitCode = 0
    await runCommand(command, {
      rawArgs: parseCommandLine(command as CommandDef, 'sevk', [...args, '--api-key=sevk_test_command_fixture', '--base-url=https://api.example.com', ...(options?.json === false ? [] : ['--json'])]).argv
    })

    return { requests, stdout, stderr, exitCode: Number(process.exitCode) }
  } finally {
    process.exitCode = previousExitCode
    fetchSpy.mockRestore()
    stdoutSpy.mockRestore()
    stderrSpy.mockRestore()
    interactiveSpy.mockRestore()
    if (tty) Object.defineProperty(process.stdin, 'isTTY', tty)
    else Reflect.deleteProperty(process.stdin, 'isTTY')
  }
}
