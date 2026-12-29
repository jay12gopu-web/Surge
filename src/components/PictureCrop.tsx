import { useLayoutEffect, useRef, useState } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { cls } from './ui'

export type PictureKind = 'avatar' | 'cover'
export type SelectedPicture = { image: HTMLImageElement; kind: PictureKind }
export const formats = 'image/png,image/jpeg,image/webp'

export async function readPicture(file: File, kind: PictureKind): Promise<SelectedPicture> {
  if (!file.size || !formats.split(',').includes(file.type))
    throw Error('Choose a JPG, PNG or WebP image.')
  if (file.size > 10 * 1024 * 1024) throw Error('Choose an image under 10 MB.')
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
  } catch {
    throw Error('This picture could not be read. Try a different file.')
  } finally {
    URL.revokeObjectURL(image.src)
  }
  if (image.naturalWidth * image.naturalHeight > 50_000_000)
    throw Error('Choose a picture smaller than 50 megapixels.')
  return { image, kind }
}

const initial = { zoom: 1, x: 0.5, y: 0.5 }
const clamp = (v: number, offset: number) => Math.max(offset, Math.min(1 - offset, v))
export function PictureCrop({
  source,
  apply,
  cancel,
}: {
  source: SelectedPicture
  apply: (data: string) => void
  cancel: () => void
}) {
  const { image, kind } = source
  const cover = kind === 'cover'
  const label = cover ? 'banner' : 'photo'
  const width = cover ? 1200 : 384,
    height = cover ? 400 : 384
  const canvas = useRef<HTMLCanvasElement>(null)
  const pointer = useRef<{ x: number; y: number; id: number } | undefined>(undefined)
  const [crop, setCrop] = useState(initial)
  const [error, fail] = useState('')
  const w = image.naturalWidth,
    h = image.naturalHeight
  // Use the same crop rectangle for the live preview and the exported image.
  const scale = Math.max(width / w, height / h)
  const fx = width / (scale * w),
    fy = height / (scale * h)
  function move(dx: number, dy: number, newZoom?: number) {
    setCrop((p) => {
      const zoom = newZoom ?? p.zoom
      return {
        zoom,
        x: clamp(p.x - (dx * fx) / zoom, fx / (2 * zoom)),
        y: clamp(p.y - (dy * fy) / zoom, fy / (2 * zoom)),
      }
    })
  }
  useLayoutEffect(() => {
    canvas.current?.focus({ preventScroll: true })
  }, [])
  useLayoutEffect(() => {
    const c = canvas.current?.getContext('2d')
    if (!c) return fail('Picture preview unavailable in this browser.')
    const cw = width / (scale * crop.zoom),
      ch = height / (scale * crop.zoom)
    c.clearRect(0, 0, width, height)
    c.imageSmoothingQuality = 'high'
    c.drawImage(image, crop.x * w - cw / 2, crop.y * h - ch / 2, cw, ch, 0, 0, width, height)
  }, [crop, image, width, height, w, h, scale])
  function confirm() {
    try {
      const data = canvas.current!.toDataURL('image/webp', 0.93)
      if (!data.startsWith('data:image/')) throw Error()
      apply(data)
    } catch {
      fail('Unable to crop this picture. Try a different file.')
    }
  }
  return (
    <div
      className="image-crop"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          cancel()
        }
      }}
    >
      <div className="crop-body">
        <h3>Adjust {label}</h3>
        <div className={cls('crop-frame', cover && 'banner-crop')}>
          <canvas
            ref={canvas}
            width={width}
            height={height}
            tabIndex={0}
            aria-label={'Position ' + label}
            aria-describedby="crop-hint"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              pointer.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
            }}
            onLostPointerCapture={() => {
              pointer.current = undefined
            }}
            onPointerMove={(e) => {
              const p = pointer.current
              if (!p || p.id !== e.pointerId) return
              move(
                (e.clientX - p.x) / e.currentTarget.clientWidth,
                (e.clientY - p.y) / e.currentTarget.clientHeight,
              )
              pointer.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
            }}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 0.1 : 0.025
              if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
              e.preventDefault()
              move(
                e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0,
                e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0,
              )
            }}
          />
        </div>
        <small id="crop-hint">Drag or use the arrow keys to position your {label}.</small>
        <div className="crop-zoom">
          <ZoomOut size={17} />
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            aria-label="Zoom"
            value={crop.zoom}
            onChange={(e) => move(0, 0, Number(e.target.value))}
          />
          <ZoomIn size={17} />
          <button type="button" className="purple" onClick={() => setCrop(initial)}>
            Reset
          </button>
        </div>
        {error && (
          <p role="alert" className="danger">
            {error}
          </p>
        )}
      </div>
      <div className="profile-actions">
        <button className="btn" type="button" onClick={cancel}>
          Cancel
        </button>
        <button className="primary" type="button" onClick={confirm} disabled={!!error}>
          Use {label}
        </button>
      </div>
    </div>
  )
}
