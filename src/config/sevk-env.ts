type SevkVariable = 'SEVK_API_KEY' | 'SEVK_BASE_URL' | 'SEVK_PROFILE'

export const sevkEnv = (name: SevkVariable): string | undefined => {
  const value = process.env[name]

  return value?.trim() ? value : undefined
}
