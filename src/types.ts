export type Point = [number, number]
export type Part = 'head' | 'body'
export type Config = {
  head: string
  body: string
  headPoints: Point[] | null
  bodyPoints: Point[] | null
  headSize: number
  headX: number
  headY: number
  bodyWidth: number
  bodyHeight: number
  eyeSize: number
  eyeSpacing: number
  palette: string
  dog: boolean
  cat: boolean
  dogColor: string
  catColor: string
  frost: number
  glow: number
  flow: number
  gradientSpeed: number
  speed: number
  breathing: number
  expression: string
}
export type Change = (patch: Partial<Config>, group?: string) => void
export type Play = (kind: string, value?: string | number) => void
export type AppActions = {
  config: Config
  change: Change
  play: Play
  notify: (message: string) => void
  openExport: () => void
}
