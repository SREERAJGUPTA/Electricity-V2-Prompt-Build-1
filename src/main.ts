/// <reference types="vite/client" />

import './theme.css'
import {
  part,
  catalogue,
  ports,
  solve,
  thermalStep,
  type Lab,
  type Part,
  type Point,
  type Kind,
  type Result,
  type Wire,
  meter,
  source,
  sign,
  fmt,
  display,
  resistance,
  ranges,
  modes,
  lossR,
} from './model'
import {
  anchors,
  body,
  defs,
  esc,
  xy,
  distance,
  renderPart,
  sockets,
  rounded,
  lead,
  name,
  plug,
  dialAngles,
  symbol,
  label,
} from './art'
import { lessons, preset, parse, bounds, check } from './lessons'
import { btn as B, icon } from './icons'
import { compass, field } from './field'
const $ = <T extends Element = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!
const html = (s: string, h: string) => {
  const e = $(s)
  if (e) e.innerHTML = h
}
const put = (s: string, h: string) => {
  const e = $(s)
  if (e && e.textContent !== h) e.textContent = h
}
const board = $<SVGSVGElement>('#board'),
  world = $<SVGGElement>('#world'),
  modal = $<HTMLDialogElement>('#modal')
board.querySelector('defs')!.outerHTML = defs
function arrange(l: Lab) {
  const m = l.parts.find((p) => p.id === 'm')
  if (m && innerWidth <= 760) {
    m.x = 436
    m.y = 653
    m.free = [
      { x: 215, y: 643 },
      { x: 274, y: 643 },
    ]
  }
  return l
}
let lab = arrange(preset()),
  n = solve(lab),
  base = '',
  sel = '',
  depth = 0,
  diagram = false,
  electron = false,
  showFlow = true,
  paused = false,
  speed = 1,
  panel = false,
  tray = innerWidth > 760,
  first = '',
  probe = '',
  trace = '',
  hint = false,
  variant = 0,
  quiet = true,
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches,
  phase = 0,
  focused = '',
  join = '',
  dock = false
let map = anchors(lab)
const uid = () => 'u' + crypto.randomUUID().slice(0, 8)
const get = (id: string) => lab.parts.find((p) => p.id === id)
const wire = (id: string) => lab.wires.find((w) => w.id === id)
const selected = () => get(sel)
const snapshot = () => JSON.stringify(lab)
const undo: string[] = [],
  redo: string[] = []
type Row = {
  t: number
  id: string
  i: number
  v: number
  p: number
  e: number
  temp: number
}
let history: Row[] = [],
  captures: Row[] = [],
  lastSample = 0
const stacked = () =>
  innerWidth <= 760 && (lab.parts.find((p) => p.id === 'm')?.y || 0) > 480
const initial = () =>
  stacked() ? { x: 345, y: 437, z: 1 } : { x: 510, y: 209, z: 1 }
let cameras = [initial(), initial()]
const cam = () => cameras[+diagram]
const mobile = () => innerWidth <= 760
const accent = (a: boolean) => (a ? 'active' : '')
const disabled = (a: boolean) => (a ? 'disabled' : '')
const split = '<i class="split"></i>'
const seg = (s: string) => '<div class="seg">' + s + '</div>'
const row = (s: string) => '<div class="row">' + s + '</div>'
const title = (s: string, close = 'close') =>
  row('<h2>' + s + '</h2>' + B(close, 'X', '', 'Close'))
const action = (key: string, text: string, i = '') =>
  B(key, i, text, '', 'soft')
function toast(msg: string) {
  put('#feedback', msg)
  clearTimeout(timer)
  timer = window.setTimeout(() => put('#feedback', ''), 3900)
}
let timer = 0
try {
  const saved = localStorage.getItem('studio1')
  if (saved) {
    lab = parse(saved)
    cameras = [initial(), initial()]
  }
} catch {
  toast('Could not restore this save. Opening the starter circuit.')
}
base = snapshot()
function persist() {
  try {
    localStorage.setItem('studio1', snapshot())
  } catch {
    toast('Storage unavailable. Export a JSON copy.')
  }
}
function commit(before: string, full = true) {
  if (before !== snapshot()) {
    undo.push(before)
    if (undo.length > 80) undo.shift()
    redo.length = 0
  }
  first = probe = trace = join = ''
  refresh(full)
  persist()
}
function edit(fn: () => void, full = true) {
  const b = snapshot()
  fn()
  commit(b, full)
}
function restore(from: string[], to: string[]) {
  if (!from.length) return
  to.push(snapshot())
  lab = JSON.parse(from.pop()!)
  if (!get(sel) && !wire(sel)) sel = ''
  first = probe = trace = join = ''
  history = history.filter((s) => s.t <= lab.time)
  refresh()
  persist()
}
function load(next: Lab, v = 0) {
  clearTimeout(timer)
  put('#feedback', '')
  if (
    next.lesson === lab.lesson &&
    next.seed === lab.seed &&
    next.lesson >= 0 &&
    !next.notes
  )
    next.notes = lab.notes
  undo.push(snapshot())
  redo.length = 0
  lab = next
  base = snapshot()
  variant = v
  history = []
  captures = []
  lastSample = 0
  phase = 0
  drift.clear()
  sel = first = probe = trace = join = ''
  cameras = [initial(), initial()]
  hint = paused = dock = false
  speed = 1
  panel = depth > 0 || [6, 7].includes(lab.lesson)
  if (panel) sel = get('load')?.id || lab.parts[0]?.id || ''
  modal.close()
  refresh()
  persist()
}
function zoom() {
  return (
    Math.min(
      board.clientWidth / (stacked() ? 700 : 1020),
      board.clientHeight / (stacked() ? 960 : 510),
    ) * cam().z || 1
  )
}
function camera() {
  const { x, y } = cam(),
    z = zoom()
  world.setAttribute(
    'transform',
    'translate(' +
      board.clientWidth / 2 +
      ' ' +
      board.clientHeight / 2 +
      ') scale(' +
      z +
      ') translate(' +
      -x +
      ' ' +
      -y +
      ')',
  )
  if (dense.length) denseFrame()
  put('#percent', Math.round(cam().z * 100) + '%')
}
function fit() {
  const pts = [
    ...lab.parts,
    ...lab.wires.flatMap((w) => w.bends),
    ...lab.parts
      .filter(meter)
      .flatMap((p) => p.free.filter((_, i) => !p.tips[i])),
  ]
  if (!pts.length) {
    cameras[+diagram] = initial()
    camera()
    return
  }
  const xs = pts.map((t) => t.x),
    ys = pts.map((t) => t.y),
    x = Math.min(...xs) - 120,
    y = Math.min(...ys) - 155,
    w = Math.max(...xs) + 130 - x,
    h = Math.max(...ys) + 175 - y
  const c = cam()
  c.x = x + w / 2
  c.y = y + h / 2
  c.z = 1
  c.z = Math.min(
    3,
    Math.min(board.clientWidth / w, board.clientHeight / h) / zoom(),
  )
  camera()
}
function point(e: { clientX: number; clientY: number }) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    world.getScreenCTM()!.inverse(),
  )
  return { x: p.x, y: p.y }
}
function zoomBy(f: number, at?: Point) {
  const c = cam(),
    old = c.z
  c.z = Math.min(5, Math.max(0.18, c.z * f))
  if (at) {
    c.x += (at.x - c.x) * (1 - old / c.z)
    c.y += (at.y - c.y) * (1 - old / c.z)
  }
  camera()
}
new ResizeObserver(camera).observe(board)
function drawTray() {
  $('#tray').hidden = !tray
  html(
    '#tray',
    title('Parts', 'tray').replace(icon('X'), icon('PanelLeftClose')) +
      '<div class="parts">' +
      (Object.keys(catalogue) as Kind[])
        .map((k) => {
          const p = part(k, 'preview'),
            m = meter(p)
          return (
            '<button data-kind="' +
            k +
            '" title="Add ' +
            catalogue[k][0] +
            '"><svg viewBox="' +
            (k === 'lamp' || k === 'filament'
              ? '-100 -138 200 188'
              : k === 'switch'
                ? '-105 -84 210 144'
                : '-100 -65 200 130') +
            '">' +
            (m
              ? k === 'dmm'
                ? '<image href="./kit/meter.webp" x="-49" width="98" height="130" y="-65"/><image href="./kit/dial.webp" x="-24" width="48" height="48" y="-5"/>'
                : '<circle r="59" fill="url(#post)"/><circle r="49" fill="#fff8e8"/>' +
                  label(k === 'ammeter' ? 'A' : 'V', 0, 24, 70)
              : body(p).replace('data-light="preview"', 'opacity="0"')) +
            '</svg>' +
            catalogue[k][0] +
            '</button>'
          )
        })
        .join('') +
      '</div>' +
      B('blank', 'Plus', 'Blank bench', '', 'blank'),
  )
}
function chrome() {
  html(
    '#depth',
    ['Explore', 'Measure', 'Explain']
      .map((v, i) =>
        B(
          'depth:' + i,
          ['Compass', 'Ruler', 'BookOpen'][i],
          v,
          v,
          accent(i === depth),
        ),
      )
      .join(''),
  )
  html(
    '#menu',
    B(
      'lessons',
      'BookOpenCheck',
      'Investigations' + icon('ChevronDown', 14),
      'Investigations',
      'primary',
    ) +
      B('files', 'FolderOpen', '', 'Experiments and exports') +
      B('settings', 'Settings2', '', 'Settings and help'),
  )
  html(
    '#toolbar',
    (!tray ? B('tray', 'PanelLeftOpen', 'Parts', 'Parts') : '') +
      seg(
        B('view:0', 'Box', 'Instrument', 'Instrument', accent(!diagram)) +
          B(
            'view:1',
            'CircuitBoard',
            'Schematic',
            'Schematic',
            accent(diagram),
          ),
      ) +
      split +
      seg(
        B(
          'flow:0',
          'ArrowRight',
          'Conventional current',
          'Conventional current',
          accent(!electron),
        ) + B('flow:1', '', 'Electron flow', 'Electron flow', accent(electron)),
      ) +
      B('eye', showFlow ? 'Eye' : 'EyeOff', '', 'Toggle flow overlay') +
      '<div class="grow"></div>' +
      B('undo', 'Undo2', '', 'Undo', '', disabled(!undo.length)) +
      B('redo', 'Redo2', '', 'Redo', '', disabled(!redo.length)) +
      split +
      B('reset', 'RotateCcw', 'Reset', 'Reset circuit') +
      (!panel ? B('panel', 'PanelRightOpen', '', 'Inspector') : ''),
  )
  const lesson = lessons[lab.lesson]
  html(
    '#question',
    '<div>' +
      (lesson
        ? '<button data-action="guide" class="eyebrow">' +
          icon('FlaskConical', 16) +
          ' Investigation 0' +
          (lab.lesson + 1) +
          '<b>·</b>' +
          lesson[0] +
          icon('ChevronRight', 15) +
          '</button><h1>' +
          lesson[1] +
          '</h1>'
        : '<h1>Free exploration</h1><p>Place a part, then select two terminals to wire them.</p>') +
      '</div>' +
      (lesson ? B('hint', 'Lightbulb', 'Hint', 'Show hint', 'outline') : ''),
  )
  html(
    '#bottom',
    '<div class="float">' +
      B(
        'pause',
        paused ? 'Play' : 'Pause',
        '',
        paused ? 'Run' : 'Pause',
        'play',
      ) +
      B('step', 'StepForward', '', 'Single step') +
      '<output id="time"></output>' +
      split +
      B(
        'speed',
        '',
        speed + '×' + icon('ChevronDown', 14),
        'Simulation speed',
      ) +
      '</div><div id="state"></div><div class="float">' +
      B('out', 'Minus', '', 'Zoom out') +
      '<output id="percent"></output>' +
      B('in', 'Plus', '', 'Zoom in') +
      split +
      B('fit', 'Maximize', '', 'Fit circuit') +
      '</div>',
  )
  $('#panel').hidden = !panel
  $('#tray').hidden = !tray
  if (panel) drawPanel()
  camera()
}
function pathFor(w: Wire) {
  return rounded([map[w.a], ...w.bends, map[w.b]])
}
function wirePaint(w: Wire) {
  const sourcePort = [w.a, w.b].some((t) => {
    const p = get(t.split('.')[0])!
    return source(p) && t.endsWith(p.rev ? 'B' : 'A')
  })
  const c = n.bad.has(w.a)
    ? '#cc2d22'
    : trace.split(' ').includes(w.id) || w.id === sel
      ? '#158f89'
      : diagram
        ? '#172b41'
        : sourcePort
          ? '#c83e2c'
          : '#233549'
  const d = pathFor(w)
  return (
    '<g data-wire="' +
    w.id +
    '" tabindex="0" role="button" aria-label="Wire ' +
    w.a +
    ' to ' +
    w.b +
    '" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    d +
    '" stroke="#fcf9f3" stroke-width="16"/><path d="' +
    d +
    '" stroke="transparent" stroke-width="28"/><path class="wire" d="' +
    d +
    '" stroke="' +
    c +
    '" stroke-width="' +
    (diagram ? 4 : 10) +
    '"/>' +
    (diagram
      ? ''
      : '<path d="' +
        d +
        '" transform="translate(0 -2)" stroke="white" stroke-opacity=".21" stroke-width="2"/>') +
    '</g>'
  )
}
let tracks: {
  path: SVGPathElement
  len: number
  els: SVGElement[]
  id: string
}[] = []
function scene() {
  map = anchors(lab)
  world.innerHTML =
    '<g id="wires">' +
    lab.wires.map(wirePaint).join('') +
    '</g><g id="flow" pointer-events="none"></g>' +
    lab.parts
      .map((p) => renderPart(p, diagram, n, sel, lab.lesson === 3 && !depth))
      .join('') +
    '<g id="pins">' +
    lab.parts.map((p) => sockets(p, map, first, diagram)).join('') +
    '</g><g id="leads">' +
    lab.parts
      .filter(meter)
      .map((p) => lead(p, 0, map, diagram) + lead(p, 1, map, diagram))
      .join('') +
    '</g><g id="handles"></g><g id="ghost" pointer-events="none"></g><g id="labels" pointer-events="none"></g>'
  const w = wire(sel)
  if (w)
    html(
      '#handles',
      (['a', 'b'] as const)
        .map((end) => {
          const t = map[w[end]],
            adj =
              (end === 'a' ? w.bends[0] : w.bends.at(-1)) ||
              map[end === 'a' ? w.b : w.a]
          const f = Math.min(0.25, 29 / (distance(t, adj) || 1))
          return (
            '<circle data-end="' +
            end +
            '" cx="' +
            (t.x + f * (adj.x - t.x)) +
            '" cy="' +
            (t.y + f * (adj.y - t.y)) +
            '" r="11" stroke="#126862" stroke-width="3" fill="white" style="cursor:grab"/>'
          )
        })
        .join('') +
        w.bends
          .map(
            (t, i) =>
              '<circle data-bend="' +
              i +
              '" cx="' +
              t.x +
              '" cy="' +
              t.y +
              '" r="10" fill="white" stroke="#126862" stroke-width="3"/>',
          )
          .join(''),
    )
  drawFlow()
  live()
}
// Composite dense flow separately. Cache sampled geometry on edits.
const canvas = document.createElement('canvas')
canvas.style.cssText =
  'position:absolute;inset:0;pointer-events:none;width:100%;height:100%;transform:translateZ(0)'
board.after(canvas)
const ink = canvas.getContext('2d')!
let dense: {
  id: string
  count: number
  points: { x: number; y: number; angle: number }[]
}[] = []
function cacheDense() {
  for (const w of lab.wires) {
    const path = $<SVGPathElement>('[data-wire="' + w.id + '"] .wire'),
      len = path.getTotalLength()
    if (!len || !isFinite(n.amps[w.id])) continue
    const size = Math.min(2048, Math.ceil(len / 2))
    const points = Array.from({ length: size }, (_, j) => {
      const a = path.getPointAtLength((len * j) / size),
        b = path.getPointAtLength((len * (j + 1)) / size)
      return { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x) }
    })
    dense.push({
      id: w.id,
      count: Math.min(50, Math.max(1, Math.round(len / 65))),
      points,
    })
  }
  denseFrame()
}
function denseFrame() {
  const width = board.clientWidth,
    height = board.clientHeight,
    z = zoom(),
    c = cam()
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  ink.resetTransform()
  ink.clearRect(0, 0, width, height)
  ink.fillStyle = electron ? '#efffff' : '#fffbdf'
  ink.strokeStyle = '#162c40'
  ink.lineWidth = 1.2
  for (const { points, count, id } of dense) {
    const i = n.amps[id]
    if (!isFinite(i) || (!electron && Math.abs(i) < 1e-10)) continue
    const offset = reduced ? 0 : (drift.get(id) || 0) * (electron ? -1 : 1)
    for (let j = 0; j < count; j++) {
      const q =
        points[
          Math.floor(
            (((j + 0.5 + offset + count) % count) / count) * points.length,
          )
        ]
      const x = width / 2 + (q.x - c.x) * z,
        y = height / 2 + (q.y - c.y) * z
      if (x < 0 || x > width || y < 0 || y > height) continue
      const a = q.angle + (i < 0 ? Math.PI : 0),
        cos = Math.cos(a) * z,
        sin = Math.sin(a) * z
      ink.setTransform(cos, sin, -sin, cos, x, y)
      ink.beginPath()
      if (electron) {
        ink.arc(0, 0, 8, 0, Math.PI * 2)
        ink.fill()
        ink.stroke()
        ink.setTransform(z, 0, 0, z, x, y)
        ink.beginPath()
        ink.moveTo(-4, 0)
        ink.lineTo(4, 0)
      } else {
        ink.moveTo(-6, -6)
        ink.lineTo(7, 0)
        ink.lineTo(-6, 6)
        ink.closePath()
        ink.fill()
      }
      ink.stroke()
    }
  }
}
function drawFlow() {
  dense = []
  canvas.hidden = !showFlow || lab.wires.length < 20
  board.classList.toggle('dense', lab.wires.length >= 20)
  const layer = $('#flow')
  tracks = []
  const old = layer.cloneNode(true) as SVGElement
  old.removeAttribute('id')
  if (!reduced && layer.children.length) {
    layer.after(old)
    old.animate([{ opacity: 1 }, { opacity: 0 }], 150).onfinish = () =>
      old.remove()
  }
  layer.innerHTML = ''
  if (!showFlow) return
  if (!canvas.hidden) {
    cacheDense()
    return
  }
  for (const w of lab.wires) {
    const path = $<SVGPathElement>('[data-wire="' + w.id + '"] .wire'),
      len = path.getTotalLength()
    if (!len || !Number.isFinite(n.amps[w.id])) continue
    const g = document.createElementNS(board.namespaceURI, 'g') as SVGGElement
    const count = Math.max(1, Math.round(len / 52))
    g.innerHTML = (
      electron
        ? '<g><circle r="8" fill="#f2fbff" stroke="#126862" stroke-width="1.6"/><path d="M-4 0H4" stroke="#142e44" stroke-width="2"/></g>'
        : '<g><path d="M-6 -6L6 0L-6 6" stroke="#142438" stroke-width="1.2" fill="#fff9cb"/></g>'
    ).repeat(count)
    layer.appendChild(g)
    tracks.push({ path, len, els: [...g.children] as SVGElement[], id: w.id })
  }
  if (!reduced) layer.animate([{ opacity: 0 }, { opacity: 1 }], 150)
  animateFlow()
}
function animateFlow() {
  if (dense.length) {
    denseFrame()
    return
  }
  for (const t of tracks) {
    const i = n.amps[t.id],
      dir = Math.sign(i) * (electron ? -1 : 1)
    t.els.forEach((el, j) => {
      if (!isFinite(i) || (!electron && Math.abs(i) < 1e-10)) {
        el.style.display = 'none'
        return
      }
      el.style.display = ''
      const a =
        (((j +
          0.5 +
          (reduced ? 0 : (drift.get(t.id) || 0) * (electron ? -1 : 1)) +
          t.els.length) %
          t.els.length) /
          t.els.length) *
        t.len
      const p = t.path.getPointAtLength(a),
        q = t.path.getPointAtLength(a + 0.8)
      el.setAttribute(
        'transform',
        'translate(' +
          xy(p) +
          ') rotate(' +
          (electron
            ? 0
            : (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI +
              (dir < 0 ? 180 : 0)) +
          ')',
      )
    })
  }
}
function refresh(full = true) {
  n = solve(lab)
  if (n.errors.some((s) => !s.startsWith('Source'))) paused = true
  if (full) chrome()
  scene()
}
const opts = (items: string[], value: string) =>
  items
    .map(
      (s, i) =>
        '<option value="' +
        i +
        '" ' +
        (s === value ? 'selected' : '') +
        '>' +
        s +
        '</option>',
    )
    .join('')
function partControls(p: Part) {
  const k = p.kind,
    u = catalogue[k][2]
  const slider = (key: string, text: string, unit: string) => {
    const [min, max, step] = bounds(p, key),
      v = Number(p[key as keyof Part])
    const inputs =
      'data-key="' +
      key +
      '" min="' +
      min +
      '" step="' +
      step +
      '" value="' +
      v +
      '"'
    return (
      '<label class="number">' +
      text +
      '<input type="number" ' +
      inputs +
      ' max="' +
      max +
      '" title="' +
      min +
      ' to ' +
      max +
      ' ' +
      unit +
      '">' +
      unit +
      '</label><input aria-label="' +
      text +
      '" type="range" ' +
      inputs +
      ' max="' +
      (max === 1e6 ? Math.max(100, v) : max) +
      '">'
    )
  }
  return (
    (u && !(p.linked && k === 'coil')
      ? slider(
          'value',
          source(p)
            ? k === 'current'
              ? 'Target'
              : 'Emf'
            : k === 'fuse'
              ? 'Rating'
              : 'Resistance',
          u,
        )
      : '') +
    (k === 'battery'
      ? slider('cells', 'Series cells', '') +
        action('expand', 'Expand into cells')
      : '') +
    (source(p) ? action('reverse', 'Reverse polarity', 'ArrowLeftRight') : '') +
    (k === 'current' ? slider('limit', 'Voltage limit', 'V') : '') +
    (k === 'slider' ? slider('pos', 'W from A', '') : '') +
    (k === 'coil'
      ? slider('turns', 'Turns', '') +
        slider('length', 'Length', 'm') +
        row(
          action('reverse', p.rev ? 'Left hand' : 'Right hand') +
            action('core', p.core ? 'Soft iron' : 'Air core'),
        ) +
        action(
          'linked',
          p.linked ? 'Use fixed resistance' : 'Link R to winding',
        )
      : '') +
    (k === 'straight'
      ? action('bg', 'Background ' + (compass.bg ? '20 µT north' : 'off'))
      : '') +
    (['lamp', 'filament'].includes(k)
      ? slider('rated', 'Rated power', 'W') +
        action('bulb', k === 'lamp' ? 'Use filament' : 'Use constant R')
      : '') +
    (k === 'sample'
      ? '<select aria-label="Sample" id="sample">' +
        opts(
          ['Copper · 0.02 Ω', 'Graphite · 30 Ω', 'Rubber · open', 'Unknown'],
          ['Copper · 0.02 Ω', 'Graphite · 30 Ω', 'Rubber · open', 'Unknown'][
            p.sample
          ],
        ) +
        '</select>'
      : '') +
    (k === 'switch' || k === 'change'
      ? action(
          'toggle',
          k === 'switch'
            ? p.on
              ? 'Open switch'
              : 'Close switch'
            : 'Change contact',
        )
      : '') +
    (p.trip
      ? '<p>Fuse open. Disconnect one lead, remove the bypass and reconnect in series. Replace only after isolation.</p>' +
        action('replace', 'Replace fuse', 'RefreshCw')
      : '')
  )
}
function meterControls(p: Part) {
  return (
    '<div class="lcd"><strong id="dock"></strong><small id="caption"></small></div>' +
    (p.kind === 'dmm'
      ? seg(
          modes
            .map((v, i) => B('mode:' + i, '', v, v, accent(v === p.mode)))
            .join(''),
        ) +
        row(
          action('com', p.com ? 'COM ✓' : 'Plug COM') +
            action('jack', p.jack === 'A' ? 'A ✓ → V/Ω' : 'V/Ω → A'),
        )
      : '') +
    row(
      action('tip:0', 'Red +') +
        action('tip:1', 'Black −') +
        action('swap', 'Swap'),
    ) +
    row(action('release:0', 'Lift red') + action('release:1', 'Lift black')) +
    row(
      action('hold', p.hold ? 'Release' : 'Hold') +
        action('record', p.record ? 'Stop' : 'Min/max') +
        action('clear', 'Clear'),
    ) +
    '<label>Range <select id="range">' +
    opts(['Auto', ...ranges(p).map(String)], String(p.range || 'Auto')) +
    '</select></label><p id="extrema"></p>' +
    action('dock', dock ? 'Reduce LCD' : 'Enlarge LCD', 'Maximize') +
    (p.mode === 'Beep'
      ? action('sound', quiet ? 'Enable tone' : 'Mute', 'Volume2')
      : '')
  )
}
function drawPanel() {
  const p = selected(),
    w = wire(sel),
    e = $('#panel'),
    scroll = e.dataset.selection === sel ? e.scrollTop : 0
  e.dataset.selection = sel
  e.classList.toggle('wide', dock && !!p && meter(p))
  html(
    '#panel',
    title(p ? name(p) : w ? 'Wire' : 'Inspector', 'panel') +
      '<div class="details">' +
      (p || w
        ? row(
            (p && !meter(p) ? B('rotate', 'RotateCw', '', 'Rotate') : '') +
              (p ? B('copy', 'Copy', '', 'Duplicate') : '') +
              B('unplug', 'Unplug', '', 'Disconnect') +
              B('pin', 'Focus', '', 'Pin reading') +
              B('delete', 'Trash2', '', 'Delete'),
          )
        : '') +
      (w
        ? '<p>' +
          esc(w.a) +
          ' → ' +
          esc(w.b) +
          '</p>' +
          row(action('bend', 'Add bend') + action('straighten', 'Straighten')) +
          row(action('junction', 'Join here') + action('insert', 'Insert A')) +
          action('moveEnd:a', 'Move first end') +
          action('moveEnd:b', 'Move last end') +
          row(
            action('node', 'Highlight node') + action('trace', 'Trace return'),
          )
        : '') +
      (p && meter(p) ? meterControls(p) : '') +
      (p || w
        ? '<div id="readings"></div>'
        : '<p>Select a component to inspect its readings and change its properties.</p>') +
      (p && ['straight', 'coil'].includes(p.kind)
        ? '<div id="field"></div>'
        : '') +
      (p ? partControls(p) + '<p>' + catalogue[p.kind][3] + '</p>' : '') +
      (p && !meter(p)
        ? '<label>Label <input id="name" maxlength="22" value="' +
          esc(p.label) +
          '"></label>'
        : '') +
      (p && depth > 0
        ? '<h3>History</h3><select id="quantity">' +
          opts(
            [
              'Current (A)',
              'Voltage (V)',
              'Power (W)',
              'Energy (J)',
              'Temperature (°C)',
              'V against I',
            ],
            quantities[quantity],
          ) +
          '</select><div id="graph"></div>' +
          row(
            action('capture', 'Record', 'NotebookPen') +
              action('history', 'Clear graph'),
          )
        : '') +
      (p && depth === 2 ? '<h3>Reasoning</h3><div id="formula"></div>' : '') +
      (lab.lesson >= 0
        ? action('guide', 'Investigation notes', 'BookOpen')
        : '') +
      action('connections', 'Connection list', 'List') +
      action(
        'real',
        lab.real ? 'Real components' : 'Ideal components',
        'Settings2',
      ) +
      '</div>',
  )
  e.scrollTop = scroll
}
const quantities = [
  'Current (A)',
  'Voltage (V)',
  'Power (W)',
  'Energy (J)',
  'Temperature (°C)',
  'V against I',
]
let quantity = 0
function sample(p: Part): Row {
  return {
    id: p.id,
    t: lab.time,
    i: n.amps[p.id] ?? 0,
    v: n.drop[p.id],
    p: n.power[p.id],
    e: p.energy,
    temp: p.temp,
  }
}
function graph(p: Part) {
  const iv = quantity === 5,
    key = (['i', 'v', 'p', 'e', 'temp', 'v'] as const)[quantity]
  const pts = (iv ? captures : history)
    .filter(
      (a) => a.id === p.id && isFinite(a[key]) && isFinite(iv ? a.i : a.t),
    )
    .map((a) => ({ x: iv ? a.i : a.t, y: a[key] }))
  if (pts.length < 2)
    return (
      '<p>' +
      (iv ? 'Record two or more points.' : 'Run the clock to plot.') +
      '</p>'
    )
  const xs = pts.map((a) => a.x),
    ys = pts.map((a) => a.y),
    x0 = Math.min(...xs, iv ? 0 : Infinity),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys, 0),
    y1 = Math.max(...ys, 0)
  const coords = pts.map((a) => ({
    x: 50 + (191 * (a.x - x0)) / (x1 - x0 || 1),
    y: 106 - (88 * (a.y - y0)) / (y1 - y0 || 1),
  }))
  return (
    '<svg viewBox="0 0 260 135"><path d="M50 12V106H246" fill="none" stroke="#887855"/>' +
    label(fmt(y1), 23, 20, 10) +
    label(fmt(y0), 23, 106, 10) +
    label(fmt(x0), 50, 125, 10) +
    label(fmt(x1), 230, 125, 10) +
    label(iv ? 'I (A)' : 'Time (s)', 140, 126, 11) +
    (iv
      ? label('V', 24, 66, 11) +
        coords
          .map(
            (a) =>
              '<circle cx="' +
              a.x +
              '" cy="' +
              a.y +
              '" r="4" fill="#126862"/>',
          )
          .join('')
      : '<polyline fill="none" stroke="#126862" stroke-width="2" points="' +
        coords.map(xy).join(' ') +
        '"/>') +
    '</svg>'
  )
}
let audio: AudioContext | undefined,
  beeping = false
function tone(freq = 760, seconds = 0.16) {
  if (quiet || !audio) return
  const o = audio.createOscillator(),
    g = audio.createGain()
  o.frequency.value = freq
  g.gain.value = 0.045
  o.connect(g)
  g.connect(audio.destination)
  o.start()
  o.stop(audio.currentTime + seconds)
}
const auto = new Map<string, number>()
let lastAnnouncement = '',
  speech = 0
function live() {
  put('#time', lab.time.toFixed(1) + ' s')
  const fault =
    n.warnings[0] ||
    (lab.parts.find((p) => p.trip) && 'Fuse open · select to repair')
  const active = Object.values(n.amps).some((i) => Math.abs(i) > 1e-9)
  const state = first
    ? 'Choose the second terminal'
    : probe
      ? 'Choose a contact'
      : join
        ? 'Drop a terminal on the wire'
        : fault ||
          (active
            ? 'Current flowing'
            : lab.parts.length
              ? 'No current'
              : 'Empty bench')
  const status =
    '<i class="dot ' +
    (fault ? 'warn' : active ? 'on' : '') +
    '"></i>' +
    esc(state)
  if ($('#state').innerHTML !== status) html('#state', status)
  let ring = false,
    pins = '',
    announcement = ''
  for (const p of lab.parts) {
    const id = p.id,
      i = n.amps[id] ?? 0,
      v = n.drop[id],
      power = n.power[id]
    if (meter(p)) {
      const d = display(p, n, auto.get(id))
      auto.set(id, d.index)
      if (p.record && Number.isFinite(n.read[id])) {
        p.min = Math.min(p.min ?? Infinity, n.read[id])
        p.max = Math.max(p.max ?? -Infinity, n.read[id])
      }
      put('[data-digit="' + id + '"]', d.text)
      put(
        '[data-lcd="' + id + '"]',
        [
          p.range || 'AUTO',
          p.hold ? 'HOLD' : '',
          p.record ? 'MIN MAX' : '',
          p.trip ? 'FUSE' : '',
        ].join(' '),
      )
      put(
        '[data-status="' + id + '"]',
        diagram
          ? p.mode + '   ' + d.text
          : n.status[id] || d.caption !== 'Connected'
            ? d.caption
            : '',
      )
      if (sel === id) {
        put('#dock', d.text)
        put('#caption', d.caption + (p.trip ? ' · 10 A fuse open' : ''))
        put(
          '#extrema',
          'Min ' + fmt(p.min ?? NaN) + ' · Max ' + fmt(p.max ?? NaN),
        )
      }
      ring ||= d.caption.startsWith('Continuity')
      announcement += p.kind + ' ' + d.text + ' ' + d.caption + ' '
    }
    const glow = $<SVGElement>('[data-light="' + id + '"]')
    if (glow)
      glow.style.opacity = String(
        1 -
          Math.exp(
            -1.65 *
              (p.kind === 'filament'
                ? (p.temp - 25) / 650
                : Math.max(0, power || 0) / p.rated),
          ),
      )
    const hot = $('[data-hot="' + id + '"]')
    if (hot)
      hot.setAttribute(
        'stroke',
        'hsl(14 90% ' + Math.min(70, 32 + (p.temp - 25) * 1.8) + '%)',
      )
    if (
      p.pin ||
      (depth === 1 && !meter(p) && !['switch', 'junction'].includes(p.kind))
    ) {
      const txt = meter(p)
        ? esc(display(p, n).text)
        : fmt(i) + ' A · ' + fmt(v) + ' V'
      const y =
        p.y +
        (meter(p) ? (p.kind === 'dmm' ? -207 : -100) : p.angle % 180 ? 0 : 106)
      pins +=
        '<g transform="translate(' +
        (p.angle % 180 ? p.x + 152 : p.x) +
        ' ' +
        y +
        ')"><rect x="-85" y="-16" width="170" height="30" rx="8" fill="#15283d"/>' +
        label(txt, 0, 4, 14, 'white') +
        '</g>'
    }
  }
  if (announcement !== lastAnnouncement) {
    lastAnnouncement = announcement
    clearTimeout(speech)
    speech = window.setTimeout(() => put('#sr', announcement), 550)
  }
  if ($('#labels').innerHTML !== pins) html('#labels', pins)
  if (ring && !beeping) tone()
  beeping = ring
  if (!panel) return
  const p = selected(),
    w = wire(sel)
  if (w) put('#readings', 'Non-invasive reading · ' + fmt(n.amps[sel]) + ' A')
  if (!p) return
  const { i, v, p: power } = sample(p)
  const r = resistance(p)
  if (!meter(p)) {
    html(
      '#readings',
      row(
        '<b>' +
          fmt(i) +
          ' A</b><b>' +
          fmt(v) +
          ' V</b><b>' +
          fmt(power) +
          ' W</b>',
      ) +
        (source(p) && p.kind !== 'current'
          ? '<p>Emf ' +
            fmt(p.value * sign(p)) +
            ' V · internal ' +
            fmt(lossR(p, lab.real)) +
            ' Ω · loss ' +
            fmt(p.energy) +
            ' J</p>'
          : '') +
        (p.kind === 'slider'
          ? '<p>A–W ' +
            fmt(r * p.pos) +
            ' Ω · W–B ' +
            fmt(r * (1 - p.pos)) +
            ' Ω<br>W–B ' +
            fmt(n.diff(p.id + '.W', p.id + '.B')) +
            ' V</p>'
          : '') +
        (['heater', 'filament', 'lamp'].includes(p.kind)
          ? '<p>' +
            fmt(p.energy) +
            ' J absorbed' +
            (p.kind === 'lamp' ? '' : ' · ' + p.temp.toFixed(2) + ' °C') +
            '</p>' +
            (p.kind === 'lamp'
              ? ''
              : '<meter min="25" max="' +
                (p.kind === 'heater' ? 100 : 2525) +
                '" value="' +
                p.temp +
                '"></meter>')
          : ''),
    )
  }
  if ($('#field') && !fieldMoving && document.activeElement?.id !== 'compass')
    html('#field', field(p, i))
  if (depth > 0) html('#graph', graph(p))
  if (depth === 2)
    html(
      '#formula',
      '<p>' +
        (meter(p)
          ? 'DC V = Vred − Vblack. Current enters red. A physical meter changes its circuit.'
          : source(p)
            ? 'P = VI = ' +
              fmt(v) +
              ' × ' +
              fmt(i) +
              ' = ' +
              fmt(power) +
              ' W. Negative power means delivery.'
            : isFinite(r) && r > 0 && p.kind !== 'slider'
              ? 'I = V/R = ' +
                fmt(v) +
                ' / ' +
                fmt(r) +
                ' = ' +
                fmt(i) +
                ' A<br>P = I²R = ' +
                fmt(power) +
                ' W'
              : 'Power = voltage drop × current. A closed ideal contact has zero drop.') +
        '</p><p>What changes if you reverse the source? This model solves steady DC and omits switching transients.</p>',
    )
}
function open(titleText: string, content: string) {
  html('#modal', title(titleText) + content)
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function guide(reveal = false) {
  const l = lessons[lab.lesson]
  if (!l) return
  open(
    l[0],
    '<h3>' +
      l[1] +
      '</h3>' +
      row(
        l[4]
          .map((v, i) =>
            B(
              'preset:' + lab.lesson + ':' + i,
              '',
              v,
              '',
              'soft ' + accent(i === variant),
            ),
          )
          .join(''),
      ) +
      (lab.lesson === 8
        ? '<label>Replay seed <input type="number" id="seed" value="' +
          lab.seed +
          '"></label>' +
          action('replay', 'Replay')
        : '') +
      '<details><summary>Hint</summary><p>' +
      l[2] +
      '</p></details><label class="notes">Prediction & observations<textarea id="notes" rows="5" placeholder="What do you expect to happen?">' +
      esc(lab.notes) +
      '</textarea></label>' +
      row(
        action('capture', 'Record reading', 'NotebookPen') +
          action('check', 'Check circuit', 'Check'),
      ) +
      '<p id="verdict"></p>' +
      (lab.lesson === 8
        ? row(
            ['Broken lead', 'Open fuse', 'Bypass']
              .map((s, i) => action('diagnose:' + i, s))
              .join(''),
          )
        : '') +
      '<details ' +
      (reveal ? 'open' : '') +
      '><summary>Explanation</summary><p>' +
      l[3] +
      '</p></details>',
  )
}
function settings() {
  open(
    'Lab settings',
    row(
      B(
        'real',
        'Activity',
        lab.real ? 'Real components' : 'Ideal components',
        '',
        'soft active',
      ) +
        action('contrast', 'High contrast', 'Contrast') +
        action('reduce', reduced ? 'Motion off' : 'Motion on', 'Move') +
        action('sound', quiet ? 'Muted' : 'Sound on', 'Volume2'),
    ) +
      '<p>Real mode uses 0.2 Ω per cell, 0.05 Ω current shunts and 10 MΩ voltage inputs. These values are illustrative. Faults are virtual only.</p><p>Arrows follow positive current. Minus signs move the other way in metal. Marker rate is illustrative, capped at 5 A. Stationary charges have no drift.</p><h3>Controls</h3><p>Tap or drag a part from the tray. Select two posts to wire them. Tap the blade to switch. Drag a probe by its handle. Select a wire for bends, a junction or a series meter.</p><p>Tab and Enter operate parts, tips and posts. Use arrows to move a selected part or dial. Escape cancels. Delete removes. Ctrl Z undoes.</p>' +
      row(
        action('connections', 'Connections', 'List') +
          action('key', 'Symbol key', 'CircuitBoard') +
          action('update', 'Check for update', 'RefreshCw'),
      ),
  )
}
function connect(a: string, b: string, bends: Point[] = []) {
  if (a !== b) lab.wires.push({ id: uid(), a, b, bends })
}
function unlink(p: Part) {
  const pins = ports(p)
  lab.wires = lab.wires.filter(
    (w) => !pins.includes(w.a) && !pins.includes(w.b),
  )
  for (const q of lab.parts)
    q.tips = q.tips.map((t) => (pins.includes(t) ? '' : t))
  p.tips = ['', '']
}
function remove(rejoin = false) {
  const p = selected()
  edit(() => {
    if (p) {
      if (rejoin) connect(p.tips[0], p.tips[1])
      unlink(p)
      lab.parts = lab.parts.filter((q) => q !== p)
    } else lab.wires = lab.wires.filter((w) => w.id !== sel)
    sel = ''
    panel = false
  })
}
function splitWire(w: Wire, t: Point, port?: string, m?: Part) {
  lab.wires = lab.wires.filter((q) => q !== w)
  if (m) {
    m.mode = m.jack = 'A'
    m.com = true
    m.tips = [w.a, w.b]
    return
  }
  if (!port) {
    const j = part('junction', uid(), t.x, t.y)
    lab.parts.push(j)
    port = ports(j)[0]
  }
  const ps = [map[w.a], ...w.bends, map[w.b]]
  let best = Infinity,
    k = 0
  ps.slice(1).forEach((b, i) => {
    const a = ps[i],
      q = distance(t, a) + distance(t, b) - distance(a, b)
    if (q < best) {
      best = q
      k = i
    }
  })
  connect(w.a, port, w.bends.slice(0, k))
  connect(port, w.b, w.bends.slice(k))
}
function midway(w: Wire) {
  const path = $<SVGPathElement>('[data-wire="' + w.id + '"] .wire')
  const { x, y } = path.getPointAtLength(path.getTotalLength() / 2)
  return { x, y }
}
function place(kind: Kind, t?: Point, w?: Wire) {
  const c = cam()
  if (!t) {
    t = { x: c.x, y: c.y }
    for (let j = 0; j < 40 && lab.parts.some((p) => distance(p, t!) < 142); j++)
      t = {
        x: c.x + Math.cos(j * 2.4) * Math.sqrt(j) * 68,
        y: c.y + Math.sin(j * 2.4) * Math.sqrt(j) * 40,
      }
  }
  const p = part(kind, uid(), t.x, t.y)
  lab.parts.push(p)
  if (w) {
    if (kind === 'junction') splitWire(w, t, ports(p)[0])
    if (kind === 'ammeter') splitWire(w, t, undefined, p)
  }
  sel = p.id
  panel = true
  if (mobile()) tray = false
  return p
}
function pick(id: string) {
  sel = id
  trace = ''
  panel = !!id
  if (mobile() && panel) tray = false
  chrome()
  scene()
}
function record() {
  const p =
    lab.lesson === 3 ? get('load') : selected() || get('load') || lab.parts[0]
  if (!p) return
  const s = sample(p)
  captures.push(s)
  if (lab.lesson === 3) quantity = 5
  lab.notes +=
    (lab.notes ? '\n' : '') +
    s.t.toFixed(1) +
    ' s → ' +
    p.id +
    '  ' +
    fmt(s.v) +
    ' V, ' +
    fmt(s.i) +
    ' A, ' +
    fmt(s.p) +
    ' W, ' +
    fmt(s.temp) +
    ' °C' +
    lab.parts
      .filter(meter)
      .map((m) => ' · ' + display(m, n).text)
      .join('')
  if ($('#notes')) $<HTMLTextAreaElement>('#notes').value = lab.notes
  persist()
  toast('Observation recorded')
}
function mode(p: Part, j: number) {
  edit(() => {
    p.mode = modes[j]
    p.hold = ''
    p.min = p.max = null
    p.range = 0
    p.record = false
    p.over = 0
  })
  tone(510, 0.025)
}
function download(file: string, data: Blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(data)
  link.download = file
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
async function png() {
  const svg = board.cloneNode(true) as SVGSVGElement
  svg.setAttribute('width', String(board.clientWidth))
  svg.setAttribute('height', String(board.clientHeight))
  svg.setAttribute('font-family', 'Arial')
  svg.querySelectorAll('#ghost,#handles,#flow').forEach((e) => e.remove())
  for (const img of svg.querySelectorAll('image')) {
    const r = await fetch(img.getAttribute('href')!),
      buf = new Uint8Array(await r.arrayBuffer())
    img.setAttribute(
      'href',
      'data:image/webp;base64,' +
        btoa(Array.from(buf, (b) => String.fromCharCode(b)).join('')),
    )
  }
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: 'image/svg+xml',
  })
  const im = new Image()
  im.src = URL.createObjectURL(blob)
  await im.decode()
  const c = document.createElement('canvas')
  c.width = im.width * 2
  c.height = im.height * 2
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fcf9f3'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(im, 0, 0, c.width, c.height)
  URL.revokeObjectURL(im.src)
  c.toBlob((b) => {
    if (b) download('circuit.png', b)
  })
}
function pathTrace(w: Wire) {
  const edges = n.edges.filter((b) => b.id !== w.id),
    seen = new Set([w.a])
  function visit(t: string): string[] | undefined {
    if (t === w.b) return []
    for (const b of edges) {
      if (t !== b.a && t !== b.b) continue
      const q = t === b.a ? b.b : b.a
      if (seen.has(q)) continue
      seen.add(q)
      const result = visit(q)
      if (result) return [b.id, ...result]
    }
  }
  const result = visit(w.a)
  if (!result) toast('No complete return path')
  return [w.id, ...(result || [])].join(' ')
}
function act(key: string) {
  const [a, arg, b] = key.split(':'),
    j = Number(arg),
    p = selected()!,
    w = wire(sel)!
  switch (a) {
    case 'close':
      modal.close()
      return
    case 'depth':
      depth = j
      panel = j > 0
      if (panel && !sel) sel = get('load')?.id || lab.parts[0]?.id || ''
      if (mobile()) tray = false
      break
    case 'tray':
      tray = !tray
      if (mobile()) panel = false
      break
    case 'panel':
      panel = !panel
      if (mobile()) tray = false
      break
    case 'view':
      diagram = !!j
      break
    case 'flow':
      electron = !!j
      chrome()
      drawFlow()
      live()
      return
    case 'eye':
      showFlow = !showFlow
      chrome()
      drawFlow()
      live()
      return
    case 'undo':
      restore(undo, redo)
      return
    case 'redo':
      restore(redo, undo)
      return
    case 'reset':
      load(parse(base), variant)
      return
    case 'blank':
      load(preset(-1))
      return
    case 'fit':
      fit()
      return
    case 'in':
    case 'out':
      zoomBy(a === 'in' ? 1.2 : 1 / 1.2)
      return
    case 'pause':
      paused = !paused
      chrome()
      live()
      return
    case 'step':
      paused = true
      advance()
      chrome()
      animateFlow()
      live()
      return
    case 'speed':
      speed = speed === 1 ? 2 : speed === 2 ? 5 : 1
      break
    case 'hint':
      open(
        'A hint',
        '<p>' +
          lessons[lab.lesson][2] +
          '</p>' +
          action('guide', 'Open investigation'),
      )
      return
    case 'lessons':
      open(
        'Investigations',
        '<p>Choose an editable experiment. Undo returns to your previous circuit.</p>' +
          lessons
            .map(
              (l, i) =>
                '<button class="lesson" data-action="preset:' +
                i +
                ':0"><b>0' +
                (i + 1) +
                '</b>' +
                l[0] +
                icon('ChevronRight') +
                '</button>',
            )
            .join('') +
          action('blank', 'Blank bench', 'Plus'),
      )
      return
    case 'preset':
      load(arrange(preset(j, +b, j === lab.lesson ? lab.seed : undefined)), +b)
      return
    case 'guide':
      guide()
      return
    case 'replay':
      load(
        preset(
          8,
          0,
          Math.max(
            0,
            Math.floor(Number($<HTMLInputElement>('#seed').value) || 0),
          ),
        ),
      )
      return
    case 'diagnose':
      put(
        '#verdict',
        !lab.notes.includes('→') ||
          !lab.parts.some((q) => meter(q) && isFinite(n.read[q.id]))
          ? 'Record a supporting measurement first.'
          : lab.seed % 3 === j
            ? 'Diagnosis matches the starting fault.'
            : 'Check the voltage across another part.',
      )
      return
    case 'check':
      put(
        '#verdict',
        check(lab, n)
          ? 'Relationship observed. Explain the reading in your notes.'
          : lessons[lab.lesson][2],
      )
      return
    case 'settings':
      settings()
      return
    case 'files':
      open(
        'Experiments',
        '<p>The current bench saves on this device. Export JSON to share or reopen it.</p>' +
          row(
            action('save', 'Save JSON', 'Save') +
              action('import', 'Open JSON', 'Upload') +
              action('png', 'Circuit PNG', 'FileImage') +
              action('csv', 'CSV readings', 'ChartLine') +
              action('blank', 'Blank bench', 'Plus'),
          ),
      )
      return
    case 'save':
      download(
        'experiment.json',
        new Blob([snapshot()], { type: 'application/json' }),
      )
      return
    case 'import':
      $('#file').click()
      return
    case 'png':
      modal.close()
      png().catch(() => toast('Could not render export'))
      return
    case 'csv':
      download(
        'readings.csv',
        new Blob(
          [
            [
              'time_s,part,current_A,voltage_V,power_W,energy_J,temperature_K',
              ...[...history, ...captures].map((r) =>
                [r.t, r.id, r.i, r.v, r.p, r.e, r.temp + 273.15].join(','),
              ),
            ].join('\n'),
          ],
          { type: 'text/csv' },
        ),
      )
      return
    case 'real':
      edit(() => (lab.real = !lab.real))
      if (modal.open) settings()
      return
    case 'contrast':
      document.body.classList.toggle('contrast')
      return
    case 'reduce':
      reduced = !reduced
      document.body.classList.toggle('still', reduced)
      settings()
      return
    case 'sound':
      quiet = !quiet
      if (!quiet) {
        audio ??= new AudioContext()
        audio.resume()
        tone()
      }
      if (modal.open) settings()
      else drawPanel()
      return
    case 'connections':
      open(
        'Connections',
        lab.wires
          .map((w) => action('select:' + w.id, w.a + ' ↔ ' + w.b))
          .join(' ') +
          '<p>' +
          lab.parts
            .map(
              (p) =>
                p.id +
                ' · ' +
                name(p) +
                ' ' +
                (meter(p)
                  ? p.tips.map((t) => t || 'free').join(' / ')
                  : ports(p).join(', ')),
            )
            .join('<br>') +
          '</p>',
      )
      return
    case 'select':
      modal.close()
      pick(arg)
      return
    case 'key':
      open(
        'Symbol key',
        (['cell', 'lamp', 'switch', 'resistor', 'coil'] as Kind[])
          .map((k) =>
            row(
              '<svg width="140" height="64" viewBox="-86 -40 172 80">' +
                symbol(part(k, 'key')) +
                '</svg>' +
                catalogue[k][0],
            ),
          )
          .join('') +
          '<p>Long plate + · A ammeter · V voltmeter · solid dot junction. A gap at a crossing means the wires are insulated.</p>',
      )
      return
    case 'update':
      navigator.serviceWorker
        ?.getRegistration()
        .then(async (r) => {
          await r?.update()
          await r?.waiting?.postMessage('activate')
          setTimeout(() => location.reload(), 450)
        })
        .catch(() => toast('Update unavailable offline'))
      return
    case 'rotate':
      if (p && !meter(p)) edit(() => (p.angle = (p.angle + 90) % 360))
      return
    case 'copy':
      if (p)
        edit(() => {
          const q = structuredClone(p)
          q.id = uid()
          q.x += 70
          q.y += 90
          q.tips = ['', '']
          q.free = part(q.kind, q.id, q.x, q.y).free
          lab.parts.push(q)
          sel = q.id
        })
      return
    case 'delete':
      if (p && meter(p) && p.mode === 'A' && p.tips.every(Boolean)) {
        open(
          'Remove meter',
          row(
            action('rejoin', 'Rejoin wire') + action('discard', 'Leave open'),
          ),
        )
        return
      }
      if (w || p) remove()
      return
    case 'rejoin':
    case 'discard':
      modal.close()
      remove(a === 'rejoin')
      return
    case 'unplug':
      if (w) remove()
      else if (p) edit(() => unlink(p))
      return
    case 'pin':
      if (p) edit(() => (p.pin = !p.pin))
      else if (w) toast('Branch current ' + fmt(n.amps[w.id]) + ' A')
      return
    case 'node':
      trace = lab.wires
        .filter((q) => n.node(q.a) === n.node(w.a))
        .map((q) => q.id)
        .join(' ')
      break
    case 'trace':
      trace = pathTrace(w)
      break
    case 'bend':
      edit(() => w.bends.push(midway(w)))
      return
    case 'straighten':
      edit(() => (w.bends = []))
      return
    case 'junction':
      edit(() => {
        splitWire(w, midway(w))
        sel = lab.parts.at(-1)!.id
      })
      return
    case 'insert':
      edit(() => place('ammeter', midway(w), w))
      return
    case 'moveEnd':
      join = arg
      toast('Select a new terminal')
      return
    case 'expand':
      edit(() => {
        const cells = Array.from({ length: p.cells }, (_, i) => ({
          ...part(
            'cell',
            uid(),
            p.x + (i % 4) * 145,
            p.y + Math.floor(i / 4) * 135,
          ),
          angle: p.angle,
          rev: p.rev,
          value: p.value / p.cells,
        }))
        const remap = (t: string) =>
          t === p.id + '.A'
            ? cells[0].id + '.A'
            : t === p.id + '.B'
              ? cells.at(-1)!.id + '.B'
              : t
        for (const w of lab.wires) {
          w.a = remap(w.a)
          w.b = remap(w.b)
        }
        for (const q of lab.parts) q.tips = q.tips.map(remap)
        lab.parts.splice(lab.parts.indexOf(p), 1, ...cells)
        cells
          .slice(1)
          .forEach((q, i) => connect(cells[i].id + '.B', q.id + '.A'))
        sel = cells[0].id
      })
      return
    case 'reverse':
      edit(() => (p.rev = !p.rev))
      return
    case 'core':
    case 'linked':
      edit(() => (p[a] = !p[a]))
      return
    case 'bg':
      compass.bg = !compass.bg
      break
    case 'bulb':
      edit(() => {
        p.kind = p.kind === 'lamp' ? 'filament' : 'lamp'
        p.temp = 25
      })
      return
    case 'toggle':
      edit(() => (p.on = !p.on))
      return
    case 'replace': {
      const q = structuredClone(lab)
      const f = q.parts.find((t) => t.id === sel)!
      f.trip = false
      const r = solve(q)
      if (
        r.errors.length ||
        Math.abs(r.amps[sel] || 0) > (meter(p) ? 10 : p.value) ||
        (meter(p) && p.tips.every(Boolean))
      ) {
        toast('Lift a tip or remove the overload first')
        return
      }
      edit(() => {
        p.trip = false
        p.over = 0
      })
      return
    }
    case 'mode':
      mode(p, j)
      return
    case 'hold':
      edit(() => (p.hold = p.hold ? '' : display(p, n).raw))
      return
    case 'record':
      edit(() => {
        p.record = !p.record
        if (p.record) p.min = p.max = null
      })
      return
    case 'clear':
      edit(() => {
        p.min = p.max = null
        p.record = false
      })
      return
    case 'range':
      edit(() => (p.range = ranges(p)[ranges(p).indexOf(p.range) + 1] || 0))
      return
    case 'jack':
      edit(() => (p.jack = p.jack === 'A' ? 'V' : 'A'))
      return
    case 'com':
      edit(() => (p.com = !p.com))
      return
    case 'tip':
      probe = p.id + '-' + j
      first = ''
      if (mobile()) {
        panel = false
        chrome()
      }
      live()
      return
    case 'release':
      edit(() => (p.tips[j] = ''))
      return
    case 'swap':
      edit(() => p.tips.reverse())
      return
    case 'dock':
      dock = !dock
      break
    case 'history':
      history = []
      captures = []
      lastSample = 0
      lab.time = 0
      drift.clear()
      for (const q of lab.parts) {
        q.energy = 0
        q.temp = 25
      }
      n = solve(lab)
      break
    case 'capture':
      record()
      live()
      return
  }
  chrome()
  scene()
}
function attach(t: string) {
  if (probe) {
    const [id, i] = probe.split('-')
    edit(() => (get(id)!.tips[+i] = t))
  } else if (join && wire(sel)) {
    const w = wire(sel)!
    if (t !== (join === 'a' ? w.b : w.a)) edit(() => (w[join as 'a' | 'b'] = t))
  } else if (first && first !== t) edit(() => connect(first, t))
  else {
    first = first === t ? '' : t
    scene()
  }
}
function tap(target: Element) {
  const el = target.closest<HTMLElement>(
    '[data-action],[data-mode],[data-jack],[data-kind],[data-tip],[data-port],[data-wire],[data-part],[data-plug]',
  )
  if (!el) {
    if (board.contains(target)) {
      first = probe = join = ''
      pick('')
    }
    return
  }
  const d = el.dataset,
    id = el.closest<HTMLElement>('[data-part]')?.dataset.part
  if (id) sel = id
  if (d.action) act(d.action)
  else if (d.kind) edit(() => place(d.kind as Kind))
  else if (d.port) attach(d.port)
  else if (d.tip) {
    probe = d.tip
    first = ''
    live()
    toast('Choose a contact or drag the probe')
  } else if (d.wire) pick(d.wire)
  else if (d.mode) act('mode:' + d.mode)
  else if (d.jack) {
    const p = selected()!
    if (p.kind === 'dmm')
      edit(() => {
        if (d.jack === '1') p.com = !p.com
        else p.jack = d.jack === '0' ? 'A' : 'V'
      })
  } else if (id) {
    const p = get(id)!
    if (p.kind === 'switch' || p.kind === 'change') {
      if (
        target.tagName === 'text' ||
        (target.tagName === 'rect' && target.getAttribute('y') === '-15')
      )
        pick(id)
      else edit(() => (p.on = !p.on))
    } else pick(id)
  }
}
let fieldMoving = false
function moveCompass(x: number, y: number) {
  const r = Math.hypot(x, y) || 1,
    k = Math.max(5, Math.min(105, r)) / r
  compass.x = x * k || (!y ? 5 : 0)
  compass.y = y * k
  const p = selected()!
  html('#field', field(p, n.amps[p.id] ?? 0))
}
let moving = false,
  cancelDrag = () => {},
  blocked = false
const touches = new Map<number, Point>()
function outside(e: PointerEvent) {
  const r = board.getBoundingClientRect()
  return (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
}
function hitWire(t: Point) {
  const q = new DOMPoint(t.x, t.y)
  return lab.wires.find((w) =>
    $<SVGPathElement>(
      '[data-wire="' + w.id + '"] path:nth-child(2)',
    )?.isPointInStroke(q),
  )
}
function updatePosition(p: Part) {
  map = anchors(lab)
  $('[data-part="' + p.id + '"]').setAttribute(
    'transform',
    'translate(' + xy(p) + ')',
  )
  for (const t of ports(p))
    $('[data-port="' + t + '"]').setAttribute(
      'transform',
      'translate(' + xy(map[t]) + ')',
    )
  for (const w of lab.wires)
    if ([w.a, w.b].some((t) => t.startsWith(p.id + '.'))) updateWire(w)
  for (const m of lab.parts.filter(meter))
    for (const i of [0, 1])
      if (m === p || m.tips[i].startsWith(p.id + '.'))
        $('[data-lead="' + m.id + '-' + i + '"]').outerHTML = lead(
          m,
          i,
          map,
          diagram,
        )
}
function updateWire(w: Wire) {
  const d = pathFor(w)
  document
    .querySelectorAll('[data-wire="' + w.id + '"] path')
    .forEach((el) => el.setAttribute('d', d))
}
function pointer(e: PointerEvent) {
  if (e.button !== 0 || modal.open) return
  const target = e.target as Element,
    fieldEl = target.closest('#compass') as SVGSVGElement | null
  if (fieldEl) {
    const box = $('#field'),
      inv = fieldEl.getScreenCTM()!.inverse()
    box.setPointerCapture(e.pointerId)
    fieldMoving = true
    const move = (ev: PointerEvent) => {
      const q = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(inv)
      moveCompass(q.x, q.y)
    }
    box.onpointermove = move
    box.onlostpointercapture = () => {
      fieldMoving = false
      box.onpointermove = null
    }
    move(e)
    return
  }
  const tile = target.closest<HTMLElement>('[data-kind]'),
    kind = tile?.dataset.kind as Kind
  if (!board.contains(target) && !tile) return
  if (tile && e.pointerType === 'touch' && Math.abs(e.width) > 60) return
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (moving) return
  const data =
    target.closest<HTMLElement>(
      '[data-tip],[data-port],[data-plug],[data-end],[data-bend],[data-dial],[data-action],[data-mode],[data-jack],[data-part],[data-wire]',
    )?.dataset || {}
  const terminalEnd = data.end as 'a' | 'b' | undefined
  const term = terminalEnd
      ? wire(sel)![terminalEnd === 'a' ? 'b' : 'a']
      : data.port,
    tip = data.tip,
    plugId = data.plug,
    mid = (tip || plugId || '').split('-'),
    m = get(mid[0]),
    which = Number(mid[1])
  const p = get(
    data.part || target.closest<HTMLElement>('[data-part]')?.dataset.part || '',
  )
  const begin = point(e),
    saved = snapshot(),
    old = { ...cam() },
    pos = p && { x: p.x, y: p.y },
    pan = !Object.keys(data).length && !tile
  const push = p?.kind === 'push'
  if (push) {
    p.on = true
    refresh(false)
  }
  let dragged = false,
    contact = '',
    last: PointerEvent = e,
    frame = 0,
    candidate = -1,
    pinch = 0,
    dropped: Wire | undefined,
    splitPort = '',
    socket = -1
  const holder = tile || board
  holder.setPointerCapture(e.pointerId)
  moving = true
  function paint() {
    frame = 0
    const ev = last,
      t = point(ev),
      z = zoom(),
      rad = ev.pointerType === 'touch' ? 27 : 18
    if (!dragged) return
    if (pan) {
      if (touches.size === 2) {
        const [a, b] = [...touches.values()],
          d = distance(a, b)
        if (pinch) zoomBy(d / pinch)
        pinch = d
        return
      }
      cam().x = old.x - (ev.clientX - e.clientX) / z
      cam().y = old.y - (ev.clientY - e.clientY) / z
      camera()
      return
    }
    if (term || tip) {
      const nearest = Object.keys(map)
        .filter((k) => k !== term)
        .sort((a, b) => distance(map[a], t) - distance(map[b], t))[0]
      const near = nearest ? distance(map[nearest], t) * z : Infinity
      const keep = contact ? distance(t, map[contact]) * z : Infinity
      contact =
        keep <= rad + 8 && near + 4 >= keep
          ? contact
          : near <= rad
            ? nearest
            : ''
      document
        .querySelectorAll('.terminal')
        .forEach((el) =>
          el.classList.toggle(
            'target',
            el.getAttribute('data-port') === contact,
          ),
        )
      const dest = map[contact] || t
      let caption = contact ? contact + ' · node ' + n.node(contact) : ''
      if (term)
        html(
          '#ghost',
          '<path d="M' +
            xy(map[term]) +
            'L' +
            xy(dest) +
            '" stroke="#126862" fill="none" stroke-dasharray="8 5" stroke-width="5"/>',
        )
      if (m && tip) {
        $('[data-lead="' + tip + '"]').outerHTML = lead(
          m,
          which,
          map,
          diagram,
          dest,
        )
        if (contact) {
          const q = structuredClone(lab),
            r = q.parts.find((p) => p.id === m.id)!
          r.tips[which] = contact
          const temp = solve(q)
          if (Number.isFinite(temp.read[m.id]))
            caption += ' · Preview ' + display({ ...r, hold: '' }, temp).text
        }
      }
      const preview = $('#preview')
      preview.textContent = caption
      preview.style.left = ev.clientX + 'px'
      preview.style.top = ev.clientY - 60 + 'px'
    } else if (plugId && m) {
      socket =
        [0, 1, 2].find(
          (i) =>
            distance(t, {
              x: m.x + (i - 1) * 64,
              y: m.y + (m.kind === 'dmm' ? 137 : 40),
            }) *
              z <
            24,
        ) ?? -1
      $('[data-lead="' + plugId + '"]').outerHTML = lead(
        m,
        which,
        map,
        diagram,
        undefined,
        t,
      )
    } else if (data.dial && p) {
      const angle = (Math.atan2(t.x - p.x, p.y + 56 - t.y) * 180) / Math.PI
      candidate = dialAngles.reduce(
        (best, a, i) =>
          Math.abs(angle - a) < Math.abs(angle - dialAngles[best]) ? i : best,
        0,
      )
      const needle = $<SVGElement>('[data-part="' + p.id + '"] .needle')
      needle.style.transform = 'rotate(' + dialAngles[candidate] + 'deg)'
    } else if (data.bend) {
      const w = wire(sel)!
      w.bends[+data.bend] = t
      updateWire(w)
      const handle = $('[data-bend="' + data.bend + '"]')
      handle.setAttribute('cx', String(t.x))
      handle.setAttribute('cy', String(t.y))
    } else if (kind || (p && pos)) {
      html('#flow', '')
      canvas.hidden = true
      dropped = undefined
      splitPort = ''
      if (p && pos) {
        p.x = pos.x + t.x - begin.x
        p.y = pos.y + t.y - begin.y
        updatePosition(p)
      }
      const k = kind || p!.kind
      if (k === 'junction' || k === 'ammeter') dropped = hitWire(p || t)
      else if (p)
        for (const pin of ports(p)) {
          const w = hitWire(map[pin])
          if (w && ![w.a, w.b].some((a) => a.startsWith(p.id + '.'))) {
            dropped = w
            splitPort = pin
            break
          }
        }
      html(
        '#ghost',
        (kind
          ? '<g opacity=".8" transform="translate(' +
            xy(t) +
            ')">' +
            (meter(part(kind, 'g'))
              ? label(catalogue[kind][0])
              : body(part(kind, 'g'), diagram)) +
            '</g>'
          : '') +
          (dropped
            ? label(
                k === 'ammeter' ? 'Insert in series' : 'Join wire?',
                t.x,
                t.y - 64,
                18,
                '#126862',
              )
            : ''),
      )
    }
  }
  function track(ev: PointerEvent) {
    if (!touches.has(ev.pointerId)) return
    touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    if (ev.pointerId !== e.pointerId && (!pan || touches.size < 2)) return
    if (
      !dragged &&
      Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4
    )
      return
    dragged = true
    last = ev
    if (!frame) frame = requestAnimationFrame(paint)
  }
  function finish(ev?: PointerEvent) {
    if (ev && ev.pointerId !== e.pointerId) return
    if (!moving) return
    moving = false
    cancelDrag = () => {}
    window.removeEventListener('pointermove', track)
    window.removeEventListener('pointerup', finish)
    holder.removeEventListener('lostpointercapture', abort)
    holder.removeEventListener('pointercancel', abort)
    cancelAnimationFrame(frame)
    if (ev && dragged) {
      last = ev
      paint()
    }
    touches.clear()
    put('#preview', '')
    blocked = true
    setTimeout(() => (blocked = false), 0)
    if (push) {
      p.on = false
      refresh()
      return
    }
    if (!ev || (dragged && outside(ev))) {
      lab = JSON.parse(saved)
      Object.assign(cam(), old)
      refresh()
      return
    }
    if (!dragged) {
      tap(target)
      return
    }
    if (pan) return
    if (term && contact) {
      if (terminalEnd) wire(sel)![terminalEnd] = contact
      else connect(term, contact)
    }
    if (m && tip) {
      if (contact) m.tips[which] = contact
      else {
        m.free[which] = point(ev)
        m.tips[which] = ''
      }
    }
    if (m && plugId && !diagram) {
      if (which === 1) m.com = socket === 1
      else m.jack = socket === 2 ? 'V' : socket === 0 ? 'A' : ''
    }
    if (data.dial && p && candidate >= 0) {
      sel = p.id
      mode(p, candidate)
      return
    }
    if (kind) place(kind, point(ev), dropped)
    if (p && dropped) {
      if (p.kind === 'ammeter') splitWire(dropped, p, undefined, p)
      else if (p.kind === 'junction') splitWire(dropped, p, ports(p)[0])
      else if (
        splitPort &&
        confirm('Split this wire and join ' + splitPort + '?')
      )
        splitWire(dropped, map[splitPort], splitPort)
    }
    commit(saved)
    if (contact) put('#sr', 'Connected · ' + contact)
    if (p && !reduced)
      $('[data-part="' + p.id + '"]')?.animate(
        [{ opacity: 0.78 }, { opacity: 1 }],
        120,
      )
  }
  function abort() {
    finish()
  }
  cancelDrag = abort
  window.addEventListener('pointermove', track)
  window.addEventListener('pointerup', finish)
  holder.addEventListener('lostpointercapture', abort)
  holder.addEventListener('pointercancel', abort)
}
document.addEventListener('pointerdown', pointer)
window.addEventListener('pointerup', (e) => touches.delete(e.pointerId))
window.addEventListener('blur', () => cancelDrag())
document.addEventListener('click', (e) => {
  if (!blocked || e.detail === 0) tap(e.target as Element)
})
board.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    zoomBy(Math.exp(-e.deltaY * 0.0014), point(e))
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  const el = e.target as HTMLElement,
    d = el.dataset
  if (e.key === 'Escape') {
    cancelDrag()
    first = probe = join = ''
    scene()
    return
  }
  if (modal.open || el.matches('input,textarea,select')) return
  if (e.ctrlKey && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    act(e.shiftKey ? 'redo' : 'undo')
    return
  }
  if (e.key === 'Delete') act('delete')
  if (!board.contains(el) && el.id !== 'compass') return
  if (['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    tap(el)
    return
  }
  const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
    dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
  if (!dx && !dy) return
  e.preventDefault()
  if (el.id === 'compass') {
    moveCompass(compass.x + dx * 5, compass.y + dy * 5)
    $('#compass').focus()
    return
  }
  const id = el.closest<HTMLElement>('[data-part]')?.dataset.part,
    p = get(id || '')
  if (!p) return
  if (d.dial) {
    mode(p, Math.max(0, Math.min(4, modes.indexOf(p.mode) + dx - dy)))
    $('[data-part="' + id + '"] [data-dial]').focus()
  } else {
    edit(() => {
      p.x += dx * 10
      p.y += dy * 10
    })
    $('[data-part="' + id + '"]').focus()
  }
})
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  if (el.id === 'notes') {
    lab.notes = el.value
    persist()
  }
  if (el.type === 'range' && el.dataset.key) {
    const other = $<HTMLInputElement>(
      'input[type=number][data-key="' + el.dataset.key + '"]',
    )
    other.value = el.value
  }
})
document.addEventListener('change', async (e) => {
  const el = e.target as HTMLInputElement,
    key = el.dataset.key,
    p = selected()!,
    v = +el.value
  if (key) {
    if (!el.value || !el.validity.valid || !isFinite(v)) {
      toast('Enter a value within the shown limits')
      drawPanel()
      return
    }
    edit(() => Object.assign(p, { [key]: v }))
  }
  if (el.id === 'range') edit(() => (p.range = ranges(p)[v - 1] || 0))
  if (el.id === 'sample') edit(() => (p.sample = v))
  if (el.id === 'name') edit(() => (p.label = el.value))
  if (el.id === 'quantity') {
    quantity = v
    live()
  }
  if (el.id === 'file' && el.files?.[0]) {
    try {
      load(parse(await el.files[0].text()))
    } catch {
      modal.close()
      toast('Invalid file. Current circuit retained.')
    }
    el.value = ''
  }
})
const drift = new Map<string, number>()
function advance() {
  for (const w of lab.wires) {
    const i = n.amps[w.id]
    if (isFinite(i))
      drift.set(
        w.id,
        ((drift.get(w.id) || 0) +
          (Math.sign(i) * Math.min(Math.abs(i), 5) * 1.4) / 60) %
          1,
      )
  }
  const tripped = lab.parts.filter((p) => p.trip).length
  n = thermalStep(lab, n, 1 / 60)
  phase += 1 / 60
  if (tripped !== lab.parts.filter((p) => p.trip).length) {
    scene()
    if (panel) drawPanel()
  }
  if (lab.time - lastSample > 0.19999) {
    lastSample = lab.time
    history.push(...lab.parts.map(sample))
    if (history.length > 25000) history.splice(0, lab.parts.length)
  }
}
let last = 0,
  debt = 0,
  painted = 0
function frame(ms: number) {
  if (
    !paused &&
    !document.hidden &&
    (!moving || lab.parts.some((p) => p.kind === 'push' && p.on))
  ) {
    debt += Math.min(0.1, (ms - (last || ms)) / 1000) * speed
    while (debt >= 1 / 60) {
      advance()
      debt -= 1 / 60
    }
    if (!reduced && showFlow) animateFlow()
    if (ms - painted >= 195) {
      live()
      painted = ms
    }
  }
  last = ms
  requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange', () => {
  last = 0
  if (document.hidden) persist()
})
window.addEventListener('pagehide', persist)
for (const key of [
  'meter',
  'lamp',
  'battery',
  'switch',
  'coil',
  'red',
  'black',
  'fuse',
  'resistor',
  'dial',
]) {
  const img = new Image()
  img.onerror = () => {
    document.documentElement.classList.add('fallback')
    diagram = true
    refresh()
  }
  img.src = './kit/' + key + '.webp'
}
drawTray()
refresh()
requestAnimationFrame(frame)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker
    .register('./sw.js')
    .catch(() => toast('Offline cache unavailable'))
