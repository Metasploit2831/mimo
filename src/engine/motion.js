export const EXPRESSIONS = [
  'idle',
  'happy',
  'angry',
  'curious',
  'sleepy',
  'surprised',
  'sad',
  'excited',
  'wink',
  'confused',
  'love',
  'shy',
  'bored',
  'scared',
  'thinking',
  'laughing',
  'proud',
  'dizzy',
  'suspicious',
  'relaxed',
  'listening',
  'speaking',
  'success',
  'error',
  'processing',
  'celebrating',
  'funny',
  'embarrassed',
]

// Four cubic segments with common landmarks let any pair of eyelids morph.
const pill = [
  0, -12, 6.8, -12, 7, -8.4, 7, 0, 7, 8.4, 6.8, 12, 0, 12, -6.8, 12, -7, 8.4, -7, 0, -7, -8.4, -6.8, -12, 0,
  -12,
]
const round = [
  0, -8, 4.4, -8, 8, -4.4, 8, 0, 8, 4.4, 4.4, 8, 0, 8, -4.4, 8, -8, 4.4, -8, 0, -8, -4.4, -4.4, -8, 0, -8,
]
const joy = [
  0, -7, 5, -7, 10, -1, 11, 5, 11.3, 6, 5, 6, 0, 6, -5, 6, -11.3, 6, -11, 5, -10, -1, -5, -7, 0, -7,
]
const arch = [
  0, -8, 7, -8, 11, -2, 11, 4, 10.5, 10, 6, 0.8, 0, 0.8, -6, 0.8, -10.5, 10, -11, 4, -11, -2, -7, -8, 0, -8,
]
const stern = [
  0, -4.2, 5, -4.2, 11, -4.4, 11, -3, 10, 4, 6, 8, 0, 8, -6, 8, -10, 4, -11, -3, -11, -4.4, -5, -4.2, 0, -4.2,
]
const sad = [0, -5, 6, -5, 10, 2, 10, 6, 9, 10, 6, 2, 0, 2, -6, 2, -9, 10, -10, 6, -10, 2, -6, -5, 0, -5]
const flat = [
  0, -2.6, 6, -2.6, 9, -2.6, 9, 0, 9, 2.6, 6, 2.6, 0, 2.6, -6, 2.6, -9, 2.6, -9, 0, -9, -2.6, -6, -2.6, 0,
  -2.6,
]
const heart = [
  0, -5, 4, -13, 12, -10, 11, -3, 11, 2, 6, 7, 0, 11, -6, 7, -11, 2, -11, -3, -12, -10, -4, -13, 0, -5,
]
const diamond = [0, -13, 2, -5, 4, -2, 11, 0, 4, 2, 2, 5, 0, 13, -2, 5, -4, 2, -11, 0, -4, -2, -2, -5, 0, -13]
const closed = [0, 1, 7, 1, 10, -5, 10, -1, 10, 3, 6, 7, 0, 7, -6, 7, -10, 3, -10, -1, -10, -5, -7, 1, 0, 1]

const { sin, cos, abs, pow } = Math

function blink(t, period) {
  const phase = (t + period * 0.22) % period
  const close = Math.max(0, 1 - abs(phase - period * 0.89) / 0.105)
  return 1 - 0.88 * close * close * (3 - 2 * close)
}

// These poses are continuous functions of local time. Fast gestures use brief
// pulses and asymmetric recovery curves to avoid a mechanical loop.
/** @param {'cat'|'dog'|null} [pet] */
export function pose(mood, t, breathing = 1, pet = null, dots = false) {
  const dog = pet === 'dog',
    cat = pet === 'cat'
  const offset = dog ? 1.8 : cat ? 4.2 : 0.1
  const clock = t + (dog ? 0.18 : cat ? 0.47 : 0)
  const breath = breathing * (0.76 * sin(clock * 1.67 + offset) + 0.24 * sin(clock * 3.05 + offset * 0.7))
  const slow = sin(clock * 1.9),
    beat = sin(clock * 3.4),
    pulse = (1 + beat) * 0.5
  let angle = breath * 0.012,
    lean = 0,
    lift = 2 * breath,
    scale = 1,
    widen = 0
  let gazeX = 0,
    gazeY = 0,
    flash = 0,
    excitement = 0
  const resting = pet || dots ? round : pill
  const eye = (side) => ({
    form: resting,
    dx: 0,
    dy: 0,
    x: dots ? 0.9 : 1,
    y: dots ? 0.9 : 1,
    angle: 0,
    side,
    spiral: 0,
  })
  const l = eye(-1),
    r = eye(1)
  function both(form, sx = 1, sy = sx) {
    l.form = r.form = form
    l.x = r.x = sx
    l.y = r.y = sy
  }
  function frown(theta) {
    l.angle = theta
    r.angle = -theta
  }
  switch (mood) {
    case 'happy':
      both(joy, 1.08, 1 + 0.1 * beat)
      frown(0.1)
      lift += 3 + 6 * pow(pulse, 2)
      angle += 0.055 * slow
      scale += 0.02 * beat
      flash = 0.05 * pulse
      excitement = 0.6
      break
    case 'angry':
      both(stern, 1.08, 1)
      frown(0.34)
      lift -= 5 + 2 * slow
      widen = 0.045
      scale = 0.98
      lean = sin(clock * 28) * 2 * pow(pulse, 5)
      gazeY = 2
      excitement = 0.35
      break
    case 'curious':
      r.y *= 1.12
      l.y *= 0.86
      angle = 0.21 + 0.08 * slow
      lean = -4
      lift += 1 + 3 * beat
      gazeX = 2
      gazeY = -2
      break
    case 'sleepy':
      both(flat, 1.13, 0.95)
      angle = -0.13 + 0.055 * slow
      lift -= 5 + 6 * pow(pulse, 3)
      gazeY = 3
      break
    case 'surprised':
      both(pill, 1.05, 1.38)
      lift += 7 + 6 * pow(pulse, 5)
      scale = 1.035
      widen = -0.035
      gazeY = -2
      flash = 0.1 * pow(pulse, 4)
      excitement = 0.48
      break
    case 'sad':
      both(round, 0.8)
      angle = -0.055
      lift -= 9 + 2 * slow
      gazeY = 3
      scale = 0.96
      widen = 0.04
      break
    case 'excited':
      both(arch)
      angle = 0.11 * sin(clock * 5.6)
      lift += 5 + 10 * abs(sin(clock * 4.25))
      scale = 1 + 0.035 * beat
      flash = 0.1 * pulse
      excitement = 1
      break
    case 'wink':
      r.form = flat
      r.angle = -0.11
      r.x = 1.15
      angle = 0.095 + 0.08 * slow
      lift += 2 * beat
      lean = 2
      break
    case 'confused':
      l.dy = 4
      r.dy = -4
      l.y *= 0.7
      r.y *= 1.12
      angle = -0.175 + 0.11 * slow
      gazeX = -1.5
      lift -= 2
      lean = -3 * slow
      break
    case 'love':
      both(heart, 0.95 + 0.09 * pulse)
      angle = 0.035 * slow
      lift += 4 * pulse
      flash = 0.08 * pulse
      excitement = 0.52
      break
    case 'shy':
      both(resting, 0.83, 0.68)
      lift -= 5
      angle = 0.16 + 0.06 * slow
      gazeX = -3
      gazeY = 3
      lean = -3
      break
    case 'bored':
      both(stern, 1, 0.64)
      lift -= 6
      angle = -0.052
      gazeX = 3 * cos(clock * 1.4)
      gazeY = 1
      break
    case 'scared':
      both(pill, 0.76, 1.22)
      widen = -0.04
      lift -= 3
      lean = 2.2 * sin(clock * 23)
      gazeX = 2 * sin(clock * 4.3)
      angle = 0.025 * sin(clock * 22)
      excitement = 0.4
      break
    case 'thinking':
      l.dy = 2
      r.dy = -2
      l.y *= 0.87
      angle = -0.13 + 0.035 * slow
      gazeX = 3
      gazeY = -3
      lift += 2 * slow
      break
    case 'laughing':
      both(joy, 0.95, 1.08)
      angle = -0.095 + 0.045 * sin(clock * 6.1)
      lift += 4 + 6 * sin(clock * 12) * (0.65 + 0.35 * slow)
      widen = 0.035 * cos(clock * 12)
      flash = 0.06 * pulse
      excitement = 0.8
      break
    case 'proud':
      both(joy, 0.92, 0.8)
      lift += 8
      gazeY = -3
      angle = -0.09
      widen = 0.065
      scale = 1.02
      break
    case 'dizzy':
      both(round, 1.23)
      l.spiral = r.spiral = 1
      angle = 0.22 * sin(clock * 4.3)
      lift += 4 * cos(clock * 4.3)
      lean = 5 * sin(clock * 4.3)
      break
    case 'suspicious':
      both(stern, 1.1, 0.65)
      frown(0.2)
      r.y = 0.43
      r.dy = -2
      angle = 0.065
      gazeX = -3.5
      lift -= 5
      break
    case 'relaxed':
      both(closed, 0.84)
      angle = 0.06 * slow
      lift += 3.5 * slow
      widen = 0.012
      break
    case 'listening':
      both(resting, 0.95, 1 + 0.15 * pulse)
      angle = -0.12 + 0.05 * slow
      gazeX = -2
      lean = -4
      lift += 2 * beat
      break
    case 'speaking':
      l.y = r.y = 0.78 + 0.2 * sin(clock * 12) + 0.16 * sin(clock * 16.3)
      angle = 0.072 * slow
      lift += 2.8 * sin(clock * 9.4) + 2
      flash = 0.09 * pulse
      break
    case 'success':
      both(arch)
      lift += 6 - 8 * pow(pulse, 6)
      gazeY = -1.5 + 2 * beat
      flash = 0.1 * (1 - pulse)
      widen = 0.025
      excitement = 0.7
      break
    case 'error':
      both(sad)
      angle = 0.08 * sin(clock * 12) * pow(pulse, 2)
      lift -= 4
      lean = sin(clock * 12) * pow(pulse, 2) * 6
      break
    case 'processing':
      both(round, 0.85)
      l.dy = 3 * sin(clock * 5.4)
      r.dy = -l.dy
      l.y += l.dy * 0.09
      r.y += r.dy * 0.09
      gazeX = 3 * cos(clock * 2)
      flash = 0.08 * pulse
      break
    case 'celebrating':
      both(diamond, 0.8 + 0.2 * pulse)
      lift += 9 + 6 * beat
      angle = 0.165 * beat
      lean = 4 * beat
      flash = 0.09 * pulse
      excitement = 1
      break
    case 'funny':
      l.form = joy
      r.form = round
      r.y = 1.2
      angle = -0.17 + 0.08 * beat
      lift += 4 * beat
      gazeY = 1
      break
    case 'embarrassed':
      both(closed, 0.88)
      frown(-0.2)
      lift -= 7
      angle = 0.14
      gazeY = 3
      lean = -4 * slow
      flash = 0.09 * pulse
      break
    default:
      gazeX = 0.6 * sin(clock * 0.92)
      gazeY = 0.55 * sin(clock * 1.28)
  }
  if (pet) {
    // A floppy, eager companion and a more understated, contrary cat.
    const direction = cat ? -0.76 : 1.1
    angle = angle * direction + 0.028 * sin(clock * (cat ? 1.4 : 2.8) + offset)
    lean *= direction
    lift = lift * (cat ? 0.65 : 1.1) + excitement * (dog ? 5 : 2) * sin(clock * (dog ? 6 : 4.1))
    gazeX += cat ? -0.75 : 0.75
    widen *= cat ? 0.7 : 1.12
  }
  if (pet) {
    for (const eye of [l, r]) {
      if (eye.form === flat || eye.form === closed || eye.form === sad) {
        eye.y *= 1.32
        eye.x *= 1.14
      }
    }
  }
  const shutter = blink(t, dog ? 3.14 : cat ? 5.3 : 4.25)
  l.y *= shutter
  r.y *= shutter
  return { angle, lean, lift, scale, widen, gazeX, gazeY, flash, excitement, l, r }
}

export function blendPose(from, to, mix) {
  if (!from || mix >= 1) return to
  const lerp = (a, b) => a + (b - a) * mix
  const next = { ...to }
  for (const key of Object.keys(to)) {
    if (key === 'r' || key === 'l') {
      const a = from[key],
        b = to[key]
      const eye = { ...b }
      for (const param of Object.keys(b)) {
        if (param === 'form') {
          if (a.form !== b.form) eye.form = a.form.map((x, i) => lerp(x, b.form[i]))
        } else eye[param] = lerp(a[param], b[param])
      }
      next[key] = eye
    } else next[key] = lerp(from[key], to[key])
  }
  return next
}

export function eyes(ctx, face, pose, look, glow, time) {
  const { x, y, spacing, size } = face
  const safety = Math.min(1, size)
  const dx = Math.max(-4, Math.min(4, pose.gazeX + look.x * 4)) * safety
  const dy = Math.max(-4, Math.min(4, pose.gazeY + look.y * 4)) * safety
  ctx.save()
  for (const eye of [pose.l, pose.r]) {
    ctx.save()
    ctx.translate(x + spacing * eye.side + dx + eye.dx * size, y + dy + eye.dy * size)
    ctx.rotate(eye.angle)
    ctx.scale(eye.x * size, eye.y * size)
    const r = 17 + glow * 22
    const corona = ctx.createRadialGradient(0, 0, 3, 0, 0, r)
    corona.addColorStop(0, 'rgba(255,255,255,' + glow * 0.88 + ')')
    corona.addColorStop(0.36, 'rgba(255,255,255,' + glow * 0.36 + ')')
    corona.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = corona
    ctx.fillRect(-r, -r, 2 * r, 2 * r)
    if (eye.spiral < 1) {
      ctx.save()
      ctx.globalAlpha *= 1 - eye.spiral
      const v = eye.form
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.moveTo(v[0], v[1])
      for (let i = 2; i < v.length; i += 6)
        ctx.bezierCurveTo(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5])
      ctx.fill()
      ctx.restore()
    }
    if (eye.spiral > 0) {
      ctx.globalAlpha *= eye.spiral
      ctx.rotate(time * 5)
      ctx.lineCap = 'round'
      ctx.lineWidth = 2.5
      ctx.strokeStyle = '#fff'
      ctx.beginPath()
      for (let i = 0; i <= 36; i++) {
        const a = i * 0.27,
          d = i * 0.23
        ctx.lineTo(d * cos(a), d * sin(a))
      }
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()
}
