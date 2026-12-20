import { domainToASCII } from 'node:url'

const LOCAL_CHARACTER = /^[A-Za-z0-9_'+.-]$/
const LOCAL_LAST = /^[A-Za-z0-9_+-]$/
const DOMAIN_LABEL = /^[A-Za-z0-9][A-Za-z0-9-]*$/
const TOP_LEVEL = /^[A-Za-z]{2,}$/
const VISIBLE_ASCII = /^[\x21-\x7e]*$/

export const isEmail = (text: string): boolean => {
  const separator = text.indexOf('@')

  if (separator < 0 || text.startsWith('.') || text.includes('..')) {
    return false
  }

  const local = text.slice(0, separator)
  const domain = text.slice(separator + 1)
  const last = local.at(-1)

  if (last === undefined || ![...local].every(character => LOCAL_CHARACTER.test(character)) || !LOCAL_LAST.test(last)) {
    return false
  }

  const dot = domain.lastIndexOf('.')

  if (dot < 0) {
    return false
  }

  return TOP_LEVEL.test(domain.slice(dot + 1)) && domain.slice(0, dot).split('.').every(label => DOMAIN_LABEL.test(label))
}

export const canonicalEmail = (value: string): string | undefined => {
  const trimmed = value.trim()
  const separator = trimmed.lastIndexOf('@')

  if (separator <= 0 || trimmed.indexOf('@') !== separator || separator === trimmed.length - 1) {
    return undefined
  }

  const local = trimmed.slice(0, separator).toLowerCase()
  const domain = domainToASCII(trimmed.slice(separator + 1).replace(/\.+$/, '')).toLowerCase()

  if (domain === '' || [...local].length > 64 || !VISIBLE_ASCII.test(local) || !VISIBLE_ASCII.test(domain)) {
    return undefined
  }

  const canonical = `${local}@${domain}`

  return [...canonical].length > 254 ? undefined : canonical
}
