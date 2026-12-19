import { network, type Branch } from './network'
export const catalogue = {
  battery: [
    'Battery',
    3,
    'V',
    'Chemical action separates charge. Emf adds in series. In parallel, matched cells share the load and lower internal resistance. Voltage alone cannot predict run time.',
  ],
  switch: [
    'Switch',
    0,
    '',
    'An open gap can support voltage. A closed contact joins its two nodes.',
  ],
  lamp: [
    'Bulb',
    6,
    'Ω',
    'A constant resistance teaching lamp. Brightness saturates near rated power.',
  ],
  resistor: [
    'Resistor',
    6,
    'Ω',
    'Fixed resistance converts electrical work to heat.',
  ],
  cell: [
    'Cell',
    1.5,
    'V',
    'Chemistry maintains a potential difference. Electrons travel in the external metal, ions carry charge internally.',
  ],
  slider: [
    'Rheostat',
    100,
    'Ω',
    'A to W uses part of the track. A to B always uses the full resistance without a wiper load.',
  ],
  ammeter: [
    'Ammeter',
    0,
    '',
    'Break the path and insert in series. Current entering red is positive.',
  ],
  voltmeter: [
    'Voltmeter',
    0,
    '',
    'Measure across two points. The red potential minus the black potential gives the reading.',
  ],
  heater: [
    'Heater',
    6,
    'Ω',
    'Heat capacity 20 J/K. Cooling to 25 °C at 0.4 W/K continues with the power off.',
  ],
  coil: [
    'Coil',
    6,
    'Ω',
    'An approximate long solenoid. DC only, without inductive transients.',
  ],
  fuse: [
    'Fuse',
    2,
    'A',
    'Virtual protection opens after 0.20 s continuously above the rating. Isolate the fault before replacement.',
  ],
  junction: [
    'Junction',
    0,
    '',
    'A filled dot joins wires. Crossings alone are insulated.',
  ],
  dmm: [
    'Multimeter',
    0,
    '',
    'Match the red plug to the dial. Current mode belongs in series. Virtual low-voltage teaching device only.',
  ],
  supply: ['DC supply', 6, 'V', 'Ideal adjustable voltage supply.'],
  current: [
    'Current source',
    1,
    'A',
    'Drives a target current until the terminal voltage reaches its limit.',
  ],
  filament: [
    'Filament',
    2,
    'Ω',
    'Simplified filament. Cold resistance rises by 0.45% per kelvin up to 2525 °C.',
  ],
  straight: [
    'Test wire',
    0.1,
    'Ω',
    'Use the cross-section to inspect a long straight wire in air.',
  ],
  sample: [
    'Test clips',
    0,
    '',
    'Illustrative samples. A dim lamp alone cannot rule out a small current.',
  ],
  push: ['Push button', 0, '', 'Contact closes while pressed.'],
  change: ['Changeover', 0, '', 'Connect common A to either B or W.'],
} as const
export type Kind = keyof typeof catalogue
export const modes = ['OFF', 'V', 'A', 'Ω', 'Beep']
export const samples = [0.02, 30, Infinity, 12]
export type Point = { x: number; y: number }
export function part(kind: Kind, id: string, x = 0, y = 0) {
  return {
    id,
    kind,
    x,
    y,
    label: '',
    angle: 0,
    value: Number(catalogue[kind][1]),
    rev: false,
    on: false,
    trip: false,
    over: 0,
    temp: 25,
    energy: 0,
    turns: 500,
    length: 0.25,
    core: false,
    linked: false,
    limit: 24,
    pos: 0.5,
    sample: 0,
    cells: kind === 'battery' ? 2 : 1,
    rated: 1.5,
    mode: kind === 'ammeter' ? 'A' : 'V',
    jack: kind === 'ammeter' ? 'A' : 'V',
    com: true,
    tips: ['', ''],
    free: [
      { x: x - 90, y: y + 180 },
      { x: x + 90, y: y + 180 },
    ],
    range: 0,
    hold: '',
    min: null as number | null,
    max: null as number | null,
    record: false,
    pin: false,
  }
}
export type Part = ReturnType<typeof part>
export type Wire = { id: string; a: string; b: string; bends: Point[] }
export type Lab = {
  version: 1
  parts: Part[]
  wires: Wire[]
  real: boolean
  time: number
  lesson: number
  notes: string
  seed: number
}
export const meter = (p: Part) =>
  ['dmm', 'ammeter', 'voltmeter'].includes(p.kind)
export const source = (p: Part) =>
  ['battery', 'cell', 'supply', 'current'].includes(p.kind)
export const ports = (p: Part) =>
  meter(p)
    ? []
    : (p.kind === 'junction'
        ? ['A']
        : ['slider', 'change'].includes(p.kind)
          ? ['A', 'B', 'W']
          : ['A', 'B']
      ).map((k) => p.id + '.' + k)
export function resistance(p: Part) {
  if (p.kind === 'sample') return samples[p.sample]
  if (p.kind === 'filament') return p.value * (1 + 0.0045 * (p.temp - 25))
  if (p.kind === 'coil' && p.linked)
    return (1.68e-8 * Math.hypot(0.02 * Math.PI * p.turns, p.length)) / 1e-7
  return p.value
}
export const sign = (p: Part) => (p.rev ? -1 : 1)
export const lossR = (p: Part, real: boolean) =>
  real && ['battery', 'cell'].includes(p.kind) ? 0.2 * p.cells : 0
export function solve(l: Lab) {
  const pins = l.parts.flatMap(ports),
    edges: Branch[] = l.wires.map((w) => ({ ...w, r: 0 }))
  const meters = l.parts.filter(meter),
    regs = l.parts.filter((p) => p.kind === 'current')
  const warnings: string[] = [],
    status: Record<string, string> = {},
    read: Record<string, number> = {},
    power: Record<string, number> = {},
    drop: Record<string, number> = {}
  for (const p of l.parts) {
    const [a, b, w] = ports(p),
      id = p.id,
      r = resistance(p)
    if (!a) continue
    if (p.kind === 'current' || p.kind === 'junction') continue
    if (source(p))
      edges.push({ id, a, b, r: lossR(p, l.real), e: sign(p) * p.value })
    else if (p.kind === 'slider')
      edges.push(
        { id, a, b: w, r: p.pos * r },
        { id: id + '.wb', a: w, b, r: (1 - p.pos) * r },
      )
    else if (p.kind === 'change') edges.push({ id, a, b: p.on ? w : b, r: 0 })
    else if (['switch', 'push', 'fuse'].includes(p.kind)) {
      if (p.kind === 'fuse' ? !p.trip : p.on) edges.push({ id, a, b, r: 0 })
    } else if (isFinite(r)) edges.push({ id, a, b, r })
  }
  for (const m of meters) {
    const [a, b] = m.tips,
      id = m.id
    const msg =
      m.mode === 'OFF'
        ? 'Off'
        : !m.com
          ? 'Connect black to COM'
          : m.jack !== (m.mode === 'A' ? 'A' : 'V')
            ? 'Move red to ' + (m.mode === 'A' ? 'A' : 'V/Ω')
            : m.mode === 'A' && m.trip
              ? 'Fuse open · disconnect and repair'
              : !a || !b
                ? 'Attach both tips'
                : ''
    status[id] = msg
    if (!msg && m.mode === 'A')
      edges.push({ id, a, b, sensor: true, r: l.real ? 0.05 : 0 })
  }
  // Start at compliance and regulate if the load permits it.
  const regulated = new Set<string>()
  function run() {
    return network(pins, [
      ...edges,
      ...regs.map((p) => {
        const [a, b] = ports(p)
        return {
          id: p.id,
          a,
          b,
          r: 0,
          ...(regulated.has(p.id)
            ? { j: -sign(p) * p.value }
            : { e: sign(p) * p.limit }),
        }
      }),
    ])
  }
  let n = run()
  for (const p of regs) {
    const [a, b] = ports(p)
    if (n.bad.has(a) || -n.amps[p.id] * sign(p) >= p.value) {
      regulated.add(p.id)
      const candidate = run()
      if (
        Number.isFinite(candidate.diff(a, b)) &&
        Math.abs(candidate.diff(a, b)) <= p.limit + 1e-8
      )
        n = candidate
      else regulated.delete(p.id)
    }
    if (!regulated.has(p.id))
      warnings.push('Voltage limit reached · current outside regulation')
  }
  const floating = new Set<string>()
  for (const m of meters)
    if (!status[m.id] && m.mode === 'V') {
      const [a, b] = m.tips
      if (n.group(a) !== n.group(b)) floating.add(m.id)
      else if (l.real) edges.push({ id: m.id, a, b, r: 1e7 })
    }
  if (l.real && meters.length) n = run()
  const sources = l.parts.filter(source)
  for (const [i, p] of sources.entries())
    for (const q of sources.slice(i + 1)) {
      const [a, b] = ports(p).map(n.node),
        [c, d] = ports(q).map(n.node)
      if (
        ((a === c && b === d) || (a === d && b === c)) &&
        p.value * sign(p) !== q.value * sign(q) * (a === c ? 1 : -1)
      )
        warnings.push('Unequal parallel sources · check circulating current')
    }
  for (const p of l.parts) {
    const id = p.id,
      [a, b, w] = meter(p) ? p.tips : ports(p)
    let v = n.diff(a, p.kind === 'change' && p.on ? w : b)
    const i = n.amps[id] ?? 0
    drop[id] = v
    power[id] = i === 0 ? 0 : v * i
    if (p.kind === 'slider')
      power[id] =
        resistance(p) * (p.pos * i * i + (1 - p.pos) * n.amps[id + '.wb'] ** 2)
    if (!meter(p) || status[id]) continue
    if (p.mode === 'V') {
      if (floating.has(id)) status[id] = 'Floating networks'
      else read[id] = v
    } else if (p.mode === 'A') {
      read[id] = i
      if (
        sources.some((q) => {
          const [x, y] = ports(q).map(n.node)
          return (
            (x === n.node(a) && y === n.node(b)) ||
            (x === n.node(b) && y === n.node(a))
          )
        })
      )
        warnings.push(
          'Meter across source · remove one tip and insert in series',
        )
    } else {
      const touches = (q: Part) =>
        ports(q).some((t) => [n.group(a), n.group(b)].includes(n.group(t)))
      if (sources.some(touches)) status[id] = 'Disconnect sources first'
      else if (l.parts.some((q) => q.kind === 'filament' && touches(q)))
        status[id] = 'Remove nonlinear filament'
      else if (n.group(a) !== n.group(b)) status[id] = 'Open path'
      else
        read[id] =
          network(pins, [
            ...n.edges,
            { id: 'stimulus', a: b, b: a, r: 0, j: 0.001 },
          ]).diff(a, b) * 1000
    }
    if (!status[id] && !Number.isFinite(read[id]))
      status[id] = 'Indeterminate · check bypass'
  }
  if (n.uncertain.size && !n.errors.length)
    warnings.push('Ideal loop · individual currents indeterminate')
  return {
    ...n,
    read,
    power,
    drop,
    status,
    warnings: [...new Set([...n.errors, ...warnings])],
    regulated,
  }
}
export type Result = ReturnType<typeof solve>
export function thermalStep(l: Lab, n: Result, dt: number) {
  let dirty = false
  for (const p of l.parts) {
    const watts = n.power[p.id],
      i = n.amps[p.id] ?? 0
    if (!Number.isFinite(i)) {
      p.over = 0
      continue
    }
    if (p.kind === 'fuse' || (meter(p) && p.mode === 'A')) {
      p.over = Math.abs(i) > (meter(p) ? 10 : p.value) ? p.over + dt : 0
      if (p.over >= 0.2 - 1e-10 && !p.trip) {
        p.trip = true
        dirty = true
      }
    }
    const heat = source(p) ? i * i * lossR(p, l.real) : watts
    if (Number.isFinite(heat) && heat > 0) p.energy += heat * dt
    if (p.kind === 'heater' || p.kind === 'filament') {
      const fil = p.kind === 'filament',
        k = fil ? 0.003 : 0.4,
        C = fil ? 0.0015 : 20,
        prev = p.temp
      p.temp = Math.min(
        fil ? 2525 : Infinity,
        25 +
          (prev - 25) * Math.exp((-k * dt) / C) +
          ((Number.isFinite(heat) ? heat : 0) / k) * -Math.expm1((-k * dt) / C),
      )
      if (fil && prev !== p.temp) dirty = true
    }
  }
  l.time += dt
  return dirty ? solve(l) : n
}
export const wireField = (i: number, cm: number) =>
  (20 * i) / Math.max(0.25, cm)
export function coilField(p: Part, i: number) {
  const micro = (4 * Math.PI * 0.1 * p.turns * sign(p) * i) / p.length
  return p.core ? micro + 50000 * Math.tanh(micro / 1000) : micro
}
export const ranges = (p: Part) =>
  p.mode === 'A'
    ? [2, 10]
    : p.mode === 'V'
      ? [2, 20, 200]
      : [200, 2000, 20000, 200000, 2000000, 20000000]
export const fmt = (v: number) =>
  Number.isFinite(v) ? String(+v.toPrecision(4)) : '—'
export function display(p: Part, n: Result, auto = 0) {
  const v = n.read[p.id],
    s = n.status[p.id],
    unit = p.mode === 'Beep' ? 'Ω' : p.mode
  let index = Math.max(0, Math.min(auto, ranges(p).length - 1))
  while (Math.abs(v) > ranges(p)[index] && index < ranges(p).length - 1) index++
  while (index && Math.abs(v) < ranges(p)[index - 1] * 0.9) index--
  const overflow = Math.abs(v) > (p.range || ranges(p)[index])
  const milli = unit !== 'Ω' && Math.abs(v) < 0.2 && Math.abs(v) > 1e-10
  const num =
    milli && Math.abs(v) < 0.000005
      ? (v * 1000).toExponential(1)
      : (v * (milli ? 1000 : 1))
          .toFixed(milli ? 2 : 3)
          .replace(/^-0\.000$/, '0.000')
  const raw = s
    ? s === 'Open path'
      ? 'OL'
      : '— — —'
    : overflow
      ? 'OL'
      : num + ' ' + (milli ? 'm' : '') + unit
  return {
    raw,
    text: p.mode === 'OFF' ? 'OFF' : p.hold || raw,
    index,
    caption:
      s ||
      (overflow
        ? 'Range exceeded'
        : p.mode === 'Beep'
          ? v < 30 - 1e-9
            ? 'Continuity < 30 Ω'
            : 'No tone'
          : 'Connected'),
  }
}
