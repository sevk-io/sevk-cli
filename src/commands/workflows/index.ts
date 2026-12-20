import { defineCommand } from 'citty'

import archive from './archive'
import create from './create'
import del from './delete'
import duplicate from './duplicate'
import executions from './executions/index'
import get from './get'
import list from './list'
import pause from './pause'
import publish from './publish'
import resume from './resume'
import stats from './stats'
import update from './update'

export default defineCommand({
  meta: { name: 'workflows', description: 'Manage automation workflows' },
  subCommands: {
    list,
    create,
    get,
    update,
    delete: del,
    duplicate,
    publish,
    pause,
    resume,
    archive,
    stats,
    executions
  }
})
