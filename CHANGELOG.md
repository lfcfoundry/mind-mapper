# Changelog

## 0.37.8 (2026.12.31)
- Fixed: clicking or tapping a topic works again. Since 0.37.6 a click did not finish, so the next mouse movement could drag a topic by itself.
- Faster: on a big map, moving many topics at once, turning that move into dotted lines, or pasting a long list no longer freezes the page. Moving 100 of 10,000 topics takes under 0.1 seconds instead of almost 2.

## 0.37.7 (2026.12.31)
- Fixed: on very big maps, an edit made just before you leave the page is kept.

## 0.37.6 (2026.12.31)
- Fixed: if the browser cannot open its storage, Mind Mapper says so and leaves your saved map untouched.
- Fixed: an edit marked autosaved is still there after the browser crashes.

## 0.37.5 (2026.12.25)
- Faster: dragging topics you have placed by hand on a big map now takes 20% to 60% less time.

## 0.37.4 (2026.12.24)
- Fixed: when the browser cannot store a save anywhere, the older saved copy of your map is now kept.

## 0.37.3 (2026.12.24)
- Messages now use American spelling, for example "canceled".

## 0.37.2 (2026.12.24)
- New: Mind Mapper opens as a web page, and each release carries the app file to download.

## 0.37.1 (2026.12.24)
- Fixed: three ways a map saved in the browser could be lost: tapping while a very big map was still loading, an old leftover copy opening instead of the big map, and an unreadable saved copy being written over.

## 0.37.0 (2026.12.24)
- New: Mind Mapper has a logo, the center topic's color ring, on the browser tab and beside the name.

## 0.36.0 (2026.12.24)
- New look: the center topic is a light pill circled by your branch colors, with more room under it.

## 0.35.0 (2026.12.24)
- Better: big maps drag and zoom much more smoothly, drawn sharp and complete on every frame.
- New: map files up to 12 MB can be opened (was 5 MB). The higher limit comes from Codex.

## 0.34.0 (2026.12.23)
- Better: dotted lines are smooth curves with their own place on each topic, so they no longer pile into one line.
- Better: words on a line sit on a clear plate, on their own line and away from the others.
- New: long dashes, a very thick line, round dots and clearer words on lines.
- New: lines cross less and hop over lines they are not joined to.
- Better: the center topic is bigger and bolder, with its own ring.
- Fixed: Fit map and whole-map pictures no longer cut off lines.

## 0.33.0 (2026.12.23)
- New: pick several topics (Shift-click, Shift-drag a box, or "Pick several") and move or drop them together.

## 0.32.1 (2026.12.23)
- Fixed: with the map open in two tabs, one could write over the other. The second tab now says it is open elsewhere and waits.

## 0.32.0 (2026.12.23)
- Better: dotted lines go around topics instead of through or under them.
- Changed: a plain dotted line no longer says "related".
- New: tap a line to give it words, a style, thickness and color, for one line or every dotted line on the map.

## 0.31.0 (2026.12.23)
- Better: drop a topic anywhere on another to move it there, then keep it or switch to a dotted line with one tap.
- Better: a dotted line between topics stacked one above the other loops out to the side, so you can see it.

## 0.30.0 (2026.12.23)
- Better: "Stuck?" first turns your own idea around, then takes you to another branch.
- New: a "New chain" button starts a fresh run of ideas from the center while you type.
- New: one quiet line of encouragement at your first long pause, with a way to turn it off.

## 0.29.1 (2026.12.23)
- New: "Just what's on screen" for PNG and SVG pictures, at the zoom and position you see.
- Removed for now: the LFCP table export. The app file is much smaller. The other exports stay.

## 0.29.0 (2026.12.23)
- New: an Export button. Copy the map or one branch as an indented list, or save it as text, PNG, SVG, JSON, LFCP or Canvas.
- Better: a list copied from Mind Mapper pastes back exactly as it was.

## 0.28.1 (2026.12.23)
- Better: on phones the first screen is the map and one place to type; menus take one row.
- New: placed spots are saved in map files. Older versions open those files and keep the spots.
- Better: a note says when the map on screen is the one this browser saved.

## 0.28.0 (2026.12.23)
- New: drag a topic to open space and it stays there.
- New layouts: Both sides, Columns and Timeline.
- Better: pasted lists understand numbering, paths, "Food: apples, pears" and a mark you choose, with a preview and Indent and Outdent.
- Better: on computers the typing bar can be moved or hidden.

## 0.27.0 (2026.12.23)
- Better: on computers the typing bar floats over the map, and switching layouts now glides smoothly while the lines soften and reform.

## 0.26.0 (2026.12.23)
- New: a typing bar under the map. Type, press Enter and the idea joins the one before it; tap a topic to fork from there. A Stuck? button asks one short question in your own words, starting angles are offered at the center, and a new Downward layout keeps a phone map readable.

## 0.24.0 (2026.12.18)
- New: the empty Claims, Sources and Open questions tabs have a Show the map button, so they are no longer a dead end.

## 0.23.0 (2026.12.18)
- New: Fit to screen, Reset view and Read selected glide the map into place instead of jumping.

## 0.22.0 (2026.12.18)
- New: double-click on empty space adds a topic beside the last one you made (same parent), ready to type; with none yet it becomes a child of the center.

## 0.21.0 (2026.12.18)
- Better: a touchpad pinch now zooms about three times faster per movement; mouse wheel zoom is unchanged.

## 0.20.0 (2026.12.18)
- New: the welcome card offers Paste a list and Open a file next to Add first topic, so lists and files are findable on the first screen. On a phone it shows a touch hint (tap Add first topic, then Next idea) instead of keyboard keys. The branch number circles shrink when the map is zoomed out, so they stop covering small topics.

## 0.19.0 (2026.12.18)
- New look, "Text first": topics are text with a thin frame, a faint branch tint and a colored underline; the center topic is a solid dark block; connectors are thinner with round ends; the tool bar and tabs are flat and quiet, with Add child underlined in red. Light and dark themes. Chosen by the owner from three looks.

## 0.18.0 (2026.12.18)
- Fixed: big maps now autosave. The automatic copy also goes to the browser's large database, so maps of 40,000 topics or more (the small box failed near 35,000) come back after closing and reopening the tab. If nothing can store the map, the note says to use Save file and closing the tab asks first. Checked at 50,000 topics, and at 40,000 topics with longer labels, in Chromium 156, Firefox 158 and WebKitGTK 2.54.5 (phones not tested).

## 0.17.0 (2026.12.18)
- New: a Paste a list button (on a phone it sits under More) opens a box where you paste or type a list; Add to map makes one topic per line under the selected topic. Ctrl+V now also works with nothing focused, and the help line under the map mentions it.

## 0.16.0 (2026.12.18)
- Fixed: zoom is smooth. The mouse wheel, touchpad and the + and - buttons ease to the new size over about a tenth of a second instead of jumping, and a Firefox mouse-wheel notch (which Firefox reports in lines, not pixels) now zooms about a third instead of almost nothing. Nothing eases if the device asks for reduced motion.

## 0.15.0 (2026.12.18)
- New: Topic details has Move under, a list of topics. Pick one and the selected topic moves to the end of that topic's branches (one Undo step). It works without dragging, so keyboard and small screens can move topics too.

## 0.14.0 (2026.12.18)
- New: while you drag a topic, holding it near the edge of the map slides the map that way, so a drop spot that is off screen can be reached without letting go.

## 0.13.0 (2026.12.18)
- New: paste a list. Copy an outline or bullet list from anywhere, select a topic and press Ctrl+V: each line becomes a topic under it, and indented lines become sub-topics. Bullets and numbers are dropped, up to 500 lines, and one Undo takes the whole paste back.

## 0.12.1 (2026.12.18)
- Fixed: the Undo note sits a little higher so it never touches the view bar under it (checked at desktop and phone size).

## 0.12.0 (2026.12.18)
- Changed: deleting a branch of 20 topics or fewer no longer asks "are you sure". It deletes at once and shows a note with an Undo button for 10 seconds (Ctrl+Z works too). Bigger branches still ask first. Needs the owner's approval because it changes the visual design standard's "keep confirmation" line (the standard is updated in the same change).

## 0.11.0 (2026.12.18)
- New: topics glide. When the map re-arranges (a move, a fold, a new or deleted topic, a layout change), topics and their lines slide to the new place in 0.2 seconds instead of jumping. Only maps up to 400 topics glide, and nothing glides if the device asks for reduced motion.

## 0.10.0 (2026.12.18)
- New: fold branches. Select a topic and press Space (on the map) to fold everything under it into a small "+N" mark beside the topic, where N is how many topics are hidden; press Space again, or tap the mark, to show them. Folded topics leave the outline and the arrow-key walk too. Adding under a folded topic, dropping a topic onto it, or finding a hidden topic opens it. Folding only changes the view: it is not saved in the file and is not part of Undo.

## 0.9.0 (2026.12.18)
- New: drag a topic to move it. Drag over the middle of another topic and a dashed box says "Add inside"; drag over the top or bottom edge and a line shows it will land before or after. Let go and it moves, with the whole branch; Ctrl+Z puts it back in one step. Escape cancels. Dragging empty space still pans, and the center topic cannot be picked up. On phones, press and hold a topic for a moment to pick it up; a quick swipe still pans.
- New: Alt + arrow keys move the selected topic: Up and Down reorder it, Left moves it out beside its parent, Right moves it under the topic above.
- Checked in Chromium 156, Firefox 158 and WebKitGTK 2.54.5 with real mouse drags (and a real touch press-and-hold in Chromium); not yet tried on a real phone or the owner's laptop.

## 0.8.0 (2026.12.18)
- New: keep typing. On the map, Tab adds a topic under the selected one and Enter adds the next one beside it; the new topic opens for typing at once. While typing a new topic, Enter saves and adds the next one, Tab saves and adds one under. Starting to type on a selected topic renames it. Escape on a new topic drops it. Escape, then Tab, leaves the map. Keys between ideas: about 3 before, 1 now.
- New: edit right on the topic. The box sits over the topic in its own font and size and grows as you type; Save and Cancel stay as small labeled buttons under the dashed frame. On phones the box docks above the keyboard with Next idea and Add under buttons.
- Messages such as "Select a parent node first" also show beside the view bar. The welcome card and shortcut list teach Tab and Enter.

## 0.7.0 (2026.12.18)
- New: File > Export Canvas saves the map as a JSON Canvas file (.canvas), the open format Obsidian and other canvas apps read. Every topic becomes a text card at its place on the map, colored by kind (claim, question, source); branches become plain lines and typed links become arrows with their words. Notes, status and quotes go into the card text. It is one-way: Save file still keeps everything. Cards that carry a note, status or quote are widened to 252 and made tall enough for their lines, and kept from overlapping. Written in short steps: the page's longest frozen moment is 4 to 6 ms at 10,000 topics and 5 to 6 ms at 50,000 in Chromium 156, Firefox 158 and WebKitGTK 2.54.5 (one exception: WebKitGTK on a wide 50,000-topic map, 20 ms and noisy); the export takes 30 to 38 ms at 10,000 topics and 117 to 203 ms at 50,000. Not yet opened in Obsidian.

## 0.6.1 (2026.12.18)
- Faster to open big maps (50,000 topics, middle of 5 paired rounds, Chromium 156, Firefox 158, WebKitGTK 2.54.5): they open 29 to 57% sooner and the longest frozen moment is 22 to 68% shorter. At 10,000 topics Chromium and WebKitGTK open 28 to 42% sooner; Firefox is within noise (-5% and +4% over 13 paired rounds).
- How: the first zoomed-out picture of a big map is drawn by a background worker; the outline order, the file check, the version conversion, the typed-link drawing and the branch index are built in short steps. The saved file is unchanged. Pictures match the old drawing at 99.75 to 99.99% on big maps and 100.00% on all 15 standard pictures.
- Still not done: the longest frozen moment at 50,000 topics is 25 to 50 ms, not yet under 8 ms.

## 0.6.0 (2026.12.18)
- New: Focus button in the zoom bar. With it on, the selected topic, its parent, children and linked topics stay readable and every other topic shows as a bar; only the selected topic's links are drawn. Off by default.
- New: Find a topic box above the outline. Type words and pick a match to select it and show it on the map; it looks in labels, notes and kind words (type "claim" to list claims). Enter picks the first match, Escape clears.
- New: "Around this topic" in Topic details lists the selected topic's parent, children and linked topics as buttons; pressing one selects it and shows it on the map.
- Faster far out: when zoomed out below 20%, topic words (too small to read) are drawn as thin bars, and kind tags hide below 35% zoom like link words do. Zoomed in, nothing changes. Maps open 17 to 49% sooner when zoomed out in Chromium 156, Firefox 158 and WebKitGTK 2.54.5 (10,000 and 50,000 topics).
- The side panel has one more section, so every screen's side panel looks different; the Claims, Sources and Open questions screens are unchanged.

## 0.5.0 (2026.12.18)
- New: topics can be an Idea, Claim, Question or Source. The kind shows as a word on the map and in the outline.
- New: typed links (supports, contradicts, causes, related) are drawn on the map as dashed labeled curves, with an arrow when they point one way. Maps from older versions that already had links now show them.
- New: Topic details under the outline: kind, status, note, add or remove a link, and Quick add (type "+ text" for something that supports the selected topic, "- text" for an objection, "? text" for a question).
- New: Claims view (pick a claim and see what supports it and what contradicts it, one level down), Sources view (quotes with where they came from) and Open questions view (claims with no support, questions with no answer).
- Every change, including kinds, notes and quotes, undoes and redoes in one order. Maps with these features save as file version 2 and do not open in 0.3.0 or earlier.

## 0.4.0 (2026.12.17)
- New file version: a map is now saved as items joined by typed links (file version 2; same format name). Old maps open and convert automatically, and the note under the map says so. Saving writes the new version, so a 0.4.0 file does not open in 0.3.0 or earlier.
- The look and every action are unchanged. Kinds (claim, question, source), notes, statuses and the typed links supports, contradicts and causes are already kept in the file and survive editing; the screens that create them come in 0.5.0.
- Autosave moved to a new browser slot; a map autosaved by 0.3.0 is still found and used until you edit it.

## 0.3.0 (2026.12.17)
- Phone: the toolbar is now one row (File, Add child, Edit label, More) instead of three, so the map is much taller; Layout, Delete branch, Undo, Redo and Dark mode are under More.
- New: each top-level branch has its own color and number (a numbered badge on the map, "1 ·" in the outline), so color is never the only cue.
- New: an empty map shows a Start your map card with Add first topic; buttons show their shortcut; a Keyboard shortcuts list sits in the footer.
- New: new topics fade and grow in briefly (skipped when your system asks for reduced motion).
- Checked 2026.12.17 in Firefox 158.0, ungoogled Chromium 156.0.8078.79 and WebKitGTK 2.54.5 (not Safari): 61 of 61 browser checks pass in each. Picture baselines refreshed (8 states each in Firefox and Chromium, light and dark, phone and desktop, including the empty-map welcome). Not tested: real phones or tablets, screen readers, forced-colors mode, text enlargement.

## 0.2.0 (2026.12.17)
- New look: one quiet tool bar with grouped actions, rounded topics, smooth curved connectors, a lighter outline, and zoom controls in a small bar under the map so they never cover topics.
- New: a Dark mode / Light mode button; it follows your system setting until you choose, and remembers your choice.
- Checked 2026.12.17 in Firefox 158.0, ungoogled Chromium 156.0.8078.79 and WebKitGTK 2.54.5 (WebKitGTK is not Safari): 61 of 61 browser checks pass in each. Picture baselines were refreshed for the new look (six states in Firefox and Chromium). Not tested: real phones or tablets, screen readers, forced-colors mode, or text enlargement.

## 0.1.2 (2026.12.17)
- Fixed: autosave now says when a save is pending or failed, saves before the page closes or reloads, keeps working when browser storage is blocked, and a file that fails to open or a newer open no longer overwrites your edits.

## 0.1.1 (2026.11.22)
- Fixed: the circular layout no longer refuses maps with many topics under one center (for example 123, 140 or 500).
