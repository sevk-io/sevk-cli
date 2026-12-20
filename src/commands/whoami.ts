import { defineCommand } from 'citty'

import { validateApiKeyAgainstApi } from '~/api/auth-validation'
import { DEFAULT_BASE_URL, SevkClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import { maskKey, resolveApiKey } from '~/config/config'
import { CliError } from '~/lib/cli-error'
import { pc } from '~/output/colors'
import { loginCommand } from '~/output/command-hint'
import {
  error,
  errorBody,
  json,
  shouldOutputJson
} from '~/output/output'
import { keyValue } from '~/output/table'

export default defineCommand({
  meta: { name: 'whoami', description: 'Show current authentication status' },
  args: { ...globalArgs },
  async run({ args }) {
    const resolved = await resolveApiKey(getClientOpts(args))

    if (!resolved) {
      if (isJsonOutput(args)) {
        json({ authenticated: false })
      } else {
        error(new CliError('USAGE_ERROR', `Not authenticated. Run \`${loginCommand({ profile: args.profile, 'base-url': args['base-url'] })}\` to get started.`))
      }

      process.exitCode = 1

      return
    }

    try {
      await validateApiKeyAgainstApi(new SevkClient(resolved.key, resolved.baseUrl))
    } catch (err: unknown) {
      if (isJsonOutput(args)) {
        json({
          authenticated: false,
          configured: true,
          key: maskKey(resolved.key),
          source: resolved.source,
          baseUrl: resolved.baseUrl || DEFAULT_BASE_URL,
          error: errorBody(err)
        })
      } else {
        error(shouldOutputJson(args) ? err : `Credential is configured but could not be authenticated: ${String(errorBody(err).message)}`)
      }

      process.exitCode = 1

      return
    }

    if (isJsonOutput(args)) {
      json({
        authenticated: true,
        key: maskKey(resolved.key),
        source: resolved.source,
        baseUrl: resolved.baseUrl || DEFAULT_BASE_URL
      })
    } else {
      console.log()
      keyValue([
        ['Key', maskKey(resolved.key)],
        ['Source', resolved.source],
        ['Base URL', resolved.baseUrl || pc.dim(`${DEFAULT_BASE_URL} (default)`)]
      ])
      console.log()
    }
  }
})
