import * as p from '@clack/prompts'

import { emailAnswer, type EmailRule } from '../input/email-rules'

const SENDER_PREFIXES = ['noreply', 'hello', 'hi', 'info', 'support', 'contact', 'no-reply', 'team', 'news']
const CUSTOM_ADDRESS = '__custom__'

export const promptSenderAddress = async (hostname: string, label: string, rule: EmailRule): Promise<string | undefined> => {
  const suggestions = SENDER_PREFIXES.map((prefix) => `${prefix}@${hostname}`)
  const picked = await p.select({
    message: `${label} (@${hostname})`,
    options: [
      ...suggestions.map((address) => ({ value: address, label: address })),
      { value: CUSTOM_ADDRESS, label: 'Custom address...' }
    ]
  })

  if (p.isCancel(picked)) {
    return undefined
  }

  if (picked !== CUSTOM_ADDRESS) {
    return picked
  }

  const custom = await p.text({
    message: label,
    placeholder: `you@${hostname}`,
    validate: emailAnswer(rule)
  })

  return p.isCancel(custom) ? undefined : custom
}
