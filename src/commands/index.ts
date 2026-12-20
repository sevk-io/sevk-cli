import activity from './activity/index'
import audiences from './audiences/index'
import auth from './auth'
import broadcasts from './broadcasts/index'
import config from './config'
import contacts from './contacts/index'
import doctor from './doctor'
import domains from './domains/index'
import emails from './emails/index'
import events from './events/index'
import inbound from './inbound/index'
import login from './login'
import logout from './logout'
import markup from './markup/index'
import outbound from './outbound/index'
import segments from './segments/index'
import subscriptions from './subscriptions/index'
import templates from './templates/index'
import topics from './topics/index'
import usage from './usage'
import webhooks from './webhooks/index'
import whoami from './whoami'
import workflows from './workflows/index'

export const subCommands = {
  login,
  logout,
  whoami,
  auth,
  config,
  emails,
  domains,
  contacts,
  events,
  workflows,
  audiences,
  broadcasts,
  templates,
  topics,
  segments,
  subscriptions,
  usage,
  activity,
  webhooks,
  inbound,
  outbound,
  markup,
  doctor
}
