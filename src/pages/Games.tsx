import { useState, lazy, Suspense } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, Plus, RotateCcw, UserPlus } from 'lucide-react'
import { games } from '../data/catalog'
import { useData, set, copy, pop, user } from '../data/store'
import { Avatar, ThemeIcon, IconBtn, tileStyle } from '../components/ui'
import { Chat } from '../components/Chat'
const Play = lazy(() => import('../games/Play'))
export function Lobby() {
  const params = useParams(),
    id = Number(params.id),
    code = params.code,
    g = games[id],
    { matches, played, me } = useData()
  const room = matches.find((m) => m.code === code && m.game === id)
  const [playing, play] = useState(false),
    [round, reset] = useState(0),
    [ready, change] = useState(false)
  if (!g || (code && !room)) return <Navigate to="/games" replace />
  const target = '/games/' + id + (room ? '/' + room.code : '')
  return (
    <div className="page game-room">
      <div className="stage">
        <div className="row">
          <Link className="icon-btn" title="Back to games" to="/friends">
            <ArrowLeft size={18} />
          </Link>
          <h2>{g.name}</h2>
          <span className="flex-1" />
          <Link className="btn" to="/games?tab=Local">
            Phone games
          </Link>
        </div>
        {playing ? (
          <div className="playing">
            <Suspense fallback={<div className="skeleton" />}>
              <Play key={round} id={id} />
            </Suspense>
            <div className="row">
              <button className="btn" onClick={() => reset(round + 1)}>
                <RotateCcw size={14} />
                Restart
              </button>
              <button className="btn" onClick={() => play(false)}>
                Lobby
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="theme-tile lobby-cover" style={tileStyle('game' + id)}>
              <ThemeIcon cover={'game' + id} size={72} />
              <h2>{g.name}</h2>
              <span>{g.desc}</span>
            </div>
            <div className="panel form">
              <strong>On this device</strong>
              <button
                className="primary"
                onClick={() => {
                  set({ played: [id, ...played.filter((i) => i !== id)] })
                  change(true)
                  play(true)
                }}
              >
                Play locally
              </button>
              <small>{g.players} · Pass the device for shared turns.</small>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
