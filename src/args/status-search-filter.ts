import { type PaginationArgs, rejectInvalidPagination } from '../api/pagination'
import { error } from '../output/output'
import { rejectEmptyFlags } from './empty-flag'
import { parseEnumFlag } from './enum-flag'

type StatusSearchArgs = PaginationArgs & {
  status?: string
  search?: string
}

export const statusSearchFilter = (args: StatusSearchArgs, statuses: readonly [string, ...string[]]): Record<string, string> | undefined => {
  if (rejectEmptyFlags(args, ['search']) || rejectInvalidPagination(args)) {
    return undefined
  }

  const query: Record<string, string> = {}

  try {
    if (args.status !== undefined) {
      query.status = parseEnumFlag(args.status, '--status', statuses, { uppercase: true })
    }
  } catch (err: unknown) {
    error(err)
    process.exitCode = 1

    return undefined
  }

  if (args.search) {
    query.search = args.search
  }

  return query
}
