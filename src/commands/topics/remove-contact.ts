import { apiPath } from '~/api/api-path'
import { removeContactCommand } from '~/command/remove-contact-command'

export default removeContactCommand({
  label: 'topic',
  idLabel: 'Topic ID',
  removeContact: (client, id, contactId) => client.delete<{ topicId: string, contactId: string, removed: true }>(apiPath`/topics/${id}/contacts/${contactId}`)
})
