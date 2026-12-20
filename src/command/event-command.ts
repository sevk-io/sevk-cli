import { rejectEmptyFlags } from '../args/empty-flag'
import { rejectInvalidEmails } from '../input/email-rules'
import { eventBody } from '../input/event-input'
import { error } from '../output/output'

interface EventArgDescriptions {
  contactData: string
  backfill: string
}

export const eventArgs = (descriptions: EventArgDescriptions) => ({
  name: { type: 'string' as const, description: 'Event name', required: true as const },
  'contact-id': { type: 'string' as const, description: 'Contact ID (send it alone, without --email or --external-id)' },
  email: { type: 'string' as const, description: 'Contact email' },
  'external-id': { type: 'string' as const, description: 'Contact external ID' },
  data: { type: 'string' as const, description: 'Event data as a JSON object' },
  'contact-data': { type: 'string' as const, description: descriptions.contactData },
  'occurred-at': { type: 'string' as const, description: 'RFC 3339 time the event happened (defaults to now)' },
  backfill: { type: 'boolean' as const, description: descriptions.backfill }
})

export const readEventBody = (args: Parameters<typeof eventBody>[0]): ReturnType<typeof eventBody> | undefined => {
  if (rejectEmptyFlags(args, ['name']) || rejectInvalidEmails(args, { email: 'contact' })) {
    return undefined
  }

  try {
    return eventBody(args)
  } catch (err: unknown) {
    error(err)
    process.exitCode = 1

    return undefined
  }
}
