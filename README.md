# Electricity Studio

An editable browser laboratory for Grades 7–10. Open the loop, place probes across the switch, then close it. Choose an investigation or start a blank bench. This project follows the supplied Edition 2 brief.

![Opening bench](docs/bench.png)

## Run and deploy

Use Node 22.12+ or the tested Node 26.15 installation. Install the locked dependencies with `npm ci`. Start the editor with `npm run dev`. Build using `npm run build`. Serve the production build with `npx vite preview --host 127.0.0.1`. The first visit requires an HTTP server on localhost or an HTTPS host.

For GitHub Pages, publish the contents of `dist/` at the root of the deployment branch, or extract `Electricity-Studio.zip` there. Keep the assets, kit and licenses folders alongside index.html. No server-side code, accounts, keys or generation services are required. The service worker caches the local site on installation. Use Settings → Check for update while online after deployment.

## Handoff

- [Teacher quick-start](docs/TEACHER.md) and [model notes](docs/MODEL.md)
- [Build journal and limitations](docs/PROGRESS.md), [verification](docs/VERIFICATION.md) and [licence inventory](docs/LICENSES.md)
- [Sample JSON circuits](samples/) and [art manifest](art/manifest.json)
- [Meter interaction recording](docs/meter-demo.webp)

## Structure

The pure TypeScript network solver lives in `src/network.ts`. Device stamps, measurements and thermal evolution are in `src/model.ts`. Editable starting circuits and import validation are in `src/lessons.ts`. The SVG apparatus and field visualisations are in `src/art.ts` and `src/field.ts`. The event controller, history, camera, renderer and file controls are in `src/main.ts`. Styles are in `src/theme.css`.

Run `npm test` for the engine, `npm run build` for the static output and `npm run qa` for the production browser suite. The latter expects locally installed Chrome. It starts and closes its own loopback server. Recreate samples with `npx tsx scripts/samples.ts`.

The shipped assets are ready for use. To regenerate the selector, run Blender in background mode at the project root with `blender --background --factory-startup --python scripts/dial.py`, then run `node scripts/assets.mjs`. This rewrites the rendered artwork, atlas exports and manifest. Source images and the Blender project are in `art/`.
