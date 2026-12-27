import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { build } from 'esbuild'
import { resolve } from 'node:path'

const id = 'virtual:mimo-runtime'
export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'mimo-sdk',
      resolveId(source) {
        if (source === id) return '\0' + id
      },
      async load(source) {
        if (source !== '\0' + id) return
        const result = await build({
          entryPoints: ['src/engine/index.js'],
          bundle: true,
          write: false,
          globalName: 'Mimo',
          format: 'iife',
          target: 'es2020',
          minify: true,
          metafile: true,
          legalComments: 'none',
        })
        for (const file of Object.keys(result.metafile.inputs)) this.addWatchFile(resolve(file))
        return 'export default ' + JSON.stringify(result.outputFiles[0].text)
      },
    },
  ],
})
