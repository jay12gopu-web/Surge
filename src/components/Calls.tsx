import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Gamepad2,
  Grid2X2,
  MonitorPlay,
  Pencil,
  Users,
  MessageCircle,
  PhoneOff,
  Minimize2,
  Maximize2,
  Mic,
  MicOff,
  MonitorUp,
  Video,
  VideoOff,
  Image,
  Smile,
  UserPlus,
  Copy,
  X,
  Lock,
  Globe2,
  Check,
  Volume2,
  VolumeX,
  Smartphone,
} from 'lucide-react'
import {
  useData,
  useUI,
  user,
  local,
  patchCall,
  toggleMic,
  deafen,
  act,
  toast,
  copy,
  pref,
} from '../data/store'
import { type Live, scene } from '../data/network'
import { socket } from '../data/wire'
import { Chat } from './Chat'
import { Board } from './Board'
import { Avatar, IconBtn, CountUp, cls } from './ui'
import { useMediaRoom, MediaTile, useSpeaking } from './RTC'
import { ScenePicker } from '../pages/Live'
import { WatchStage } from '../pages/Watch'
function Tile({
  uid,
  mic,
  cam,
  connected,
}: {
  uid: number
  mic?: MediaStreamTrack | null
  cam?: MediaStreamTrack | null
  connected: boolean
}) {
  const speaking = useSpeaking(mic),
    id = local(uid)
  return (
    <div className={cls('seat', speaking && 'talking', cam && true && 'filmed')}>
      {cam ? <MediaTile track={cam} /> : <Avatar id={id} size={62} />}
      <span>
        {cam && <Avatar id={id} size={20} />}
        {mic ? <Mic size={14} /> : <MicOff size={14} />} <b className="truncate">{user(id).name}</b>
        {!id ? ' (you)' : !connected ? ' · connecting' : ''}
      </span>
    </div>
  )
}
function Invitation({ r }: { r: Live }) {
  const { users, communities } = useData(),
    [sent, mark] = useState<number[]>([])
  const server = communities.find((s) => s.id === r.server)
  const ids = users.filter(
    (i) => !r.users.includes(i) && (!server || server.roles.some((x) => x.users.includes(i))),
  )
  return (
    <div className="form">
      {!server && (
        <button
          className="btn"
          onClick={() => copy(location.origin + location.pathname + '#/live/' + r.id + '/' + r.access)}
        >
          <Copy size={15} />
          Copy invite link
        </button>
      )}
      {ids.map((i) => (
        <button
          key={i}
          className="row"
          disabled={sent.includes(i)}
          onClick={() =>
            act('lounge', { action: 'invite', id: r.id, to: i }, () => mark((s) => [...s, i]))
          }
        >
          <Avatar id={i} size={31} status />
          {user(i).name}
          <span className="ml-auto purple">{sent.includes(i) ? 'Sent' : 'Invite'}</span>
        </button>
      ))}
      {!ids.length && (
        <small>
          {server
            ? 'Only server members can join this call.'
            : 'Share your private link or add friends to invite them directly.'}
        </small>
      )}
    </div>
  )
}
function Room({ r }: { r: Live }) {
  const { id, prefs: p } = useData(),
    call = useUI((s) => s.call)!,
    nav = useNavigate()
  const [menu, view] = useState(''),
    [chat, open] = useState(false),
    [stage, setStage] = useState(''),
    [reaction, show] = useState('')
  const [title, rename] = useState(r.name),
    [publicRoom, change] = useState(r.public)
  const rtc = useMediaRoom(r, !!call.video),
    host = r.host === id
  const others = r.users.filter((i) => i !== id)
  const share = r.share ? rtc.track(r.share, 2) : null
  const end = () =>
    act('lounge', { id: r.id, action: 'disconnect' }, () => {
      if (p.mic) pref({ mic: false })
    })
  const off = !p.mic || p.deaf
  function menuToggle(value: string) {
    view(menu === value ? '' : value)
  }
  function broadcast(kind: string, value: unknown) {
    for (const to of others) socket.emit('signal', { kind, value, to, room: r.id })
  }
  const reactions = ['💜', '😂', '👏', '🔥', '😮', '👍']
  useEffect(() => {
    const listen = (e: { room: string; kind: string; value: string; from: number }) => {
      if (e.room === r.id && e.kind === 'reaction' && reactions.includes(e.value))
        show(user(e.from).name + ' ' + e.value)
    }
    socket.on('signal', listen)
    return () => {
      socket.off('signal', listen)
    }
  }, [r.id])
  useEffect(() => {
    if (!reaction) return
    const t = setTimeout(() => show(''), 2200)
    return () => clearTimeout(t)
  }, [reaction])
  useEffect(() => {
    if (r.watch) setStage('watch')
    else setStage((v) => (v === 'watch' ? '' : v))
  }, [r.watch?.url])
  useEffect(() => {
    if (r.share) setStage('share')
    else setStage((v) => (v === 'share' ? '' : v))
  }, [r.share])
  const toggleCam = () =>
    p.camera === 'Initials only'
      ? toast('Enable camera access in Settings.')
      : patchCall({ video: !call.video })
  function activity(key: string) {
    view('')
    if (key === 'online' || key === 'local') {
      patchCall({ mini: true })
      nav(key === 'online' ? '/games' : '/games?tab=Local')
      return
    }
    if (key === 'share' && !r.share) {
      void rtc.screen()
      return
    }
    setStage(key)
  }
  const audio = (
    <div className="remote-audio">
      {others.map((i) => {
        const track = rtc.track(i, 0)
        return track ? (
          <MediaTile voice key={i} track={track} muted={p.deaf} volume={p.volume / 100} />
        ) : null
      })}
    </div>
  )
  const mic = (
    <IconBtn
      icon={off ? MicOff : Mic}
      label={off ? 'Unmute microphone' : 'Mute microphone'}
      onClick={toggleMic}
      className={off ? '' : 'active'}
    />
  )
  const hangup = <IconBtn label="Disconnect call" icon={PhoneOff} className="end-call" onClick={end} />
  return (
    <>
      {audio}
      {call.mini ? (
        <div className="mini-call">
          <button className="ellipsis text-left flex-1" onClick={() => patchCall({ mini: false })}>
            <strong>{r.name}</strong>
            <small>
              <CountUp from={r.started} /> · {r.users.length} here
            </small>
          </button>
          {mic}
          <IconBtn label="Expand call" icon={Maximize2} onClick={() => patchCall({ mini: false })} />
          {hangup}
        </div>
      ) : (
        <div
          className="call live-call"
          style={{
            backgroundImage: 'linear-gradient(180deg,#060616bd,#09071955,#060515df),' + scene(r.scene),
          }}
        >
          <header className="call-head row">
            <div className="ellipsis flex-1">
              <h2>{r.name}</h2>
              <small className="row">
                {r.public ? <Globe2 size={13} /> : <Lock size={13} />} {r.users.length} here ·{' '}
                <CountUp from={r.started} />
              </small>
            </div>
            {host && (
              <IconBtn label="Lounge settings" icon={Image} onClick={() => menuToggle('Settings')} />
            )}
            <button
              className="btn shade"
              aria-label="Invite friends"
              onClick={() => menuToggle('Invite friends')}
            >
              <UserPlus size={17} />
              <span>Invite friends</span>
            </button>
            <IconBtn label="Minimise" icon={Minimize2} onClick={() => patchCall({ mini: true })} />
          </header>
          {rtc.error && (
            <button className="call-error" onClick={rtc.clear}>
              {rtc.error} ×
            </button>
          )}
          <div className="call-body">
            <main className="stage-area hide-scroll">
              {stage && (
                <div className="stage-wrap">
                  <div className="split">
                    <strong>
                      {stage === 'watch'
                        ? 'Watch Together'
                        : stage === 'board'
                          ? 'Whiteboard'
                          : 'Screen Share'}
                    </strong>
                    <IconBtn label="Show participants" icon={X} onClick={() => setStage('')} />
                  </div>
                  {stage === 'watch' ? (
                    <WatchStage room={r} />
                  ) : stage === 'board' ? (
                    <Board room={r.id} publish={(v) => broadcast('board', v)} />
                  ) : share ? (
                    <MediaTile track={share} />
                  ) : (
                    <p>Connecting to shared screen…</p>
                  )}
                </div>
              )}
              <div className={cls('seats', !!stage && 'strip')}>
                {r.users.map((i) => (
                  <Tile
                    uid={i}
                    key={i}
                    mic={rtc.track(i, 0)}
                    cam={rtc.track(i, 1)}
                    connected={!!rtc.connected(i)}
                  />
                ))}
              </div>
              {!stage && r.watch && (
                <button className="btn shade mx-auto" onClick={() => setStage('watch')}>
                  Return to watch party
                </button>
              )}
              {r.share && (
                <button
                  className="btn shade mx-auto"
                  onClick={() => (r.share === id ? rtc.screen() : setStage('share'))}
                >
                  {r.share === id ? 'Stop sharing' : 'View screen share'}
                </button>
              )}
              {reaction && (
                <span className="live-reaction" role="status">
                  {reaction}
                </span>
              )}
            </main>
            {chat && (
              <aside className="call-chat">
                <div className="split">
                  <strong>Call chat</strong>
                  <IconBtn label="Close chat" icon={X} onClick={() => open(false)} />
                </div>
                {r.community && (
                  <button
                    className="open-channel row"
                    onClick={() => {
                      patchCall({ mini: true })
                      nav('/lounge/' + r.id + '/chat')
                    }}
                  >
                    <MessageCircle size={15} />
                    Open #general
                  </button>
                )}
                <Chat channel={'room:' + r.id} small title="This call only" />
              </aside>
            )}
          </div>
          {menu && (
            <div className="call-pop form">
              <div className="split">
                <h3>{menu}</h3>
                <IconBtn label="Close menu" icon={X} onClick={() => view('')} />
              </div>
              {menu === 'Activities' ? (
                <div className="activity-menu">
                  <button onClick={() => activity('watch')}>
                    <MonitorPlay />
                    Watch Together
                  </button>
                  <button onClick={() => activity('online')}>
                    <Gamepad2 />
                    Online Games
                  </button>
                  <button onClick={() => activity('local')}>
                    <Smartphone />
                    Local Games
                  </button>
                  <button onClick={() => activity('share')}>
                    <MonitorUp />
                    Screen Share
                  </button>
                  <button onClick={() => activity('board')}>
                    <Pencil />
                    Whiteboard
                  </button>
                  <button onClick={() => activity('')}>
                    <Users />
                    Participants
                  </button>
                </div>
              ) : menu === 'Invite friends' ? (
                <Invitation r={r} />
              ) : menu === 'Settings' ? (
                <>
                  {(r.voice || r.community?.owner === 0) && (
                    <>
                      <input
                        className="field"
                        aria-label="Lounge name"
                        value={title}
                        onChange={(e) => rename(e.target.value)}
                        maxLength={48}
                      />
                      {!r.server && (
                        <label>
                          <input
                            type="checkbox"
                            checked={publicRoom}
                            onChange={(e) => change(e.target.checked)}
                          />{' '}
                          Public lounge
                        </label>
                      )}
                    </>
                  )}
                  <ScenePicker
                    value={r.scene}
                    onChange={(scene) => act('lounge', { id: r.id, action: 'scene', scene })}
                  />
                  {(r.voice || r.community?.owner === 0) && (
                    <button
                      className="primary"
                      onClick={() =>
                        act(
                          'lounge',
                          { action: 'rename', id: r.id, name: title, public: publicRoom },
                          () => view(''),
                        )
                      }
                    >
                      Save settings
                    </button>
                  )}
                  <button className="danger" onClick={() => act('lounge', { action: 'end', id: r.id })}>
                    End call for everyone
                  </button>
                </>
              ) : (
                <div className="emoji-row">
                  {reactions.map((e) => (
                    <button
                      key={e}
                      onClick={() => {
                        show(user(0).name + ' ' + e)
                        broadcast('reaction', e)
                        view('')
                      }}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <footer className="call-controls">
            {mic}
            <IconBtn
              icon={call.video ? Video : VideoOff}
              label={call.video ? 'Turn off camera' : 'Turn on camera'}
              onClick={toggleCam}
              className={call.video ? 'active' : ''}
            />
            <IconBtn
              icon={p.deaf ? VolumeX : Volume2}
              label={p.deaf ? 'Undeafen' : 'Deafen'}
              onClick={deafen}
            />
            <button className="primary" aria-label="Activities" onClick={() => menuToggle('Activities')}>
              <Grid2X2 size={17} />
              <span>Activities</span>
            </button>
            <IconBtn icon={Smile} label="Live reactions" onClick={() => menuToggle('Reactions')} />
            <IconBtn
              icon={MessageCircle}
              className={chat ? 'active' : ''}
              label="Toggle chat"
              onClick={() => open(!chat)}
            />
            {hangup}
          </footer>
        </div>
      )}
    </>
  )
}
export function Calls() {
  const r = useData((s) => s.live.find((v) => v.inside)),
    c = useUI((s) => s.call)
  return r && c ? <Room key={r.id} r={r} /> : null
}
