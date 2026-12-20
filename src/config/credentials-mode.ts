import { quoteArg } from '../output/command-hint'

const ACCESS: Array<[number, string]> = [[4, 'readable'], [2, 'writable'], [1, 'executable']]

const access = (bits: number): string => ACCESS.filter(([bit]) => bits & bit).map(([, word]) => word).join(' and ')

export const credentialsModeCheck = (mode: number, path: string): { status: 'pass' | 'warn', message: string } => {
  const permissions = mode & 0o777
  const octal = permissions.toString(8).padStart(3, '0')
  const group = access((permissions >> 3) & 0o7)
  const others = access(permissions & 0o7)

  if (!group && !others) {
    return { status: 'pass', message: `Credentials file is owner-only (mode ${octal})` }
  }

  const exposure = group === others
    ? `${group} by group and others`
    : [group && `${group} by group`, others && `${others} by others`].filter(Boolean).join(', ')

  return { status: 'warn', message: `Credentials file is ${exposure} (mode ${octal}). Run \`chmod 600 ${quoteArg(path)}\`.` }
}
