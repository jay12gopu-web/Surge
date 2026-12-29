import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { randomBytes, randomInt, createHash } from 'node:crypto'

export const showcase = process.argv.includes('--showcase')
export const path = showcase ? ':memory:' : resolve(process.env.SURGE_DB || join(homedir(), '.surge', 'surge.sqlite'))
if (!showcase) mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
export const db = new DatabaseSync(path)
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;')
for (const file of ['001.sql', '002.sql', '003.sql', '004.sql'].slice(
  db.prepare('PRAGMA user_version').get().user_version,
)) {
  db.exec('BEGIN IMMEDIATE;' + readFileSync(new URL(file, import.meta.url), 'utf8') + 'COMMIT;')
}
export const get = (q, ...p) => db.prepare(q).get(...p)
export const run = (q, ...p) => db.prepare(q).run(...p)
export const all = (q, ...p) => db.prepare(q).all(...p)
export const token = () => randomBytes(24).toString('hex')
export const hash = (s) => createHash('sha256').update(s).digest('hex')
export const code = () =>
  Array.from({ length: 7 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('')
export class Rule extends Error {}
export function need(ok, msg = 'You don’t have access to that.') {
  if (!ok) throw new Rule(msg)
}
export function str(s, max = 50, min = 0) {
  need(
    typeof s === 'string' && s.trim().length >= min && s.length <= max,
    'Check the text and its length.',
  )
  return s.trim()
}
export function handle(s) {
  const name = str(s, 24, 2).toLowerCase()
  need(/^[a-z0-9_]+$/.test(name), 'Use letters, digits or underscores in the username.')
  return name
}
export const accounts = new Map(
  all('select id,details from accounts').map((r) => [r.id, JSON.parse(r.details)]),
)
export const spaces = new Map(all('select * from spaces').map((r) => [r.id, JSON.parse(r.details)]))
export const account = (id) => accounts.get(id)
export const space = (id) => spaces.get(id)
export function save(x) {
  if (x.kind) {
    run(
      'INSERT INTO spaces(id,kind,details) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET details=excluded.details',
      x.id,
      x.kind,
      JSON.stringify(x),
    )
    spaces.set(x.id, x)
  } else {
    run('UPDATE accounts SET handle=?,details=? WHERE id=?', x.handle, JSON.stringify(x), x.id)
    accounts.set(x.id, x)
  }
}
export function remove(x) {
  spaces.delete(x.id)
  run('delete from spaces where id=?', x.id)
}
export function createAccount(name, pass = null) {
  need(!get('select id from accounts where handle=?', name), 'This username is taken.')
  const id = run(
    "insert into accounts(handle,pass,details,created) values(?,?,'{}',?)",
    name,
    pass,
    Date.now(),
  ).lastInsertRowid
  const a = {
    id,
    guest: !pass,
    name: pass ? name : 'Guest ' + id,
    handle: name,
    bio: '',
    interests: '',
    banner: 'rooftop',
    accent: ['#9172fe', '#d25387', '#208a96', '#cb6746', '#5677df', '#9b58d1', '#288465'][(id - 1) % 7],
    presence: 'online',
    status: '',
    friends: [],
    requests: [],
    blocked: [],
    favorites: [],
    prefs: {},
    perks: {},
    chats: {},
    alerts: [],
    library: [],
    scores: [],
  }
  save(a)
  return a
}
export const blocked = (a, b) =>
  !account(a) || !account(b) || account(a).blocked.includes(b) || account(b).blocked.includes(a)
export function notify(to, user, text, url) {
  if (user === to || blocked(user, to)) return
  const b = account(to)
  b.alerts.unshift({ id: token(), user, text, url, time: Date.now() })
  b.alerts.length = Math.min(60, b.alerts.length)
  save(b)
}
export const active = (a) => a.until > Date.now()
export const without = (list, id) => list.filter((x) => x !== id)
export const add = (list, id) => (list.includes(id) ? list : [...list, id])
export const sid = () => randomBytes(10).toString('hex')
export function project(id, v) {
  return id === v ? 0 : v
}
export function clean() {
  run('DELETE FROM sessions WHERE expires<=?', Date.now())
  run('DELETE FROM files WHERE message IS NULL AND created<?', Date.now() - 3600000)
}
clean()
