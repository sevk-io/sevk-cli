import { CliError } from '../lib/cli-error'
import { error } from '../output/output'
import { isPrivateLiteral } from './private-address'

export const webhookUrlError = (value: string): string | undefined => {
  if (!URL.canParse(value)) return 'Invalid webhook URL'
  if (!value.startsWith('https://')) return 'Webhook URL must use https://'

  const host = new URL(value).hostname.replace(/^\[|\]$/g, '')

  if (host === 'localhost' || host.endsWith('.localhost')) return 'Invalid webhook URL: Localhost is not allowed'

  return isPrivateLiteral(host) ? 'Invalid webhook URL: Private/reserved IP not allowed' : undefined
}

export const webhookUrlAnswer = (value: string | undefined): string | undefined =>
  value === undefined || value.trim() === '' ? 'Required' : webhookUrlError(value)

export const rejectInvalidWebhookUrl = (url: string | undefined): boolean => {
  const message = url === undefined || url === '' ? undefined : webhookUrlError(url)

  if (message === undefined) return false

  error(new CliError('VALIDATION_ERROR', `--url: ${message}`))
  process.exitCode = 1

  return true
}
