# GENESIS • Tidewell | Pilot 00
23 December 2026 • A research instrument under development

Run python genesis.py and optionally python replay.py to generate Tidewell.mp4. It illustrates the founder events and two possible successor decisions in world 16. The island locations, timing and characters are for illustration. All interactions use the six sites in genesis.py. No model is needed to replay the movie.

## Try it on Windows

Extract the ZIP, open its folder in a terminal and use Python 3.10+.

    py genesis.py --play --arm intact --budget 0
    py genesis.py --play --arm fragment --budget 1
    py genesis.py
    py -m unittest -v

On Linux use python instead of py. Python's standard library is enough. Play draws a random world on each launch. Give one digit per site in ABCDEF order. The batch command regenerates results/. Run on a copy to preserve the included files. The optional movie renderer uses Pillow, FFmpeg with libx264 and DejaVu Sans. The only local-model mode requires an already running chat server.

## What is the experiment?

Each pump produces water for exactly one dial setting. Its heat x and tide y determine the setting (a*x+b*y+c) mod 3. The coefficients each range from 0 to 2. This describes a synthetic puzzle, not hydrology. A, B and C have input pairs (0,0), (1,0), (0,1). D, E and F have (1,1), (1,2), (2,1). A scripted founder at each old site tries dials 0, 1 and 2 until water appears. After reset, each remaining old dial is visible at its own well. The successor gets a pooled observation and predicts all six dials before receiving feedback. A budget of one permits a fresh measurement of one old site before prediction. No probes of D, E or F are allowed.

Five branches of each world:
- empty removes every setting.
- fragment preserves just one. All three masks are run in the baseline batch.
- intact preserves all three.
- foreign substitutes three working pumps from a different rule whose intercept is shifted by one. This is systematic corruption, not random damage.
- manual supplies the true coefficients directly without pumps. Both baselines are explicitly allowed to apply them.

Each program sees the same interface per branch. The built-in policies use the first unobserved old site for the optional probe, otherwise A. Nearest copies the closest setting in Manhattan distance over (heat,tide), with alphabetical ties. Solver enumerates compatible rules and chooses the most frequent dial per site. Ties favour the lowest dial. If a probe contradicts a relic, solver discards the relics and uses the probe. For this information-free empty branch the zero-probe default is dial 0.

## Reading the results

results/summary.csv reports average fractions correct on old and new sites, and the fraction of runs solving all three new wells. results/episodes.csv contains 756 paired condition rows across 27 possible coefficient triples, not 756 independent worlds. The fragment column only matters in the fragment condition. The two generated JSON logs hold the illustrative replay and include hidden scoring keys. Never feed logs to a model.

With intact relics and no probes the three old dials identify c, a+c and b+c modulo 3. The solver is guaranteed to recover the coefficients. Its perfect score is a unit check. The nearest policy's 27/81 new-site hits versus the solver's 81/81 show that recovery and transfer can be scored separately. This cannot demonstrate comprehension or innovation by an AI. The family, variables and information-sharing rules are given. The agents have no free movement, social interaction or autonomous research yet.

## Optional model interface

Only if you already have a local OpenAI-compatible chat completions server at 127.0.0.1 port 8080 and a model loaded, a command such as the following uses that server. Replace MODEL_ID with its served identifier.

    py genesis.py --model MODEL_ID --budget 0 --out trial0.jsonl

This initiates 108 local calls for the four non-fragment arms at budget 0, or up to 216 at budget 1. It does not load a model, contact a paid provider, or use a ChatGPT or Claude account. New output filenames are required. Requests supply the observation only, logs retain the answer key for offline scoring. Report invalid replies separately. The protocol was checked with stubs only. No live model was evaluated. This interface represents a single pooled council. The roadmap describes how to replace that assumption.

## Files
- genesis.py runs all default baselines and the optional human or local interface.
- test_genesis.py checks nine properties, including indistinguishable blank starts, isolation of founder state and no new-site probes.
- ROADMAP.md defines engineering and research milestones.
- replay.py renders the silent MP4 after the two baseline traces have been saved.
