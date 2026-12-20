export const requiredAnswer = (minLength = 1) => (value: string | undefined): string | undefined => {
  const length = value?.trim().length ?? 0

  if (length === 0) {
    return 'Required'
  }

  return length < minLength ? `Must be at least ${minLength} characters` : undefined
}
