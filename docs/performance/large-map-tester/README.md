# Large map tester

Tests a built Mind Mapper page on a real device with maps of 1,000 to 100,000 topics: open time, longest freeze, drag FPS, zoom FPS, add-a-topic time. Results download as a .md file.

Build: `node scripts/build.mjs`, then `sh docs/performance/large-map-tester/make-large-map-tester.sh dist/mind-mapper.html <output folder>`. The output is the real app with a floating card; the file name carries a tester version (Detroit date and time). Open it from disk, tap Run the test, tap Download results. The app source is not changed.

Numbers compare one device with itself. Speed claims need the three pinned test browsers (see CLAUDE.md and docs/planning); cloud numbers are checks only.
