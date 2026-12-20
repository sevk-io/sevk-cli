import { error } from '../output/output'
import { AUDIENCE_VISIBILITIES } from '../types/audience-record'
import { parseEnumFlag } from './enum-flag'

export const audienceVisibilityHelp = `Visibility: ${AUDIENCE_VISIBILITIES.join(' or ')}`

export const parseAudienceVisibility = (value: string | undefined): typeof AUDIENCE_VISIBILITIES[number] | undefined | null => {
  try {
    return parseEnumFlag(value, '--visibility', AUDIENCE_VISIBILITIES, { uppercase: true })
  } catch (err: unknown) {
    error(err)
    process.exitCode = 1

    return null
  }
}
