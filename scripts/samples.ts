import { preset, parse, lessons } from '../src/lessons'
import { part } from '../src/model'
import fs from 'node:fs'
fs.mkdirSync('samples', { recursive: true })
for (let i = 0; i < 9; i++)
  for (let j = 0; j < lessons[i][4].length; j++) {
    const l = preset(i, j, 241)
    fs.writeFileSync(
      'samples/0' + (i + 1) + '-' + (j + 1) + '.json',
      JSON.stringify(parse(JSON.stringify(l)), null, 2),
    )
  }
const l = preset(-1)
l.parts = [
  { ...part('supply', 's', 120, 220), angle: 90 },
  part('lamp', 'r6', 522, 330),
  { ...part('resistor', 'r3', 522, 100), value: 3 },
  part('junction', 'left', 320, 100),
  part('junction', 'right', 737, 100),
  {
    ...part('ammeter', 'meter', 846, 338),
    tips: ['right.A', 's.B'],
    free: [
      { x: 800, y: 100 },
      { x: 850, y: 100 },
    ],
  },
]
l.wires = [
  ['s.A', 'left.A'],
  ['left.A', 'r3.A'],
  ['r3.B', 'right.A'],
  ['left.A', 'r6.A'],
  ['r6.B', 'right.A'],
].map(([a, b], i) => ({
  id: 'w' + i,
  a,
  b,
  bends: [
    [{ x: 120, y: 100 }],
    [],
    [],
    [{ x: 320, y: 330 }],
    [{ x: 737, y: 330 }],
  ][i],
}))
fs.writeFileSync(
  'samples/parallel.json',
  JSON.stringify(parse(JSON.stringify(l)), null, 2),
)
