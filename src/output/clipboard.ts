import { spawn } from 'node:child_process'

export const copyToClipboard = (text: string): Promise<void> => {
  const cmd = process.platform === 'win32'
    ? { bin: 'clip', args: [] as string[] }
    : process.platform === 'darwin'
      ? { bin: 'pbcopy', args: [] as string[] }
      : { bin: 'xclip', args: ['-selection', 'clipboard'] }

  return new Promise((resolve, reject) => {
    const proc = spawn(cmd.bin, cmd.args, { stdio: ['pipe', 'ignore', 'ignore'] })

    proc.stdin.write(text)
    proc.stdin.end()
    proc.on('close', (code) => code === 0 ? resolve() : reject(new Error(`clipboard exit ${code}`)))
    proc.on('error', reject)
  })
}
