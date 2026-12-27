// Generate the same default character in each available source format.
// Bundle the Studio generator for Node, including its virtual runtime.
import { build } from 'vite'
import { writeFile, copyFile, mkdir } from 'node:fs/promises'
import { DEFAULTS } from '../src/engine/geometry.js'

const result = await build({
  build: { ssr: 'src/export.ts', write: false, rollupOptions: { output: { inlineDynamicImports: true } } },
})
const code = result.output.find((file) => file.type === 'chunk').code
const { buildSource, codeFormats } = await import(
  'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
)
for (const [format, { filename }] of Object.entries(codeFormats)) {
  const dir = 'dist/sdk/' + format
  await mkdir(dir, { recursive: true })
  await writeFile(dir + '/' + filename, buildSource(format, DEFAULTS))
}
await copyFile('SDK.md', 'dist/sdk/SDK.md')
