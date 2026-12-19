import { readFileSync } from 'node:fs'

const COLOR = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|hwb|color|color-mix)\(.*\)|transparent)$/i
const norm = (v) => String(v ?? '').replace(/\s+/g, ' ').trim()
const isColor = (v) => COLOR.test(norm(v))

const VAL_CSS = process.env.VAL_CSS ?? 'C:/Users/FSOS/Desktop/Hackathon/wt-val-src/frontend/src/styles/index.css'
const VAL_EXACT = /^--(grain|font-heading|font-label|font-mono|tracking-heading|radius(-[\w]+)?|text-body(--[\w-]+)?)$/

const valDeclarations = () => {
  const css = readFileSync(VAL_CSS, 'utf8')
  const out = {}
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] ??= norm(m[2])
  const resolve = (v, depth = 0) => (depth > 5 ? v : v.replace(/var\((--[\w-]+)\)/g, (_, n) => (out[n] ? resolve(out[n], depth + 1) : `var(${n})`)))
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [v, resolve(v)]]))
}

export const PIN_REASONS = {
  '--shadow-float': '06-val-style-sync.md D1: LoL --shadow-ink in light; black in dark, approved by the user (2026-12-19)',
  '--scroll': '06-val-style-sync.md D2: LoL --input and --faint in light, LoL --ink-6 and --ink-7 in dark (user answer 2026-12-19)',
  '--radius-lg': '06-val-style-sync.md section 1, Val #112: large radius is 20px',
}

const pinned = (theme, beforeVars, val) => {
  const pins = {
    '--badge-1': '#e0558f',
    '--badge-2': '#14a585',
    '--badge-3': '#f07028',
    '--badge-4': '#3b8cee',
    '--badge-5': '#e5484d',
    '--badge-6': '#9bc94f',
    '--badge-7': '#d99a0b',
    '--badge-8': '#8f9cf7',
    '--badge-9': '#4fb8c9',
    '--badge-10': '#c76ff0',
    '--badge-ink': '#16181d',
    '--grain-strength': theme === 'light' ? '0.1' : '0.05',
    '--card-shadow': theme === 'light' ? 'rgb(10 20 40 / 100%) 5px 5px 20px -5px' : '0 0 #0000',
    '--text-base': '1rem',
    '--text-base--line-height': 'calc(1.5 / 1)',
  }
  const stripe = `color-mix(in oklab, ${norm(beforeVars['--muted'])} 30%, transparent)`
  pins['--stripe'] = stripe
  pins['--color-stripe'] = stripe
  pins['--shadow-float'] = theme === 'light' ? 'rgb(10 20 40 / 100%) 5px 7px 10px -10px' : 'black 5px 7px 10px -10px'
  pins['--scroll'] = norm(beforeVars[theme === 'light' ? '--input' : '--ink-6'])
  pins['--color-scroll'] = norm(beforeVars[theme === 'light' ? '--input' : '--ink-6'])
  pins['--scroll-firefox'] = norm(beforeVars[theme === 'light' ? '--input' : '--ink-7'])
  pins['--scroll-hover'] = norm(beforeVars[theme === 'light' ? '--faint' : '--ink-7'])
  pins['--color-scroll-hover'] = norm(beforeVars[theme === 'light' ? '--faint' : '--ink-7'])
  pins['--radius-lg'] = '20px'
  pins['--radius-xl'] = '20px'
  if (theme === 'light') pins['--shadow-1'] = '0 0 #0000'
  return { pins, val }
}

export function diffTokens(before, after, valDecl = valDeclarations()) {
  const problems = []
  const theme = after.theme
  for (const [name, b] of Object.entries(before.pages)) {
    const a = after.pages[name]
    if (!a) {
      problems.push(`${name}: page missing in after`)
      continue
    }
    const bv = b.customProperties
    const av = a.customProperties
    const { pins } = pinned(theme, bv, valDecl)
    const keys = new Set([...Object.keys(bv), ...Object.keys(av)])
    for (const k of keys) {
      if (k.startsWith('--tw-')) continue
      const x = norm(bv[k])
      const y = norm(av[k])
      if (x === '' && y === '') continue
      if (x === y) continue
      if (isColor(x) && !(k in pins)) {
        problems.push(`${name} ${k}: color ${x || '(absent)'} became ${y || '(absent)'}`)
        continue
      }
      if (y === '') continue
      if (k in pins) {
        if (y !== pins[k]) problems.push(`${name} ${k}: pinned ${pins[k]}, got ${y}`)
      } else if (VAL_EXACT.test(k) && valDecl[k]) {
        if (!valDecl[k].includes(y)) problems.push(`${name} ${k}: Val has ${valDecl[k][0]}, got ${y}`)
      } else if (x !== '' || y !== '') {
        problems.push(`${name} ${k}: not on the allowlist (before ${x || '(absent)'}, after ${y})`)
      }
    }
    for (const prop of ['color', 'backgroundColor']) {
      const bb = b.elements.body?.values?.[prop]
      const ab = a.elements.body?.values?.[prop]
      if (bb !== ab) problems.push(`${name} body ${prop}: ${bb} became ${ab}`)
    }
  }
  return problems
}

const selfCheck = () => {
  const page = (props, body = 'rgb(1, 1, 1)') => ({ customProperties: props, elements: { body: { values: { color: body, backgroundColor: body } } } })
  const file = (props, theme = 'dark') => ({ theme, pages: { start: page(props) } })
  const base = { '--positive': '#1f8a55', '--muted': '#1e2d40', '--radius': '0.5rem' }
  const val = { '--radius': ['0.5rem', '0.5rem'] }
  const cases = [
    [diffTokens(file(base), file(base), val), 0],
    [diffTokens(file(base), file({ ...base, '--positive': '#187a47' }), val), 1],
    [diffTokens(file(base), file({ ...base, '--stripe': '#1c1c1f' }), val), 1],
    [diffTokens(file(base), file({ ...base, '--stripe': 'color-mix(in oklab, #1e2d40 30%, transparent)' }), val), 0],
    [diffTokens(file(base), file({ ...base, '--badge-1': '#e0558f', '--card-shadow': '0 0 #0000' }), val), 0],
    [diffTokens(file(base), file({ ...base, '--surprise': '#fff' }), val), 1],
    [diffTokens(file(base), { theme: 'dark', pages: {} }, val), 1],
  ]
  const bad = cases.map(([p, n], i) => [i, p.length === n ? null : p]).filter(([, p]) => p)
  if (bad.length) {
    console.error('self-check failed', JSON.stringify(bad))
    process.exit(1)
  }
  console.log('self-check ok')
}

if (process.argv[2] === '--self-check') selfCheck()
else {
  const [beforeFile, afterFile] = process.argv.slice(2)
  if (!beforeFile || !afterFile) {
    console.error('usage: node tokens-diff.mjs <before.json> <after.json> | --self-check')
    process.exit(1)
  }
  const problems = diffTokens(JSON.parse(readFileSync(beforeFile, 'utf8')), JSON.parse(readFileSync(afterFile, 'utf8')))
  problems.forEach((p) => console.log('FAIL: ' + p))
  console.log(problems.length ? `${problems.length} problems` : 'tokens match')
  process.exit(problems.length ? 1 : 0)
}
