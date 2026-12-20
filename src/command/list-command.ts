import {
  interactivePaginate,
  type PaginationArgs,
  type PaginationRequest,
  type PaginationResult,
  printPaginationInfo
} from '../api/pagination'
import { type GlobalArgs, isJsonOutput } from '../args/args'
import { error, isMenuMode, json } from '../output/output'
import { withSpinner } from '../output/spinner'

interface ListCommand<T> {
  name: string
  rawArgs: readonly string[]
  args: GlobalArgs & PaginationArgs
  loading: string
  fetch: (pagination: PaginationRequest) => Promise<PaginationResult<T>>
  render: (items: T[]) => void
  empty?: string
}

const isLaterPage = (args: PaginationArgs): boolean =>
  Number(args.page ?? 1) > 1 || Boolean(args.after) || Boolean(args.before)

const showItems = <T>(list: ListCommand<T>, items: T[], laterPage: boolean): void => {
  if (items.length > 0) {
    list.render(items)
  } else if (laterPage) {
    console.log('\n  No results on this page.\n')
  } else if (list.empty) {
    console.log(`\n  ${list.empty}\n`)
  } else {
    list.render(items)
  }
}

export const runListCommand = async <T>(list: ListCommand<T>): Promise<void> => {
  try {
    if (isJsonOutput(list.args)) {
      json(await withSpinner({ start: list.loading }, () => list.fetch(list.args)))

      return
    }

    if (isMenuMode()) {
      await interactivePaginate<T>({
        fetch: list.fetch,
        render: items => showItems(list, items, false),
        limit: Number(list.args.limit || 20)
      })

      return
    }

    const result = await withSpinner({ start: list.loading }, () => list.fetch(list.args))

    showItems(list, result.items, isLaterPage(list.args))
    printPaginationInfo(list.name, list.rawArgs, list.args, result)
  } catch (err: unknown) {
    error(err)
    process.exitCode = 1
  }
}
