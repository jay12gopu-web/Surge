import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import {
  deviceLabel,
  maxAge,
  sessionRoutes,
  matchesPassword,
  encodePassword,
  checkLength,
} from './sessions.mjs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import {
  account,
  createAccount,
  showcase,
  handle,
  hash,
  token,
  run,
  get,
  need,
  Rule,
  save,
  clean,
  space,
  sid,
  active,
  blocked,
  str,
} from './db.mjs'
import { view, perform, online, boosted } from './state.mjs'
import { expireGames } from './games.mjs'
import { ensureStarterLounges, inRoom, leaveAll, restoreLounges } from './rooms.mjs'
import { download, channel } from './chat.mjs'
import { providers, backupRoutes } from './providers.mjs'
import { preparePictures, readPicture, saveProfile } from './profile.mjs'
const app = express(),
  http = createServer(app)
const allowed = (r) =>
  !r.headers.origin || r.headers.origin === (process.env.SURGE_ORIGIN || 'http://' + r.headers.host)
const io = new Server(http, {
  serveClient: false,
  maxHttpBufferSize: 150000,
  allowRequest: (r, cb) => cb(null, allowed(r)),
})
app.disable('x-powered-by')
const prod = process.env.NODE_ENV === 'production'
const args = process.argv.slice(2)
const arg = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const port = Number(arg('--port', process.env.PORT || 5175)),
  host = showcase ? '127.0.0.1' : arg('--host', process.env.HOST || '127.0.0.1')
const createGuest = showcase
  ? (await import('./showcase/guest.mjs')).createGuest
  : () => createAccount('guest_' + sid().slice(-8))
const root = fileURLToPath(new URL('../', import.meta.url))
restoreLounges()
const sockets = new Map()
// Cookies are shared across ports. Never replace the normal app's login in a preview.
const cookieName = showcase ? 'surge_showcase' : 'surge_session'
const cookiePattern = new RegExp('(?:^|;\\s*)' + cookieName + '=([a-f0-9]{48})(?:;|$)')
const session = (r) => hash(r.headers.cookie?.match(cookiePattern)?.[1] || '')
function lookup(req) {
  return account(
    get('select account from sessions where digest=? and expires>?', session(req), Date.now())?.account,
  )
}
function authorize(req, res, next) {
  req.user = lookup(req)
  if (!req.user) return res.status(401).json({ error: 'Please sign in again.' })
  next()
}
function invalidate(req) {
  const key = session(req)
  run('delete from sessions where digest=?', key)
  for (const s of io.sockets.sockets.values()) if (s.data.digest === key) s.disconnect(true)
}
function issue(req, res, a) {
  invalidate(req)
  const cookie = token()
  run(
    'insert into sessions(digest,account,expires,device,device_id) values(?,?,?,?,?)',
    hash(cookie),
    a.id,
    Date.now() + maxAge,
    deviceLabel(req.headers['user-agent']),
    sid(),
  )
  res.cookie(cookieName, cookie, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !!process.env.SURGE_ORIGIN?.startsWith('https:'),
    maxAge,
  })
  res.json({ id: a.id })
}
const err = (e) => (e instanceof Rule ? e.message : 'Unable to complete this request.')
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
  })
  if (req.path.startsWith('/api/')) {
    res.set('Cache-Control', 'no-store')
    if (
      !allowed(req) ||
      (req.headers['sec-fetch-site'] === 'cross-site' && req.path !== '/api/steam/callback') ||
      (req.method === 'POST' && req.headers['x-surge'] !== '1')
    )
      return res.sendStatus(403)
  }
  next()
})
app.post(
  '/api/profile',
  authorize,
  rateLimit({
    limit: 30,
    windowMs: 60000,
    message: { error: 'Too many profile changes. Try again in a minute.' },
  }),
  express.json({ limit: '3mb' }),
  async (req, res) => {
    const { profile, images, visibility } = req.body || {}
    need(profile && typeof profile === 'object', 'Missing profile details.')
    const changes = await preparePictures(images)
    need(lookup(req) === req.user, 'Your session ended. Sign in again.')
    saveProfile(req.user, profile, changes, visibility)
    push()
    res.json({ saved: true })
  },
)
app.get('/api/profile-images/:version', authorize, (req, res) => {
  const bytes = readPicture(req.user, req.params.version)
  if (!bytes) return res.sendStatus(404)
  res.set('Cross-Origin-Resource-Policy', 'same-origin')
  res.set('Content-Security-Policy', "default-src 'none'; sandbox")
  res.type('image/webp').send(bytes)
})
app.use('/api', express.json({ limit: '64kb' }))
sessionRoutes(app, { authorize, session, lookup, sockets })
app.get('/api/session', (req, res) => res.json({ id: lookup(req)?.id }))
app.post(
  '/api/auth',
  rateLimit({ windowMs: 60000, limit: 25, message: { error: 'Wait a minute and try again.' } }),
  async (req, res) => {
    const { action, username, password } = req.body
    const current = lookup(req)
    if (action === 'logout') {
      invalidate(req)
      res.clearCookie(cookieName)
      return res.json({})
    }
    if (action === 'guest') {
      if (current) return res.json({ id: current.id })
      return issue(req, res, createGuest())
    }
    const h = handle(username)
    checkLength(password)
    const old = get('select id,pass from accounts where handle=?', h)
    if (action === 'register') {
      need(!current || current.guest, 'Log out before creating a different account.')
      const pass = await encodePassword(password)
      need(
        !get('select id from accounts where handle=? and id<>?', h, current?.id || 0),
        'This username is taken.',
      )
      if (!current) return issue(req, res, createAccount(h, pass))
      need(current.guest && lookup(req) === current)
      run('update accounts set pass=? where id=?', pass, current.id)
      if (current.name === 'Guest ' + current.id) current.name = h
      Object.assign(current, { handle: h, guest: false })
      save(current)
      issue(req, res, current)
      return
    }
    need(action === 'login')
    need(
      (await matchesPassword(password, old?.pass)) &&
        get('select pass from accounts where id=?', old.id)?.pass === old.pass,
      'Invalid username or password.',
    )
    issue(req, res, account(old.id))
  },
)
app.post(
  '/api/file',
  authorize,
  rateLimit({ limit: 40, windowMs: 60000 }),
  express.raw({ type: () => true, limit: '50mb' }),
  (req, res) => {
    const a = req.user,
      file = req.body
    const key = req.headers['x-surge-channel'] || ''
    const boost =
      key.startsWith('server:') && channel(a.id, key)?.post && boosted(space(key.split(':')[1]))
    need(
      Buffer.isBuffer(file) && file.length && file.length <= (active(a) || boost ? 50 : 10) * 1048576,
      'Check the attachment size.',
    )
    const name = str(decodeURIComponent(req.headers['x-file-name'] || 'file'), 220, 1),
      id = sid()
    const type =
      /^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|webm)|audio\/(mpeg|wav|ogg|webm|mp4))$/i.test(
        req.headers['x-file-type'],
      )
        ? req.headers['x-file-type']
        : 'application/octet-stream'
    run('insert into files values(?,?,null,?,?,?,?)', id, a.id, name, type, file, Date.now())
    res.json({ name, type, src: '/api/file/' + id })
  },
)
app.get('/api/file/:id', authorize, (req, res) => {
  const f = download(req.user, req.params.id)
  res.set('Content-Security-Policy', "default-src 'none'; sandbox")
  res.set(
    'Content-Disposition',
    (f.type === 'application/octet-stream' ? 'attachment' : 'inline') +
      "; filename*=UTF-8''" +
      encodeURIComponent(f.name),
  )
  res.type(f.type).send(f.bytes)
})
let dirty = false
function push() {
  if (dirty) return
  dirty = true
  setTimeout(() => {
    dirty = false
    for (const [id, clients] of sockets) {
      const state = view(account(id))
      for (const c of clients) c.emit('state', state)
    }
  }, 35)
}
providers(app, authorize, push)
backupRoutes(app, authorize)
app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API request.' }))
app.use((e, req, res, next) => {
  if (!(e instanceof Rule)) console.error(e.message)
  res.status(e.status || 400).json({ error: e.status === 413 ? 'File too large.' : err(e) })
})
io.use((s, next) => {
  const a = lookup(s.request)
  if (!a || !allowed(s.request)) return next(new Error('Sign in again.'))
  s.data = { id: a.id, digest: session(s.request) }
  next()
})
io.on('connection', (s) => {
  const id = s.data.id,
    a = account(id)
  ensureStarterLounges(a)
  const clients = sockets.get(id) || new Set()
  clients.add(s)
  sockets.set(id, clients)
  online.add(id)
  push()
  let since = Date.now(),
    count = 0
  const permitted = () => {
    if (Date.now() - since > 10000) {
      count = 0
      since = Date.now()
    }
    if (++count > 240) return false
    if (!lookup(s.request)) {
      s.disconnect(true)
      return false
    }
    return true
  }
  s.on('act', (op, p, callback) => {
    if (typeof callback !== 'function') return
    try {
      need(permitted(), 'Too many actions. Try again in a moment.')
      const result = perform(a, op, p || {})
      s.emit('state', view(a))
      callback({ result })
      push()
    } catch (e) {
      if (!(e instanceof Rule)) console.error(op, e.message)
      callback({ error: err(e) })
    }
  })
  s.on('signal', (p) => {
    if (!permitted() || !p) return
    const r = space(p.room)
    if (
      !inRoom(r, id) ||
      !inRoom(r, p.to) ||
      blocked(id, p.to) ||
      !['offer', 'answer', 'ice', 'hello', 'media', 'reaction', 'board'].includes(p.kind)
    )
      return
    for (const client of sockets.get(p.to) || [])
      client.emit('signal', { room: r.id, from: id, kind: p.kind, value: p.value })
  })
  s.on('disconnect', () => {
    clients.delete(s)
    if (clients.size) return
    sockets.delete(id)
    online.delete(id)
    push()
    setTimeout(() => {
      if (!online.has(id)) {
        leaveAll(id)
        push()
      }
    }, 4500).unref()
  })
})
setInterval(() => {
  if (expireGames()) push()
}, 500).unref()
setInterval(() => {
  clean()
  for (const s of io.sockets.sockets.values()) if (!lookup(s.request)) s.disconnect(true)
  push()
}, 60000).unref()
if (!prod && args.includes('--dev')) {
  const { createServer: createVite } = await import('vite')
  const vite = await createVite({
    server: {
      middlewareMode: true,
      hmr: { server: http },
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/server/**', '**/*.sqlite*'] },
    },
  })
  app.use(vite.middlewares)
} else app.use(express.static(join(root, 'dist')))
http.listen(port, host, () => {
  const url = 'http://' + host + ':' + http.address().port
  console.log('Surge is running at ' + url + (showcase ? '/#/messages' : ''))
  if (showcase && args.includes('--open') && process.platform === 'win32') {
    import('node:child_process').then(({ execFile }) =>
      execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url + '/#/messages'], {
        windowsHide: true,
      }),
    )
  }
})
