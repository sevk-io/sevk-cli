import { apiPath } from '~/api/api-path'
import { addContactsCommand } from '~/command/add-contacts-command'

export default addContactsCommand({
  label: 'audience',
  idLabel: 'Audience ID',
  addContacts: (client, id, body) => client.post<{ addedCount: number }>(apiPath`/audiences/${id}/contacts`, body)
})
