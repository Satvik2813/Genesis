# GENESIS
An artificial world for studying how societies recover lost technology.

## Phase 1 | Tidewell
Open **index.html** in a desktop browser after downloading and extracting the repository. The world runs locally without a service, paid API, or asset downloads. Drag to orbit, scroll to zoom, and click terrain to inspect a tile. Use the field controls to change the weather, gather resources and build equipment. Export a run to reproduce its interventions.

The first experiment asks whether a machine that works in sunlight produces more water under constant exposure or alternating light and shade. Hold the seed, weather, duration and starting state fixed. Compare fresh water delivered at the same tick. The simulator defines synthetic laws. Its outputs are not measurements of physical devices.

## Research boundaries
This stage develops the environment. No autonomous population, language-model benchmark or empirical knowledge-transfer claim is included in this milestone. A later study will compare intact artifacts, equal-material inactive structures and empty sites after founders are removed. Recovery on familiar sites and transfer to new sites must be measured separately.

The earlier Python Tidewell pilot is a separate calibration puzzle. It is not evidence for autonomous discovery. Public materials belong here. Keep credentials, personal data, private conversations and unreleased evaluation keys outside the repository.

## Tests and reproducibility
Run `node --test` from the repository root with Node 22 or later. Python 3.8 or later enables the independent pump check. No packages are needed.

- [Research and QA guide](research/README.md): commands, results, model conventions, run limits and limitations
- [Light-mode experiment](research/light-experiment.cjs) and its [example output](research/examples/light-modes-auto.csv)
- [Python pump reference](research/pump_reference.py)
- [Engine tests](tests/engine.test.cjs) and [research tests](tests/research.test.cjs)

## Development
ChatGPT/Codex implemented the world and verification. Claude contributed the thermal-cycle hypothesis and experimental design checks. Research design and authorship remain subject to human review.
