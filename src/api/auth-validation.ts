import { isCapabilityRestriction } from './capability-restriction'

type ApiKeyValidation = 'authenticated' | 'capability-limited'

export const validateApiKeyAgainstApi = async (
  client: { get: (path: string, query?: { limit: number }) => Promise<unknown> }
): Promise<ApiKeyValidation> => {
  try {
    await client.get('/domains', { limit: 1 })

    return 'authenticated'
  } catch (err: unknown) {
    if (isCapabilityRestriction(err)) {
      return 'capability-limited'
    }

    throw err
  }
}
