import { type PaginationArgs, rejectInvalidPagination } from '../api/pagination'
import { rejectEmptyFlags } from './empty-flag'

type ContactFilterArgs = PaginationArgs & {
  search?: string
  subscribed?: boolean
}

export const contactFilter = (args: ContactFilterArgs, ownFlags: readonly string[] = []): Record<string, string | boolean> | undefined => {
  if (rejectEmptyFlags(args, [...ownFlags, 'search']) || rejectInvalidPagination(args)) {
    return undefined
  }

  const query: Record<string, string | boolean> = {}

  if (args.search) {
    query.search = args.search
  }

  if (args.subscribed !== undefined) {
    query.subscribed = args.subscribed
  }

  return query
}
