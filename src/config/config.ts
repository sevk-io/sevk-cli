import {
  chmod,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile
} from 'node:fs/promises'
import { join } from 'node:path'

import { CliError } from '../lib/cli-error'
import { sevkEnv } from './sevk-env'

interface Profile {
  api_key: string
  base_url?: string
}

interface Config {
  active_profile: string
  profiles: Record<string, Profile>
}

const isWindows = process.platform === 'win32'

const getConfigDir = (): string => {
  const base = process.env.XDG_CONFIG_HOME
    || process.env.APPDATA
    || join(process.env.HOME || process.env.USERPROFILE || '~', '.config')

  return join(base, 'sevk')
}

export const getConfigPath = (): string => {
  return join(getConfigDir(), 'credentials.json')
}

const ensureConfigDir = async (): Promise<void> => {
  const dir = getConfigDir()

  await mkdir(dir, { recursive: true })
  if (!isWindows) {
    await chmod(dir, 0o700).catch(() => undefined)
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isProfile = (value: unknown): value is Profile =>
  isRecord(value) && typeof value.api_key === 'string' && (value.base_url === undefined || typeof value.base_url === 'string')

const parseConfig = (raw: string): Config | undefined => {
  let value: unknown

  try {
    value = JSON.parse(raw)
  } catch {
    return undefined
  }

  return isRecord(value) && typeof value.active_profile === 'string' && isRecord(value.profiles) && Object.values(value.profiles).every(isProfile)
    ? value as unknown as Config
    : undefined
}

const isAbsent = (err: unknown): boolean => {
  const code = (err as { code?: unknown } | null)?.code

  return code === 'ENOENT' || code === 'ENOTDIR'
}

const readConfigFile = async (): Promise<string | undefined> => {
  const path = getConfigPath()

  try {
    return await readFile(path, 'utf-8')
  } catch (err: unknown) {
    if (isAbsent(err)) {
      return undefined
    }

    throw new CliError('VALIDATION_ERROR', `Cannot read config file: ${path}`)
  }
}

const loadConfig = async (): Promise<Config | undefined> => {
  const raw = await readConfigFile()

  if (raw === undefined) {
    return undefined
  }

  const config = parseConfig(raw)

  if (config === undefined) {
    throw new CliError('VALIDATION_ERROR', `Config file is corrupt: ${getConfigPath()}. Fix it or run \`sevk logout --all\` to reset.`)
  }

  return config
}

const readConfig = async (): Promise<Config> =>
  await loadConfig() ?? { active_profile: 'default', profiles: {} }

export const verifyConfigFile = async (): Promise<boolean> =>
  await loadConfig() !== undefined

const writeConfig = async (config: Config): Promise<void> => {
  await ensureConfigDir()
  const path = getConfigPath()
  const tmp = `${path}.${process.pid}.tmp`

  try {
    await writeFile(tmp, JSON.stringify(config, null, 2), { encoding: 'utf-8', mode: 0o600 })
    await rename(tmp, path)
  } catch (err: unknown) {
    await rm(tmp, { force: true }).catch(() => undefined)
    throw err
  }
}

const selectProfileName = (config: Config, flag?: string): string => {
  return flag || sevkEnv('SEVK_PROFILE') || config.active_profile
}

export const resolveProfileName = async (flag?: string): Promise<string> => {
  return selectProfileName(await readConfig(), flag)
}

export const resolveApiKey = async (opts: { apiKey?: string, baseUrl?: string, profile?: string }): Promise<{
  key: string
  source: string
  baseUrl?: string
} | null> => {
  if (opts.apiKey !== undefined) {
    const formatError = validateKeyFormat(opts.apiKey)
    if (formatError) throw new CliError('VALIDATION_ERROR', `Invalid --api-key: ${formatError}`)
    return { key: opts.apiKey, source: 'flag', baseUrl: opts.baseUrl || sevkEnv('SEVK_BASE_URL') }
  }

  const envKey = sevkEnv('SEVK_API_KEY')

  if (envKey) {
    return { key: envKey, source: 'env', baseUrl: opts.baseUrl || sevkEnv('SEVK_BASE_URL') }
  }

  const config = await readConfig()
  const profileName = selectProfileName(config, opts.profile)
  const profile = config.profiles[profileName]

  if (profile) {
    return {
      key: profile.api_key,
      source: `profile:${profileName}`,
      baseUrl: opts.baseUrl || profile.base_url
    }
  }

  return null
}

export const validateBaseUrl = (url: string): string | null => {
  let parsed: URL

  if (url !== url.trim()) {
    return 'Base URL must not include leading or trailing whitespace'
  }

  try {
    parsed = new URL(url)
  } catch {
    return 'Invalid URL'
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return 'Base URL must use http:// or https://'
  }

  if (
    parsed.protocol === 'http:' &&
    parsed.hostname !== 'localhost' &&
    parsed.hostname !== '127.0.0.1' &&
    parsed.hostname !== '[::1]'
  ) {
    return 'Base URL must use HTTPS unless it targets localhost'
  }

  if (url.includes('?') || url.includes('#')) {
    return 'Base URL must not include a query string or fragment'
  }

  if (parsed.username || parsed.password) {
    return 'Base URL must not include credentials'
  }

  return null
}

export const validateKeyFormat = (key: string): string | null => {
  if (!key) {
    return 'API key is required'
  }

  if (!key.startsWith('sevk_')) {
    return 'API key must start with "sevk_"'
  }

  if (key.length < 10) {
    return 'API key is too short'
  }

  return null
}

export const storeApiKey = async (apiKey: string, profileName?: string, baseUrl?: string): Promise<void> => {
  const config = await readConfig()
  const name = profileName || 'default'

  config.profiles[name] = { api_key: apiKey, base_url: baseUrl ?? config.profiles[name]?.base_url }
  config.active_profile = name

  await writeConfig(config)
}

export const removeProfile = async (name: string): Promise<boolean> => {
  const config = await readConfig()

  if (!config.profiles[name]) {
    return false
  }

  delete config.profiles[name]

  if (config.active_profile === name) {
    const remaining = Object.keys(config.profiles)

    config.active_profile = remaining[0] || 'default'
  }

  await writeConfig(config)

  return true
}

export const removeAllProfiles = async (): Promise<void> => {
  await writeConfig({ active_profile: 'default', profiles: {} })
}

export const setActiveProfile = async (name: string): Promise<boolean> => {
  const config = await readConfig()

  if (!config.profiles[name]) {
    return false
  }

  config.active_profile = name
  await writeConfig(config)

  return true
}

export const listProfiles = async (): Promise<{ name: string, active: boolean, baseUrl?: string }[]> => {
  const config = await readConfig()

  return Object.entries(config.profiles).map(([name, profile]) => ({
    name,
    active: name === config.active_profile,
    baseUrl: profile.base_url
  }))
}

export const updateProfileBaseUrl = async (name: string, baseUrl: string | null): Promise<boolean> => {
  const config = await readConfig()

  if (!config.profiles[name]) {
    return false
  }

  if (baseUrl === null) {
    delete config.profiles[name].base_url
  } else {
    config.profiles[name].base_url = baseUrl
  }

  await writeConfig(config)

  return true
}

export const getProfileBaseUrl = async (name: string): Promise<string | undefined> => {
  const config = await readConfig()

  return config.profiles[name]?.base_url
}

export const renameProfile = async (oldName: string, newName: string): Promise<boolean> => {
  const config = await readConfig()

  if (!config.profiles[oldName]) {
    return false
  }

  if (config.profiles[newName]) {
    return false
  }

  config.profiles[newName] = config.profiles[oldName]
  delete config.profiles[oldName]

  if (config.active_profile === oldName) {
    config.active_profile = newName
  }

  await writeConfig(config)

  return true
}

export const maskKey = (key: string): string => {
  if (key.length <= 10) {
    return '***'
  }

  return `${key.slice(0, 6)}...${key.slice(-4)}`
}
