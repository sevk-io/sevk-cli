type Range = readonly [readonly number[], number]

const UNSAFE_IPV4_RANGES: readonly Range[] = [
  [[0, 0, 0, 0], 8],
  [[10, 0, 0, 0], 8],
  [[100, 64, 0, 0], 10],
  [[127, 0, 0, 0], 8],
  [[169, 254, 0, 0], 16],
  [[172, 16, 0, 0], 12],
  [[192, 0, 0, 0], 24],
  [[192, 0, 2, 0], 24],
  [[192, 31, 196, 0], 24],
  [[192, 52, 193, 0], 24],
  [[192, 88, 99, 0], 24],
  [[192, 168, 0, 0], 16],
  [[192, 175, 48, 0], 24],
  [[198, 18, 0, 0], 15],
  [[198, 51, 100, 0], 24],
  [[203, 0, 113, 0], 24],
  [[224, 0, 0, 0], 4],
  [[240, 0, 0, 0], 4]
]

const UNSAFE_GLOBAL_IPV6_RANGES: readonly Range[] = [
  [[0x2001, 0], 23],
  [[0x2001, 0x0db8], 32],
  [[0x2002], 16],
  [[0x2620, 0x004f, 0x8000], 48],
  [[0x3fff], 20]
]

const matchesPrefix = (address: readonly number[], network: readonly number[], prefixLength: number, bitsPerPart: number): boolean => {
  const fullParts = Math.floor(prefixLength / bitsPerPart)
  const remainingBits = prefixLength % bitsPerPart

  for (let index = 0; index < fullParts; index += 1) {
    if (address[index] !== (network[index] ?? 0)) return false
  }

  if (remainingBits === 0) return true

  const mask = (2 ** bitsPerPart) - (2 ** (bitsPerPart - remainingBits))

  return ((address[fullParts] ?? 0) & mask) === ((network[fullParts] ?? 0) & mask)
}

const ipv4Parts = (host: string): number[] | undefined => {
  const parts = host.split('.')

  return parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255) ? parts.map(Number) : undefined
}

const ipv6Groups = (host: string): number[] | undefined => {
  if (!host.includes(':')) return undefined

  const [head, tail, extra] = host.split('::')

  if (extra !== undefined) return undefined

  const left = head === '' ? [] : head.split(':')
  const right = tail === undefined || tail === '' ? [] : tail.split(':')
  const missing = 8 - left.length - right.length

  if (tail === undefined ? missing !== 0 : missing < 1) return undefined

  const groups = [...left, ...Array<string>(tail === undefined ? 0 : missing).fill('0'), ...right]

  return groups.every(group => /^[0-9a-f]{1,4}$/i.test(group)) ? groups.map(group => parseInt(group, 16)) : undefined
}

export const isPrivateLiteral = (host: string): boolean => {
  const ipv4 = ipv4Parts(host)

  if (ipv4 !== undefined) {
    return UNSAFE_IPV4_RANGES.some(([network, prefix]) => matchesPrefix(ipv4, network, prefix, 8))
  }

  const ipv6 = ipv6Groups(host)

  return ipv6 !== undefined && (!matchesPrefix(ipv6, [0x2000], 3, 16) || UNSAFE_GLOBAL_IPV6_RANGES.some(([network, prefix]) => matchesPrefix(ipv6, network, prefix, 16)))
}
