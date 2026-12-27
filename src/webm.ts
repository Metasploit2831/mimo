// One short cluster of VP8 keyframes. WebM alpha is a second, monochrome
// VP8 frame stored in BlockAdditional. MediaRecorder often drops this plane.
const settings: VideoEncoderConfig = {
  codec: 'vp8',
  width: 600,
  height: 440,
  framerate: 24,
  bitrate: 5_000_000,
  hardwareAcceleration: 'prefer-software',
}

export async function supportsWebm() {
  try {
    return !!(await VideoEncoder.isConfigSupported(settings)).supported
  } catch {
    return false
  }
}

function uint(value: number) {
  const bytes = [value & 255]
  while ((value = Math.floor(value / 256))) bytes.unshift(value & 255)
  return new Uint8Array(bytes)
}

function field(tag: number, ...parts: (Blob | Uint8Array<ArrayBuffer> | number | string)[]) {
  const data = new Blob(parts.map((part) => (typeof part === 'number' ? uint(part) : part)))
  let marker = 128
  while (data.size >= marker - 1) marker *= 128
  return new Blob([uint(tag), uint(marker + data.size), data])
}

function wrap(color: Uint8Array<ArrayBuffer>[], alpha: Uint8Array<ArrayBuffer>[]) {
  const { width, height } = settings
  const frameTime = 1000 / settings.framerate!
  const header = field(
    0x1a45dfa3,
    field(0x4286, 1),
    field(0x42f7, 1),
    field(0x42f2, 4),
    field(0x42f3, 8),
    field(0x4282, 'webm'),
    field(0x4287, 4),
    field(0x4285, 2),
  )
  const duration = new Uint8Array(8)
  new DataView(duration.buffer).setFloat64(0, color.length * frameTime)
  const info = field(
    0x1549a966,
    field(0x2ad7b1, 1000000),
    field(0x4489, duration),
    field(0x4d80, 'Mimo'),
    field(0x5741, 'Mimo'),
  )
  const video = field(0xe0, field(0xb0, width), field(0xba, height), field(0x53c0, alpha.length ? 1 : 0))
  const track = field(
    0x1654ae6b,
    field(
      0xae,
      field(0xd7, 1),
      field(0x73c5, 1),
      field(0x83, 1),
      field(0x86, 'V_VP8'),
      field(0x23e383, Math.round(frameTime * 1000000)),
      video,
    ),
  )
  const blocks = color.map((frame, i) => {
    const ms = Math.round(i * frameTime)
    const block = field(0xa1, new Uint8Array([0x81, ms >> 8, ms & 255, 0]), frame)
    const mask = alpha.length ? field(0x75a1, field(0xa6, field(0xee, 1), field(0xa5, alpha[i]))) : ''
    return field(0xa0, block, mask)
  })
  const cluster = field(0x1f43b675, field(0xe7, 0), ...blocks)
  return new Blob([header, field(0x18538067, info, track, cluster)], { type: 'video/webm' })
}

export function webmEncoder(transparent: boolean) {
  const color: Uint8Array<ArrayBuffer>[] = []
  const alpha: Uint8Array<ArrayBuffer>[] = []
  let failure: Error | undefined
  function makeEncoder(output: typeof color) {
    const encoder = new VideoEncoder({
      output(chunk) {
        const bytes = new Uint8Array(chunk.byteLength)
        chunk.copyTo(bytes)
        output.push(bytes)
      },
      error(error) {
        failure = error
      },
    })
    encoder.configure(settings)
    return encoder
  }
  const rgbEncoder = makeEncoder(color)
  const maskEncoder = transparent ? makeEncoder(alpha) : null
  const size = settings.width * settings.height
  const mask = new Uint8Array(size * 1.5).fill(128)
  function encode(encoder: VideoEncoder, frame: VideoFrame) {
    try {
      encoder.encode(frame, { keyFrame: true })
    } finally {
      frame.close()
    }
  }
  return {
    async add(pixels: Uint8ClampedArray, frameIndex: number) {
      if (failure) throw failure
      const timing = {
        codedWidth: settings.width,
        codedHeight: settings.height,
        timestamp: Math.round((frameIndex * 1_000_000) / settings.framerate!),
      }
      if (maskEncoder) {
        for (let i = 0; i < size; i++) {
          mask[i] = pixels[4 * i + 3]
          pixels[4 * i + 3] = 255
        }
        encode(maskEncoder, new VideoFrame(mask, { ...timing, format: 'I420' }))
      }
      encode(rgbEncoder, new VideoFrame(pixels, { ...timing, format: 'RGBA' }))
      if (rgbEncoder.encodeQueueSize > 5 || (maskEncoder?.encodeQueueSize ?? 0) > 5)
        await Promise.all([rgbEncoder.flush(), maskEncoder?.flush()])
    },
    async finish() {
      await Promise.all([rgbEncoder.flush(), maskEncoder?.flush()])
      if (failure) throw failure
      if (!color.length || (maskEncoder && alpha.length !== color.length))
        throw new Error('Incomplete WebM recording.')
      return wrap(color, alpha)
    },
    close() {
      if (rgbEncoder.state !== 'closed') rgbEncoder.close()
      if (maskEncoder && maskEncoder.state !== 'closed') maskEncoder.close()
    },
  }
}
