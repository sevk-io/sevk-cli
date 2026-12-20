import { SevkApiError } from './sevk-api-error'

const CAPABILITY_RESTRICTIONS = [
  /does not have required capability/i,
  /restricted to a domain/i,
  /cannot access project-global resources/i
]

export const isCapabilityRestriction = (err: unknown): boolean =>
  err instanceof SevkApiError &&
  err.statusCode === 403 &&
  CAPABILITY_RESTRICTIONS.some(pattern => pattern.test(err.message))
