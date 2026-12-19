import { type Part, coilField, wireField, fmt } from './model'
import { label } from './art'
export const compass = { x: 66, y: 0, bg: false }
export function field(p: Part, i: number) {
  if (!Number.isFinite(i)) return 'Current is indeterminate.'
  if (p.kind === 'coil') {
    const b = coilField(p, i),
      n = Math.min(8, Math.floor(Math.sqrt(Math.abs(b) / 100)))
    return `<svg viewBox="0 0 280 180">${b ? [42, 63, 85].map((y) => `<path d="M50 80C-15 ${80 - y} 295 ${80 - y} 230 80S-15 ${80 + y} 50 80" stroke="#126862" fill="none"/>${label(b > 0 ? '←' : '→', 140, 85 - 0.75 * y)}`).join('') : ''}
 <image href="./kit/coil.webp" x="74" width="132" y="34" height="92"/>
 <rect x="72" width="136" height="14" y="73" rx="6" fill="${p.core ? '#697680' : 'ivory'}"/>
 ${b ? label(b > 0 ? 'S' : 'N', 54, 86) + label(b > 0 ? 'N' : 'S', 226, 86) + label(b > 0 ? '→' : '←', 140, 85) : ''}
 ${Array.from({ length: 8 }, (_, k) => `<rect x="${60 + k * 21}" y="${k < n ? 123 : 155}" width="8" height="21" rx="4" fill="none" stroke="#836532" stroke-width="2"/>`).join('')}</svg>
 <b>${fmt(Math.abs(b) / 1000)} mT · ${n} clips lifted</b><p>${p.core ? 'Bounded illustrative iron response' : 'Long air coil centre · B ≈ μ₀NI/L'}. External sketch and lifting are qualitative.</p>`
  }
  const { x, y, bg } = compass,
    r = Math.hypot(x, y),
    b = wireField(i, r / 20),
    bx = (b * y) / r,
    by = (-b * x) / r - (bg ? 20 : 0),
    net = Math.hypot(bx, by)
  return `<svg id="compass" viewBox="-130 -130 260 260" tabindex="0" role="application" aria-label="Drag compass or use arrow keys">
 ${[40, 80, 110].map((r) => `<circle r="${r}" fill="none" stroke="#126862" stroke-opacity="${i ? 0.65 : 0.1}"/>${i ? label(i > 0 ? '←' : '→', 0, -r + 6, 22, '#126862') + label(i > 0 ? '→' : '←', 0, r + 6, 22, '#126862') : ''}`).join('')}
 ${label(i ? (i > 0 ? '⊙' : '⊗') : '○', 0, 9, 26)}
 <g transform="translate(${x} ${y})"><circle r="22" fill="white" stroke="#c6a77b" stroke-width="3"/>${net > 1e-8 ? `<g transform="rotate(${(Math.atan2(by, bx) * 180) / Math.PI})"><path fill="#bd3021" d="M19 0L-1 -6V6Z"/><path fill="#15283d" d="M-19 0L-1 -6V6Z"/>${label('N', 6, 3, 8, 'white')}</g>` : '?'}</g></svg>
 <b>${fmt(r / 20)} cm · ${fmt(Math.abs(b))} µT</b>
 <p>${!i ? 'No current' : i > 0 ? '⊙ Out of page' : '⊗ Into page'} · ${net < 1e-8 ? 'No preferred direction' : 'Net ' + fmt(net) + ' µT'}. Field arrows follow the right hand. B = μ₀I/(2πr) outside a long wire in air. Rings at 2, 4 and 5.5 cm.</p>`
}
