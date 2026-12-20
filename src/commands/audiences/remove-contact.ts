import { apiPath } from '~/api/api-path'
import { removeContactCommand } from '~/command/remove-contact-command'

export default removeContactCommand({
  label: 'audience',
  idLabel: 'Audience ID',
  removeContact: (client, id, contactId) => client.delete<{ audienceId: string, contactId: string, removed: true }>(apiPath`/audiences/${id}/contacts/${contactId}`)
})
