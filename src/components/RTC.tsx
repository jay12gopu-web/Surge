import { useEffect, useRef, useState } from 'react'
import { socket, request } from '../data/wire'
import { data, toast, patchCall, pref, useData } from '../data/store'
import type { Live } from '../data/network'
type Tracks = (MediaStreamTrack | null)[]
type Peer = {
  pc: RTCPeerConnection
  lines: RTCRtpTransceiver[]
  queued: RTCIceCandidateInit[]
  remote: Tracks
  flags: boolean[]
  connected: boolean
}
type Signal = { from: number; room: string; kind: string; value: any }
const stop = (tracks: Tracks) => tracks.forEach((t) => t?.stop())

// Fixed microphone, camera and display slots allow track replacement without rejoining.
export function useMediaRoom(r: Live, camera: boolean) {
  const { id, prefs, perks, membership } = useData()
  const local = useRef<Tracks>([null, null, null]),
    peers = useRef(new Map<number, Peer>())
  const [, refresh] = useState(0),
    bump = () => refresh((n) => n + 1)
  const [error, fail] = useState('')
  const emit = (to: number, kind: string, value: unknown) =>
    socket.emit('signal', { to, kind, value, room: r.id })
  function announce(to: number) {
    emit(to, 'media', local.current.map(Boolean))
  }
  function change(n: number, t: MediaStreamTrack | null) {
    const old = local.current[n]
    if (old === t) return
    old?.stop()
    local.current[n] = t
    for (const [to, p] of peers.current) {
      p.lines[n]?.sender.replaceTrack(t).catch(() => fail('Media changed. Rejoin to reconnect.'))
      announce(to)
    }
    bump()
  }
  useEffect(() => {
    let disposed = false
    if (!window.RTCPeerConnection) {
      fail('Voice and video require a WebRTC browser.')
      return
    }
    function ensure(to: number) {
      const known = peers.current.get(to)
      if (known) return known
      const pc = new RTCPeerConnection({ iceServers: data().ice })
      const peer: Peer = { pc, lines: [], queued: [], remote: [], flags: [], connected: false }
      peers.current.set(to, peer)
      pc.onicecandidate = (e) => {
        if (e.candidate) emit(to, 'ice', e.candidate.toJSON())
      }
      pc.onconnectionstatechange = () => {
        peer.connected = pc.connectionState === 'connected'
        if (pc.connectionState === 'failed')
          fail('Media connection failed. Check network or TURN settings.')
        bump()
      }
      pc.ontrack = (e) => {
        const slot = pc.getTransceivers().indexOf(e.transceiver)
        peer.remote[slot] = e.track
        e.track.onunmute = bump
        bump()
      }
      return peer
    }
    async function prepare(p: Peer) {
      if (!p.lines.length) p.lines = p.pc.getTransceivers()
      if (!p.lines.length)
        p.lines = ['audio', 'video', 'video'].map((k) =>
          p.pc.addTransceiver(k, { direction: 'sendrecv' }),
        )
      await Promise.all(
        p.lines.map((x, n) => {
          x.direction = 'sendrecv'
          return x.sender.replaceTrack(local.current[n] || null)
        }),
      )
    }
    async function receive({ room, from, kind, value }: Signal) {
      if (
        disposed ||
        room !== r.id ||
        from === id ||
        !['hello', 'offer', 'answer', 'ice', 'media'].includes(kind)
      )
        return
      try {
        if (kind === 'hello' && peers.current.get(from)?.pc.remoteDescription) {
          const old = peers.current.get(from)!
          old.pc.close()
          peers.current.delete(from)
        }
        const p = ensure(from),
          pc = p.pc
        if (kind === 'media') {
          if (Array.isArray(value)) p.flags = value.map(Boolean)
          bump()
          return
        }
        if (kind === 'ice') {
          if (pc.remoteDescription) await pc.addIceCandidate(value)
          else p.queued.push(value)
          return
        }
        // Only the lower account ID originates the offer.
        if (kind === 'hello') {
          if (id > from) {
            emit(from, 'hello', true)
            return
          }
          if (p.lines.length) return
          await prepare(p)
          await pc.setLocalDescription(await pc.createOffer())
          emit(from, 'offer', pc.localDescription)
        } else {
          if ((kind === 'offer' && id < from) || (kind === 'answer' && id > from)) return
          await pc.setRemoteDescription(value)
          for (const ice of p.queued.splice(0)) await pc.addIceCandidate(ice)
          if (kind === 'offer') {
            await prepare(p)
            await pc.setLocalDescription(await pc.createAnswer())
            emit(from, 'answer', pc.localDescription)
          }
        }
        announce(from)
      } catch {
        if (!disposed) fail('Could not connect media. Try rejoining the lounge.')
      }
    }
    socket.on('signal', receive)
    const reconnect = () => {
      for (const p of peers.current.values()) p.pc.close()
      peers.current.clear()
      for (const i of data().live.find((x) => x.id === r.id)?.users || [])
        if (i !== id) emit(i, 'hello', true)
    }
    socket.on('connect', reconnect)
    const t = setTimeout(() => {
      for (const i of data().live.find((x) => x.id === r.id)?.users || [])
        if (
          i !== id &&
          !peers.current.get(i)?.lines.length &&
          !peers.current.get(i)?.pc.remoteDescription
        )
          emit(i, 'hello', true)
    }, 160)
    return () => {
      disposed = true
      clearTimeout(t)
      socket.off('signal', receive)
      socket.off('connect', reconnect)
      for (const p of peers.current.values()) p.pc.close()
      peers.current.clear()
      stop(local.current)
      local.current = [null, null, null]
    }
  }, [r.id])
  useEffect(() => {
    for (const [to, p] of peers.current)
      if (!r.users.includes(to)) {
        p.pc.close()
        peers.current.delete(to)
      }
  }, [r.users.join(',')])
  function useDevice(n: number, enabled: boolean) {
    useEffect(() => {
      let valid = true
      if (!enabled) {
        change(n, null)
        return
      }
      const disable = () => (n === 0 ? pref({ mic: false }) : patchCall({ video: false }))
      async function open() {
        try {
          const media = await navigator.mediaDevices.getUserMedia(
            n === 0
              ? { audio: { noiseSuppression: prefs.noise, echoCancellation: true } }
              : { video: { width: { ideal: 1280 }, facingMode: 'user' } },
          )
          if (!valid) {
            stop(media.getTracks())
            return
          }
          const track = media.getTracks()[0]
          track.onended = disable
          change(n, track)
          fail('')
        } catch {
          if (valid) {
            disable()
            fail(
              (n === 0 ? 'Microphone' : 'Camera') +
                ' unavailable. Use HTTPS or localhost and allow access.',
            )
          }
        }
      }
      open()
      return () => {
        valid = false
        change(n, null)
      }
    }, [enabled, prefs.noise])
  }
  useDevice(0, prefs.mic && !prefs.deaf)
  useDevice(1, camera && prefs.camera !== 'Initials only')
  async function screen() {
    if (local.current[2]) {
      change(2, null)
      await request('lounge', { id: r.id, action: 'share', on: false }).catch(() => {})
      return
    }
    if (r.share) return toast('A participant is already sharing.')
    let screen: MediaStream | undefined
    try {
      screen = await navigator.mediaDevices.getDisplayMedia({
        video: {
          height: {
            ideal: membership
              ? perks.quality === '4K'
                ? 2160
                : perks.quality === '1080p'
                  ? 1080
                  : 720
              : 720,
          },
        },
        audio: false,
      })
      const t = screen.getVideoTracks()[0]
      await request('lounge', { id: r.id, action: 'share', on: true })
      if (!data().live.find((x) => x.id === r.id && x.inside)) return stop(screen.getTracks())
      change(2, t)
      t.onended = () => {
        change(2, null)
        void request('lounge', { id: r.id, action: 'share', on: false }).catch(() => {})
      }
    } catch {
      if (screen) stop(screen.getTracks())
      toast('Screen sharing cancelled or unavailable on this browser.')
    }
  }
  function track(uid: number, n: number) {
    if (uid === id) return local.current[n]
    const p = peers.current.get(uid)
    return p?.flags[n] ? p.remote[n] : null
  }
  return {
    track,
    screen,
    error,
    clear: () => fail(''),
    connected: (u: number) => u === id || peers.current.get(u)?.connected,
  }
}
export function MediaTile({
  track,
  voice = false,
  muted = false,
  volume = 1,
}: {
  track: MediaStreamTrack
  voice?: boolean
  muted?: boolean
  volume?: number
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [manual, show] = useState(false)
  useEffect(() => {
    const v = ref.current!
    v.srcObject = new MediaStream([track])
    v.play()
      .then(() => show(false))
      .catch(() => show(true))
    return () => {
      v.srcObject = null
    }
  }, [track])
  useEffect(() => {
    ref.current!.volume = volume
  }, [volume])
  return (
    <>
      <video ref={ref} autoPlay playsInline muted={!voice || muted} hidden={voice} />
      {manual && (
        <button
          className="btn"
          onClick={() =>
            ref.current
              ?.play()
              .then(() => show(false))
              .catch(() => toast('Playback unavailable'))
          }
        >
          Enable playback
        </button>
      )}
    </>
  )
}
export function useSpeaking(track?: MediaStreamTrack | null) {
  const [active, show] = useState(false)
  useEffect(() => {
    show(false)
    if (!track || !window.AudioContext) return
    const ctx = new AudioContext(),
      an = ctx.createAnalyser()
    an.fftSize = 512
    ctx.createMediaStreamSource(new MediaStream([track])).connect(an)
    const buf = new Uint8Array(an.frequencyBinCount)
    function resume() {
      void ctx.resume().catch(() => {})
    }
    document.addEventListener('pointerdown', resume)
    const t = setInterval(() => {
      an.getByteTimeDomainData(buf)
      show(buf.some((v) => Math.abs(v - 128) > 10))
    }, 120)
    return () => {
      clearInterval(t)
      document.removeEventListener('pointerdown', resume)
      void ctx.close()
    }
  }, [track])
  return active
}
