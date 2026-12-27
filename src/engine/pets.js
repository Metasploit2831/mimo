import { tint } from './material.js'
import { eyes } from './motion.js'

// Tail and ear control points stay on the same contour as the torso to avoid
// opaque seams where pieces meet. Units here run from crown (0) to paws (100).
function puppy(wag, flop) {
  const earA = 'C-16 0 -34 ' + (17 + flop) + ' -33 27 C-32 36 -23 39 -18 33'
  const earB = 'C24 39 33 34 33 27 C33 ' + (16 - flop) + ' 15 0 0 0'
  const tail =
    'C-52 96 -59 72 ' +
    (-49 + wag) +
    ' 59 C' +
    (-43 + wag) +
    ' 50 ' +
    (-35 + wag) +
    ' 54 ' +
    (-37 + wag) +
    ' 62 Q-42 73 -37 84'
  return {
    body: new Path2D(
      'M-29 99 ' +
        tail +
        ' Q-38 65 -20 44 Q-16 40 -18 33 C-23 39 -32 36 -33 27 C-34 ' +
        (17 + flop) +
        ' -16 0 0 0 C15 0 33 ' +
        (16 - flop) +
        ' 33 27 C33 34 24 39 21 34 Q20 39 18 42 C30 61 34 79 27 91 Q23 100 12 100 Q-12 101 -29 99 Z',
    ),
    ears: new Path2D('M0 0 ' + earA + ' C-13 21 -14 5 0 0 Z M21 34 ' + earB + ' C16 3 22 26 21 34 Z'),
  }
}

function kitten(wag) {
  const tail =
    'C43 68 ' +
    (33 + wag) +
    ' 59 ' +
    (36 + wag) +
    ' 55 C' +
    (40 + wag) +
    ' 50 ' +
    (51 + wag) +
    ' 59 51 70 C51 86 42 98 25 99'
  return {
    body: new Path2D(
      'M-32 22 Q-26 -6 -17 3 L-6 11 Q0 10 6 11 L17 3 Q26 -6 32 22 Q38 38 23 49 Q36 62 37 78 ' +
        tail +
        ' Q1 101 -21 99 C-37 98 -40 84 -36 70 Q-31 56 -22 49 Q-36 41 -34 29 Q-34 26 -32 22 Z',
    ),
  }
}

const bounds = { left: -65, top: -3, width: 128, height: 106 }
const catFace = { x: 0, y: 30, spacing: 8.6, size: 0.32 }
const dogFace = { x: 4, y: 25, spacing: 8.2, size: 0.31 }

export function drawPet(ctx, kind, body, pose, field, time, look, visibility) {
  const dog = kind === 'dog'
  const { lift, lean, angle, widen, excitement } = pose
  const x = dog ? Math.max(82, body.left - 26) : Math.min(530, body.right + 26)
  const size = dog ? 1 : 0.9
  const wag = dog
    ? 6 * Math.sin(4.1 * time) + excitement * 4 * Math.sin(9 * time)
    : 3 * Math.sin(2.2 * time + 1) + excitement * 3 * Math.sin(4.1 * time)
  const pet = dog ? puppy(wag, 1.8 * Math.sin(time * 2.8) + lift * 0.18) : kitten(wag)
  const face = dog ? dogFace : catFace
  ctx.save()
  ctx.translate(x + lean * 0.5, body.bottom - 2)
  ctx.scale(size, size)
  ctx.globalAlpha *= visibility
  ctx.scale(0.86 + 0.14 * visibility, 0.74 + 0.26 * visibility)
  // Keep each pet planted while the crown leans in response to Mimo.
  ctx.transform(1 + widen, 0, -angle * 0.44, 1 + lift * 0.005, 0, 0)
  ctx.translate(0, -100)
  tint(ctx, pet.body, bounds, field, pose.flash)
  if (dog) {
    const milk = ctx.createLinearGradient(0, 0, 0, 38)
    milk.addColorStop(0, 'rgba(255,255,255,.12)')
    milk.addColorStop(1, 'rgba(255,255,255,.58)')
    ctx.fillStyle = milk
    ctx.fill(pet.ears)
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,.93)'
    ctx.lineCap = 'round'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    for (const side of [-1, 1])
      for (const dir of [-1, 1]) {
        ctx.moveTo(side * 18, 35 + dir * 2)
        ctx.lineTo(side * 24, 35 + dir * 3.3)
      }
    ctx.stroke()
  }
  eyes(ctx, face, pose, look, field.glow, time)
  ctx.restore()
}
