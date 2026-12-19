// Branch reference direction is a -> b. A signed voltage rise in a source is V(a)-V(b).
export type Branch = {
  id: string
  a: string
  b: string
  r: number
  e?: number
  j?: number
  sensor?: boolean
}
class Groups {
  m = new Map<string, string>()
  get = (x: string): string => {
    const p = this.m.get(x)
    if (!p) return x
    const root = this.get(p)
    this.m.set(x, root)
    return root
  }
  join(a: string, b: string) {
    a = this.get(a)
    b = this.get(b)
    if (a === b) return false
    this.m.set(a, b)
    return true
  }
}
function eliminate(rows: number[][]) {
  const n = rows.length,
    A = rows.map((r) => r.slice())
  for (let k = 0; k < n; k++) {
    let p = k
    for (let i = k + 1; i < n; i++)
      if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i
    if (!A[p][k]) throw Error('Singular network')
    ;[A[p], A[k]] = [A[k], A[p]]
    for (let i = k + 1; i < n; i++) {
      const f = A[i][k] / A[k][k]
      if (f) for (let j = k; j <= n; j++) A[i][j] -= f * A[k][j]
    }
  }
  const x = Array(n).fill(0)
  for (let i = n - 1; i >= 0; i--) {
    let v = A[i][n]
    for (let j = i + 1; j < n; j++) v -= A[i][j] * x[j]
    x[i] = v / A[i][i]
  }
  for (const row of rows) {
    let res = -row[n],
      scale = Math.abs(res)
    x.forEach((v, i) => {
      res += v * row[i]
      scale += Math.abs(v * row[i])
    })
    if (!Number.isFinite(res) || Math.abs(res) > 1e-10 + scale * 1e-9)
      throw Error('Residual too large')
  }
  return x
}
export function network(pins: string[], edges: Branch[]) {
  const node = new Groups(),
    island = new Groups(),
    tree = new Groups()
  const voltage: Record<string, number> = {},
    amps: Record<string, number> = {},
    bad = new Set<string>(),
    uncertain = new Set<string>(),
    errors: string[] = []
  const ideal = edges.filter((b) => !b.r && b.j === undefined)
  for (const b of edges) {
    island.join(b.a, b.b)
    if (!b.r && b.e === undefined && b.j === undefined && !b.sensor)
      node.join(b.a, b.b)
  }
  const groups = new Map<string, string[]>()
  for (const p of pins) {
    const key = island.get(p)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(p)
  }
  // A zero impedance edge has unique current iff it is a bridge in the ideal subgraph.
  const adj = new Map<string, Branch[]>()
  for (const b of ideal)
    for (const p of [b.a, b.b]) {
      if (!adj.has(p)) adj.set(p, [])
      adj.get(p)!.push(b)
    }
  const visit = new Map<string, number>()
  function dfs(p: string, via?: Branch) {
    const t = visit.size + 1
    visit.set(p, t)
    let low = t
    for (const b of adj.get(p) ?? []) {
      if (b === via) continue
      const q = b.a === p ? b.b : b.a
      const back = visit.get(q) ?? dfs(q, b)
      if (back <= t) uncertain.add(b.id)
      low = Math.min(low, back)
    }
    return low
  }
  for (const p of pins) if (!visit.has(p)) dfs(p)
  for (const [key, ps] of groups) {
    const branches = edges.filter((b) => island.get(b.a) === key)
    const names = [...new Set(ps.map(node.get))]
    const index = (p: string) => names.indexOf(node.get(p)) - 1
    const sources = branches.filter(
      (b) => !b.r && b.j === undefined && (b.e !== undefined || b.sensor),
    )
    const chosen = sources.filter((b) =>
      tree.join(node.get(b.a), node.get(b.b)),
    )
    const size = names.length - 1 + chosen.length
    const A = Array.from({ length: size }, () => Array(size + 1).fill(0))
    const stamp = (i: number, j: number, v: number) => {
      if (i >= 0 && j >= 0) A[i][j] += v
    }
    for (const b of branches) {
      const a = index(b.a),
        c = index(b.b)
      if (b.r || b.j !== undefined) {
        const g = b.r ? 1 / b.r : 0,
          J = b.j ?? -(b.e ?? 0) * g
        stamp(a, a, g)
        stamp(c, c, g)
        stamp(c, a, -g)
        stamp(a, c, -g)
        stamp(a, size, -J)
        stamp(c, size, J)
      } else if (chosen.includes(b)) {
        const k = names.length - 1 + chosen.indexOf(b)
        stamp(a, k, 1)
        stamp(c, k, -1)
        stamp(k, a, 1)
        stamp(k, c, -1)
        stamp(k, size, b.e ?? 0)
      }
    }
    try {
      const x = eliminate(A)
      for (const p of ps) voltage[p] = index(p) < 0 ? 0 : x[index(p)]
      if (
        sources.some(
          (b) => Math.abs(voltage[b.a] - voltage[b.b] - (b.e ?? 0)) > 1e-8,
        )
      )
        throw Error(
          'Source short or opposing ideal sources. Remove the bypass or use finite resistance.',
        )
      const net = new Map(ps.map((p) => [p, 0]))
      for (const b of branches) {
        const i =
          b.j ??
          (b.r
            ? (voltage[b.a] - voltage[b.b] - (b.e ?? 0)) / b.r
            : chosen.includes(b)
              ? x[names.length - 1 + chosen.indexOf(b)]
              : 0)
        amps[b.id] = i
        net.set(b.a, net.get(b.a)! + i)
        net.set(b.b, net.get(b.b)! - i)
      }
      // Recover the original wire and contact currents by KCL on a spanning forest.
      const seen = new Set<string>()
      function balance(p: string): number {
        seen.add(p)
        let out = net.get(p)!
        for (const b of adj.get(p) ?? []) {
          if (b.sensor || b.e !== undefined) continue
          const q = b.a === p ? b.b : b.a
          if (seen.has(q)) continue
          const sub = balance(q)
          amps[b.id] = p === b.a ? sub : -sub
          out += sub
        }
        return out
      }
      for (const p of ps) if (!seen.has(p)) balance(p)
      for (const b of branches) if (uncertain.has(b.id)) amps[b.id] = NaN
    } catch (error) {
      errors.push((error as Error).message)
      for (const p of ps) {
        bad.add(p)
        voltage[p] = NaN
      }
      for (const b of branches) amps[b.id] = NaN
    }
  }
  function diff(a: string, b: string) {
    return island.get(a) === island.get(b) ? voltage[a] - voltage[b] : NaN
  }
  return {
    amps,
    voltage,
    diff,
    bad,
    uncertain,
    errors,
    node: node.get,
    group: island.get,
    edges,
  }
}
