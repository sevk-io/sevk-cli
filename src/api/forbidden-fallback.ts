import { isCapabilityRestriction } from './capability-restriction'

export const whenForbidden = <T>(fallback: T) => (err: unknown): T => {
  if (isCapabilityRestriction(err)) {
    return fallback
  }

  throw err
}
