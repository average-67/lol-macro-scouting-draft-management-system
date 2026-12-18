import { readFileSync, readdirSync, writeFileSync, mkdtempSync, mkdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { tmpdir } from 'node:os'

const NAMED = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(/\s+/)

const BADGES = ['#e0558f', '#14a585', '#f07028', '#3b8cee', '#e5484d', '#9bc94f', '#d99a0b', '#8f9cf7', '#4fb8c9', '#c76ff0', '#16181d']
const FORBIDDEN = ['rgb(0 0 0 / 100%)']
const SKIP = new Set(['generated.ts', 'routeTree.gen.ts'])

const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/g
const FN = /\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|hwb|color)\([^()]*\)/g
const PALETTE = /(?<![\w-])(?:[\w[\]=-]+:)*(bg|text|border|ring|outline|fill|stroke|from|via|to|divide|decoration|accent|caret|shadow)-((?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})(?:\/(?:\d+|\[[^\]]+\]))?)(?![\w-])/g
const PROP = /(?:^|[\s{;,(])['"]?(color|fill|stroke|box-?[sS]hadow|text-?[sS]hadow|(?:background|border|outline|caret|accent|column-rule|text-decoration)(?:-?[a-zA-Z]+)*)['"]?\s*:\s*([^;}\n]+)/g

const lit = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase()

export function literalsOf(text) {
  const found = new Set()
  for (const m of text.matchAll(HEX)) found.add(lit(m[0]))
  for (const m of text.matchAll(FN)) if (!/var\(|\$\{/.test(m[0])) found.add(lit(m[0]))
  for (const m of text.matchAll(PALETTE)) found.add(lit(`${m[1]}-${m[2]}`))
  for (const m of text.matchAll(PROP)) {
    const value = m[2].replace(/url\([^)]*\)/g, '').replace(/var\([^)]*\)/g, '')
    for (const w of value.toLowerCase().match(/[a-z]+/g) ?? []) if (NAMED.includes(w)) found.add(`named(${w})`)
  }
  return found
}

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return f === 'node_modules' ? [] : walk(p)
    return ['.css', '.ts', '.tsx'].includes(extname(f)) && !SKIP.has(f) ? [p] : []
  })

export function scan(dir) {
  const types = { css: new Set(), ts: new Set(), tsx: new Set() }
  const where = new Map()
  for (const file of walk(dir)) {
    for (const l of literalsOf(readFileSync(file, 'utf8'))) {
      types[extname(file).slice(1)].add(l)
      where.set(l, [...(where.get(l) ?? []), file])
    }
  }
  return { types, where }
}

export function compare(dir, beforeSet) {
  const allowed = new Set([...beforeSet, ...BADGES])
  const { where } = scan(dir)
  const bad = []
  for (const [l, files] of where) if (!allowed.has(l) || FORBIDDEN.includes(l)) bad.push(`${l} in ${files.slice(0, 3).join(', ')}`)
  return bad
}

const selfCheck = () => {
  const root = mkdtempSync(join(tmpdir(), 'colors-'))
  const fixture = (name, body) => {
    const d = join(root, name)
    mkdirSync(d)
    writeFileSync(join(d, name === 'named' ? 'a.css' : 'a.tsx'), body)
    return d
  }
  const ok = fixture('ok', `export const a = 'bg-card text-foreground border-border'; const x = { color: 'var(--x)', fill: 'currentColor', background: 'transparent' }`)
  const named = fixture('named', `.x { color: red; }`)
  const named2 = fixture('named2', `export const s = { background: 'white' }`)
  const hex = fixture('hex', `export const c = '#ABCDEF'`)
  const palette = fixture('palette', `export const c = 'hover:bg-red-500/50 text-white'`)
  const badge = fixture('badge', `export const c = '#E0558F'`)
  const zero = fixture('zero', `export const c = 'rgb(0 0 0 / 100%)'`)
  const base = new Set(['#586372'])
  const results = {
    ok: compare(ok, base).length === 0,
    named: compare(named, base).some((b) => b.startsWith('named(red)')),
    named2: compare(named2, base).some((b) => b.startsWith('named(white)')),
    hex: compare(hex, base).length === 1,
    palette: compare(palette, base).length === 2,
    badge: compare(badge, base).length === 0,
    zero: compare(zero, new Set(['rgb(0 0 0 / 100%)'])).length === 1,
  }
  const failed = Object.entries(results).filter(([, v]) => !v)
  if (failed.length) {
    console.error('self-check failed', failed.map(([k]) => k).join(', '))
    process.exit(1)
  }
  console.log('self-check ok')
}

if (process.argv[2] === '--self-check') selfCheck()
else {
  const [dir, flag, file] = process.argv.slice(2)
  if (!dir) {
    console.error('usage: node colors.mjs <srcDir> [--out <file> | --compare <before.json>] | --self-check')
    process.exit(1)
  }
  if (flag === '--compare') {
    const before = JSON.parse(readFileSync(file, 'utf8'))
    const bad = compare(dir, new Set([...before.css, ...before.ts, ...before.tsx]))
    bad.forEach((b) => console.log('NEW: ' + b))
    console.log(bad.length ? `${bad.length} new color literals` : 'color set matches')
    process.exit(bad.length ? 1 : 0)
  }
  const { types } = scan(dir)
  const out = JSON.stringify({ css: [...types.css].sort(), ts: [...types.ts].sort(), tsx: [...types.tsx].sort() }, null, 2)
  if (flag === '--out') writeFileSync(file, out)
  else console.log(out)
}
