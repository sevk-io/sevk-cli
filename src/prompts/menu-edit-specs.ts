import { apiPath } from '../api/api-path'
import { emailAnswer } from '../input/email-rules'
import { webhookUrlAnswer } from '../input/webhook-url'
import { AUDIENCE_VISIBILITIES } from '../types/audience-record'
import {
  contactNameAnswer,
  externalIdAnswer,
  optionalText,
  requiredText,
  webhookEventsAnswer
} from './edit-answers'
import type { EditSpec } from './menu-edit'

const text = (value: unknown): string => typeof value === 'string' ? value : ''

const contactData = (record: Record<string, unknown>, key: string): string => {
  const data = record.data

  return typeof data === 'object' && data !== null ? text((data as Record<string, unknown>)[key]) : ''
}

export const contactEdit: EditSpec = {
  path: (id) => apiPath`/contacts/${id}`,
  fields: [
    { kind: 'text', flag: 'email', label: 'Email', read: (record) => text(record.email), validate: emailAnswer('contact') },
    { kind: 'text', flag: 'external-id', label: 'External ID', read: (record) => text(record.externalId), clearFlag: 'clear-external-id', validate: externalIdAnswer },
    { kind: 'text', flag: 'first-name', label: 'First name', read: (record) => contactData(record, 'firstName'), validate: contactNameAnswer('firstName') },
    { kind: 'text', flag: 'last-name', label: 'Last name', read: (record) => contactData(record, 'lastName'), validate: contactNameAnswer('lastName') },
    { kind: 'confirm', label: 'Subscribed?', read: (record) => record.subscribed === true, toArgs: (value) => [value ? '--subscribed' : '--no-subscribed'] }
  ]
}

export const audienceEdit: EditSpec = {
  path: (id) => apiPath`/audiences/${id}`,
  fields: [
    { kind: 'text', flag: 'name', label: 'Name', read: (record) => text(record.name), validate: requiredText(255) },
    { kind: 'text', flag: 'description', label: 'Description', read: (record) => text(record.description), validate: optionalText(1000) },
    { kind: 'select', flag: 'visibility', label: 'Visibility', options: [...AUDIENCE_VISIBILITIES], read: (record) => text(record.visibility) }
  ]
}

export const templateEdit: EditSpec = {
  path: (id) => apiPath`/templates/${id}`,
  fields: [
    { kind: 'text', flag: 'title', label: 'Title', read: (record) => text(record.title), validate: requiredText(255) },
    { kind: 'select', flag: 'style', label: 'Style', options: ['HTML', 'MARKUP'], read: (record) => text(record.style) }
  ]
}

export const webhookEdit: EditSpec = {
  path: (id) => apiPath`/webhooks/${id}`,
  fields: [
    { kind: 'text', flag: 'url', label: 'URL', read: (record) => text(record.url), validate: webhookUrlAnswer },
    { kind: 'text', flag: 'events', label: 'Events (comma-separated)', read: (record) => Array.isArray(record.events) ? record.events.join(',') : '', validate: webhookEventsAnswer },
    { kind: 'confirm', label: 'Enabled?', read: (record) => record.enabled === true, toArgs: (value) => [`--enabled=${value}`] }
  ]
}

export const topicEdit: EditSpec = {
  path: (id) => apiPath`/topics/${id}`,
  fields: [
    { kind: 'text', flag: 'name', label: 'Name', read: (record) => text(record.name), validate: requiredText(255) },
    { kind: 'text', flag: 'description', label: 'Description', read: (record) => text(record.description), validate: optionalText(1000) }
  ]
}
