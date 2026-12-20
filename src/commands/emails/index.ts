import { defineCommand } from 'citty'

import cancel from './cancel'
import get from './get'
import send from './send'
import sendBatch from './send-batch'
import update from './update'

export default defineCommand({
  meta: { name: 'emails', description: 'Send and manage emails' },
  subCommands: { send, get, 'send-batch': sendBatch, update, cancel }
})
