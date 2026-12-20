import { defineCommand } from 'citty'

import activity from './activity'
import create from './create'
import createBatch from './create-batch'
import del from './delete'
import events from './events'
import get from './get'
import list from './list'
import update from './update'
import updateBatch from './update-batch'

export default defineCommand({
  meta: { name: 'contacts', description: 'Manage contacts' },
  subCommands: {
    list,
    create,
    get,
    update,
    delete: del,
    activity,
    events,
    'create-batch': createBatch,
    'update-batch': updateBatch
  }
})
