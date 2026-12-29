import { promisify } from 'node:util'
import { scrypt, timingSafeEqual } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import { all, db, get, need, run, token } from './db.mjs'

export const maxAge = 30 * 86400000

// Store a generic label, never the full user agent or a device fingerprint.
export function deviceLabel(ua = '') {
  const browser = /Edg[AiOS]*\//.test(ua)
    ? 'Edge'
    : /Firefox|FxiOS/.test(ua)
      ? 'Firefox'
      : /OPR\//.test(ua)
        ? 'Opera'
        : /Chrome|CriOS/.test(ua)
          ? 'Chrome'
          : /Safari/.test(ua)
            ? 'Safari'
            : 'Browser'
  const os = /iPad/.test(ua)
    ? 'iPad'
    : /iPhone/.test(ua)
      ? 'iPhone'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Macintosh/.test(ua)
            ? 'macOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : ''
  return os ? browser + ' on ' + os : browser
}
const digest = (pw, salt) =>
  promisify(scrypt)(pw, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 200 * 1024 * 1024 })
export function checkLength(password) {
  need(
    typeof password === 'string' && password.length >= 10 && password.length <= 128,
    'Use a password of 10–128 characters.',
  )
}
export async function encodePassword(password) {
  const salt = token()
  return salt + ':' + (await digest(password, salt)).toString('hex')
}
export async function matchesPassword(password, stored) {
  const [salt, key] = (stored || token() + ':' + '0'.repeat(128)).split(':')
  return timingSafeEqual(await digest(password, salt), Buffer.from(key, 'hex')) && !!stored
}

export function sessionRoutes(app, { authorize, session, lookup, sockets }) {
  function list(req, res) {
    const key = session(req)
    const rows = all(
      'SELECT digest, device_id, device, expires FROM sessions WHERE account=? AND expires>? ORDER BY digest=? DESC, expires DESC',
      req.user.id,
      Date.now(),
      key,
    )
    const connected = new Set(Array.from(sockets.get(req.user.id) || [], (s) => s.data.digest))
    res.json({
      devices: rows.map((r) => ({
        id: r.device_id,
        name: r.device || (r.digest === key ? deviceLabel(req.headers['user-agent']) : 'Earlier sign-in'),
        current: r.digest === key,
        connected: connected.has(r.digest),
        started: r.expires - maxAge,
        expires: r.expires,
      })),
    })
  }
  app.get('/api/sessions', authorize, list)
  app.post('/api/sessions', authorize, (req, res) => {
    const { id } = req.body || {}
    need(typeof id === 'string')
    const row = get('SELECT digest FROM sessions WHERE account=? AND device_id=?', req.user.id, id)
    need(row && row.digest !== session(req), 'Choose another signed-in device.')
    run('DELETE FROM sessions WHERE digest=?', row.digest)
    for (const s of sockets.get(req.user.id) || []) if (s.data.digest === row.digest) s.disconnect(true)
    list(req, res)
  })
  app.post(
    '/api/password',
    authorize,
    rateLimit({
      windowMs: 60000,
      limit: 6,
      message: { error: 'Please wait a minute before trying again.' },
    }),
    async (req, res) => {
      const user = req.user,
        key = session(req)
      need(!user.guest, 'Save your guest account first.')
      const { current, password } = req.body || {}
      checkLength(current)
      checkLength(password)
      need(current !== password, 'Choose a different password.')
      const { pass } = get('select pass from accounts where id=?', user.id)
      need(await matchesPassword(current, pass), 'The current password is incorrect.')
      const replacement = await encodePassword(password)
      need(lookup(req) === user, 'Your session ended. Please sign in again.')
      db.exec('BEGIN IMMEDIATE')
      try {
        need(
          run('UPDATE accounts SET pass=? WHERE id=? AND pass=?', replacement, user.id, pass).changes ===
            1,
          'Your password has already changed. Please try again.',
        )
        run('DELETE FROM sessions WHERE account=? AND digest<>?', user.id, key)
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
      for (const s of sockets.get(user.id) || []) if (s.data.digest !== key) s.disconnect(true)
      res.json({ saved: true })
    },
  )
}
