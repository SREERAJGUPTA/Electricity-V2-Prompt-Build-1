import {
  type Part,
  type Point,
  type Lab,
  type Kind,
  type Result,
  meter,
  source,
  ports,
  catalogue,
  fmt,
  modes,
  display,
  sign,
  resistance,
} from './model'
export const esc = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
    .replaceAll('>', '&gt;')
export const name = (p: Part) => esc(p.label || catalogue[p.kind][0])
export const xy = (p: Point) => p.x + ',' + p.y
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const local = (p: Part, x: number, y = 0) => {
  const a = (p.angle * Math.PI) / 180
  return {
    x: p.x + x * Math.cos(a) - y * Math.sin(a),
    y: p.y + x * Math.sin(a) + y * Math.cos(a),
  }
}
export function anchors(l: Lab) {
  const out: Record<string, Point> = {}
  for (const p of l.parts) {
    const [a, b, w] = ports(p),
      k = p.kind
    if (!a) continue
    const h =
      k === 'switch'
        ? 67
        : ['lamp', 'filament'].includes(k)
          ? 52
          : k === 'cell'
            ? 58
            : k === 'junction'
              ? 0
              : 79
    out[a] = local(p, -h)
    if (b) out[b] = local(p, h)
    if (w) out[w] = local(p, k === 'slider' ? 114 * (p.pos - 0.5) : 58, -49)
  }
  return out
}
export const defs = `<defs>
<linearGradient id="brass" x2="0.2" y2="1"><stop stop-color="#704017"/><stop offset=".14" stop-color="#ffe5a3"/><stop offset=".43" stop-color="#d4983e"/><stop offset=".75" stop-color="#995817"/><stop offset=".9" stop-color="#f1c373"/><stop offset="1" stop-color="#77411a"/></linearGradient>
<radialGradient id="post" cx=".32" cy=".23" r=".78"><stop stop-color="#fff5c2"/><stop offset=".37" stop-color="#f1c166"/><stop offset=".77" stop-color="#a16125"/><stop offset=".9" stop-color="#ffd887"/><stop offset="1" stop-color="#72431b"/></radialGradient>
<linearGradient id="china" x2=".1" y2="1"><stop stop-color="#fffcf3"/><stop offset=".75" stop-color="#ede2cf"/><stop offset="1" stop-color="#b8a384"/></linearGradient>
<radialGradient id="shine"><stop stop-color="#fff"/><stop offset=".18" stop-color="#fffed9"/><stop offset=".41" stop-color="#ffde61" stop-opacity=".84"/><stop offset="1" stop-color="#ffbb32" stop-opacity="0"/></radialGradient>
</defs>`
export const label = (s: string, x = 0, y = 5, size = 15, fill = '#15283d') =>
  `<text text-anchor="middle" font-size="${size}" font-weight="650" fill="${fill}" x="${x}" y="${y}">${s}</text>`
const img = (k: string, x: number, y: number, w: number, h: number) =>
  `<image href="./kit/${k}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`
const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  r = 6,
  fill = 'url(#china)',
) =>
  `<rect x="${x}" y="${y}" rx="${r}" width="${w}" height="${h}" fill="${fill}"/>`
const circle = (x: number, y: number, r: number, fill = 'url(#post)') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
export function symbol(p: Part) {
  const k = p.kind,
    h =
      k === 'switch'
        ? 67
        : ['lamp', 'filament'].includes(k)
          ? 52
          : k === 'cell'
            ? 58
            : 79
  let art = ''
  if (source(p))
    art =
      k === 'current'
        ? '<circle r="27"/><path d="M17 0H-17l10 -9M-17 0l10 9"/>'
        : '<path d="M-27 0H-10M-10 -32V32M10 -16V16M10 0H27"/>'
  else if (k === 'lamp' || k === 'filament')
    art = '<circle r="27"/><path d="M-19 -19L19 19M-19 19L19 -19"/>'
  else if (['switch', 'push', 'change', 'fuse'].includes(k))
    art = `<path d="M-27 0L${k === 'change' ? (p.on ? '58 -49' : '27 0') : (k === 'fuse' ? !p.trip : p.on) ? '27 0' : '21 -32'}"/><circle cx="-27" r="4"/><circle cx="27" r="4"/>`
  else if (k === 'coil')
    art = '<path d="M-27 0q9 -30 18 0q9 -30 18 0q9 -30 18 0"/>'
  else
    art =
      '<rect x="-27" y="-11" width="54" height="22"/>' +
      (k === 'slider'
        ? `<path d="M${114 * (p.pos - 0.5)} -49L0 -12l-7 -9M0 -12l7 -9"/>`
        : '')
  return k === 'junction'
    ? circle(0, 0, 8, '#15283d')
    : `<g transform="scale(${source(p) ? sign(p) : 1} 1)" stroke="#15283d" stroke-width="3.5" stroke-linecap="round" fill="#fffdf8"><path d="M-${h} 0H-27M27 0H${h}"/>${art}</g>`
}
export function body(p: Part, diagram = false) {
  const k = p.kind
  if (diagram || document.documentElement.classList.contains('fallback'))
    return symbol(p)
  if (k === 'battery' || k === 'cell')
    return `<g transform="scale(${sign(p) * (k === 'cell' ? 0.72 : 1)} ${k === 'cell' ? 0.73 : 1})">${img('battery', -84, -43, 168, 86)}${label('+', -41, 7, 22, '#fff')}${label('−', 48, 7, 22, '#fff')}</g>`
  if (k === 'lamp' || k === 'filament')
    return (
      img('lamp', -68, -135, 136, 177) +
      `<g opacity="0" data-light="${p.id}">${circle(0, -96, 59, 'url(#shine)')}<path d="M-14 -96h28" stroke="white" stroke-width="3"/></g>`
    )
  if (k === 'switch' || k === 'change')
    return (
      img('switch', -96, -46, 192, 92) +
      `<g transform="rotate(${k === 'change' ? (p.on ? -21 : 0) : p.on ? 0 : -28} -67 0)">${rect(-71, -8, 150, 18, 9, '#704214')}${rect(-71, -10, 150, 17, 8, 'url(#brass)')}${rect(27, -14, 52, 26, 9, '#142535')}${rect(30, -12, 46, 7, 4, '#465468')}</g>`
    )
  if (['resistor', 'fuse', 'coil'].includes(k))
    return (
      `<path d="M-80 0H80" stroke="#866545" stroke-width="6"/>` +
      img(k, -75, k === 'coil' ? -50 : -24, 150, k === 'coil' ? 100 : 48) +
      (p.trip ? label('TRIPPED', 0, -34, 14, '#a73326') : '')
    )
  if (k === 'junction') return circle(0, 0, 10, '#15283d')
  if (k === 'straight') return rect(-80, -6, 160, 12, 5, 'url(#brass)')
  if (k === 'push')
    return (
      rect(-81, -29, 162, 58, 15) +
      circle(0, 0, 25, '#673521') +
      circle(0, p.on ? 0 : -5, 22, '#c9513f')
    )
  if (k === 'slider')
    return (
      rect(-84, -24, 168, 48, 8) +
      rect(-61, -9, 122, 18, 4, '#524334') +
      rect(114 * (p.pos - 0.5) - 7, -49, 14, 62, 5, 'url(#brass)')
    )
  if (k === 'heater')
    return (
      rect(-80, -34, 160, 68, 12) +
      `<path d="M-71 0h11${'l5 -18 10 36 5 -18'.repeat(6)}h11" fill="none" stroke="#9c5126" stroke-width="5" stroke-linejoin="round" data-hot="${p.id}"/>`
    )
  return (
    rect(-81, -38, 162, 76, 12) +
    rect(-59, -22, 118, 44, 5, '#233950') +
    label(
      k === 'sample'
        ? ['Copper', 'Graphite', 'Rubber', 'Unknown'][p.sample]
        : p.value + ' ' + catalogue[k][2],
      0,
      6,
      17,
      '#fff',
    )
  )
}
export const dialAngles = [-100, -53, 0, 53, 100]
export function instrument(p: Part, diagram = false) {
  const d = p.kind === 'dmm',
    i = modes.indexOf(p.mode)
  const screen = `<g transform="translate(0 ${d ? -58 : 18})"><text class="digits" data-digit="${p.id}" text-anchor="middle" y="-14" font-size="26" fill="#19291f"></text><text data-lcd="${p.id}" text-anchor="middle" y="4" font-size="11" font-weight="750"/></g>`
  if (diagram || document.documentElement.classList.contains('fallback'))
    return (
      circle(0, 0, 40, '#15283d') +
      circle(0, 0, 36, '#fffdf8') +
      label(p.mode, 0, 8, 21)
    )
  if (!d)
    return (
      rect(-99, -54, 198, 108, 18) +
      rect(-82, -39, 164, 63, 6, '#c2ccb7') +
      screen
    )
  return (
    img('meter', -113, -165, 226, 330) +
    screen +
    ['hold', 'record', 'range']
      .map(
        (action, j) =>
          `<g data-action="${action}" transform="translate(${(j - 1) * 58} -32)">${rect(-26, -10, 52, 20, 7, '#243648')}${label(['HOLD', 'MIN MAX', 'RANGE'][j], 0, 3, 10, 'white')}</g>`,
      )
      .join('') +
    `<g transform="translate(0 56)">${dialAngles
      .map((a, j) => {
        const x = Math.sin((a * Math.PI) / 180) * 72,
          y = -Math.cos((a * Math.PI) / 180) * 62
        return `<g data-mode="${j}" transform="translate(${x} ${y})">${rect(-17, -11, 34, 22, 5, j === i ? '#126862' : 'transparent')}${label(['OFF', 'V ⎓', 'A ⎓', 'Ω', '•))'][j], 0, 4, 12, j === i ? 'white' : '#15283d')}</g>`
      })
      .join('')}
 <g data-dial="1" role="slider" aria-label="Meter dial" aria-valuemin="0" aria-valuemax="4" aria-valuenow="${i}" tabindex="0">${img('dial', -49, -49, 98, 98)}<g class="needle" style="transform:rotate(${dialAngles[i]}deg)">${rect(-3, -45, 6, 46, 3, '#ecc479')}${circle(0, 0, 7)}</g></g></g>`
  )
}
export function renderPart(
  p: Part,
  diagram: boolean,
  n: Result,
  sel: string,
  hideValue: boolean,
) {
  const k = p.kind,
    isMeter = meter(p)
  const val =
    hideValue && k === 'resistor'
      ? 'R = ?'
      : k === 'junction'
        ? ''
        : p.label
          ? name(p)
          : k === 'switch'
            ? p.on
              ? 'Closed'
              : 'Open'
            : catalogue[k][2]
              ? fmt(
                  k === 'coil' || k === 'filament' ? resistance(p) : p.value,
                ) +
                ' ' +
                catalogue[k][2]
              : name(p)
  const y = diagram
    ? 56
    : k === 'lamp' || k === 'filament'
      ? 68
      : k === 'coil'
        ? 75
        : k === 'switch'
          ? 76
          : 60
  const vert = p.angle % 180 !== 0
  const labelPos = vert
    ? 'translate(-77 0)'
    : p.angle === 180
      ? 'translate(0 -' + y + ')'
      : 'translate(0 ' + y + ')'
  return `<g transform="translate(${xy(p)})" data-part="${p.id}" class="part ${sel === p.id ? 'selected' : ''}" role="button" tabindex="0" aria-label="${name(p)} ${val}">
 <g class="${diagram ? '' : 'physical'}" transform="rotate(${p.angle})">${isMeter ? instrument(p, diagram) : body(p, diagram)}</g>
 ${!isMeter ? `<g transform="${labelPos}">${val ? rect(-Math.max(32, val.length * 5.4), -15, Math.max(64, val.length * 10.8), 30, 9, k === 'switch' ? '#d9ede6' : '#fffdf6') + label(val, 0, 6, 17, k === 'switch' ? '#126862' : '#15283d') : ''}</g>` : `<text text-anchor="middle" data-status="${p.id}" y="${diagram ? -55 : p.kind === 'dmm' ? -181 : -66}" font-size="15" font-weight="600" fill="#52606a"></text>`}
 ${isMeter && !diagram ? ['A', 'COM', 'V/Ω'].map((s, i) => (p.kind !== 'dmm' && i === (p.kind === 'voltmeter' ? 0 : 2) ? '' : `<g data-jack="${i}" transform="translate(${(i - 1) * 64} ${p.kind === 'dmm' ? 137 : 40})">${circle(0, 0, 14, '#83664c')}${circle(0, 0, 11, i === 1 ? '#162029' : '#bd3726')}${circle(0, 0, 6, '#361f10')}${label(s, 0, p.kind === 'dmm' ? -16 : 27, 12)}</g>`)).join('') : ''}
 </g>`
}
export function sockets(
  p: Part,
  map: Record<string, Point>,
  selected: string,
  diagram: boolean,
) {
  return ports(p)
    .map((t, i) => {
      const k = p.kind,
        polarity = source(p)
          ? !!i === p.rev
            ? '+'
            : '−'
          : ['slider', 'change'].includes(k)
            ? t.at(-1)!
            : ''
      return `<g data-port="${t}" tabindex="0" role="button" aria-label="${name(p)} ${t} ${polarity}" class="terminal ${selected === t ? 'target' : ''}" transform="translate(${xy(map[t])})">
 ${circle(0, 0, 23, 'transparent')}${diagram || k === 'junction' ? circle(0, 0, 7, '#15283d') : circle(0, 0, 13, '#734b24') + circle(0, 0, 12) + circle(0, 0, 6, '#35291d') + circle(0, 0, 4, '#12191d')}
 ${polarity ? label(polarity, source(p) && p.angle % 180 ? 24 : 0, source(p) && p.angle % 180 ? 6 : i === 2 ? -18 : -20, 18, polarity === '+' ? '#b13424' : '#15283d') : ''}</g>`
    })
    .join('')
}
export function plug(p: Part, i: number, d: boolean) {
  if (d) return local(p, i ? -29 : 29, 29)
  return local(
    p,
    i ? (p.com ? 0 : -36) : p.jack === 'V' ? 64 : p.jack === 'A' ? -64 : 36,
    (p.kind === 'dmm' ? 137 : 40) + ((i ? p.com : p.jack) ? 0 : 52),
  )
}
export function lead(
  p: Part,
  i: number,
  map: Record<string, Point>,
  d: boolean,
  tip?: Point,
  end?: Point,
) {
  const start = end || plug(p, i, d),
    t = tip || map[p.tips[i]] || p.free[i],
    red = !i,
    c = red ? '#c33424' : '#202634'
  const angle =
    p.tips[i] && t.y > p.y + 120
      ? i
        ? -96
        : -55
      : t.x < p.x - 242
        ? 32
        : t.x > p.x + 100
          ? 130
          : 90
  const tail = local({ ...p, ...t, angle }, d ? 0 : 111)
  const floor = Math.max(start.y, tail.y) + (red ? 146 : 93)
  const path = `M${xy(start)} C${start.x} ${floor} ${tail.x + (angle === 32 || angle < 0 ? 190 : 0)} ${floor} ${xy(tail)}`
  return `<g data-lead="${p.id}-${i}">
 <g fill="none" pointer-events="none" class="cord"><path d="${path}" stroke="${red ? '#7c2016' : '#111620'}" stroke-width="${d ? 4 : 8}"/><path d="${path}" stroke="${c}" stroke-width="5"/><path d="${path}" stroke="white" stroke-opacity=".25" stroke-width="1.4"/></g>
 <g data-plug="${p.id}-${i}" transform="translate(${xy(start)})">${circle(0, 0, 15, 'transparent')}${circle(0, 0, 10, c)}${circle(-2, -3, 4, '#ffffff66')}</g>
 <g data-tip="${p.id}-${i}" tabindex="0" role="button" aria-label="${red ? 'Red positive' : 'Black common'} probe" transform="translate(${xy(t)})"><g transform="rotate(${angle})" class="physical">${d ? circle(0, 0, 10, c) : img(red ? 'red' : 'black', 0, -16, 112, 32) + rect(0, -21, 112, 42, 10, 'transparent')}</g>${label(red ? '+' : '−', red ? -12 : 12, 28, 17, c)}</g></g>`
}
export function rounded(ps: Point[]) {
  let path = 'M' + xy(ps[0])
  for (let i = 1; i < ps.length - 1; i++) {
    const p = ps[i]
    const towards = (q: Point) => {
      const f = Math.min(0.48, 32 / (distance(p, q) || 1))
      return xy({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f })
    }
    path += 'L' + towards(ps[i - 1]) + 'Q' + xy(p) + ' ' + towards(ps[i + 1])
  }
  return path + 'L' + xy(ps.at(-1)!)
}
