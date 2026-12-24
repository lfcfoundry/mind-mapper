# Mind Mapper visual design standard

**Status: mandatory, repository-wide.** This is the single authoritative visual-design reference for all Mind Mapper work, including Codex and Claude Code. It covers the current editor and future controls, dialogs, formatting, relationship views, file workflows, and visual exports. Architecture and feature plans do not override it. Changes to this standard must be explicit, justified, and reviewed across affected surfaces; a component must not silently establish an alternative design language.

## Basis and intent

The primary reference is Prezlab's [What We Can Learn From The Economist About Data Visualization](https://prezlab.com/what-we-can-learn-from-the-economist-about-data-visualization/) (May 5, 2024; reviewed for this standard). We adopt its emphasis on simple presentation, choosing a form that fits the message, guiding attention through purposeful emphasis, integrating labels with visuals, and consistent treatment across media. Mind Mapper applies those principles to an interactive knowledge workspace. The binding product rules below also incorporate the approved user requirements for red accents, accessibility, and direct editing. No Economist logo, exact brand palette, graphics, or other publication assets are adopted. Chart-specific advice about axes does not justify distorting document geometry or relationships.

## Editorial clarity

Each visual element must explain document structure, content, state, or an available action. Make the map the primary surface; toolbars and help support the current task. Keep the content, primary actions, secondary controls, and supporting information recognizably distinct. Remove ornament and redundant instructions before reducing label legibility or hiding necessary controls. A denser map may require navigation or selective disclosure; shrinking every label is not an adequate readability strategy.

## Semantic color and emphasis

Use a predominantly neutral foundation. Palette values are implementation tokens, not separate visual rules in individual components. The current shared source is `src/js/browser/visual-tokens.js`; the build exposes these same roles to CSS, and Canvas imports them. New consumers must reuse the roles. Review contrast before changing values or adding roles.

| Role | Intended use |
|---|---|
| `canvas`, `surface`, `rootSurface` | Quiet neutral workspace, content/control surfaces, restrained root differentiation. |
| `ink`, `muted` | Primary readable text and secondary readable information. Muted must not mean unreadable. |
| `border`, `connector` | Visible object/control boundaries and hierarchy lines, subordinate to labels. |
| `accent`, `accentSurface` | Disciplined red emphasis for current selection, keyboard focus, and the active editing task. Avoid red on every toolbar control. |
| `onAccent` | Text on an `accent` fill (for example the editor Save button). |
| `error` | Validation/error text, always accompanied by an explicit message. Errors and selection may share the red family but must differ through text, geometry, or pattern. |

Color must never be the only state signal. Branch colors are allowed only as the fixed six-color list `BRANCH_COLORS` in `src/js/browser/visual-tokens.js` (separate light and dark lists), assigned by top-level branch order and always accompanied by the branch number: a numbered badge on the top-level topic on Canvas and a "1 ·" prefix plus accessible name ("Branch 1: …") in the outline. Each color is held to 3:1 against canvas and surfaces by a Node test. Avoid any other arbitrary branch colors, decorative gradients, and gratuitous semantic colors. (Branch colors added 2026-12-17 by the owner's decision.) Future semantic states require a documented purpose and an accompanying label or symbol. Meaning must remain understandable in monochrome and under color-vision differences.

## Light and dark theme

Mind Mapper offers a light and a dark theme with the same semantic roles. The dark values live beside the light ones in `src/js/browser/visual-tokens.js` (`DARK_TOKENS`) and a Node test holds them to the same contrast targets (4.5:1 for text, 3:1 for boundaries, connectors and the accent). The theme follows the system setting until the user chooses with the labeled **Dark mode / Light mode** button (state exposed with `aria-pressed`); the choice is remembered in browser storage when available. Both themes keep the neutral foundation and the red accent, so selection, focus, editing and error remain distinct by geometry and text as well as color. Canvas and HTML read the same roles for the active theme. Added 2026-12-17.

## Typography and density

Use a legible local sans-serif stack and a small, consistent hierarchy. Primary node labels are the main reading content; preserve their wrapping, contrast, and spacing. Use a modest heading hierarchy for application/section titles, ordinary control text, and quieter but legible supporting text. Future relationship labels must sit close to their connectors and remain distinguishable from node labels through placement and hierarchy. Never imply document hierarchy with font size alone.

Measure and draw text using the same font and spacing assumptions. A weight or font change that alters metrics must invalidate measurements before layout. Do not clip long labels, reduce font size to force a fit, or discard content for decoration. Zoomed overview text may become small; provide reset/zoom and the readable HTML outline. Support browser text enlargement and verify that controls and editor actions remain reachable.

## Spacing and geometry

Use a compact spacing scale consistently for control groups, text padding, and section separation; sizes may adapt to viewport and input method. Prefer clean rectangles, thin meaningful rules, and modest control corners. On phones the toolbar may collapse secondary actions (Layout, Delete branch, Undo, Redo, Dark mode) into one labeled **More** menu; every action stays reachable in two taps with native keyboard behavior. A new empty map shows one dismissing-by-use welcome card placed clear of the center topic; keyboard shortcuts are listed in the footer and in button tooltips. New topics may fade and grow in over about 0.18 seconds, which is state-related motion, and this is skipped when the system asks for reduced motion. Corners stay modest: about 8 CSS pixels on topics and 6 to 10 on controls. Primary connectors may be smooth curves (straight spokes in the radial layout); the curve is drawing only and never changes layout or relationships. Zoom and view controls may float in one small labeled bar below the map surface, never over topics. Avoid nested rounded cards, decorative icons, gratuitous shadows, and motion unrelated to state. Preserve stable node geometry when selection/focus changes. Layout engines determine positions; visual state must not rewrite document or layout data.

Touch controls should generally provide about 44 CSS pixels of usable target height with adequate separation. This is a starting convention, not a license to clip content or fix every dimension across devices. Narrow screens may wrap controls and move the outline below the map. Keep label editing and Save/Cancel usable with the software keyboard and at text enlargement.

## Nodes and relationships

Ordinary nodes use readable text, a neutral surface, and visible boundaries. Root nodes combine restrained neutral surface differentiation with a heavier structural boundary; accessible navigation must identify the root as such. All five layouts use the same node and state conventions. Layout choice must not introduce an unrelated palette or new document meaning.

Primary connectors are neutral and less prominent than text, with clear endpoint attachment. The root and HTML hierarchy establish parent ownership; layout orientation alone is not a relationship label. Future cross-links must be distinguishable from primary hierarchy connectors and directly labeled near their paths. Directional semantics must be explicit when rendered, and arrow appearance must not redefine stored semantic direction. Use legends only when direct labeling is impractical; place them near the relevant content. Labels must not collide silently or misrepresent hierarchy.

## Interaction states across Canvas and HTML

| State | Required non-color signal and consistency rule |
|---|---|
| Rest/root | Normal boundary versus heavier root boundary; neutral hierarchy treatment, with root identified in accessible text. |
| Selection | Additional solid frame/weight on Canvas; persistent boundary emphasis and selected state in the HTML outline. Selection does not change node size. |
| Keyboard focus | Clearly visible outline with separation from the object, distinct from selection; never clipped by map overflow. Preserve native high-contrast focus behavior where necessary. |
| Editing | Dashed inset frame plus labeled inline editor with explicit Save/Cancel; distinguish it from ordinary selection. |
| Hover/press | Modest neutral background/underline or control feedback; must not be mistaken for persistent selection. Essential actions must also work without hover. |
| Error | Readable message close to the failed input, associated accessibly and marked invalid; color is supplementary. |
| Disabled | Native disabled semantics and visibly unavailable control treatment; do not present disabled actions as ready to execute. |

Keep toolbar, menu, dialog, confirmation, keyboard, and touch feedback consistent with these conventions. Native browser/OS controls and `window.confirm` retain platform styling for now: preserve their text, confirmation, and keyboard behavior, document this platform-managed exception, and verify them on target devices. A custom dialog is a separate accessible-interface task, not a reason to remove confirmation. Owner-approved exception (pending the owner's tap, 2026.12.18): deleting a branch of 20 topics or fewer skips the confirmation and shows an Undo note instead (a labeled Undo button for 10 seconds, announced to screen readers, with Ctrl+Z also working); larger branches still ask first.

## Accessibility requirements

Target at least 4.5:1 contrast for normal text and 3:1 for large text and meaningful control boundaries, state indicators, connectors, and focus against adjacent surfaces. Do not treat passing token calculations as proof of rendered browser accessibility. Check actual states, thin lines, zoom, DPR, text enlargement, and forced-color behavior. Important labels and controls must remain usable at realistic mobile and desktop sizes.

The HTML outline must communicate the same node hierarchy, order, root, and selection as Canvas, including paged content. Expose state through accessible roles/attributes and explicit error text. Preserve visible keyboard focus, ordinary input shortcuts, a usable pointer-free editing path, and normal page scrolling outside the map. Verify with keyboard and assistive technology; screenshots and Node tests alone cannot establish this.

## Acceptable and unacceptable examples

- Acceptable: neutral map with one selected node framed in red and an equivalent bold/bordered selected outline item. Unacceptable: selection indicated only by a subtle blue-to-red fill change.
- Acceptable: editing shown by a dashed frame and a named textarea with Save/Cancel. Unacceptable: replacing the selection color with another arbitrary hue and no other cue.
- Acceptable: a heavier root boundary and readable neutral fill in every layout. Unacceptable: a glowing oversized root card or a different theme for radial view.
- Acceptable: one bottom-centered view bar with text labels, outside the map area. Unacceptable: a floating tool bar that covers topics.
- Acceptable: concise text buttons, restrained spacing, nearby relationship labels. Unacceptable: unlabeled decorative icons, rainbow connectors, gradients, and floating shadows that compete with content.
- Acceptable: future visual exports reuse semantic typography, node, connector, and label conventions while omitting transient editor selection unless explicitly requested. Unacceptable: exports silently invent another palette or change relationship meaning.

## Thinking-studio screens (0.5.0 amendment, awaiting owner approval)

0.5.0 adds kinds, typed links and three screens. Every rule above still applies; these are the additions. Evidence: `test/picture/*/studio-*.png` and `phone-studio-claims.png` in all three test browsers, light and dark.

- **View tabs.** One row of text tabs (Map, Claims, Sources, Open questions) directly under the tool bar, not floating. The active tab is bold with an accent underline and `aria-pressed="true"`; the underline is never the only cue.
- **Kind tags.** A topic that is a claim, question or source carries its kind as text: a small bordered chip reading CLAIM, QUESTION or SOURCE on the top edge of the topic on Canvas, and the words "Claim · ", "Question · ", "Source · " before its label in the outline (also in its accessible name). Ideas carry no tag, so a plain mind map looks exactly as before. Kind never changes the node's size, fill or branch color.
- **Typed links.** Supports, contradicts, causes and related links are drawn as thin neutral dashed curves, visibly different from the solid colored hierarchy lines, each with its type word written on a canvas-colored plate next to the path (plus ": label" when the user wrote one). Directed types end in a small filled arrowhead; related has none. Dash pattern differs by type so the pattern and the word agree. No link is distinguished by color alone.
- **Topic details panel.** Below the outline: Kind, Status, Note, Link and Quick add as labeled native controls (select, text input, textarea, buttons). Linking is two labeled steps ("Link to…", then "Link here" on the other topic; Escape cancels) so it works without dragging or hover.
- **Claims, Sources and Open questions screens.** Plain HTML on the neutral canvas, bordered surface panels with the same corner and spacing scale as the rest, headings of two sizes, kind chips as text, and every listed topic a text button that shows it in the map. Claims puts "Supports" and "Contradicts" in two side-by-side panels (stacked on phones). No decoration, no colored fills for meaning.
- **Not covered by this amendment or tested in the cloud:** screen readers, forced colors, text enlargement and real phones. Cross-link label collisions with hierarchy lines are possible in dense maps; later work may add label placement.

## Text-first look (0.19.0 amendment, chosen by the owner 12.18)

The owner chose the "Text first" look over Soft cards and today's look. It changes how topics and chrome are drawn; every rule above still applies except where this section says otherwise.

- **Topics.** An ordinary topic keeps a thin neutral frame (the `border` role, 1px, still at least 3:1 against the canvas), gains a very faint tint of its branch color (5% in the light theme, 10% in dark; text contrast stays above 4.5:1) and a 2.5px underline in its branch color. Topics under a branch always show the branch number on the top-level topic. Corners are 6px at most.
- **Center topic.** A `surface` pill with `ink` text inside a 6px ring split into one stretch per branch, in the branch colors (six at most; `ink` when there are none). It is still the largest words on the map and still named as root in the outline and accessible text. The selection outline sits outside the ring with a clear gap, and in the downward layout there is extra room under the center so neither crowds the first topic. (Owner picked this look 2026-12-24.)
- **Connectors.** Branch-colored, 1.75px, round ends. Cross-links are unchanged.
- **Toolbar and tabs.** Flat: no card or border around the tool bar, plain text buttons with modest 4px corners. Add child is underlined in the `accent` role (the single accent mark in the bar); the active tab keeps the bold text and accent underline from the thinking-studio amendment. The header drops the small LFCFOUNDRY line.
- **Selection, editing, focus, error** states are unchanged (accent frame, dashed editing frame, focus outline).
- **Not covered or tested in the cloud:** real phones, screen readers, forced colors and text enlargement.

## Idea bar and Downward layout (0.26.0 and 0.27.0 amendment, chosen by the owner 2026.12.23)

- **Idea bar.** A labeled text box with Add and Stuck? buttons sits below the map surface on phones. On computers it floats over the bottom of the map (owner's decision), the one exception to "never over topics"; Fit and new ideas center the map in the space above it, and the view bar stays under it. The question it asks is plain text above the box; after a long pause the Stuck? button only gains an accent outline, and nothing pops up. Starting angles are labeled buttons shown while the center is selected.
- **Downward layout.** Topics read top to bottom. A run of single topics stays in one column; it steps right under the center and where it forks, joined by rounded elbow connectors in the branch color.
- **Layout changes** glide for about half a second, connectors softening while topics travel; none of it happens when the system asks for reduced motion.
- **Welcome card.** Hidden once the map is named; it offers only Paste a list and Open a file, since the idea bar replaces Add first topic.

## Required review checklist

- [ ] Consult this standard before changing visual work; identify the affected Canvas, HTML, responsive, and future-export surfaces.
- [ ] Every added element has a content, structure, state, or action purpose; map content remains primary.
- [ ] Reuse semantic tokens; justify any new role and check contrast against all adjacent surfaces.
- [ ] Root, selection, focus, editing, and errors remain distinct without relying only on color.
- [ ] Font metrics, wrapping, node padding, geometry, and connectors agree across all affected layouts.
- [ ] HTML hierarchy/selection/root and visual state agree, including outline pagination.
- [ ] Controls, editor actions, keyboard focus, touch targets, and text enlargement are usable at narrow and wide sizes.
- [ ] Keep confirmation and error handling intact (except the approved Undo-note delete for branches of 20 topics or fewer); disclose platform-controlled styling.
- [ ] Report compliance findings and actual verification evidence, naming untested visual/device/accessibility behavior.
- [ ] Preserve the model/command/layout boundaries, single-file offline build, dependencies policy, and existing work.

If a feature request appears to conflict with this standard, explain the conflict and propose a compliant approach before silently diverging. Automated tests support this checklist; they do not replace visual/device review or turn an unverified build into a release-ready product.

## Hand placement, more layouts, movable bar and list preview (0.28.0 amendment, asked for by the owner 2026.12.23)

- A hand-placed topic stays where it is let go (no snapping, no forced gaps). It carries its branch, has a small ringed dot, and can be tidied one at a time or all at once. A label says before release whether a drop will join or only place.
- Both sides, Columns and Timeline use the same topic cards and branch colors. Columns and Timeline use straight connectors with right angles.
- On computers the typing bar may be moved or hidden; the browser remembers it. On phones it stays under the map.
- Paste a list shows the resulting levels beside the text before anything is added.
- 0.28.1: on phones the page header, welcome card and zoom controls (except Fit map) are not shown, so the map and the typing box fill the screen. The desktop bar has a small drag handle and no title row.
- 0.33.0: picked topics carry an accent ring (not part of pictures); "Pick several" sits beside Fit map.
- 0.34.0 (owner asked for a more important-looking center card): the center topic is 20px bold, centered, with 18px corners, an outer ink ring and one soft shadow. A line picks the shape that crosses the fewest lines and draws a small bridge where it still crosses. Lines between like edges are squared brackets in their own lanes, and their words read upward along the long side.
- 0.34.0: lines are S-curves between facing edges or arcs out and back between like edges, each with its own place along the edge; a line routes by corners only when no smooth curve is clear. Words carry a ring of the canvas color instead of a box; dotted uses round dots.
- 0.32.0: typed and dotted lines route around topics with rounded bends; plain dotted lines carry no word; per-line or map-wide words, style, thickness and palette color. This replaces the 0.31.0 side loop.
- 0.31.0: a drop on a topic moves the dragged topic under it; a short note offers Undo or a dotted line instead; a dotted line between stacked topics loops to the side. The idea bar gains "New chain" and one quiet line at a long pause.
- 0.29.1: the LFCP table choice is out of the Export dialog for now. The dialog gains "Just what's on screen", for pictures only; it matches the screen without the selection ring or buttons.
- 0.29.0: an Export button in the tool bar opens one dialog with Copy as list first. Export Canvas moved there from the File menu.
- 0.36.0 (owner picked "color ring" 2026-12-24): replaces the 0.34.0 black card, outer ink ring and shadow described above.
- 0.37.0 (owner asked 2026-12-24): the app logo is the center topic's ring in three branch colors, on the browser tab and beside the title. It is the one approved decorative mark.
