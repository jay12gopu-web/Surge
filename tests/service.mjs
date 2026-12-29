import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { io } from 'socket.io-client'
import { start, until } from './fixture.mjs'
let server = await start()
const clients = []
async function client(username, action = 'register', password = 'surge-testing-only') {
  const res = await fetch(server.origin + 'api/auth', {
    method: 'POST',
    headers: { 'X-Surge': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, username, password }),
  })
  const account = await res.json()
  assert.ok(account.id, account.error)
  const cookie = res.headers.get('set-cookie').split(';')[0]
  const socket = io(server.origin, {
    transports: ['websocket'],
    extraHeaders: { cookie },
    forceNew: true,
  })
  const c = {
    socket,
    cookie,
    id: account.id,
    async run(op, p) {
      const response = await socket.timeout(5000).emitWithAck('act', op, p)
      if (response.error) throw Error(response.error)
      return response.result
    },
  }
  socket.on('state', (s) => (c.state = s))
  clients.push(c)
  await until(() => c.state)
  return c
}
try {
  const [a, b, c, d] = await Promise.all(['sun', 'moon', 'nova', 'luna'].map((name) => client(name)))
  const starters = a.state.live.filter((r) => r.starter)
  assert.deepEqual(
    starters.map((r) => r.name),
    ['Arcade Club', 'Pit Lane', 'Study Café'],
  )
  assert.ok(starters.every((r) => r.member && !r.public && !r.users.length && !r.inside))
  const first = starters[0].id
  assert.ok(!b.state.live.some((r) => r.id === first))
  await assert.rejects(b.run('lounge', { action: 'join', id: first }))
  await a.run('lounge', { action: 'join', id: first })
  await a.run('lounge', { action: 'rename', id: first, name: 'My Arcade' })
  await a.run('lounge', { action: 'disconnect', id: first })
  await a.run('lounge', { action: 'leave', id: starters[1].id })
  console.log('PASS private sample lounges, separate account ownership and customization')
  assert.equal((await fetch(server.origin + 'api/file/123')).status, 401)
  await until(() => a.state.people.length === 3)
  for (const u of [b, c]) {
    await a.run('relation', { action: 'request', to: u.id })
    await until(() => u.state.requests.includes(a.id))
    await u.run('relation', { action: 'request', to: a.id })
  }
  await until(() => a.state.users.length === 2)
  assert.ok(a.state.people.find((x) => x.id === b.id).online)
  await b.run('profile', { ...b.state.me, presence: 'busy', status: 'Back later' })
  await until(() => a.state.people.find((x) => x.id === b.id).presence === 'busy')
  console.log('PASS authenticated sessions, genuine friend requests and presence')
  const pictureSave = (user, images, visibility, profile = user.state.me) =>
    fetch(server.origin + 'api/profile', {
      method: 'POST',
      headers: { cookie: user.cookie, 'Content-Type': 'application/json', 'X-Surge': '1' },
      body: JSON.stringify({ profile, images, visibility }),
    })
  const image = 'data:image/png;base64,' + readFileSync('public/surge.png').toString('base64')
  const readImage = (user, path) =>
    fetch(new URL(path, server.origin), { headers: { cookie: user.cookie } })
  const seesPhoto = (viewer) => viewer.state.people.find((p) => p.id === a.id)?.photo
  assert.equal((await pictureSave(a, { avatar: 'data:image/png;base64,YWJj' })).status, 400)
  assert.equal((await pictureSave(a, { avatar: image, cover: image })).status, 400)
  assert.equal((await pictureSave(a, { avatar: image })).status, 200)
  await until(() => a.state.me.photo && seesPhoto(b))
  const original = a.state.me.photo
  assert.equal(seesPhoto(d), undefined)
  assert.equal((await fetch(new URL(original, server.origin))).status, 401)
  assert.equal((await readImage(d, original)).status, 404)
  const downloaded = await readImage(b, original)
  assert.equal(downloaded.headers.get('cache-control'), 'no-store')
  assert.equal(downloaded.headers.get('content-type'), 'image/webp')
  const meta = await sharp(await downloaded.arrayBuffer()).metadata()
  assert.equal(meta.width, 384)
  assert.equal(meta.height, 384)
  assert.equal(meta.exif, undefined)
  assert.equal(
    (
      await pictureSave(a, { avatar: null }, 'Everyone on Surge', {
        ...a.state.me,
        handle: b.state.me.handle,
      })
    ).status,
    400,
  )
  assert.equal((await pictureSave(a, { avatar: image, cover: image })).status, 400)
  assert.equal((await readImage(a, original)).status, 200)
  assert.equal((await readImage(d, original)).status, 404)
  assert.equal((await pictureSave(a, { avatar: image }, 'Everyone on Surge')).status, 200)
  await until(() => seesPhoto(d) && seesPhoto(d) !== original && a.state.me.photo === seesPhoto(d))
  const savedPhoto = a.state.me.photo
  assert.equal((await readImage(a, original)).status, 404)
  assert.equal((await readImage(d, savedPhoto)).status, 200)
  await a.run('prefs', { pictures: 'Only me' })
  await until(() => !seesPhoto(b))
  assert.equal((await readImage(b, savedPhoto)).status, 404)
  await a.run('prefs', { pictures: 'Everyone on Surge' })
  await until(() => seesPhoto(b))
  console.log(
    'PASS authenticated profile images, friend visibility, metadata stripping, replacement and rollback',
  )
  await d.run('preview', { start: true })
  await d.run('perks', { banner: 'city' })
  assert.equal((await pictureSave(d, { cover: image }, 'Everyone on Surge')).status, 200)
  await until(() => d.state.me.coverImage && !d.state.me.custom)
  const cover = d.state.me.coverImage
  assert.equal((await readImage(a, cover)).status, 200)
  await d.run('preview', { start: false })
  assert.equal(d.state.me.coverImage, undefined)
  assert.equal((await readImage(a, cover)).status, 404)
  console.log('PASS custom banner access follows Shock membership')
  const hall = await a.run('lounge', {
    action: 'create',
    name: 'Crew chat',
    textOnly: true,
    invites: [b.id],
  })
  const home = 'server:' + hall + ':chat'
  const board = 'server:' + hall + ':board'
  const lounge = (client) => client.state.live.find((r) => r.id === hall)
  assert.equal(lounge(a).users.length, 0)
  await a.run('message', { key: home, text: 'Welcome to our lounge' })
  await until(() => lounge(b))
  assert.equal(lounge(b).community, undefined)
  assert.equal(b.state.messages[home], undefined)
  await assert.rejects(b.run('message', { key: home, text: 'Before joining' }))
  await assert.rejects(d.run('lounge', { action: 'join', id: hall, textOnly: true }))
  await b.run('lounge', { action: 'join', id: hall, textOnly: true })
  assert.equal(lounge(b).inside, false)
  assert.equal(b.state.messages[home][0].text, 'Welcome to our lounge')
  const addForum = { action: 'channel', id: hall, channel: { id: 'ideas', kind: 'Forum', name: 'ideas' } }
  await assert.rejects(b.run('lounge', addForum))
  await a.run('lounge', addForum)
  await assert.rejects(a.run('lounge', addForum))
  await assert.rejects(b.run('message', { key: 'server:' + hall + ':news', text: 'No access' }))
  await assert.rejects(b.run('message', { key: 'server:' + hall + ':voice', text: 'No text here' }))
  await b.run('message', { key: board, text: 'Which game?' })
  const replies = board + ':thread:' + b.state.messages[board][0].id
  await until(() => a.state.messages[board]?.length)
  await a.run('message', { key: replies, text: 'Chess' })
  await until(() => b.state.messages[replies]?.length)
  assert.equal(d.state.messages[replies], undefined)
  await b.run('lounge', { action: 'join', id: hall })
  await assert.rejects(b.run('lounge', { action: 'rename', id: hall, name: 'Changed', public: true }))
  await b.run('lounge', { action: 'end', id: hall })
  assert.equal(b.state.messages[replies][0].text, 'Chess')
  await b.run('lounge', { action: 'leave', id: hall })
  assert.ok(!lounge(b) && !b.state.messages[home] && !b.state.messages[replies])
  await assert.rejects(b.run('message', { key: home, text: 'After leaving' }))
  console.log(
    'PASS lounge channel history, forum replies, announcement permissions and membership revocation',
  )
  const key = String(b.id)
  await a.run('message', { key, text: 'first' })
  await until(() => b.state.messages[a.id]?.length)
  const id = b.state.messages[a.id][0].id
  await b.run('message', { action: 'react', id, key: String(a.id), emoji: '🔥' })
  await a.run('message', { action: 'edit', id, key, text: 'edited' })
  await until(() => b.state.messages[a.id][0].text === 'edited')
  assert.equal(a.state.messages[key][0].react['🔥'], 1)
  await assert.rejects(b.run('message', { key: String(a.id), id, action: 'edit', text: 'test' }))
  await a.run('message', { action: 'delete', key, id })
  const file = await fetch(server.origin + 'api/file', {
    method: 'POST',
    headers: {
      cookie: a.cookie,
      'x-surge': '1',
      'x-file-name': 'test.txt',
      'Content-Type': 'application/octet-stream',
    },
    body: 'friends only',
  }).then((r) => r.json())
  await a.run('message', { key, text: 'attachment', file: file.src.split('/').pop() })
  const download = (u) => fetch(server.origin.slice(0, -1) + file.src, { headers: { cookie: u.cookie } })
  assert.equal(await (await download(b)).text(), 'friends only')
  assert.equal((await download(d)).ok, false)
  const group = await a.run('group', { name: 'Party', users: [b.id, c.id] })
  await b.run('message', { key: group, text: 'group message' })
  await until(() => c.state.messages[group]?.length === 1)
  assert.ok(!d.state.messages[group])
  await assert.rejects(d.run('message', { key: group, text: 'private' }))
  console.log('PASS private and group chat, reactions, editing, deletion and file access')
  const serverID = await a.run('server', {
    action: 'create',
    server: {
      name: 'Sparks',
      desc: 'Friends',
      cover: 'city',
      emoji: '✨',
      channels: [{ id: 'chat', kind: 'Text', name: 'general' }],
    },
  })
  const s = a.state.servers[0]
  await b.run('server', { action: 'join', id: serverID, access: s.access })
  await assert.rejects(b.run('server', { id: serverID, patch: { roles: s.roles } }))
  await a.run('server', { id: serverID, patch: { muted: [b.id] } })
  await assert.rejects(b.run('message', { key: 'server:' + serverID + ':chat', text: 'muted' }))
  await a.run('server', { id: serverID, patch: { muted: [] } })
  await b.run('message', { key: 'server:' + serverID + ':chat', text: 'posted' })
  await until(() => a.state.messages['server:' + serverID + ':chat']?.length === 1)
  console.log('PASS invitation, roles, channel posting and moderation')
  const room = await a.run('lounge', { action: 'create', name: 'Night', invites: [b.id] })
  await assert.rejects(d.run('lounge', { action: 'join', id: room }))
  await b.run('lounge', { action: 'join', id: room })
  await a.run('lounge', {
    action: 'watch',
    id: room,
    service: 'YouTube',
    url: 'https://youtu.be/abcdefghijk',
  })
  await a.run('lounge', { action: 'sync', id: room, playing: true, position: 8 })
  await until(() => b.state.live.find((r) => r.id === room)?.watch?.position === 8)
  await assert.rejects(b.run('lounge', { action: 'sync', id: room, position: 5 }))
  await a.run('lounge', {
    action: 'watch',
    id: room,
    service: 'Netflix',
    url: 'https://www.netflix.com/watch/1',
  })
  await a.run('lounge', {
    action: 'watch',
    id: room,
    service: 'FanCode',
    url: 'https://www.fancode.com/',
  })
  console.log('PASS lounge permissions, host playback state and external watch links')
  for (const u of [a, b]) await u.run('library', { title: 'Star run', platform: 'PC' })
  const lobby = await a.run('game', { action: 'create', mode: 'Online', title: 'Star run' })
  await b.run('game', { action: 'join', code: lobby })
  for (const u of [a, b]) await u.run('game', { action: 'ready', code: lobby })
  await a.run('game', { action: 'start', code: lobby })
  assert.ok(a.state.library[0].played)
  assert.equal(a.state.live.find((r) => r.id === room).users.length, 2)
  await a.run('game', { action: 'end', code: lobby })
  console.log('PASS compatible game library, multiplayer lobby and persistent voice membership')
  for (const mode of ['Imposter', 'Mafia', 'Chroma']) {
    const code = await a.run('game', { action: 'create', mode })
    const users = mode === 'Mafia' ? [a, b, c, d] : [a, b, c]
    for (const u of users.slice(1)) await u.run('game', { action: 'join', code })
    await assert.rejects(b.run('game', { action: 'start', code }))
    await a.run('game', { action: 'start', code })
    await until(() => users.every((u) => u.state.rooms[0]?.round === 1))
    for (const u of users) {
      const r = u.state.rooms[0]
      assert.ok(!r.hands && !r.roles && !r.spy && !r.deck)
    }
    if (mode === 'Chroma') {
      const first = users.find((u) => u.state.rooms[0].turn === u.id)
      assert.equal(first.state.rooms[0].hand.length, 5)
      await first.run('game', { action: 'draw', code })
      await until(() => users.every((u) => u.state.rooms[0].counts[first.id] === 6))
    } else {
      const spy = users.find((u) => u.state.rooms[0].role === mode)
      assert.ok(spy)
      await a.run('game', { action: 'next', code })
      for (const u of users)
        await u.run('game', {
          action: 'vote',
          to: u === spy ? users.find((v) => v !== spy).id : spy.id,
          code,
        })
      await until(() => users.every((u) => u.state.rooms[0].phase === 'results'))
      await a.run('game', { action: 'start', code })
      assert.equal(a.state.rooms[0].round, 2)
    }
    await a.run('game', { action: 'end', code })
    console.log('PASS', mode, 'private information and round synchronization')
  }
  await a.run('report', { to: b.id, reason: 'Spam', note: 'test' })
  await a.run('relation', { to: b.id, action: 'block' })
  assert.equal((await readImage(b, savedPhoto)).status, 404)
  await assert.rejects(b.run('message', { key: String(a.id), text: 'blocked' }))
  assert.equal((await download(b)).ok, false)
  const saved = await a.run('lounge', { action: 'create', name: 'Orbit', public: true })
  await until(() => c.state.live.some((r) => r.id === saved))
  const visible = c.state.live.find((r) => r.id === saved)
  assert.equal(visible.member, false)
  assert.ok(!('members' in visible))
  await c.run('lounge', { action: 'join', id: saved })
  await a.run('message', { key: 'room:' + saved, text: 'Call one' })
  await until(() => c.state.messages['room:' + saved]?.length === 1)
  const second = await a.run('lounge', { action: 'create', name: 'Another room' })
  assert.equal(a.state.live.filter((r) => r.inside).length, 1)
  assert.ok(a.state.live.find((r) => r.id === saved).member)
  assert.equal(a.state.messages['room:' + saved], undefined)
  await c.run('lounge', { action: 'disconnect', id: saved })
  await until(() => !d.state.live.some((r) => r.id === saved))
  await assert.rejects(d.run('lounge', { action: 'join', id: saved }))
  await c.run('lounge', { action: 'join', id: saved })
  assert.equal(c.state.messages['room:' + saved], undefined)
  await c.run('lounge', { action: 'disconnect', id: saved })
  await c.run('lounge', { action: 'leave', id: saved })
  assert.ok(!c.state.live.some((r) => r.id === saved))
  console.log('PASS joining, switching, disconnecting, call chat privacy and leaving a lounge')
  clients.forEach((c) => c.socket.close())
  await server.close()
  server = await start()
  const again = await client('sun', 'login')
  assert.equal(again.state.me.photo, savedPhoto)
  assert.equal((await readImage(again, savedPhoto)).status, 200)
  assert.equal((await pictureSave(again, { avatar: null })).status, 200)
  await until(() => !again.state.me.photo)
  assert.equal((await readImage(again, savedPhoto)).status, 404)
  console.log('PASS profile picture blocking, persistence across restart and removal')
  assert.equal(again.state.messages[replies][0].text, 'Chess')
  assert.equal(again.state.messages[home][0].text, 'Welcome to our lounge')
  assert.ok(lounge(again).community.channels.some((c) => c.id === 'ideas'))
  assert.equal(again.state.live.filter((r) => r.starter).length, 2)
  assert.equal(again.state.live.find((r) => r.id === first).name, 'My Arcade')
  assert.ok(!again.state.live.some((r) => r.starter === 'racing'))
  for (const id of [saved, second]) {
    const lounge = again.state.live.find((r) => r.id === id)
    assert.ok(lounge.member && !lounge.inside && !lounge.users.length)
    await again.run('lounge', { action: 'join', id })
    assert.equal(again.state.live.find((r) => r.id === id).inside, true)
  }
  console.log('PASS every joined lounge survives restart without reconnecting audio')
  assert.ok(
    again.state.blocked.includes(b.id) &&
      again.state.servers.length === 1 &&
      again.state.library.length === 1,
  )
  console.log('PASS reporting, blocking, restart and persisted account data')
  async function settings(user, path, body) {
    return fetch(server.origin + 'api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { cookie: user.cookie, 'Content-Type': 'application/json', 'X-Surge': '1' },
      body: JSON.stringify(body),
    })
  }
  const laptop = await client('sun', 'login'),
    otherAccount = await client('moon', 'login')
  const { devices } = await (await settings(again, 'sessions')).json()
  assert.equal(devices.length, 3)
  assert.ok(devices[0].current && !devices[1].current)
  assert.ok(devices.every((d) => !d.digest && !d.cookie))
  assert.ok(devices[0].connected && devices[1].connected && !devices[2].connected)
  assert.equal((await settings(otherAccount, 'sessions', { id: devices[1].id })).status, 400)
  assert.equal((await settings(again, 'sessions', { id: devices[0].id })).status, 400)
  assert.equal((await settings(again, 'sessions', { id: devices[1].id })).status, 200)
  await until(() => !laptop.socket.connected)
  assert.equal((await settings(laptop, 'sessions')).status, 401)
  const phone = await client('sun', 'login')
  const password = 'changed-test-password'
  assert.equal(
    (await settings(again, 'password', { current: 'incorrect-old-password', password })).status,
    400,
  )
  assert.ok(phone.socket.connected)
  assert.equal(
    (await settings(again, 'password', { current: 'surge-testing-only', password })).status,
    200,
  )
  await until(() => !phone.socket.connected)
  assert.equal((await settings(phone, 'sessions')).status, 401)
  assert.equal((await settings(a, 'sessions')).status, 401)
  assert.ok(again.socket.connected && otherAccount.socket.connected)
  await assert.rejects(client('sun', 'login'), /Invalid username or password/)
  assert.equal((await client('sun', 'login', password)).id, again.id)
  console.log('PASS session privacy, remote sign-out and verified password changes')
} finally {
  clients.forEach((c) => c.socket.close())
  await server.close()
}
