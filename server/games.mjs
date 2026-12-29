import { randomInt } from 'node:crypto'
import { account, need, save, remove, space, code, without, blocked, notify, str, spaces } from './db.mjs'
const sample = (xs) => xs[randomInt(xs.length)]
const words = [
  'Lighthouse',
  'Telescope',
  'Skateboard',
  'Pineapple',
  'Spaceship',
  'Cactus',
  'Aquarium',
  'Snowflake',
  'Hammock',
  'Penguin',
  'Headphones',
  'Suitcase',
  'Volcano',
  'Popcorn',
  'Waterfall',
  'Carnival',
]
function shuffle(xs) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[xs[i], xs[j]] = [xs[j], xs[i]]
  }
  return xs
}
export const platforms = ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile', 'Mac']
function game(a, title) {
  return a.library.find((g) => g.title.toLowerCase() === title.toLowerCase())
}
function compatible(r, id) {
  const g = game(account(id), r.title)
  return g && (g.platform === r.device || (g.cross && r.cross))
}
export function library(a, p) {
  const title = str(p.title, 85, 1),
    current = game(a, title)
  if (p.action === 'play') {
    need(current)
    current.played = Date.now()
  } else {
    const next = a.library.filter((g) => g !== current)
    if (p.action !== 'remove') {
      need(
        platforms.includes(p.platform) && next.length < 500,
        'Check the platform or remove a game first.',
      )
      next.unshift({ title, platform: p.platform, cross: p.cross === true, played: current?.played || 0 })
    }
    a.library = next
  }
  save(a)
}
export function viewGame(r, id) {
  const {
    mode,
    title,
    host,
    players,
    phase,
    deadline,
    round,
    turn,
    top,
    result,
    alive,
    device,
    cross,
    ready,
  } = r
  return {
    id: r.id,
    mode,
    title,
    host,
    players,
    phase,
    deadline,
    round,
    turn,
    top,
    result,
    alive,
    device,
    cross,
    ready,
    voted: Object.keys(r.votes || {}).map(Number),
    role: r.roles?.[id],
    hand: r.hands?.[id],
    counts: r.hands ? Object.fromEntries(players.map((i) => [i, r.hands[i]?.length || 0])) : undefined,
  }
}
const deadline = (seconds) => Date.now() + seconds * 1000
function finish(r, text, winners = []) {
  r.phase = 'results'
  r.deadline = 0
  r.result = text
  for (const id of r.players) {
    const a = account(id)
    a.scores = [{ title: r.title, won: winners.includes(id), at: Date.now() }, ...a.scores].slice(0, 50)
    save(a)
  }
}
const hues = ['Jade', 'Solar', 'Violet', 'Azure']
function deck() {
  return shuffle(hues.flatMap((c) => Array.from({ length: 10 }, (_, n) => c + ' ' + n)))
}
function deal(r) {
  if (!r.deck?.length) r.deck = deck()
  return r.deck.pop()
}
function begin(r) {
  const { players, mode } = r
  const min = mode === 'Mafia' ? 4 : mode === 'Imposter' ? 3 : 2
  need(players.length >= min, 'Invite at least ' + min + ' players.')
  if (mode === 'Online') {
    need(
      players.every((i) => compatible(r, i) && r.ready.includes(i)),
      'Everyone needs a compatible copy and must be ready.',
    )
    r.phase = 'playing'
    for (const i of players) {
      const a = account(i)
      game(a, r.title).played = Date.now()
      save(a)
    }
    return
  }
  r.round++
  r.alive = [...players]
  r.votes = {}
  r.result = ''
  if (mode === 'Chroma') {
    r.phase = 'cards'
    r.deck = deck()
    r.hands = Object.fromEntries(players.map((i) => [i, Array.from({ length: 5 }, () => deal(r))]))
    r.top = deal(r)
    r.turn = sample(players)
    r.deadline = deadline(35)
  } else {
    r.spy = sample(players)
    r.word = sample(words)
    r.roles = Object.fromEntries(
      players.map((i) => [
        i,
        mode === 'Mafia' ? (i === r.spy ? 'Mafia' : 'Villager') : i === r.spy ? 'Imposter' : r.word,
      ]),
    )
    r.phase = 'discuss'
    r.deadline = deadline(75)
  }
}
function advance(r) {
  if (r.phase === 'cards') {
    const hand = r.hands[r.turn]
    if (!hand.length) {
      finish(r, account(r.turn).name + ' cleared their hand!', [r.turn])
      return
    }
    r.turn = r.players[(r.players.indexOf(r.turn) + 1) % r.players.length]
    r.deadline = deadline(35)
  } else if (r.phase === 'discuss') {
    r.phase = 'vote'
    r.deadline = deadline(30)
  } else if (r.phase === 'vote') {
    const tally = r.alive
      .map((i) => [i, Object.values(r.votes).filter((x) => x === i).length])
      .sort((a, b) => b[1] - a[1])
    const out = tally[0][1] > tally[1][1] ? tally[0][0] : null
    const caught = r.spy === out
    if (r.mode === 'Mafia' && !caught) {
      if (out) r.alive = without(r.alive, out)
      if (r.alive.length > 2) {
        r.phase = 'discuss'
        r.votes = {}
        r.deadline = deadline(60)
        r.result = out ? account(out).name + ' was a villager. Discuss again.' : 'Tie. Discuss again.'
        return
      }
    }
    const reveal =
      account(r.spy).name +
      ' was the ' +
      r.mode +
      '.' +
      (r.mode === 'Imposter' ? ' The word was ' + r.word + '.' : '')
    finish(
      r,
      (caught ? 'Group wins! ' : r.mode + ' wins! ') + reveal,
      caught ? without(r.players, r.spy) : [r.spy],
    )
  } else need(false, 'This round is not active.')
}
export function expireGames() {
  let dirty = false
  for (const r of spaces.values())
    if (r.kind === 'game' && r.deadline && r.deadline <= Date.now()) {
      if (r.phase === 'cards') r.hands[r.turn].push(deal(r))
      advance(r)
      save(r)
      dirty = true
    }
  return dirty
}
export function leaveGame(r, id) {
  r.players = without(r.players, id)
  r.ready = without(r.ready, id)
  if (!r.players.length) {
    remove(r)
    return
  }
  if (r.host === id) r.host = r.players[0]
  if (!['lobby', 'results'].includes(r.phase)) {
    r.phase = 'lobby'
    r.deadline = 0
    r.roles = null
    r.hands = null
    r.votes = {}
    r.alive = []
    r.result = 'A player left. Start another round.'
  }
  save(r)
}
export function gameAction(a, p) {
  const id = a.id
  if (p.action === 'create') {
    const mode = p.mode
    need(['Chroma', 'Mafia', 'Imposter', 'Online'].includes(mode))
    const title = mode === 'Online' ? str(p.title, 85, 1) : mode
    const owned = game(a, title)
    if (mode === 'Online') need(owned, 'Add this title to your library first.')
    let key = code()
    while (space(key)) key = code()
    const r = {
      id: key,
      host: id,
      kind: 'game',
      mode,
      title,
      device: owned?.platform,
      cross: owned?.cross,
      players: [id],
      ready: [],
      round: 0,
      phase: 'lobby',
      deadline: 0,
      result: '',
    }
    save(r)
    return key
  }
  const r = space(str(p.code, 12, 1).toUpperCase())
  need(r?.kind === 'game', 'Room not found. Check your code.')
  if (p.action === 'join') {
    if (r.players.includes(id)) return r.id
    need(r.phase === 'lobby' && r.players.length < 10, 'This room is full or in play.')
    need(!r.players.some((i) => blocked(i, id)))
    if (r.mode === 'Online')
      need(
        compatible(r, id),
        'Add ' + r.title + ' on ' + r.device + ' or mark compatible cross-play first.',
      )
    r.players.push(id)
    save(r)
    return r.id
  }
  need(r.players.includes(id))
  const host = id === r.host
  switch (p.action) {
    case 'invite':
      need(a.friends.includes(p.to) && !blocked(id, p.to))
      notify(p.to, id, 'invited you to ' + r.title, '/games/room/' + r.id)
      break
    case 'leave':
      return leaveGame(r, id)
    case 'end':
      need(host)
      return remove(r)
    case 'kick':
      need(host && id !== p.to && r.players.includes(p.to))
      return leaveGame(r, p.to)
    case 'ready':
      need(r.phase === 'lobby' && r.mode === 'Online')
      r.ready = r.ready.includes(id) ? without(r.ready, id) : [...r.ready, id]
      break
    case 'reset':
      need(host)
      Object.assign(r, {
        phase: 'lobby',
        deadline: 0,
        roles: null,
        hands: null,
        result: '',
        votes: {},
        ready: [],
        alive: [],
      })
      break
    case 'start':
      need(host && ['lobby', 'results'].includes(r.phase))
      begin(r)
      break
    case 'next':
      need(host && ['discuss', 'vote'].includes(r.phase))
      advance(r)
      break
    case 'vote':
      need(
        r.phase === 'vote' &&
          r.alive.includes(id) &&
          !r.votes[id] &&
          p.to !== id &&
          r.alive.includes(p.to),
      )
      r.votes[id] = p.to
      if (Object.keys(r.votes).length === r.alive.length) advance(r)
      break
    case 'draw':
    case 'play': {
      need(r.phase === 'cards' && r.turn === id, 'Wait for your turn.')
      if (p.action === 'draw') r.hands[id].push(deal(r))
      else {
        const hand = r.hands[id],
          i = p.index
        need(
          Number.isInteger(i) && hand[i] && hand[i].split(' ').some((v, n) => v === r.top.split(' ')[n]),
          'Match either the number or the colour.',
        )
        r.top = hand.splice(i, 1)[0]
      }
      advance(r)
      break
    }
    default:
      need(false)
  }
  save(r)
  return r.id
}
