import { defineCommand } from 'citty'

import addContacts from './add-contacts'
import create from './create'
import del from './delete'
import get from './get'
import list from './list'
import listContacts from './list-contacts'
import removeContact from './remove-contact'
import update from './update'

export default defineCommand({
  meta: { name: 'topics', description: 'Manage email topics' },
  subCommands: { list, create, get, update, delete: del, 'add-contacts': addContacts, 'remove-contact': removeContact, 'list-contacts': listContacts }
})
