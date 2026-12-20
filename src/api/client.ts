import { resolveApiKey } from '../config/config'
import { CliError } from '../lib/cli-error'
import { loginCommand } from '../output/command-hint'
import type { CreateClientOptions } from '../types/client-types'
import { SevkClient } from './sevk-client'

export { DEFAULT_BASE_URL } from './client-config'
export { SevkApiError } from './sevk-api-error'
export { SevkClient } from './sevk-client'

export const createClient = async (
  options: CreateClientOptions
): Promise<SevkClient> => {
  const resolved = await resolveApiKey(options)

  if (!resolved) {
    throw new CliError('USAGE_ERROR', `No API key found. Run \`${loginCommand({ profile: options.profile, 'base-url': options.baseUrl })}\` or set SEVK_API_KEY environment variable.`)
  }

  return new SevkClient(resolved.key, resolved.baseUrl)
}
