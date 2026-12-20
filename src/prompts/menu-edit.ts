import * as p from '@clack/prompts'

import { createClient } from '../api/client'
import { pc } from '../output/colors'
import type { CreateClientOptions } from '../types/client-types'

type EditRecord = Record<string, unknown>

type EditField =
  | { kind: 'text', flag: string, label: string, read: (record: EditRecord) => string, clearFlag?: string, validate?: (value: string | undefined) => string | undefined }
  | { kind: 'select', flag: string, label: string, options: readonly string[], read: (record: EditRecord) => string }
  | { kind: 'confirm', label: string, read: (record: EditRecord) => boolean, toArgs: (value: boolean) => string[] }

export interface EditSpec {
  path: (id: string) => string
  fields: readonly EditField[]
}

const ask = async (field: EditField, record: EditRecord): Promise<string[] | symbol> => {
  if (field.kind === 'confirm') {
    const current = field.read(record)
    const answer = await p.confirm({ message: field.label, initialValue: current })

    return p.isCancel(answer) ? answer : answer === current ? [] : field.toArgs(answer)
  }

  const current = field.read(record)
  const answer = field.kind === 'select'
    ? await p.select({ message: field.label, initialValue: current, options: field.options.map((value) => ({ value, label: value })) })
    : await p.text({ message: field.label, initialValue: current, validate: field.validate })

  if (p.isCancel(answer)) {
    return answer
  }

  const value = answer ?? ''

  if (value === current) {
    return []
  }

  return field.kind === 'text' && value === '' && field.clearFlag ? [`--${field.clearFlag}`] : [`--${field.flag}=${value}`]
}

export const promptEdits = async (
  spec: EditSpec,
  id: string,
  clientOptions: CreateClientOptions
): Promise<string[] | null> => {
  let record: EditRecord

  try {
    const client = await createClient(clientOptions)

    record = await client.get<EditRecord>(spec.path(id))
  } catch (err: unknown) {
    console.log(pc.red(`  ✗ ${err instanceof Error ? err.message : String(err)}`))

    return null
  }

  const args: string[] = []

  for (const field of spec.fields) {
    const answer = await ask(field, record)

    if (typeof answer === 'symbol') {
      return null
    }

    args.push(...answer)
  }

  if (args.length === 0) {
    console.log(pc.yellow('  No changes.'))

    return null
  }

  return args
}
