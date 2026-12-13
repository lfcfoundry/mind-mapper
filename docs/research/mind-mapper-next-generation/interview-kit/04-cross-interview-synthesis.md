# Cross-interview synthesis and decision framework

- **Use after:** 12 critical-incident interviews, with notes completed using [`03-interview-notes-template.md`](03-interview-notes-template.md).
- **Purpose:** Distinguish repeated, behavior-backed evidence from a vivid isolated anecdote, and decide whether a specific work pattern warrants a small prototype test.
- **Boundary:** This purposive sample is not a prevalence survey and cannot select a market winner or settle product architecture.

## 1. Preserve the evidence before interpreting it

1. Confirm each note has a participant code, incident date/recency, firsthand role, step sequence, outcome, current alternative, and any contrary evidence—or explicitly marks missing information.
2. Create one incident card per distinct event. Link each card to its participant. Several incidents from one participant show within-person recurrence, not independent recurrence across users.
3. Keep participant quotations, observed actions, artifact evidence, and interviewer interpretations in separate fields. Do not rewrite an interpretation as an observation during synthesis.
4. Remove identifying details and sensitive content before the team reviews the cards.
5. Have two reviewers independently code all 12 interviews if possible. With a small dataset this is practical and helps expose assumptions. Discuss disagreements by returning to the note, quote, or artifact; preserve unresolved ambiguity.

## 2. Evidence strength codebook

Apply an evidence tag to each relevant statement. These tags describe the basis for the claim, not the participant’s credibility.

| Tag | Meaning | Example |
|---|---|---|
| **O — Observed** | Interviewer saw the participant perform or locate a step in the session. | Participant searches a sanitized folder and opens three candidates before finding the earlier note. |
| **A — Artifact-supported** | A privacy-safe document, history, or work product corroborates the described step/result. | A draft contains claims with source links or comments showing revisions. |
| **R — Specific report** | Participant reconstructs a particular dated/recent incident and its steps, but no artifact is shown. | Participant recalls how they assembled a recommendation last week and what they checked. |
| **G — Generalized report** | Habit, estimate, or opinion without one specific incident. | “I often lose track of sources.” |
| **H — Hypothetical/preference** | Desired future behavior or response to an imagined feature. | “I would probably use a graph that…” |
| **I — Interviewer inference** | Researcher interpretation not stated or directly shown by the participant. | “They need a network model.” |

Only O, A, and R tied to a recent incident support claims that the behavior occurred. G can add context; H can suggest follow-up questions. I must never be counted as participant evidence. No artifact is not a failure: record R if the incident is concrete, and mark corroboration as unavailable.

## 3. Code each incident on the same dimensions

Use a simple value for each field: **present**, **absent**, or **unknown**, plus a note/evidence reference. Do not score general “pain” from facial expression or the interviewer’s impression.

1. **Recency:** within 30 days for evidence synthesis/decisions; within 90 days for retrieval.
2. **Firsthand role:** participant performed or materially contributed to the task.
3. **Task outcome:** what they needed to produce, decide, explain, retrieve, or reuse.
4. **Actual steps/tools:** sequence and transition points.
5. **Breakdown:** specific difficulty, error, repeated work, delay, or none reported.
6. **Recovery/workaround:** what the person did and whether it worked.
7. **Consequence:** effect on accuracy, time, trust, decision, communication, or later reuse; unknown if not established.
8. **Repeat evidence:** other dated instances from the same person; distinguish these from the number of participants reporting a pattern.
9. **Current alternative:** what works well, what does not, and whether another tool/process plausibly solves it.
10. **Visual/structural relevance:** evidence that relationships, hierarchy, source origin, context, or time had to be externalized; not simply an inferred need for a map.
11. **Negative evidence:** task completed easily, existing method adequate, no recurring need, or participant rejected additional structure for a concrete reason.

## 4. Cross-interview evidence matrix

Fill one matrix for each work pattern. Use participant codes and incident IDs. The primary cohort has four assigned participants; secondary/overlapping cases are supporting evidence and must be reported separately. Never create a larger denominator by counting one person in multiple cohorts as multiple people.

| Participant / incident | Recent and firsthand? | What they actually did | Friction / no friction | Workaround and outcome | Consequence | Evidence tags | Current method adequate? | Counterevidence / uncertainty |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

Then summarize separately:

| Summary field | Evidence to enter |
|---|---|
| Unique participants with qualifying incidents | `n / 4` in primary cohort; list overlap separately. |
| Participants with concrete repeated incidents | `n / 4`; do not count one person multiple times here. |
| Participants with a specific workaround or recovery | `n / 4`; describe the observed/reported action. |
| Participants with a meaningful consequence | `n / 4`; state the type and evidence basis. |
| Participants whose current method worked adequately | `n / 4`; preserve examples. |
| Artifact/observational corroboration | Count participants with O and/or A; note what it corroborates. |
| Strongest contrary case | Participant/incident and why it challenges the pattern. |
| Unresolved questions | Missing recency, role, frequency, consequence, alternative explanations, or context. |

## 5. What counts as recurring evidence

Use this language consistently:

- **Within-person recurrence:** one participant reports multiple distinct occasions. It shows a personal repeated workflow, not a pattern across users.
- **Cross-participant recurrence:** independent participants describe a similar task or breakdown, each anchored to their own specific incident.
- **Corroborated pattern:** cross-participant recurrence plus specific workflow/action evidence (O or A for some cases, or detailed R accounts) and a similar consequence/workaround. Corroboration strengthens a qualitative case; it still does not estimate prevalence.
- **Isolated anecdote:** one participant has a striking incident or consequence with no independent example in the sample. Keep it visible; do not treat it as a recurring need.
- **Preference signal:** a participant says a proposed solution sounds appealing. It is not evidence that the underlying task occurs or the solution works.
- **Contrary evidence:** recent incidents are completed without difficulty, a current method already works, or added structure creates a concrete cost. Do not dismiss these as resistance to change.

Do not use a quote count as a recurrence count. Multiple mentions within one interview remain one participant-level case. Compare the same task pattern, not merely the same words: two people saying “hard to find” may mean very different things.

## 6. Synthesis by work pattern

For each of the three patterns, complete the following short narrative before assigning a status:

### Evidence synthesis

- What recent synthesis task did participants actually complete?
- How were sources selected and statements checked?
- Was source origin lost, difficult to recover, or already handled well?
- Did disagreement/uncertainty affect the output?
- What consequence followed from the actual workflow?
- Could a citation manager, document practice, or search improvement address it without a map?

### Consequential choice

- What choice did participants actually face, and what did they personally contribute?
- What information, constraint, or uncertainty influenced the outcome?
- How was the rationale communicated or revisited?
- Was a relevant objection or changed condition missed, or did current practice preserve it?
- Could a decision table, meeting process, spreadsheet, or written brief solve the observed issue?

### Cross-project retrieval

- What earlier item did participants actually seek, and what context was needed?
- How did they search and identify the right item?
- Did duplicate, identity, or version confusion happen, or is that only a proposed-model concern?
- Did they reuse/update the item after retrieval?
- How well did their current archive/search method work?
- Is the unmet need repeated enough to justify another place to keep notes?

## 7. Job-level decision criteria

Assign one of three statuses to **each job independently**. These gates decide only what to study next. The numeric guide below is a transparent formative heuristic for four interviews, not a statistical threshold.

### A. Merit a narrow prototype test

Use this status when evidence converges on all of the following:

- Several participants in the assigned cohort (as a practical guide, around three of four) describe a recent, firsthand incident within the screening window.
- The accounts show a similar task or breakdown, not just a shared label such as “organization.”
- More than one participant reports a concrete workaround or consequence; at least some accounts are corroborated by a walkthrough or privacy-safe artifact when available.
- Current tools/processes do not already resolve the issue adequately for those cases.
- A plausible interaction need is visible in the behavior (for example, recovering a source passage, making a decision rationale inspectable, or retrieving an item with context). This is still a hypothesis, not a validated map solution.

**Next step:** prototype only the smallest interaction that tests that job, then observe 5–6 target users. Do not start full product or architecture work.

### B. Needs more discovery

Use this status when there is a plausible signal but evidence is mixed or incomplete, such as:

- Only one or two participants have clear incidents, or the incidents vary substantially.
- Recency, firsthand role, frequency, or consequence is unclear.
- Participants report a difficulty, but no steps or artifact can establish what happens.
- A current-method alternative might solve the need, but the comparison is unresolved.
- One high-consequence case deserves follow-up even though there is not yet recurrence.

**Next step:** recruit a targeted small follow-up or observe the workflow; do not build a prototype just to make an ambiguous story look concrete.

### C. Insufficient evidence to prototype now

Use this status when one or fewer of the four assigned participants has a qualifying recent incident, accounts are mainly generalized/hypothetical, current workflows work adequately, or no plausible user-relevant breakdown appears.

**Interpretation:** “No current basis to prototype this job from this sample,” not “users do not need this.” If screening or cohort composition was weak, improve recruitment before deciding. If sample quality was adequate and the alternatives worked, defer the job rather than inventing a feature.

## 8. Cross-job readout without a false winner

Do not add the three job summaries into a single score. Present a comparison table with separate evidence and confidence:

| Job | Qualifying incidents in primary cohort | Repeated pattern / consequence | Existing workaround | Negative evidence | Status | What a prototype would test |
|---|---|---|---|---|---|---|
| Evidence synthesis | | | | | | |
| Consequential choice | | | | | | |
| Cross-project retrieval | | | | | | |

Then answer:

1. Which job has the clearest behavior-backed need?
2. Which job is most uncertain, and what evidence would resolve it?
3. Did the same participants experience more than one job? If so, do not assume that implies one combined product.
4. What did participants do that contradicts the research report’s preferred direction?
5. Which need is addressable by a map-like representation, and which may be better served by search, writing, files, or workflow support?
6. What must remain undecided about the data model?

## 9. Quality check before presenting findings

- [ ] Every claimed recurrence points to distinct participant codes and concrete incidents.
- [ ] Counts show the cohort denominator and overlapping eligibility is explained.
- [ ] General statements and hypothetical preferences are not counted as incidents.
- [ ] At least one contrary case or explicit statement that none was found is included for each job.
- [ ] Reported and observed evidence are distinguished.
- [ ] Any missing artifact is described as unavailable—not as proof the event did not happen.
- [ ] Alternative explanations and current tools are discussed.
- [ ] No prevalence, market-size, product-superiority, or architecture claim is made from n=12.
- [ ] Each status leads to an appropriate next step, not an implementation assignment.
