export interface SelectOption {
  value: string
  label: string
  hint?: string
}

export const shortId = (id: string): string => id.slice(0, 8)

export const selectOption = (id: string, label: string | null | undefined, hint?: string): SelectOption => ({
  value: id,
  label: label || id,
  hint: [hint, shortId(id)].filter(Boolean).join(' · ')
})
