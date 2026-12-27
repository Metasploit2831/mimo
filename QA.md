# Mimo verification

## Checks performed

| Area | Observed result |
| --- | --- |
| Build | `npm run release` completed. TypeScript, production site, single-file HTML and starter SDK built successfully. |
| Automated interactions | 24 Playwright tests passed in Chromium. The suite covers the dark default, the 28 moods on the interactive wall, keyboard shuffling, named character selection, shape editing, touch, undo and redo, reset, settings, saved preferences, presets, the assistant conversation, live expression requests, code copying, assistant downloads, the interactive footer and credit, silent gallery hover, clipboard, exports and reduced motion. |
| Geometry | 560 eye-fit cases and all 49 signature-to-signature transitions checked. 1,568 rendered edge checks passed across expressions, presets and large proportions. |
| Exports | Standalone HTML, JavaScript, JSON, React, Framer-compatible TSX and the custom element were exercised independently. The customized HTML matched Studio pixels in a fixed 600 × 440 reduced-motion case. PNG, animated GIF, SVG and WebM were decoded in Chromium. The WebM test also verified alpha. |
| Offline app | The standalone file opened in Playwright Chromium 161, WebKit 27.2 and Firefox 162. In each, the smoke test checked shape and color selection, export source updates, a live assistant state, the dark default, all seven names after shuffling, a wave on the wall, the live code example, the footer controls and no HTTP requests with networking disabled. |
| Production files | A separate Chromium check loaded the built site at 2× pixel density, opened the export dialog, visited all three landing sections and the footer, loaded the bundled HTML example and changed its state. No page errors were reported. |
| Layout | All seven names were visible and clickable at 13 viewport sizes from 320 × 568 to 1920 × 1080. All main views passed horizontal overflow checks at five widths from 320 to 1560 CSS pixels. Desktop and mobile screenshots were inspected, including light and black themes, the gallery, preset chooser, export dialog, AI demo and docs. |
| Accessibility | axe reported zero violations in 24 scans across six views, two viewport sizes and both themes. Keyboard and touch editing were exercised separately. Automated checks cannot establish full accessibility conformance. |
| Performance | Earlier isolated 120-frame headless Chromium renderer checks measured about 60 animation callbacks per second with a large canvas, seven presets, or twelve previews with one active. Results vary by device and are not a guarantee of sustained frame rate. |
| Original | A byte comparison confirmed the copy in `baseline/` matches the supplied HTML. |

## Limits

- The full integration and media suite ran in Chromium. WebKit and Firefox received the narrower offline checks above. Touch checks used emulation. Real phones, physical audio hardware and assistive technology were not tested.
- The Framer component compiled under strict TypeScript and mounted in React. The Framer host itself was not tested.
- The assistant uses scripted responses. It has no microphone input or AI provider. The SDK can be connected to your own assistant state changes.
- **GIF, SVG and WebM are experimental.** The clips are silent, 600 × 440 and three seconds long. Loop boundaries may be visible. GIF uses a solid background and a limited palette. Animated SVG embeds PNG frames. Transparent WebM needs VP8 encoding support and a compatible player.
- Browser permissions may restrict local storage, clipboard access and autoplay. Use the source download if copying is unavailable. Cached preferences on a file URL can be separate from the hosted app.
- The redesign uses custom React controls, Lucide icons and bundled fonts. This version has no dependency on Align UI or a hosted design library.
