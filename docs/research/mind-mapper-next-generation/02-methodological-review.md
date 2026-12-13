# Adversarial review: Mind Mapper vision validation

- **Materials reviewed:** [Product research](01-product-research.md) and the original draft `mind-mapper-validation-protocol.md` (not included in this handoff). The [revised protocol](03-validation-protocol.md) was prepared after this review.
- **Review date:** 2026-12-13
- **Scope:** Methodological review only. No participants, prototypes, repositories, or GitHub state were changed.

> **Review context:** This document critiques the first protocol draft. It is included as methodological history, not as an assertion that every cited defect remains in the revised protocol. Claude should evaluate the revised protocol independently and identify any remaining or newly introduced weaknesses.

## Verdict

The proposed study is thoughtful about task observation and rightly rejects preference polling. It is **not ready to choose among the three product directions or settle the data model**. As written, it can expose confusing interactions and generate hypotheses, but it cannot reliably tell whether one vision produces more value than another, or whether any vision is valuable compared with people’s current work.

Substantive revision is warranted. The central correction is to stop treating three different jobs as three competing interface treatments. First establish which jobs occur, for whom, and with what cost. Then test one validated job at a time against a credible current workflow. Treat any candidate comparison at small sample sizes as formative evidence, not a winner-selection study.

## Fatal problems for the proposed decision

### 1. The visions are different jobs, but the protocol asks for one winner

Evidence Atlas addresses source synthesis; Decision Garden addresses consequential choices; Personal Knowledge Landscape addresses accumulation and later retrieval. They have different users, inputs, outcomes, and time horizons. A researcher’s claim traceability score cannot be directly compared with a planner’s decision rationale score or a note keeper’s retrieval time.

The protocol assigns six people to each “profile,” then applies a vision-level gate to the corresponding six. That makes vision and intended-user group effectively confounded for the decision that matters. Having all 18 participants touch all three prototypes does not repair this: the participants have different domain experience, and each sees a different task for each concept. A pooled rank or a “4 of 6” gate cannot identify a superior product direction.

**Consequence:** a profile may prefer the concept tailored to its own work, or fail another concept simply because that work is unfamiliar. Neither result says whether the product should serve one job, several jobs, or which job is strategically important.

### 2. Tasks reveal the desired feature and are not matched across concepts

Prompts explicitly mention sources and uncertainty for Atlas, factors/counterarguments for Garden, and reuse across projects for Landscape. These are appropriate feature probes after a need is established, but as first tests they tell participants what the concept wants them to do. Participants can satisfy the moderator’s wording without naturally needing the feature.

The common library packet is also constructed to contain sources, options, constraints, dependencies, counterarguments, dates, and repeated ideas. It embeds all three visions’ affordances into one researcher-authored scenario. Landscape then receives specially seeded multi-project notes, unlike the other conditions. Three “equivalent” variants do not establish equivalence unless independently piloted for difficulty, familiarity, and answerability.

**Consequence:** task wording and stimulus design can manufacture successful use, while a candidate that needs a genuinely different input or longer horizon is disadvantaged by the 9-minute task window.

### 3. The proposed measures and gates do not support comparative claims

“At least 4 of 6,” “at least 7/10,” “improves on baseline,” and “unacceptably slower” are not anchored to pilot data or an operational decision threshold. With six people, one participant changes a result by 17 percentage points. The counts are useful as prompts for discussion, not evidence of superiority.

The baseline uses a different task in a deliberately simple hierarchy/outline. It is neither the participant’s actual current workflow nor a matched version of the vision task. Thus the proposed paired timing and quality comparisons are not interpretable as treatment effects.

The common 0–10 rubric mixes distinct constructs—factual correctness, coverage, structure, provenance, and uncertainty—and evaluates some dimensions only for some concepts. “Blind” scoring is unlikely if the artifact visibly contains citations, decision relations, or shared entities. “Insight novelty” is especially vulnerable to rater interpretation. NASA-TLX may describe perceived workload but cannot establish improved understanding or reasoning.

**Consequence:** a candidate can clear its gate because the task supplied the right material and the rubric rewards its designed affordance, while another candidate is judged on a different scale. Conversely, a useful workflow can fail because capture takes longer in an unfamiliar prototype.

## Major risks that could create a false winner

### Prototype asymmetry and fidelity

The concepts are not held to a common interaction budget. Atlas has source panels and claim views; Garden has options, criteria, causal/dependency relations, uncertainty and scenario comparison; Landscape has three project views, entity reuse, search, timeline, backlinks and persistence. The baseline has very little. The more complete or polished prototype will attract use and appear capable. The protocol also says “same 5-minute orientation” in one place but budgets two minutes per vision block in the session plan.

Low fidelity is not automatically fair: a paper prototype may be enough for object identity, but not for retrieval, saved perspectives, editing consequences, or delayed return. “Same polish” alone does not control functionality. The concept slices must implement only the behavior needed for their task and be comparable on latency, training, error recovery, and opportunities to finish.

### Exposure, order, and carryover

Balancing the six vision orders is helpful, but the baseline is always first. Participants then repeatedly handle similar library material and learn its facts; later conditions inherit that knowledge. Variant rotation does not remove transfer if the variants share a structure or answers. The shared-probe period is too short to test every capability and the protocol says probes are selectively rotated, so each capability may have very few observations.

The 14-minute block offers nine minutes for a difficult task, despite A1/A2, B1/B2, and C1/C2 being described as separate tasks. The revision must explicitly distinguish the primary timed task from optional probes and must not treat missing probes as failures.

### Long-term knowledge is not tested by the proposed follow-up

Fourteen days, a seeded 20-note archive, three optional prompts, and retrieval tasks announced only by timing do not establish long-term accumulation. Seeding and prompting create activity; they do not show that people naturally capture, revisit, merge, or maintain knowledge over months. Nine total participants means at most three in each profile, and selecting across profiles is not justified for a Landscape decision. Allowing the usual tool only after the prototype task also introduces a fixed-order comparison.

The proposed follow-up can test onboarding, persistence, early return, and obvious retrieval failure. It must not be described as evidence that users need a long-lived knowledge system or that it beats established note tools.

## Important questions the design does not resolve

- Are the three needs frequent and consequential in the participants’ actual work, or are they compelling only in a supplied scenario?
- What do people currently do when they need source lineage, decision alternatives, or older cross-project knowledge? What is the cost of that workaround?
- Is the unmet need the map itself, or search, source management, writing, versioning, coordination, or a domain-specific workflow?
- Are tree, network, and spatial groupings genuinely needed by the same person/task? The selective shared probe cannot support that conclusion.
- Do users expect one entity to be the same item in two contexts, or do they need two related records with different meanings? A scripted “same idea” example assumes the identity judgment the study intends to learn.
- What errors are dangerous? A missed citation, false causal implication, or incorrect entity merge have different consequences and need separate thresholds.
- Do multi-view edits preserve meaning and context, rather than merely propagate text? The current view probe checks a label change, which is too weak for that claim.
- What device, accessibility, data-size, privacy, and offline requirements are deal-breakers for the intended users?
- The research report itself recommends Evidence Atlas as the lead direction. The moderator and analyst should treat that as a hypothesis, not as a neutral prior. Pre-register alternative explanations and a decision rule before seeing users.

## Sample-size judgment

The proposed 18-person study is large enough for a **formative warning system**: repeated confusion, missing workflows, obvious task failures, or a strong counterexample may emerge. It is not enough to compare three intended-user populations, establish prevalence, rank the visions, or claim performance superiority. Six participants per segment are especially thin when each segment spans several occupations and experience levels.

The 14-day n=9 follow-up is suitable only for early feasibility and failure modes. Neither sample supports the report’s larger product-selection or architecture decisions. A later confirmatory comparison would need a single stable primary job/outcome, matched tasks, a defined target population, pilot variance/effect estimates, and a prospectively justified sample size.

## Smaller, higher-value sequence

1. **Problem discovery before concept exposure:** interview 12 people selected by observed work behavior (four per candidate job), using a recent critical incident and a walkthrough of their actual workflow or a privacy-safe artifact. Do not introduce the three visions until the incident and workaround are understood. This is qualitative discovery, not prevalence estimation.
2. **Select one validated job:** if no recurring, consequential breakdown appears, do not build a concept prototype. If multiple jobs are real, rank them using user importance, strategic fit, and feasibility as separate judgments; do not produce a pooled “vision score.”
3. **Prototype one narrow vertical slice:** test it with 5–6 people who actually perform that job. Compare it with their current method on two matched task variants, counterbalancing method and variant. Record objective task quality, errors, time conditioned on correctness, and workarounds. Treat this as iterative formative evidence, not a statistical win.
4. **Test representation/data-model risks separately:** use the same small data set and operations to test tree versus cross-links, reusable identity versus duplicate, and linked views only if discovery shows those behaviors. Paper/card interaction is enough initially; test edit propagation expectations before deciding canonical identity.
5. **Run a Landscape field probe only if longitudinal need survives discovery:** use a persistence-capable slice with 6–8 genuine note keepers for at least four weeks. Observe naturally occurring capture and return retrieval against their existing system. Prompts can remind them to report, but must not manufacture the work. Call this an exploratory return-use study, not long-term adoption evidence.

This sequence avoids building all three visions before knowing whether their underlying jobs are real. It also separates product need, interaction usefulness, and data-model requirements.

## Readiness verdict

**Not ready to run as written for product selection or architecture commitment.** It is ready only as a source of task ideas and candidate measures. Substantive revisions are necessary because the current design confounds user group, job, task, and prototype, and uses small-sample thresholds as if they could select a winner.

The attached revised protocol replaces the one-shot three-vision ranking with staged problem discovery, one-job prototype tests, explicit evidence limits, and a conditional longitudinal study. The recommended immediate next action is the 12-person critical-incident study, with no prototype built until its results identify a recurring target problem.
