import { DEFAULTS, geometry, morphGeometry } from './geometry.js'
import { fadeBody, material, tint } from './material.js'
import { pose, blendPose, eyes } from './motion.js'
import { drawPet } from './pets.js'

export { EXPRESSIONS } from './motion.js'

function ease(time) {
  const t = Math.min(1, Math.max(0, time))
  return t * t * (3 - 2 * t)
}

function paint(ctx, shape, state, field, look, time, headOnly = false) {
  const { body, head, neck, face } = shape
  const { lean, lift, angle, widen, scale } = state
  const top = Math.min(head.top, body.top) - 2
  const left = Math.min(head.left, body.left) - 2
  const width = Math.max(head.right, body.right) + 2 - left
  const height = Math.max(head.bottom, body.bottom) + 2 - top
  const bounds = { left, top, width, height }
  if (!headOnly) {
    const anchor = Math.max(12, body.bottom - neck.y)
    ctx.save()
    ctx.translate(body.cx, body.bottom)
    ctx.transform(1 + widen, 0, -lean / anchor, 1 + lift / anchor, 0, 0)
    ctx.translate(-body.cx, -body.bottom)
    tint(ctx, body.path, bounds, field, state.flash, body)
    fadeBody(ctx, body)
    ctx.restore()
  }

  ctx.save()
  ctx.translate(neck.x + lean, neck.y - lift)
  ctx.rotate(angle)
  ctx.scale(scale, scale)
  ctx.translate(-neck.x, -neck.y)
  tint(ctx, head.path, bounds, field, state.flash, head)
  if (face.size > 0) {
    ctx.clip(head.path)
    eyes(ctx, face, state, look, field.glow, time)
  }
  ctx.restore()
}

function color(config, pet) {
  const palette = config[pet + 'Color']
  return !palette || palette === 'match' ? config.palette : palette
}

/**
 * A renderer owns a single canvas. All clocks use caller-supplied seconds,
 * so pause, reduced motion, static previews and frame exports use one path.
 */
export function createRenderer(canvas) {
  let ctx = canvas.getContext('2d')
  let last,
    previous,
    shape,
    sourceShape,
    lastTime,
    wasEditing = false,
    motionTime = 0,
    phase = 0
  let shapeStart, poseStart, colorStart, petStart, previousColors
  const poses = {},
    sources = {},
    look = { x: 0, y: 0 },
    visible = {},
    startVisibility = {}

  function draw(settings, time = 0, options = {}) {
    if (!ctx) return
    const config = { ...DEFAULTS, ...settings }
    const { editing = false, reducedMotion = false, transition = true, zoom = 1 } = options
    const animate = !!last && transition && !editing && !reducedMotion && time >= lastTime
    const delta = lastTime == null ? 0 : Math.max(0, time - lastTime)
    if (lastTime == null || time < lastTime) {
      motionTime = time * config.speed
      phase = time * config.gradientSpeed
    } else if (!reducedMotion) {
      motionTime += delta * config.speed
      phase += delta * config.gradientSpeed
    }
    const now = reducedMotion || editing ? 0 : motionTime
    const mood = config.expression
    const target = geometry(config)
    if (!animate) {
      shapeStart = poseStart = colorStart = petStart = -Infinity
    } else {
      if (
        last.head !== config.head ||
        last.body !== config.body ||
        (last.palette !== config.palette && target !== previous)
      ) {
        shapeStart = time
        sourceShape = shape
      }
      if (last.expression !== mood || wasEditing) {
        poseStart = time
        Object.assign(sources, poses)
      }
      if (
        last.palette !== config.palette ||
        last.catColor !== config.catColor ||
        last.dogColor !== config.dogColor
      ) {
        colorStart = time
        previousColors = { main: last.palette, dog: color(last, 'dog'), cat: color(last, 'cat') }
      }
      if (last.dog !== config.dog || last.cat !== config.cat) {
        petStart = time
        Object.assign(startVisibility, visible)
      }
    }

    const turn = ease((time - poseStart) / 0.32)
    const transform = ease((time - shapeStart) / 0.44)
    const chroma = ease((time - colorStart) / 0.43)
    const join = ease((time - petStart) / 0.25)
    shape = transform < 1 ? morphGeometry(sourceShape, target, transform) : target
    const follow = animate ? 1 - Math.exp(-delta * 13) : 1
    look.x += ((reducedMotion || editing ? 0 : options.lookX || 0) - look.x) * follow
    look.y += ((reducedMotion || editing ? 0 : options.lookY || 0) - look.y) * follow
    const scale = Math.min(canvas.width / 600, canvas.height / 440) * zoom
    ctx.resetTransform()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2 - 300 * scale, canvas.height / 2 - 220 * scale)
    const dots = config.head === 'round' && config.headSize <= 0.7 && config.eyeSize <= 0.75
    const main = pose(mood, now, config.breathing, null, dots)
    if (editing) Object.assign(main, { lean: 0, lift: 0, angle: 0, widen: 0, scale: 1 })
    poses.main = blendPose(sources.main, main, turn)
    const field = material(config, phase, null, previousColors?.main, chroma)
    paint(ctx, shape, poses.main, field, look, now, options.headOnly)
    for (const pet of ['dog', 'cat']) {
      const end = !options.headOnly && config[pet] ? 1 : 0
      visible[pet] = join === 1 ? end : startVisibility[pet] + (end - startVisibility[pet]) * join
      if (visible[pet] <= 0) continue
      const targetPose = pose(mood, now, config.breathing, pet)
      poses[pet] = blendPose(sources[pet], targetPose, turn)
      const colors = material(config, phase, pet, previousColors?.[pet], chroma)
      drawPet(ctx, pet, shape.body, poses[pet], colors, now, look, visible[pet])
    }
    ctx.resetTransform()
    previous = target
    last = config
    lastTime = time
    wasEditing = editing
    return { shape, pose: poses.main }
  }

  function destroy() {
    ctx = canvas = last = previous = shape = sourceShape = undefined
  }
  return { draw, destroy }
}
