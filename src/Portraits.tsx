import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { geometry, PALETTES, preset } from './engine/geometry'
import { material, tint } from './engine/material'
import { eyes, pose } from './engine/motion'
import { drawPet } from './engine/pets'
import { ink } from './identity'
import { label } from './state'
import type { Config } from './types'

// Render thumbnails only on changes. Use the same contours and shaders as
// the live canvas without keeping a second set of animation clocks running.
export const Portrait = memo(function Portrait({
  name,
  pet,
  mood,
}: {
  name: string
  pet?: 'dog' | 'cat'
  mood?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const config = preset(name)
    ctx.resetTransform()
    ctx.clearRect(0, 0, 120, 120)
    ctx.save()
    const gaze = { x: 0, y: 0 }
    if (pet) {
      const x = pet === 'dog' ? 174 : 426
      ctx.translate(60 - x + (pet === 'dog' ? 8 : -6), -40)
      const field = material({ ...config, [pet + 'Color']: name }, 0, pet, null)
      drawPet(ctx, pet, { left: 200, right: 400, bottom: 150 }, pose(mood ?? 'idle', 0, 0, pet), field, 0, gaze, 1)
    } else {
      const { head, body, face } = geometry(config)
      const scale = 106 / Math.max(head.width, head.height)
      ctx.setTransform(scale, 0, 0, scale, 60 - head.cx * scale, 60 - head.cy * scale)
      const field = material(config, 0, null, null)
      const width = Math.max(head.width, body.width)
      const bounds = { left: head.cx - width / 2, top: head.top, width, height: body.bottom - head.top }
      tint(ctx, head.path, bounds, field, 0, head)
      ctx.clip(head.path)
      eyes(
        ctx,
        { ...face, size: face.size * 1.26 },
        pose(mood ?? config.expression, 0, 0, null, name === 'mint'),
        gaze,
        field.glow,
        0,
      )
    }
    ctx.restore()
  }, [name, pet, mood])
  return <canvas className="miniature" aria-hidden="true" width="120" height="120" ref={ref} />
})

export function PortraitRail({ config, choose }: { config: Config; choose: (name: string) => void }) {
  return (
    <div role="group" aria-label="Signature characters" className="portrait-rail">
      {PALETTES.map((name) => (
        <button
          key={name}
          className="portrait"
          style={ink(name)}
          aria-label={'Load ' + label(name) + ' preset'}
          data-current={(config.palette === name && config.head === preset(name).head) || undefined}
          onClick={() => choose(name)}
        >
          <Portrait name={name} />
          <span>{label(name)}</span>
        </button>
      ))}
    </div>
  )
}

export function Autograph({ config }: { config: Config }) {
  const { head } = geometry(config)
  const style = { '--x': head.right - 300, '--y': head.cy } as CSSProperties
  return (
    <span key={config.palette} className="autograph" aria-hidden="true" style={style}>
      {label(config.palette)}
      <svg viewBox="0 0 69 41" fill="none">
        <path
          d="M66 3C63 18 53 26 46 23C35 19 51 5 53 18C55 32 25 41 4 28M15 23 3 28 11 39"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}
