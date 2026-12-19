import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const LOL_REV = 'c4bc668'
const VAL_ROOT = process.env.VAL_SRC ?? 'C:/Users/FSOS/Desktop/Hackathon/wt-val-src/frontend'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 })

const colorNames = () => {
  const names = new Set(['black', 'white', 'transparent', 'current', 'inherit'])
  for (const css of [git('show', `${LOL_REV}:frontend/src/index.css`), existsSync(join(VAL_ROOT, 'src/styles/index.css')) ? readFileSync(join(VAL_ROOT, 'src/styles/index.css'), 'utf8') : ''])
    for (const m of css.matchAll(/--color-([\w-]+)\s*:/g)) names.add(m[1])
  return names
}

const splitVariants = (token) => {
  const parts = []
  let depth = 0
  let cur = ''
  for (const ch of token) {
    if (ch === '[' || ch === '(') depth++
    if (ch === ']' || ch === ')') depth--
    if (ch === ':' && depth === 0) {
      parts.push(cur)
      cur = ''
    } else cur += ch
  }
  return { variants: parts, utility: cur }
}

const UTIL = /^(bg|text|border(?:-[trblxyse])?|ring-offset|ring|outline-offset|outline|fill|stroke|divide(?:-[xy])?|decoration|accent|caret|shadow)-(.+)$/

export function colorBearing(token, names) {
  if (/^var\(--[\w-]+\)$/.test(token)) return token
  const { variants, utility: raw } = splitVariants(token)
  const utility = raw.replace(/^!|!$/g, '')
  const prefix = variants.map((v) => `${v}:`).join('')
  if (/^opacity-/.test(utility)) return prefix + utility
  const m = utility.match(UTIL)
  if (!m) return null
  const [, kind, rest] = m
  const base = rest.replace(/\/(\d+|\[[^\]]+\])$/, '')
  if (kind === 'ring-offset' || kind === 'outline-offset') return prefix + utility
  if ((kind === 'ring' || kind === 'outline') && /^\d+$/.test(rest)) return prefix + utility
  if (kind === 'shadow' && /^(\d+|sm|md|lg|xl|2xl|inner|none)$/.test(rest)) return prefix + utility
  if (/^\[.+\]$/.test(base) && /var\(|#|rgb|hsl|oklch|color-mix/.test(base)) return prefix + utility
  return names.has(base) ? prefix + utility : null
}

export function tokensOf(source, names) {
  const out = []
  for (const m of source.replace(/^\s*\/\/.*$/gm, '').matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/gs)) {
    const text = m[2].replace(/\$\{[^}]*\}/g, ' ')
    for (const v of text.matchAll(/var\(--[\w-]+\)/g)) out.push(v[0])
    for (const t of text.split(/\s+/)) {
      const c = t && colorBearing(t, names)
      if (c) out.push(c)
    }
  }
  return out
}

const sliceExport = (source, name) => {
  const lines = source.split('\n')
  const decl = new RegExp(`^(export\\s+)?(default\\s+)?(async\\s+)?(function|const)\\s+${name}\\b`)
  const start = lines.findIndex((l) => decl.test(l))
  if (start < 0) throw new Error(`export ${name} not found`)
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++)
    if (/^(export\s+)?(async\s+)?(function|const|type|interface|class)\b/.test(lines[i])) {
      end = i
      break
    }
  return lines.slice(start, end).join('\n')
}

const readRef = (ref, side) => {
  const [loc, exp] = ref.split('#')
  const m = loc.match(/^([0-9a-f]{7,40}|val|wt):(.*)$/)
  const where = m ? m[1] : side === 'lol' ? LOL_REV : 'wt'
  const path = m ? m[2] : loc
  if (where === 'val') return { source: readFileSync(join(VAL_ROOT, path), 'utf8'), exp }
  if (where === 'wt') {
    if (!existsSync(path)) return null
    const files = path.endsWith('/') ? readdirSync(path).filter((f) => /\.tsx?$/.test(f)).map((f) => join(path, f)) : [path]
    return { source: files.map((f) => readFileSync(f, 'utf8')).join('\n'), exp }
  }
  return { source: git('show', `${where}:${path}`), exp }
}

const sourceOf = (refs, side) => {
  const parts = []
  for (const ref of refs) {
    const r = readRef(ref, side)
    if (!r) return null
    parts.push(r.exp ? r.exp.split(',').map((n) => sliceExport(r.source, n)).join('\n') : r.source)
  }
  return parts.join('\n')
}

const count = (list) => list.reduce((m, t) => m.set(t, (m.get(t) ?? 0) + 1), new Map())

export function comparePair(pair, names) {
  const lol = sourceOf(pair.lol, 'lol')
  const port = sourceOf(pair.port, 'port')
  if (port === null) return { skipped: true, missing: [], extra: [] }
  const allow = new Set((pair.allow ?? []).map((a) => a.token))
  let a = tokensOf(lol, names)
  let b = tokensOf(port, names)
  if (pair.sets) {
    a = [...new Set(a)]
    b = [...new Set(b)]
  }
  const ca = count(a)
  const cb = count(b)
  const missing = []
  const extra = []
  for (const k of new Set([...ca.keys(), ...cb.keys()])) {
    if (allow.has(k)) continue
    const d = (ca.get(k) ?? 0) - (cb.get(k) ?? 0)
    if (d > 0) missing.push(`${k} x${d}`)
    if (d < 0) extra.push(`${k} x${-d}`)
  }
  return { skipped: false, missing, extra }
}

const selfCheck = () => {
  const names = colorNames()
  const t = tokensOf(`const c = 'hover:text-foreground aria-[pressed=true]:bg-primary text-label min-h-6 border-input data-[x=y]:ring-2 bg-[var(--chart-1)] text-primary-foreground/60 opacity-45'`, names)
  const expected = ['hover:text-foreground', 'aria-[pressed=true]:bg-primary', 'border-input', 'data-[x=y]:ring-2', 'bg-[var(--chart-1)]', 'var(--chart-1)', 'text-primary-foreground/60', 'opacity-45']
  const tokensOk = expected.every((e) => t.includes(e)) && !t.includes('text-label') && !t.includes('min-h-6')
  const seg = { lol: [`${LOL_REV}:frontend/src/components/scout/viz.tsx#Segmented`], port: [`${LOL_REV}:frontend/src/components/scout/viz.tsx#Segmented`], allow: [] }
  const self = comparePair(seg, names)
  const val = comparePair({ ...seg, port: ['val:src/components/shared/layout.tsx#Seg'] }, names)
  const named = [...val.missing, ...val.extra].join(' ')
  const failures = []
  if (!tokensOk) failures.push('tokenizer')
  if (self.missing.length || self.extra.length) failures.push('segmented against itself')
  if (!(named.includes('bg-primary') && named.includes('bg-accent-tint'))) failures.push('segmented against Val Seg does not name bg-primary and bg-accent-tint')
  if (failures.length) {
    console.error('self-check failed:', failures.join('; '))
    process.exit(1)
  }
  console.log('self-check ok')
}

if (process.argv[2] === '--self-check') selfCheck()
else {
  const [file, flag, only] = process.argv.slice(2)
  if (!file) {
    console.error('usage: node class-tokens.mjs <part-pairs.json> [--only <pair>] | --self-check')
    process.exit(1)
  }
  const names = colorNames()
  let failed = 0
  for (const pair of JSON.parse(readFileSync(file, 'utf8')).filter((p) => flag !== '--only' || p.name === only)) {
    const r = comparePair(pair, names)
    if (r.skipped) console.log(`${pair.name}: skipped, port not built yet (${pair.lands})`)
    else if (r.missing.length || r.extra.length) {
      failed++
      console.log(`${pair.name}: FAIL\n  only in LoL: ${r.missing.join(', ') || 'none'}\n  only in port: ${r.extra.join(', ') || 'none'}`)
    } else console.log(`${pair.name}: ok`)
  }
  process.exit(failed ? 1 : 0)
}
