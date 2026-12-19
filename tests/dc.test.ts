import test from 'node:test'
import assert from 'node:assert/strict'
import {
  type Lab,
  type Part,
  part,
  ports,
  solve,
  thermalStep,
  coilField,
  wireField,
  display,
  modes,
} from '../src/model'
import { network } from '../src/network'
function near(v: number, t: number, tol = Math.abs(t) * 0.001 || 1e-6) {
  assert.ok(Math.abs(v - t) <= tol, v + ' ≠ ' + t)
}
function circuit(...ps: Part[]) {
  const l: Lab = {
    version: 1,
    parts: ps,
    wires: [],
    time: 0,
    real: false,
    lesson: 0,
    notes: '',
    seed: 0,
  }
  function path(...pins: string[]) {
    for (let i = 1; i < pins.length; i++)
      l.wires.push({
        id: 'w' + l.wires.length,
        a: pins[i - 1],
        b: pins[i],
        bends: [],
      })
  }
  return { l, path }
}
const supply = (value = 6) => ({ ...part('supply', 's'), value }),
  R = (id: string, value: number) => ({ ...part('resistor', id), value })
function pair(parallel: boolean, lamp = false) {
  const { l, path } = circuit(
    supply(),
    ...['a', 'b'].map((k, i) => (lamp ? part('lamp', k) : R(k, i ? 6 : 3))),
  )
  path('s.A', 'a.A')
  path('b.B', 's.B')
  if (parallel) {
    path('a.A', 'b.A')
    path('a.B', 'b.B')
  } else path('a.B', 'b.A')
  return l
}
test('series, parallel, opening one branch, lamps', () => {
  let n = solve(pair(false))
  near(n.amps.a, 2 / 3)
  near(n.drop.a, 2)
  near(n.drop.b, 4)
  near(-n.power.s, 4)
  const l = pair(true)
  n = solve(l)
  near(n.amps.a, 2)
  near(n.amps.b, 1)
  near(-n.amps.s, 3)
  near(n.amps.w0, 3)
  near(-n.power.s, 18)
  l.wires.pop()
  n = solve(l)
  near(n.amps.a, 0)
  near(n.amps.b, 1)
  for (const parallel of [true, false])
    for (const k of ['a', 'b'])
      near(solve(pair(parallel, true)).power[k], parallel ? 6 : 1.5)
})
test('real cells, opposing and duplicate constraints', () => {
  const l = pair(false)
  l.parts = [part('cell', 'a'), part('cell', 'b'), R('s', 2.8)]
  l.real = true
  near(solve(l).amps.s, 0.9375)
  l.parts[0].rev = true
  near(solve(l).amps.s, 0)
  const p = pair(true)
  p.parts = l.parts
  p.real = true
  assert.ok(solve(p).warnings.length)
  p.parts[0].rev = false
  const n = solve(p)
  near(n.amps.s, 1.5 / 2.9)
  near(-n.amps.a, 0.75 / 2.9)
  near(-n.amps.b, 0.75 / 2.9)
  p.real = false
  assert.ok(Number.isNaN(solve(p).amps.a))
  near(solve(p).amps.s, 1.5 / 2.8)
  p.parts[0].rev = true
  assert.ok(solve(p).errors.length)
})
test('slider, loaded divider and endpoints', () => {
  const { l, path } = circuit(supply(10), part('slider', 'r'), R('q', 50))
  path('s.A', 'r.A')
  path('s.B', 'r.B')
  near(solve(l).diff('r.W', 'r.B'), 5)
  l.parts[1].pos = 0
  near(solve(l).amps.r, 0.1)
  l.parts[1].pos = 1
  near(solve(l).amps.r, 0.1)
  l.parts[1].pos = 0.5
  path('r.W', 'q.A')
  path('r.B', 'q.B')
  near(solve(l).drop.q, 10 / 3)
})
test('meter modes, inputs, hold, floating and loading', () => {
  const l = pair(false),
    m = part('dmm', 'm')
  l.parts.push(m)
  assert.ok(solve(l).status.m)
  m.tips = ['s.A', 's.B']
  near(solve(l).read.m, 6)
  m.range = 2
  assert.equal(display(m, solve(l)).text, 'OL')
  m.range = 0
  m.tips.reverse()
  near(solve(l).read.m, -6)
  m.hold = display(m, solve(l)).text
  l.parts[0].value = 3
  assert.equal(display(m, solve(l)).text, '-6.000 V')
  near(solve(l).read.m, -3)
  m.hold = ''
  m.com = false
  assert.match(solve(l).status.m, /COM/)
  m.com = true
  m.jack = 'A'
  assert.match(solve(l).status.m, /red/)
  m.jack = 'V'
  for (const mode of modes) {
    m.mode = mode
    if (mode !== 'V') assert.ok(solve(l).status.m)
  }
  m.mode = 'V'
  l.parts[1].value = l.parts[2].value = 1e7
  l.parts[0].value = 9
  m.tips = ['b.A', 'b.B']
  near(solve(l).read.m, 4.5)
  l.real = true
  near(solve(l).read.m, 3)
  m.tips = ['b.A', 'b.A']
  assert.equal(display(m, solve(l)).text, '0.000 V')
  l.parts.push(R('z', 1))
  m.tips[1] = 'z.A'
  assert.match(solve(l).status.m, /Floating/)
})
test('passive test stimulus, strict continuity threshold and isolation', () => {
  const l = pair(true),
    m = part('dmm', 'm')
  m.mode = 'Ω'
  m.tips = ['a.A', 'a.B']
  l.parts.push(m)
  assert.match(solve(l).status.m, /Disconnect/)
  l.parts.shift()
  l.wires.splice(0, 2)
  l.parts[0].value = l.parts[1].value = 100
  near(solve(l).read.m, 50)
  l.wires.pop()
  m.mode = 'Beep'
  l.parts[0].value = 10
  assert.match(display(m, solve(l)).caption, /Continuity/)
  l.parts[0].value = 30
  assert.equal(display(m, solve(l)).caption, 'No tone')
  l.parts[0].kind = 'switch'
  assert.equal(display(m, solve(l)).text, 'OL')
  l.parts[0].on = true
  near(solve(l).read.m, 0)
})
test('shunt, conservation, virtual fuse trip and repair', () => {
  const m = part('dmm', 'm')
  m.mode = m.jack = 'A'
  m.tips = ['s.A', 'r.A']
  const { l, path } = circuit(supply(), m, R('r', 6))
  path('s.B', 'r.B')
  near(solve(l).read.m, 1)
  l.real = true
  near(solve(l).read.m, 6 / 6.05)
  l.parts[0] = { ...part('cell', 's'), value: 3 }
  m.tips[1] = 's.B'
  let n = solve(l)
  near(n.read.m, 12)
  near(n.power.m + n.power.s, 0)
  near(3 * n.read.m, n.power.m + 0.2 * n.amps.s ** 2)
  for (let i = 0; i < 12; i++) n = thermalStep(l, n, 1 / 60)
  assert.ok(m.trip)
  near(n.amps.s, 0)
  m.mode = m.jack = 'V'
  near(solve(l).read.m, 3)
})
test('heating, cooling, regulation, fields at 30 and 60 fps', () => {
  for (const fps of [30, 60]) {
    const { l, path } = circuit(supply(), part('heater', 'r'))
    path('s.A', 'r.A')
    path('s.B', 'r.B')
    let n = solve(l)
    for (let i = 0; i < fps * 10; i++)
      for (let j = 0; j < 60 / fps; j++) n = thermalStep(l, n, 1 / 60)
    const r = l.parts[1]
    near(r.energy, 60)
    near(r.temp, 27.72, 0.05)
    l.wires.pop()
    thermalStep(l, solve(l), 1)
    near(r.energy, 60)
    assert.ok(r.temp < 27.7)
    path('s.B', 'r.B')
    r.value = 12
    near(solve(l).power.r, 3)
    l.parts[0] = part('current', 's')
    near(solve(l).power.r, 12)
    r.value = 30
    near(solve(l).drop.r, 24)
  }
  near(wireField(1, 2), 10)
  near(wireField(-1, 4), -5)
  near(coilField(part('coil', 'c'), 0.2), 502.655)
})
test('bridge and independent fault island', () => {
  const n = network(
    ['a', 'b', 'c', 'd', 'f'],
    ['ab', 'bd', 'ac', 'cd', 'bc']
      .map(([a, b]) => ({ id: a + b, a, b, r: 1 }))
      .concat([
        { id: 's', a: 'a', b: 'd', e: 6, r: 0 },
        { id: 'short', a: 'f', b: 'f', e: 1, r: 0 },
      ] as any),
  )
  near(n.amps.bc, 0)
  near(n.amps.ab + n.amps.ac + n.amps.s, 0)
  assert.ok(n.bad.has('f'))
})
