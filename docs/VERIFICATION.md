# Verification record

Tested on Windows with an Intel Core i5-8300H, Node 26.15 and local Chrome 159.0.8154.108 in headless mode. Run from the project root.

| Command | Result |
| --- | --- |
| npm test | 13 test groups passed. See [numerical results](numerical-results.txt). |
| npm run build | TypeScript checks and Vite production build passed. Service worker generated. |
| npm run qa | Chrome suite passed with no collected console errors or uncaught errors. See [browser results](browser-results.txt). |

The numerical tests cover source arrangements, circuit islands, a bridge, shorts, conflicting sources, sliders, meter loading and polarity, continuity, shunt and internal heating, protection, thermal stepping, field direction, regulation and preset validation. The browser suite exercises the production files beneath /classroom/electricity/, including an offline reload. It checks probe dragging, the 3 V open and 0 V closed gap, switching views, wire insertion and rejoining, blank wiring, undo, negative readings, manual overflow, HOLD, MIN/MAX, the five dial modes, CSV, PNG, valid and invalid JSON, a virtual fuse trip, recovery and repeated flow changes.

## Performance

[Raw timing data](performance.json) records 20 drags and Escape cancellation per desktop zoom level. The 95th percentile release to next frame callback was 13.6 ms at 50%, 13.9 ms at 100% and 13.8 ms at 200%. No intervals exceeded 25 ms in these runs. The move listener times the next animation callback, which can run within the same frame. These are browser scheduling proxies. They do not measure hardware input-to-photon latency.

At 1366 × 768 the 50-component, 75-wire scene averaged 60 fps over 2.5 s after warm-up, with zero intervals over 25 ms. An earlier SVG-only implementation averaged 14 fps. Dense circuits now use a separate canvas and cached samples. Results will vary with the GPU, browser, topology, device and concurrent workload. Physical tablet and phone frame rates are untested.

## Evidence

[Bench](bench.png) · [Closed circuit](closed.png) · [Schematic](schematic.png) · [Meter](meter.png) · [Meter recording](meter-demo.webp) · [Heater](heater.png) · [Graph](graph.png) · [Field](field.png) · [1024 × 768](size1024.png) · [390 × 844](size390.png)

The recording is an animated WebP sequence of actual Chrome captures at interaction checkpoints. The viewport screenshots use desktop Chrome at the requested sizes. No device lab, classroom trial, manual screen-reader audit, full overlapping-target matrix or live GitHub Pages publication was performed.
