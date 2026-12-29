import { socket } from '../data/wire'
import { useRef, useState, useEffect } from 'react'
import { Eraser, Trash2, Undo2 } from 'lucide-react'
import { IconBtn } from './ui'
type Line = { color: string; points: string }
export function Board({ room, publish }: { room?: string; publish?: (lines: Line[]) => void } = {}) {
  const [color, pick] = useState('#8253eb'),
    [lines, draw] = useState<Line[]>([]),
    active = useRef(false)
  useEffect(() => {
    if (!room) return
    const get = (e: { kind: string; room: string; value: Line[] }) => {
      if (
        e.room === room &&
        e.kind === 'board' &&
        Array.isArray(e.value) &&
        e.value.every(
          (l) =>
            l &&
            /^#[0-9a-f]{6}$/i.test(l.color) &&
            typeof l.points === 'string' &&
            /^[0-9, -]+$/.test(l.points),
        )
      )
        draw(e.value)
    }
    socket.on('signal', get)
    return () => {
      socket.off('signal', get)
    }
  }, [room])
  function point(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return (
      Math.round(((e.clientX - r.x) * 600) / r.width) +
      ',' +
      Math.round(((e.clientY - r.y) * 380) / r.height)
    )
  }
  return (
    <div className="board panel">
      <div className="row">
        {['#171421', '#8253eb', '#e64367', '#0aa383', '#1688dc'].map((c) => (
          <button
            key={c}
            style={{ background: c }}
            aria-pressed={color === c}
            onClick={() => pick(c)}
            aria-label={'Pen ' + c}
          />
        ))}
        <IconBtn icon={Eraser} label="Eraser" onClick={() => pick('#ffffff')} />
        <IconBtn
          icon={Undo2}
          label="Undo"
          onClick={() => {
            draw(lines.slice(0, -1))
            publish?.(lines.slice(0, -1))
          }}
        />
        <IconBtn
          label="Clear board"
          icon={Trash2}
          onClick={() => {
            draw([])
            publish?.([])
          }}
        />
      </div>
      <svg
        viewBox="0 0 600 380"
        preserveAspectRatio="none"
        aria-label="Drawing surface"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          active.current = true
          draw([...lines, { color, points: point(e) }])
        }}
        onPointerMove={(e) => {
          if (active.current) {
            const p = point(e)
            draw((a) => a.map((l, i) => (i === a.length - 1 ? { ...l, points: l.points + ' ' + p } : l)))
          }
        }}
        onLostPointerCapture={() => (active.current = false)}
        onPointerUp={() => {
          active.current = false
          if (JSON.stringify(lines).length < 120000) publish?.(lines)
        }}
      >
        {lines.map((l, i) => (
          <polyline
            key={i}
            points={l.points + ' ' + l.points.split(' ').at(-1)}
            fill="none"
            stroke={l.color}
            strokeWidth={l.color === '#ffffff' ? 24 : 5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
    </div>
  )
}
