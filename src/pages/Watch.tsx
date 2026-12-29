import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Clapperboard,
  MonitorPlay,
  Play,
  Maximize2,
  Users,
  ChevronRight,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useData, act, enterLive, offset, patchCall, toast, user, local } from '../data/store'
import { type Live, type Watch } from '../data/network'
import { FormField, Avatar } from '../components/ui'
import { RoomList } from './Live'
const services = ['YouTube', 'Netflix', 'FanCode']
export function PartyForm({ room }: { room?: Live }) {
  const [service, pick] = useState('YouTube'),
    [url, input] = useState(''),
    [name, rename] = useState('')
  return (
    <form
      className="form party-input"
      onSubmit={(e) => {
        e.preventDefault()
        enterLive(
          room
            ? { id: room.id, action: 'watch', service, url }
            : { action: 'create', name: name.trim() || service + ' night', scene: 'city', service, url },
        )
      }}
    >
      <div className="services">
        {services.map((v, i) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === service}
            onClick={() => {
              pick(v)
              input('')
            }}
          >
            <span className={'brand-service service' + i}>
              {i === 0 ? <Play fill="white" size={17} /> : v[0]}
            </span>
            {v}
          </button>
        ))}
      </div>
      {!room && (
        <FormField label="Party name">
          <input
            className="field"
            maxLength={48}
            placeholder={service + ' night'}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </FormField>
      )}
      <FormField label="Video link">
        <input
          className="field"
          required
          type="url"
          value={url}
          placeholder={'Paste a ' + service + ' URL'}
          onChange={(e) => input(e.target.value)}
        />
      </FormField>
      <small>
        {service === 'YouTube'
          ? 'The host controls playback for embeddable YouTube videos. Each guest starts their own player.'
          : 'External viewing only. Everyone opens ' +
            service +
            ' with their own account and controls playback separately.'}
      </small>
      <button className="primary">
        <MonitorPlay size={18} />
        {room ? 'Start watching' : 'Create watch party'}
      </button>
    </form>
  )
}
export function WatchTogether() {
  const { live, id } = useData(),
    r = live.find((v) => v.inside),
    joined = live.filter((v) => v.inside || v.member)
  return (
    <section className="page hub">
      <div className="watch-layout">
        <div>
          <div className="eyebrow">
            <Clapperboard size={17} />
            WATCH TOGETHER
          </div>
          <h1>Movie night, together.</h1>
          {r && (
            <div className="split mb-4">
              <span>In {r.name}</span>
              <button className="btn" onClick={() => patchCall({ mini: false })}>
                Return to lounge
              </button>
            </div>
          )}
          {r && r.host !== id ? (
            <p>Only the host can start a watch party. You can still chat and react in your lounge.</p>
          ) : (
            <PartyForm room={r} />
          )}
        </div>
        <div className="watch-poster">
          <div>
            <MonitorPlay size={33} />
            <h2>Stay on the call</h2>
            <p>Invite friends, react live and keep chat beside the player.</p>
          </div>
        </div>
      </div>
      <div className="section-line">
        <h2>Your lounges</h2>
        <Link to="/live" className="purple row">
          Browse <ChevronRight size={16} />
        </Link>
      </div>
      {joined.length ? (
        <RoomList rooms={joined} />
      ) : (
        <p className="muted">Create a party above to get a private invite link.</p>
      )}
    </section>
  )
}
let ready: Promise<any> | undefined
function youtube() {
  if (!ready)
    ready = new Promise((resolve, reject) => {
      const w = window as any
      if (w.YT?.Player) return resolve(w.YT)
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.onerror = () => reject(Error('YouTube is unavailable.'))
      w.onYouTubeIframeAPIReady = () => resolve(w.YT)
      document.head.append(script)
    })
  return ready
}
function Player({ watch, room, host }: { watch: Watch; room: string; host: boolean }) {
  const root = useRef<HTMLDivElement>(null),
    latest = useRef(watch)
  latest.current = watch
  const [failed, fail] = useState(false),
    [enabled, enable] = useState(false)
  const [hint, setHint] = useState('Loading YouTube…')
  useEffect(() => {
    if (!enabled) return
    let disposed = false,
      player: any,
      interval = 0,
      last = -1,
      was = false,
      lastPush = 0
    const target = document.createElement('div')
    root.current!.replaceChildren(target)
    const timer = setTimeout(() => {
      if (!disposed && !player?.getPlayerState) fail(true)
    }, 15000)
    function tick() {
      if (disposed || !player?.getCurrentTime) return
      const w = latest.current,
        now = Date.now(),
        pos = player.getCurrentTime(),
        state = player.getPlayerState()
      if (!Number.isFinite(pos)) return
      const playing = state === 1
      if (host) {
        if (![0, 1, 2].includes(state)) return
        if (playing !== was || Math.abs(last - pos) > 1.6 || (playing && now - lastPush > 6000)) {
          void act('lounge', { id: room, action: 'sync', position: pos, playing })
          lastPush = now
          was = playing
        }
        last = pos
      } else if (w.at !== last || (w.playing && now - lastPush > 4000)) {
        const goal = Math.max(0, w.position + (w.playing ? (now + offset - w.at) / 1000 : 0))
        if (Math.abs(goal - pos) > 1.4) player.seekTo(goal, true)
        if (w.playing && !playing) player.playVideo()
        else if (!w.playing && state === 1) player.pauseVideo()
        last = w.at
        lastPush = now
      }
    }
    youtube()
      .then((YT) => {
        if (disposed) return
        player = new YT.Player(target, {
          width: '100%',
          height: '100%',
          videoId: watch.video,
          playerVars: { origin: location.origin, playsinline: 1, controls: 1 },
          events: {
            onReady: () => {
              setHint(
                host
                  ? 'Use YouTube controls to sync playback.'
                  : 'Following the host. Press play if prompted.',
              )
              interval = window.setInterval(tick, 450)
              tick()
            },
            onError: () => fail(true),
            onAutoplayBlocked: () => setHint('Press play in YouTube to enable playback.'),
          },
        })
      })
      .catch(() => fail(true))
    return () => {
      disposed = true
      clearInterval(interval)
      clearTimeout(timer)
      player?.destroy?.()
    }
  }, [enabled, watch.video, host])
  return (
    <div className="sync-player">
      {failed ? (
        <p>Embedding unavailable. Open this video on YouTube instead.</p>
      ) : !enabled ? (
        <button className="primary" onClick={() => enable(true)}>
          <Play size={17} />
          Load YouTube player
        </button>
      ) : (
        <>
          <div className="iframe-wrap" ref={root} />
          <small>{hint}</small>
        </>
      )}
    </div>
  )
}
export function WatchStage({ room: r }: { room: Live }) {
  const host = useData((s) => s.id === r.host),
    w = r.watch
  const ref = useRef<HTMLDivElement>(null)
  if (!w) return host ? <PartyForm room={r} /> : <p>Waiting for the host to choose a video.</p>
  return (
    <div ref={ref} className="watch-stage">
      <div className="split">
        <strong className="row min-w-0">
          <Avatar id={local(r.host)} size={24} />
          <span className="truncate">
            {w.provider} · {user(local(r.host)).name} hosts
          </span>
        </strong>
        <button
          className="icon-btn"
          aria-label="Fullscreen"
          onClick={async () => {
            try {
              document.fullscreenElement
                ? await document.exitFullscreen()
                : await ref.current!.requestFullscreen()
            } catch {
              toast('Fullscreen unavailable.')
            }
          }}
        >
          <Maximize2 size={18} />
        </button>
      </div>
      {w.video ? (
        <Player key={w.video} watch={w} room={r.id} host={host} />
      ) : (
        <p>
          Everyone signs in to {w.provider} separately. Count down together over voice. Playback is
          independent.
        </p>
      )}
      <div className="split">
        <a target="_blank" rel="noopener noreferrer" className="row purple" href={w.url}>
          Open {w.provider}
          <ArrowUpRight size={15} />
        </a>
        {host && (
          <button className="btn" onClick={() => act('lounge', { action: 'stop', id: r.id })}>
            End watch party
          </button>
        )}
      </div>
    </div>
  )
}
