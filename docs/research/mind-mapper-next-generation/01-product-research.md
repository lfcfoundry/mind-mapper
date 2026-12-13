# Mind Mapper: A Next-Generation Product Direction

**Research snapshot:** 2026-12-13

- **Purpose:** Product and architecture research for LFCFoundry Mind Mapper
- **Scope:** Research and design only. No repository files or GitHub state were changed.

## Executive summary

The next Mind Mapper should not try to win by being a larger tree editor, a generic infinite whiteboard, or an AI map generator. Those categories already have credible products. A more distinctive direction is a **local-first thinking studio for turning rough ideas and source material into inspectable, revisable knowledge**.

Its defining idea is to keep one durable set of concepts, claims, questions, evidence, and typed relationships, then let people see and work with that same material in several task-specific views: a quick branching map, a structured argument/evidence view, a searchable outline or table, and later a timeline or causal view. Users should be able to begin with informal notes and add structure only where it helps. AI, if present, should propose small, source-linked edits for review; it should never silently reorganize or certify a person's knowledge.

This direction combines three well-supported observations:

1. **Different maps represent different kinds of thought.** Mind maps encourage associative branching; concept maps make relationships explicit; argument maps distinguish claims from support and objections. They are complementary tools, not interchangeable skins.[Eppler 2006](https://doi.org/10.1057/palgrave.ivs.9500131), [Davies 2011](https://doi.org/10.1007/s10734-010-9387-6)
2. **A single node-link drawing is not a universal interface.** Overview, zoom, filtering, details, relationship, history, and extraction are distinct user tasks. A dense network view becomes difficult for topology tasks at surprisingly modest sizes in one controlled study, so visual abstraction and alternative views matter as much as faster drawing.[Shneiderman 1996](https://doi.org/10.1109/VL.1996.545307), [Lee et al. 2021](https://doi.org/10.1109/TVCG.2020.3030459)
3. **An AI-generated map is only useful if people can inspect and correct it.** Products now generate editable maps from prompts or source collections, but vendor feature descriptions do not establish accuracy or improved reasoning. Provenance, visible uncertainty, user control, and reversible changes should be product foundations, not optional decorations.[Amershi et al. 2019](https://doi.org/10.1145/3290605.3300233), [W3C PROV-O](https://www.w3.org/TR/prov-o/)

### Recommendation in one sentence

Build an **offline-first, source-aware visual reasoning workspace**: fast enough for unstructured brainstorming, expressive enough to distinguish “related,” “supports,” “contradicts,” “causes,” and “depends on,” and organized around stable objects that can be explored in multiple linked views.

### What not to do

- Do not make AI generation the product strategy. Several products already offer it, and feature presence is not evidence of trustworthy output.
- Do not put every feature into one giant graph canvas. Dense node-link drawings become cognitively expensive; large maps need filtering, search, local neighborhoods, summaries, and non-canvas representations.
- Do not require formal relation types while a person is still brainstorming. Structure should be progressive and optional.
- Do not promise that a browser app can reliably store arbitrarily large maps, run a capable LLM offline on every phone, or access native files identically across browsers.
- Do not preserve positions at all costs. Research on “mental map” preservation is mixed and task-dependent. Give users stable anchors and controlled reflow instead of worshipping coordinate stability.

## 1. Starting point: what exists today

### Repository and PR state

I inspected the isolated repository snapshot at `3c2072c234739a356ed85ccfdf883a8b25b2e03b`, based on main `f91e5278d4bdfa473f258fd2bf3ea0ca8f5eca32`. The checkout was clean. [PR #5](https://github.com/lfcfoundry/mind-mapper/pull/5), “Fix Mind Mapper autosave and file-open reliability,” was open, non-draft, and reported a clean merge state at that snapshot. GitHub reported no checks for the branch. This research does not change or make a recommendation about PR #5.

The product’s development history is short and incremental:

| Milestone | What changed | Evidence boundary |
|---|---|---|
| [PR #1](https://github.com/lfcfoundry/mind-mapper/pull/1), merged Nov. 8, 2026 | Added file open/save, browser autosave, diagnostics, phone adjustments, and large-map validation/layout fast paths. | Its description reports 5,000-topic warm A/B timing values, but the units and full run method are not in the PR description. Treat them as reported diagnostics, not an independently reproducible benchmark. |
| [PR #2](https://github.com/lfcfoundry/mind-mapper/pull/2), merged Nov. 22 | Fixed a radial-layout failure near a full ring using a small tolerance; added broad regression cases. | PR report says 2,297 maps had zero failures after the fix and existing successful layouts stayed identical. It did not measure speed. |
| [PR #3](https://github.com/lfcfoundry/mind-mapper/pull/3), merged Nov. 22 | Versioned the radial fix as 0.1.1. | Release metadata only. |
| [PR #4](https://github.com/lfcfoundry/mind-mapper/pull/4), merged Nov. 22 | Added automatic GitHub release creation on main version changes. | Delivery workflow, not an application capability. |
| [PR #5](https://github.com/lfcfoundry/mind-mapper/pull/5), open at review | Improves autosave status/flush, protects in-flight file opens, handles blocked localStorage and rejected reads; adds lifecycle regressions and updates docs. | Its branch qualification is documented as 137 Node checks and a 61-check browser harness in Chromium 156 and WebKitGTK 2.52.6. That is functional evidence for those environments, not broad release qualification. |

### Current model and user-visible behavior

The implemented v1 document is a JSON envelope with one root, flat node records (`id`, `parentId`, `order`, `label`), and a separate relationship array (`id`, `sourceId`, `targetId`, `direction`, `label`). The validator enforces a rooted, connected, acyclic parent tree and valid relationship endpoints. The schema allows 100,000 nodes and 500,000 relationships, but those are validation ceilings—not tested size promises. Only schema version 1 is accepted; unknown document fields and versions are rejected rather than migrated.[Schema](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/src/js/model/schema.js), [Document Model](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/docs/planning/DOCUMENT-MODEL.md)

The current interactive editor can create children, rename, delete subtrees, undo/redo, select and navigate, pan/zoom, and switch among four directional trees plus a radial layout. It draws with Canvas 2D and offers a paged semantic HTML outline. The data/command layer is more capable than the UI: reparent/reorder and relationship commands exist, but the browser editor does not yet expose those operations. Relationships are retained in the document but are not rendered or edited in the UI. A node is currently only a plain-text label; there are no rich bodies, attachments, source records, typed relation vocabularies, or view objects.[Controller](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/src/js/browser/controller.js), [Implementation Plan](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/docs/planning/IMPLEMENTATION-PLAN.md), [Browser Editor](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/docs/planning/BROWSER-EDITOR.md)

File open and download use native browser file input and a JSON download. The PR #5 candidate uses origin-scoped localStorage autosave after 400 ms and attempts to flush pending work when hidden/page-hidden. These writes are best-effort; undo history is not persistent, browser storage may be cleared or denied, and opening a map is limited to 5 MiB. The product remains a self-contained HTML application intended to work without runtime network requests. It does not yet have a multi-document library, durable version history, or collaboration.

### Large-map reality

The project has real large-document correctness tests in the model/layout layer (including deep and wide generated trees) and browser checks that load a 5,000-topic map. The current browser documentation records one Chromium open observation of 142 ms plus long tasks of 51 ms and 68 ms. This is a single run, not a repeatable performance result; it nevertheless confirms that “it opens” is not equivalent to “it remains responsive during interaction.” The browser editor still recomputes layouts synchronously, scans nodes for hit testing and outline preparation, and has not completed its proposed 10,000-node device qualification. The canvas culls offscreen node rectangles, but that alone does not remove whole-document layout, validation, indexing, outline, or edge work.

**Assessment:** a promising, carefully separated core with a basic editor and unusual attention to standalone delivery. It is too early to claim a next-generation product or robust large-map experience. The most important product-design decision is whether Mind Mapper is primarily an idea-tree tool, a long-lived knowledge system, or a reasoning/research environment. The current docs deliberately say “not unrestricted diagramming”; this research proposes testing a direction that broadens the semantics while retaining quick hierarchy as the easy entry mode.

## 2. What research says about “maps”

The word *map* covers several different cognitive tasks. Combining their features without explaining the semantics can make a tool harder to use rather than more powerful.

| Representation | What the links mean | Best fit | Main danger |
|---|---|---|---|
| Mind map | Often an associative branch or subtopic; the link may be implicit. | Brainstorming, planning an outline, quick recall. | A tree implies a single parent and can make cross-cutting ideas look like afterthoughts. |
| Concept map | A labeled proposition, such as “A influences B.” | Explaining how concepts relate; learning and knowledge construction. | Asking users to name every relationship slows capture; an incorrect label can create false precision. |
| Argument map | Support, objection, premise, question, evidence, conclusion. | Critical thinking, decisions, policy/research review. | Formal conventions take practice and can make exploratory thinking feel like a logic exam. |
| Knowledge graph | A typed relation between reusable entities; not necessarily a tree. | Accumulating connected concepts across topics and contexts. | Dense graphs are hard to read as a single drawing; schema, identity, and duplicate resolution become work. |
| Causal/system map | Influence, direction, positive/negative feedback, sometimes delay or magnitude. | Systems thinking and “what changes if this factor changes?” | A causal arrow can be mistaken for proof; feedback-loop analysis needs stronger semantics than a line. |
| Temporal/event map | Events, intervals, before/after, actors, and evolving states. | Histories, project evolution, incident analysis. | A timeline alone can hide cross-event causality and uncertainty. |
| Hypergraph/event representation | One relation can connect several participants or roles at once. | Events or propositions with multiple participants where pairwise edges lose meaning. | Harder to visualize and edit; not justified as the default representation. |

Eppler’s comparative paper describes mind maps, concept maps, conceptual diagrams, and visual metaphors as complementary formats. Davies distinguishes their language and purpose: loose association, explicit propositions, and argument inference are different. That distinction argues for **one model that can express optional semantics and multiple views**, rather than a single “universal map” with generic lines.[Eppler 2006](https://doi.org/10.1057/palgrave.ivs.9500131), [Davies 2011](https://doi.org/10.1007/s10734-010-9387-6)

There is evidence that concept mapping can support learning, but not a license to claim that any visual map improves every user’s thinking. Nesbit and Adesope’s 2006 meta-analysis extracted 67 effect sizes from 55 studies involving 5,818 participants; it found positive retention results across educational settings. The reviewed studies were about learning activities, often constructing or studying concept maps—not generic consumer software, knowledge management over years, or AI-generated diagrams. The effect varied by condition and the review itself noted heterogeneity.[Nesbit & Adesope 2006](https://doi.org/10.3102/00346543076003413)

### A view is a task tool, not just a layout

Shneiderman’s long-standing visualization framework asks for overview, zoom, filtering, detail on demand, relating, history, and extraction. Applied here, a user may need to find every claim sourced from a certain document, inspect one branch, compare alternative answers, and export a clean outline. A radial tree is only one answer to one of those tasks.[Shneiderman 1996](https://doi.org/10.1109/VL.1996.545307)

The limit is cognitive, not only computational. A controlled network-visualization study reported significant difficulty finding shortest paths in high-density node-link diagrams above 50 nodes and in low-density diagrams above 100 nodes. Those thresholds are specific to the study’s shortest-path task and graph construction; they are not a universal node limit. But a 5,000-node map cannot be made comprehensible simply by drawing faster.[Lee et al. 2021](https://doi.org/10.1109/TVCG.2020.3030459)

Node-link diagrams and adjacency matrices also trade off. Node-link views can make local paths and relationships legible; matrix-like views can support dense connectivity and attribute comparison. A 2020 study of multivariate networks found technique performance depends on task and that users learn the techniques at different rates. Therefore, Mind Mapper should create alternate views for specific tasks, not declare a single “best” visualization.[Nobre et al. 2020](https://doi.org/10.1145/3313831.3376381)

### Layout stability is a hypothesis to test

When adding one concept causes a whole graph to jump, users can lose their place. But keeping all coordinates fixed can create overlap and poor layouts. Research surveys find the benefit of mental-map preservation depends on task and graph; one review found no conclusive positive effect across the earlier experiments it assessed for undirected dynamic graphs, while later work found orientation benefits for particular tasks.[Archambault & Purchase 2013](https://doi.org/10.1016/j.ijhcs.2013.08.004)

Design implication: make **stable anchors, focused local re-layout, and reversible transitions** available, but let users choose reflow. Animate only when motion helps track what changed. Measure orientation and task performance; do not treat coordinate displacement as a proxy for usability.

## 3. Products and adjacent systems

The following table describes documented capabilities from current product documentation. Vendor documentation establishes that a feature is offered; it does not independently establish that the feature improves thinking, accuracy, or retention.

| Product | Documented strengths | Trade-off / opportunity for Mind Mapper |
|---|---|---|
| **XMind** | Focused mind mapping with multiple structures, an outline mode, and Pitch Mode for presenting a map. The outline is a useful example of moving between visual and linear structure.[XMind](https://xmind.app/mindmapping/) | A polished dedicated map workflow is a high bar. The reviewed page centers map presentation and organization; it does not document an evidence-provenance model. Mind Mapper can differentiate through inspectable sources and linked analytical views rather than competing on template count. |
| **Freeplane** | Open-source desktop mind mapping with advanced customization, formulas, scripts, attributes, and file ownership. Its documentation makes power-user capability explicit.[Freeplane feature rundown](https://docs.freeplane.org/attic/new-wiki-initiative/introduction-aka-many-unsorted-ideas-related-to-freeplane.html), [scripting documentation](https://docs.freeplane.org/scripting/Scripts_collection.html) | The project’s own documentation describes the UI as dated and feature-rich enough to overwhelm. Its statement that maps of 10,000+ nodes can perform well is a project claim, not independent qualification of this browser app. The opportunity is to preserve local control while making common workflows much simpler. |
| **Obsidian Canvas / JSON Canvas** | An infinite 2D workspace with text cards, existing notes, media, web pages, groups, nested canvases, and image export. Canvas files use the open JSON Canvas format and stay local in the user’s vault. Core documentation notes that text-only cards do not appear in backlinks until converted to files.[Canvas help](https://obsidian.md/help/Plugins/Canvas), [JSON Canvas announcement](https://obsidian.md/blog/json-canvas/) | Excellent portability and card composition; position is central to the board. JSON Canvas is a conservative open spatial-canvas format, not a complete semantic knowledge schema. Mind Mapper should learn from open files and explicit ownership, while adding typed meaning above the canvas layer. |
| **Heptabase** | A reusable card library distinct from whiteboards; the same card can be placed on more than one board. Cards can contain rich blocks and imported PDFs, media, and highlights; references and backlinks create a broader network.[Fundamental elements](https://wiki.heptabase.com/fundamental-elements) | This is a research/learning workspace with a larger card and sync ecosystem, not a small standalone HTML map. Mind Mapper can borrow reusable entities without inheriting a full PKM product’s scope. The reviewed docs do not establish independent learning-effect outcomes. |
| **TheBrain** | A long-lived associative “thought” network, notes and attachments, a central-neighborhood navigation model, and—in the 2026 Atlas release—a whole-network view with region/time coloring, lasso selection, and a timeline/timelapse.[TheBrain 15.0.663 release](https://app.thebrain.com/community/t/541-thebrain-15-0-663-atlas-collections-and-wormholes), [user guide](https://assets.thebrain.com/documents/TheBrain13/TheBrain13-User-Guide_v05.pdf) | Demonstrates that persistent knowledge can be navigated through local neighborhoods and time, not only by tree. It is a mature proprietary product and broader ecosystem, so its full feature surface is not an appropriate standalone-browser target. Atlas is documented as shipped; no independent usability evaluation was found in this review. |
| **Kumu** | Explicit elements, connections, loops, configurable fields, multiple maps/views, filters, focus, clustering, and causal/system-mapping conventions. It can pivot between map and table-oriented data management.[Architecture](https://docs.kumu.io/overview/kumus-architecture), [fields](https://docs.kumu.io/guides/fields), [first steps](https://docs.kumu.io/getting-started/first-steps) | Strong relational semantics and saved perspectives, but it asks users to define fields and is a hosted mapping platform with publishing/collaboration affordances. Borrow its data/view separation and filtering; keep Mind Mapper’s first-run experience simpler and local. |
| **Miro** | Collaborative whiteboard, dedicated mind-map shortcuts, broad workshop tools, and AI creation/editing of editable Mermaid-based maps/diagrams. Its documentation allows users to stop, refine, keep, retry, or discard generated work.[Mind-map help](https://help.miro.com/hc/en-us/articles/360017730753-Mind-map), [AI diagrams](https://help.miro.com/hc/en-us/articles/28782102127890-Miro-AI-with-Diagrams-and-mindmaps) | Breadth and collaboration are its strength; an infinite board can become a spatial document store. AI generation is a shipped capability, but product documentation does not prove output correctness. Mind Mapper should not compete on general-purpose board widgets or real-time team collaboration. |
| **NotebookLM / Gemini Notebook** | Generates interactive mind maps from uploaded source collections; selecting a branch can focus exploration on a subtopic. Google positions this as a way to understand source themes.[Google announcement](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-studying-help/) | This validates demand for source-to-map workflows as a product direction, not the accuracy or pedagogical efficacy of generated maps. It is a managed AI notebook, not offline-first single-file software. Mind Mapper’s opportunity is editable, portable source-linked knowledge where extraction is an explicit proposal. |
| **Compendium / IBIS-style issue mapping** | Issue-Based Information Systems distinguish questions, positions/ideas, and pro/con arguments. This gives a concrete model for decision dialogue rather than generic nodes and lines.[IBIS field guide](https://www.cognexus.org/IBIS_FieldguideVer12012010.pdf) | The structure can improve clarity for decisions and meetings but has a learning cost and is task-specific. Use it as a template/perspective, not the default ontology for every brainstorm. |

### Product lessons

1. **The durable asset is not necessarily a drawing.** Obsidian, Heptabase, and TheBrain separate (to different degrees) reusable information from a particular canvas or navigation view.
2. **Different users need different entry points.** XMind/Freeplane focus on structured maps; Miro on shared workshops; Kumu on relations and system data; NotebookLM on source interpretation. “Everything for everyone” would blur Mind Mapper’s proposition.
3. **Open local files are a differentiator, not a side feature.** JSON Canvas demonstrates the value of a documented, user-owned format. Mind Mapper should keep its own semantic format authoritative and provide import/export adapters rather than pretending a canvas interchange file is a full knowledge graph.
4. **AI is already a category feature.** Differentiation must come from evidence quality, data control, reversibility, and usefulness of suggestions—not having a prompt box.

## 4. Three distinct next-generation visions

These are product alternatives, not three workstreams to implement simultaneously.

### Vision A — Evidence Atlas

**For:** Researchers, students, analysts, journalists, technical writers, and anyone synthesizing documents around a question.

**Central idea:** Start with a question and source material; build a navigable map of concepts, claims, quotations, evidence, and unresolved points. A source quote is not just copied text: it links back to a source and passage. A claim can carry both support and contradiction without forcing one “answer” too early.

**How it works:** Drag in or select local text/Markdown/JSON sources; extract candidate claims and relationships; review a staging list; accept selected items into the map. Each claim can show its source snippets, competing evidence, author/status, and confidence notes. Views include the familiar tree, claim/evidence graph, source-to-claim table, and an unresolved-question list.

**Why it differs:** It treats provenance and argument as first-class while keeping brainstorming and maps. It answers “why is this here?” and “what supports this?”—questions most map drawings do not preserve.

**Challenges:** Source anchoring can break when files change; PDFs and images require substantial parsing/OCR; relation extraction can hallucinate; meticulous evidence structure costs time. Core must work without AI and without transmitting sources. Initial ingestion should be bounded to local text/Markdown and explicit copied passages.

**Why choose it:** A user can move from reading to synthesis to a traceable explanation without recreating the same information in notes, argument tools, and a presentation diagram.

### Vision B — Decision Garden / Causal Sandbox

**For:** Product teams, planners, policy groups, facilitators, and individuals working through a consequential choice or complex system.

**Central idea:** A map is a living set of options, assumptions, causal influences, dependencies, evidence, and time. Instead of a tree of “about this,” it captures “if this changes, what else might change?”

**How it works:** Start from a decision/question, add options and factors, label relations such as supports, opposes, depends on, causes, or constrains, and attach evidence and dates. A perspective can show an argument structure, dependency network, causal loop, timeline, or “unknowns first” view. Alternative scenarios are saved as branches for comparison rather than overwriting the main view.

**What is unconventional:** The product’s primary operation is *explore a decision state*, not continuously edit node coordinates. A user could move a “what if” slider or choose a proposed intervention and see only the relations/assumptions that the map explicitly records.

**Challenges:** Causal arrows can imply certainty that people do not have. No simulation should be inferred from a qualitative arrow; model parameters and evidence are required. Temporal and feedback-loop semantics are more demanding than generic maps. Collaboration may be useful but is out of scope for a fully local first release.

**Why choose it:** It helps a group see assumptions, dependencies, and missing evidence that a classic pro/con list or hierarchy may bury.

### Vision C — Personal Knowledge Landscape

**For:** Lifelong learners, writers, independent researchers, and people who accumulate connected ideas over months or years.

**Central idea:** Ideas are reusable cards/entities, not copies trapped under one parent. A person can place the same concept into a project board, learning map, and timeline while maintaining one identity and one set of backlinks.

**How it works:** Quick capture creates an inbox card; later the user tags, links, places it in a view, or connects it to a concept. Search and filters create saved perspectives (“recently changed,” “ideas without sources,” “items linked to this question”). A map can show a current local neighborhood; a timeline can show when ideas emerged; an outline can support writing.

**What is unconventional:** The map becomes a changing *landscape of attention*: relations, recency, source strength, and user-selected relevance can alter what is prominent without changing the underlying entities. The user can compare views without duplicating or “filing” every idea into one tree.

**Challenges:** This overlaps heavily with Obsidian, Heptabase, and TheBrain. It risks turning into an underpowered notes app, task manager, file browser, and graph all at once. Reuse, identity, duplicate merging, and portability are hard data problems, not cosmetic features.

**Why choose it:** Local, open, compact, browser-portable knowledge that does not require a cloud account or a fixed folder/tree worldview.

### Product choice

Choose **Vision A as the lead product story**, and borrow the reusable entities and saved views from Vision C. Keep Vision B’s relation vocabulary as an optional “decision” template. This provides a distinct purpose—source-aware thinking—without making the first screen a complex ontology editor. It also avoids promising the simulation capabilities that a causal model would require.

## 5. Proposed product direction

### Product vision

> **Mind Mapper is a private, portable place to turn ideas and sources into knowledge you can inspect, rearrange, and explain.** Start with a fast outline or branch map. Add explicit relationships, evidence, and alternative views when the work calls for them. The map remains yours as a standalone offline document; any AI is optional and proposes changes rather than taking control.

### Defining principles

1. **Start loose; add rigor progressively.** A user can add a child in one keystroke. Relation labels, evidence, source fragments, and uncertainty are available as needed, not mandatory ceremony.
2. **Meaning outlives geometry.** IDs, text, relations, and evidence are the document. Coordinates, zoom, folding, and layout are view state. One idea should not be duplicated merely to appear in two views.
3. **Use the right view for the task.** Tree for hierarchy, local graph for relationships, outline/table for reading and filtering, timeline for explicit time data, argument view for a decision. All views stay linked to the same entities.
4. **Keep evidence and interpretation distinct.** A quote/source record is not the same thing as a claim inferred from it; neither is the same thing as an AI suggestion.
5. **Make every automated change inspectable and reversible.** Show a diff, cite the source passage, accept/reject at a useful granularity, and keep a one-step undo.
6. **Local-first means honest recovery.** No account/server is required. Persist opportunistically with clear status, but always provide open-format export and never imply browser storage is an archival backup.
7. **Optimize for orientation, not maximum visible nodes.** Large maps should become explorable through search, filters, clusters, focus/context, and alternate views—not miniaturized into an unreadable hairball.

### Ten most promising capabilities, ranked

Scores are product judgment, not user research. Complexity is relative: Low / Medium / High.

| Rank | Capability | User value | Differentiation | Complexity | Why it ranks here |
|---:|---|---|---|---|---|
| 1 | **One knowledge model, multiple linked views** | Very high | High | High | Solves the core limitation of tree-only editing while preventing duplicate content. Views should be selective, not a proliferation of layouts. |
| 2 | **Fast keyboard-first capture and outline/map switching** | Very high | Medium | Low–medium | The product must remain quicker to start than a formal graph. An outline is an accessible, dense, deterministic editing surface and a useful large-map fallback. |
| 3 | **Typed but optional relationships** | High | High | Medium | Users can distinguish association, support, contradiction, cause, dependency, and temporal order. Keep “related” as a low-friction default and let a template supply a vocabulary. |
| 4 | **Source records and robust passage anchors** | High | Very high | Medium–high | Lets the map answer “where did this come from?” Use local source identity, quote plus surrounding text, and offsets where available. Make stale anchors visible. |
| 5 | **Large-map search, filters, focus/context, and saved perspectives** | Very high | High | Medium–high | A user can retrieve and reason about 5,000 items without displaying or recomputing the whole map as one view. Explain why hidden nodes are hidden and preserve a route back to context. |
| 6 | **Evidence/claim review and unresolved-question view** | High | Very high | Medium | Specific product value for research and decisions; can begin with rules (e.g. “no source attached”) without AI or judgmental correctness scoring. |
| 7 | **Stable, controllable layout changes** | Medium–high | Medium | Medium–high | Keep user-pinned landmarks and only reflow the affected region where possible; offer a visible preview/undo and let people choose clean reflow. Validate task benefits before hard-coding stability. |
| 8 | **Local snapshots and branchable alternatives** | High for decisions | High | Medium–high | Compare competing explanations or scenarios without destructive overwrites. Start with named checkpoints/diffs; full CRDT collaboration is not required. |
| 9 | **AI as a source-grounded change proposal** | Potentially high | High if evidence-first | High | Extract candidate nodes/relations, find possible duplicates or contradictions, and suggest questions. Every result needs sources and human review; no claim of truth or calibrated confidence. |
| 10 | **Portable import/export and readable long-term format** | High | Medium–high | Medium | Open JSON for complete semantics; Markdown/outline for prose; JSON Canvas import/export for spatial boards; explicit limitations where formats cannot represent data. |

### Three to five signature features

1. **Evidence trail on every important idea:** open a node and see exact source passages, who/what produced it, and whether the text is quoted, user interpretation, or generated suggestion.
2. **“Show me what changed” map updates:** a layout operation or AI proposal appears as a before/after diff, with affected nodes highlighted, not a surprise full-map rearrangement.
3. **Question-first navigation:** unresolved questions, unsupported claims, contradictory evidence, and uncertain relationships become a saved view that helps the user decide what to investigate next. These are prompts for inquiry, not AI verdicts.
4. **One idea, several lenses:** focus on a claim in the graph and see the same item in outline/table/source view; edits propagate because the entity is shared.
5. **Portable by construction:** one self-contained HTML runtime and an open, versioned document format, with explicit export for attached assets and graceful non-AI operation.

## 6. Suggested information model

Do not turn the document into an RDF/OWL knowledge graph or a free-form canvas document immediately. Use a small versioned model that supports optional rigor:

```mermaid
flowchart LR
  E[Entities: idea, claim, question, source, event] --> R[Typed relations]
  S[Source records] --> A[Evidence anchors]
  A --> E
  R --> E
  V[Saved perspectives] --> Q[Filter / scope / time query]
  Q --> E
  Q --> R
  V --> L[Layout and focus state]
  H[History / snapshots] --> E
  H --> R
```

### Core entities

- **Entity:** stable ID, kind, short title, optional body, lifecycle/status, created/modified timestamps. `idea`, `claim`, `question`, `source`, and `event` can begin as a short allowlist; users should not have to design a schema before writing.
- **Relation:** stable ID, source/target entity IDs, a relation type, direction, optional label/qualifiers, optional status. Relationship types can be `contains`, `related`, `supports`, `challenges`, `causes`, `depends-on`, `answers`, `before/after`. Keep `related` and `contains` available as low-friction defaults.
- **Evidence anchor:** source ID plus a quote/context selector and/or character/page/time offsets. W3C Web Annotation offers useful established selector patterns; use a small compatible subset, not the full JSON-LD model unless interoperability requires it.[W3C Web Annotation](https://www.w3.org/TR/annotation-model/)
- **Provenance:** source, activity, and agent fields can borrow the simple entity/activity/agent idea in W3C PROV. Record “imported from file,” “written by user,” or “suggested by model/version” separately from the content. Provenance can support inspection; it does not establish truth.[W3C PROV-O](https://www.w3.org/TR/prov-o/)
- **View/perspective:** view kind, scope/query, filters, focus entity, hidden/collapsed state, saved layout hints, and optional title/description. Views refer to entities by ID. They are not copies of the content.
- **Decision branch/snapshot:** a named comparison point or alternative edit history; initially snapshots/diffs, not a general branching database or collaborative CRDT.

### Keep hierarchy without making it the ontology

The current rooted tree should remain an easy “quick map” view. But the hierarchy should be one of:

1. A typed `contains` relationship whose intended display is tree-like; or
2. A per-view organization relation that can group items without claiming that “child of” is a real-world fact.

This choice is a genuine product-model decision and should be tested before schema design. A reusable entity may appear under multiple topics. If the product instead insists on one unique parent, users will create duplicate ideas or overload cross-links to express reuse.

### Do not introduce yet

- Arbitrary user-defined ontology builders.
- Full hypergraph editing. For genuine multi-part events, an `event` entity with named participant roles can model the case without asking users to draw a many-ended edge.
- Automatic truth scores or LLM “confidence” percentages.
- General causal simulation from qualitative arrows.
- Rich file attachments embedded into the map document without an asset/portability strategy.

## 7. Browser architecture and feasibility

The project’s single-file and offline requirement is compatible with a richer product, but it requires conservative use of browser APIs and strong fallbacks.

| Concern | Practical browser approach | Limits and decision |
|---|---|---|
| Canonical model | Plain versioned JSON records with stable IDs; derive adjacency indexes for parent/child and relation traversal. | Keep full semantic truth in readable serializable data. Persist view state separately. Preserve unknown extensions or reject with explicit migration guidance; do not silently drop fields. |
| Layout/render | Keep Canvas 2D baseline; build a scene for visible content and spatial hit index. Render selected/local neighborhoods plus simplified clusters at overview scale. | Canvas culling is not enough if layout, label measurement, validation, outline, or edge work stays O(N/E) on the main thread. Establish mobile budgets and stress shapes, not only one average tree. |
| Workers | After baseline profiling, offload parse/validate/index/layout/filter operations to a dedicated Worker. Use request IDs/generations and cancellation so stale large opens cannot overwrite current edits. | A worker script can be embedded as a `blob:` URL inheriting the page’s origin, but CSP must permit `blob:` workers; file-origin behavior needs tests. Keep a chunked main-thread fallback. Workers do not share ordinary mutable objects: structured-clone payload and duplicated buffers cost memory.[MDN Worker](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker) |
| OffscreenCanvas | Optional renderer transfer to a worker only after profiling. It can reduce main-thread drawing work and is broadly supported in modern browser engines.[MDN OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) | DOM, editor, hit targets, keyboard semantics, and accessible outline remain on main thread. Feature-detect; do not make it mandatory. Transfer is one-way and architecture-costly. |
| Storage | Use IndexedDB for larger multi-document data and versioned recovery on secure/hosted origins; ordered writes and explicit failure state. Keep download/export as the portable source of truth. | Quotas and eviction are browser-specific; Web Storage is string-only and synchronous. A `file://` HTML file may not have portable durable-origin semantics. Never promise crash-proof pagehide persistence.[MDN storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) |
| Native file access | Use normal `<input type=file>` and download as baseline; capability-detect File System Access for optional direct open/save. | `showOpenFilePicker()` is secure-context and user-activation constrained and has limited browser availability. Firefox/Safari picker behavior cannot be assumed equivalent. Explain the actual route used.[MDN showOpenFilePicker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker) |
| Offline package | Inline source, CSS, icons, and worker text into the generated HTML. No remote assets or runtime package fetch. Open JSON and documented portable exports. | The core should remain light. Full PDF/OCR/model assets can make a single HTML artifact impractical; add one only after proving a high-value flow and legal/bundle cost. |
| GPU/AI | Keep AI optional behind a provider interface. A browser-local model can be an opt-in advanced path, not a prerequisite. | WebGPU is not baseline across engines and hardware. Current MDN describes limited availability; model weights can be large and initial downloads defeat “zero-network, one-file” use. A feature-detected local model still needs visible capability, memory, and privacy warnings.[MDN WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API), [WebLLM paper](https://arxiv.org/abs/2412.15803) |
| Collaboration | No required server. Potential later export/import patches or user-managed files. | Live multiuser editing adds identity, conflict resolution, transport, and security. Same-origin storage/BroadcastChannel is not cross-device collaboration and does not fit a local `file://` artifact reliably. Defer. |

### Large-map responsiveness: treat it as a product quality, not a magic node count

The next performance study should include:

- Deep chains, very wide roots, clustered subgraphs, high-degree hubs, dense cross-links, many long labels, and mixed-content nodes.
- Cold open, parse/validate, first layout, incremental edit, undo, search, scroll/zoom, relation highlight, and export, timed separately.
- Main-thread long tasks, input-to-paint latency, allocations/peak memory, frame drops, storage write latency, and task success on desktop and actual Android hardware.
- A controlled minimum browser matrix and origin modes (`file://` versus secure localhost/HTTPS).
- A fast semantic fallback: searchable/paged outline or table must remain usable even when canvas views are expensive.

The stored graph can be large while the visible drawing remains small. Virtualize the outline, calculate indexes once or incrementally, run heavy parsing/layout in a worker, and let the user explore one neighborhood at a time. Do not force every edge and label into the viewport. A “5,000-node supported” statement needs an explicit device, operation, latency target, and memory budget.

### Offline and AI boundary

The product’s default mode should work with no network, no API key, and no model download. An optional external AI provider must show exactly what selected text/map data will leave the device and require confirmation. A local WebGPU model could be an advanced add-on after feature detection and user-supplied or separately downloaded weights; it is not a reasonable requirement for the portable core. When AI is unavailable, import, manual editing, search, and export still work.

## 8. A phased roadmap

This is a product research sequence, not an approved engineering assignment.

### Phase 0 — Validate the product problem

- Interview people who actively map research, learning, product decisions, or personal ideas; identify the costly task before choosing a feature.
- Test paper/card prototypes for the three visions above. Watch whether source lineage and typed relations improve their task enough to offset extra interaction.
- Prototype at least two visual modes with the same data: a branching mind map and a source/claim view. Do not code the full product to test the premise.

**Gate:** select a primary user/task and decide whether the product is evidence/research-first, decision-first, or personal-knowledge-first.

### Phase 1 — Durable model and interaction foundation

- Decide whether concept identity can occur in multiple organizational contexts; design a versioned migration path before adding data fields.
- Separate canonical entities/relations from saved view state. Preserve old v1 files through an explicit migration.
- Establish baseline performance, accessibility, data-loss, and portability qualification. Use reproducible 1k/5k/10k fixtures and real Android devices; do not use one browser result to generalize.
- Keep rapid keyboard capture and semantic outline as first-class workflows.
- Design autosave and recovery to distinguish durable write, pending write, failure, and portable export.

### Phase 2 — Multi-view exploration

- Deliver linked mind-map, outline/table, search/filter, and local relationship-neighborhood views over the same entities.
- Add query/saved perspectives with clear inclusion counts and a route to reveal hidden context.
- Add adjustable grouping/focus; make all view updates reversible and preserve stable IDs.

### Phase 3 — Evidence and structured reasoning

- Add source records and passage anchors for local text/Markdown and copied material first.
- Add optional claim, question, support/challenge, and source-evidence templates.
- Make “unsupported,” “contradictory,” or “unanswered” a user-review view, not a correctness verdict.
- Add portable JSON and Markdown export plus selective import adapters with lossy-mapping warnings.

### Phase 4 — Optional AI assistance and richer sources

- Run a source-grounded proposal workflow against held-out documents. Display exact passages and candidate changes; accept/reject individually; preserve rejection/undo.
- Only then evaluate PDF extraction, image OCR, and external/local models. Keep each optional capability isolated and no-network by default.
- Measure source attribution and relationship precision; require that users can discover unsupported claims. Do not market as a fact-checker.

### Phase 5 — Temporal/dependency reasoning and alternatives

- Add event/time perspectives, scenario snapshots, and (if user evidence supports it) causal loop views.
- Do not implement numeric simulation until the model has quantitative semantics, data, and validated use cases.
- Revisit collaboration only after single-user portability, recovery, and multi-view semantics have stabilized.

## 9. Highest-risk assumptions and practical experiments

| Assumption at risk | Small experiment | What would count as evidence |
|---|---|---|
| People want source-linked thinking maps, not just generated diagrams or familiar notes. | Give 8–12 target users a realistic 3–5 document packet and a time-boxed research question. Compare current tools, paper, and a clickable prototype. | Participants return to inspect evidence, can explain why a claim is present, and complete synthesis tasks with fewer lost citations—not only say they like the concept. |
| Optional relation labels add rigor without slowing capture. | Compare free branch entry with a staged flow: add text quickly, then label relations when selected. Include both novices and frequent mappers. | Similar initial capture speed and higher relation comprehension/source traceability; users can leave relations generic without penalty. |
| Multiple views solve scale better than a huge canvas. | Use the same 500–5,000 item synthetic/curated map in tree, filtered local graph, and table/outline. Ask retrieval, comparison, path, and explanation tasks. | Task-specific improvements in accuracy/time and low disorientation; users understand what was hidden/aggregated. Measure rather than rely on visual preference. |
| Stable layout helps users relocate ideas. | Compare full automatic reflow, pinned anchors, and local reflow on repeated edits. | Reduced search/reorientation time for relevant tasks without significantly more overlaps, layout repair, or editing friction. Record task dependence. |
| Source-to-map AI produces useful suggestions. | Wizard-of-Oz or optional provider prototype on a small annotated corpus; blind-review extracted claims/relations and source anchors. | High-enough precision that users retain more useful suggestions than they reject, every accepted suggestion links to a real passage, and unsupported propositions are clearly labeled. A fluent map is not a pass. |
| Offline local browser is a meaningful differentiator for target users. | Have users close/reopen, move/export/import a map across browser/device contexts without account/server access; deliberately interrupt/save under quota/storage denial. | Users understand where data lives and successfully restore or export it. Measure confusion and loss, not just API status. |
| Rich cards/attachments are worth their size and format complexity. | Prototype text/Markdown plus links and citations first; compare tasks with embedded PDFs/media. | Users need the attachment context often enough to justify export size, persistence, and parser/licensing costs. |
| Mobile can be first-class for real large maps. | Test 100/1,000/5,000 items on actual low/mid-range Android devices with touch and keyboard open. | Editing/retrieval remains responsive and no accidental pan/select/edit losses. Emulation is not sufficient. |

For human-AI interaction, follow established guidelines around setting expectations, user control, correction, and graceful failure. The human-AI guideline paper is a design framework, not proof that any particular proposal UI is safe or effective; test the actual flow.[Amershi et al. 2019](https://doi.org/10.1145/3290605.3300233)

## 10. Evidence classification and limitations

### Established techniques with relevant evidence

- Different structured map types encode different relationships; concept and argument mapping have explicit semantics.[Eppler 2006](https://doi.org/10.1057/palgrave.ivs.9500131), [Davies 2011](https://doi.org/10.1007/s10734-010-9387-6)
- Concept mapping has educational evidence in studied contexts; that evidence does not automatically generalize to consumer mind-map software or generated maps.[Nesbit & Adesope 2006](https://doi.org/10.3102/00346543076003413)
- Information visualization tasks include filtering, relating, history, and extraction, not only zooming a drawing.[Shneiderman 1996](https://doi.org/10.1109/VL.1996.545307)
- Dense node-link views can impose high cognitive load; alternative views and interaction are necessary for some tasks.[Lee et al. 2021](https://doi.org/10.1109/TVCG.2020.3030459)
- Provenance and passage anchoring have interoperable standards and mature concepts (PROV entities/activities/agents; Web Annotation selectors).[W3C PROV-O](https://www.w3.org/TR/prov-o/), [W3C Web Annotation](https://www.w3.org/TR/annotation-model/)
- Web Workers and OffscreenCanvas can move appropriate computation/drawing away from the main thread; storage quotas and file-picker availability vary.[Worker](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker), [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas), [storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), [showOpenFilePicker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker)

### Emerging approaches with promising but limited validation

- AI-generated source maps, text-to-diagram, and in-browser model execution are real shipped or researched capabilities, but vendor feature pages and model-engine benchmarks do not establish map correctness or user benefit. WebLLM’s paper describes browser WebGPU/WASM inference; it does not remove model-download, hardware, compatibility, or memory constraints.[NotebookLM](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-studying-help/), [Miro AI](https://help.miro.com/hc/en-us/articles/28782102127890-Miro-AI-with-Diagrams-and-mindmaps), [WebLLM paper](https://arxiv.org/abs/2412.15803)
- Provenance as an explicit visual design material is an active research topic. A 2026 IEEE VIS position paper frames it as a human/archival design issue. It is useful inspiration, not a completed product pattern validated for ordinary personal maps.[IEEE VIS 2026 position paper](https://aa.ieeevis.org/year/2026/program/paper/91a12009-0da1-4e53-82d1-0232f0bdfc36)
- Hypergraphs, dynamic graph clustering, and immersive maps can represent complex relationships, but added theoretical expressiveness is not necessarily a usable interaction. No evidence reviewed justifies making 3D or general hyperedges a core requirement.

### This report’s product hypotheses

- “Evidence Atlas” is a stronger product thesis than generic next-generation mind-mapping because it links visual exploration to a concrete user outcome: explainable synthesis.
- Start-loose/progressive-structure interaction can preserve brainstorming speed while enabling evidence and argument views.
- Local-first portability plus source lineage could differentiate the product from managed AI notebooks and infinite-canvas apps.
- A concise, task-based set of views is more valuable than a large library of layouts.

These hypotheses require user and task studies. No product-market-fit evidence, target-user interviews, user analytics, or validated learning/decision study was available in the repository or this research. The roadmap is a validation sequence, not a promise of outcomes.

## 11. Sources and references

### LFCFoundry primary evidence

- [Mind Mapper repository and current files](https://github.com/lfcfoundry/mind-mapper/tree/codex/mind-mapper-reliability-2026-12-13) — source snapshot reviewed.
- [PR #1](https://github.com/lfcfoundry/mind-mapper/pull/1), [PR #2](https://github.com/lfcfoundry/mind-mapper/pull/2), [PR #3](https://github.com/lfcfoundry/mind-mapper/pull/3), [PR #4](https://github.com/lfcfoundry/mind-mapper/pull/4) — merged product and release history.
- [PR #5](https://github.com/lfcfoundry/mind-mapper/pull/5) — current reliability patch/review state at research snapshot; not modified.
- [Product Requirements](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/docs/planning/PRODUCT-REQUIREMENTS.md) and [Architecture](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/docs/planning/ARCHITECTURE.md) — project intent versus implementation boundaries.
- [Document Model](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/docs/planning/DOCUMENT-MODEL.md), [Implementation Plan](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/docs/planning/IMPLEMENTATION-PLAN.md), and [Browser Editor](https://github.com/lfcfoundry/mind-mapper/blob/codex/mind-mapper-reliability-2026-12-13/docs/planning/BROWSER-EDITOR.md) — implemented contracts, deferred scope, and recorded qualification/performance evidence.

### Academic and standards sources

- Eppler, M. J. (2006). “A Comparison between Concept Maps, Mind Maps, Conceptual Diagrams and Visual Metaphors as Complementary Tools for Knowledge Construction and Sharing.” *Information Visualization*, 5, 202–210. [DOI](https://doi.org/10.1057/palgrave.ivs.9500131). Distinguishes representation types and their uses.
- Davies, M. (2011). “Concept mapping, mind mapping and argument mapping: what are the differences and do they matter?” *Higher Education*, 62, 279–301. [DOI](https://doi.org/10.1007/s10734-010-9387-6). Describes differences in language and reasoning structure.
- Nesbit, J. C., & Adesope, O. O. (2006). “Learning With Concept and Knowledge Maps: A Meta-Analysis.” *Review of Educational Research*, 76(3), 413–448. [DOI](https://doi.org/10.3102/00346543076003413). Meta-analysis of 55 studies; relevant but educational and not product-specific.
- Shneiderman, B. (1996). “The Eyes Have It: A Task by Data Type Taxonomy for Information Visualizations.” *Proceedings IEEE Symposium on Visual Languages*. [DOI](https://doi.org/10.1109/VL.1996.545307). Provides task taxonomy beyond simple zoom.
- Lee, B. et al. (2021). “Scalability of Network Visualisation from a Cognitive Load Perspective.” *IEEE Transactions on Visualization and Computer Graphics*. [DOI](https://doi.org/10.1109/TVCG.2020.3030459). Controlled study of graph size/density for shortest-path tasks; thresholds are task-specific.
- Nobre, C. et al. (2020). “Evaluating Multivariate Network Visualization Techniques Using a Validated Design and Crowdsourcing Approach.” *CHI 2020*. [DOI](https://doi.org/10.1145/3313831.3376381). Shows that matrix and node-link effectiveness varies with task and attributes.
- Archambault, D., & Purchase, H. C. (2013). “The ‘Map’ in the mental map: Experimental results in dynamic graph drawing.” *International Journal of Human-Computer Studies*, 71(11), 1044–1055. [DOI](https://doi.org/10.1016/j.ijhcs.2013.08.004). Reviews mixed empirical evidence on layout stability.
- Amershi, S. et al. (2019). “Guidelines for Human-AI Interaction.” *CHI 2019*. [DOI](https://doi.org/10.1145/3290605.3300233). Human-centered guidance for expectations, user control, and error handling.
- [W3C PROV-O](https://www.w3.org/TR/prov-o/) (W3C Recommendation, 2013). Interoperable vocabulary for entities, activities, agents, and derivation.
- [W3C Web Annotation Data Model](https://www.w3.org/TR/annotation-model/) (W3C Recommendation, 2017). Selectors for attaching annotations to text/resources, including quote and position selectors.
- [IEEE VIS 2026: “Are We All Archivists Now? Provenance Provocations for Information Visualization”](https://aa.ieeevis.org/year/2026/program/paper/91a12009-0da1-4e53-82d1-0232f0bdfc36). Position paper connecting provenance design to archival and sensemaking practice; promising framing, not a finished interface evaluation.

### Product and browser documentation

Product/browser documentation below was checked on 2026-12-13; vendor pages describe product features and may change without independent evaluation.

- [XMind mind mapping](https://xmind.app/mindmapping/) — documented outline and presentation modes.
- [Freeplane documentation](https://docs.freeplane.org/) and [scripts collection](https://docs.freeplane.org/scripting/Scripts_collection.html) — power-user customization and local-map workflows.
- [Obsidian Canvas help](https://obsidian.md/help/Plugins/Canvas) and [JSON Canvas specification announcement](https://obsidian.md/blog/json-canvas/) — local spatial cards and open interchange format.
- [Heptabase fundamental elements](https://wiki.heptabase.com/fundamental-elements) — reusable library cards and whiteboards as separate views.
- [TheBrain 15.0.663 release notes](https://app.thebrain.com/community/t/541-thebrain-15-0-663-atlas-collections-and-wormholes) — vendor-documented 2026 Atlas/timeline capabilities.
- [Kumu architecture](https://docs.kumu.io/overview/kumus-architecture), [fields](https://docs.kumu.io/guides/fields), and [views/filtering](https://docs.kumu.io/getting-started/first-steps) — explicit graph entities, typed fields, loops, and perspectives.
- [Miro mind maps](https://help.miro.com/hc/en-us/articles/360017730753-Mind-map) and [Miro AI diagrams/mind maps](https://help.miro.com/hc/en-us/articles/28782102127890-Miro-AI-with-Diagrams-and-mindmaps) — current documented tree and editable AI diagram flows.
- [Google’s NotebookLM mind-map announcement](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-studying-help/) — current source-based interactive map capability as described by its maker.
- [IBIS field guide](https://www.cognexus.org/IBIS_FieldguideVer12012010.pdf) — question, idea, pro/con structure for issue mapping.
- [MDN Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker), [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas), [Storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), [File System Access picker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker), and [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) — capability and compatibility boundaries for the standalone browser architecture.
- Chen, M. et al. (2024). “WebLLM: A High-Performance In-Browser LLM Inference Engine.” [arXiv](https://arxiv.org/abs/2412.15803). Demonstrates browser WebGPU/WASM inference; does not make large models universally available offline.

---

## Conclusion

Mind Mapper’s most credible next generation is not “a more powerful mind map.” It is a portable, private workspace for **thinking with visible provenance**: quick enough for messy ideas, structured enough for evidence and decisions, and multi-view by design. Validate whether people need that job done before committing to a graph schema, AI pipeline, or large-map architecture.
