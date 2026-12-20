const isTerminal = (stream: NodeJS.WriteStream): boolean => stream.isTTY === true && !process.env.CI && !process.env.GITHUB_ACTIONS

export const isTerminalOutput = (): boolean => isTerminal(process.stdout)

export const isTerminalError = (): boolean => isTerminal(process.stderr)
