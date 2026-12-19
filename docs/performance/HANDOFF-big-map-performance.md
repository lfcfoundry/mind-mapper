# Handoff: big-map performance (for Codex)

Written 7:55 PM Detroit (Fri Dec 18) for the owner. Codex works on speed; the Claude build thread keeps joy of use, UI and looks and does not touch speed. Read CLAUDE.md and docs/planning/VISUAL-DESIGN-STANDARD.md first.

## How to hand work back
Codex cannot push to main or message anyone. Put your work on a branch of this repo and open a pull request (diffs, one version bump per PR, the numbers in the PR body). The Claude build thread then re-runs the three pinned browsers and the picture gate and posts the merge card to the owner. Nothing merges without his tap. A change that makes anything more than about 5% slower, or alters any picture below 99.5%, needs his card first. Keep the v1 model, command/history, layout and browser boundaries.

## Goal (owner, 12.18)
"1,000 nodes are decently performing but then the performance really nose dives." Aim: dragging and zooming a 10,000-topic map at 60 FPS, 50,000 topics as smooth as possible, no picture changes. Joy and looks come first for the owner; speed is Codex's job now.

## Measured facts
Owner laptop run with the large map tester (Firefox 163, 16 processors, wide map with cross links):
| Topics | Open s | Longest freeze ms | Pan FPS | Pan worst frame ms | Zoom FPS | Zoom worst frame ms | Add topic ms |
|---|---|---|---|---|---|---|---|
| 1000 | 0.12 | 33 | 59.9 | 20 | 59.9 | 20 | 73 |
| 10000 | 0.61 | 16 | 17.0 | 167 | 22.0 | 134 | 105 |
| 50000 | 0.94 | 76 | 2.3 | 1169 | 2.3 | 1921 | 416 |

Cloud runs (Chromium 156, Firefox 158, WebKitGTK 2.54.5) show the same shape: 60 FPS at 1,000 topics, 14 to 23 at 10,000, about 3 at 50,000. Cloud numbers are checks only, never speed claims.

Open and freezes (Chromium 156, 3 rounds, two copies per build, 0.17.0 vs 0.18.0, wide map):
- 10,000 topics: open 175-179 ms before, 97-99 ms now; longest pause 92-99 ms before, 13 ms now.
- 50,000 topics: open 926-1,039 ms before, 325-358 ms now; longest pause 813-920 ms before, 34-35 ms now.
- The 8 ms line (no main-thread task over about 8 ms) is NOT met at 50,000 topics (35 ms in Chromium). Earlier in part 6 the remaining blocks were: validateNodes about 55 ms, layout about 60 ms, tree prep about 20 ms, file read and JSON.parse about 27 ms (native).
- Adding a topic at 50,000 topics takes 416 ms on the owner laptop (layout and whole-map redraw).
- Export Canvas freeze: 4-6 ms at 10,000 and 5-6 ms at 50,000 topics (WebKitGTK wide 50,000 about 20 ms, noisy).

Limits:
- Autosave: 0.18.0 saves the open map to IndexedDB. The old small storage box failed at about 35,000 topics (2 million characters kept in the small box now; bigger maps go to IndexedDB only). Restore after closing and reopening verified at 50,000 topics and 40,000 topics with longer labels in all three browsers.
- The app originally refused files over 5 MB. The 100,000-topic cross-link tester fixture is about 9.1 MB, so the cap is now 12 MiB; test memory use on constrained devices before making claims about 100,000-topic support.

## What was tried, so you do not repeat it
- Worker drawing of the first picture when a big map opens zoomed out (src/js/browser/worker-draw.js, 0.6.1, merged): 50,000 topics opened 29-57% sooner, freeze down 22-68%. It covers the first picture only, not drag or zoom.
- Sliced work for big maps (built in tasks of 4-12 ms): batched far-out box drawing, async file check, premeasured label sizes, outline order and branch index in slices, relationship checks in steps. 50,000 wide longest freeze in Chromium 871 to 104 ms, Firefox 864 to 150, WebKitGTK 1,676 to 296.
- Slice size is a straight trade: smaller slices give shorter freezes but a longer total open; 12 ms slices made freezes worse (Chromium +11 to +33%, WebKitGTK +8 to +50%). A 1 to 2 ms read-back after each slice cut WebKitGTK's freeze (140 to 80 ms) but made open 8 to 81% slower; dropped.
- WebKitGTK: the 190-270 ms block per open is the browser doing the drawn slices' work late, and 55-70 ms gaps between slices are browser work, not our script.
- Making outline child counts in slices gave no change in the longest freeze (reverted). Lesson: only fewer small objects (typed arrays) and moving work off the page help; V8 and JSC scavenges from many live small objects cause 8-18 ms gaps.
- Parked, not finished: flat number-array map storage (plan below). Step a is done in docs/performance/parked/flat.js and flat.test.mjs (flattenV2/unflattenV2; originally branch claude/mind-mapper-0-8-0-flat, not merged). Steps b to e must land together because moving parse to a worker only helps if the main thread stops building the 50,000 objects.
- Open WebKitGTK reading: 50,000-topic open +8% pooled inside a 17% copy spread (same-build copies differ up to 30% in WebKitGTK); the Claude thread settles it with 8 or more rounds. Use two copies per build and 8 or more rounds there.

## Drag and zoom diagnosis (confirmed by the experiment below)
Before the experiment, each drag or zoom frame called `renderMap` (`src/js/browser/renderer.js`) on the main thread for the whole map. The existing worker drawing only handled the first picture (scale below 0.2 in `main.js`). The measurements below confirm that full-map work on every gesture frame was the dominant interaction bottleneck. Spatial culling and worker rendering remain possible follow-ups if the image preview does not meet device needs.

## Codex experiment: reuse the settled picture during movement (Dec 18)

Implemented on `codex/mind-mapper-large-map-performance-2026-12-18`: maps with 5,000+ topics keep the last complete Canvas image as a preview. Pan, pinch and smooth zoom transform that image per animation frame instead of walking every graph node and edge. When movement ends, the existing worker or sliced renderer draws a sharp frame at the new view. Hit testing still uses the live view and layout; the model, layout, command history, file format and final rendering are unchanged. The preview may look soft while zooming and sharpens when motion stops.

Method: after PRs #22 and #23 landed, the branch was rebased onto current `main` (`b64e7bb`, v0.20.0). The baseline is a clean detached checkout at that commit; candidate is this v0.21.0 branch. Both used the kept `docs/performance/large-map-tester/` cross-links fixture, 1280×800 Chromium window, DPR 1, and pinned ungoogled Chromium 156.0.8078.79. At 20k, the standard 90-frame drag/zoom run was compared. At 75k and 100k, both builds used the same 12-frame shortened sequence; one final paired run was made on current main to avoid repeating the earlier multi-minute campaign. A separate page hook timed the first `drawImage` onto the visible `#map` Canvas; this distinguishes the app's “Opened” status from a map actually appearing. The fixture sizes were 1.79 MB, 6.83 MB and 9.13 MB. The test harness's 12 MiB override was used for both builds at 75k/100k.

| Topics | Build | Open status | First visible Canvas image | Longest reported freeze | Pan FPS (median frame) | Zoom FPS (median frame) | Add topic |
|---:|---|---:|---:|---:|---:|---:|---:|
| 20k | v0.20 baseline | 408 ms | 900 ms | 29 ms | 5.8 (217 ms) | 7.4 (117 ms) | 167 ms |
| 20k | v0.21 candidate | 513 ms | 769 ms | 39 ms | 60.0 (16.7 ms) | 60.0 (16.7 ms) | 110 ms |
| 75k | v0.20 baseline | 1,521 ms | 3,595 ms | 61 ms | 0.54 (1,983 ms) | 0.96 (1,083 ms) | 1,177 ms |
| 75k | v0.21 candidate | 1,559 ms | 3,526 ms | 60 ms | 28.8 (33.3 ms) | 31.3 (33.3 ms) | 350 ms |
| 100k | v0.20 baseline | 1,955 ms | 5,969 ms | 83 ms | 0.31 (3,383 ms) | 0.66 (1,483 ms) | 1,712 ms |
| 100k | v0.21 candidate | 1,905 ms | 5,882 ms | 83 ms | 20.6 (50 ms) | 19.5 (50 ms) | 479 ms |

Interpretation: drag and zoom improve from 5.8/7.4 FPS to 60 FPS at 20k, from about 0.5/1 FPS to 29/31 FPS at 75k, and from 0.31/0.66 FPS to 21/19 FPS at 100k. First visible output was 0.07–0.13 s earlier in these single runs, too small to claim as a reliable load-time gain. The longest opening freeze was 39–83 ms on the candidate versus 29–83 ms on baseline; file parsing and layout responsiveness remain a separate problem. After pan, zoom and fit, the final candidate Canvas matched current main at 99.985% (75 of 504,900 pixels differ by more than RGB tolerance 6). The repository's 15-picture Chromium gate fails with identical scores on the untouched v0.20 baseline and candidate, so it reflects local screenshot-baseline drift; no snapshots were changed. The 100k fixture now fits the app's 12 MiB limit. This is one Chromium machine and one paired run at each large size, not cross-browser or device qualification.

The validated bottleneck during interaction was the synchronous full-map Canvas render on every pan/zoom frame. The remaining first-image delay is separate: after “Opened”, the first full image still takes about 2.0 s at 75k and 4.0 s at 100k. Main-thread freezes during opening range from about 60 to 140 ms in these runs. A next renderer change should first show, on this same harness, that it moves the first useful map earlier while preserving input responsiveness and final image fidelity; the current evidence does not justify a broad renderer or model rewrite.

## Flat number-array plan (parked)
Parse in a worker (native JSON.parse inside it, then extract typed arrays: ids, parent Int32, label offsets into one buffer, kind/status Uint8, link triples); checks and layout in the worker from the arrays, returning Float32 x,y,w,h, depth, branch index and edge pairs; main page keeps objects only for the visible window and the selection and materializes the rest lazily and in slices for edits. Saved files stay version 2 JSON with byte-identical output; layout numbers must equal the current layout on the four big shapes before switching. Order: (a) JSON to arrays with an equality test, (b) worker layout, (c) draw from arrays, (d) lazy materialize, (e) timing and pictures.

## Tools and rules
- Large map tester: docs/performance/large-map-tester/ (build instructions inside). It measures open, freeze, drag FPS, zoom FPS and add-a-topic on a real device; the owner runs it and sends the results file.
- Speed is measured only in Firefox 158, ungoogled Chromium 156 and WebKitGTK 2.54.5, one at a time, versions printed (the private knowledge-base repo, branch `browsers`; read its README first). Never Node speed numbers. Two copies of each build, enough rounds for a stable middle.
- Picture gate: scripts/picture-gate.mjs (chromium or firefox) and scripts/picture-gate-webkit.mjs; browser checks in test/browser-check.html. Pictures must match at 99.5% or better. Tests and gates must delete the IndexedDB database named mind-mapper between runs (they do now).
- Every file handed to the owner gets a new version number. No dependencies. Plain American English. Never the owner's real name.
