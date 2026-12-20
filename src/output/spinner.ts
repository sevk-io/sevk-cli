import * as p from '@clack/prompts'

import { isInteractive } from './output'

interface SpinnerOptions<T> {
  start: string
  success?: string | ((result: T) => string)
  failed?: (result: T) => boolean
}

export const withSpinner = async <T>(
  opts: SpinnerOptions<T>,
  fn: () => Promise<T>
): Promise<T> => {
  if (!isInteractive()) {
    return fn()
  }

  const s = p.spinner()

  s.start(opts.start)

  try {
    const result = await fn()

    if (opts.success === undefined) {
      s.clear()
    } else {
      const message = typeof opts.success === 'function' ? opts.success(result) : opts.success

      if (opts.failed?.(result)) {
        s.error(message)
      } else {
        s.stop(message)
      }
    }

    return result
  } catch (err: unknown) {
    s.error(opts.start)
    throw err
  }
}
