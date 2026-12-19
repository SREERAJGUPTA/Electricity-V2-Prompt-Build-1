import sharp from 'sharp'
import fs from 'node:fs'
fs.mkdirSync('public/kit', { recursive: true })
const source = 'art/kit.png',
  { width } = await sharp(source).metadata()
const kit = {}
for (const [name, l, t, r, b, a] of [
  ['battery', 30, 132, 400, 326, [0, 0.5, 1, 0.5]],
  ['lamp', 476, 26, 777, 413, [0.14, 0.76, 0.86, 0.76]],
  ['switch', 838, 136, 1231, 324, [0.15, 0.5, 0.85, 0.5]],
  ['resistor', 23, 589, 407, 706, [0, 0.5, 1, 0.5]],
  ['coil', 466, 538, 783, 762, [0, 0.5, 1, 0.5]],
  ['meter', 902, 430, 1180, 837, [0.21, 0.89, 0.5, 0.89, 0.79, 0.89]],
  ['red', 18, 992, 403, 1101, [0, 0.5]],
  ['black', 429, 992, 816, 1103, [0, 0.5]],
  ['fuse', 851, 988, 1233, 1108, [0, 0.5, 1, 0.5]],
]) {
  const [left, top, x, y] = [l, t, r, b].map((v) =>
    Math.round((v * width) / 1254),
  )
  const info = await sharp(source)
    .extract({ left, top, width: x - left, height: y - top })
    .webp({ quality: 95 })
    .toFile('public/kit/' + name + '.webp')
  kit[name] = {
    width: info.width,
    height: info.height,
    anchors: a,
    purpose: name + ' • unpowered apparatus artwork',
  }
}
await sharp('art/dial.png')
  .resize(320)
  .webp({ quality: 94 })
  .toFile('public/kit/dial.webp')
kit.dial = {
  width: 320,
  height: 320,
  anchors: [0.5, 0.5],
  purpose: 'Selector • Blender / scripts/dial.py',
}
const surface = await sharp('art/ivory.png')
  .webp({ quality: 87 })
  .toFile('public/kit/ivory.webp')
kit.ivory = {
  width: surface.width,
  height: surface.height,
  anchors: [],
  purpose: 'Bench background',
  prompt:
    'Use case: photorealistic-natural. One full-bleed 16:9 landscape background texture for a premium scientific museum worktable. Orthographic view of a completely EMPTY, very pale warm ivory matte laboratory desktop, soft diffused window light from top left, very fine subtle tactile linen paper grain. Quiet neutral near-white ivory (#f8f5ef). Only faint feathered soft diagonal daylight shadow in the very far upper right corner and near the far lower left edge, rest is uniform pale ivory surface. Understated high-end studio photography. No objects of any kind, no grid, no lines or borders, no decorations, no writing, no logos, no tools, no horizon, no wood or marble pattern, no dark regions.',
}
fs.writeFileSync(
  'art/manifest.json',
  JSON.stringify(
    {
      generator: 'Built-in ImageGen',
      prompt: fs.readFileSync('art/prompt.txt', 'utf8'),
      kit,
    },
    null,
    2,
  ),
)
console.log(kit)
