import { CliError } from '../lib/cli-error'

const CONTENT_ID = /^[^<>\s]+$/u
const MAX_CONTENT_ID_LENGTH = 255

export const assertContentId = (flag: '--cid' | '--inline', contentId: string): void => {
  if (!CONTENT_ID.test(contentId) || contentId.includes('\0') || [...contentId].length > MAX_CONTENT_ID_LENGTH) {
    throw new CliError('VALIDATION_ERROR', `${flag} content ids must be 1-${MAX_CONTENT_ID_LENGTH} characters without spaces or angle brackets.`)
  }
}
