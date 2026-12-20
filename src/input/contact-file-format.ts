import { extname } from 'node:path'

export const contactFileFormat = (path: string, content: string): 'json' | 'csv' => {
  const extension = extname(path).toLowerCase()

  if (extension === '.json') return 'json'
  if (extension === '.csv') return 'csv'

  return /^\s*[[{]/.test(content) ? 'json' : 'csv'
}
