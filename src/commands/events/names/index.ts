import { defineCommand } from 'citty'

import create from './create'
import del from './delete'
import get from './get'
import list from './list'
import update from './update'

export default defineCommand({
  meta: { name: 'names', description: 'Manage event names and their data schemas' },
  subCommands: { list, get, create, update, delete: del }
})
