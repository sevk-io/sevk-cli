export const TEMPLATE_STYLES = ['HTML', 'MARKUP'] as const

export interface Template {
  id: string
  title: string
  content: string
  style: typeof TEMPLATE_STYLES[number]
  projectId: string
  createdAt: string
  updatedAt: string
}
