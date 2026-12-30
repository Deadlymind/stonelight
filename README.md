# StoneLight

[Open StoneLight](https://stonelight.deadlymind.com/)

Read a worn inscription by moving a virtual light across a stone. Film one clockwise orbit of a separate flashlight or open an existing video. **Relight** keeps the surface colour. **Shape only** removes the estimated colour and stains. **Original** shows the first frame. Drag on the picture or dial, use the two sliders, or focus the picture and press Left and Right for direction and Up and Down for relief. Save a PNG of the current view. Add a reading, place or date in **Notes** to include them beneath the picture. In Relight or Shape, **Save a light sweep** records one silent turn as WebM or MP4 on browsers with canvas recording support.

## Run locally

Use Node.js 22.16 or newer. No build or dependencies are required.

```sh
node tools/serve.mjs
```

Open [localhost on port 4406](http://localhost:4406/). The app caches its own files for the next offline visit. Camera access requires HTTPS or localhost. The host receives requests for the site files. Films and photos stay on this device. IndexedDB keeps each stone’s reduced first frame, fitted surface, lamp settings and notes. The other frames are discarded. Reload restores your most recent work. **Your stones** reopens earlier work. Undo returns to the previous stone after a switch or removal. Removed stones stay recoverable until you clear site data. This browser may also discard site data. **Save stone file** exports an editable .stone file with the same maps, first frame and notes for another device. If storage is full, blocked or changed by another tab, save a file before leaving.

The opening example is a procedural limestone carving. It demonstrates the viewer using a known surface, independently of the reconstruction proof. The inscription, carving and textures are drawn locally. No fonts or images are loaded from other sites. English copy is in `src/en.js`, including the example inscription, export warnings and missing-page text. `src/words.js` formats the values. Add `?pseudo=1` for bracketed test text. `node test/words.mjs` checks the static copies, placeholders and plural forms.

## Languages

Use the globe in the header or an open dialog. The language changes in place, including during camera capture. Your notes, the stone and its light settings stay open. The language in the address takes priority over the last selection, browser preferences and English. Try [Arabic in the new design](http://localhost:4406/?look=new&lang=ar). Arabic and Urdu mirror the controls while the light still travels clockwise on the same stone.

English and the selected language work offline after the first successful visit. Only the selected translation is requested. If the file takes longer than 800 ms, StoneLight falls back to English. The 19 reviewed translations live in `locales/`. Both Latin sample inscriptions stay as carved. The picture export uses the selected language for dates and warnings and keeps the original language of the transcription and place.

The release workflow runs `tools/pages.mjs` to prepare the home and missing pages for both designs in all 20 languages. It checks the localised pages in Caddy, including 1200 × 630 social images, canonical links and language alternatives. `test/languages.mjs` captures the pages, dialogs and results at 320, 390 and 1440 pixels and reopens exports in Arabic, Japanese, Russian, German and Hindi.

## Two designs

The classic design opens first. Use the button beside the language menu to try a different workspace with a carved owl, lighter controls and a dark option. Bricolage Grotesque and its OFL are included in `fonts/`. Both simulations are drawn from scratch. They share the same surface viewer, imports, files and local stones.

A design change with the button sets a one-year Loadout preference cookie. Switching back clears it. Open [the new design locally](http://localhost:4406/?look=new) for a single visit. The offline cache fetches both pages without cookies and remembers the last one shown. The next-branch workflow serves the static site in Caddy and checks the cookie across two test hosts, theme, photo recovery in both directions, offline switching and missing pages.

## Capture

1. In shade or at dusk, prop up the phone facing the lettering. Keep the camera still.
2. Begin with the flashlight above the inscription. Shine it across the surface from the side, outside the camera frame.
3. Follow the guide clockwise once in 20 seconds. Keep the beam on the stone throughout. An existing clip needs one full orbit. Check the first lamp position and direction below the result. Both can be changed without another import. The default is clockwise from the top.

**Open photos** accepts 4–40 stills instead of a film. Keep the phone still and take pictures at equal intervals around the circle, without repeating the first light position. Use matching dimensions and number the files in capture order. JPEG, PNG, WebP and browser-readable HEIC/HEIF are accepted, up to 32 megapixels and 32 MiB each, 256 MiB together.

From video, the app samples 40 pictures, without audio, at up to 480,000 pixels each. Imported video must be playable in the browser, 1–120 seconds, and at most 256 MiB. A worker aligns small translations using the stone texture, compensates for exposure, and estimates two surface slope components. A first estimate from the guided orbit lets the worker project the film back onto those slopes to refine the lamp directions. A broad background filter reduces uneven lighting. The lamp position remains approximate. Large movement, rotation, wet surfaces, hard shadows, incomplete or incorrectly described orbits and strong daylight can produce false marks.

The app flags large translations or weak texture matches and excludes badly aligned frames. If fewer than 65% (minimum four) remain it asks for another try. These checks cannot detect every false mark. Run `node test/orbit.mjs` for 32 additional synthetic films with known ideal shading, varying exposure, reversed direction, off-axis starts and up to seven pixels of shake. All 32 passed 0.9 correlation in this simulation with the supplied directions.

## Proof

Run `node test/proof.mjs`. The same reconstruction and shape shader used for a film in the app process 40 frames per simulation. Eight different rough stone fields each carry 25 randomly selected letters. The cut is 40 mm high and 0.25 mm deep at 1 mm per pixel. Stains vary over three scales, independently from the carving. The lamp varies in speed, height and brightness. Exposure, shot noise and subpixel camera shake up to ±1.5 pixels per axis vary between frames.

Each stone is recorded twice. The original sharp, strong-light setup was already readable in individual frames, leaving at most five points of possible improvement. We retained every one of those scenes and added a paired lower-contrast case with a 3 × 3 optical blur, stronger staining and more ambient light. The gate counts both equally.

| Condition | Best single frame per film | Reconstructed shape |
| --- | ---: | ---: |
| Sharp, strong light | 190 / 200 | 199 / 200 |
| Softer, more ambient light | 105 / 200 | 197 / 200 |
| All 16 films | 295 / 400 | 396 / 400 |

The gain is **25.25 letters per 100**. Required gain is at least 10 overall. Mean displacement error is 0.034 pixels and mean lamp direction error is 9.40°. Extra checks require at least 75% recognition overall, under 0.5 pixels mean displacement error and under 16° mean lamp error.

The reader knows the grid and alphabet. It matches shading templates for all 26 capitals using the same local filtering and scoring for all pictures. For single pictures it even gets the true camera shifts and light angles, and keeps the highest score over the entire film. The reconstructed result is always rendered at 315° and 2.2×, with the first frame as position reference. The reconstruction receives only pixels and width. This controlled comparison does not measure the ability to transcribe arbitrary historical writing.

## Checks and limits

The local proof and sample viewer in desktop Chrome at 360, 390 and 1440 CSS pixels were checked. GitHub Actions runs the proof and checks the browser interface in Chromium, Firefox and WebKit before packaging the static site in the `live` release. Chromium also imports a synthetic WebM offline. The separate next branch workflow only checks changes. Test the static preview and icon sizes with `node test/first.mjs`, and file round trips with `node test/storage.mjs`. Browser checks exercise photo import, offline recovery, undo and export.

Not tested on a real phone or an actual evening inscription. Check live focus, camera permissions, recording stability, directional accuracy and readability on a real stone. Video format support and download behaviour depend on the browser.
