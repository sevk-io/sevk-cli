export interface DnsRecord {
  type: string
  name: string
  fqdn: string
  value: string
}

const splitPriority = (record: DnsRecord): { priority: string, value: string } => {
  const match = record.type === 'MX' ? record.value.match(/^(\d+)\s+(.+)$/) : null

  return match ? { priority: match[1], value: match[2] } : { priority: '-', value: record.value }
}

export const dnsRecordRows = (records: readonly DnsRecord[]) =>
  records.map(record => ({ type: record.type, fqdn: record.fqdn, name: record.name, ...splitPriority(record) }))

export const dnsRecordColumns = [
  { key: 'type', label: 'Type' },
  { key: 'fqdn', label: 'Host (FQDN)' },
  { key: 'name', label: 'Relative name' },
  { key: 'priority', label: 'Priority' },
  { key: 'value', label: 'Value' }
]
