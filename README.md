# LFCFoundry Mind Mapper

An offline, single-file mind map editor for your browser. Your maps stay on your device.

## What it is and how it works

Mind Mapper turns ideas into a rooted map you can edit directly. Tap or click a topic to select it, **Edit label** (or double-click) to rename it, and **Add child** to grow the map. You get:

- **Five layout views**, pan and zoom, and **Fit map** to see the whole structure.
- **Read** to center a topic at full size, and a paged HTML outline.
- **Undo and redo**, confirmed subtree deletion, and browser autosave.
- **File open and save** as JSON. Use **File, Save file** for a portable copy: autosave is best-effort and browser storage can be restricted.

It is one local file, `dist/mind-mapper.html`, built from this repository. It needs no server, network, or install. You can also open it on the web at [Mind Mapper](https://lfcfoundry.github.io/mind-mapper/play/), or download the file from the [latest release](https://github.com/lfcfoundry/mind-mapper/releases/latest). Your maps still stay on your device. The web page keeps its own saved maps: bring one over from a downloaded copy with Save file, then Open.

## Why it exists

Many mind mapping tools want an account, a subscription or an upload. Mind Mapper is for people who want to think on a map without any of that: one file, offline, with the data staying with you.

Status: in development. The automated Node suite and single-file build checks pass; actual visual, device, accessibility and offline qualification still need recorded manual checks (see [Browser editor](docs/planning/BROWSER-EDITOR.md)).

## Credits and design

The look (2026-12-17) came from a study of public pages of other mind map and whiteboard apps. We took general patterns only, never artwork or exact looks: the contextual-tool and floating view-bar idea from [Whimsical](https://whimsical.com/mind-maps) and [tldraw](https://www.tldraw.com/), rounded smooth-curve branches from [MindMeister](https://www.mindmeister.com/) and [Xmind](https://xmind.com/), the near-empty header of [Excalidraw](https://excalidraw.com/), numbered colored branches seen in MindMeister and Xmind, a first-run welcome card in the spirit of Excalidraw's empty-canvas hints, and the dark theme that whiteboards such as tldraw offer.

All visual changes must comply with the shared [visual design standard](docs/planning/VISUAL-DESIGN-STANDARD.md). Codex and Claude Code use it through the repository's root instruction files.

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
