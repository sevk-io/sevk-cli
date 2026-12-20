import { CliError } from '../lib/cli-error'
import { error } from '../output/output'
import { canonicalEmail, isEmail } from './email-address'

const LENGTH_MESSAGE = 'Email address must not exceed 254 characters, with at most 64 before @'
const NAME_EMAIL = /^[^<>]+<[^\s@]+@[^\s@]+\.[^\s@]+>$/
const PLAIN_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const senderAddress = (value: string): string => {
  const start = value.indexOf('<')
  const end = value.indexOf('>')

  if (start < 0) return value
  if (end >= 0) return end > start + 1 ? value.slice(start + 1, end) : ''

  return [...value.slice(start + 1)].slice(0, -1).join('')
}

const isNameEmail = (value: string): boolean => {
  if (/[\r\n\0]/.test(value) || value.split('<').length > 2 || value.split('>').length > 2) {
    return false
  }

  return canonicalEmail(senderAddress(value)) !== undefined && (PLAIN_EMAIL.test(value) || NAME_EMAIL.test(value))
}

const domainSender = (value: string): string => {
  const separator = value.lastIndexOf('@')
  const domain = canonicalEmail(`a@${value.slice(separator + 1)}`)?.split('@')[1]

  return separator >= 0 && domain !== undefined ? `${value.slice(0, separator)}@${domain}` : value
}

const RULES = {
  recipient: (value: string) => !isEmail(value) ? 'Invalid email' : canonicalEmail(value) === undefined ? LENGTH_MESSAGE : undefined,
  contact: (value: string) => {
    const email = value.trim().toLowerCase()

    return !isEmail(email) ? 'Invalid email address' : canonicalEmail(email) === undefined ? LENGTH_MESSAGE : undefined
  },
  subscription: (value: string) => isEmail(value.trim().toLowerCase()) ? undefined : 'Invalid email address',
  from: (value: string) => {
    if (!isNameEmail(value)) return 'Invalid email format. Use "email@example.com" or "Name <email@example.com>"'

    const nameEnd = value.indexOf('<')

    return nameEnd >= 0 && [...value.slice(0, nameEnd).trim()].length > 255 ? 'Sender name must not exceed 255 characters' : undefined
  },
  broadcastSender: (value: string) => {
    const canonical = canonicalEmail(value)

    return canonical === undefined || !isEmail(canonical) ? 'Invalid sender email' : undefined
  },
  broadcastReplyTo: (value: string) => !isEmail(value) ? 'Invalid reply-to email' : [...value].length > 255 ? 'Reply-to email is too long' : undefined,
  domainSender: (value: string) => isEmail(domainSender(value)) ? undefined : 'Valid email is required',
  forwardTarget: (value: string) => !isEmail(value) ? 'Forward target must be a valid email address' : [...value].length > 320 ? 'String must contain at most 320 character(s)' : undefined,
  acceptedRecipient: (value: string) => {
    if ([...value].length > 320) return 'String must contain at most 320 character(s)'

    const canonical = canonicalEmail(value)

    if (canonical === undefined || canonical.includes('*')) return 'Enter a full recipient email address without wildcards'

    return isEmail(canonical) ? undefined : 'Invalid email'
  },
  testRecipient: (value: string) => isEmail(value) ? undefined : 'Invalid email'
} as const

export type EmailRule = keyof typeof RULES

export const emailError = (rule: EmailRule, value: string): string | undefined => RULES[rule](value)

export const assertEmailFlag = (flag: string, values: string | readonly string[] | undefined, rule: EmailRule): void => {
  for (const value of values === undefined ? [] : typeof values === 'string' ? [values] : values) {
    const message = emailError(rule, value)

    if (message !== undefined) {
      throw new CliError('VALIDATION_ERROR', `${flag}: ${message} (${value})`)
    }
  }
}

export const rejectInvalidEmails = (args: Readonly<Record<string, unknown>>, rules: Readonly<Record<string, EmailRule>>): boolean => {
  try {
    for (const [flag, rule] of Object.entries(rules)) {
      const value = args[flag]

      if (typeof value === 'string' && value !== '') {
        assertEmailFlag(`--${flag}`, value, rule)
      }
    }

    return false
  } catch (err: unknown) {
    error(err)
    process.exitCode = 1

    return true
  }
}

export const emailAnswer = (rule: EmailRule) => (value: string | undefined): string | undefined =>
  value === undefined || value.trim() === '' ? 'Required' : emailError(rule, value)
