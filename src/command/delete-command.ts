import { lazyClient } from '../api/lazy-client'
import type { SevkClient } from '../api/sevk-client'
import { getClientOpts, type GlobalArgs, isJsonOutput } from '../args/args'
import { error, json, success } from '../output/output'
import { withSpinner } from '../output/spinner'
import { confirmAction } from '../prompts/confirm'

interface DeleteCommand<T> {
  args: GlobalArgs & { yes?: boolean }
  request: (client: SevkClient) => Promise<T>
  question: (client: SevkClient) => Promise<string> | string
  start: string
  done: (result: T) => string
}

export const runDelete = async <T>(command: DeleteCommand<T>): Promise<void> => {
  const client = lazyClient(getClientOpts(command.args))

  if (!await confirmAction(async () => command.question(await client()), command.args.yes)) {
    return
  }

  const connected = await client()

  try {
    const result = await withSpinner({ start: command.start }, () => command.request(connected))

    if (isJsonOutput(command.args)) {
      json(result)
    } else {
      success(command.done(result))
    }
  } catch (err: unknown) {
    error(err)
    process.exitCode = 1
  }
}
