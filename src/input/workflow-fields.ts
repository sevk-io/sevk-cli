export const WORKFLOW_CREATE_FIELDS = [
  'name',
  'emailType',
  'ignoreFrequencyLimit',
  'trigger',
  'entry',
  'exitRules',
  'timezone',
  'sendWindow',
  'steps',
  'edges',
  'layout',
  'audienceId',
  'topicId'
] as const

export const WORKFLOW_UPDATE_FIELDS = [...WORKFLOW_CREATE_FIELDS, 'expectedUpdatedAt'] as const
