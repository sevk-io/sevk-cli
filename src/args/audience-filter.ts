import { rejectEmptyFlags } from './empty-flag'

type AudienceFilterArgs = {
  'audience-id'?: string
  search?: string
}

export const audienceFilterQuery = (args: AudienceFilterArgs): Record<string, string> | undefined => {
  if (rejectEmptyFlags(args, ['audience-id', 'search'])) {
    return undefined
  }

  const query: Record<string, string> = {}

  if (args['audience-id'] !== undefined) {
    query.audienceId = args['audience-id']
  }

  if (args.search !== undefined) {
    query.search = args.search
  }

  return query
}
