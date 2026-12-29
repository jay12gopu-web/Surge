import { useState, useRef, type CSSProperties } from 'react'
import { Link, useParams, Navigate } from 'react-router-dom'
import {
  ChevronRight,
  Users,
  UserPlus,
  Star,
  MessageCircle,
  Compass,
  Camera,
  Upload,
  ImagePlus,
  Copy,
  Link2,
  Check,
  X,
  Phone,
  Pencil,
  UserMinus,
} from 'lucide-react'
import { people, initials } from '../data/catalog'
import { api } from '../data/wire'
import {
  PictureCrop,
  formats,
  readPicture,
  type SelectedPicture,
  type PictureKind,
} from '../components/PictureCrop'
import {
  useData,
  pop,
  close,
  phone,
  user,
  block,
  friendship,
  toast,
  act,
  favorite,
  copy,
  local,
} from '../data/store'
import {
  Avatar,
  IconBtn,
  Section,
  FormField,
  ThemePicker,
  ServerMark,
  cls,
  tileStyle,
  useDM,
} from '../components/ui'
import { Zap } from 'lucide-react'
import { scene } from '../data/network'
import { route } from './Servers'
export function Profile({ compact = false, person }: { compact?: boolean; person?: number }) {
  const { id } = useParams(),
    who = local(person ?? Number(id)),
    p = user(who),
    { users, favorites, blocked, communities, membership, perks, requests, sent } = useData(),
    dm = useDM()
  if (!people[who]) return <Navigate to="/friends" replace />
  const friend = users.includes(who),
    hidden = blocked.includes(who)
  const mutual = p.mutual || []
  const common = communities.filter((s) => !who || s.roles.some((r) => r.users.includes(who)))
  const cover = p.custom ? scene(p.custom) : p.coverImage ? 'url("' + p.coverImage + '")' : undefined
  return (
    <div className={cls('profile', compact ? 'mini-profile' : 'page')}>
      <div
        className={cls('profile-band theme-tile', !!cover && 'has-image')}
        style={
          cover
            ? { backgroundImage: cover, backgroundSize: 'cover', backgroundPosition: 'center' }
            : tileStyle(p.banner)
        }
      ></div>
      <div className="profile-body">
        <div className="split">
          {who === 0 ? (
            <button
              type="button"
              className="profile-photo-link"
              aria-label="Edit profile picture"
              title="Edit profile picture"
              onClick={() => pop('edit')}
            >
              <Avatar id={0} size={compact ? 64 : 96} status />
              <span className="profile-camera">
                <Camera size={14} />
              </span>
            </button>
          ) : (
            <Avatar id={who} size={compact ? 64 : 96} status />
          )}
          {who === 0 ? (
            <div className="row">
              <IconBtn
                icon={Link2}
                label="Copy profile link"
                onClick={() => copy(location.href.split('#')[0] + '#/profile/' + useData.getState().id)}
              />
              <button className="btn" onClick={() => pop('edit')}>
                <Pencil size={15} />
                Edit profile
              </button>
            </div>
          ) : hidden ? (
            <button className="btn" onClick={() => block(who)}>
              Unblock
            </button>
          ) : requests.includes(who) ? (
            <div className="row">
              <button className="primary" onClick={() => friendship(who, true)}>
                <Check size={16} />
                Accept
              </button>
              <IconBtn
                label="Decline request"
                icon={X}
                onClick={() => act('relation', { action: 'decline', to: who })}
              />
            </div>
          ) : sent.includes(who) ? (
            <button className="btn" onClick={() => act('relation', { action: 'cancel', to: who })}>
              Cancel request
            </button>
          ) : !friend ? (
            <button className="primary" onClick={() => friendship(who, true)}>
              <UserPlus size={16} />
              Add friend
            </button>
          ) : (
            <div className="row">
              <button className="primary" aria-label="Message" onClick={() => dm(who)}>
                <MessageCircle size={16} />
                {!compact && 'Message'}
              </button>
              <IconBtn icon={Phone} label="Call" onClick={() => phone(who)} />
              <IconBtn label="Remove friend" icon={UserMinus} onClick={() => friendship(who, false)} />
            </div>
          )}
        </div>
        <h2 className="row">
          <span className={p.styled || (!who && membership && perks.styledName) ? 'shock-name' : ''}>
            {p.name}
          </span>
          {(p.styled || (!who && membership)) && (
            <span className="shock-badge">
              <Zap size={12} fill="currentColor" />
              Shock
            </span>
          )}
        </h2>
        <p className="muted">
          <button
            className="copy-handle"
            aria-label="Copy username"
            title="Copy username"
            onClick={() => copy(p.handle)}
          >
            @{p.handle} <Copy size={13} />
          </button>
          {p.status && ' · ' + p.status}
        </p>
        {p.bio && <p className="bio-text">{p.bio}</p>}
        <div className="tags">
          {p.interests
            .split(',')
            .filter(Boolean)
            .map((v, i) => (
              <span key={i}>{v.trim()}</span>
            ))}
        </div>
        {compact && (
          <Link to={'/profile/' + who} className="btn w-full mt-4" onClick={close}>
            View full profile <ChevronRight size={16} />
          </Link>
        )}
        {who !== 0 && !hidden && (
          <div className="row safety">
            {friend && (
              <button onClick={() => favorite(who)}>
                <Star size={14} />
                {favorites.includes(who) ? 'Unfavourite' : 'Favourite'}
              </button>
            )}
            <button onClick={() => pop('report', who)}>Report</button>
            <button onClick={() => block(who)}>Block</button>
          </div>
        )}
      </div>
      {!compact && (
        <>
          {who !== 0 && (
            <>
              <Section title="Mutual friends" icon={Users} />
              <div className="row">
                {mutual.map((i) => (
                  <Avatar key={i} id={i} action size={46} />
                ))}
                {!mutual.length && <small>No mutual friends yet.</small>}
              </div>
            </>
          )}
          <Section title={who ? 'Mutual lounges' : 'My lounges'} icon={Compass} />
          <div className="tags">
            {common.map((s) => (
              <Link key={s.id} className="row btn" to={route(s)}>
                <ServerMark s={s} />
                <span className="truncate">{s.name}</span>
              </Link>
            ))}
            {!common.length && <small>{who ? 'No lounges in common.' : 'No lounges yet.'}</small>}
          </div>
        </>
      )}
    </div>
  )
}
export function EditProfile() {
  const [p, patch] = useState(useData.getState().me)
  const shock = useData((s) => !!s.membership)
  const [visibility, setVisibility] = useState(useData.getState().prefs.pictures)
  const [images, updateImages] = useState<Partial<Record<PictureKind, string | null>>>({})
  const [source, select] = useState<SelectedPicture>()
  const [busy, pending] = useState('')
  const [error, fail] = useState('')
  const [drag, highlight] = useState(false)
  const avatarFile = useRef<HTMLInputElement>(null),
    coverFile = useRef<HTMLInputElement>(null)
  const photo = images.avatar === undefined ? p.photo : images.avatar
  const banner = images.cover === undefined ? p.coverImage : images.cover
  const [themeSelected, chooseTheme] = useState(false)
  const cover =
    !themeSelected && images.cover === undefined && p.custom
      ? scene(p.custom)
      : banner
        ? 'url("' + banner + '")'
        : undefined
  const [themes, showThemes] = useState(false)
  function picture(kind: PictureKind, data: string | null) {
    updateImages((current) => ({ ...current, [kind]: data }))
    if (kind === 'cover') showThemes(false)
    fail('')
  }
  async function choose(file: File | undefined, kind: PictureKind) {
    if (!file || busy) return
    fail('')
    pending('Reading image…')
    try {
      select(await readPicture(file, kind))
    } catch (e) {
      fail((e as Error).message)
    } finally {
      pending('')
    }
  }
  if (source)
    return (
      <PictureCrop
        source={source}
        cancel={() => select(undefined)}
        apply={(data) => {
          picture(source.kind, data)
          select(undefined)
        }}
      />
    )
  const input = (label: string, k: 'name' | 'handle' | 'bio' | 'status' | 'interests', max = 32) => (
    <FormField label={label}>
      <input
        className="field"
        required={k === 'name' || k === 'handle'}
        maxLength={max}
        value={p[k]}
        onChange={(e) => patch({ ...p, [k]: e.target.value })}
      />
    </FormField>
  )
  return (
    <form
      className="profile-form"
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        if (!p.name.trim() || !/^\w{2,24}$/.test(p.handle))
          return fail('Choose a name and a username with 2–24 letters, digits or underscores.')
        fail('')
        pending('Saving…')
        try {
          await api('profile', { profile: { ...p, useTheme: themeSelected }, images, visibility })
          close()
          toast('Profile saved')
        } catch (e) {
          fail((e as Error).message)
        } finally {
          pending('')
        }
      }}
    >
      <div className="profile-fields form">
        <div
          className={cls('picture-panel', drag && 'drag-active')}
          onDragOver={(e) => {
            e.preventDefault()
            highlight(true)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) highlight(false)
          }}
          onDrop={(e) => {
            e.preventDefault()
            highlight(false)
            void choose(e.dataTransfer.files[0], 'avatar')
          }}
        >
          <input
            type="file"
            hidden
            ref={avatarFile}
            aria-label="Profile picture"
            accept={formats}
            onChange={(e) => {
              void choose(e.target.files?.[0], 'avatar')
              e.target.value = ''
            }}
          />
          {shock && (
            <input
              type="file"
              hidden
              ref={coverFile}
              aria-label="Profile banner"
              accept={formats}
              onChange={(e) => {
                void choose(e.target.files?.[0], 'cover')
                e.target.value = ''
              }}
            />
          )}
          <div
            className={cls('profile-band theme-tile', !!cover && 'has-image')}
            style={cover ? { backgroundImage: cover } : tileStyle(p.banner)}
          >
            {shock && (
              <button className="btn" type="button" onClick={() => coverFile.current?.click()}>
                <ImagePlus size={15} />
                {banner ? 'Change banner' : 'Upload banner'}
              </button>
            )}
            {banner ? (
              <button type="button" className="btn" onClick={() => picture('cover', null)}>
                Remove banner
              </button>
            ) : (
              <button
                type="button"
                className="btn"
                aria-expanded={themes}
                onClick={() => showThemes(!themes)}
              >
                <Pencil size={14} />
                Theme
              </button>
            )}
          </div>
          <div className="picture-controls">
            <button
              type="button"
              className="profile-photo-link"
              aria-label="Choose profile picture"
              onClick={() => avatarFile.current?.click()}
            >
              <span className="avatar" style={{ '--tone': p.accent } as CSSProperties}>
                {photo ? <img alt="Profile picture preview" src={photo} /> : initials(p.name.trim())}
              </span>
              <span className="profile-camera">
                <Camera size={15} />
              </span>
            </button>
            <div className="picture-choices">
              <div className="row">
                <button type="button" className="purple" onClick={() => avatarFile.current?.click()}>
                  <Upload size={15} />
                  {photo ? 'Change photo' : 'Upload photo'}
                </button>
                {photo && (
                  <button type="button" className="danger" onClick={() => picture('avatar', null)}>
                    Remove photo
                  </button>
                )}
              </div>
              <small>JPG, PNG or WebP · Up to 10 MB</small>
            </div>
          </div>
        </div>
        {p.inactiveCover && images.cover === undefined && (
          <div className="split">
            <small>Your uploaded banner is hidden while Shock is inactive.</small>
            <button className="danger" type="button" onClick={() => picture('cover', null)}>
              Delete banner
            </button>
          </div>
        )}
        {themes && (
          <ThemePicker
            value={cover ? '' : p.banner}
            change={(banner) => {
              chooseTheme(true)
              patch({ ...p, banner })
            }}
          />
        )}
        <div className="profile-pair">
          {input('Display name', 'name')}
          {input('Username', 'handle', 24)}
        </div>
        <FormField label="Bio">
          <textarea
            className="field"
            rows={2}
            maxLength={160}
            placeholder="A little about you"
            value={p.bio}
            onChange={(e) => patch({ ...p, bio: e.target.value })}
          />
        </FormField>
        <div className="profile-pair presence">
          <FormField label="Presence">
            <select
              className="field"
              value={p.presence}
              onChange={(e) => patch({ ...p, presence: e.target.value })}
            >
              {['online', 'idle', 'busy', 'offline'].map((v) => (
                <option key={v} value={v}>
                  {v[0].toUpperCase() + v.slice(1)}
                </option>
              ))}
            </select>
          </FormField>
          {input('Custom status', 'status', 50)}
        </div>
        {input('Interests, separated by commas', 'interests', 70)}
        <div className="profile-pair privacy">
          <FormField label="Who can see my profile images">
            <select className="field" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
              {['Everyone on Surge', 'Friends only', 'Only me'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Colour">
            <input
              type="color"
              value={p.accent}
              onChange={(e) => patch({ ...p, accent: e.target.value })}
            />
          </FormField>
        </div>
      </div>
      {error && (
        <p role="alert" className="profile-error">
          {error}
        </p>
      )}
      <div className="profile-actions">
        <button type="button" className="btn" onClick={close} disabled={!!busy}>
          Cancel
        </button>
        <button type="submit" className="primary" disabled={!!busy}>
          {busy || 'Save changes'}
        </button>
      </div>
    </form>
  )
}
