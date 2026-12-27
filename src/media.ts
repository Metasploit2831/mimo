import { createRenderer } from './engine/render.js'
import { paintBackground, saveFile } from './export'
import type { Config } from './types'
import { webmEncoder } from './webm'

export type MotionFormat = 'svg' | 'gif' | 'webm'

function svgFrame(canvas: HTMLCanvasElement, index: number, count: number) {
  const start = index / count
  const end = (index + 1) / count
  const values = index === 0 ? 'visible;hidden' : 'hidden;visible;hidden'
  const times = index === 0 ? '0;' + end : '0;' + start + ';' + end
  return `<image href="${canvas.toDataURL()}" width="600" height="440" visibility="${index ? 'hidden' : 'visible'}">
    <animate attributeName="visibility" values="${values}" keyTimes="${times}" calcMode="discrete" dur="3s" repeatCount="indefinite" />
  </image>`
}

export async function downloadMotion(
  format: MotionFormat,
  config: Config,
  background: string,
  signal: AbortSignal,
  progress: (value: number) => void,
) {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 600)
  const h = (canvas.height = 440)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const gif = format === 'gif' ? await import('gifenc') : null
  const gifEncoder = gif?.GIFEncoder()
  const webm = format === 'webm' ? webmEncoder(background === 'transparent') : null
  const frames: string[] = []
  const count = webm ? 72 : gif ? 50 : 36
  const renderer = createRenderer(canvas)
  try {
    for (let i = 0; i < count; i++) {
      signal.throwIfAborted()
      renderer.draw(config, (i * 3) / count, { transition: false })
      paintBackground(canvas, background)
      if (gif && gifEncoder) {
        const { data } = ctx.getImageData(0, 0, w, h)
        const palette = gif.quantize(data, 256)
        gifEncoder.writeFrame(gif.applyPalette(data, palette), w, h, { palette, delay: 60 })
      } else if (webm) {
        await webm.add(ctx.getImageData(0, 0, w, h).data, i)
      } else {
        frames.push(svgFrame(canvas, i, count))
      }
      progress((i + 1) / count)
      if (i % 2 === 0) await new Promise((resolve) => setTimeout(resolve, 0))
    }
    let file: Blob
    if (gifEncoder) {
      gifEncoder.finish()
      file = new Blob([gifEncoder.bytes()], { type: 'image/gif' })
    } else if (webm) {
      file = await webm.finish()
    } else {
      const header =
        '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="440" viewBox="0 0 600 440"><title>Mimo</title>'
      file = new Blob([header, ...frames, '</svg>'], { type: 'image/svg+xml' })
    }
    signal.throwIfAborted()
    saveFile('mimo-' + config.expression + '.' + format, file)
  } finally {
    webm?.close()
    renderer.destroy()
    canvas.width = canvas.height = 0
  }
}
