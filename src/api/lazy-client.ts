import type { CreateClientOptions } from '../types/client-types'
import { createClient } from './client'
import type { SevkClient } from './sevk-client'

export const lazyClient = (options: CreateClientOptions): () => Promise<SevkClient> => {
  let client: Promise<SevkClient> | undefined

  return () => client ??= createClient(options)
}
