import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
export const file = join(mkdtempSync(join(tmpdir(), 'surge-check-')), 'test.db')
export async function start() {
  const server = spawn(process.execPath, ['server/index.mjs', '--port', '0', '--host', '127.0.0.1'], {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: {
      ...process.env,
      STUN_URL: '',
      TURN_URL: '',
      SURGE_ORIGIN: '',
      SURGE_PREVIEW: '1',
      SURGE_DB: file,
      RAZORPAY_KEY_ID: '',
      STEAM_API_KEY: '',
    },
  })
  const cleanup = () => server.kill()
  process.on('exit', cleanup)
  const origin = await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => {
      const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/)
      if (m) resolve(m[0] + '/')
    })
    server.on('exit', () => reject(Error('Server stopped before tests')))
  })
  return {
    origin,
    close: async () => {
      process.off('exit', cleanup)
      const exit = once(server, 'exit')
      server.kill()
      await exit
    },
  }
}
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
export async function until(test) {
  for (let i = 0; i < 100; i++) {
    if (test()) return
    await delay(40)
  }
  throw Error('Not synced: ' + test)
}
