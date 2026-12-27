# mimo.

**Every response deserves a reaction.**

[**▶ View the live Mimo playground**](https://metasploit2831.github.io/mimo/) · [GitHub repository](https://github.com/Metasploit2831/mimo)

Mimo is a local character playground and a browser animation SDK. Pick a Mimo, reshape its silhouette, try a feeling, then export it for a site or app.

> Inspired by [Josh Kim’s Visi](https://github.com/joshkim456/visi), Mimo turns a tiny shape into a memorable interface personality.

## What you can do

### Home — meet the Mimos

![Mimo home page](docs/screenshots/home-2026-12-27.png)

The landing page introduces the seven named personalities, lets you shuffle the cast, and links into the expression wall, Studio, AI demo and documentation. [Preview Home live →](https://metasploit2831.github.io/mimo/#home)

### Studio — shape a character

![Mimo Studio editor](docs/screenshots/studio.png)

Open Studio, click the head or body, and drag the Bézier points to make the silhouette yours. Double-click an outline to add an anchor, press Delete to remove one, and use the undo/redo controls when you want to explore. The editor keeps the eyes inside the head while you reshape it, so every playful experiment stays expressive. Color, proportions, materials, motion, companions and 28 expressions are all available in the same workspace. [Open Studio live →](https://metasploit2831.github.io/mimo/#studio)

### Expressions — give it a mood

The expression gallery is a visual index of every available face. Pick one to preview it, then bring it into Studio or use it as the next state in your own app. The expression wall also turns a selected mood into a playful wave across the page.

### AI Demo — use it in a chatbot

![Mimo AI demo](docs/screenshots/demo.png)

The AI Demo is a local, scripted conversation showing how an assistant can react while it speaks. The character changes state as the conversation moves from listening to processing to a final emotion, with a copyable integration snippet beside it.

[Try the AI Demo live →](https://metasploit2831.github.io/mimo/#demo)

Mimo runs locally in the browser, so there is no API key or backend to configure. Download `mimo.js`, mount it in an element, and update its state whenever your assistant receives a message:

```js
import { createMimo } from './mimo.js'

const mimo = createMimo()
mimo.mount(document.querySelector('#assistant'))

// Map your chatbot states to a face.
mimo.setState('listening')
// Later: mimo.setExpression('happy')
```

See the [live Docs section](https://metasploit2831.github.io/mimo/#docs) for framework examples, export options and the complete state API.

## Analytics

The site is wired for Google Analytics 4. The production deployment uses the Mimo web stream `G-XXJ9C7BWKF`. For another deployment, create a Web data stream in Google Analytics, copy its `G-XXXXXXXXXX` Measurement ID, and build with:

```sh
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX npm run build
```

The app records page views as visitors move between Home, Studio, Expressions, AI Demo and Docs. No analytics data is sent when the variable is blank. Google Play Console analytics is for Android apps; this website uses GA4.

### Docs — copy the integration

The Docs section explains the browser SDK, exports and state API in one place. Everything runs locally in the browser: there is no account, API key or backend required for the demo. [Open Docs live →](https://metasploit2831.github.io/mimo/#docs)

## Open Mimo

Open **Mimo.html** from the release in a modern browser. This single file includes the editor, landing page, demo, export tools, renderer and three bundled fonts (Inter, Instrument Serif and Caveat). No installation or account is required.

The site opens on a dark group portrait of Mint, Candy, Ember, Ocean, Sunset, Aurora and Plum. Hover or focus a character to see it react. **Shuffle cast** changes their order and expressions while leaving your work in Studio alone. Selecting a character opens its signature design with your current companions. **Open Studio** resumes your saved design. The Mimo wordmark brings you home.

Scroll down to the expression wall. Pick any face to send its expression across the room. The arrow keys move between faces, and Enter starts a wave. You can pause the wall. Reduced motion shows the chosen expression across the wall without animation.

The assistant preview runs the Mimo SDK in your browser. Switch characters with the arrows and send a message. Try “Can you wink?” or “Show me love”. Each Mimo has its own answer to “How do you feel?” Local scripted replies drive the live state and matching code. **Get mimo.js** downloads the current assistant, leaving Studio untouched. Add `<div id="assistant"></div>` to your page and paste the copied JavaScript into a module alongside the download. The letters in the footer react to taps or keyboard input.

Use the sun or moon to switch themes. This edition starts in dark mode even if an older version stored light mode automatically. The app remembers subsequent choices, your latest design and sound preferences in local storage when available. Different browsers and origins keep separate preferences. Download JSON to keep an independent copy of your settings.

| Destination | Live preview |
| --- | --- |
| Studio | [Character editor](https://metasploit2831.github.io/mimo/#studio) |
| Home | [Meet the Mimos](https://metasploit2831.github.io/mimo/#home) |
| Expression wall | [Catch a feeling](https://metasploit2831.github.io/mimo/#mood-wall) |
| Assistant preview | [Try the SDK](https://metasploit2831.github.io/mimo/#try-mimo) |
| Expressions | [Animated gallery](https://metasploit2831.github.io/mimo/#expressions) |
| AI demo | [Simulated chat](https://metasploit2831.github.io/mimo/#demo) |
| Docs | [SDK quick start](https://metasploit2831.github.io/mimo/#docs) |

## Try it

1. Select a head or body and drag the points that appear. Double-click the outline to insert an anchor. Delete or Backspace removes a selected anchor. On touch screens, double-tap to add or remove a point. Select **Done** to resume motion.
2. Use Tab and Enter to select a shape with the keyboard. Tab or the bracket keys move between points. Arrow keys nudge by one unit. Shift moves five units. Press + to insert a point and Escape to finish.
3. Use the canvas undo and redo controls, ⌘Z or Ctrl+Z. Add Shift to redo. A full drag counts as one step. **Reset shapes** resets proportions and geometry. While editing, reset applies to that part. **Reset character** at the bottom of settings restores the original Mint design.
4. Select a swatch to recolor your own silhouette. Select a portrait on the left or open the arrow beside **Surprise me** for the seven signature designs. Changing presets in Studio keeps your companions and material controls.
5. Expand **Material**, **Proportions** or **Motion** to fine-tune the animation. On taller phones the preview stays in view as you scroll through settings. Each pet can match Mimo or use its own palette.
6. Choose an expression from the canvas menu or the gallery. **Bring to life** opens a large preview with optional cycling. Use the left and right arrows to step through expressions.
7. The download icon in the floating toolbar saves a 3000 × 2200 transparent still. **Copy code** on an expression copies a standalone HTML file. Use **Export** in the header for all other formats.

## Development

Use a recent Node.js release supported by Vite 7, such as Node 22.12 or newer, with npm. The build was checked with Node 26.3.0.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

The default port is 5173. No environment variables, API keys or backend are needed.

| Command | Result |
| --- | --- |
| `npm run build` | Type checks the app and tests, then writes a static site to `dist/`. Clears earlier build outputs. |
| `npm run preview -- --host 127.0.0.1` | Serves the most recent site build on a local preview port. |
| `npm run standalone` | Bundles a single offline app in `dist/Mimo.html`. |
| `npm run sdk` | Generates six starter code and configuration files in `dist/sdk/`. |
| `npm run release` | Builds the static site, offline app and starter SDK in order. |

The separate **Mimo-web.zip** release contains the files ready for static hosting. To generate them from source, run `npm ci` and `npm run build`, then publish the contents of `dist/` to a static host using HTTPS. The app uses relative URLs and hash navigation, so subdirectories work without route rewrites. Serve the site's `index.html` over HTTP. To run from disk, use the separately bundled `Mimo.html`.

## Architecture

- The landing page arranges the seven signature designs and assigns individual animation start times. The portraits use the same face contours, materials and pet renderer as Studio, while the identity layer keeps the wordmark and theme-aware accent colors consistent.

- React and TypeScript handle the interface, undo history, preferences, keyboard access and navigation. Geometry defines smooth closed Bézier contours, seven signature profiles, cross-shape interpolation and geometry-aware eye placement. The editor exposes those contours as interactive SVG handles.
- Materials use bicubic color meshes, drifting noise fields, procedural frost, contour lighting and a transparent bottom fade. Motion controls head and body movement, blinks and eye morphs. Companions use distinct poses and animated ear and tail contours.
- The Canvas renderer works without WebGL. Studio limits inactive gallery previews to 15 fps, raises the rate on hover, pauses offscreen previews and respects reduced motion. All animation clocks and sounds are local.
- The Mimo SDK exposes that renderer to other applications. Use the [live Docs section](https://metasploit2831.github.io/mimo/#docs) for the API overview and integration example.

## What changed from Shape Alive

Studio retains the original 20 expressions, editable head and body, seven signature designs and independent pet colors. The rebuild adds eight expressions, a direct preset picker, persistent edits, undo and redo, keyboard and touch editing, more proportion controls, a live assistant demonstration and portable developer exports. Transparent fading works over a custom background. The AI demo uses local, scripted responses and makes no model calls.

## Verification

Install Playwright's browsers once. Run these commands after installing dependencies.

```sh
npx playwright install chromium firefox webkit
npm test
npm run release
npm run check:offline
```

The main Playwright suite starts its own development server if necessary. To run the accessibility checks, keep the development server running on port 5173 in another terminal and run `npm run check:accessibility`. The full axe report goes to `artifacts/axe-report.json`.

The original project credits [Josh Kim’s Visi](https://github.com/joshkim456/visi). Bundled software and font licenses are in [third-party notices](THIRD-PARTY-NOTICES.txt).
