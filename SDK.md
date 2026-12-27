# Mimo SDK

Design a character in Mimo Studio. Open **Export** in the header and choose a starting expression. You can try different expressions in the preview without changing the character in Studio. Sound is off and the background is transparent by default.

Each code export includes the shared renderer, the full expression library, and the current character settings. **Copy code** on an expression card copies a standalone HTML document with that expression selected. Save it as `mimo.html` and open it in a browser.

## Pick an integration

| Format | File | What the host needs |
| --- | --- | --- |
| React / TypeScript | `mimo.tsx` | React with hooks and a TSX build step |
| Standalone HTML | `mimo.html` | A browser that allows inline scripts |
| JavaScript module | `mimo.js` | A module script or bundler |
| Web Component | `mimo-element.js` | A browser with custom elements |
| Framer | `Mimo.tsx` | A Framer code component |
| JSON | `mimo.json` | A Mimo runtime to read the settings |
| PNG | `mimo-<expression>.png` | Any image viewer |

The code runs locally. It does not call an AI provider or contact Studio. You can also import `createMimo` directly from `src/engine/index.js` in this repository. That entry point uses the built-in defaults. The exported wrappers apply your customization before merging overrides.

## JavaScript

Place the downloaded `mimo.js` next to this page and serve both files over HTTP. Call the instance when your assistant receives events.

```html
<div id="assistant" style="max-width: 360px"></div>
<button id="listen">Listen</button>
<button id="done">Finish</button>
<script type="module">
  import { createMimo } from './mimo.js'

  const mimo = createMimo({
    expression: 'idle',
    companions: ['dog', 'cat'],
    sound: false
  }).mount(document.getElementById('assistant'))

  document.getElementById('listen').onclick = () => mimo.setState('listening')
  document.getElementById('done').onclick = () => mimo.setState('complete')
</script>
```

For a single-page app, call `mimo.destroy()` when the view unmounts. Mounting again replaces only that instance’s canvas. Each instance keeps its own settings, clock and sound effects. The standalone HTML file exposes its instance as `window.mimo`.

The module also exports `character`, `EXPRESSIONS`, `PALETTES`, `assistantStates` and `preset(name)`. For example, `mimo.update(preset('ember'))` loads the entire Ember preset, including its silhouette and expression. Presets start without companions. To change only the color, use `mimo.setPalette('ember')`.

## React and TypeScript

Drop `mimo.tsx` into your app. The default and named exports both refer to `MimoCharacter`. A change in props updates the existing instance. React automatically disposes of the animation and sound resources when the component unmounts.

```tsx
import { MimoCharacter, type Expression } from './mimo'

export default function Assistant({ mood }: { mood: Expression }) {
  return (
    <MimoCharacter
      expression={mood}
      palette="mint"
      dog
      cat
      dogColor="ocean"
      catColor="plum"
      frost={0.15}
      glow={0.65}
      flow={0.35}
      width="100%"
      style={{ maxWidth: 420 }}
      sound={false}
    />
  )
}
```

The TSX file also exports `MimoOptions`, `MimoHandle`, `character` and a typed `createMimo` for imperative use. React is the only external runtime dependency. The canvas mounts on the client.

For Framer, create a code component and replace the file with the contents of `Mimo.tsx`. Drag the component onto the canvas and resize its frame. It accepts the same props from other code components. To change the default appearance, edit the exported `character` object or export a new copy from Studio.

## Web Component

Load `mimo-element.js` once. Set attributes in markup or call the element's `mimo` instance from JavaScript.

```html
<script src="./mimo-element.js"></script>
<mimo-character
  style="width: min(100%, 380px)"
  expression="curious"
  dog-color="match"
  cat="false"
></mimo-character>
<script>
  const character = document.querySelector('mimo-character')
  character.setAttribute('expression', 'thinking')
  character.mimo.setSpeed(0.85)
</script>
```

The supported attributes are `expression`, `palette`, `sound`, `dog`, `cat`, `dog-color`, `cat-color`, `speed`, `frost`, `glow`, `flow` and `background`. An omitted attribute uses the exported default. For boolean attributes, use `"false"` to turn them off. Removing the element releases its resources. Reinserting it mounts the same character.

## Load a saved character

To keep settings in a separate file, download JSON and the JavaScript module. Serve them from your project.

```js
import { createMimo } from './mimo.js'

const response = await fetch('./mimo.json')
if (!response.ok) throw new Error('Could not load the Mimo character')
const character = await response.json()
const mimo = createMimo(character).mount(document.querySelector('#assistant'))
```

`mimo.getConfig()` returns a copy suitable for JSON serialization. The export omits Studio preferences, edit history and private UI state.

## Instance methods

| Method | Behavior |
| --- | --- |
| `mount(element)` | Adds a responsive canvas to an existing element. |
| `update(patch)` | Merges any combination of appearance and playback settings. |
| `setExpression(name)` | Transitions to a specific expression. |
| `setState(state)` | Maps an assistant event to an expression. |
| `setPalette(name)` | Changes the main palette while preserving geometry. |
| `setCompanions(['dog', 'cat'])` | Shows the specified companions. An empty array hides both. |
| `setCompanionColor('cat', 'match')` | Uses the human palette. Pass a named palette for independent color. |
| `setSpeed(1.2)` | Changes movement speed. Color flow has its own speed setting. |
| `setSize(width, height?)` | Accepts CSS lengths or numbers in pixels. Omitting height preserves the aspect ratio. |
| `pause()` and `resume()` | Stop and restart the local clock. Explicit updates still redraw. |
| `getConfig()` | Returns current settings, including copied anchor coordinates. |
| `getCanvas()` | Returns the mounted canvas or `null`. |
| `destroy()` | Removes the canvas, observers, listeners, animation frame and sound resources. |

The setters and playback methods return the instance for chaining. Size the host before mounting. The intrinsic aspect ratio is 600 × 440. The character fits within the specified bounds and retains its proportions. The runtime pauses offscreen or hidden canvases and respects the operating system’s reduced-motion preference. Browsers may require a user gesture before playing sound.

### Assistant states

| `setState` input | Expression |
| --- | --- |
| `waiting` | `idle` |
| `listening` | `listening` |
| `processing` | `thinking` |
| `generating` | `speaking` |
| `complete` | `success` |
| `error` | `error` |
| `confirmation` | `curious` |
| `inactive` | `sleepy` |

Call `setExpression('processing')` to choose the distinct processing animation directly. You control how long each expression lasts and when it returns to idle.

### Expressions and appearance

The 28 expressions are `idle`, `happy`, `angry`, `curious`, `sleepy`, `surprised`, `sad`, `excited`, `wink`, `confused`, `love`, `shy`, `bored`, `scared`, `thinking`, `laughing`, `proud`, `dizzy`, `suspicious`, `relaxed`, `listening`, `speaking`, `success`, `error`, `processing`, `celebrating`, `funny` and `embarrassed`.

| Settings | Values used by Studio |
| --- | --- |
| `palette` | `mint`, `candy`, `ember`, `ocean`, `sunset`, `aurora`, `plum` |
| `head` / `body` | `round`, `capsule`, `drop`, `squircle`, `tilted`, `spiked`, `arch` / `soft`, `wide`, `slim` |
| `headPoints` / `bodyPoints` | Edited outlines in local neck-relative coordinates. Set the corresponding points to `null` to return to a named shape. |
| `headSize`, `bodyWidth`, `bodyHeight`, `eyeSpacing` | 0.65–1.35, with 1 as the original size |
| `headX` / `headY` | −35 to 35 / −25 to 25 in character units |
| `eyeSize` | 0.5–1.6 |
| `dog`, `cat` | Booleans. A `companions` array overrides both in the same update. |
| `dogColor`, `catColor` | Named palette or `match` |
| `frost`, `glow`, `flow` | Ratios from 0 to 1. Defaults are 0.15, 0.65 and 0.35. |
| `speed` | 0.1–2 |
| `gradientSpeed`, `breathing` | 0–2 |
| `background` | A CSS color or `transparent` |
| `sound` | Enable expression-change effects with `true` |

## Image and video exports

PNG captures a 3000 × 2200 still. The direct Studio button saves a transparent PNG. The export dialog can use a solid background matching the current theme.

Motion formats are experimental. Each captures three seconds of the selected expression at 600 × 440 without sound. Loop boundaries may be visible.

- **GIF** uses a solid background and a 256-color palette per frame. Smooth gradients can show banding.
- **Animated SVG** embeds PNG frames with SVG animation timing. It preserves soft transparency. The frames are raster images and the files can be large.
- **WebM** uses VP8 at 24 fps. The option appears when the browser supports the required WebCodecs encoder. Transparent WebM includes a separate alpha plane. Players without alpha support can show a black background.

## Verification

Run `npm test -- tests/export.spec.ts` after installing dependencies and Playwright Chromium. The tests load exported code in isolated pages, exercise the lifecycle, mount both TSX exports in React, and decode the media outputs. The Framer host itself and browsers other than Chromium require separate checks.

