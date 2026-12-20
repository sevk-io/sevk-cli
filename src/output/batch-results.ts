import {
  failure,
  json,
  success,
  warn
} from './output'

export interface BatchItemFailure {
  error: { code: string, message: string, fields?: Record<string, string[]> }
  row?: number
}

export interface BatchResults<T> {
  results: Array<T | BatchItemFailure>
  successCount: number
  failedCount: number
}

export type IdBatchResults = BatchResults<{ id: string }>

interface IdBatchReport {
  summary: string
  rejected: string
  label: (index: number, failure: BatchItemFailure) => string
  failureHeading?: string
}

export const isBatchFailure = <T>(item: T | BatchItemFailure): item is BatchItemFailure =>
  typeof item === 'object' && item !== null && 'error' in item

export const batchFailureLines = <T>(
  response: BatchResults<T>,
  label: (index: number, failure: BatchItemFailure) => string
): string[] => response.results.flatMap((item, index) =>
  isBatchFailure(item)
    ? [`  ${label(index, item)}: ${item.error.message} (${item.error.code})`]
    : [])

export const batchSummary = <T>(response: BatchResults<T>, summary: string, rejected: string): void => {
  if (response.successCount === 0 && response.failedCount > 0) {
    failure(rejected)
  } else {
    success(summary)
  }
}

export const printIdBatch = (result: IdBatchResults, asJson: boolean, report: IdBatchReport): void => {
  if (asJson) {
    json(result)
  } else {
    batchSummary(result, report.summary, report.rejected)

    for (const item of result.results) {
      if (!isBatchFailure(item)) {
        console.log(`  ${item.id}`)
      }
    }

    if (report.failureHeading !== undefined && result.failedCount > 0) {
      warn(report.failureHeading)
    }

    for (const line of batchFailureLines(result, report.label)) {
      console.log(line)
    }
  }

  if (result.failedCount > 0) {
    process.exitCode = 1
  }
}
