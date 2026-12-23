# Tidewell research and QA

Headless tests and one paired experiment for the engine in `index.html`.
Requires Node 22 or later. The reference check also needs Python 3.8 or later.
There are no packages to install, and nothing uses the network.

## Reproduce

Run these from the repository root:

```bash
node --test
```

```bash
node research/light-experiment.cjs --seeds 0-3 --ticks 288 --weather auto
```

```bash
python3 research/pump_reference.py --mode cycle --ticks 144
```

The tests read the single `<script id="engine">` in root `index.html`, and fail
if it is missing or duplicated. To test another page, set `GENESIS_HTML=/path/to/page.html`.
The second command reproduces `examples/light-modes-auto.csv`. Use `--help` for
all options.

## Experiment

Each seed runs once in `sun`, `shade` and `cycle` mode from the same starting
state, seed and duration. The CLI stops if the weather differs between modes.
The main outcome is `delivered`, the fresh water delivered by the final tick.

- `outlet_openings` counts heating strokes that delivered water.
- `reservoir_empty_tick` is the first tick with no usable source water.
- `weather_sequence` lists weather and its length in ticks.
- `outcome_group` numbers distinct results. Seeds share a group when tank and
  reservoir levels match to nine decimals on every tick in all three modes.
- `group_size` is the number of seeds in that group.

Under forced weather, seeds change the terrain but not the first pump's
delivery. In forced Clear, seeds 0 to 99 give **one** outcome, not 100
replicates. The summary counts each outcome once and reports no p-values or
confidence intervals.

## Results for `genesis.tidewell/1`

Water delivered in forced Clear weather:

| Ticks | Sun | Cycle | Cycle minus sun |
| ---: | ---: | ---: | ---: |
| 144 | 0.791 | 1.094 | 0.303 |
| 288 | 1.378 | 2.199 | 0.821 |
| 576 | 2.552 | 4.410 | 1.859 |
| 1440 | 3.621 | 4.620 | 0.999 |

In automatic weather for 288 ticks, seeds 0 to 99 gave 95 distinct outcomes.
Cycle minus sun ranged from -0.003 to 0.821, so cycling did not always win.

The result depends on the cycle length. The Python reference gives these
deliveries over 288 Clear ticks. The engine offers only the 8-tick phase, and
constant sun delivers 1.378.

| Ticks per phase | 4 | 6 | 7 | 8 | 9 | 12 | 24 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Delivered | 0.644 | 1.015 | 1.437 | 2.199 | 2.265 | 1.950 | 1.325 |

Phases of 4 or 6 ticks do worse than constant sun. The pump must cool below 309
to reset, and 8 ticks is just long enough to do so from near-peak temperature.

## Limitations

- The physical laws are synthetic. These results say nothing about real pumps.
- The advantage of cycling follows from the chosen reset temperature, cooling
  rate and cycle length. It is a property of the model, not a discovery.
- Runs start at hour 8 with a pump at 295. The first day therefore differs from
  later days, and cycle phase is fixed relative to sunrise.
- Water is finite in Clear weather. By 1440 ticks the reservoir is empty in
  every mode, so long runs compare evaporation and depletion as well as pumping.
- Distinct automatic-weather outcomes come from one synthetic weather generator.
  They do not support claims about other climates or a wider population.
- Rain and Flood light is too weak to open the pump in any mode.
- The Python reference uses a different calculation but the same equations. It
  can expose arithmetic errors, not a wrong model. It covers Clear weather only,
  while the reservoir still holds water.
- Replay is exact within one JavaScript engine. `Math.sin`, `Math.cos` and
  `Math.exp` may differ slightly in others, so compare exact state only on the
  same runtime. Browser and cross-browser behavior is not tested here.

## Model conventions in v1

- **Refill temperature:** a pump's `low` is its temperature on the latest tick
  below 309, not the coldest temperature it reached. It keeps updating while the
  pump warms, so after a slow sunrise it is about 308 rather than 295. This
  reduces delivery in constant sun. Using the true minimum would raise 288-tick
  Clear delivery from 1.378 to 1.583 in sun, and from 2.199 to 2.209 in cycle.
- **Pump priority:** all pumps share one reservoir. On each tick they draw in
  ascending tile ID, whatever order they were built in. When water is scarce,
  the lowest ID is served first.

Tests fix both conventions. Changing either one needs a new engine version.
The refill rule would also need an updated Python reference.

## Run limits

A run holds at most 1,000,000 ticks and 20,000 actions. The engine refuses
further ticks or actions at these limits, so every run it exports can be
replayed. The page pauses and shows a message at the tick limit.

Replay requires an explicit integer seed from 0 to 999999, the exact engine
version and well-formed actions in time order. An action that breaks the world
rules stops the replay, and the page keeps its current world. Extra top-level
fields in a run file are ignored.

The automated tests cover the engine and check the page's scripts and bundled
libraries statically. They do not exercise page controls or rendering.
