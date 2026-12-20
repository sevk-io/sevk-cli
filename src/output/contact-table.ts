import type { Contact } from '../types/contact-record'
import { table } from './table'

export type ContactRow = Pick<Contact, 'id' | 'email' | 'externalId' | 'subscribed' | 'data'>

const text = (value: unknown): string => typeof value === 'string' && value ? value : '-'

const columns = [
  { key: 'id', label: 'ID' },
  { key: 'email', label: 'Email' },
  { key: 'externalId', label: 'External ID', format: text },
  { key: 'firstName', label: 'First Name', format: text },
  { key: 'lastName', label: 'Last Name', format: text },
  { key: 'subscribed', label: 'Subscribed', format: (value: boolean) => value ? 'Yes' : 'No' }
]

export const contactTable = (items: ContactRow[]): void => table(items.map(contact => ({
  ...contact,
  firstName: contact.data?.firstName,
  lastName: contact.data?.lastName
})), columns)
