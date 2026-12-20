import type { DnsRecord } from '../output/dns-record'

export const TLS_POLICIES = ['OPTIONAL', 'REQUIRE'] as const

export type TlsPolicy = typeof TLS_POLICIES[number]

export interface Domain {
  id: string
  domain: string
  email: string
  senderName: string | null
  verified: boolean
  region: string
  tlsPolicy: TlsPolicy
  clickTracking: boolean
  openTracking: boolean
  inboundEnabled: boolean
  inboundVerified: boolean
  inboundPrefix: string
  projectId: string
  createdAt: string
  updatedAt: string
}

export interface DomainDetail extends Domain {
  verificationToken?: string
  dkimTokens?: string[]
  dnsRecords?: DnsRecord[]
}

export interface InboundVerification extends DomainDetail {
  inboundMxResolved: { exchange: string, priority: number }[]
  inboundExpectedTarget: string
}
