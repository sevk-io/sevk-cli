import { defineCommand } from 'citty'

import { ignoringGlobals } from '~/args/ignored-globals'

import render from './render'
import variables from './variables'

export default ignoringGlobals(['api-key', 'base-url', 'profile'], defineCommand({
  meta: { name: 'markup', description: 'Work with sevk email markup' },
  subCommands: { render, variables }
}))
