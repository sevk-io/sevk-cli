import { CliError } from '../lib/cli-error'

export const assertBroadcastRelationships = (
  data: Record<string, unknown>
): void => {
  if (Array.isArray(data.variants)) {
    const labels = data.variants.map((variant) => (
      variant as { label?: unknown }
    ).label)

    if (new Set(labels).size !== labels.length) {
      throw new CliError('VALIDATION_ERROR', 'Variant labels must be unique')
    }
  }

  if (data.replyToInbound && data.replyTo) {
    throw new CliError('VALIDATION_ERROR', '--reply-to and --reply-to-inbound cannot both be set')
  }
}

export const assertBroadcastTarget = (
  data: Readonly<Record<string, unknown>>
): void => {
  if (data.targetType === 'AUDIENCE' && !data.audienceId) {
    throw new CliError('USAGE_ERROR', 'AUDIENCE target requires --audience-id')
  }
  if (data.targetType === 'TOPIC' && !data.topicId) {
    throw new CliError('USAGE_ERROR', 'TOPIC target requires --topic-id')
  }
  if (data.targetType === 'SEGMENT' && !data.segmentId) {
    throw new CliError('USAGE_ERROR', 'SEGMENT target requires --segment-id')
  }
}

export const assertUpdateBroadcastRelationships = (
  data: Record<string, unknown>
): void => {
  const changesTargetId =
    data.audienceId !== undefined ||
    data.topicId !== undefined ||
    data.segmentId !== undefined

  if (changesTargetId && data.targetType === undefined) {
    throw new CliError('VALIDATION_ERROR', '--target-type is required when changing a target id')
  }

  assertBroadcastTarget(data)
  assertBroadcastRelationships(data)

  if (data.variants === null && data.abTest !== undefined && data.abTest !== null) {
    throw new CliError(
      'VALIDATION_ERROR',
      'variants: null clears the A/B test and cannot be combined with an A/B configuration'
    )
  }
}
