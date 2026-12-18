import { readFileSync, writeFileSync } from 'node:fs'
import { runProbes } from './lib.mjs'

const [base, theme, out, frontend, pagesFile] = process.argv.slice(2)
if (!base || !theme || !out || !frontend || !pagesFile) {
  console.error('usage: node states.mjs <baseUrl> <theme> <outFile> <frontendDir> <pagesFile>')
  process.exit(1)
}
const { probes } = JSON.parse(readFileSync(new URL('./states.json', import.meta.url), 'utf8'))
const result = await runProbes({ base, theme, frontend, pagesFile, probes })
writeFileSync(out, JSON.stringify(result, null, 2))
for (const [name, states] of Object.entries(result.probes)) {
  const missing = Object.entries(states).filter(([, v]) => !v.found).map(([k]) => k)
  console.log(`${name}: ${Object.keys(states).length - missing.length}/${Object.keys(states).length} found${missing.length ? `; missing: ${missing.join(',')}` : ''}`)
}
