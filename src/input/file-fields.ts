export const fileFieldsHelp = (fields: readonly string[], required: readonly string[] = []): string =>
  `JSON file with these fields: ${fields.join(', ')}${required.length > 0 ? ` (${required.join(' and ')} required)` : ''}`
