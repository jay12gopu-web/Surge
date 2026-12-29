import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { io } from 'socket.io-client'

const server = spawn(process.execPath, ['server/showcase/start.mjs', '--port', '0'], {
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'inherit'],
})
const clients = []
try {
  const origin = await new Promise((resolve, reject) => {
    server.stdout.on('data', (data) => {
      const url = String(data).match(/http:\/\/127\.0\.0\.1:\d+\/#\/messages/)
      if (url) resolve(new URL(url[0]).origin)
    })
    server.on('exit', () => reject(Error('Preview stopped before starting')))
  })
  async function open() {
    const result = await fetch(origin + '/api/auth', {
      method: 'POST',
      headers: { 'X-Surge': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'guest' }),
    })
    assert.ok(result.ok, await result.text())
    const key = result.headers.get('set-cookie').split(';')[0]
    assert.match(key, /^surge_showcase=/)
    const cookie = 'surge_session=' + 'a'.repeat(48) + '; ' + key
    const socket = io(origin, { transports: ['websocket'], extraHeaders: { cookie }, forceNew: true })
    clients.push(socket)
    const [state] = await once(socket, 'state', { signal: AbortSignal.timeout(8000) })
    return { state, picture: (url) => fetch(origin + url, { headers: { cookie } }) }
  }
  const first = await open()
  const { me, people, chats, messages } = first.state
  assert.equal(me.name, 'MrJaguar')
  assert.equal(me.handle, 'mrjaguar0330')
  const second = await open()
  const expected = new Map([
    ['SideEye.exe', 'sideeye'],
    ['LabRat_404', 'labrat404'],
    ['LagSpike', 'lagspike'],
    ['DarkPassenger', 'darkpassenger'],
    ['Yojit595', 'yojit595'],
    ['SMAER2585', 'smaer2585'],
    ['Built Different', 'builtdifferent'],
    ['Stain', 'stain'],
    ['<D77>', 'd77'],
  ])
  for (const state of [first.state, second.state]) {
    assert.deepEqual(state.chats.map((c) => c.name), [...expected.keys()])
  }
  const avatars = [[me, 'mrjaguar']]
  for (const chat of chats) {
    assert.equal(messages[chat.id]?.length || 0, 0)
    const peer = people.find((p) => String(p.id) === chat.id)
    assert.equal(peer.presence, 'offline')
    assert.equal(peer.name, chat.name)
    assert.ok(first.state.users.includes(peer.id))
    assert.ok(!second.state.people.some((p) => p.id === peer.id))
    assert.ok(!second.state.chats.some((c) => c.id === chat.id))
    avatars.push([peer, expected.get(peer.name)])
  }
  for (const [profile, name] of avatars) {
    const response = await first.picture(profile.photo)
    assert.equal(response.status, 200)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), readFileSync('server/showcase/' + name + '.webp'))
    assert.equal((await second.picture(profile.photo)).status, 404)
  }
  console.log('PASS all local DMs, avatar files and isolated browser sessions')
} finally {
  for (const socket of clients) socket.close()
  server.kill()
}
