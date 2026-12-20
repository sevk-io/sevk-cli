import { CliError } from '../lib/cli-error'

const MAX_LIST_ADDRESSES = 50
const MAX_UNIQUE_RECIPIENTS = 50

export const assertRecipientList = (flag: string, addresses: readonly string[] | undefined): void => {
  if (addresses !== undefined && addresses.length > MAX_LIST_ADDRESSES) {
    throw new CliError('VALIDATION_ERROR', `${flag} accepts at most ${MAX_LIST_ADDRESSES} addresses`)
  }
}

export const assertRecipientTotal = (to: readonly string[], cc: readonly string[] = [], bcc: readonly string[] = []): void => {
  const seen = new Set(to.map(address => address.toLowerCase()))
  const copies = [...cc, ...bcc].filter(address => {
    const key = address.toLowerCase()

    if (seen.has(key)) return false

    seen.add(key)

    return true
  })

  if (1 + copies.length > MAX_UNIQUE_RECIPIENTS) {
    throw new CliError('VALIDATION_ERROR', `Each email may contain at most ${MAX_UNIQUE_RECIPIENTS} unique recipients across To, Cc, and Bcc`)
  }
}
