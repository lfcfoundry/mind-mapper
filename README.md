# LFCFoundry Mind Mapper

An offline-first, single-file browser application for creating and organizing structured mind maps. The planned product centers on a rooted hierarchy with optional cross-links and direct visual editing.

## Development status

The browser application provides an editable Canvas mind map with inline labels, child creation, confirmed subtree deletion, undo/redo, five layout views, pan/zoom, a paged HTML outline, browser autosave, and JSON file open/save. Autosave uses browser storage and is best-effort; use **File → Save file** for a portable copy. Storage restrictions, quota failures, and browser file-picker behavior can limit recovery.

Mind Mapper is one local file: open **dist/mind-mapper.html** straight from your device after building it. There is no public website for it, and it needs no server or network. Tap/click a topic, use **Edit label** (or double-click), and choose **Add child** to grow the map. **Fit map** shows the complete structure; on large maps its labels are reduced. Select a topic and use **Read** to center it at 100% for full-size text, then pan or navigate the outline to keep reading. The detailed controls, architecture, and verification limits are in [Browser editor](docs/planning/BROWSER-EDITOR.md). The automated Node suite and single-file build checks pass; see that document for browser qualification coverage and remaining manual checks.

The look (2026-12-17) was shaped by a study of public pages of other mind map and whiteboard apps; we took general patterns only, never artwork or exact looks: the contextual-tool and floating view-bar idea from [Whimsical](https://whimsical.com/mind-maps) and [tldraw](https://www.tldraw.com/), rounded smooth-curve branches from [MindMeister](https://www.mindmeister.com/) and [Xmind](https://xmind.com/), the near-empty header of [Excalidraw](https://excalidraw.com/), the numbered, colored branches seen in MindMeister and Xmind, a first-run welcome card in the spirit of Excalidraw's empty-canvas hints, and the dark theme that whiteboards such as tldraw offer. Details: the findings file in the project notes.

All visual changes must comply with the shared [visual design standard](docs/planning/VISUAL-DESIGN-STANDARD.md). Codex and Claude Code use the same mandatory reference through the repository's root instruction files. Current visual consistency has been reviewed in source and supported by automated checks; actual visual/device acceptance remains pending.

## Build and test

Requires Node.js 20 or newer. There are no runtime or development package dependencies to install.

- Build: **npm run build**
- Test: **npm test**
- Run both checks: **npm run check**

The generated, self-contained HTML file is **dist/mind-mapper.html**. The **dist/** directory is a generated artifact and is ignored by Git. The file is intended to run offline without external scripts, stylesheets, fonts, or services.

The application source is modular under **src/**; edit those files rather than the generated HTML.

## Portable browser qualification

From this repository root run `npm test`, `npm run build`, then `node scripts/prepare-qualification.mjs`. The unchanged application artifact is copied into the new ignored folder `dist/qualification-handoff/`, with a start guide, manual checklist/results template, authoritative visual standard, and SHA-256 manifest. Transfer only that folder to a tester; do not transfer the entire development output directory. No application source or extra runtime is needed to open its HTML in an existing browser.

See [portable handoff instructions](docs/qualification/START-HERE.md). Existing destinations are preserved: choose a fresh `dist/` folder for another package. Packaging and automated checks do not establish browser/device, visual, accessibility, or offline qualification; those require recorded observations.
