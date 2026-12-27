import bundledRuntime from 'virtual:mimo-runtime'
import { EXPRESSIONS, createRenderer } from './engine/render.js'
import { HEADS, BODIES, PALETTES } from './engine/geometry.js'
import type { Config } from './types'

export const codeFormats = {
  react: {
    name: 'React / TypeScript',
    filename: 'mimo.tsx',
    language: 'tsx',
    hint: 'Save as mimo.tsx in a React project. Import the default component and render it in any container.',
    example:
      'import MimoCharacter from "./mimo"\n\nexport default function Assistant() {\n  return <MimoCharacter />\n}',
  },
  html: {
    name: 'Standalone HTML',
    filename: 'mimo.html',
    language: 'markup',
    hint: 'Open the file in a browser. You can also embed it in an iframe. Call window.mimo to control it from the page.',
    example: 'window.mimo.setExpression("happy")',
  },
  js: {
    name: 'JavaScript module',
    filename: 'mimo.js',
    language: 'javascript',
    hint: 'Serve the module with your site. Mount it inside an empty element, then call destroy() on removal.',
    example:
      'import { createMimo } from "./mimo.js"\n\nconst mimo = createMimo().mount(\n  document.querySelector("#assistant")\n)\nmimo.setState("processing")',
  },
  component: {
    name: 'Web Component',
    filename: 'mimo-element.js',
    language: 'javascript',
    hint: 'Load the script once on your page. Set the expression attribute or call the element’s mimo API.',
    example: '<script src="mimo-element.js"></script>\n<mimo-character></mimo-character>',
  },
  framer: {
    name: 'Framer',
    filename: 'Mimo.tsx',
    language: 'tsx',
    hint: 'Create a code component in Framer, replace its contents with this file and drag Mimo onto your canvas. The character fits the frame.',
    example: '<MimoCharacter expression="curious" />',
  },
  json: {
    name: 'JSON configuration',
    filename: 'mimo.json',
    language: 'json',
    hint: 'Pair this configuration with the JavaScript module. Load the file from your site, then pass its data into createMimo.',
    example:
      'import { createMimo } from "./mimo.js"\nconst config = await fetch("./mimo.json")\n  .then(response => response.json())\ncreateMimo(config).mount(document.body)',
  },
} as const

export type CodeFormat = keyof typeof codeFormats
export type ExportOptions = { sound: boolean; background: string }
export const defaultExport = { sound: false, background: 'transparent' }

function union(list: string[]) {
  return list.map((name) => JSON.stringify(name)).join(' | ')
}

function types() {
  return `
export type Expression = ${union(EXPRESSIONS)}
export type Palette = ${union(PALETTES)}
type Friend = "dog" | "cat"
type Size = number | string
type Point = [number, number]
type AssistantState = "waiting" | "listening" | "processing" | "generating"
  | "complete" | "error" | "confirmation" | "inactive"

export interface MimoOptions {
  expression?: Expression
  palette?: Palette
  head?: ${union(HEADS)}
  body?: ${union(BODIES)}
  headPoints?: Point[] | null
  bodyPoints?: Point[] | null
  headSize?: number
  headX?: number
  headY?: number
  bodyWidth?: number
  bodyHeight?: number
  eyeSize?: number
  eyeSpacing?: number
  dog?: boolean
  cat?: boolean
  companions?: Friend[]
  dogColor?: Palette | "match"
  catColor?: Palette | "match"
  frost?: number
  glow?: number
  flow?: number
  speed?: number
  gradientSpeed?: number
  breathing?: number
  sound?: boolean
  width?: Size
  height?: Size
  background?: string
}

export interface MimoHandle {
  mount(host: HTMLElement): MimoHandle
  update(options: MimoOptions): MimoHandle
  getConfig(): MimoOptions
  getCanvas(): HTMLCanvasElement | null
  setExpression(name: Expression): MimoHandle
  setPalette(name: Palette): MimoHandle
  setState(name: AssistantState | Expression): MimoHandle
  setSpeed(speed: number): MimoHandle
  setSize(width: Size, height?: Size): MimoHandle
  setCompanions(friends: Friend[]): MimoHandle
  setCompanionColor(friend: Friend, palette: Palette | "match"): MimoHandle
  pause(): MimoHandle
  resume(): MimoHandle
  destroy(): void
}`
}

// A single browser bundle travels with every code export. No script loader,
// eval, CDN or external runtime is needed in the receiving app.
function reactSource(config: string, framer: boolean) {
  const annotations = framer
    ? `/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 450
 * @framerIntrinsicHeight 330
 */
`
    : ''
  return `"use client"

import * as React from "react"

export const character: MimoOptions = ${config}

type MimoProps = MimoOptions & {
  style?: React.CSSProperties
  className?: string
}

${annotations}export function MimoCharacter({
  style, className, width = "100%", height = "auto", ...props
}: MimoProps) {
  const host = React.useRef<HTMLDivElement>(null)
  const instance = React.useRef<MimoHandle | null>(null)
  const initial = React.useRef(props)

  React.useEffect(() => {
    const mimo = createMimo({
      ...initial.current,
      width: "100%", height: "100%"
    }).mount(host.current!)
    instance.current = mimo
    return () => {
      instance.current = null
      mimo.destroy()
    }
  }, [])

  React.useEffect(() => {
    instance.current?.update({ ...character, ...props })
  }, [props])

  return <div
    ref={host}
    className={className}
    style={{ width, height, aspectRatio: "600/440", ...style }}
  />
}

export default MimoCharacter

export function createMimo(options: MimoOptions = {}): MimoHandle {
  return Mimo.createMimo({ ...character, ...options })
}

${types()}

// Mimo SDK · compiled portable runtime
// @ts-ignore Generated JavaScript has a typed public API above.
${bundledRuntime.trim()}
`
}

function moduleSource(config: string) {
  return `// Mimo SDK · browser module
export function createMimo(options = {}) {
  return Mimo.createMimo({ ...character, ...options })
}

export const character = ${config}

// Mimo SDK · compiled portable runtime
${bundledRuntime.trim()}

export const { EXPRESSIONS, PALETTES, assistantStates, preset } = Mimo
`
}

function componentSource(config: string) {
  return `// Use <mimo-character> anywhere in your page.
(() => {
  if (customElements.get("mimo-character")) return

  class MimoCharacter extends HTMLElement {
    constructor() {
      super()
      const root = this.attachShadow({ mode: "open" })
      root.innerHTML = '<style>:host{display:block;aspect-ratio:600/440}</style><div style="width:100%;height:100%"></div>'
      this.host = root.lastElementChild
      this.mimo = Mimo.createMimo({ ...character, height: "100%" })
    }

    static get observedAttributes() {
      return ["expression", "palette", "sound", "dog", "cat",
        "dog-color", "cat-color", "speed", "frost", "glow", "flow", "background"]
    }

    connectedCallback() { this.mimo.mount(this.host) }
    disconnectedCallback() { this.mimo.destroy() }

    attributeChangedCallback(attribute, _old, value) {
      const key = attribute.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
      const fallback = character[key]
      let next = value
      if (typeof fallback === "boolean") next = value !== "false"
      if (typeof fallback === "number") next = Number(value)
      this.mimo.update({ [key]: value == null ? fallback : next })
    }
  }

  const character = ${config.replaceAll('\n', '\n  ')}

  // Mimo SDK · compiled portable runtime
  ${bundledRuntime.trim()}

  customElements.define("mimo-character", MimoCharacter)
})()
`
}

function htmlSource(config: string) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mimo</title>
  <style>
    body { margin: 0; display: grid; place-items: center; min-height: 100vh; }
    #assistant { width: min(100%, 120vh); }
  </style>
</head>
<body>
  <main id="assistant"></main>
  <script>
    const character = ${config.replaceAll('\n', '\n    ')}

    // Mimo SDK · compiled portable runtime
    ${bundledRuntime.trim().replace(/<\/script/gi, '<\\/script')}

    document.body.style.background = character.background
    window.mimo = Mimo.createMimo(character)
      .mount(document.getElementById("assistant"))
  </script>
</body>
</html>
`
}

export function buildSource(format: CodeFormat, config: Config, options: ExportOptions = defaultExport) {
  const { expression, palette, dog, cat, dogColor, catColor, ...shape } = config
  const json = JSON.stringify(
    { expression, palette, dog, cat, dogColor, catColor, ...shape, ...options },
    null,
    2,
  ).replaceAll('<', '\\u003c')
  switch (format) {
    case 'react':
      return reactSource(json, false)
    case 'framer':
      return reactSource(json, true)
    case 'html':
      return htmlSource(json)
    case 'js':
      return moduleSource(json)
    case 'component':
      return componentSource(json)
    case 'json':
      return json
  }
}

export async function copyText(source: string) {
  try {
    await navigator.clipboard.writeText(source)
  } catch {
    // Includes HTTP previews with a disabled async clipboard API.
    const target = document.createElement('textarea')
    target.value = source
    target.style.cssText = 'position:fixed;left:-9999px;top:0'
    const previous = document.activeElement as HTMLElement | null
    ;(document.querySelector('dialog[open]') ?? document.body).appendChild(target)
    try {
      target.select()
      if (!document.execCommand('copy')) throw new Error('Clipboard blocked. Download the file instead.')
    } finally {
      target.remove()
      previous?.focus({ preventScroll: true })
    }
  }
}

export function copyExpression(config: Config) {
  return copyText(buildSource('html', config))
}

export function saveFile(name: string, file: Blob | string) {
  const a = document.createElement('a')
  const blob = typeof file === 'string' ? new Blob([file], { type: 'text/plain;charset=utf-8' }) : file
  const url = URL.createObjectURL(blob)
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function paintBackground(canvas: HTMLCanvasElement, background: string) {
  if (background === 'transparent') return
  const ctx = canvas.getContext('2d')!
  ctx.save()
  ctx.resetTransform()
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = background
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.restore()
}

export async function downloadPNG(config: Config, background = 'transparent') {
  const canvas = document.createElement('canvas')
  canvas.width = 3000
  canvas.height = 2200
  const renderer = createRenderer(canvas)
  try {
    renderer.draw(config, 0.8, { transition: false })
    paintBackground(canvas, background)
    const file = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed.'))),
        'image/png',
      ),
    )
    saveFile('mimo-' + config.expression + '.png', file)
  } finally {
    renderer.destroy()
    canvas.width = canvas.height = 0
  }
}
