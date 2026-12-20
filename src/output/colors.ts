import picocolors from 'picocolors'

import { isTerminalError, isTerminalOutput } from './terminal-output'

type Colors = ReturnType<typeof picocolors.createColors>

const enabled = picocolors.createColors(true)
const disabled = picocolors.createColors(false)

const colorEnabled = (terminal: boolean): boolean => {
  if (process.env.NO_COLOR) {
    return false
  }

  if (process.env.FORCE_COLOR) {
    return true
  }

  return terminal && process.env.TERM !== 'dumb'
}

const following = (terminal: () => boolean): Colors =>
  new Proxy(disabled, { get: (_target, key) => Reflect.get(colorEnabled(terminal()) ? enabled : disabled, key) })

export const pc = following(isTerminalOutput)

export const stderrPc = following(isTerminalError)
