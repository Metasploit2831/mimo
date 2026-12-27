// Make a file://-friendly Studio with the same source and SDK as the site.
import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const result = await build({
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: Infinity,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const files = result.output
const source = files.find((f) => f.type === 'chunk').code
const css = files.find((f) => f.fileName.endsWith('.css')).source
const icon = (await readFile('public/mimo.svg')).toString('base64')
const notices = await readFile('public/THIRD-PARTY-NOTICES.txt', 'utf8')
const html = (await readFile('index.html', 'utf8'))
  .replace('./mimo.svg', 'data:image/svg+xml;base64,' + icon)
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '<script type="module" src="/src/main.tsx"></script>',
    () => '<script type="module">' + source.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
await mkdir('dist', { recursive: true })
await writeFile('dist/Mimo.html', html + '\n<!--\n' + notices.replaceAll('--', '- -') + '\n-->')
console.log('Standalone Studio saved to dist/Mimo.html')
