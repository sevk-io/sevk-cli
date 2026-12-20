import { countOf } from '../output/plural'
import type { ResourcePick } from './resource-picker'

export const audienceHint = (audience: { id: string, contactsCount?: unknown }): string | undefined =>
  typeof audience.contactsCount === 'number' ? countOf(audience.contactsCount, 'contact') : undefined

export const audiencePick: ResourcePick = { endpoint: '/audiences', labelKey: 'name', hint: audienceHint }
