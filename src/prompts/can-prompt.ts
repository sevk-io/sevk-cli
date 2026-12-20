import { isInteractive } from '../output/output'

export const canPrompt = (): boolean => {
  return isInteractive() && process.stdin.isTTY === true
}
