# Browser visualization and core interaction

The browser entry now composes the v1 document, immutable command history, supplied-dimension layout engine, and Canvas 2D renderer. `browser/controller.js` owns selection and pending edits independently of the document. Every accepted label/add/delete change runs through history commands. Layout switches, pan, zoom, selection, and canceled edits create no document command.

`browser/measurement.js` wraps plain text with a supplied width function. The entry supplies actual Canvas `measureText` using the same system font as the renderer. Measurements are cached per node label and removed when nodes disappear. Label changes trigger fresh dimensions and a full layout; unchanged labels are reused. The renderer draws layout rectangles and connector endpoints and culls offscreen rectangles. Root, selected, and editing nodes have distinct restrained treatments.

World coordinates come from layout. CSS viewport coordinates equal world coordinates times zoom plus translation; browser client coordinates subtract the Canvas bounding rectangle first. DPR affects only backing pixels and the drawing transform, never hit testing or document geometry. Zoom has an ordinary 0.05 floor and a maximum of 4, with pointer-focused wheel zoom. For large maps the floor lowers to the complete overview scale computed from layout bounds and viewport size. Fit map includes the entire bounds with padding; it caps enlargement at 150%. Read selected centers the chosen rectangle at 100% without changing geometry. Reset centers the root at 100%. The renderer and hit test use identical draw order; the last drawn rectangle wins overlap/boundary ties. Hit testing is a linear rectangle scan.

## Portable qualification handoff

For a tester on another machine or an accessible Android device, use [START-HERE](../qualification/START-HERE.md) and the [results/checklist template](../qualification/RESULTS-TEMPLATE.md). After `npm run build`, `node scripts/prepare-qualification.mjs` prepares a new `dist/qualification-handoff/` containing the unchanged application HTML, portable instructions/template, an unchanged copy of the authoritative visual standard, and a checksum manifest. It excludes historical environment logs and private machine paths from the handoff. Existing package directories are never overwritten. This prepares qualification; it does not change the NOT RUN browser/device/visual/accessibility/offline results recorded below.

## User operations

Tap/click selects; empty-space tap clears selection. Double-click or the Edit label button opens an HTML textarea over the map. Save or Enter commits (Shift+Enter adds a line), Escape or Cancel cancels. Blank/invalid labels remain open with an error. Add child uses the selected parent and starts editing the new child. Delete branch requires confirmation and is disabled for the root. Undo and redo use the existing history engine.

During an active edit, a primary pointer press on Canvas prevents the browser's default focus transfer and focuses the existing textarea without selecting its text again. It creates no selection or pan gesture and preserves the draft and caret. Save/Cancel and ordinary keyboard Tab navigation remain available. Escape is handled once by the application while an edit is active, including when focus has moved to an editor button, Canvas, or another application control. Already-consumed keys and input composition are respected by that handler. Commit/cancellation returns focus to Canvas; cancellation creates no document/history change. This focus correction changes no node geometry or visual tokens.

Dragging past an eight-CSS-pixel threshold pans even when starting over a node; node movement is absent. A tap selects only on release. A second pointer starts pinch navigation and suppresses tap selection until all pointers lift. Cancellation/lost capture ends pending taps. `touch-action: none` and wheel prevention apply only to the map surface. The surrounding document and outline retain normal scrolling.

The Canvas is focusable with visible focus. Arrow keys navigate hierarchy/preorder; Home selects root, Enter/F2 edits, Insert adds, and Delete requests confirmed deletion. Ctrl/Command+Z and Shift+Z/Y undo/redo outside text inputs. Textarea native editing shortcuts remain intact. Buttons/selects have accessible labels, and live status reports selection/errors. The HTML outline has tree levels, sibling counts/order, selected state, and roving focus. It exposes at most 80 nodes per page, with paging controls; keyboard navigation can move across pages. Canvas rendering never creates an element for every map node.

## Files and recovery

The File menu creates a new map, opens a JSON map from the browser file picker, and downloads the current map as JSON. Opening parses and validates the complete document before replacing the current map; files over 12 MiB are rejected. This cap admits the large-map tester's 100,000-topic cross-link fixture (about 9.1 MB) while bounding imports. Failed reads or malformed files leave the current map in place.

Accepted edits are autosaved to origin-scoped browser local storage after 400 ms of inactivity, and a pending save is flushed when the page becomes hidden or is being closed. These writes are best-effort: a browser may block storage or reject writes because of quota or policy. The status line reports pending, successful, unavailable, or failed autosave; use **File → Save file** for a portable copy. Autosave does not preserve undo/redo history, browser storage may be cleared or evicted, and pagehide flushing cannot guarantee recovery after a crash or power loss. Opening a file after changing the map asks before discarding those changes.

## Build and verification

The dependency-free build-time bundler supports the named local ESM import/export syntax used by this project, rejects unsupported syntax/cycles, isolates modules in closures, and checks compiled syntax. No runtime imports, eval, external fonts, or resource requests are needed. The build test checks deterministic bytes, embedded resources, compiled JavaScript syntax, and no external runtime references.

Node tests cover coordinate conversion, pan/zoom anchors and limits, fit/DPR sizing, hit order, selection/navigation, all layout switches preserving document/history, edit commit/cancel/invalid input, add/delete/root protection, undo/redo, cached measurement invalidation, and renderer geometry immutability.

For repeatable browser checks, run `npm run build`, then `python3 scripts/browser-check-server.py`, and open `http://127.0.0.1:8766/browser-check.html`. Python uses only its standard library. The test page exercises the real DOM/Canvas in 360px and 1280px iframes and writes a local report to ignored `dist/browser-results.json` plus a Canvas capture. These are synthetic browser actions, not physical gesture or screen-reader testing.

### Focused qualification snapshot (2026-12-13)

- The 61-check iframe harness passed in ungoogled Chromium 156.0.8078.79-1 and WebKitGTK 2.52.6 at 360px and 1280px iframe widths. It covers synthetic Canvas/DOM editing, layouts, selection, outline, zoom buttons, responsive sizing, autosave failure and immediate-reload recovery, localStorage denial, rejected file reads, edit-during-open protection, and stale concurrent opens.
- Direct local-file qualification passed in both browsers for opening the app and editing. Chromium was explicitly put in offline mode and made no external requests. WebKitGTK reported no page resource requests for the local-file run.
- A 5,000-topic map was opened, paged, relaid out, edited, deleted/undone, and reopened in both browsers. A single Chromium observation measured 142 ms from file selection to open completion and recorded 51 ms and 68 ms long tasks. This is a one-run diagnostic, not a benchmark or repeatability claim.
- The immediate-reload autosave, edits made during a sliced large-file open, restricted storage, read failure, export, and file round-trip paths were exercised in Chromium. File selection was injected through WebDriver/Puppeteer; the native operating-system picker and its permissions were not tested.
- Firefox 158.0 was not tested because the available binary was Firefox 162.0 beta, outside the approved browser set. No real Safari/iOS or Android device, manual visual acceptance, screen reader, or physical touch test was performed.

These are automated functional results for the named builds and local test machine. They do not establish native picker behavior, physical gestures, visual acceptance, keyboard ergonomics, screen-reader use, or real-device performance. Re-run qualification for any later source changes and record each browser and origin separately.

## Limits and next work

Cross-links are retained in the document but not rendered/edited. Reparent dragging, folding, formatting, multiple selection, search, and further layouts remain deferred. Layout and validation currently recompute synchronously; outline preparation and hit testing scan the document. Large-map responsiveness and device usability need current browser/device qualification. Rendering uses one scheduled animation frame per invalidation rather than a continuous loop; outline rebuilds occur on application changes, not pan/zoom frames.

## Binding visual standard and follow-up review

[VISUAL-DESIGN-STANDARD.md](VISUAL-DESIGN-STANDARD.md) is the mandatory authority for this editor and all future product surfaces. Codex and Claude Code instructions point to that document without restating a separate design language.

Source review found separate blue selection/focus and amber editing colors, pale boundaries, and state differentiation that relied too much on color. The follow-up introduces a neutral foundation and disciplined red emphasis from `browser/visual-tokens.js`. The build generates CSS custom properties from those same tokens; Canvas imports them. Root nodes use a neutral fill and heavier boundary, selection adds a solid inset frame, and editing adds a dashed frame plus an explicitly labeled editor. Outline selection adds weight and a thicker boundary. Keyboard focus remains a separate visible outline. Error messages now associate with the textarea and mark it invalid. Font metrics/wrapping and all layout geometry remain unchanged.

Two integration issues were corrected: application selection changes reveal the matching outline page while explicit paging remains possible, and Canvas double-clicks and outline clicks cannot change selection during an active edit. Root topics are named explicitly to assistive technology. Native `window.confirm` still uses browser/OS styling; replacing it with a custom accessible dialog is a separate bounded task if target-device review identifies a problem.

Automated checks calculate contrast for text and meaningful boundary/state token pairs, exercise root/selection/editing geometry and patterns in all five layouts, verify generated CSS tokens, and cover selection paging. Browser automation adds functional evidence, but neither source checks nor headless screenshots verify human-perceived legibility, physical touch, or assistive technology. Those acceptance gates remain pending.

### Repeatable acceptance procedure

1. Run `npm run check` and `python3 scripts/browser-check-server.py` from the repository root. If port 8766 is already used, stop the earlier verification server rather than replacing unrelated processes.
2. In an actual installed browser open `http://127.0.0.1:8766/browser-check.html`. Keep the tab active until it displays a pass/fail report; iframe load timeouts become failures. Check `dist/browser-results.json` for `passed: true`, environment details, and individual checks; retain `dist/browser-canvas.png` as Canvas-only evidence. A launch intent or server request alone is not a pass. Stop the server with Ctrl+C when finished.
3. Open the application itself and inspect all five layouts at narrow/mobile and wide/desktop sizes with short, long, multiline, and non-ASCII labels. Check root/boundaries/connectors, solid selection versus dashed editing, pointer and keyboard focus, error association, and outline agreement. Confirm selection on a node beyond the first 80-item page is revealed. Check ordinary and enlarged browser text, forced colors where supported, and that no Save/Cancel action is clipped.
4. Manually exercise tap versus drag, wheel anchoring, pinch, fit/reset, software keyboard, commit/cancel, add/delete confirmation and undo/redo. Use keyboard-only editing and a screen reader separately. Synthetic iframe actions do not cover physical gestures or establish desktop-browser behavior.
5. Copy the generated `dist/mind-mapper.html` to a location the target browser can open, open it directly as a local file, disconnect networking, and repeat the core flow. The localhost harness cannot establish offline/file-origin behavior. Record any restrictions or failures and the exact browser/version, OS/device, viewport/DPR, input method, origin, and checks actually completed.
6. Preserve a dated report and any permitted captures in ignored generated output (or attach them through the normal review process). Report untested entries explicitly; do not mark release-ready based only on a successful build or palette test.

Current verification boundary: no real-device/Android, native picker, manual visual, physical gesture, or screen-reader qualification is available. The automated local-file result applies only to the listed desktop test browsers and does not establish permission or persistence behavior on other origins or devices.

Historical follow-up attempt, before the 2026-12-13 snapshot above: installed Android Chrome was rechecked; no desktop browser executable, browser automation connector, or localhost DevTools endpoint was available. The local verification server started and Chrome accepted a launch intent, but no browser request/report was observed before the server was stopped. This is an unsuccessful verification attempt, not a browser test pass. The previous failed screen-capture result remains historical; no new capture or physical input testing was performed.

## Increment 5 qualification record — 2026-11-03

**Conclusion: NOT YET QUALIFIED.** This record evaluates the existing artifact; it does not expand the editor. Browser outcomes and automated regression outcomes are separate below. PASS means observed successful execution of the stated check; FAIL means an observed defect; NOT RUN means the required observation was unavailable/not attempted; PARTIAL means only a stated subset was observed. A launch intent, HTTP fetch, source inspection, or successful build is not a browser PASS.

### Artifact, environment, and evidence

- Repository: `https://github.com/lfcfoundry/mind-mapper.git`, branch `main`, HEAD `97eb3f99e1ba5cb25bf26f903df144ba4e970871`. The intentional uncommitted Increments 0–4 work was preserved.
- Artifact: `dist/mind-mapper.html`, 92,604 bytes, SHA-256 `e1d71c2a2c998e0edc36a4beacae81ee461673c398677bb00b3913ffb8fe83f4`.
- Execution environment: Termux on a device identifying as Pixel 7 Pro, Android release 17, aarch64; Node `v26.13.0`, Python `3.14.8`. These device/OS values came from `getprop`/`uname`, not a browser user agent.
- Desktop environment: no Chromium/Chrome/Firefox executable found in PATH or the checked Termux binary directory; no standard Playwright/Puppeteer browser caches or global packages; no DISPLAY/Wayland session reported; no browser/computer automation connector available.
- Android environment: package manager confirms `com.android.chrome` is installed. Its running browser version, viewport, and DPR were not observed. No responding DevTools endpoint was found at `127.0.0.1:9222`. Android `dumpsys window policy` returned `Can't find service: window`, so this session could not inspect the foreground browser UI.
- Setup attempt: the existing Python qualification server was started on `127.0.0.1:8766`; `am start -a android.intent.action.VIEW -d 'http://127.0.0.1:8766/browser-check.html?qualification=increment5' -p com.android.chrome` accepted the intent. That does not establish application execution.
- Independent Python HTTP requests received 200 for the artifact and harness. Their origin is explicitly recorded as Python transport checks, not browser traffic. `dist/increment5-environment.json` records the time, artifact hash, versions, response sizes, and this distinction. `dist/increment5-regression.log` contains the automated test/build output. Generated evidence stays ignored under `dist/`.
- The existing harness was reviewed: it runs synthetic DOM actions in 360px and 1280px iframes, samples root pixels, and exercises basic edits/history/layout selection. It cannot by itself establish physical touch, software-keyboard usability, visual acceptance, actual desktop-browser compatibility, native confirmation behavior, or offline operation. Layout-handler assertions alone do not establish connector/label readability in every layout.

The attempt ended at 22:43 UTC on 2026-11-03. Only the two explicitly identified Python HTTP requests were logged; no browser report returned. The user confirmed they could not access the device at that time. The server was stopped with Ctrl+C (the resulting KeyboardInterrupt is server shutdown, not an application defect). `dist/increment5-attempt-outcome.json` and `dist/increment5-server.log` retain this setup outcome. Manual/device results remain NOT RUN.

### Desktop browser matrix

Reason D0: no usable desktop-browser execution/observation environment was available. The 1280px iframe in the harness, if later run in Android Chrome, must not be reported as a desktop-browser test.

| Check | Status | Evidence / remaining observation |
|---|---|---|
| Initial load without runtime errors | NOT RUN | D0; need console/runtime observation. |
| Initial map visibility and framing | NOT RUN | D0; inspect the rendered artifact. |
| Controls labeled, visible, usable; no overflow/clipping | NOT RUN | D0; narrow/wide and enlarged-text inspection required. |
| Left-to-right tree | NOT RUN | D0; inspect placement, labels, connectors, root, selection. |
| Right-to-left tree | NOT RUN | D0; same observations. |
| Top-to-bottom tree | NOT RUN | D0; same observations. |
| Bottom-to-top tree | NOT RUN | D0; same observations. |
| Radial | NOT RUN | D0; same observations. |
| Short/long/multiline/non-ASCII label wrapping and legibility | NOT RUN | D0; inspect actual font rendering. |
| Node selection and empty-space deselection | NOT RUN | D0; verify Canvas and outline agreement. |
| Enter inline editing and commit | NOT RUN | D0; verify both painted label and outline update. |
| Cancel editing | NOT RUN | D0; prior label must remain. |
| Add a child | NOT RUN | D0; inspect geometry, selection, outline. |
| Delete non-root subtree through confirmation | NOT RUN | D0; exercise Cancel and confirmed deletion, descendants included. |
| Root deletion prohibited | NOT RUN | D0; inspect disabled control and keyboard path. |
| Undo/redo representative edits, additions, deletions | NOT RUN | D0; inspect restored content and structure. |
| Mouse pan | NOT RUN | D0; distinguish drag from click. |
| Wheel zoom and pointer anchoring | NOT RUN | D0; observe the topic under the pointer. |
| Fit | NOT RUN | D0; inspect usable framing. |
| Reset | NOT RUN | D0; root centered at 100%. |
| Viewport/layout operations preserve content and history | NOT RUN | D0; compare labels/outline/history before and after navigation. Node coverage is separate. |
| Hierarchy keyboard navigation | NOT RUN | D0; Up/Down, Left/Right, Home and cross-page navigation. |
| Editing/add/delete/history shortcuts and ordinary input shortcuts | NOT RUN | D0; exercise Enter/F2, Escape, Insert, Delete, undo/redo outside inputs. |
| Visible keyboard focus | NOT RUN | D0; inspect Tab traversal and Canvas focus without clipping. |
| Selection versus editing without color alone | NOT RUN | D0; inspect solid/dashed patterns in rendered UI. |
| Outline hierarchy, selection, and 80-item pagination | NOT RUN | D0; compare Canvas with paged HTML tree. |
| Meaningful live status announcements | NOT RUN | D0; verify text and assistive-technology behavior separately. |

### Android / touch matrix

Reason A0: Chrome is installed, but an executing, observable/controllable Android browser session was not established. Physical behavior cannot be inferred from Node tests or iframe dimensions.

| Check | Status | Evidence / remaining observation |
|---|---|---|
| Initial application load and framing | NOT RUN | A0; accepted launch intent is insufficient. |
| Tap selection/deselection and accidental activation | NOT RUN | A0; physical taps required. |
| Inline editing and virtual keyboard visibility | NOT RUN | A0; inspect focus, viewport resize, reachable Save/Cancel. |
| Child creation | NOT RUN | A0; verify physical control use and selected parent. |
| Commit and cancel | NOT RUN | A0; verify actual label and outline. |
| One-finger pan versus tap | NOT RUN | A0; inspect accidental selection and page scrolling. |
| Pinch zoom and gesture completion/cancellation | NOT RUN | A0; physical two-pointer input required. |
| Fit and reset | NOT RUN | A0; inspect framing after gestures. |
| All five layout switches | NOT RUN | A0; inspect each rendered layout and stable content. |
| Touch target size/separation and control accessibility | NOT RUN | A0; physical use, not CSS-size inference. |
| Narrow viewport, orientation changes, overflow/clipping | NOT RUN | A0; inspect actual browser viewport and keyboard states. |
| Scrolling outside map and gesture isolation inside it | NOT RUN | A0; physical page/map interaction required. |
| Subtree confirmation, undo/redo, root protection | NOT RUN | A0; native dialog and physical interaction required. |
| Screen-reader navigation and status | NOT RUN | A0; dedicated assistive-technology session required. |

### Offline artifact matrix

Reason O0: no observable browser session could open and exercise the standalone artifact. No network settings were changed and no local-file browser success is claimed.

| Check | Status | Evidence / remaining observation |
|---|---|---|
| Open actual generated artifact independently of server | NOT RUN | O0; record actual `file:`/`content:` origin and browser. |
| Load with network unavailable and server stopped | NOT RUN | O0; an HTTP fetch is not this check. |
| Select/edit/add/delete/undo/redo offline | NOT RUN | O0; exercise the actual standalone artifact. |
| No runtime external resource requests | NOT RUN | O0 for browser observation; static embedded-resource checks passed separately. |

### Rendered visual-standard acceptance

| Required visual finding | Status | Remaining evidence |
|---|---|---|
| Neutral foundation and disciplined red accent | NOT RUN | Actual rendered Canvas and HTML inspection. |
| Typography hierarchy, wrapping, and legibility | NOT RUN | Desktop/mobile fonts, zoom and enlarged text. |
| Root versus ordinary nodes | NOT RUN | Rendered neutral fill and heavier boundary. |
| Connector weight, attachment, and hierarchy clarity | NOT RUN | Inspect every layout with a nontrivial map. |
| Selection/editing/focus non-color distinction | NOT RUN | Rendered solid/dashed frames and keyboard focus. |
| Canvas/outline structural and selection agreement | NOT RUN | Manual selection and pagination observations. |
| Control hierarchy, spacing, confirmation, errors | NOT RUN | Actual interactive UI and native dialog inspection. |
| Mobile readability and keyboard/editor fit | NOT RUN | Physical device and virtual keyboard observation. |
| Minimal ornament and cross-layout consistency | NOT RUN | Full affected-interface visual review. |
| Forced colors and screen-reader accessibility | NOT RUN | Dedicated target-environment checks. |

There are no new rendered visual findings in this increment. The prior source-level visual-standard review and contrast tests remain useful automated evidence, but do not count as visual acceptance.

### Defects and corrections

No reproducible browser/application defect was directly observed, because browser execution could not be established. No application, model, command, layout, design token, or interaction code was changed. Environment-access limitations are not classified as product defects. If later testing exposes a defect, record environment, reproduction, expected/actual behavior, repeatability, smallest responsible component, bounded correction, regression, and re-test evidence before changing its status.

### Automated regression record (not manual/browser qualification)

| Check | Status | Direct evidence and limits |
|---|---|---|
| Complete existing Node suite | PASS | `npm run check` ran `npm test`: 122 tests, 122 passed, 0 failed. Includes existing model/command/layout and browser-independent tests; log in `dist/increment5-regression.log`. |
| Deterministic single-file packaging | PASS | Existing build test compares two output byte sequences and hashes, parses compiled script, verifies shared tokens and absence of external runtime resource references. This is artifact validation, not offline browser execution. |
| Build command | PASS | `npm run check` ran `npm run build` successfully and produced the artifact/hash recorded above. |

Final preservation checks: `git diff --check` completed successfully. File-hash comparison against the starting workspace found only this qualification-document update outside ignored generated output, no created/deleted source files, and unchanged `package.json`; no dependencies were installed. `git check-ignore -v` confirms the artifact and qualification evidence remain ignored under `/dist/`. Branch and HEAD remain as recorded. Existing model, command, and layout source files are byte-identical to their starting state.

### Precise remaining manual procedure

1. Start the existing server from the repository root with `python3 scripts/browser-check-server.py`. Open the qualification URL in an actual browser, keep it foreground, and retain the report only after it finishes. Read each assertion and its scope; a synthetic PASS remains separate from manual visual/gesture checks. Record browser/version, OS/device, CSS viewport, DPR, input method, origin, artifact SHA-256, and observation time.
2. Open `http://127.0.0.1:8766/mind-mapper.html` itself. Rename the root, add three branches and two deeper descendants, and use short, long, multiline, and non-ASCII labels. Inspect all five layouts individually against each visual matrix row. Record screenshots only when actually obtainable, plus specific findings; do not fill PASS from appearance inferred from code.
3. Exercise select, edit, Save, Cancel/Escape, add, and a confirmed non-root subtree deletion (first cancel the confirmation, then confirm). Undo and redo the deletion and label edits. Check the painted map, outline, selection, and live status after each operation. Root deletion must remain disabled/prohibited.
4. With one label edit as the last document command, pan, wheel/pinch zoom, change layout, fit, and reset. Check that content/outline remains unchanged. Undo should reverse the label edit rather than viewport changes. Check pointer-focused wheel zoom by keeping a recognizable topic under the pointer while zooming.
5. Use keyboard alone: Tab through controls and into Canvas/outline, navigate with arrows/Home, edit with Enter/F2, cancel with Escape, add with Insert, request deletion with Delete, and undo/redo outside inputs. Verify ordinary textarea shortcuts remain native. Create more than 80 nodes through repeated Add/Save actions and test Previous/Next plus selection crossing a page boundary. Do not infer screen-reader usability from keyboard success; run and record that separately.
6. On Android perform physical taps, small finger movements versus drags, one-finger pan, two-finger pinch and release/cancellation, layout switching, fit/reset, and software-keyboard editing. Check for accidental activation, selection loss, hidden editor actions, and scrolling inside/outside the map. Repeat in portrait/landscape and at enlarged text. Record physical-device results separately from synthetic iframe results.
7. For offline testing stop the server, then open the unchanged generated file directly. An existing Termux option is `termux-open --view --content-type text/html dist/mind-mapper.html`; choose an actual browser if offered. If that browser cannot handle the provider URI, the tester may copy the artifact through normal device file tools to an accessible Downloads location and open it there. Record whether the origin is `file:` or `content:` and any handler restriction. With network unavailable/offline mode active, verify actual load and core edits. Do not substitute the localhost harness or static source checks.
8. Fill each pending matrix entry with PASS/FAIL/PARTIAL only from the observations actually obtained, with evidence and reproduction details. Preserve generated reports/captures under ignored `dist/`. A browser unable to open the artifact is an observed environment limitation; report it without claiming that all offline use fails.

## Inline-edit focus correction — 2026-11-03

The preceding Increment 5 records describe the environment available at that time. A separate harness at `~/browser-harness` now executes native ARM64 Termux Chromium 156.0.8078.79 through Puppeteer Core 25.16.0. Its reports are outside this repository. This is headless browser evidence, not actual Android Chrome or physical-device qualification.

The unchanged `editing-focus-after-canvas` scenario failed before correction: Canvas received focus after a pointer press during an edit, and Escape left the editor open. The pointer handler's early return did not cancel native focus movement; the textarea alone handled Escape, while the application key handler ignored active edits. The browser entry now prevents that pointer default during editing and gives active-edit Escape one application-level owner. The controller, renderer, schema, command/history and layout engines are unchanged.

Verification on the rebuilt artifact:

- `npm run check`: 126 Node tests passed and the deterministic, self-contained build succeeded.
- Unchanged isolated reproduction: PASS; focus after Canvas interaction is `label-input`, and Escape closes the editor. Before/after reports are retained as `mind-mapper-qualification-2026-11-03T23-29-40.073Z` and `mind-mapper-qualification-2026-11-03T23-31-29.831Z` under the harness reports directory.
- Complete harness `npm test`: exit 0; 9 proof, 24 smoke and 127 expanded assertions passed. Expanded report: `mind-mapper-qualification-2026-11-03T23-32-33.363Z`. No unexpected external page requests, console errors or uncaught page errors were recorded in application tests. The independent proof emits its own expected diagnostic probes.
- Added browser regressions verify repeated Canvas/other-node presses, draft/caret and selection preservation, Escape from textarea/buttons/Canvas/other app controls, ordinary Tab navigation, explicit Cancel, one cleanup/no submission on cancellation, single Save/keyboard submission, exact undo/redo outcomes and normal Canvas selection after editing. Cancellation is compared against the full observable history; a Node regression also covers pending redo preservation.
- Active-edit and post-edit screenshots were inspected: existing neutral/red selection, focus and editing conventions remain consistent with the visual standard. No styling, geometry or visual tokens changed.

Artifact SHA-256: `7a4751aa81506518e4b2486c7b3cb30b138bb13db3cfaf732767e1353b76431f`. The generated file remains ignored. The application correction and its test/documentation remain uncommitted.

Large-map label readability, radial clipping at minimum zoom, performance work, persistence/file workflows and actual Android Chrome/physical touch/IME/screen-reader/visible-GUI qualification remain separate outstanding work. The new headless evidence does not change those statuses. Escape handling is scoped to this application and respects already-consumed keys and composition; browser/OS controls outside the application remain outside its control.

## Large-map overview and readable inspection — 2026-11-03

This follow-up addresses the readability and fit issues recorded above. It preserves the focus correction and changes only viewport/navigation behavior, controls and tests. Model, commands/history, layout algorithms, text measurement, renderer and visual tokens are unchanged.

Investigation separated two causes. The 41-node fixture fits correctly, but its complete left-to-right extent is 2906 world units high: fitting into a 1020×655 CSS viewport scales 16px text to approximately 3.43px. Its radial overview produces approximately 3.85px text. Larger type at a fixed overview scale would overflow the existing rectangles; remeasuring larger type would also enlarge the map. Hiding/truncating content or distorting deterministic layout was rejected. A full overview and readable local inspection therefore have explicit, different purposes.

The 301-node radial fixture has correct bounds (approximately 19820×19738 world units). Fit needs approximately 0.031564 scale, but the previous hard 0.05 floor overrode it; only 141 of 301 rectangles were inside the viewport. This was a viewport clamp defect, not incomplete layout bounds or renderer truncation.

- **Fit map** uses complete layout bounds plus the existing padding, without a fixed lower clamp. Ordinary zoom keeps its 5% floor unless that map/viewport needs a smaller complete overview. Buttons, pointer-focused wheel and pinch calculations use this map-specific floor. A view already smaller after a resize/document change does not jump inward on zoom-out. Maximum zoom remains 400%.
- **Read** centers the selected node at exactly 100%, retaining the original 16px Canvas font and node geometry. It creates no document/history change and is disabled without selection. The user can pan or choose topics in the paged outline at reading scale; the action can recenter any selected topic. Nodes remain in the document and layout; ordinary offscreen rendering culling is unchanged.
- A concise hint explains reduced labels below 100%. The toolbar uses the existing neutral control styling, semantic labels and focus indication. Small zoom percentages retain meaningful precision. No new color, icon, font, visual effect or styling dependency was introduced.

`browser/viewport.js` exposes `minimumZoom(bounds, width, height)` and `readView(nodeGeometry, width, height)`; `zoomAt` accepts an optional fourth minimum argument while preserving the previous default for other callers. Overview does not promise simultaneous legibility of all labels. Very long nodes taller/wider than a viewport at 100% still require panning; the full text and outline remain available.

The external `npm run large-map` scenario constructs deterministic maps through the existing UI handlers and compares real Canvas geometry against the unchanged layout module using browser-measured short-label dimensions. It records before/after screenshots, complete bounds/scale measurements, containment of all overview rectangles and a readable visit to every node. It covers 11/41/301 nodes in every layout, a narrow viewport at DPR2, keyboard/disabled control behavior and sub-5% zoom. Existing history-invariance coverage also includes Read selected. The binding visual standard remains authoritative; physical Android Chrome, touch, virtual keyboard and screen-reader qualification remain separate.

Verification: `npm run check` passed 130 Node tests and the deterministic single-file build. The complete external `npm test` exited 0 with 308 assertions passing (9 proof, 24 smoke, 127 qualification, 148 large-map), with zero unexpected page/console errors or external page requests in application suites. The unchanged original focus reproduction and strengthened lifecycle checks passed. Every node in all 15 size/layout combinations was visited at 100% scale: 1,765 visits. Every overview contained its complete map. The 301-node radial overview contains 301/301 nodes at approximately 3.1564%, while Read selected uses the original 16px text. Before/after world geometry agrees exactly for the reproduced cases.

Evidence is retained outside Git in `~/browser-harness/reports/mind-mapper-large-map-before-2026-11-03T23-37-34.835Z` and `mind-mapper-large-map-after-2026-11-03T23-45-56.227Z`; the harness's `LARGE-MAP-RESULTS.md` records the full matrix, exact measurements and screenshot links. Overview, reading, narrow editing and keyboard-focus screenshots were inspected. They support the existing neutral/red visual conventions and clear state feedback; complete overview labels are still reduced by design. Artifact SHA-256: `5ca07f0dae0f4fb2c31c3466b2eb50cfc16d7431a24351c3f5227802e43bdbe8`. Generated output remains ignored. The focus correction and the current navigation changes remain uncommitted.
