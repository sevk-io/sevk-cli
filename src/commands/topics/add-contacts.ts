import { apiPath } from '~/api/api-path'
import { addContactsCommand } from '~/command/add-contacts-command'

export default addContactsCommand({
  label: 'topic',
  idLabel: 'Topic ID',
  addContacts: (client, id, body) => client.post<{ addedCount: number }>(apiPath`/topics/${id}/contacts`, body)
})
