import type { BooleanOperator, SegmentGroup, SegmentRule } from '../input/segment-input'

export interface Segment {
  id: string
  name: string
  audienceId: string
  rules: SegmentRule[]
  operator: BooleanOperator
  limitToTopics: string[]
  groups: SegmentGroup[] | null
  lastRunAt: string | null
  lastRunCount: number | null
  createdAt: string
  updatedAt: string
}
