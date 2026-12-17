# Mind Mapper Vision Validation Protocol — Revised

- **Status:** Proposed; not run
- **Purpose:** Reduce uncertainty about the user problems behind Evidence Atlas, Decision Garden, and Personal Knowledge Landscape before building all three. This protocol does not assume they are mutually exclusive interface treatments or that one must win.
- **Research foundation:** [Product research](01-product-research.md)
- **Supersedes:** The earlier `/tmp/mind-mapper-validation-protocol.md` draft for future study planning; that superseded draft is not included in this handoff.
- **Boundary:** No participants have been contacted and no prototype or repository work has begun.

## Executive summary

The three visions target different jobs: explaining source-based research, reasoning through a decision, and accumulating/retrieving ideas across time. A single short study cannot rank these jobs using a shared “winner” score. First establish which jobs occur in real work and what currently fails. Then test only the most substantiated problem with one narrow prototype against a credible current workflow. Test the other directions only if discovery supports them.

The smallest useful sequence is:

1. **12 critical-incident interviews** (four people primarily recruited for each job) with walkthroughs of recent real work and current tools; no concepts shown until the end.
2. **A short concept-fit exercise** using equally sized, neutral cards for all three visions. Treat reactions as prompts for follow-up, not preference evidence.
3. **One target-job prototype study** with 5–6 people from the validated audience, matched task variants, and a comparison to their current method. Use results to improve or reject the task/prototype hypothesis, not to claim statistical superiority.
4. **A separate, conditional four-week field probe** for Personal Knowledge Landscape only if the first stages show actual recurring cross-project retrieval. This tests early return use, not long-term adoption.

Do not select a product architecture from these samples. Use observed actions to narrow data-model requirements; defer the final schema until the winning user tasks and portability constraints are clearer.

## 1. Decisions this study can and cannot make

### It can help answer

- Which of the three target jobs occurs repeatedly and has a consequential workaround?
- Which specific interaction helps the target user complete a real task more accurately, completely, or with less recovery effort?
- Do users actually need hierarchy, non-hierarchical links, or both for that task?
- Do source provenance, decision structure, entity reuse, or multiple views change task behavior enough to justify their added work?
- Which data-model assumptions are unsafe to hard-code yet?

### It cannot answer

- Which vision has the largest market, the most users, or the best commercial prospects.
- Which concept is statistically superior from 5–6 prototype participants.
- Whether users will adopt a knowledge system over months based on a four-week probe.
- Whether AI improves correctness, whether causal diagrams improve decisions generally, or whether the tool improves learning long-term. Those require separate studies with their own controls and outcome measures.

Keep these claims out of the readout. A formative study can identify repeatable failure patterns and promising workflows; it does not estimate prevalence or prove product-market fit.

## 2. Participant profiles and sample

### Stage 1: problem discovery — 12 people

Recruit four people for each **primary recent job**, not simply by job title. Participants may have more than one qualifying job; classify them by the most recent and consequential example they bring, and record overlap.

| Job cohort | Qualifying behavior | Likely participants |
|---|---|---|
| **Evidence synthesis** | In the last month, combined information from multiple sources to explain or answer a question and needed to retain where statements came from. | Researchers, students, journalists, analysts, technical writers, policy staff. |
| **Consequential decision** | In the last month, compared meaningful options under constraints, evidence, uncertainty, or dependencies and had to explain a recommendation. | Planners, product/operations staff, educators, facilitators, policy/nonprofit practitioners. |
| **Cross-project knowledge retrieval** | Over at least three months, captured ideas or notes across projects and later needed to find/reuse one with its earlier context. | Writers, independent researchers, learners, PKM users, project-based professionals. |

Do not require mind-map experience. Recruit a mix of current methods (notes, documents, spreadsheets, diagrams, search, memory), and avoid a sample made mostly of product enthusiasts or team associates. Four interviews per cohort reveal cases and language; they do **not** represent the occupation or user market.

### Stage 2: prototype test — 5–6 people per selected job

Recruit from the audience whose job passed the discovery gate. If two unrelated jobs pass, use separate cohorts and separate task rubrics. Do not pool their task scores. Five or six is an iterative usability sample, not a powered comparison.

### Stage 3: optional Landscape field probe — 6–8 people

Recruit only people with a demonstrated repeated cross-project retrieval problem and an existing comparison system. Do not fill the sample with participants merely because they liked the concept card.

## 3. Stage 1 — Critical-incident discovery (no prototype)

**Duration:** 45 minutes each; 12 sessions.
**Materials:** A neutral interview guide, screen-share/participant artifact if safe, and a structured event log. No concept names or vision cards until the last 10 minutes.

### Interview sequence

1. **Recent incident (10 min):** “Tell me about the last time you had to [synthesize evidence / explain a decision / retrieve an older idea]. What triggered it?” Anchor the interview to a real event, not an ideal workflow.
2. **Walkthrough (15 min):** Show the steps, notes/files/tools, and how information moved. Let the participant use a privacy-safe example or a sanitized artifact. Ask what they searched, copied, linked, ignored, or repeated.
3. **Failure and consequence (10 min):** What was hard to find, trust, explain, or update? What was lost or delayed? What workaround was used? How often has the same failure happened? What happens if it remains unresolved?
4. **Alternative explanation (5 min):** Could the issue be solved by better search, a document, spreadsheet, citation manager, workflow, or collaboration practice instead of a map?
5. **Concept fit (last 5 min):** Present three neutral, equal-length concept cards. Ask which, if any, would have changed the specific incident and how. Ask what seems unnecessary or risky. Do not ask “which do you like?”

### Vision-specific discovery probes

- **Evidence Atlas:** Ask how claims were distinguished from quotes or interpretations; whether source locations were revisited; how contradictory evidence and unknowns were handled. Look for actual source checking, not abstract praise for citations.
- **Decision Garden:** Ask how options, criteria, constraints, objections, and uncertainty were captured; what changed the recommendation; whether a visual representation was used at all. Do not imply that a causal graph is needed.
- **Personal Knowledge Landscape:** Ask for a specific older note/idea they tried to retrieve, where it came from, and what context mattered. Look for actual duplication, cross-project reuse, forgetting, stale notes, and return visits.

### Stage 1 evidence record

For each incident, record:

- Date/recency and trigger; task frequency based on an actual example, not a general estimate alone.
- Current tools, concrete steps, and time or recovery cost if observable.
- Artifact or screen evidence (with consent); workaround and failure mode.
- Consequence, severity, and whether the participant has tried another solution.
- What would have changed the outcome; what a map would add or make harder.
- Conflicting evidence and negative cases.

### Discovery gate

Advance a job only when the evidence converges: participants can describe a recent real incident; the workflow/artifact corroborates the claimed difficulty; a repeated workaround or meaningful consequence exists; and the candidate capability plausibly addresses that failure better than an ordinary alternative. A heuristic such as “several independent cases in the four interviews” may justify a prototype, but it is not a population estimate. If reports are hypothetical, low-frequency, or already handled adequately by current tools, defer that concept. If evidence is mixed, conduct a few targeted follow-up interviews instead of building.

## 4. Stage 2 — One-job prototype comparison

Proceed only for a job with discovery evidence. Test **one narrow slice**. Do not build three full prototypes to compare unrelated tasks.

### Common method

- Recruit 5–6 target users and run 55–65 minute sessions.
- Suggested session: 5-minute orientation and practice; two 12-minute matched tasks (one in the participant’s current method, one in the prototype); 10 minutes for a targeted correction/retrieval probe; 10 minutes for artifact review and retrospective questions; remaining time for setup and breaks. Do not force every optional probe into one session.
- Use two pretested, comparable task packets for the same job and domain. Match information amount, difficulty, and required facts; do not reuse the exact answer between conditions.
- Each participant uses their current method for one task and the prototype for the other. Counterbalance method order and packet assignment. Record current-tool familiarity, training time, help, and task order.
- Give equal orientation time and a short practice step in each condition. Use identical visual polish and similar responsiveness. The prototype must save the work product within the session; avoid canned outcomes that make the concept look smarter than it is.
- Moderator stays neutral. Timed task portions are silent; retrospective probes follow. If assistance is necessary, record assisted completion.
- This comparison reduces obvious confounds but does not establish causal superiority: participants know their current tool better, and two tasks are never identical. Use it to detect value and failure modes, not to publish a “faster than current tools” claim.

### Evidence Atlas slice

**Intended users/problem:** People who repeatedly synthesize sources and need defensible claims, traceable passages, and retained contradictions or unknowns.

**Task:** Using a realistic three-to-five source packet on a question from the participant’s domain, prepare a short answer for a colleague. They can decide how to organize it. Later ask them to show where two claims came from and revise one claim when its cited passage is weaker or narrower than the claim.

**Minimum fidelity:** Add/edit a claim; attach an exact passage from a local source; label quote versus interpretation; show support/challenge; open a claim’s source and return to it. No AI, OCR, source credibility score, or elaborate graph required. Each accepted claim must be editable and the source anchor real.

**Observe/measure:** Correct and supported claims; citation support precision; unsupported claims; whether contradiction/unknown survives; source re-find time and errors; capture cost; correction behavior; confidence on answers. Score the answer against a content key prepared before sessions.

**Evidence for/against:** Support a next iteration if participants use traceability to verify or correct material and the deliverable is more accurate/complete than their matched current-method attempt without an unmanageable capture burden. Reconsider if they ignore anchors, citations become decoration, they cannot distinguish quote from interpretation, or ordinary notes handle the job with less effort. Do not infer AI value.

### Decision Garden slice

**Intended users/problem:** People who regularly explain consequential choices and need to keep criteria, evidence, assumptions, objections, and changing conditions visible.

**Task:** Using a realistic decision they recently faced (or a matched fictional case if confidential), prepare a recommendation for a colleague. Then introduce one credible changed condition and ask what, if anything, changes and why.

**Minimum fidelity:** Editable question/options, criteria, evidence/assumptions/objections, explicit typed links, and a reversible scenario comparison. It may show only relations participants entered. No numeric simulation or implied causal propagation.

**Observe/measure:** Completeness and factual validity of rationale against an independently prepared case rubric; whether constraints and counterarguments are preserved; whether recommendation changes consistently with the changed condition; unsupported causal assertions; recovery/time; confidence calibration.

**Evidence for/against:** Support further work if the structure surfaces decision-relevant factors or exposes missing evidence that the current method omitted, and users understand relation meanings. Reconsider if relation labels add clerical work without changing reasoning, users mistake qualitative links for predictions, or a basic decision table performs the same task as well. One scenario cannot establish general decision quality.

### Personal Knowledge Landscape slice

**Intended users/problem:** People who repeatedly capture ideas across projects and later need the idea plus its origin, context, and changes.

**Task:** Use a small, participant-approved archive or sanitized set of their own notes. Find an older idea asked for by subject and context, show where it was used, and add a related new note without accidentally merging distinct ideas or losing project context.

**Minimum fidelity:** Real persistence; quick capture; stable entity identity; one entity can be placed in two contexts; backlinks/context display; search; and clear edit propagation/undo. One map plus one list/outline view is enough initially. Do not require timeline, saved queries, or a full graph unless discovery showed those are necessary.

**Observe/measure:** Correct item and context retrieval; time and wrong-result opens; duplicate-versus-merge decisions; expected and actual edit propagation; capture overhead; export/reopen success; whether existing tools remain the preferred route.

**Evidence for/against:** Support a longitudinal slice only if participants can show recurring cross-context retrieval failures and the prototype preserves identity/context while reducing that friction. Reconsider if distinct notes are incorrectly merged, users prefer duplication/folders, retrieval depends on their established search system, or maintenance burden offsets reuse. A one-session result cannot support a long-term accumulation claim.

## 5. Outcomes and analysis

### Do not use one aggregate “winner score”

Each job has different primary outcomes. Pre-register one primary task-quality outcome per selected job and keep other measures secondary. Report individual cases, distributions, task order, assistance, and negative cases. A fast incorrect answer is not success. Compare time only for correct/adequate outputs and report it alongside quality.

| Job | Primary outcome | Key error signals |
|---|---|---|
| Evidence synthesis | Proportion of required claims that are accurate and supported by the cited passage, scored against a prewritten answer key. | Unsupported claim, citation mismatch, lost contradiction/unknown, false confidence. |
| Decision reasoning | Completeness and consistency of a recommendation against the case’s criteria, constraints, evidence, uncertainty, and changed condition. | Unsupported causal conclusion, omitted constraint, inconsistent scenario update, false certainty. |
| Knowledge retrieval | Correct retrieval of item identity **and** project/time/source context. | Wrong merge, wrong context, duplicate confusion, failed export/reopen, inability to find item. |

Secondary evidence: task completion, accuracy-qualified time, backtracking, help, relation/view use, capture effort, workload rating, confidence, and user explanation. Preference ratings are descriptive only.

Have two reviewers score anonymized task artifacts where feasible. Do not promise blinding if the representation reveals the condition. Use a task-specific rubric with concrete examples; pilot it on sample artifacts; report disagreements and adjudication. For open-ended insights, use a small exploratory codebook and do not make insight novelty the main success metric. A single short session cannot establish learning or long-term retention; add delayed measures only when the question requires them.

With 5–6 participants, report repeated patterns and design implications, not inferential statistics, percentages as population estimates, or superiority. If a product decision requires a comparative claim, use formative variance to design a separate powered study with one population, one stable task, and one primary outcome.

## 6. Optional Stage 3 — Personal Knowledge field probe

Only run this phase if discovery confirms repeated cross-project retrieval and the prototype study indicates the identity/context model is understandable.

- **Duration/sample:** four weeks, 6–8 participants who already maintain a multi-project note system.
- **Prototype requirement:** persistence is real and visible, edits survive close/reopen, export/backup works, and participants can delete their data. Without this, test only interaction mechanics and call it that.
- **Use:** participants use it for naturally occurring low-risk work. Do not require a daily quota or supply a series of synthetic tasks. A brief weekly check-in may ask what they captured or retrieved; it must not tell them to create activity.
- **Comparison:** document their ordinary system and allow them to keep using it. Where possible, use parallel retrieval requests in prototype and existing system in counterbalanced order; treat results as descriptive because archives differ.
- **Measures:** unprompted capture events; days with return use; successful retrieval of item plus context; correction/duplicate/merge behavior; export/reopen; abandonment and reason. Keep only privacy-safe event metadata unless participants explicitly consent to content capture.
- **Interpretation:** this tests early return-use feasibility. Four weeks and a small purposive sample do not establish long-term accumulation, retention, or adoption. A longer naturalistic pilot would be needed for those claims.

## 7. Assumptions to keep open before data-model selection

User studies can reveal expected behavior and harmful surprises; they cannot alone determine the best storage architecture. Record evidence for each assumption and defer irreversible schema choices until the chosen job is clear.

| Assumption | Minimal user test | What the evidence can establish (and cannot) |
|---|---|---|
| **Hierarchy, network, or both** | With the same small set of items, ask a participant to organize a real task first in their natural way; then offer an optional cross-link or network relation and ask them to retrieve/explain a relationship. Compare task accuracy and errors, not which drawing they prefer. | Whether hierarchy supports quick capture/overview and explicit links add task value for this job. Does not establish one universal representation or a node-count threshold. |
| **Tree parent vs reusable entity/placement** | Ask participants to organize two genuinely similar but not identical notes across projects; later edit one and predict/inspect consequences. | Whether people expect reuse, duplication, or links and how they distinguish identity. Does not decide exact database schema. |
| **Generic vs typed relationships** | Have users express a real relation in their own words; then test optional labels and show the same relation to another reader. | Whether type labels clarify communication enough to justify entry cost; does not establish a universal ontology. |
| **Shared entity vs context-specific view item** | Revisit an item in two contexts and ask which fields/notes should be common or local. | Whether context and content must be separately editable; informs identity/placement requirements. |
| **One view vs linked views** | Use the same content to complete a task in map and outline/table; observe necessary switches and errors. | Whether a second view helps this task; not whether every user needs multiple views. |
| **Source anchor durability** | Change a source passage slightly and ask the participant to find/repair the citation. | User expectations for a stable citation and visible stale state; not the technical anchor algorithm. |
| **Saved history/branches** | Ask whether alternatives must be compared after a real decision changes; compare simple undo, named checkpoint, and branch cards. | Whether persistent alternatives matter beyond ordinary undo; not conflict or version-store design. |
| **Local persistence and portability** | Close/reopen, export, and import a small document; ask where the user thinks data resides. | Usability and trust requirements on tested browser/device only; not browser durability guarantees. |
| **Offline, mobile, accessibility, and scale** | Ask about actual device/context; test the chosen task on representative devices only after concept validation. | Requirements and observed issues for tested contexts; not universal compatibility. |

Do not infer that typed links, multiple views, long-lived identities, AI, or collaboration are necessary merely because participants can use a prototype feature when prompted. Implement only the minimum semantics required by demonstrated tasks, with a migration path for later evidence.

## 8. Bias controls and safeguards

- Treat the research report’s preference for Evidence Atlas as one hypothesis. Before sessions, record an equally plausible case against each vision and the evidence that would change the team’s mind.
- Ask about actual recent behavior before presenting concepts. Use neutral one-page cards with equal word count, no product names, no AI claims, and the same visual treatment.
- Do not use one scenario to stand in for all three jobs. Use job-relevant, independently piloted materials and document domain familiarity.
- Separate concept/problem discovery from prototype usability. A poor control or a dead-end mockup is not evidence that the user need is absent.
- Balance method/task order and packet assignment in the prototype phase. Record unavoidable familiarity and carryover rather than claiming they disappeared.
- Use fictional or participant-sanitized materials, informed consent, minimal retention, and explicit deletion. Do not ask participants to upload confidential archives or client documents.
- Document moderator help, accessibility adjustments, prototype version, device, and browser. Do not treat assistive technology or slower speed as participant failure.

## 9. Sequence, time, and decision points

| Step | Work | Decision |
|---|---|---|
| 0 | Prepare interview guide and neutral cards; pilot with 1–2 people and fix leading language. | Are questions about real incidents understandable without revealing the concepts? |
| 1 | Conduct 12 × 45-minute critical-incident interviews; review after each cohort of four. | Which jobs, if any, have corroborated recurring pain and a plausible map-related opportunity? |
| 2 | Synthesize incident logs independently with two reviewers; include contradictory cases and alternative explanations. | Prototype one supported job, gather targeted follow-ups, or stop/defer. Do not declare a vision winner. |
| 3 | Build only one narrow interaction slice and two matched task packets; pilot the tasks with 1–2 people outside the main sample. | Are content difficulty and prototype function adequate for a fair formative comparison? |
| 4 | Run 5–6 target-user sessions, iterating only between clearly versioned waves. | Does the slice help the specific task, what fails, and what minimum semantics are required? Any claim remains formative. |
| 5 | Test only architecture assumptions implicated by observed work using paper/card operations or the smallest slice. | Which user expectations must the model preserve? Keep implementation alternatives open. |
| 6 | If and only if Landscape’s longitudinal job remains supported, run the four-week 6–8-person field probe. | Is there early natural return use worth studying longer? Do not claim long-term adoption. |

If two or three jobs independently pass discovery, the project may eventually choose more than one. Test them as separate product strategies with their own audiences and outcomes; do not collapse them into a weighted average. Before claiming one direction is more valuable, leadership must state strategic criteria (target audience, differentiation, feasible scope, privacy/portability) separately from study findings.

## 10. Readout template

For each job, report:

1. **Recent incidents observed:** who had them, artifacts/workflows seen, recurring pattern and counterexamples.
2. **Current alternative:** steps, cost, workaround, and why existing tools did or did not suffice.
3. **Prototype evidence (if tested):** exact task, sample and version, score dimensions, errors, assistance, timing qualified by correctness, and uncertainty.
4. **What the study supports:** product hypothesis, interaction hypothesis, and data-model expectation separately.
5. **What remains unknown:** prevalence, adoption, causal efficacy, cross-domain generality, browser/device qualification, or long-term use.
6. **Decision:** continue one narrow slice, revise the hypothesis, conduct targeted follow-up, or stop. Never label a vision “the winner” from this protocol.

## References informing the revision

- The two Mind Mapper research artifacts linked above; reviewed as the study’s product hypotheses and existing protocol, not as proof of demand.
- Gomez et al. (2014), [“An Insight- and Task-based Methodology for Evaluating Spatiotemporal Visual Analytics”](https://vis.cs.brown.edu/results/videos/bib/pdf/Gomez-2014-ITM.pdf), for combining task performance and exploratory insight while recognizing task-specific results.
- U.S. NIST, [NISTIR 7741 usability guidance](https://www.nist.gov/system/files/documents/2017/04/28/Guide_Final_Publication_Version.pdf), for distinguishing formative iteration from summative inference and aligning tasks with objectives.
- Alshammari et al. (2015), [concurrent and retrospective think-aloud comparison](https://ueaeprints.uea.ac.uk/id/eprint/57466/1/IJHCI_118_Published.pdf), for the interference/recall tradeoff in verbal protocols.
- Amershi et al. (2019), [Human-AI Interaction Guidelines](https://doi.org/10.1145/3290605.3300233), relevant only if a later, separate study tests AI assistance.

---

**Readiness verdict:** This revised sequence is ready for **problem discovery only**, after interview materials and recruitment are piloted. No prototype development or architecture selection should begin before the discovery gate.
