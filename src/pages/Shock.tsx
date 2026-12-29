import { useEffect, useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  ChevronRight,
  CirclePlay,
  CloudUpload,
  MessageSquareText,
  Palette,
  Rocket,
  SmilePlus,
  Zap,
} from 'lucide-react'
import { useData, pref, toast, updatePerks, act, pop } from '../data/store'
import {
  standardThemes,
  premiumThemes,
  planDate,
  price,
  type Cycle,
  type Membership,
} from '../data/shock'
import { Avatar, FormField, Switch, Tabs, ThemePicker } from '../components/ui'

function Personalise() {
  const { perks, me, prefs, servers, joined } = useData()
  const [lounge, choose] = useState(joined[0] || '')
  const rooms = joined.map((id) => servers.find((s) => s.id === id)!).filter(Boolean)
  return (
    <section className="shock-prefs form">
      <div className="row">
        <Avatar id={0} size={50} status />
        <strong className={perks.styledName ? 'shock-name' : ''}>{me.name}</strong>
        <Zap className="purple" size={16} fill="currentColor" />
        <Link to="/profile/0" className="btn ml-auto">
          Profile
          <ChevronRight size={15} />
        </Link>
      </div>
      <Switch
        label="Animated avatar ring"
        on={perks.ring}
        toggle={() => updatePerks({ ring: !perks.ring })}
      />
      <Switch
        label="Gradient display name"
        on={perks.styledName}
        toggle={() => updatePerks({ styledName: !perks.styledName })}
      />
      <FormField label="App theme">
        <select
          className="field"
          aria-label="App theme"
          value={prefs.theme}
          onChange={(e) => pref({ theme: e.target.value })}
        >
          {[...standardThemes, ...premiumThemes].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </FormField>
      {!!rooms.length && (
        <div className="split">
          <FormField label="Lounge">
            <select
              className="field"
              aria-label="Lounge"
              value={lounge}
              onChange={(e) => choose(e.target.value)}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Lounge nickname">
            <input
              className="field"
              aria-label="Lounge nickname"
              placeholder={me.name}
              maxLength={28}
              value={perks.nicknames[lounge] || ''}
              onChange={(e) =>
                updatePerks({ nicknames: { ...perks.nicknames, [lounge]: e.target.value } })
              }
            />
          </FormField>
        </div>
      )}
      <FormField label="Screen share quality">
        <select
          className="field"
          value={perks.quality}
          onChange={(e) => updatePerks({ quality: e.target.value as typeof perks.quality })}
        >
          <option>720p</option>
          <option>1080p</option>
          <option>4K</option>
        </select>
      </FormField>
      <div className="form-field">
        Custom profile banner
        <ScenePicker value={perks.banner || ''} onChange={(banner) => updatePerks({ banner })} />
        <div className="split flex-wrap">
          <button className="purple" onClick={() => pop('edit')}>
            {me.coverImage ? 'Manage uploaded banner' : 'Upload a custom banner'}
          </button>
          {perks.banner && (
            <button className="purple" onClick={() => updatePerks({ banner: '' })}>
              {me.coverImage ? 'Use uploaded banner' : 'Use profile theme'}
            </button>
          )}
        </div>
      </div>
      <div className="form-field">
        Default lounge backdrop
        <ScenePicker value={perks.background} onChange={(background) => updatePerks({ background })} />
        {perks.background && (
          <button className="purple text-left" onClick={() => updatePerks({ background: '' })}>
            Use lounge default
          </button>
        )}
      </div>
      <small>Changes save to your account.</small>
    </section>
  )
}
function Boosts() {
  const { servers, joined, perks } = useData()
  const active = perks.boosts.filter((id) => joined.includes(id))
  const [choice, pick] = useState('')
  const eligible = joined
    .map((id) => servers.find((s) => s.id === id)!)
    .filter((r) => r && !active.includes(r.id))
  return (
    <section className="shock-prefs form">
      <h3>{2 - active.length} of 2 boosts available</h3>
      <p>
        Boost a server to give it a badge and 50 MB uploads for members. Remove a boost to use it
        elsewhere.
      </p>
      {active.map((id) => (
        <div className="row" key={id}>
          <Rocket className="purple" size={18} />
          <Link className="truncate" to={'/lounge/' + id + '/chat'}>
            {servers.find((r) => r.id === id)?.name}
          </Link>
          <button
            className="btn ml-auto"
            onClick={() => {
              updatePerks({ boosts: active.filter((n) => n !== id) })
              toast('Boost returned')
            }}
          >
            Remove boost
          </button>
        </div>
      ))}
      {active.length < 2 &&
        (eligible.length ? (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              if (eligible.some((r) => r.id === choice)) {
                updatePerks({ boosts: [...active, choice] })
                pick('')
                toast('Lounge boosted')
              }
            }}
          >
            <select
              className="field"
              aria-label="Choose a lounge to boost"
              value={choice}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">Choose a lounge</option>
              {eligible.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button className="primary" disabled={!choice}>
              <Rocket size={16} />
              Boost
            </button>
          </form>
        ) : (
          <small>Join another server to use your next boost.</small>
        ))}
    </section>
  )
}
import { api } from '../data/wire'
import { ScenePicker } from './Live'
import { ChartColumn, Image, Film, Sparkles } from 'lucide-react'
function Benefits() {
  const cloud = useData((s) => s.integrations.cloud)
  return (
    <section className="comparison">
      <article>
        <h2>Free</h2>
        <small>Always included</small>
        {['Messaging', 'Group chats', 'Servers', 'Voice lounges', 'Friends, profiles and reactions'].map(
          (x) => (
            <p key={x}>
              <Check />
              {x}
            </p>
          ),
        )}
      </article>
      <article>
        <h2 className="purple">Surge Shock</h2>
        <small>Everything in Free, plus</small>
        {[
          'HD gaming highlights',
          'Cloud backups',
          'Exclusive profile styles',
          'Animated profile decorations',
          'Custom profile banners',
          'Match analysis',
        ].map((x, i) => (
          <p key={x}>
            <Zap />
            {x}
            {i === 1 && !cloud && <span className="soon">Setup needed</span>}
          </p>
        ))}
      </article>
    </section>
  )
}
function Studio() {
  const { scores, integrations, guest } = useData()
  async function backup(action: string) {
    try {
      const response = await api('backup', { action })
      if (response.saved) return toast('Cloud backup saved.')
      const a = document.createElement('a')
      a.download = 'Surge-backup.json'
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(response.backup)], { type: 'application/json' }),
      )
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    } catch (e) {
      toast((e as Error).message)
    }
  }
  const recorder = useRef<MediaRecorder | null>(null)
  const [recording, show] = useState(false)
  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((t) => t.stop())
    },
    [],
  )
  async function record() {
    if (recording) {
      recorder.current?.stop()
      return
    }
    let stream
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { height: { ideal: 1080 } },
        audio: false,
      })
      const rec = (recorder.current = new MediaRecorder(stream))
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop())
        show(false)
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }))
        a.download = 'surge-highlight.' + (rec.mimeType.includes('mp4') ? 'mp4' : 'webm')
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      }
      rec.start()
      show(true)
      setTimeout(() => {
        if (rec.state === 'recording') rec.stop()
      }, 60000)
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      toast('Screen capture unavailable or cancelled.')
    }
  }
  const wins = scores.filter((v) => v.won).length
  return (
    <div className="shock-prefs form">
      <h3 className="row">
        <Film /> HD gaming highlights
      </h3>
      <small>
        Capture up to 60 seconds of your own gameplay without audio. Resolution depends on your display.
      </small>
      <button className="btn" onClick={record}>
        {recording ? 'Stop and save' : 'Record highlight'}
      </button>
      <h3 className="row">
        <CloudUpload />
        Cloud backups
      </h3>
      {integrations.cloud && !guest ? (
        <>
          <small>
            Save your profile, preferences, library and recent results. Messages and media are excluded.
            Saving replaces your last backup.
          </small>
          <div className="row">
            <button className="btn" onClick={() => backup('save')}>
              Back up
            </button>
            <button className="btn" onClick={() => backup('load')}>
              Download backup
            </button>
          </div>
        </>
      ) : (
        <small>Needs a saved account and configured private storage.</small>
      )}
      <h3 className="row">
        <ChartColumn />
        Match analysis
      </h3>
      {scores.length ? (
        <p>
          {wins} wins from {scores.length} recent rounds · {Math.round((wins / scores.length) * 100)}% win
          rate
        </p>
      ) : (
        <small>Finish a phone game to see your win rate.</small>
      )}
      {[...new Set(scores.map((s) => s.title))].map((t) => (
        <small key={t}>
          {t} · {scores.filter((s) => s.title === t && s.won).length} /{' '}
          {scores.filter((s) => s.title === t).length} wins
        </small>
      ))}
    </div>
  )
}
export function Shock() {
  const { membership: m, integrations, guest, billing } = useData()
  const [tab, select] = useState('Benefits'),
    [review, ask] = useState(false),
    [busy, wait] = useState(false)
  async function checkout(action: string) {
    wait(true)
    try {
      const result = await api('billing', { action })
      if (result.link && action === 'start') location.assign(result.link)
      else toast('Subscription status · ' + result.status)
      ask(false)
    } catch (e) {
      toast((e as Error).message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (billing && integrations.billing && !guest) void checkout('refresh')
  }, [])
  return (
    <section className="page shock-page">
      <div className="shock-banner metal">
        <div className="shock-lead">
          <div className="eyebrow">SURGE PREMIUM</div>
          <h2>Surge Shock</h2>
          <p>Make every match and every profile yours.</p>
        </div>
        <img src="./surge.png" alt="" />
      </div>
      <section className="plan-bar">
        <div className="price">
          <strong>{price.monthly}</strong>
          <small> / month</small>
        </div>
        {m ? (
          <strong>
            {m.preview ? 'Free preview' : m.renewal ? 'Renews' : 'Ends'} · {planDate(m.periodEnd)}
          </strong>
        ) : integrations.billing ? (
          guest ? (
            <Link className="btn" to="/register">
              Save account to upgrade
            </Link>
          ) : (
            <button className="primary" disabled={busy} onClick={() => ask(true)}>
              Upgrade to Shock
            </button>
          )
        ) : integrations.preview ? (
          <button
            className="primary"
            onClick={() => act('preview', { start: true }, () => select('My perks'))}
          >
            Try Shock free
          </button>
        ) : (
          <small>Checkout unavailable</small>
        )}
      </section>
      {review && (
        <div className="panel form">
          <p>
            {m
              ? 'Cancel renewal at the end of this period?'
              : '₹299 per month. Review recurring billing in Razorpay before authorising.'}
          </p>
          <div className="row">
            <button className="btn" onClick={() => ask(false)}>
              Back
            </button>
            <button className="primary" disabled={busy} onClick={() => checkout(m ? 'cancel' : 'start')}>
              {m ? 'Confirm cancellation' : 'Continue to Razorpay'}
            </button>
          </div>
        </div>
      )}
      {!integrations.billing && (
        <small className="billing-note">
          {integrations.preview
            ? '30-day feature preview. No payment or automatic renewal.'
            : 'Billing is not configured. No charges are made.'}
        </small>
      )}
      {m && (
        <div className="tab-rail">
          <Tabs
            value={tab}
            options={['Benefits', 'My perks', 'Studio', 'Boosts', 'Manage plan']}
            onChange={select}
          />
        </div>
      )}
      {!m || tab === 'Benefits' ? (
        <Benefits />
      ) : tab === 'My perks' ? (
        <Personalise />
      ) : tab === 'Boosts' ? (
        <Boosts />
      ) : tab === 'Studio' ? (
        <Studio />
      ) : (
        <div className="form shock-prefs">
          <h3>Manage Surge Shock</h3>
          <p>₹299 per month</p>
          {m.preview ? (
            <button
              className="btn"
              onClick={() => act('preview', { start: false }, () => select('Benefits'))}
            >
              End preview
            </button>
          ) : m.renewal ? (
            <button className="btn" onClick={() => ask(true)}>
              Cancel renewal
            </button>
          ) : (
            <small>Access ends on {planDate(m.periodEnd)}.</small>
          )}
        </div>
      )}
    </section>
  )
}
