import * as p from '@clack/prompts'

import { ALL_TARGET_LABEL } from '../output/broadcast-label'
import type { CreateClientOptions } from '../types/client-types'
import { audiencePick } from './audience-pick'
import { audienceResource, pickResource } from './resource-picker'

const TARGET_TYPES = [
  { value: 'ALL', label: ALL_TARGET_LABEL },
  { value: 'AUDIENCE', label: 'An audience' },
  { value: 'TOPIC', label: 'A topic' },
  { value: 'SEGMENT', label: 'A segment' }
] as const

export const promptBroadcastTargetArgs = async (clientOptions: CreateClientOptions): Promise<string[] | null> => {
  const targetType = await p.select({ message: 'Target', options: [...TARGET_TYPES] })

  if (p.isCancel(targetType)) {
    return null
  }

  if (targetType === 'ALL') {
    return [`--target-type=${targetType}`]
  }

  const audienceId = await pickResource(audiencePick, clientOptions)

  if (!audienceId) {
    return null
  }

  if (targetType === 'AUDIENCE') {
    return [`--target-type=${targetType}`, `--audience-id=${audienceId}`]
  }

  const resource = targetType === 'TOPIC' ? 'topics' : 'segments'
  const id = await pickResource(audienceResource(resource, audienceId, 'name'), clientOptions)

  if (!id) {
    return null
  }

  return [`--target-type=${targetType}`, `--${targetType === 'TOPIC' ? 'topic' : 'segment'}-id=${id}`]
}
