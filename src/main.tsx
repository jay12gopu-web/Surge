import { useEffect, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { MotionConfig, motion } from 'framer-motion'
import '@fontsource-variable/inter/index.css'
import '@fontsource/space-grotesk/latin-700.css'
import './styles/base.css'
import './styles/home.css'
import './styles/experience.css'
import './styles/responsive.css'
import { data, useData, useUI, ui, close, pop, toggleMic, patchCall } from './data/store'
import { Shell } from './components/Shell'
import { Dialogs } from './components/Dialogs'
import { Calls } from './components/Calls'
import { Messages } from './components/Chat'
import { Friends } from './pages/Friends'
import { Shock } from './pages/Shock'
import './styles/quiet.css'
import { boot } from './data/store'
import { Lounges, JoinServer, Discover } from './pages/Live'
import { WatchTogether } from './pages/Watch'
import { Library, GameRoom } from './pages/Library'
import { PhaseTwo } from './pages/PhaseTwo'
import './styles/pitch.css'
import './styles/profile.css'
import { Profile } from './pages/Social'
import { Auth, Settings } from './pages/Settings'
import { Lobby } from './pages/Games'
import { ServerPage } from './pages/Servers'
function App() {
  const { prefs: p, authed, connection } = useData(),
    location = useLocation()
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = p.theme
    root.classList.toggle('compact', p.compact)
    root.classList.toggle('no-motion', !p.motion)
    root.classList.toggle('contrast', p.contrast)
    root.classList.toggle('large', p.large)
  }, [p])
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      const state = useUI.getState()
      if (e.key === 'Escape') {
        if (state.pop) close()
        else if (state.drawer || state.mobileActivity) ui({ drawer: false, mobileActivity: false })
        else if (state.call) patchCall({ mini: true })
      }
      if (!data().authed || !(e.ctrlKey || e.metaKey)) return
      if (e.key.toLowerCase() === data().prefs.searchKey) {
        e.preventDefault()
        if (state.pop?.kind === 'search') close()
        else {
          if (state.call) patchCall({ mini: true })
          pop('search')
        }
      }
      if (e.key.toLowerCase() === data().prefs.muteKey) {
        e.preventDefault()
        toggleMic()
      }
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  }, [])
  const route = location.pathname.slice(1)
  if (!authed && connection)
    return (
      <div className="loading-stage">
        <img src="./surge.png" alt="Surge" width={56} />
        {connection}
        <button className="btn" onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    )
  if (route === 'login' || route === 'register' || route === 'forgot')
    return <Auth key={route} mode={route} />
  if (!authed) return <Auth mode="login" />
  return (
    <MotionConfig reducedMotion={p.motion ? 'user' : 'always'}>
      {connection && <div className="reconnect">{connection}</div>}
      <Shell>
        <motion.div
          className="route"
          initial={p.motion ? { opacity: 0.55, y: 3 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          key={location.pathname}
        >
          <Routes>
            <Route path="/" element={<Navigate to="/live" replace />} />
            <Route path="/friends" element={<Friends />} />
            <Route path="/live/:id?/:access?" element={<Lounges />} />
            <Route path="/discover" element={<Discover />} />
            <Route path="/watch" element={<WatchTogether />} />
            <Route path="/games" element={<Library />} />
            <Route path="/games/room/:code" element={<GameRoom />} />
            <Route path="/invite/:id/:access" element={<JoinServer />} />
            <Route path="/study" element={<PhaseTwo />} />
            <Route path="/connect" element={<PhaseTwo connect />} />
            <Route path="/shock" element={<Shock />} />
            <Route path="/messages/:id?" element={<Messages />} />
            <Route path="/lounge/:id/:channel?" element={<ServerPage />} />
            <Route
              path="/server/:id/:channel?"
              element={<Navigate to={location.pathname.replace('/server/', '/lounge/')} replace />}
            />
            <Route path="/games/:id/:code?" element={<Lobby />} />
            <Route path="/profile/:id" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </Shell>
      <Calls />
      <Dialogs />
    </MotionConfig>
  )
}
void boot()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
