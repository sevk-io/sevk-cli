export const splitAtTerminator = (argv: readonly string[]): { options: string[], operands: string[] } => {
  const terminator = argv.indexOf('--')

  return terminator < 0
    ? { options: [...argv], operands: [] }
    : { options: argv.slice(0, terminator), operands: argv.slice(terminator) }
}
