import { defineCommand } from 'citty'

import { ignoringGlobals } from '~/args/ignored-globals'
import { removeAllProfiles, resolveProfileName } from '~/config/config'
import { removeSavedProfile } from '~/config/profile-removal'
import {
  json,
  shouldOutputJson,
  success
} from '~/output/output'
import { confirmAction } from '~/prompts/confirm'

export default ignoringGlobals(['api-key', 'base-url'], defineCommand({
  meta: { name: 'logout', description: 'Remove saved credentials' },
  args: {
    profile: { type: 'string', description: 'Remove specific profile' },
    all: { type: 'boolean', description: 'Remove all profiles' },
    json: { type: 'boolean', description: 'Output as JSON' },
    yes: { type: 'boolean', alias: 'y', description: 'Skip confirmation' }
  },
  async run({ args }) {
    if (args.all) {
      if (!await confirmAction('Remove all saved profiles?', args.yes)) {
        return
      }

      await removeAllProfiles()
      if (shouldOutputJson(args)) {
        json({ success: true, removed: 'all' })
      } else {
        success('All profiles removed')
      }

      return
    }

    const name = await resolveProfileName(args.profile)

    await removeSavedProfile(name, args)
  }
}))
