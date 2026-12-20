#!/usr/bin/env node
import { version } from '../package.json'
import { runCli } from './command/run-cli'
import { main } from './main'
import { error } from './output/output'

const crash = (err: unknown): void => {
  error(err)
  process.exit(1)
}

process.on('uncaughtException', crash)
process.on('unhandledRejection', crash)

await runCli(main, 'sevk', version, process.argv.slice(2))
