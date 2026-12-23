# GENESIS • From a puzzle to a research world
Historical pilot plan, not a current implementation status. Planning targets as of 23 December 2026. No future tasks are scheduled.

## Research question
Do physical remnants improve a successor society's ability to build working technology in unfamiliar conditions after complete agent replacement? A distinct follow-up asks when misleading remnants impede recovery.

## First week
1. Dec 23. Verify that copying and transfer are observably different. Completed for the finite Tidewell puzzle. Preserve this as a regression fixture.
2. Dec 24. Implement a spatial world. Each agent has a location, local view, tools and limited energy. Actions include move, inspect, test, build and record. Reject out-of-range requests. Record world seed, ordered actions, observations and outcomes. Test that a recorded action sequence recreates every world state.
3. Dec 25. Start with three founders and three fresh successors. Give each a separate context and no assigned profession. Replace all founders at the cutoff, drop notebooks, maps, conversations, agent IDs and cached prompts. Transfer only explicitly allowed environmental state. Keep an exact checklist of what survived. Counterbalance founding success by branching from the same checkpoint. Keep failed founding runs in unconditional analyses.
4. Dec 26. Demonstrate one world with a pause, extinction and replay. Compare intact and blank branches side by side. Show each agent's visible input, submitted action and actual effect. Label scripted decisions and model decisions individually. A model-backed demo depends on inference access. Do not describe a storyboard as a live run.

## Weeks 2–4 • Earn the right to scale
- Start with one local model. Record exact weights or endpoint revision, context limits, temperature, seed policy, token usage, latency and failures. Measure runtime before setting population. Do not use the same chat as both generations.
- Add at least two different mechanisms, e.g. routing water through a network and steering a solar collector. Use unseen topologies, random control symbols and new combinations. Hide exact formulas in the discovery condition. Compare an explicitly supplied formula family as a separate easier control.
- Let successor agents choose tests freely within the same action and resource budget. Prevent evaluator feedback on held-out targets. Compare solo and communicating agents under matched total inference budgets.
- Measure old-device operation, design of a new device, counterfactual predictions after a component change and cost to first working design. Include material-matched useless ruins so that spare parts alone cannot explain the effect.
- Stop and redesign if all conditions score at floor or ceiling, if an ID leaks the rule, or if agents can brute-force the held-out task.

## Months 2–3 • Confirmatory study
- Compare against the full methods of SwarmWorld, TerraLingua, Artificial Generational Intelligence and causal-understanding transmission experiments. Record exact overlaps and abandon a priority claim if prior work already tests the same contrast.
- Freeze code, trial exclusions, prompts, primary metric, intended contrasts and test seeds before running the final evaluation. Keep pilot worlds out. Use observed paired variability and a meaningful effect size to choose the number of independent worlds.
- Primary contrast: per-world fraction of working new designs with intact remnants minus the same fraction in the matched blank branch. Use paired intervals over world seeds. Average repeated generations and rollouts within seeds. Compare with nearest copying, random search, independent rediscovery and a mechanism-aware reference. Report both errors and successful cases.
- Include damaged, foreign and verified-manual controls. For a knowledge-loss curve, vary the surviving fraction of a larger set of artifacts. Avoid claiming a universal threshold from a few points. Check for successful transfer that cannot be explained by superficial reuse.
- Seek a faculty review of novelty, controls and authorship. Test whether a second implementation or independent researcher can reproduce the main contrast.

## Manuscript gate
Publishable evidence requires real agent decisions and a defensible comparison. A null result is useful if the test had sensitivity, the mechanism was distinguishable and the uncertainty interval is informative. The paper package should contain a clear question, related work comparison, model and compute records, exact environment specification, intervention checks, results by seed, limitations, replay, code and de-identified logs. Check venue rules before submission. Do not submit the baseline arithmetic as an empirical discovery.

## Division of work
Satvik owns the hypothesis, experiment decisions, manual inspection and interpretation. Codex can implement the engine, tests and analysis. Claude can independently critique the protocol and look for shortcuts using a copy of the spec without hidden answers. Record reviewer feedback, rerun failures and keep an experiment diary. A faculty mentor can challenge the design before expensive runs.
