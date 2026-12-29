import { useEffect, useState } from 'react'
import { useNavigate, Link, useParams, useSearchParams } from 'react-router-dom'
import {
  Gamepad2,
  Plus,
  ArrowUpRight,
  ChevronRight,
  Copy,
  Users,
  Monitor,
  Smartphone,
  Check,
  Trash2,
  MonitorPlay,
  Play,
  Timer,
  Trophy,
  BadgeHelp,
  Glasses,
  Layers3,
  Settings2,
  X,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { act, user, local, copy, useData, toast, patchCall, flip } from '../data/store'
import type { Party, LibraryGame } from '../data/network'
import { api } from '../data/wire'
import { games } from '../data/catalog'
import { FormField, Tabs, Avatar, IconBtn, ThemeIcon, Empty, cls } from '../components/ui'
const options = ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile', 'Mac']
const localModes = [
  {
    id: 'Imposter',
    icon: BadgeHelp,
    description: 'Give one clue each. Spot the player who never saw the word.',
    min: 3,
  },
  {
    id: 'Mafia',
    icon: Glasses,
    description: 'Find the hidden Mafia before only two players remain.',
    min: 4,
  },
  {
    id: 'Chroma',
    icon: Layers3,
    description: 'Match colours or numbers. Empty your hand first.',
    min: 2,
  },
]
const tabs = ['My Games', 'Friends’ Games', 'In Common', 'Recently Played']
function Connections() {
  const { integrations, guest, steam } = useData(),
    [busy, wait] = useState(false)
  async function connect(action = 'import') {
    wait(true)
    try {
      const data = await api('steam', { action })
      if (data.url) location.assign(data.url)
      else
        toast(
          action === 'disconnect'
            ? 'Steam disconnected. Library retained.'
            : data.imported + ' games imported',
        )
    } catch (e) {
      toast((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <details className="providers">
      <summary>Connected accounts</summary>
      <div className="split">
        <strong>Steam</strong>
        {!integrations.steam ? (
          <small>Setup required · add manually</small>
        ) : guest ? (
          <Link className="purple" to="/register">
            Save your account first
          </Link>
        ) : (
          <button className="btn" disabled={busy} onClick={() => connect()}>
            {steam ? 'Import owned games' : 'Connect Steam'}
          </button>
        )}
      </div>
      {steam && (
        <button className="purple" onClick={() => connect('disconnect')}>
          Disconnect Steam
        </button>
      )}
      {['PlayStation', 'Xbox', 'Nintendo'].map((x) => (
        <div key={x} className="split">
          <strong>{x}</strong>
          <small>Manual library · linking planned</small>
        </div>
      ))}
    </details>
  )
}
function Collection({ create }: { create: (mode: string, title?: string) => void }) {
  const { users, library, libraries, live, id } = useData()
  const [tab, choose] = useState(tabs[0]),
    [adding, show] = useState(false),
    [title, edit] = useState(''),
    [platform, device] = useState(options[0]),
    [cross, mark] = useState(false)
  const [picked, pick] = useState<number[] | null>(null)
  const current = live.find((x) => x.inside)
  const list = picked ?? (current ? current.users.filter((x) => x !== id) : users)
  const group = tab === tabs[1] || tab === tabs[2]
  const own = (games: LibraryGame[], g: LibraryGame) =>
    games?.find((t) => t.title.toLowerCase() === g.title.toLowerCase())
  const compatible = (g: LibraryGame, i: number) => {
    const other = own(libraries[i], g)
    return other && (other.platform === g.platform || (other.cross && g.cross))
  }
  let items = library
  if (tab === tabs[1])
    items = list
      .flatMap((i) => libraries[i] || [])
      .filter((g, n, a) => a.findIndex((x) => x.title.toLowerCase() === g.title.toLowerCase()) === n)
  if (tab === tabs[2]) items = library.filter((g) => list.length && list.every((i) => compatible(g, i)))
  if (tab === tabs[3]) items = library.filter((x) => x.played).sort((a, b) => b.played - a.played)
  function add(g?: LibraryGame) {
    edit(g?.title || '')
    device(g?.platform || options[0])
    mark(g?.cross || false)
    show(true)
  }
  return (
    <>
      <div className="section-line">
        <h2>Game library</h2>
        <button className="btn" onClick={() => (adding ? show(false) : add())}>
          {adding ? <X size={16} /> : <Plus size={16} />} {adding ? 'Close' : 'Add game'}
        </button>
      </div>
      {adding && (
        <form
          className="add-game form"
          onSubmit={(e) => {
            e.preventDefault()
            act('library', { action: 'save', title, platform, cross }, () => {
              show(false)
              choose(tabs[0])
            })
          }}
        >
          <div className="inline-form">
            <FormField label="Game title">
              <input
                className="field"
                autoFocus
                placeholder="Enter a game you own"
                value={title}
                onChange={(e) => edit(e.target.value)}
                maxLength={85}
                required
              />
            </FormField>
            <FormField label="My device">
              <select className="field" value={platform} onChange={(e) => device(e.target.value)}>
                {options.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </FormField>
          </div>
          <label>
            <input type="checkbox" checked={cross} onChange={(e) => mark(e.target.checked)} /> I can play
            this title across platforms
          </label>
          <button className="primary">Save game</button>
        </form>
      )}
      <div className="tab-rail">
        <Tabs value={tab} options={tabs} onChange={choose} />
      </div>
      {group && (
        <>
          <div className="people-picker">
            {users.map((i) => (
              <button key={i} aria-pressed={list.includes(i)} onClick={() => pick(flip(list, i))}>
                <Avatar id={i} size={23} />
                {user(i).name}
              </button>
            ))}
          </div>
          {tab === tabs[2] && (
            <div className="context-copy">
              <h3>Games we have in common</h3>
              <small>
                Same device or cross-play confirmed by each selected friend.{' '}
                {current && (
                  <button className="purple" onClick={() => pick(current.users.filter((x) => x !== id))}>
                    Use lounge members
                  </button>
                )}
              </small>
            </div>
          )}
        </>
      )}
      {!items.length ? (
        <div className="live-empty">
          <div className="orb">
            <Gamepad2 />
          </div>
          <div>
            <h3>
              {group
                ? 'No matching games'
                : tab === tabs[3]
                  ? 'Nothing played yet'
                  : 'Your library is empty'}
            </h3>
            <small>
              {group
                ? 'Select friends who share a title and compatible devices.'
                : tab === tabs[3]
                  ? 'Mark a game played or start a multiplayer session.'
                  : 'Add a title and your device to compare with friends.'}
            </small>
          </div>
        </div>
      ) : (
        <div className="library-list">
          {items.map((g, n) => {
            const owned = own(library, g),
              shared = users.filter((i) => compatible(owned || g, i))
            return (
              <div key={g.title} className="library-line">
                <div className={'game-monogram art' + (n % 3)}>{g.title.slice(0, 2).toUpperCase()}</div>
                <div className="ellipsis">
                  <strong>{g.title}</strong>
                  <small>
                    {g.platform} {g.cross ? ' · Cross-play' : ''} · {shared.length} compatible{' '}
                    {shared.length === 1 ? 'friend' : 'friends'}
                  </small>
                </div>
                {owned ? (
                  <>
                    <button className="btn" onClick={() => create('Online', owned.title)}>
                      Create lobby
                    </button>
                    <IconBtn
                      label="Mark played"
                      icon={Play}
                      onClick={() =>
                        act('library', { title: g.title, action: 'play' }, () =>
                          toast('Added to recently played'),
                        )
                      }
                    />
                    <IconBtn label="Edit device" icon={Settings2} onClick={() => add(owned)} />
                    <IconBtn
                      label="Remove game"
                      icon={Trash2}
                      onClick={() => act('library', { title: g.title, action: 'remove' })}
                    />
                  </>
                ) : (
                  <button className="btn" onClick={() => add(g)}>
                    Add to mine
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      <Connections />
    </>
  )
}
export function Library() {
  const [q, params] = useSearchParams(),
    nav = useNavigate(),
    { rooms } = useData(),
    [code, type] = useState('')
  const local = q.get('tab') === 'Local'
  useEffect(() => {
    if (q.has('steam'))
      toast(
        q.get('steam') === 'linked'
          ? 'Steam connected. Choose Import owned games.'
          : 'Steam connection failed.',
      )
  }, [])
  function create(mode: string, title?: string) {
    act('game', { action: 'create', mode, title }, (key) => nav('/games/room/' + key))
  }
  return (
    <section className="page hub game-library">
      <div className="split game-top">
        <Tabs
          value={local ? 'Local Games' : 'Online Games'}
          options={['Online Games', 'Local Games']}
          onChange={(s) => params({ tab: s.split(' ')[0] })}
        />
        <form
          className="row join-room"
          onSubmit={(e) => {
            e.preventDefault()
            act('game', { action: 'join', code }, (key) => nav('/games/room/' + key))
          }}
        >
          <input
            className="field"
            placeholder="Room code"
            aria-label="Room code"
            maxLength={7}
            value={code}
            onChange={(e) => type(e.target.value.toUpperCase())}
            required
          />
          <button className="btn">Join room</button>
        </form>
      </div>
      {rooms.map((r) => (
        <Link to={'/games/room/' + r.id} key={r.id} className="row existing-room">
          <Gamepad2 size={20} />
          {r.title} · {r.id}
          <span className="ml-auto">Return</span>
          <ChevronRight size={16} />
        </Link>
      ))}
      {local ? (
        <>
          <div className="context-copy">
            <div className="eyebrow">
              <Smartphone size={15} />
              LOCAL GAMES
            </div>
            <h1>One phone each.</h1>
            <p>Share a code, keep your screen private and talk face to face.</p>
          </div>
          <div className="modes">
            {localModes.map(({ id, description, min, icon: I }, i) => (
              <section className={'art' + i} key={id}>
                <I size={45} />
                <small>{min}–10 players</small>
                <h2>{id}</h2>
                <p>{description}</p>
                <button className="btn" aria-label={'Create ' + id + ' room'} onClick={() => create(id)}>
                  Create room <ArrowUpRight size={15} />
                </button>
              </section>
            ))}
          </div>
          <div className="section-line">
            <h2>Play on one device</h2>
          </div>
          <div className="same-device">
            {games.map((g, i) => (
              <Link to={'/games/' + i} key={g.name}>
                <ThemeIcon cover={'game' + i} size={22} />
                <span>
                  {g.name}
                  <small>{g.players}</small>
                </span>
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="game-banner">
            <div className="eyebrow">
              <Gamepad2 size={17} />
              ONLINE GAMES
            </div>
            <h1>What can we play?</h1>
            <p>Compare libraries, form a lobby and keep your lounge connected.</p>
          </div>
          <Collection create={create} />
        </>
      )}
    </section>
  )
}
import { offset } from '../data/store'
function Countdown({ end }: { end: number }) {
  const [now, time] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => time(Date.now()), 300)
    return () => clearInterval(t)
  }, [])
  return (
    <b className="row round-clock">
      <Timer size={17} />
      {Math.max(0, Math.ceil((end - now - offset) / 1000))}s
    </b>
  )
}
function Card({ name, onClick, disabled }: { name: string; onClick?: () => void; disabled?: boolean }) {
  const [color, n] = name.split(' ')
  return (
    <button
      className={'chroma-card ' + color}
      aria-label={name}
      disabled={!onClick || disabled}
      onClick={onClick}
    >
      <small>{color}</small>
      <strong>{n}</strong>
      <span>✦</span>
    </button>
  )
}
export function GameRoom() {
  const { code } = useParams(),
    nav = useNavigate(),
    { rooms, id, users, live } = useData()
  const room = rooms.find((r) => r.id === code)
  const [reveal, show] = useState(false),
    [sent, mark] = useState<number[]>([])
  useEffect(() => {
    show(false)
  }, [room?.round, room?.phase])
  if (!room)
    return (
      <section className="page hub">
        <div className="form panel centered">
          <Gamepad2 />
          <h2>Room {code}</h2>
          <p>Join from your own phone. Your role and cards will be kept private.</p>
          <button className="primary" onClick={() => act('game', { action: 'join', code })}>
            Join room
          </button>
          <Link to="/games">Back to Games</Link>
        </div>
      </section>
    )
  const r = room,
    host = r.host === id,
    lobby = r.phase === 'lobby',
    online = r.mode === 'Online',
    done = r.phase === 'results'
  const name = (i: number) => user(i).name
  const url = location.origin + location.pathname + '#/games/room/' + code
  const back = () => nav(online ? '/games' : '/games?tab=Local')
  const run = (action: string, to?: number, index?: number) =>
    act('game', { action, code, to, index }, () => {
      if (action === 'leave' || action === 'end') back()
      if (action === 'invite' && to) mark((s) => [...s, to])
    })
  const minimum = localModes.find((m) => m.id === r.mode)?.min || 2
  const turn = id === r.turn
  return (
    <section className="page hub group-room">
      <div className="section-line">
        <h2>{r.title}</h2>
        {r.deadline > 0 ? (
          <Countdown end={r.deadline} />
        ) : (
          <button className="btn" onClick={() => copy(code!)}>
            Room {code}
            <Copy size={14} />
          </button>
        )}
      </div>
      <div className="room-grid">
        <section className="form round-main">
          {lobby ? (
            <>
              <div className="invite-code">
                <QRCodeSVG value={url} size={132} marginSize={3} title="Scan to join this room" />
                <div>
                  <small>ROOM CODE</small>
                  <h2>{code}</h2>
                  <button className="purple row" onClick={() => copy(url)}>
                    <Copy size={14} />
                    Copy room link
                  </button>
                </div>
              </div>
              {['localhost', '127.0.0.1'].includes(location.hostname) && (
                <small>
                  For other phones, open Surge using a reachable network address before scanning.
                </small>
              )}
              <p>
                {online
                  ? 'Everyone needs a compatible copy. Open the game on your own device after the host starts.'
                  : localModes.find((x) => x.id === r.mode)?.description}
              </p>
              {online && (
                <button className="btn" onClick={() => run('ready')}>
                  {r.ready.includes(id) ? 'Ready ✓' : 'Mark ready'}
                </button>
              )}
              {host ? (
                <button
                  className="primary"
                  disabled={r.players.length < minimum || (online && r.ready.length !== r.players.length)}
                  onClick={() => run('start')}
                >
                  {r.players.length < minimum
                    ? 'Waiting for ' + (minimum - r.players.length) + ' more'
                    : 'Start game'}
                </button>
              ) : (
                <small>Waiting for {name(r.host)} to start.</small>
              )}
              <h3>Invite friends</h3>
              <div className="people-picker">
                {users
                  .filter((i) => !r.players.includes(i))
                  .map((i) => (
                    <button key={i} disabled={sent.includes(i)} onClick={() => run('invite', i)}>
                      <Avatar id={i} size={24} />
                      {name(i)}
                      {sent.includes(i) && <Check size={15} />}
                    </button>
                  ))}
              </div>
              {!users.length && (
                <Link className="purple" to="/friends?view=Add%20friend">
                  Find friends
                </Link>
              )}
            </>
          ) : done ? (
            <>
              <Trophy size={46} className="purple" />
              <h2>Round results</h2>
              <p>{r.result}</p>
              {host && (
                <button className="primary" onClick={() => run('start')}>
                  Play again
                </button>
              )}
            </>
          ) : online ? (
            <>
              <MonitorPlay size={36} />
              <h2>Everyone’s ready</h2>
              <p>
                Launch {r.title} on your device. Join your friends through the game’s multiplayer menu.
              </p>
              {live.some((x) => x.inside) ? (
                <button className="btn" onClick={() => patchCall({ mini: false })}>
                  Return to voice
                </button>
              ) : (
                <Link className="btn" to="/live">
                  Open Live Lounges
                </Link>
              )}
            </>
          ) : r.phase === 'cards' ? (
            <>
              <h3>{turn ? 'Your turn' : name(r.turn!) + ' to play'}</h3>
              <div className="row">
                <Card name={r.top!} />
                <button className="btn" disabled={!turn} onClick={() => run('draw')}>
                  Draw & pass
                </button>
              </div>
              <small>Match the colour or number. A timeout draws one card.</small>
              <h3>Your hand</h3>
              <div className="hand">
                {r.hand?.map((card, i) => (
                  <Card
                    key={i}
                    name={card}
                    disabled={!turn || !card.split(' ').some((x, n) => x === r.top!.split(' ')[n])}
                    onClick={() => run('play', undefined, i)}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <button className="private-role" onClick={() => show(!reveal)}>
                <BadgeHelp />
                <b>{reveal ? r.role : 'Reveal private role'}</b>
                <small>{reveal ? 'Tap to hide' : 'Only on your screen'}</small>
              </button>
              {r.result && <p>{r.result}</p>}
              {r.phase === 'vote' ? (
                <>
                  <h3>Vote privately</h3>
                  {!r.alive?.includes(id) ? (
                    <p>You are spectating.</p>
                  ) : r.voted.includes(id) ? (
                    <p>Vote recorded. Waiting for the group.</p>
                  ) : (
                    r.alive
                      .filter((x) => x !== id)
                      .map((i) => (
                        <button className="btn" key={i} onClick={() => run('vote', i)}>
                          Vote for {name(i)}
                        </button>
                      ))
                  )}
                  <small>{r.voted.length} votes received</small>
                </>
              ) : (
                <>
                  <h3>Discuss</h3>
                  <p>
                    {r.mode === 'Mafia'
                      ? 'One Mafia member is hiding. Vote them out before just two players remain.'
                      : 'Give one clue about your word. The Imposter has no word. Vote together to find them.'}
                  </p>
                </>
              )}
              {host && (
                <button className="primary" onClick={() => run('next')}>
                  {r.phase === 'discuss' ? 'Start voting' : 'Close vote'}
                </button>
              )}
            </>
          )}
          {host && !lobby && (
            <button className="btn" onClick={() => run('reset')}>
              Back to lobby
            </button>
          )}
        </section>
        <aside className="form roster">
          <h3>Players · {r.players.length}</h3>
          {r.players.map((i) => (
            <div className="row" key={i}>
              <Avatar id={local(i)} size={32} />
              <span className="ellipsis">
                <strong>{name(i)}</strong>
                <small>
                  {i === r.host ? 'Host' : 'Player'}
                  {i === id ? ' · You' : ''}
                  {r.ready.includes(i) ? ' · Ready' : ''}
                  {r.counts ? ' · ' + r.counts[i] + ' cards' : ''}
                </small>
              </span>
              {host && i !== id && lobby && (
                <IconBtn
                  icon={X}
                  className="ml-auto"
                  label={'Remove ' + name(i)}
                  onClick={() => run('kick', i)}
                />
              )}
            </div>
          ))}
          <button className="btn" onClick={() => run('leave')}>
            Leave room
          </button>
          {host && (
            <button className="danger" onClick={() => run('end')}>
              End room
            </button>
          )}
        </aside>
      </div>
    </section>
  )
}
