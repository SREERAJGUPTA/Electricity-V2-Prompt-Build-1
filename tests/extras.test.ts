import test from 'node:test'
import assert from 'node:assert/strict'
import { preset, parse, lessons } from '../src/lessons'
import { solve, part, thermalStep, wireField } from '../src/model'
test('all preset variants validate, solve and round-trip', () => {
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < lessons[i][4].length; j++)
      for (const seed of [1, 2, 3]) {
        const lab = preset(i, j, seed)
        assert.deepEqual(parse(JSON.stringify(lab)), lab)
        const n = solve(lab)
        assert.deepEqual(n.errors, [], i + ' ' + j)
      }
})
test('starter state, reversal and branch signs', () => {
  const lab = preset(),
    m = lab.parts[3]
  m.tips = ['gate.B', 'gate.A']
  let n = solve(lab)
  assert.equal(n.read.m, 3)
  assert.equal(n.amps.load, 0)
  lab.parts[2].on = true
  n = solve(lab)
  assert.equal(n.read.m, 0)
  assert.equal(n.amps.load, 0.5)
  lab.parts[0].rev = true
  const r = solve(lab)
  assert.equal(r.amps.w0, -n.amps.w0)
  assert.equal(wireField(r.amps.w0, 2), -wireField(n.amps.w0, 2))
  assert.equal(r.power.load, n.power.load)
})
test('warm filament falls in current and cools after opening', () => {
  const l = preset(3, 1)
  let n = solve(l)
  const cold = n.amps.load
  for (let k = 0; k < 120; k++) n = thermalStep(l, n, 1 / 60)
  assert.ok(n.amps.load < cold)
  const peak = l.parts[1].temp
  l.parts[2].on = false
  n = thermalStep(l, solve(l), 1 / 60)
  assert.ok(l.parts[1].temp < peak && l.parts[1].temp > 25)
  assert.equal(n.amps.load, 0)
})
test('trip after continuous overload, no premature replacement in model step', () => {
  const l = preset(0, 1)
  l.parts[2] = { ...part('fuse', 'gate'), value: 0.3 }
  let n = solve(l)
  for (let i = 0; i < 11; i++) n = thermalStep(l, n, 1 / 60)
  assert.ok(!l.parts[2].trip)
  n = thermalStep(l, n, 1 / 60)
  assert.ok(l.parts[2].trip)
  assert.equal(n.amps.load, 0)
})
test('parallel load splitting and reversibility', () => {
  const l = preset(1, 1)
  l.parts[0].value = 6
  l.parts[1].value = 3
  const n = solve(l)
  assert.equal(n.amps.w0, 3)
  assert.equal(n.amps.load, 2)
  assert.equal(n.amps.q, 1)
  l.parts[0].rev = true
  const m = solve(l)
  assert.equal(m.amps.w0, -3)
  assert.equal(m.power.q, n.power.q)
})
