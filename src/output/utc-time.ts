export const formatUtc = (value: string): string =>
  new Date(value).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC')
