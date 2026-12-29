import { useEffect, useRef, useState } from 'react'
import { KeyRound, Monitor, RefreshCw, Smartphone } from 'lucide-react'
import { api } from '../data/wire'
import { toast, useData } from '../data/store'
import { FormField, IconBtn } from './ui'

type Device = {
  id: string
  name: string
  current: boolean
  connected: boolean
  started: number
  expires: number
}

export function ConnectedDevices() {
  const [devices, setDevices] = useState<Device[]>()
  const [pending, wait] = useState(false)
  const [confirm, ask] = useState('')
  const [error, fail] = useState('')
  const request = useRef(0)
  async function refresh(id?: string) {
    const turn = ++request.current
    fail('')
    wait(true)
    try {
      const result = await api('sessions', id ? { id } : undefined)
      if (turn !== request.current) return
      setDevices(result.devices)
      if (id) toast('Device signed out')
      ask('')
    } catch (e) {
      if (turn === request.current) fail((e as Error).message)
    } finally {
      if (turn === request.current) wait(false)
    }
  }
  useEffect(() => {
    void refresh()
    return () => {
      request.current++
    }
  }, [])
  return (
    <>
      <div className="split">
        <small>Browsers signed in to your account</small>
        <IconBtn icon={RefreshCw} label="Refresh devices" disabled={pending} onClick={() => refresh()} />
      </div>
      {!devices && pending && <small role="status">Checking devices…</small>}
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      {devices?.map((d) => {
        const Icon = /Android|iPhone|iPad/.test(d.name) ? Smartphone : Monitor
        return (
          <div key={d.id} className="device-row">
            <Icon size={20} />
            <div>
              <strong>{d.name}</strong>
              <small className={d.connected ? 'device-online' : ''}>
                {d.current ? 'This browser' : d.connected ? 'Connected now' : 'Signed in'}
              </small>
              <small>Signed in {new Date(d.started).toLocaleString()}</small>
              <small>Expires {new Date(d.expires).toLocaleDateString()}</small>
            </div>
            {!d.current &&
              (confirm === d.id ? (
                <div className="row">
                  <button className="btn" disabled={pending} onClick={() => ask('')}>
                    Cancel
                  </button>
                  <button className="danger" disabled={pending} onClick={() => refresh(d.id)}>
                    Confirm sign out
                  </button>
                </div>
              ) : (
                <button className="btn" disabled={pending} onClick={() => ask(d.id)}>
                  Sign out
                </button>
              ))}
          </div>
        )
      })}
      <small>Signing out a session signs you out of every Surge tab in that browser profile.</small>
    </>
  )
}

export function ChangePassword() {
  const [open, show] = useState(false)
  const [pending, wait] = useState(false)
  const [error, fail] = useState('')
  const username = useData((s) => s.me.handle)
  if (!open)
    return (
      <button
        className="btn"
        onClick={() => {
          fail('')
          show(true)
        }}
      >
        <KeyRound size={16} />
        Change password
      </button>
    )
  return (
    <form
      className="form password-form"
      onSubmit={async (e) => {
        e.preventDefault()
        if (pending) return
        const fields = new FormData(e.currentTarget)
        const password = fields.get('password')
        if (password !== fields.get('confirm')) return fail('The new passwords do not match.')
        wait(true)
        fail('')
        try {
          await api('password', { password, current: fields.get('current') })
          show(false)
          toast('Password changed. Your other devices were signed out.')
        } catch (e) {
          fail((e as Error).message)
        } finally {
          wait(false)
        }
      }}
    >
      <input hidden readOnly value={username} name="username" autoComplete="username" />
      <FormField label="Current password">
        <input
          className="field"
          type="password"
          required
          minLength={10}
          maxLength={128}
          name="current"
          autoComplete="current-password"
        />
      </FormField>
      <FormField label="New password">
        <input
          className="field"
          type="password"
          required
          minLength={10}
          maxLength={128}
          placeholder="At least 10 characters"
          name="password"
          autoComplete="new-password"
        />
      </FormField>
      <FormField label="Confirm new password">
        <input
          className="field"
          type="password"
          required
          minLength={10}
          maxLength={128}
          name="confirm"
          autoComplete="new-password"
        />
      </FormField>
      <small>This will sign you out on all other devices.</small>
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <div className="row flex-wrap">
        <button type="button" className="btn" disabled={pending} onClick={() => show(false)}>
          Cancel
        </button>
        <button type="submit" className="primary" disabled={pending}>
          {pending ? 'Changing…' : 'Update password'}
        </button>
      </div>
    </form>
  )
}
