// Spectral control points for a continuous, warped bicubic patch.
// The top and bottom halves of the patch are shared by head and torso.
const meshes = {
  mint: [
    'aaf780 34ce7e 04af7c 008882',
    '9dfd9c 63e7a2 14bb92 009d86',
    '44cc9d 00ac90 2ed886 aafa78',
    '007390 009ba2 45d5a4 94ed85',
    '4fddc9 2fb2cd 50ebd1 60daaf',
  ],
  candy: [
    'ffacdb fa51d8 ff9425 d9fa1a',
    'f544de ff63aa ffbd3c ebff24',
    'ff4199 ff7383 ffbd35 d0fb24',
    'ff507d ff8093 ff9372 ffa636',
    'ff9bcf ff6b93 ffb469 f9ed55',
  ],
  ember: [
    'ff9a38 ffea31 ffb420 ff5438',
    'ff5160 ff2940 ff4a0a e53b0b',
    'c41333 ba122f e9340f ff511c',
    '97123e b0133b f52721 ff6923',
    'ee1758 dd2e4f f85c3e ffb33a',
  ],
  ocean: [
    '3939b0 2760d6 158ad6 12cce8',
    '034da9 008ee0 2ebdff 87b8ff',
    '4c45ea 4e6aff 277fee 68d4ff',
    '7651ec 574ffc 3574f3 1bd9f0',
    'debcff 9c7cff 64d9fa 4ffff6',
  ],
  sunset: [
    '9f44d0 b85acd fa4c71 ff7344',
    '9a36ac f3418a ff7945 ffad10',
    'ff3583 ff7161 ffb714 f4be08',
    '5d7ce7 8a85cf cc8aa6 f2966e',
    '41ceff 6ac9f0 ffaaa3 ffc57b',
  ],
  aurora: [
    'cd80fb 9063ec 55a3ff 5998ff',
    '9561f1 3395fb 23dcfa 5de8ef',
    '4db5ff 41e4e0 a9ed5d c8fa20',
    '9d7add 7c93ff 3ac5f5 49d3f4',
    'b56afe b782f2 42d7ff 35eeef',
  ],
  plum: [
    'a06fdc 6436a1 3c2087 45186a',
    '512784 64259f 6526a7 8d4cce',
    '7f3ba8 954ac0 c76bb1 f796cb',
    '572078 7840a1 c578ba b975d9',
    'b56bd5 946dfa fca1d6 e080cf',
  ],
}

const patchSize = 192
const patches = new Map()
const mainFields = new Map()
const petFields = new Map()
const lights = new WeakMap()
let noise
let grain

function cubic(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}

function at(row, index, channel) {
  return row[Math.max(0, Math.min(3, index))][channel]
}

// Interpolate the underlying color mesh once at import-independent, fixed resolution.
function patchFor(palette) {
  if (patches.has(palette)) return patches.get(palette)
  const mesh = meshes[palette] || meshes.mint
  const colors = mesh.map((row) => row.split(' ').map((hex) => hex.match(/../g).map((s) => parseInt(s, 16))))
  const data = new Uint8ClampedArray(patchSize * patchSize * 3)
  for (let x = 0; x < patchSize; x++) {
    const u = (x * 3) / (patchSize - 1),
      i = Math.floor(u)
    for (let ch = 0; ch < 3; ch++) {
      const col = colors.map((row) =>
        cubic(at(row, i - 1, ch), at(row, i, ch), at(row, i + 1, ch), at(row, i + 2, ch), u - i),
      )
      for (let y = 0; y < patchSize; y++) {
        const v = (y * 4) / (patchSize - 1),
          j = Math.floor(v)
        data[(y * patchSize + x) * 3 + ch] = cubic(
          col[j - 1] ?? col[j],
          col[j],
          col[j + 1] ?? col[j],
          col[j + 2] ?? col[4],
          v - j,
        )
      }
    }
  }
  patches.set(palette, data)
  return data
}

// Fixed seeds keep the material stable across sessions, sizes and export targets.
function seed(initial) {
  let x = initial
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 4294967296
  }
}

function surface(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}

function valueNoise(x, y) {
  const ix = Math.floor(x),
    iy = Math.floor(y)
  const dx = x - ix,
    dy = y - iy
  const a = dx * dx * (3 - 2 * dx),
    b = dy * dy * (3 - 2 * dy)
  const left = ix & 31,
    right = (ix + 1) & 31,
    top = (iy & 31) * 32,
    bottom = ((iy + 1) & 31) * 32
  return (
    (noise[left + top] * (1 - a) + noise[right + top] * a) * (1 - b) +
    (noise[left + bottom] * (1 - a) + noise[right + bottom] * a) * b
  )
}

const width = 96,
  height = 136
function generate(palette, t, flow, pet, last) {
  if (!noise) {
    const random = seed(0x39ab528)
    noise = Float32Array.from({ length: 1024 }, () => random() * 2 - 1)
  }
  const colors = patchFor(palette)
  const w = pet ? 52 : width,
    h = pet ? 64 : height
  const ctx = last?.ctx || surface(w, h),
    image = last?.image || ctx.createImageData(w, h)
  const pixels = image.data,
    rate = t * 0.27
  const shift = 0.07 + flow * 0.24
  const xWave = Math.sin(rate * 0.8) * flow * 0.32,
    yWave = Math.sin(rate * 1.3) * flow * 0.25
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h
    const xDrift = xWave + Math.sin(v * 6.1 + rate * 1.6) * shift * 0.44
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w
      // Two independently drifting octaves bend and shear the control mesh.
      const p = valueNoise(2.2 * u + rate, 2.8 * v - 0.34 * rate + 5)
      const q = valueNoise(2.3 * u + 8 - 0.62 * rate, 3.0 * v + 0.85 * rate)
      const n = valueNoise(4.3 * u + q * 0.47 + rate, 6.2 * v + p * 0.6 + rate * 0.32)
      const s = u + (xDrift + shift * (p * 0.91 + n * 0.24)) * (0.13 + 3.55 * u * (1 - u))
      const r = v + (yWave + shift * (q * 0.66 - n * 0.19)) * (0.16 + 3.48 * v * (1 - v))
      const fx = Math.max(0, Math.min(0.9999, s)) * (patchSize - 1)
      const fy = Math.max(0, Math.min(0.9999, r)) * (patchSize - 1)
      const ix = fx | 0,
        iy = fy | 0,
        a = fx - ix,
        b = fy - iy
      const k = (iy * patchSize + ix) * 3,
        k2 = k + patchSize * 3
      const j = 4 * (y * w + x)
      const veil = Math.max(0, n * 0.5 + p * 0.34 + q * 0.16 - 0.07) * 0.11
      for (let ch = 0; ch < 3; ch++) {
        const c =
          (colors[k + ch] * (1 - a) + colors[k + ch + 3] * a) * (1 - b) +
          (colors[k2 + ch] * (1 - a) + colors[k2 + ch + 3] * a) * b
        pixels[j + ch] = c + (255 - c) * veil
      }
      pixels[j + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return { ctx, image }
}

// A small, shared cache amortizes material synthesis across expression previews.
function field(palette, t, flow, pet) {
  if (!Object.hasOwn(meshes, palette)) palette = 'mint'
  const frame = flow === 0 ? 0 : Math.floor(t * 24)
  const fields = pet ? petFields : mainFields
  const key = palette + '/' + frame + '/' + flow
  const cached = fields.get(key)
  if (cached) {
    fields.delete(key)
    fields.set(key, cached)
  } else {
    let last
    if (fields.size >= 20) {
      const oldest = fields.keys().next().value
      last = fields.get(oldest)
      fields.delete(oldest)
    }
    fields.set(key, generate(palette, frame / 24, flow, pet, last))
  }
  return fields.get(key).ctx.canvas
}

function frostTile() {
  if (grain) return grain
  const random = seed(0x6bdcb21)
  const ctx = surface(192, 192)
  const tile = ctx.createImageData(192, 192)
  for (let i = 0; i < tile.data.length; i += 4) {
    const v = random() + random() - 1
    tile.data[i] = tile.data[i + 1] = tile.data[i + 2] = v > 0 ? 255 : 0
    tile.data[i + 3] = Math.abs(v) * 235
  }
  ctx.putImageData(tile, 0, 0)
  grain = ctx.canvas
  return grain
}

export function material(config, phase, pet, previousPalette, progress = 1) {
  const palette = pet ? config[pet + 'Color'] : config.palette
  const name = !palette || palette === 'match' ? config.palette : palette
  const image = field(name, phase, config.flow, !!pet)
  const prev =
    progress < 1 && previousPalette && previousPalette !== name
      ? field(previousPalette, phase, config.flow, !!pet)
      : null
  return { image, prev, progress, frost: config.frost, glow: config.glow, pet: !!pet }
}

// A negative copy of the contour casts inward light. Rasterizing at modest
// resolution is sufficient for this soft lighting pass. Silhouettes stay vector.
function volume(shape) {
  if (lights.has(shape.path)) return lights.get(shape.path)
  const n = 136,
    ctx = surface(n, n)
  const mask = new Path2D()
  mask.rect(-2 * n, -2 * n, 5 * n, 5 * n)
  const sx = n / shape.width,
    sy = n / shape.height
  mask.addPath(shape.path, { a: sx, d: sy, e: -shape.left * sx, f: -shape.top * sy })
  // Paint the matte outside the tile, leaving only its shadows in the tile.
  ctx.translate(4 * n, 0)
  function cast(x, y, blur, color) {
    ctx.shadowOffsetX = x - 4 * n
    ctx.shadowOffsetY = y
    ctx.shadowBlur = blur
    ctx.shadowColor = color
    ctx.fill(mask, 'evenodd')
  }
  cast(-7, -11, 29, 'rgba(36,6,101,.21)')
  cast(6, 9, 24, 'rgba(225,255,255,.30)')
  cast(2, 1.5, 5, 'rgba(250,255,255,.27)')
  lights.set(shape.path, ctx.canvas)
  return ctx.canvas
}

// Draw in shape-local coordinates. The gradient patch is low-frequency by design.
// Grain, lighting, antialiasing and eye glow are resolved at the final display DPI.
export function tint(ctx, path, bounds, field, light = 0, shape = null) {
  const { left, top, width, height } = bounds
  const { image, prev, progress, frost, glow, pet } = field
  ctx.save()
  ctx.clip(path)
  if (prev) {
    ctx.drawImage(prev, left, top, width, height)
    ctx.save()
    ctx.globalAlpha *= progress
  }
  ctx.drawImage(image, left, top, width, height)
  if (prev) ctx.restore()

  const lightWash = ctx.createLinearGradient(left, top, left + width, top + height * 0.36)
  lightWash.addColorStop(0, 'rgba(255,255,255,.30)')
  lightWash.addColorStop(0.29, 'rgba(237,255,252,.10)')
  lightWash.addColorStop(0.58, 'rgba(255,255,255,.01)')
  lightWash.addColorStop(1, 'rgba(58,5,98,.14)')
  ctx.fillStyle = lightWash
  ctx.fillRect(left, top, width, height)

  if (shape) {
    ctx.drawImage(volume(shape), shape.left, shape.top, shape.width, shape.height)
  }
  if (pet) {
    const milk = ctx.createLinearGradient(0, top, 0, top + height)
    milk.addColorStop(0, 'rgba(255,255,255,.2)')
    milk.addColorStop(0.35, 'rgba(255,255,255,0)')
    milk.addColorStop(0.68, 'rgba(255,255,255,.18)')
    milk.addColorStop(1, 'rgba(255,255,255,.75)')
    ctx.fillStyle = milk
    ctx.fillRect(left, top, width, height)
  }
  if (light > 0) {
    ctx.fillStyle = 'rgba(255,251,229,' + light + ')'
    ctx.fillRect(left, top, width, height)
  }
  if (frost > 0) {
    ctx.save()
    const transform = ctx.getTransform()
    const scale = Math.hypot(transform.a, transform.b)
    // The texture tracks the material but retains a minimum of one device pixel.
    const unit = Math.max(1 / scale, pet ? 0.94 : 0.62)
    ctx.translate(left, top)
    ctx.scale(unit, unit)
    ctx.fillStyle = ctx.createPattern(frostTile(), 'repeat')
    ctx.globalAlpha *= frost * 0.68
    ctx.fillRect(0, 0, width / unit, height / unit)
    ctx.restore()
  }
  ctx.lineJoin = 'round'
  const rim = ctx.createLinearGradient(left, top, left + width * 0.7, top + height)
  const strength = (pet ? 0.62 : 0.36) * (0.36 + glow * 0.96)
  const bright = (alpha) => 'rgba(255,255,255,' + strength * alpha + ')'
  rim.addColorStop(0, bright(1))
  rim.addColorStop(0.5, bright(0.2))
  rim.addColorStop(1, bright(0.65))
  ctx.strokeStyle = rim
  ctx.lineWidth = pet ? 1.5 : 1.6
  ctx.stroke(path)
  if (pet) {
    ctx.globalAlpha *= 0.3
    for (const size of [3, 6, 10, 16]) {
      ctx.lineWidth = size
      ctx.stroke(path)
      ctx.globalAlpha *= 0.79
    }
  }
  ctx.restore()
}

export function fadeBody(ctx, body) {
  const { top, left, width, height } = body
  const gradient = ctx.createLinearGradient(0, top + height * 0.54, 0, top + height * 0.98)
  for (const v of [0, 0.13, 0.25, 0.4, 0.55, 0.7, 0.86, 1]) {
    gradient.addColorStop(v, 'rgba(0,0,0,' + Math.pow(v * v * (3 - 2 * v), 1.56) + ')')
  }
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = gradient
  ctx.fillRect(left - 8, top - 8, width + 16, height + 16)
  ctx.restore()
}
