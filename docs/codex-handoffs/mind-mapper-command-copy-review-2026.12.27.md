# Claude handoff: measure Mind Mapper command-copy cost

**Requested by the owner.** Please benchmark this source-based performance candidate and, if material, prepare a focused optimization on a Claude branch with regression coverage. This handoff contains no product-code changes.

## Review basis

- Repository: `lfcfoundry/mind-mapper`.
- Source baseline: `origin/main` at `a2faa8b2f2429789f233e031c4820284f91ce76f` (fetched 2026-12-27).
- Static review only. No benchmark, browser run, or tests were performed for this finding.

## P2 candidate — Every public command clones all nodes and relationships

`executePublicCommand` validates the incoming document and command, then unconditionally calls `cloneDocument(document)` before dispatching the operation (`src/js/commands/commands.js:190-199`). The clone maps every node and relationship (`:25-48`). The schema allows 100,000 nodes and 500,000 relationships (`src/js/model/schema.js:9-16`). A small edit such as renaming one node therefore pays at least O(nodes + relationships) allocation/copy cost before the command can return. This is a source-based performance candidate, not a measured regression.

The command design intentionally produces a separate candidate and protects callers from mutation; `docs/planning/COMMAND-SYSTEM.md` also documents command-history and undo/redo isolation. Preserve those semantics. Inspect the public command wrappers and history path when measuring, since they may add additional copies.

## Benchmark and optimization direction

Use representative documents at small, medium, and near-limit sizes, with both sparse and relationship-heavy graphs. Measure rename, move, add, delete, undo, and redo latency plus allocation/peak memory in the supported browser workflow. Include a failure/no-op command to determine whether it also pays the copy cost.

If the cost is significant, compare a targeted candidate update or copy-on-write strategy against the current implementation. Do not mutate the caller's document, weaken input/candidate validation, alter serialized output, or change undo/redo behavior. Keep the smallest implementation that provides a measured gain.

## Validation expectations

- Add regression coverage for caller immutability, failed-command atomicity, exact undo/redo, and large-document results.
- Record baseline and candidate browser/version, graph dimensions, operation counts, latency distributions, and memory method.
- Follow `CLAUDE.md` and `docs/performance/HANDOFF-big-map-performance.md` for browser and picture gates if rendering or visible behavior changes. A command-layer-only change should still run the focused command/history suite.
- Report whether the optimization met the project's existing performance gates; do not claim a win from source complexity alone.
