import { CliError } from '../lib/cli-error'
import {
  assertJsonObject,
  assertOnlyKeys,
  type JsonObject
} from './json-input'

export const RULE_OPERATORS = [
  'EQUALS',
  'NOT_EQUALS',
  'CONTAINS',
  'NOT_CONTAINS',
  'STARTS_WITH',
  'ENDS_WITH',
  'GREATER_THAN',
  'LESS_THAN',
  'GREATER_OR_EQUAL',
  'LESS_OR_EQUAL',
  'IS_EMPTY',
  'IS_NOT_EMPTY',
  'IN',
  'NOT_IN'
] as const

export const SEGMENT_FILE_FIELDS = ['rules', 'operator', 'limitToTopics', 'groups'] as const

export const SEGMENT_UPDATE_FIELDS = ['name', ...SEGMENT_FILE_FIELDS, 'triggerWorkflows'] as const

type RuleOperator = typeof RULE_OPERATORS[number]
export const BOOLEAN_OPERATORS = ['AND', 'OR'] as const

export type BooleanOperator = typeof BOOLEAN_OPERATORS[number]

export interface SegmentRule {
  field: string
  operator: RuleOperator
  value: unknown
  groupId?: string
  groupOperator?: BooleanOperator
}

export interface SegmentGroup {
  id: string
  operator: BooleanOperator
}

export interface SegmentDefinition {
  rules: SegmentRule[]
  operator: BooleanOperator
  limitToTopics?: string[]
  groups?: SegmentGroup[]
}

export type SegmentUpdate = Partial<SegmentDefinition> & { name?: string, triggerWorkflows?: boolean }

const BOOLEAN_OPERATOR_TEXT = BOOLEAN_OPERATORS.join(' or ')

const isBooleanOperator = (value: unknown): value is BooleanOperator =>
  (BOOLEAN_OPERATORS as readonly unknown[]).includes(value)

const parseOperator = (
  value: unknown,
  description: string
): BooleanOperator => {
  if (!isBooleanOperator(value)) {
    throw new CliError('VALIDATION_ERROR', `${description} must be ${BOOLEAN_OPERATOR_TEXT}`)
  }

  return value
}

const parseRules = (value: unknown): SegmentRule[] => {
  if (!Array.isArray(value) || value.length > 200) {
    throw new CliError('VALIDATION_ERROR', 'rules must be an array with at most 200 entries')
  }

  return value.map((entry, index) => {
    const rule = assertJsonObject(entry, `Rule ${index + 1}`)

    if (typeof rule.field !== 'string' || rule.field.length === 0) {
      throw new CliError('VALIDATION_ERROR', `Rule ${index + 1} field must be a non-empty string`)
    }
    if (!(RULE_OPERATORS as readonly unknown[]).includes(rule.operator)) {
      throw new CliError('VALIDATION_ERROR', `Rule ${index + 1} has an invalid operator`)
    }
    if (!Object.hasOwn(rule, 'value')) {
      throw new CliError('VALIDATION_ERROR', `Rule ${index + 1} must include value`)
    }
    if (rule.groupId !== undefined && typeof rule.groupId !== 'string') {
      throw new CliError('VALIDATION_ERROR', `Rule ${index + 1} groupId must be a string`)
    }
    if (rule.groupOperator !== undefined && !isBooleanOperator(rule.groupOperator)) {
      throw new CliError('VALIDATION_ERROR', `Rule ${index + 1} groupOperator must be ${BOOLEAN_OPERATOR_TEXT}`)
    }

    return rule as unknown as SegmentRule
  })
}

const parseTopics = (value: unknown): string[] => {
  if (
    !Array.isArray(value) ||
    value.length > 100 ||
    value.some(topic => typeof topic !== 'string')
  ) {
    throw new CliError('VALIDATION_ERROR', 'limitToTopics must contain at most 100 strings')
  }

  return value
}

const parseGroups = (value: unknown): SegmentGroup[] => {
  if (!Array.isArray(value) || value.length > 100) {
    throw new CliError('VALIDATION_ERROR', 'groups must be an array with at most 100 entries')
  }

  return value.map((entry, index) => {
    const group = assertJsonObject(entry, `Group ${index + 1}`)

    if (typeof group.id !== 'string' || group.id.length === 0) {
      throw new CliError('VALIDATION_ERROR', `Group ${index + 1} id must be a non-empty string`)
    }

    parseOperator(group.operator, `Group ${index + 1} operator`)

    return group as unknown as SegmentGroup
  })
}

const assertDeclaredRuleGroups = (
  rules: SegmentRule[],
  groups: SegmentGroup[]
): void => {
  const groupIds = new Set(groups.map(group => group.id))
  if (rules.some(rule => rule.groupId && !groupIds.has(rule.groupId))) {
    throw new CliError('VALIDATION_ERROR', 'Every rule groupId must reference a declared group')
  }
}

export const parseSegmentDefinition = (
  value: unknown,
  required: boolean
): SegmentDefinition | SegmentUpdate => {
  const input = assertJsonObject(value, 'Segment definition')

  assertOnlyKeys(input, required ? SEGMENT_FILE_FIELDS : SEGMENT_UPDATE_FIELDS, 'Segment file')

  const output: JsonObject = { ...input }
  if (input.rules !== undefined) output.rules = parseRules(input.rules)
  if (input.operator !== undefined) {
    output.operator = parseOperator(input.operator, 'operator')
  }
  if (input.limitToTopics !== undefined) {
    output.limitToTopics = parseTopics(input.limitToTopics)
  }
  if (input.groups !== undefined) output.groups = parseGroups(input.groups)

  if (required && (output.rules === undefined || output.operator === undefined)) {
    throw new CliError('VALIDATION_ERROR', 'Segment definition must include rules and operator')
  }

  if (required) {
    assertDeclaredRuleGroups(
      output.rules as unknown as SegmentRule[],
      (output.groups ?? []) as unknown as SegmentGroup[]
    )
  } else if (output.rules !== undefined && output.groups !== undefined) {
    assertDeclaredRuleGroups(
      output.rules as unknown as SegmentRule[],
      output.groups as unknown as SegmentGroup[]
    )
  }

  return output as SegmentDefinition | SegmentUpdate
}
