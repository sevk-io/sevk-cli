import { defineCommand } from 'citty'

import get from './get'
import pause from './pause'
import resetLimit from './reset-limit'
import resume from './resume'
import update from './update'

export default defineCommand({
  meta: { name: 'quota', description: 'Manage the outbound monthly quota' },
  subCommands: { get, update, resume, 'reset-limit': resetLimit, pause }
})
