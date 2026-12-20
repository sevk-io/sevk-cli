import { defineCommand } from 'citty'

import cancel from './cancel'
import get from './get'
import list from './list'
import retry from './retry'

export default defineCommand({
  meta: { name: 'executions', description: 'Inspect and manage workflow executions' },
  subCommands: { list, get, cancel, retry }
})
