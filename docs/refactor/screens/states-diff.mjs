import { readFileSync } from 'node:fs'
import { PROPS } from './lib.mjs'

const rules = JSON.parse(readFileSync(new URL('./states.json', import.meta.url), 'utf8')).allow

const matches = (when, ctx) =>
  Object.entries(when).every(([k, v]) => {
    if (k === 'state') return v.includes(ctx.state)
    if (k === 'notState') return !v.includes(ctx.state)
    if (k === 'theme') return v === ctx.theme
    if (k === 'kind') return v === ctx.kind
    return ctx.facts[k] === v
  })

const expand = (text, ctx) =>
  text.replaceAll('{before}', ctx.beforeValue).replace(/\{var:(--[\w-]+)\}/g, (_, n) => ctx.vars[n])

export function diffStates(before, after, { allowMissing = [] } = {}) {
  const problems = []
  const notes = []
  for (const [name, states] of Object.entries(before.probes)) {
    for (const [state, b] of Object.entries(states)) {
      const a = after.probes?.[name]?.[state]
      if (!b.found) {
        notes.push(`${name}/${state}: not found on the before build`)
        continue
      }
      if (!a?.found) {
        if (!allowMissing.includes(name)) problems.push(`${name}/${state}: no element on the after build (${a?.selector ?? 'probe missing'})`)
        continue
      }
      for (const p of PROPS) {
        const ctx = { state, theme: after.theme, kind: a.kind, facts: a.facts, vars: before.vars, beforeValue: b.values[p] }
        const rule = rules.find((r) => p in r.set && matches(r.when, ctx))
        const want = rule ? expand(rule.set[p], ctx) : b.values[p]
        if (a.values[p] !== want && a.values[p] !== b.values[p]) problems.push(`${name}/${state} ${p}: ${rule ? `expected ${want} (${rule.id}, ${rule.ref})` : `before ${b.values[p]}`}, after ${a.values[p]}`)
      }
    }
  }
  return { problems, notes }
}

const selfCheck = () => {
  const el = (over = {}, kind = null, facts = {}) => ({
    found: true,
    kind,
    facts: { card: false, full: false, ringed: false, lift: false, ...facts },
    values: Object.fromEntries(PROPS.map((p) => [p, '1'])),
    ...over,
  })
  const file = (e) => ({ theme: 'dark', vars: { '--input': 'x' }, probes: { chip: { idle: e } } })
  const ok = diffStates(file(el()), file(el())).problems.length === 0
  const changed = el()
  changed.values.borderTopColor = '2'
  const bad = diffStates(file(el()), file(changed)).problems.length === 1
  const gone = diffStates(file(el()), file({ found: false })).problems.length === 1
  const skipped = diffStates(file(el()), file({ found: false }), { allowMissing: ['chip'] }).problems.length === 0
  const seg = el({}, 'seg')
  const segBefore = el({}, 'seg')
  segBefore.values.borderTopWidth = '0px'
  seg.values.borderTopWidth = '1px'
  const segFile = (e) => ({ theme: 'dark', vars: { '--input': 'x' }, probes: { seg: { idle: e } } })
  const wide = el({}, 'seg')
  wide.values.borderTopWidth = '2px'
  const wrongSeg = diffStates(segFile(segBefore), segFile(wide)).problems.length === 1 && diffStates(segFile(segBefore), segFile(seg)).problems.length === 0
  if (!(ok && bad && gone && skipped && wrongSeg)) {
    console.error('self-check failed', { ok, bad, gone, skipped, wrongSeg })
    process.exit(1)
  }
  console.log('self-check ok')
}

if (process.argv[2] === '--self-check') selfCheck()
else {
  const [beforeFile, afterFile, ...rest] = process.argv.slice(2)
  if (!beforeFile || !afterFile) {
    console.error('usage: node states-diff.mjs <before.json> <after.json> [--allow-missing probe,probe] | --self-check')
    process.exit(1)
  }
  const i = rest.indexOf('--allow-missing')
  const allowMissing = i >= 0 ? rest[i + 1].split(',') : []
  const { problems, notes } = diffStates(JSON.parse(readFileSync(beforeFile, 'utf8')), JSON.parse(readFileSync(afterFile, 'utf8')), { allowMissing })
  notes.forEach((n) => console.log('note: ' + n))
  problems.forEach((p) => console.log('FAIL: ' + p))
  console.log(problems.length ? `${problems.length} problems` : 'states match')
  process.exit(problems.length ? 1 : 0)
}
