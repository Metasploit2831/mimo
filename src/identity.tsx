import { type CSSProperties } from 'react'
import { Github } from 'lucide-react'

// Set this once the public Mimo repository exists. The UI stays honest while
// the repository is being prepared and switches to a real link automatically.
export const SOURCE_REPO_URL = 'https://github.com/Metasploit2831/mimo'

export function SourceLink({
  compact = false,
  iconOnly = false,
  text,
}: {
  compact?: boolean
  iconOnly?: boolean
  text?: string
}) {
  const label = text ?? (compact ? 'Source' : 'View source')
  const content = (
    <>
      <Github aria-hidden="true" size={compact ? 17 : 18} />
      {!iconOnly && <span>{label}</span>}
    </>
  )
  if (!SOURCE_REPO_URL)
    return (
      <span
        className={'source-link is-pending' + (iconOnly ? ' icon-only' : '')}
        title="The public Mimo repository is coming soon"
        aria-label={label}
      >
        {content}
      </span>
    )
  return (
    <a
      className={'source-link' + (iconOnly ? ' icon-only' : '')}
      href={SOURCE_REPO_URL}
      target="_blank"
      rel="noreferrer"
      aria-label={iconOnly ? 'View Mimo source on GitHub' : undefined}
    >
      {content}
    </a>
  )
}

// The ink color is shared by the cast, editor, and assistant.
const colors: Record<string, string[]> = {
  mint: ['#8be8bc', '#116552'],
  candy: ['#ff99ca', '#a31d61'],
  ember: ['#ff9075', '#b33621'],
  ocean: ['#85beff', '#2858a4'],
  sunset: ['#ffb76f', '#9b4419'],
  aurora: ['#87e9ef', '#026571'],
  plum: ['#d0a9ff', '#7134a6'],
}
export function ink(name: string) {
  const [night, day] = colors[name] ?? colors.mint
  return { '--night': night, '--day': day } as CSSProperties
}
export function Logo() {
  return (
    <a className="wordmark" aria-label="Mimo home" href="#home">
      <span className="brand-type">mimo</span>
      <span className="brand-face">
        <i />
        <i />
      </span>
      <span className="brand-dot" />
    </a>
  )
}
