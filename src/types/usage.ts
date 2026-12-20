export interface FreeAllowance {
  used: number
  limit: number | null
  remaining: number
}

export interface OutboundAllowance {
  monthlyEmailLimit: number | null
  adminMonthlyEmailLimit: number | null
  effectiveMonthlyEmailLimit: number | null
  monthlyEmailsUsed: number
  limitEmailsUsed: number
  monthlyRemaining: number | null
  rateLimit: number | null
  pausedAt: string | null
  pausedReason: string | null
  freeEmails: FreeAllowance
}

export interface OutboundUsage extends OutboundAllowance {
  resetAt: string | null
}

export interface InboundAllowance {
  monthlyEmailLimit: number | null
  monthlyEmailsUsed: number
  monthlyRemaining: number | null
  pausedAt: string | null
  pausedReason: string | null
  freeEmails: FreeAllowance
}

export interface InboundUsage extends InboundAllowance {
  emailsCount: number
  resetAt: string | null
}

export interface AutomationUsage {
  activeWorkflowCount: number
  activeWorkflowLimit: number | null
  workflowStepLimit: number
  monthlyEmailLimit: number | null
  monthlyEmailsUsed: number
  freeRuns: FreeAllowance
  paidRunsUsed: number
  dailyEventLimit: number | null
  dailyEventsUsed: number | null
  contactDailyEmailLimit: number | null
}

export interface Usage {
  projectId: string
  projectName: string
  audienceLimit: number | null
  contactLimit: number | null
  broadcastLimit: number | null
  domainLimit: number | null
  webhookLimit: number | null
  contactsCount: number
  audiencesCount: number
  broadcastsCount: number
  monthlyBroadcastsUsed: number
  domainsCount: number
  webhooksCount: number
  inboundEmailsCount: number
  storageLimit: string | null
  storageUsed: string
  inbound: InboundUsage
  outbound: OutboundUsage
  automation: AutomationUsage
}
