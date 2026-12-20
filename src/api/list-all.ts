import type { QueryParameters } from '../types/client-types'
import type { PaginationResult } from './pagination'
import { SevkApiError } from './sevk-api-error'
import type { SevkClient } from './sevk-client'

const PAGE_SIZE = 100

export const listAll = async <T>(
  client: SevkClient,
  path: string,
  query: QueryParameters = {},
  isEnough: (items: T[]) => boolean = () => false
): Promise<T[]> => {
  const items: T[] = []
  const seenCursors = new Set<string>()
  let after: string | undefined

  for (;;) {
    const page = await client.get<PaginationResult<T>>(path, { ...query, limit: PAGE_SIZE, after })

    items.push(...page.items)

    if (!page.hasMore || isEnough(items)) {
      return items
    }

    if (!page.nextCursor || seenCursors.has(page.nextCursor)) {
      throw new SevkApiError('The API promised more results without a new cursor', 200, 'INVALID_RESPONSE')
    }

    seenCursors.add(page.nextCursor)
    after = page.nextCursor
  }
}
