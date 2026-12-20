import * as p from '@clack/prompts'
import { defineCommand } from 'citty'

import { validateApiKeyAgainstApi } from '~/api/auth-validation'
import { DEFAULT_BASE_URL, SevkApiError, SevkClient } from '~/api/client'
import { rejectEmptyFlags } from '~/args/empty-flag'
import { ignoringGlobals } from '~/args/ignored-globals'
import {
  getConfigPath,
  getProfileBaseUrl,
  maskKey,
  storeApiKey,
  validateBaseUrl,
  validateKeyFormat
} from '~/config/config'
import { sevkEnv } from '~/config/sevk-env'
import {
  error,
  info,
  isInteractive,
  json,
  shouldOutputJson,
  success,
  usageError
} from '~/output/output'
import { canPrompt } from '~/prompts/can-prompt'

export default ignoringGlobals(['api-key'], defineCommand({
  meta: { name: 'login', description: 'Save your API key' },
  args: {
    key: { type: 'string', description: 'API key to save' },
    profile: { type: 'string', description: 'Profile name (default: SEVK_PROFILE, then "default")' },
    'base-url': { type: 'string', description: 'API base URL' },
    'skip-validation': { type: 'boolean', description: 'Skip API key validation' },
    json: { type: 'boolean', description: 'Output as JSON' }
  },
  async run({ args }) {
    if (rejectEmptyFlags(args, ['key'])) {
      return
    }

    const profileName = args.profile || sevkEnv('SEVK_PROFILE') || 'default'
    let apiKey = args.key
    let baseUrl = args['base-url'] ?? sevkEnv('SEVK_BASE_URL') ?? await getProfileBaseUrl(profileName)

    const givenError = (apiKey === undefined ? null : validateKeyFormat(apiKey.trim())) ?? (baseUrl ? validateBaseUrl(baseUrl) : null)

    if (givenError) {
      error(givenError)
      process.exitCode = 1

      return
    }

    if (canPrompt() && (!apiKey || baseUrl === undefined)) {

      if (!apiKey) {
        const result = await p.password({
          message: 'Enter your API key',
          validate: (v) => v?.trim() ? (validateKeyFormat(v) || undefined) : 'API key is required'
        })

        if (p.isCancel(result)) {
          p.cancel('Cancelled')

          return
        }

        apiKey = result
      }

      if (!baseUrl) {
        const result = await p.text({
          message: 'API base URL',
          placeholder: `${DEFAULT_BASE_URL} (press enter for default)`
        })

        if (p.isCancel(result)) {
          p.cancel('Cancelled')

          return
        }

        if (result.trim()) {
          baseUrl = result
        }
      }
    }

    if (apiKey) {
      apiKey = apiKey.trim()
    }

    if (!apiKey) {
      usageError('API key is required. Use --key or run interactively.')
      process.exitCode = 1

      return
    }

    const formatErr = validateKeyFormat(apiKey)

    if (formatErr) {
      error(formatErr)
      process.exitCode = 1

      return
    }

    if (baseUrl) {
      const urlErr = validateBaseUrl(baseUrl)

      if (urlErr) {
        error(urlErr)
        process.exitCode = 1

        return
      }
    }

    if (!args['skip-validation']) {
      const client = new SevkClient(apiKey, baseUrl)

      try {
        const validation = await validateApiKeyAgainstApi(client)
        if (validation === 'capability-limited' && isInteractive()) {
          info('API key is valid but cannot list domains with its current scope. Saving it anyway.')
        }
      } catch (err: unknown) {
        const statusCode = err instanceof SevkApiError ? err.statusCode : undefined

        if (statusCode === 401) {
          error(shouldOutputJson(args) ? err : 'API key is invalid. Check your key and try again.')
          process.exitCode = 1

          return
        }

        error(statusCode === 403 && !shouldOutputJson(args)
          ? 'API key is not currently usable (it may be suspended).'
          : err)
        process.exitCode = 1

        return
      }
    }

    await storeApiKey(apiKey, profileName, baseUrl)

    if (shouldOutputJson(args)) {
      json({
        success: true,
        profile: profileName,
        key: maskKey(apiKey),
        baseUrl: baseUrl || DEFAULT_BASE_URL,
        config_path: getConfigPath()
      })
    } else {
      success(`API key saved to profile "${profileName}" (${maskKey(apiKey)})`)
      if (baseUrl) {
        info(`Base URL: ${baseUrl}`)
      }

      info(`Config: ${getConfigPath()}`)
    }
  }
}))
