export interface ActivityRates {
  delivery: number
  open: number
  click: number
  bounce: number
}

export interface ActivityStats {
  sentCount: number
  deliveredCount: number
  openedCount: number
  clickedCount: number
  bouncedCount: number
  marketingCount: number
  transactionalCount: number
  rates: ActivityRates
}
