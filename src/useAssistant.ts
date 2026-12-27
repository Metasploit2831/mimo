import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { createMimo, assistantStates, EXPRESSIONS } from './engine/index'
import { label } from './state'
import type { Config, Play } from './types'

export const states = Object.keys(assistantStates) as (keyof typeof assistantStates)[]
type Scene = (typeof states)[number]
export const stateLabels = {
  waiting: 'Idle',
  listening: 'Listening',
  processing: 'Thinking',
  generating: 'Speaking',
  complete: 'Success',
  error: 'Error',
  confirmation: 'Curious',
  inactive: 'Sleepy',
}

type Answer = { text: string; expression?: string }
const feelings: Record<string, Answer> = {
  Mint: { expression: 'shy', text: 'A little shy. I practiced saying hello to you in the mirror.' },
  Candy: { expression: 'excited', text: 'I’m so excited! I just found out I can jump without legs.' },
  Ember: { expression: 'proud', text: 'Pretty proud. I toasted a marshmallow without setting it on fire.' },
  Ocean: { expression: 'dizzy', text: 'A bit dizzy. I tried to follow two waves at once.' },
  Sunset: { expression: 'love', text: 'A little in love. The moon came out early to see me.' },
  Aurora: { expression: 'curious', text: 'Curious. I’m trying to work out how I blink without eyelids.' },
  Plum: { expression: 'sleepy', text: 'Sleepy. I stayed up all night counting the stars in Aurora’s eyes.' },
}

function previewReply(input: string, name: string): Answer {
  const words = input.toLowerCase().match(/[a-z]+/g) ?? []
  const requested = words.find((word) => EXPRESSIONS.includes(word))
  if (requested && (words.length === 1 || /show|look|make|give|can you|please|try/i.test(input))) {
    return {
      expression: requested,
      text: requested === 'wink' ? 'Keep an eye on this one.' : 'Here’s my “' + requested + '” face.',
    }
  }
  if (/how are you|feel|mood/i.test(input)) return feelings[name]
  return { text: shortReply(input, name) }
}

function shortReply(text: string, name: string) {
  if (/joke|funny|laugh/i.test(text))
    return 'Why was the triangle so good at interviews? It had three excellent points.'
  if (/color|colour|palette/i.test(text))
    return 'I love the blue and green you see just before the sun comes up.'
  if (/friend|pet|dog|cat/i.test(text)) return 'I have a dog and a cat. You can meet them both in Studio.'
  if (/integrat|code|sdk|\bapp\b|website/i.test(text))
    return 'Download mimo.js, mount me in a div, then call setState when your assistant responds.'
  if (/name|who are you/i.test(text))
    return 'I’m ' + name + ', one of the seven Mimos. Try the arrows to meet the others.'
  return 'Hi, I’m ' + name + '! I can tell a joke, talk about my friends or show you how to add me to an app.'
}

function reply(text: string, name: string) {
  if (/dog|cat|friend|pet/i.test(text))
    return 'I can bring two friends. The dog sits on my left and the cat sits on my right. Which one would you like to meet?'
  if (/code|sdk|website|export|embed/i.test(text))
    return 'Choose Export, then JavaScript module. Mount me in an empty element and call setExpression("happy") when you want me to smile.'
  if (/color|colour|palette/i.test(text))
    return 'Try Aurora for a mix of sky blue and lime, or Candy if you like pink. In Studio, you can give each companion its own color.'
  if (/joke|funny/i.test(text))
    return 'Why did the circle skip the meeting? It felt like everyone was going around in loops.'
  if (/shape|create|edit/i.test(text))
    return 'Click my head in Studio and drag a point to change its shape. Double-click the outline to add a new point.'
  return (
    'Hi, I’m ' +
    name +
    '! I can listen, think, and show how I feel while an assistant responds. Ask me about colors, my companions, or adding me to a website.'
  )
}

type Message = { user: boolean; text: string }
export function useAssistant(config: Config, play: Play, compact = false) {
  const name = label(config.palette)
  const greeting =
    'Hi, I’m ' +
    name +
    (compact ? '. Ask me to wink.' : '. Ask me about my colors or friends, or ask me for a joke.')
  const [state, setState] = useState<Scene>('waiting')
  const [reaction, setReaction] = useState<string>()
  const [text, setText] = useState('')
  const [chat, setChat] = useState<Message[]>([{ user: false, text: greeting }])
  const [busy, setBusy] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  const runtime = useRef<ReturnType<typeof createMimo> | null>(null)
  function clear() {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useLayoutEffect(() => {
    if (compact) {
      setState('waiting')
      setReaction(undefined)
      setBusy(false)
      setChat([{ user: false, text: greeting }])
    }
    const mimo = createMimo({ ...config, expression: 'idle', height: '100%' }).mount(host.current!)
    runtime.current = mimo
    return () => {
      clear()
      mimo.destroy()
      runtime.current = null
    }
  }, [config, compact, greeting])
  useEffect(() => {
    if (reaction) runtime.current?.setExpression(reaction)
    else runtime.current?.setState(state)
  }, [state, reaction])
  function choose(s: Scene) {
    clear()
    setBusy(false)
    setState(s)
    play('expression', assistantStates[s])
  }
  function send(value = text) {
    const input = value.trim()
    if (!input || busy) return
    clear()
    const history = [...(compact ? [] : chat), { user: true, text: input }]
    setChat(history)
    setText('')
    setBusy(true)
    play('shape')
    const add = (fn: () => void, delay: number) => timers.current.push(window.setTimeout(fn, delay))
    setReaction(undefined)
    setState('listening')
    add(() => setState('confirmation'), 520)
    add(() => setState('processing'), 1100)
    const answer: Answer = compact ? previewReply(input, name) : { text: reply(input, name) }
    const words = answer.text.split(' ')
    words.forEach((_, index) =>
      add(
        () => {
          setState('generating')
          setChat([...history, { user: false, text: words.slice(0, index + 1).join(' ') }])
        },
        2250 + index * 100,
      ),
    )
    const end = 2300 + words.length * 100
    add(() => {
      setState('complete')
      setReaction(answer.expression)
      play('expression', answer.expression ?? 'success')
      setBusy(false)
    }, end)
    add(
      () => {
        setReaction(undefined)
        setState('waiting')
      },
      end + (answer.expression ? 3200 : 1900),
    )
  }

  return { name, state, reaction, text, setText, chat, setChat, busy, host, choose, send }
}
