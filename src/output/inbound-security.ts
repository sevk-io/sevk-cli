import { pc } from './colors'
import { countOf } from './plural'
import { keyValue } from './table'

export interface InboundSecurityConfig {
  id?: string
  createdAt?: string
  updatedAt?: string
  domainId: string
  dmarcStrict: boolean
  spfRequired: boolean
  spamThreshold: number | null
  catchAllEnabled: boolean
  acceptedRecipients: string[]
  maxAttachmentSize: number
  allowedMimeTypes: string[]
  platform: { maxAttachmentSizeCap: number }
}

const acceptedRecipients = (config: InboundSecurityConfig): string => {
  if (config.catchAllEnabled) {
    return pc.dim('(all)')
  }

  return config.acceptedRecipients.join(', ') || pc.dim('(none)')
}

const yesNo = (value: boolean): string => value ? pc.green('Yes') : pc.red('No')

export const printInboundSecurity = (config: InboundSecurityConfig): void => {
  console.log()
  keyValue([
    ['Domain ID', config.domainId],
    ['DMARC strict', yesNo(config.dmarcStrict)],
    ['SPF required', yesNo(config.spfRequired)],
    ['Spam threshold', config.spamThreshold === null ? pc.dim('default') : String(config.spamThreshold)],
    ['Catch-all', yesNo(config.catchAllEnabled)],
    ['Accepted recipients', acceptedRecipients(config)],
    ['Max attachment size', countOf(config.maxAttachmentSize, 'byte')],
    ['Allowed MIME types', config.allowedMimeTypes.join(', ') || pc.dim('(any)')]
  ])

  console.log()
  console.log(pc.bold('Platform limits'))
  keyValue([
    ['Max attachment size cap', countOf(config.platform.maxAttachmentSizeCap, 'byte')]
  ])

  console.log()
}
