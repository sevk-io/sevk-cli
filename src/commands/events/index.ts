import { defineCommand } from 'citty'

import get from './get'
import list from './list'
import names from './names/index'
import send from './send'
import sendBatch from './send-batch'
import simulate from './simulate'

export default defineCommand({
  meta: { name: 'events', description: 'Send and inspect contact events' },
  subCommands: { send, 'send-batch': sendBatch, simulate, list, get, names }
})
