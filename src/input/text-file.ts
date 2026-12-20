import { error, usageError } from '../output/output'
import { readUtf8File } from './utf8-file'

export const readTextFile = async (path: string): Promise<string | undefined> => {
  try {
    return await readUtf8File(path)
  } catch (err: unknown) {
    error(err)
    process.exitCode = 1

    return undefined
  }
}

export const readNonEmptyTextFile = async (label: string, path: string): Promise<string | undefined> => {
  const content = await readTextFile(path)

  if (content === undefined) {
    return undefined
  }

  if (content.trim() === '') {
    usageError(`${label} is empty: ${path}`)
    process.exitCode = 1

    return undefined
  }

  return content
}
