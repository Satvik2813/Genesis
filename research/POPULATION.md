# GENESIS • A new population at tick 288

What changes when three new learners can read the previous generation's pump setting? Tidewell is a synthetic, deterministic test environment. This is an engineering pilot with a small decision problem. A successful run demonstrates adaptation among three predefined choices. It cannot establish autonomous scientific discovery or transfer to an unfamiliar machine.

## Try the experiment

Extract the whole repository and open **index.html**. Use **Start agents** to suspend the manual field and start a fresh world with the displayed seed. Use **16×** to speed up time. Choose a name to inspect what that learner can see, its measurements and last decision. **To turnover** stops at the moment of replacement. **Finish** advances to tick 576. **Exit** restores the suspended field.

**Compare branches** runs three fresh simulations with the same seed and the trial's recorded weather interventions. In the manual field this comparison uses automatic weather. Choose a different founder mark to replay a running trial up to the same tick. **Export run** saves a compact replay. **Log** exports a separate audit file with local observations, submitted actions, effects, reports, movements and a summary of the turnover. Load the compact file with **Load run**. Replay uses the same simulator version and JavaScript engine.

## Protocol

- Three founders start around the lab. Every three ticks each acts once, in a rotating order. Agents see a Manhattan radius of three tiles, the clock, the weather and shared stocks. They remember visited terrain and can plan a path through known terrain. No one gets the full map, a weather forecast, the hidden switch mapping or the other agents' private histories.
- Walking and gathering cost one stamina. Construction costs three, inspection one and a test two. A rest restores three outdoors or twelve at a dry cabin, capped at eighteen. A test consumes one unit of shared energy. Solar panels supply power, construction debits shared timber and ore and physical pumps draw from one finite reservoir. Drought can expose the riverbed but agents still need land to walk or build.
- Each dry lab can run a virtual assay of a fresh pump for 144 ticks under today's weather held constant. The simulator uses the same pump code as the field and memoizes identical deterministic assays. The assay takes one decision, does not fill the real tank and is an intentionally strong laboratory tool. Real pumps respond to live weather, temperature history, flooding and available water.
- The three dial positions correspond to open, covered and alternating light. The six permutations repeat by seed modulo six. A learner inspects the mark at a lab before its first test. The mark can prioritize an unknown setting. Every weather type has a separate table of measured yields. After exploring all positions, the learner uses the highest recorded yield and periodically retests it. Equal values favor the lowest dial index. Exploration order, movement rules and building priorities are programmed. Water measurements determine the learned preferences. There are no model calls, hidden professional roles or assigned winning settings.
- After a test the learner offers the result to neighbours at most one tile away who have run a test themselves and have no value for that weather and dial. No forwarding. Updates use the current actor order. The last agent to test controls the shared schedule. Agents can occupy the same tile.
- At tick 288, after the environmental step and before any action, discard agents, maps, measurements, messages and stamina. Mira, Sol and Kai enter with fresh state. Terrain, weather, time, structures, reservoir, stockpiles, chamber states and the operating schedule persist identically. The old audit remains available to the observer. The decision function has no access to it.
- A separate readable lab mark shows the founders' last selected dial (**intact**), no mark (**blank**) or the next dial modulo three (**rotated**). A missing founder setting stays missing. Rotation need not make a setting worse. Changing the mark never directly changes the running pump. The blank condition retains the structures, so it controls only the extra information in the mark. There is no empty-site comparison in this pilot.

## Reproduction

Run in the repository root with Node 22 or later. The measurements below used Node 24.24.0. The test suite also checks fixed-weather pump behavior against Python if available.

```sh
node --test
node research/population.cjs 48 > population.csv
node research/population.cjs --trace 2813 intact > audit.json
```

[All 288 rows](examples/population-48.csv) cover seeds 0–47, three marks and two controllers. Each row gives founder test count and original dial, the first tested dial of each successor in name order, successor test and build counts, and the change in live tank volume after 36 and 288 successor ticks. A dash means no reading. Pair by world seed within policy. Replicating deterministic rows does not add evidence.

| Controller | Mark | Mean litres after 36 ticks | Mean litres after 288 ticks |
| --- | --- | ---: | ---: |
| Learner | Intact | 1.58873 | 4.03778 |
| Learner | Blank | 1.47605 | 3.91199 |
| Learner | Rotated | 1.52654 | 3.99016 |
| Fixed | Intact | 0.85398 | 2.34268 |
| Fixed | Blank | 0.89604 | 2.41296 |
| Fixed | Rotated | 0.89497 | 2.46473 |

With learners, the intact mark improved 288-tick delivery over blank on 28 seeds, tied on 13 and reduced delivery on 7. The mean paired difference was +0.126 L. At 36 ticks there were 29 ties. This pilot is insensitive in many worlds.

In the blank condition, learners produced more than the fixed controller on 37 seeds, tied on two and produced less on nine. Fixed agents run tests and exchange reports, but each always installs its own preset when it operates the shared control. Altering the mark can still change exploration, test timing and which agent last operated the control. The fixed condition changes both generations and does not isolate successor learning. A stronger experiment would match founder histories across controllers and include an inert setting with no behavioural path from the mark.

## What can be verified

On seed 2813, the intact run logs 573 decisions, including 56 assays, 64 gathers and 15 constructions. The original dial is A. The first successor tests are AAA, ABC and BBB across the three branches. The audit supports checking actual decisions against visible inputs. These are smoke tests on a known seed.

The three-option chamber can be searched exhaustively. The implicit prior, schedule labels, shared schedule, starter infrastructure and easy communication all limit interpretation. There are no claims of invention, language emergence, general intelligence or publication readiness. A stronger study needs held-out mechanisms and tests of new construction, independent interventions on stored material versus information, planned analysis and review of the research contribution.
