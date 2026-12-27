// All editable anchors live in local units relative to the neck. The renderer,
// SVG editor and downloadable components share the exact same spline.
export const DEFAULTS = {
  head: 'round',
  body: 'soft',
  headPoints: null,
  bodyPoints: null,
  headSize: 1,
  headX: 0,
  headY: 0,
  bodyWidth: 1,
  bodyHeight: 1,
  eyeSize: 1,
  eyeSpacing: 1,
  palette: 'mint',
  dog: true,
  cat: true,
  dogColor: 'ocean',
  catColor: 'plum',
  frost: 0.15,
  glow: 0.65,
  flow: 0.35,
  gradientSpeed: 1,
  speed: 1,
  breathing: 1,
  expression: 'idle',
}

const profiles = {
  mint: { headSize: 0.65, eyeSize: 0.7, eyeSpacing: 1.32, bodyWidth: 1.23, bodyHeight: 1.04 },
  candy: { head: 'squircle', headSize: 1.12, bodyWidth: 0.77, bodyHeight: 1.07, expression: 'happy' },
  ember: {
    head: 'spiked',
    body: 'wide',
    bodyWidth: 1.12,
    bodyHeight: 1.05,
    eyeSpacing: 1.23,
    expression: 'angry',
  },
  ocean: {
    head: 'capsule',
    headSize: 1.07,
    body: 'slim',
    eyeSize: 1.31,
    eyeSpacing: 0.9,
    expression: 'surprised',
  },
  sunset: { head: 'drop', body: 'slim', bodyWidth: 1.12, bodyHeight: 1.02, expression: 'happy' },
  aurora: {
    head: 'tilted',
    bodyWidth: 0.75,
    bodyHeight: 1.1,
    eyeSize: 1.21,
    eyeSpacing: 1.17,
    expression: 'curious',
  },
  plum: {
    head: 'arch',
    body: 'wide',
    bodyWidth: 1.04,
    bodyHeight: 1.07,
    eyeSpacing: 1.15,
    expression: 'bored',
  },
}
export const PALETTES = Object.keys(profiles)
export function preset(name) {
  const palette = PALETTES.includes(name) ? name : 'mint'
  return { ...DEFAULTS, palette, dog: false, cat: false, ...profiles[palette] }
}

const { sin, cos, min, max, hypot, abs } = Math
const clamp = (x, lo, hi) => max(lo, min(hi, x))
const mix = (a, b, t) => a + (b - a) * t
const mixPoint = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
const distance = (a, b) => hypot(a[0] - b[0], a[1] - b[1])
const symmetric = (right) => [
  ...right,
  ...right
    .slice(1, -1)
    .reverse()
    .map(([x, y]) => [-x, y]),
]
const heads = {
  round: Array.from({ length: 12 }, (_, i) => [
    65 * sin((i * Math.PI) / 6),
    -59 - 70 * cos((i * Math.PI) / 6),
  ]),
  capsule: symmetric([
    [0, -150],
    [31, -140],
    [45, -109],
    [46, -70],
    [45, -30],
    [31, 1],
    [0, 11],
  ]),
  drop: symmetric([
    [0, -144],
    [27, -124],
    [49, -86],
    [61, -46],
    [57, -15],
    [36, 5],
    [0, 11],
  ]),
  squircle: symmetric([
    [0, -123],
    [39, -115],
    [64, -88],
    [69, -56],
    [64, -17],
    [40, 6],
    [0, 11],
  ]),
  tilted: [
    [0, -100],
    [40, -85],
    [71, -51],
    [75, -19],
    [54, 5],
    [16, 10],
    [-29, 0],
    [-67, -25],
    [-76, -56],
    [-57, -87],
    [-30, -99],
  ],
  spiked: symmetric([
    [0, -115],
    [10, -128],
    [19, -114],
    [29, -126],
    [37, -113],
    [48, -127],
    [54, -111],
    [65, -100],
    [69, -61],
    [66, -18],
    [45, 5],
    [0, 10],
  ]),
  arch: symmetric([
    [0, -114],
    [31, -100],
    [54, -62],
    [62, -15],
    [58, 5],
    [0, 11],
  ]),
}
const bodies = {
  soft: symmetric([
    [0, 0],
    [50, 9],
    [81, 34],
    [98, 76],
    [104, 130],
    [105, 169],
    [92, 198],
    [0, 198],
  ]),
  wide: symmetric([
    [0, 0],
    [36, 7],
    [107, 8],
    [137, 21],
    [149, 53],
    [152, 124],
    [152, 169],
    [136, 198],
    [0, 198],
  ]),
  slim: symmetric([
    [0, 0],
    [27, 12],
    [46, 44],
    [58, 95],
    [68, 166],
    [56, 198],
    [0, 198],
  ]),
}
export const HEADS = Object.keys(heads)
export const BODIES = Object.keys(bodies)

// Limit tangents at tightly spaced anchors. Both neighboring cubics share the
// same tangent, including the pair at the seam, so the entire contour is C1.
function spline(points) {
  const n = points.length
  const tangents = points.map((p, i) => {
    const a = points[(i + n - 1) % n],
      b = points[(i + 1) % n]
    const u = distance(a, p),
      v = distance(p, b)
    const k = (0.339 * 2 * u * v) / ((u + v) * distance(a, b) || 1)
    return [(b[0] - a[0]) * k, (b[1] - a[1]) * k]
  })
  return points.map((p, i) => {
    const next = (i + 1) % n,
      q = points[next],
      m = tangents[i],
      t = tangents[next]
    return [p, [p[0] + m[0], p[1] + m[1]], [q[0] - t[0], q[1] - t[1]], q]
  })
}
function pathData(curves) {
  let d = 'M' + curves[0][0]
  for (const [, b, c, q] of curves) d += 'C' + b + ' ' + c + ' ' + q
  return d + 'Z'
}
export function path(points) {
  return new Path2D(pathData(spline(points)))
}

function outline(curves, steps = 10) {
  const samples = []
  for (const [a, b, c, d] of curves) {
    for (let i = 0; i < steps; i++) {
      const t = i / steps,
        s = 1 - t,
        A = s * s * s,
        B = 3 * t * s * s,
        C = 3 * s * t * t,
        D = t * t * t
      samples.push([A * a[0] + B * b[0] + C * c[0] + D * d[0], A * a[1] + B * b[1] + C * c[1] + D * d[1]])
    }
  }
  return samples
}
function shape(points, steps = 10) {
  const curves = spline(points),
    d = pathData(curves),
    samples = outline(curves, steps)
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const [x, y] of samples) {
    left = min(left, x)
    right = max(right, x)
    top = min(top, y)
    bottom = max(bottom, y)
  }
  return {
    points,
    d,
    samples,
    path: typeof Path2D === 'undefined' ? null : new Path2D(d),
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
  }
}

// Find the horizontal intervals entirely inside the contour over a band's
// full height. Between successive vertices all edges are linear, so testing
// those scanlines plus both ends of the band also handles concave edits.
function insideBands(samples, top, bottom) {
  let spans = [[-Infinity, Infinity]]
  const rows = [top, bottom]
  for (const [, y] of samples) if (y > top && y < bottom) rows.push(y)
  for (const y of rows) {
    const hits = []
    let [x0, y0] = samples[samples.length - 1]
    for (const [x1, y1] of samples) {
      if (y0 > y !== y1 > y) hits.push(mix(x0, x1, (y - y0) / (y1 - y0)))
      x0 = x1
      y0 = y1
    }
    hits.sort((a, b) => a - b)
    const next = []
    for (const [left, right] of spans) {
      for (let i = 1; i < hits.length; i += 2) {
        const l = max(left, hits[i - 1]),
          r = min(right, hits[i])
        if (r > l) next.push([l, r])
      }
    }
    if (!next.length) return []
    spans = next
  }
  return spans
}
function fitFace(head, kind, scale, eyeSize, eyeSpacing) {
  const cy = head.cy + head.height * ({ drop: 0.08, arch: 0.06, spiked: 0.04 }[kind] || 0)
  const desiredSize = scale * eyeSize,
    desiredSpacing = 24 * scale * eyeSpacing
  // Reserve room for tall surprised eyes, heart shapes, and small gaze shifts.
  for (const ratio of [1, 0.9, 0.75, 0.6, 0.45, 0.3, 0.2, 0.1]) {
    const size = desiredSize * ratio,
      h = 17 * size + 4,
      w = 12 * size + 4
    let best,
      score = Infinity
    for (const offset of [0, 0.05, -0.05, 0.1, -0.1, 0.18, -0.18, 0.26, -0.26, 0.34, -0.34]) {
      const y = cy + offset * head.height
      if (y - h <= head.top || y + h >= head.bottom) continue
      for (const [l, r] of insideBands(head.samples, y - h, y + h)) {
        const spacing = min(max(desiredSpacing, 10 * size + 1), (r - l) / 2 - w)
        if (spacing < 10 * size + 0.99) continue
        const x = clamp(head.cx, l + w + spacing, r - w - spacing)
        const cost = hypot(x - head.cx, y - cy, 1.5 * max(0, desiredSpacing - spacing))
        if (cost < score) {
          best = { x, y, spacing, size }
          score = cost
        }
      }
      if (score < 0.001) break
    }
    if (best) return best
  }
  // Explicitly signal an impossibly small user-supplied outline to the editor.
  return { x: head.cx, y: head.cy, spacing: 0, size: 0 }
}

function validPoints(points) {
  return (
    Array.isArray(points) &&
    points.length >= 4 &&
    points.length <= 48 &&
    points.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
  )
}

// Anchor coordinates stay independent from proportions. The shoulders follow
// horizontal head movement, while the feet remain planted at the same x.
function assemble(config) {
  const {
    head,
    body,
    headPoints,
    bodyPoints,
    headX,
    headY,
    headSize,
    bodyWidth,
    bodyHeight,
    eyeSpacing,
    eyeSize,
  } = config
  const h = validPoints(headPoints) ? headPoints : HEADS.includes(head) ? heads[head] : heads.round
  const b = validPoints(bodyPoints) ? bodyPoints : BODIES.includes(body) ? bodies[body] : bodies.soft
  const lift = min(0, headY + 4)
  const height = bodyHeight - lift / 198
  const extent = [...h.map((p) => p[1] * headSize + headY), ...b.map((p) => p[1] * height + lift)]
  const top = min(...extent),
    bottom = max(...extent)
  // Fit extremes without cropping the head or changing size when pets appear.
  const fit = min(1, 366 / max(1, bottom - top))
  const origin = clamp(390 - 198 * bodyHeight * fit, 40 - top * fit, 406 - bottom * fit)
  const neck = { x: 300 + headX, y: origin + headY * fit }
  const hs = headSize * fit
  const hx = min(hs, 215 / max(1, ...h.map((p) => abs(p[0]))))
  const bw = min(bodyWidth, 216 / max(1, ...b.map((p) => abs(p[0]))))
  const toHead = ([x, y]) => [neck.x + x * hx, neck.y + y * hs]
  const toBody = ([x, y]) => [300 + headX * (1 - y / 198) + x * bw, origin + (lift + y * height) * fit]
  const H = shape(h.map(toHead)),
    B = shape(b.map(toBody))
  H.anchors = h
  B.anchors = b
  H.local = ([x, y]) => [(x - neck.x) / hx, (y - neck.y) / hs]
  B.local = ([x, y]) => {
    const v = ((y - origin) / fit - lift) / height
    return [(x - 300 - headX * (1 - v / 198)) / bw, v]
  }
  return { head: H, body: B, face: fitFace(H, head, hs, eyeSize, eyeSpacing), neck }
}

const geometryCache = new Map()
export function geometry(config) {
  const c = { ...DEFAULTS, ...config }
  const key = JSON.stringify([
    c.head,
    c.body,
    c.headPoints,
    c.bodyPoints,
    c.headSize,
    c.headX,
    c.headY,
    c.bodyWidth,
    c.bodyHeight,
    c.eyeSize,
    c.eyeSpacing,
  ])
  if (geometryCache.has(key)) return geometryCache.get(key)
  const result = assemble(c)
  if (geometryCache.size >= 24) geometryCache.delete(geometryCache.keys().next().value)
  geometryCache.set(key, result)
  return result
}

// Preset silhouettes have different vertex counts. Match by normalized arc
// length, starting at twelve o'clock and walking clockwise around both shapes.
const samplesByShape = new WeakMap()
function resample(part) {
  if (samplesByShape.has(part)) return samplesByShape.get(part)
  const pts = part.samples
  const lengths = [0]
  for (let i = 0; i < pts.length; i++) lengths.push(lengths[i] + distance(pts[i], pts[(i + 1) % pts.length]))
  const result = []
  for (let i = 0, j = 0; i < 64; i++) {
    const s = (i / 64) * lengths[pts.length]
    while (j < pts.length - 1 && lengths[j + 1] < s) j++
    result.push(
      mixPoint(pts[j], pts[(j + 1) % pts.length], (s - lengths[j]) / (lengths[j + 1] - lengths[j] || 1)),
    )
  }
  samplesByShape.set(part, result)
  return result
}
function blendShape(a, b, t) {
  const from = resample(a),
    to = resample(b)
  return shape(
    from.map((p, i) => mixPoint(p, to[i], t)),
    3,
  )
}
export function morphGeometry(a, b, t) {
  if (a === b || t >= 1) return b
  if (t <= 0) return a
  const face = {},
    neck = {}
  for (const key of ['x', 'y', 'spacing', 'size']) face[key] = mix(a.face[key], b.face[key], t)
  for (const key of ['x', 'y']) neck[key] = mix(a.neck[key], b.neck[key], t)
  return { head: blendShape(a.head, b.head, t), body: blendShape(a.body, b.body, t), face, neck }
}
