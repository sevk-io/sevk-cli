import * as p from '@clack/prompts'

import { apiPath } from '../api/api-path'
import { createClient } from '../api/client'
import { listAll } from '../api/list-all'
import type { SevkClient } from '../api/sevk-client'
import { pc } from '../output/colors'
import type { CreateClientOptions } from '../types/client-types'
import { type SelectOption, selectOption } from './select-option'

type PickedItem = Record<string, unknown> & { id: string }

export interface ResourcePick {
  endpoint: string
  labelKey: string
  hint?: (item: PickedItem) => string | undefined
  query?: Record<string, string>
  statuses?: readonly string[]
}

const toOption = (pick: ResourcePick, item: PickedItem): SelectOption =>
  selectOption(item.id, item[pick.labelKey] as string | undefined, pick.hint?.(item))

const pickByStatus = async (
  pick: ResourcePick,
  client: SevkClient,
  statuses: readonly string[]
): Promise<string | null> => {
  const items: PickedItem[] = []

  for (const status of statuses) {
    items.push(...await listAll<PickedItem>(client, pick.endpoint, { ...pick.query, status }))
  }

  if (items.length === 0) {
    console.log(pc.yellow('  No items found.'))

    return null
  }

  const selected = await p.select({
    message: 'Select',
    options: [...items.map(item => toOption(pick, item)), { value: 'back', label: '← Back' }]
  })

  return p.isCancel(selected) || selected === 'back' ? null : selected
}

export const audienceResource = (
  resource: 'topics' | 'segments',
  audienceId: string,
  labelKey: string
): ResourcePick => ({
  endpoint: apiPath`/${resource}`,
  labelKey,
  query: { audienceId }
})

export const pickResource = async (
  pick: ResourcePick,
  clientOptions: CreateClientOptions
): Promise<string | null> => {
  try {
    const client = await createClient(clientOptions)

    if (pick.statuses) {
      return await pickByStatus(pick, client, pick.statuses)
    }

    let page = 1
    const limit = 20
    let after: string | undefined
    const history: Array<string | undefined> = []

    while (true) {
      const result = await client.get<{
        items?: unknown
        hasMore?: boolean
        nextCursor?: string | null
      }>(pick.endpoint, { ...pick.query, limit, after })
      const items = result.items

      if (!Array.isArray(items) || items.length === 0) {
        console.log(pc.yellow('  No items found.'))

        return null
      }

      const options: SelectOption[] = (items as PickedItem[]).map(item => toOption(pick, item))

      if (history.length > 0) {
        options.push({ value: '__prev__', label: `← Page ${page - 1}` })
      }

      if (result.hasMore && result.nextCursor) {
        options.push({ value: '__next__', label: `→ Page ${page + 1}`, hint: `Page ${page}` })
      }

      options.push({ value: 'back', label: '← Back' })

      const selected = await p.select({
        message: history.length > 0 || result.hasMore ? `Select (Page ${page})` : 'Select',
        options
      })

      if (p.isCancel(selected) || selected === 'back') {
        return null
      }

      if (selected === '__prev__') {
        after = history.pop()
        page--
        continue
      }

      if (selected === '__next__' && result.nextCursor) {
        history.push(after)
        after = result.nextCursor
        page++
        continue
      }

      return selected as string
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)

    console.log(pc.red(`  ✗ ${message}`))

    return null
  }
}
