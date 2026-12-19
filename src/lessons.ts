import {
  part,
  ports,
  catalogue,
  meter,
  source,
  solve,
  ranges,
  modes,
  type Lab,
  type Part,
  type Kind,
  type Result,
  type Point,
} from './model'
export const lessons = [
  [
    'The open gap',
    'Can a battery have voltage when no current flows?',
    'Drag the red probe to the right switch contact and black to the left. Then tap the brass blade.',
    'An open gap stops steady current. With no drop across the bulb, the full source voltage appears across the switch. Close it and the drop moves to the bulb.',
    ['Open switch', 'Closed switch'],
  ],
  [
    'Two bulbs',
    'Will the other bulb stay lit if you remove one?',
    'Compare the current before and after each lamp. Try both arrangements.',
    'A series circuit has one path and equal current throughout. Parallel branches share the source voltage and can work independently.',
    ['In series', 'In parallel'],
  ],
  [
    'A dimmer',
    'Which two contacts let you dim the bulb?',
    'Move W. Try moving the lead from B to W.',
    'Only the connection to the wiper changes the length of track in series with the bulb.',
    ['Fixed ends', 'With wiper'],
  ],
  [
    'Unknown resistance',
    'What does the slope of a voltage–current plot tell you?',
    'Select the supply. Try five voltages and capture each reading after settling.',
    'For an ohmic load the slope ΔV / ΔI gives resistance. A warming filament changes resistance, bending the curve.',
    ['Unknown resistor', 'Filament'],
  ],
  [
    'Battery packs',
    'Does a second cell always double the voltage?',
    'Open and close the switch in each arrangement. Record the load voltage and the emf.',
    'Series emfs add with signs. Matched parallel cells keep their emf and share current, reducing the effective internal resistance.',
    ['One cell', 'Aiding', 'Opposed', 'Parallel'],
  ],
  [
    'Meter repair',
    'What is wrong with this measurement?',
    'Select a wire and trace its return path. Check polarity and whether the meter belongs in series.',
    'Swap the tips for positive voltage. Connect a voltmeter across a load. Break a wire to insert an ammeter in series.',
    ['Reversed', 'V in series', 'A bypass'],
  ],
  [
    'Power and heat',
    'Will doubling resistance make the heater hotter?',
    'Try 6 Ω and 12 Ω at 6 V. Repeat at 1 A. Compare power before comparing temperature.',
    'At fixed voltage P = V²/R halves. At fixed current P = I²R doubles if the supply can provide the voltage.',
    ['Fixed voltage', 'Fixed current'],
  ],
  [
    'Magnetic effects',
    'Which way will the compass turn if you reverse the current?',
    'Drag the compass east of the conductor. Reverse the source. Try doubling the coil turns at fixed current.',
    'The right thumb follows conventional current. Curled fingers give field direction. In a long air coil the central field scales with turns per metre at fixed current.',
    ['Straight wire', 'Coil'],
  ],
  [
    'Dark bulb',
    'Why is the lamp dark?',
    'Measure across the lamp, fuse and source. Record a reading before making a diagnosis.',
    'A broken path or open fuse can take the full voltage. A conducting bypass keeps the voltage across the lamp near zero.',
    ['Mystery'],
  ],
] as [string, string, string, string, string[]][]
export function preset(
  lesson = 0,
  v = 0,
  seed = Math.floor(Math.random() * 99999),
): Lab {
  const l: Lab = {
    version: 1,
    parts: [],
    wires: [],
    real: lesson === 4 || lesson === 8,
    lesson,
    notes: '',
    time: 0,
    seed,
  }
  if (lesson < 0) return l
  function add(
    k: Kind,
    id: string,
    x: number,
    y: number,
    props: Partial<Part> = {},
  ) {
    const p = Object.assign(part(k, id, x, y), props)
    l.parts.push(p)
    return p
  }
  function wire(a: string, b: string, ...ps: number[][]) {
    l.wires.push({
      id: 'w' + l.wires.length,
      a,
      b,
      bends: ps.map(([x, y]) => ({ x, y })),
    })
  }
  const cells = lesson === 4,
    series = lesson === 1 && !v,
    parallel = lesson === 1 && v,
    mag = lesson === 7
  const sk = cells
    ? 'cell'
    : (lesson === 6 || mag) && v
      ? 'current'
      : lesson === 3 || lesson === 6 || mag
        ? 'supply'
        : 'battery'
  const src = add(sk, 's', 110, 235, { angle: 90 })
  if (mag) src.value = v ? 0.2 : 0.1
  if (cells && v) {
    const par = v === 3
    src.x = par ? 46 : 110
    src.y = par ? 235 : 165
    add('cell', 'c', par ? 166 : 110, par ? 235 : 313, {
      angle: 90,
      rev: v === 2,
    })
    if (par) {
      wire('s.A', 'c.A', [46, 104], [166, 104])
      wire('s.B', 'c.B', [46, 366], [166, 366])
    } else wire('s.B', 'c.A')
  }
  const k =
    lesson === 3
      ? v
        ? 'filament'
        : 'resistor'
      : lesson === 6
        ? 'heater'
        : mag
          ? v
            ? 'coil'
            : 'straight'
          : 'lamp'
  const load = add(k, 'load', series ? 280 : 377, 104)
  if (lesson === 3 && !v) {
    load.value = 8
    load.label = 'Unknown'
  }
  if (lesson === 8) load.value = 60
  const sw = add(
    lesson === 2 ? 'slider' : lesson === 8 ? 'fuse' : 'switch',
    'gate',
    377,
    366,
    { on: lesson !== 0 || !!v },
  )
  if (lesson === 2) sw.value = 18
  const m = add('dmm', 'm', 892, 192, {
    free: [
      { x: 690, y: 226 },
      { x: 746, y: 226 },
    ],
  })
  if (lesson !== 8 || seed % 3 !== 0) wire('s.A', 'load.A', [src.x, 104])
  if (series) {
    add('lamp', 'q', 503, 104)
    wire('load.B', 'q.A')
  }
  if (parallel) {
    add('lamp', 'q', 377, 234)
    wire('load.A', 'q.A', [250, 104], [250, 234])
    wire('load.B', 'q.B', [508, 104], [508, 234])
  }
  if (lesson !== 5 || v !== 1)
    wire(
      series ? 'q.B' : 'load.B',
      lesson === 2 && v ? 'gate.W' : 'gate.B',
      [634, 104],
      [634, 366],
    )
  wire('gate.A', cells && v && v !== 3 ? 'c.B' : 's.B', [src.x, 366])
  if (lesson === 5) {
    m.tips = v === 1 ? ['load.B', 'gate.B'] : ['load.B', 'load.A']
    if (v === 2) {
      m.mode = m.jack = 'A'
      l.real = true
      src.value = 1.5
    }
  }
  if (lesson === 8) {
    sw.value = 10
    sw.trip = seed % 3 === 1
    if (seed % 3 === 2) wire('load.A', 'load.B', [280, 210], [480, 210])
  }
  return l
}
export function check(l: Lab, n: Result) {
  const loads = l.parts.filter((p) =>
    ['lamp', 'resistor', 'heater', 'straight', 'coil', 'filament'].includes(
      p.kind,
    ),
  )
  const p = loads[0],
    amps = (p: Part) => Math.abs(n.amps[p.id] || 0),
    lit = loads.filter((p) => amps(p) > 1e-8),
    ms = l.parts.filter(meter)
  if (n.errors.length || !p) return false
  switch (l.lesson) {
    case 0:
      return (
        ms.some((m) => m.mode === 'V' && Math.abs(n.read[m.id]) > 0.01) &&
        !lit.length
      )
    case 1:
      return (
        lit.length > 1 &&
        lit.every(
          (q) =>
            Math.abs(Math.abs(n.drop[q.id]) - Math.abs(n.drop[p.id])) < 1e-6,
        ) &&
        l.parts.some(
          (q) =>
            source(q) &&
            Math.abs(Math.abs(n.drop[q.id]) - Math.abs(n.drop[p.id])) < 1e-6,
        )
      )
    case 2:
      return (
        l.parts.some(
          (q) =>
            q.kind === 'slider' &&
            l.wires.some((w) => [w.a, w.b].includes(q.id + '.W')) &&
            Math.abs(n.drop[q.id]) > 0.01,
        ) && lit.length > 0
      )
    case 3:
      return (
        new Set(
          Array.from(
            l.notes.matchAll(/→ [a-z0-9]+  ([-.0-9]+) V/gi),
            (m) => m[1],
          ),
        ).size >= 5
      )
    case 4:
      return l.parts.filter(source).length > 1 && lit.length > 0
    case 5:
      return ms.some((m) =>
        m.mode === 'V'
          ? n.read[m.id] > 0 &&
            Math.abs(n.read[m.id] - Math.abs(n.drop[p.id])) < 1e-6
          : m.mode === 'A' &&
            n.read[m.id] > 0 &&
            Math.abs(n.read[m.id] - amps(p)) < 1e-6,
      )
    case 6:
      return p.value === 12 && lit.length > 0
    case 7:
      return n.amps[p.id] < 0 || (p.kind === 'coil' && p.turns !== 500)
    case 8:
      return ms.some((m) => isFinite(n.read[m.id])) && l.notes.includes('→')
  }
  return false
}
export function bounds(p: Part, key: string) {
  if (key === 'value')
    return source(p)
      ? [0, p.kind === 'current' ? 10 : 24, 0.1]
      : p.kind === 'fuse'
        ? [0.1, 100, 0.1]
        : [0.1, 1e6, 0.1]
  return (
    {
      turns: [1, 5000, 1],
      length: [0.01, 2, 0.01],
      pos: [0, 1, 0.01],
      limit: [0.1, 24, 0.1],
      cells: [1, 12, 1],
      rated: [0.1, 100, 0.1],
    } as Record<string, number[]>
  )[key]
}
export function parse(raw: string): Lab {
  const l: Lab = JSON.parse(raw),
    fail = () => {
      throw Error('Invalid experiment or connection. The bench is unchanged.')
    }
  if (
    l.version !== 1 ||
    !Array.isArray(l.parts) ||
    !Array.isArray(l.wires) ||
    l.parts.length > 200 ||
    l.wires.length > 500 ||
    !Number.isInteger(l.lesson) ||
    l.lesson < -1 ||
    l.lesson >= lessons.length ||
    !Number.isInteger(l.seed) ||
    typeof l.real !== 'boolean' ||
    typeof l.notes !== 'string' ||
    !Number.isFinite(l.time) ||
    l.time < 0
  )
    fail()
  const ids = new Set(),
    pt = (t: Point) =>
      Number.isFinite(t.x) &&
      Number.isFinite(t.y) &&
      Math.max(Math.abs(t.x), Math.abs(t.y)) < 1e5
  function valid(id: string) {
    if (
      typeof id !== 'string' ||
      !/^[a-z][a-z0-9]{0,32}$/i.test(id) ||
      ids.has(id) ||
      id in Object.prototype
    )
      fail()
    ids.add(id)
  }
  for (const p of l.parts) {
    valid(p.id)
    if (meter(p) && p.angle !== 0) fail()
    if (
      (p.kind === 'voltmeter' && p.mode !== 'V') ||
      (p.kind === 'ammeter' && p.mode !== 'A') ||
      typeof p.kind !== 'string' ||
      !Object.hasOwn(catalogue, p.kind) ||
      !pt(p) ||
      !Array.isArray(p.free) ||
      p.free.length !== 2 ||
      !p.free.every(pt) ||
      !Array.isArray(p.tips) ||
      p.tips.length !== 2 ||
      !modes.includes(p.mode) ||
      !['', 'V', 'A'].includes(p.jack) ||
      ![0, 90, 180, 270].includes(p.angle) ||
      ![0, 1, 2, 3].includes(p.sample) ||
      ![0, ...ranges(p)].includes(p.range) ||
      p.temp < 25 ||
      p.over < 0 ||
      p.energy < 0
    )
      fail()
    for (const [k, v] of Object.entries(part(p.kind, p.id))) {
      const a = p[k as keyof Part]
      if (v === null) {
        if (a !== null && !Number.isFinite(a)) fail()
        continue
      }
      if (
        typeof a !== typeof v ||
        (typeof a === 'number' && !Number.isFinite(a))
      )
        fail()
      if (k === 'hold' && /[<>&]/.test(p.hold)) fail()
      const b = bounds(p, k)
      if (
        b &&
        typeof a === 'number' &&
        !(k === 'value' && !catalogue[p.kind][2]) &&
        (a < b[0] || a > b[1] || (b[2] === 1 && !Number.isInteger(a)))
      )
        fail()
    }
  }
  const pins = l.parts.flatMap(ports)
  for (const w of l.wires) {
    valid(w.id)
    if (
      !pins.includes(w.a) ||
      !pins.includes(w.b) ||
      w.a === w.b ||
      !Array.isArray(w.bends) ||
      w.bends.length > 100 ||
      !w.bends.every(pt)
    )
      fail()
  }
  for (const m of l.parts)
    if (m.tips.some((t) => t !== '' && !pins.includes(t))) fail()
  solve(l)
  return l
}
