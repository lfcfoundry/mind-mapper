# Handoff for Codex: Mind Mapper (written 9:18 PM Detroit, Fri 12.18, thread part 12)

Status: nothing below has been merged by the owner yet unless it says "merged". The owner decides every merge on a card.

## Rules that matter
- Owner focus: joy of use, looks, UI. Big-map speed is Codex's lane. Nothing may get more than about 5% slower without the owner's OK.
- Test only in Firefox 158, ungoogled Chromium 156.0.8078.79-1, WebKitGTK 2.54.5, one at a time, versions printed (install: knowledge-base `browsers` branch, `sh install.sh`). Picture gate passes at 99.5% or better. Tests must delete the IndexedDB store `mind-mapper` between runs.
- Never write the owner's real name; commits by JNFoo with only a Co-Authored-By trailer; no device names; never mention the test machine's graphics.
- Read docs/planning/VISUAL-DESIGN-STANDARD.md before any visual change.

## How to run the gates
- Build: `node scripts/build.mjs`. Tests: `npm test`.
- Browser checks: `python3 scripts/browser-check-server.py` (port 8766), open /browser-check.html in each browser; it posts dist/browser-results.json (103 checks).
- Pictures: `node scripts/picture-gate.mjs chromium firefox` and `node scripts/picture-gate-webkit.mjs` (env CHROMIUM, FIREFOX, NODE_PATH with puppeteer-core).
- Large map timing: `sh docs/performance/large-map-tester/make-large-map-tester.sh dist/mind-mapper.html <dir>`, open it in a browser, press the go button; results in `window.__lmt.results()`. For Firefox open time at 50,000 topics, alternate the two builds at least 10 pairs and compare medians (single pairs swing 15%).

## OWNER VERDICT on PR 24 (9:40 and 9:42 PM Detroit, Fri 12.18)
- "this didn't really show anything but smooth pans of pixelated clipped images"
- "clipped pixelated images are useless. anybody can run those at 60 fps!"
- Meaning for Codex: drag and zoom speed must come from drawing the real, sharp, full map. FPS reached by moving a saved picture (PR 24's drawPreview) does not count and must not be merged. Idea for the real fix: draw only what is on screen (cull by view), keep detail sharp, measure in the three pinned browsers. Also open: in my test the PR 24 build showed an empty map after a burst of zoom steps, even 8 seconds later (pictures in /mnt/project-files/mind-mapper-thinking-studio-2026.12.17/handoff-part12/charts/); cause not found.
- PR 24 is NOT merged and the owner has not approved it. It is stacked-tested only on local branch stack-test (0.24.0), not pushed.
- Owner laptop (Firefox 163, one run each, picture trick on): 60 FPS at 10,000 and 50,000 topics; open time read 0.86 s vs 0.61 s at 10,000 (not settled). Phone 60 FPS to 50,000.

## PR 24 (Codex large-map pan and zoom) re-test, part 12
- Picture gate on PR 24 head a6e5cff: Chromium 156 and Firefox 158 all 100% (lowest 99.96%); WebKitGTK 2.54.5 lowest 99.80%, all pass. Browser checks Chromium and Firefox: 103 of 103 pass. WebKitGTK browser checks: not yet run.
- Firefox 158, 50,000 topics, open time, 10 alternating pairs: main 0.20.0 median 802 ms (mean 818), PR 24 median 788 ms (mean 835). Level. The earlier +13% was run noise.
- Earlier part 11 numbers: pan and zoom 10,000 topics 18-20 FPS to 60; 50,000 topics 2 FPS to 48-60 in all three browsers; add a topic 50,000 about 40% faster.
- Open for the owner: PR 24 raises MAX_FILE_BYTES from 5 MB to 12 MB (needs an owner card), and bumps version to 0.21.0, which clashes with local 0.21.0 (renumber when stacking; CHANGELOG.md and package.json conflict only).
- Ideas not yet tried: blank edges while moving at 50,000 topics, dark theme, resize during zoom, Fit on a large map, glide (0.23.0) using the preview view on large maps.

## Local work (not pushed until its card is tapped): 0.21.0 to 0.23.0
Commit cdf108c on main b64e7bb (bundle: /mnt/project-files/mind-mapper-thinking-studio-2026.12.17/handoff-part11/mind-mapper-local-0.21-0.23.bundle).
- 0.21.0 faster touchpad pinch (ctrlKey wheel factor 0.011, clamp 30). Owner: "excellent on touch pad too".
- 0.22.0 double-click on empty space adds a topic with the same parent as the last topic made (else child of center) and opens it for typing. Owner: "works perfect". Untested: WebKitGTK, phone double-tap, double-click while a topic is selected or folded.
- 0.23.0 Fit, Reset and Read selected glide (260 ms ease-out, `glideViewTo` in src/js/main.js; any pointer down or zoom cancels; reduced motion jumps). Owner asked for the animation 8:48 PM. Not yet looked at in any browser; needs a before/after Quick check in all three.

## Still open (owner's order)
1. Glide look check (try file, then a card).
2. Joy item 8: thicker lines near the center thinning toward leaves, gentle hover lift (picture card first).
3. Empty Claims, Sources and Questions tabs have no way back to the map: add a "Show the map" button in the empty-state text in src/js/browser/studio.js (renderClaims, renderSources, renderQuestions).
4. Not tested anywhere: real phone double-tap, touchpad on other systems, Wayland, Export Canvas in Obsidian, paste from another app, Move under more than 400 topics.
