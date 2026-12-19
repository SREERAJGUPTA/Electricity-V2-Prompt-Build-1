import { chromium } from 'playwright'
import { createServer } from 'node:http'
import fs from 'node:fs'
import { extname, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { preset } from '../src/lessons'
import { part, type Lab } from '../src/model'
const root = '/classroom/electricity/'
const server = createServer((req, res) => {
  const url = req.url!.split('?')[0],
    file = resolve('dist', url.slice(root.length) || 'index.html')
  if (
    !url.startsWith(root) ||
    !file.startsWith(resolve('dist')) ||
    !fs.existsSync(file)
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'Content-Type',
    (
      {
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.svg': 'image/svg+xml',
        '.webp': 'image/webp',
        '.woff2': 'font/woff2',
      } as Record<string, string>
    )[extname(file)] || 'text/plain',
  )
  fs.createReadStream(file).pipe(res)
})
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + (server.address() as any).port + root
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()
page.setDefaultTimeout(3000)
const errors: string[] = [],
  log: string[] = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const shot = async (name: string) => {
  await page.waitForTimeout(220)
  await page.screenshot({ path: 'docs/' + name + '.png' })
}
const click = async (key: string) =>
  page
    .locator('[data-action="' + key + '"]')
    .last()
    .click()
const at = async (s: string) => {
  const r = await page.locator(s).first().boundingBox()
  if (!r) throw Error(s)
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}
const drag = async (a: string, b: string) => {
  const t = await at(a),
    q = await at(b)
  await page.mouse.move(t.x, t.y)
  await page.mouse.down()
  await page.mouse.move(q.x, q.y, { steps: 10 })
  await page.mouse.up()
}
const ok = (s: string) => {
  log.push(s)
  console.log(s)
}
try {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await shot('bench')
  await click('view:1')
  await shot('schematic')
  await click('view:0')
  for (const [width, height] of [
    [1024, 768],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await page.reload()
    await click('lessons')
    await click('preset:0:0')
    await shot('size' + width)
  }
  await page.goto('about:blank')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(url)
  ok('Screens at three sizes')
  await click('lessons')
  await click('preset:7:0')
  await shot('field')
  await click('lessons')
  await click('preset:6:0')
  await shot('heater')
  const state = async () =>
    JSON.parse(
      await page.evaluate(() => localStorage.getItem('studio1')!),
    ) as Lab
  const upload = async (l: Lab) => {
    await page.setInputFiles('#file', {
      name: 'experiment.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(l)),
    })
    await page.waitForTimeout(100)
  }
  const digits = async () => page.locator('[data-digit=m]').textContent()
  const frames: Buffer[] = []
  const capture = async () => {
    await page.waitForTimeout(180)
    frames.push(await page.screenshot())
  }
  await click('lessons')
  await click('preset:0:0')
  await click('pause')
  await capture()
  await drag('[data-tip=m-0]', '[data-port="gate.B"]')
  await drag('[data-tip=m-1]', '[data-port="gate.A"]')
  assert.equal(await digits(), '3.000 V')
  await capture()
  await shot('meter')
  await page.locator('[data-part=gate] image').click()
  assert.equal(await digits(), '0.000 V')
  await capture()
  await shot('closed')
  await click('view:1')
  assert.match(await page.locator('[data-status=m]').textContent(), /0.000 V/)
  await click('view:0')
  await click('undo')
  assert.equal(await digits(), '3.000 V')
  await click('redo')
  assert.equal(await digits(), '0.000 V')
  ok('Dragged both probes, 3 V to 0 V, schematic, undo and redo')
  await page.locator('[data-part=m] .digits').click()
  await click('swap')
  await click('release:0')
  assert.equal(await digits(), '— — —')
  await click('panel')
  await page.locator('[data-wire=w0]').focus()
  await page.keyboard.press('Enter')
  await click('insert')
  assert.equal((await state()).wires.length, 2)
  await click('delete')
  await click('rejoin')
  assert.equal((await state()).wires.length, 3)
  ok('Series insertion and rejoin')
  await click('files')
  await click('blank')
  await page.locator('[data-kind=lamp]').click()
  await click('panel')
  await page.locator('[data-kind=battery]').click()
  await click('panel')
  const pins = page.locator('[data-port]')
  await pins.nth(0).focus()
  await page.keyboard.press('Enter')
  await pins.nth(2).focus()
  await page.keyboard.press('Enter')
  assert.equal((await state()).wires.length, 1)
  await drag('[data-port]:nth-child(2)', '[data-port]:nth-child(4)')
  assert.equal((await state()).wires.length, 2)
  await click('files')
  const promise = page.waitForEvent('download')
  await click('save')
  const dl = await promise
  const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  await click('close')
  await upload(saved)
  assert.equal((await state()).wires.length, 2)
  await upload({ ...saved, wires: [{ id: 'bad', a: 'x', b: 'y' }] })
  assert.equal((await state()).wires.length, 2)
  ok(
    'Blank bench, keyboard and drag wiring, JSON export/import, invalid import rejection',
  )
  const l = preset(0, 1),
    m = l.parts.at(-1)!
  l.parts[0].value = 6
  m.tips = ['s.A', 's.B']
  await upload(l)
  assert.equal(await digits(), '6.000 V')
  await capture()
  const press = async (k: string) =>
    page.locator('[data-part=m] [data-action=' + k + ']').click()
  await press('range')
  assert.equal(await digits(), 'OL')
  await capture()
  for (let i = 0; i < 3; i++) await press('range')
  assert.equal(await digits(), '6.000 V')
  await page.locator('[data-part=m] .digits').click()
  await click('swap')
  await click('record')
  await click('hold')
  assert.equal(await digits(), '-6.000 V')
  await capture()
  await page.locator('[data-part=s] image').click()
  const input = page.locator('[data-key=value][type=number]')
  await input.fill('3')
  await input.press('Enter')
  assert.equal(await digits(), '-6.000 V')
  await press('hold')
  assert.equal(await digits(), '-3.000 V')
  await capture()
  await page.locator('[data-part=m] .digits').click()
  assert.match(await page.locator('#extrema').innerText(), /Min -6 · Max -3/)
  await click('clear')
  await click('com')
  assert.match(await page.locator('#caption').innerText(), /COM/)
  await click('com')
  for (const i of [0, 1, 2, 3, 4]) {
    await click('mode:' + i)
    assert.equal(
      (await state()).parts.at(-1)!.mode,
      ['OFF', 'V', 'A', 'Ω', 'Beep'][i],
    )
  }
  await click('mode:2')
  assert.match(await page.locator('#caption').innerText(), /Move red/)
  await click('jack')
  assert.match(await page.locator('#state').innerText(), /short|source/i)
  await click('undo')
  assert.match(await page.locator('#caption').innerText(), /Move red/)
  ok(
    'Dial positions, range overflow, HOLD, live extrema, sockets, ideal fault recovery',
  )
  const sharp = (await import('sharp')).default
  await sharp(frames, { join: { animated: true } })
    .webp({ quality: 75, delay: 1200, loop: 0 })
    .toFile('docs/meter-demo.webp')
  await page.context().setOffline(true)
  await page.reload()
  await page.waitForSelector('#board [data-part]')
  await page.context().setOffline(false)
  ok('Offline reload under nested project path')
  await upload(JSON.parse(fs.readFileSync('samples/parallel.json', 'utf8')))
  await click('pause')
  const frozen = await state()
  for (let i = 0; i < 10; i++) await click('flow:' + ((i + 1) % 2))
  assert.deepEqual(await state(), frozen)
  assert.match(
    (await page.locator('[data-digit=meter]').textContent())!,
    /3.000 A/,
  )
  {
    await page.locator('[data-part=s]').focus()
    await page.keyboard.press('Enter')
  }
  await click('reverse')
  assert.match(
    (await page.locator('[data-digit=meter]').textContent())!,
    /-3.000 A/,
  )
  ok(
    'Ten display flips left paused JSON unchanged, actual reversal changed 3 A to −3 A',
  )
  await click('files')
  const download = page.waitForEvent('download')
  await click('png')
  const png = await download
  assert.ok(fs.statSync(await png.path()).size > 4000)
  ok('PNG generated')
  const fault = preset()
  fault.real = true
  fault.parts[0].cells = 1
  const tester = fault.parts[3]
  tester.mode = tester.jack = 'A'
  tester.tips = ['s.A', 's.B']
  await upload(fault)
  await page.waitForTimeout(500)
  assert.match(
    (await page.locator('[data-status=m]').textContent())!,
    /Fuse open/,
  )
  await page.locator('[data-part=m] .digits').click()
  await click('replace')
  assert.match(await page.locator('#caption').innerText(), /open/)
  await click('release:0')
  await click('replace')
  assert.ok(!(await state()).parts[3].trip)
  ok(
    'Real 12 A fault trips, blocks unsafe replacement and allows isolated repair',
  )
  await upload(preset(6))
  await click('depth:1')
  await page.locator('#quantity').selectOption('4')
  await page.waitForTimeout(800)
  await shot('graph')
  await click('files')
  const csv = page.waitForEvent('download')
  await click('csv')
  const data = fs.readFileSync(await (await csv).path(), 'utf8')
  assert.ok(data.startsWith('time_s') && data.includes('load,1,6,6'))
  await click('close')
  await click('depth:0')
  ok('Heater measurement CSV and graph')
  await upload(preset(0, 1))
  await click('pause')
  await page.evaluate('window.__name = f => f')
  const timing = await page.evaluate(async () => {
    const out: { delays: number[]; frames: number[]; edit: number[] } = {
      delays: [],
      frames: [],
      edit: [],
    }
    let start = 0,
      ts = 0,
      ready = true
    document.addEventListener(
      'pointermove',
      (e) => {
        if (e.buttons && ready) {
          ready = false
          start = performance.now()
          requestAnimationFrame(() => {
            out.delays.push(performance.now() - start)
            ready = true
          })
        }
      },
      true,
    )
    document.addEventListener(
      'pointerup',
      (e) => {
        const t = performance.now()
        queueMicrotask(() =>
          requestAnimationFrame(() => out.edit.push(performance.now() - t)),
        )
      },
      true,
    )
    function frame(t: number) {
      if (ts) out.frames.push(t - ts)
      ts = t
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
    ;(window as any).perf = out
    return true
  })
  const summary = (values: number[]) =>
    +values
      .slice()
      .sort((a, b) => a - b)
      [Math.ceil(0.95 * values.length) - 1]?.toFixed(2)
  const perf = () =>
    page.evaluate(() => {
      const a = (window as any).perf,
        b = structuredClone(a)
      a.delays = []
      a.frames = []
      a.edit = []
      return b as { delays: number[]; frames: number[]; edit: number[] }
    })
  const results: any[] = []
  for (const z of [50, 100, 200]) {
    await click('fit')
    const b = await page.locator('#board').boundingBox()
    await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2)
    const curr = Number(
      (await page.locator('#percent').innerText()).replace('%', ''),
    )
    await page.mouse.wheel(0, -Math.log(z / curr) / 0.0014)
    await page.waitForTimeout(150)
    // Pan from clear space to put the source in view at high zoom.
    const pos = await at('[data-part=s] image')
    if (z === 200) {
      await page.mouse.move(b!.x + 100, b!.y + 120)
      await page.mouse.down()
      await page.mouse.move(b!.x + 100 + b!.x + 235 - pos.x, b!.y + 120, {
        steps: 4,
      })
      await page.mouse.up()
    }
    const pt = await at('[data-part=s] image'),
      before = await state()
    await page.mouse.move(pt.x, pt.y)
    await page.mouse.down()
    await page.mouse.move(pt.x + 40, pt.y + 12)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    assert.deepEqual(await state(), before)
    await perf()
    for (let i = 0; i < 20; i++) {
      const a = await at('[data-part=s] image')
      await page.mouse.move(a.x, a.y)
      await page.mouse.down()
      await page.mouse.move(
        a.x + (i % 2 ? -20 : 20),
        a.y + 2 * (i % 2 ? 1 : -1),
        { steps: 3 },
      )
      await page.mouse.up()
      if (i === 0)
        assert.notEqual((await state()).parts[0].x, before.parts[0].x)
    }
    await page.waitForTimeout(50)
    const m = await perf()
    results.push({
      zoom: await page.locator('#percent').innerText(),
      drags: 20,
      moveSamples: m.delays.length,
      inputToFrameP95ms: summary(m.delays),
      releaseToFrameP95ms: summary(m.edit),
      frames: m.frames.length,
      intervalsOver25ms: m.frames.filter((t) => t > 25).length,
    })
  }
  ok('20 drags and Escape check per zoom level')
  const large = preset(-1)
  for (let i = 0; i < 50; i++)
    large.parts.push({
      ...part(
        i ? 'resistor' : 'supply',
        'r' + i,
        80 + (i % 5) * 215,
        45 + Math.floor(i / 5) * 105,
      ),
      angle: 90,
    })
  function link(a: string, b: string) {
    large.wires.push({ id: 'w' + large.wires.length, a, b, bends: [] })
  }
  for (let i = 1; i < 27; i++) {
    link('r' + (i - 1) + '.A', 'r' + i + '.A')
    const tail = i < 24 ? 'r' + (26 + i) + '.B' : 'r' + i + '.B'
    if (i < 24) link('r' + i + '.B', 'r' + (26 + i) + '.A')
    link('r0.B', tail)
  }
  assert.equal(large.wires.length, 75)
  await upload(large)
  await click('fit')
  await page.waitForTimeout(500)
  await perf()
  await page.waitForTimeout(2500)
  const big = await perf()
  const result = {
    chrome: browser.version(),
    drags: results,
    stress: {
      components: 50,
      wires: 75,
      fps: +(
        (1000 * big.frames.length) /
        big.frames.reduce((a, b) => a + b, 0)
      ).toFixed(1),
      intervalsOver25ms: big.frames.filter((t) => t > 25).length,
    },
  }
  console.log(result)
  fs.writeFileSync('docs/performance.json', JSON.stringify(result, null, 2))
  assert.deepEqual(errors, [])
  fs.writeFileSync(
    'docs/browser-results.txt',
    browser.version() + '\n' + log.join('\n'),
  )
} catch (err) {
  await shot('failure')
  throw err
} finally {
  await browser.close()
  server.close()
}
