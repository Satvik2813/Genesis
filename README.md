# GENESIS
An artificial world for studying how societies recover lost technology.

![Three founders, Ira, Ren and Tao, at work on the Tidewell island at noon, with the population panel beside the map](docs/tidewell.png)

## Phase 1 | Tidewell
Download and extract the whole repository, then open **index.html** in a desktop browser. There is no build step or server, and nothing is fetched from the network. Drag to orbit, scroll to zoom, and click terrain to inspect a tile. Use the field controls to change the weather, gather resources and build equipment. Export a run to reproduce its interventions.

The first experiment asks whether a machine that works in sunlight produces more water under constant exposure or alternating light and shade. Hold the seed, weather, duration and starting state fixed. Compare fresh water delivered at the same tick. The simulator defines synthetic laws. Its outputs are not measurements of physical devices.

## Phase 2 | Population
Select **Start agents** to run three learners on a fresh copy of the current seed. They explore, gather, build, rest in cabins and test pump settings in labs. At tick 288 all three are replaced by successors who know nothing except what they can observe. The trial ends at tick 576.

The agents are not language models. Each one is a hand-written, deterministic adaptive bandit: it tries every unknown setting for the current weather, then uses the one with the highest measured yield. Agents share a test result only with neighbours within one tile. Nothing is trained in advance, and no model or online service is called.

Founders leave behind the land, the machines and a readable mark showing their last setting. **Compare branches** replays the same founding history with that mark intact, erased or rotated by one step, then compares what the successors do.

- **To turnover** and **Finish** jump to ticks 288 and 576.
- Click an agent to see its measurements and last decision.
- **Export run** saves a replayable trial. **Log** saves every observation and action.
- **Exit** returns to your own field world, which stays paused and unchanged.

See the [population guide](research/POPULATION.md) for the method and results.

## Visual effects
The island is drawn as a 3D voxel terrain with WebGL, using instanced blocks, trees, ore and buildings. Sunlight, shadows and water level follow the simulation. If WebGL or three.js is unavailable, or effects are turned off, the page uses the original 2D canvas view. Both views share the same camera, labels and tile selection.

Four optional libraries are included in `vendor/` as unmodified npm builds:

| Library | Version | Use |
| --- | --- | --- |
| GSAP | 3.13.0 | Camera easing, dialog and entry motion |
| three.js | 0.134.0 | 3D terrain and renderer for Vanta |
| Vanta Waves | 0.5.24 | Ocean behind the island |
| Lenis | 1.3.32 | Smooth sidebar scrolling on desktop |

Use the **Effects** button on the map to turn them all off or on. The choice is remembered where the browser allows it. When the system asks for reduced motion, the 3D view stays but the ocean animation, camera easing and smooth scrolling are off. If a library is missing, only the effects that need it are lost. On slow graphics hardware the page removes shadows, then the ocean, then switches to the 2D view. The effects never change simulation results.

three.js, Vanta and Lenis use the MIT license. GSAP uses its own [standard license](https://gsap.com/standard-license). See [library notices and checksums](vendor/README.md).

## Research boundaries
Both phases run in a simulator with synthetic laws and small, hand-written agents. Results describe this program only. They are not evidence about people, language models or real technology. Seeds that give identical outcomes are not independent samples.

The earlier Python Tidewell pilot is a separate calibration puzzle. It is not evidence for autonomous discovery. Public materials belong here. Keep credentials, personal data, private conversations and unreleased evaluation keys outside the repository.

## Tests and reproducibility
Run `node --test` from the repository root with Node 22 or later. Python 3.8 or later enables the independent pump check. No packages are needed.

- [Research and QA guide](research/README.md): commands, results, model conventions, run limits and limitations
- [Light-mode experiment](research/light-experiment.cjs) and its [example output](research/examples/light-modes-auto.csv)
- [Python pump reference](research/pump_reference.py)
- [Population guide](research/POPULATION.md), [multi-seed runner](research/population.cjs) and [48-seed output](research/examples/population-48.csv)
- [Engine tests](tests/engine.test.cjs), [research tests](tests/research.test.cjs) and [static page checks](tests/visuals.test.cjs)

## Development
ChatGPT/Codex implemented the world and verification, and the population agents and trial interface. Claude contributed the thermal-cycle hypothesis and experimental design checks. Claude Code implemented the automated tests, experiment CLI, Python pump reference, replay validation and run limits, the 3D terrain renderer and the visual effects integration. Research design and authorship remain subject to human review.
