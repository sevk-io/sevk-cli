import { stat } from 'node:fs/promises'

import { defineCommand } from 'citty'

import { validateApiKeyAgainstApi } from '~/api/auth-validation'
import { DEFAULT_BASE_URL, SevkApiError, SevkClient } from '~/api/client'
import { getClientOpts, globalArgs, isJsonOutput } from '~/args/args'
import {
  getConfigPath,
  maskKey,
  resolveApiKey,
  validateBaseUrl,
  verifyConfigFile
} from '~/config/config'
import { credentialsModeCheck } from '~/config/credentials-mode'
import { pc } from '~/output/colors'
import { loginCommand } from '~/output/command-hint'
import { errorBody, json } from '~/output/output'

import { version } from '../../package.json'

interface Check {
  name: string
  status: 'pass' | 'warn' | 'fail'
  message: string
  error?: Record<string, unknown>
}

export default defineCommand({
  meta: { name: 'doctor', description: 'Run environment diagnostics' },
  args: { ...globalArgs },
  async run({ args }) {
    const checks: Check[] = []
    const jsonMode = isJsonOutput(args)

    if (!jsonMode) {
      console.log()
      console.log(pc.bold('  🩺 sevk Doctor'))
      console.log()
    }

    checks.push({
      name: 'CLI Version',
      status: 'pass',
      message: `v${version}`
    })

    checks.push({
      name: 'Runtime',
      status: 'pass',
      message: `${process.versions.bun ? 'Bun' : 'Node.js'} v${process.versions.bun || process.versions.node} (${process.platform}-${process.arch})`
    })

    let resolved: Awaited<ReturnType<typeof resolveApiKey>> = null
    let readError: string | undefined

    try {
      resolved = await resolveApiKey(getClientOpts(args))
    } catch (err: unknown) {
      readError = (err instanceof Error ? err.message : undefined) || 'Could not read credentials.'
    }

    const baseUrl = (resolved?.baseUrl || args['base-url'] || DEFAULT_BASE_URL).replace(/\/+$/, '')
    const baseUrlErr = validateBaseUrl(baseUrl)

    if (readError) {
      checks.push({ name: 'API Key', status: 'fail', message: readError })
    } else if (!resolved) {
      checks.push({ name: 'API Key', status: 'fail', message: `No API key found. Run \`${loginCommand({ profile: args.profile, 'base-url': args['base-url'] })}\`.` })
    } else {
      const label = `${maskKey(resolved.key)} (source: ${resolved.source})`

      if (baseUrlErr) {
        checks.push({ name: 'API Key', status: 'fail', message: `${label} could not be validated: ${baseUrlErr}` })
      } else {
        const rejection = await validateApiKeyAgainstApi(new SevkClient(resolved.key, baseUrl)).then(() => undefined, (err: unknown) => err)

        if (rejection === undefined) {
          checks.push({ name: 'API Key', status: 'pass', message: label })
        } else {
          const body = errorBody(rejection)
          const unvalidated = rejection instanceof SevkApiError && rejection.statusCode === 0

          checks.push({ name: 'API Key', status: 'fail', message: `${label}${unvalidated ? ' could not be validated' : ''}: ${String(body.message)}`, error: body })
        }
      }
    }

    if (baseUrlErr) {
      checks.push({ name: 'API Connection', status: 'fail', message: baseUrlErr })
    } else {
      try {
        const res = await fetch(`${baseUrl}/health`, { redirect: 'manual' })
        const location = res.headers.get('location')

        if (res.ok) {
          checks.push({
            name: 'API Connection',
            status: 'pass',
            message: `Connected to ${baseUrl}`
          })
        } else {
          checks.push({
            name: 'API Connection',
            status: 'fail',
            message: `${baseUrl} responded with ${res.status}${location ? ` redirecting to ${location}` : ''}`
          })
        }
      } catch {
        checks.push({
          name: 'API Connection',
          status: 'fail',
          message: `Cannot reach ${baseUrl}`
        })
      }
    }

    const configCheck = await verifyConfigFile().then(
      exists => ({ exists, error: undefined }),
      (err: unknown) => ({ exists: false, error: err instanceof Error ? err.message : String(err) })
    )
    const configExists = configCheck.exists

    checks.push(configCheck.error === undefined
      ? { name: 'Config', status: 'pass', message: `${getConfigPath()}${configExists ? '' : ' (not created yet)'}` }
      : { name: 'Config', status: 'fail', message: configCheck.error })

    if (configExists && process.platform !== 'win32') {
      const mode = await stat(getConfigPath()).then(stats => stats.mode, () => undefined)

      if (mode !== undefined) {
        checks.push({ name: 'Config Permissions', ...credentialsModeCheck(mode, getConfigPath()) })
      }
    }

    if (jsonMode) {
      const ok = checks.every((c) => c.status !== 'fail')

      if (!ok) {
        process.exitCode = 1
      }

      json({ ok, checks })

      return
    }

    const icons = { pass: pc.green('✔'), warn: pc.yellow('!'), fail: pc.red('✗') }

    for (const check of checks) {
      console.log(`  ${icons[check.status]} ${pc.bold(check.name)}: ${check.message}`)
    }

    console.log()

    const hasFail = checks.some((c) => c.status === 'fail')

    if (hasFail) {
      process.exitCode = 1
    }
  }
})
