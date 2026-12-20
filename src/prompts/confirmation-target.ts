import type { SevkClient } from '../api/sevk-client'

export const confirmationTarget = async <T>(
  client: SevkClient,
  path: string,
  fallback: string,
  describe: (record: T) => string
): Promise<string> => await client.get<T>(path).then(describe, () => fallback)
