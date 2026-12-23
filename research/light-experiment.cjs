#!/usr/bin/env node
'use strict';
// Paired comparison of pump light modes. Each seed is run once per mode from the
// same starting state and under the same weather. See research/README.md.
const fs = require('node:fs');
const { parseArgs } = require('node:util');
const { loadEngine } = require('./lib/load-engine.cjs');

const MODES = ['sun', 'shade', 'cycle'];
const WEATHERS = ['auto', 'Clear', 'Rain', 'Flood', 'Drought'];
const COLUMNS = ['seed', 'weather_mode', 'ticks', 'light_mode', 'delivered', 'delivered_minus_sun',
  'water_left', 'rain_in', 'evaporated', 'outlet_openings', 'reservoir_empty_tick',
  'weather_sequence', 'outcome_group', 'group_size'];
const HELP = `Usage: node research/light-experiment.cjs [options]
  --seeds LIST    comma-separated seeds or inclusive ranges (default 2813)
  --ticks N       ticks per run, 1 to 100000; 144 is one day (default 144)
  --weather MODE  ${WEATHERS.join('|')} (default Clear)
  --out FILE      write CSV to FILE instead of standard output
  --html FILE     page containing the engine (default GENESIS_HTML or root index.html)
  --help`;

function integer(text, name, min, max) {
  const value = Number(text);
  if (!/^\d+$/.test(text) || value < min || value > max) {
    throw new Error(`${name} must be an integer from ${min} to ${max}: ${text}`);
  }
  return value;
}

function parseSeeds(text) {
  const seeds = [];
  for (const part of text.split(',')) {
    const ends = part.trim().split('-');
    if (ends.length > 2) throw new Error(`Invalid seed range: ${part}`);
    const [first, last] = [ends[0], ends[ends.length - 1]].map(s => integer(s, 'Seed', 0, 999999));
    if (last < first) throw new Error(`Invalid seed range: ${part}`);
    if (seeds.length + last - first + 1 > 10000) throw new Error('At most 10000 seeds per run');
    for (let s = first; s <= last; s++) seeds.push(s);
  }
  if (new Set(seeds).size !== seeds.length) throw new Error('Duplicate seeds are not allowed');
  return seeds;
}

function runOne(World, seed, weather, mode, ticks) {
  const w = new World(seed);
  w.action('weather', weather);
  w.action('shade', mode);
  const spans = [], trajectory = [];
  let openings = 0, emptyTick = '';
  for (let i = 0; i < ticks; i++) {
    w.step();
    const span = spans[spans.length - 1];
    if (span && span[0] === w.weather) span[1]++; else spans.push([w.weather, 1]);
    for (const p of Object.values(w.wells)) if (p.flow > 0 && p.delivered === p.flow) openings++;
    if (emptyTick === '' && w.water <= 0.0001) emptyTick = w.t;
    trajectory.push(w.tank.toFixed(9), w.water.toFixed(9));
  }
  return {
    mode, openings, emptyTick, delivered: w.tank, waterLeft: w.water, rainIn: w.rainIn,
    evaporated: w.evaporated, weather: spans.map(s => s.join(':')).join('|'),
    trajectory: trajectory.join(),
  };
}

function runExperiment(World, { seeds, ticks, weather }) {
  const groups = new Map();
  const blocks = seeds.map(seed => {
    const runs = MODES.map(mode => runOne(World, seed, weather, mode, ticks));
    if (new Set(runs.map(r => r.weather)).size !== 1) {
      throw new Error(`Weather differed between light modes for seed ${seed}`);
    }
    // Seeds with the same water trajectories in every mode are one result, not replicates.
    const key = runs.map(r => r.trajectory).join('/');
    if (!groups.has(key)) groups.set(key, { id: groups.size + 1, size: 0 });
    const group = groups.get(key);
    const first = group.size++ === 0;
    for (const r of runs) delete r.trajectory;
    return { seed, runs, group, first };
  });
  const rows = blocks.flatMap(({ seed, runs, group }) => runs.map(r => [
    seed, weather, ticks, r.mode, r.delivered.toFixed(6),
    (r.delivered - runs[0].delivered).toFixed(6), r.waterLeft.toFixed(6), r.rainIn.toFixed(6),
    r.evaporated.toFixed(6), r.openings, r.emptyTick, r.weather, group.id, group.size,
  ]));
  const differences = blocks.filter(b => b.first)
    .map(b => b.runs[2].delivered - b.runs[0].delivered).sort((a, b) => a - b);
  return { rows, seeds: seeds.length, distinct: groups.size, differences };
}

function toCsv(rows) {
  return [COLUMNS, ...rows].map(r => r.join(',')).join('\n') + '\n';
}

function summarize({ seeds, distinct, differences: d }) {
  const mid = d.length >> 1;
  const median = d.length % 2 ? d[mid] : (d[mid - 1] + d[mid]) / 2;
  return `${seeds} seed(s), ${distinct} distinct outcome(s). `
    + `Cycle minus sun over distinct outcomes: min ${d[0].toFixed(6)}, `
    + `median ${median.toFixed(6)}, max ${d[d.length - 1].toFixed(6)}. `
    + 'Descriptive only; identical outcomes are counted once.';
}

function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      seeds: { type: 'string', default: '2813' }, ticks: { type: 'string', default: '144' },
      weather: { type: 'string', default: 'Clear' }, out: { type: 'string' },
      html: { type: 'string' }, help: { type: 'boolean' },
    },
  });
  if (values.help) return console.log(HELP);
  if (!WEATHERS.includes(values.weather)) throw new Error(`Weather must be ${WEATHERS.join(', ')}`);
  const options = {
    seeds: parseSeeds(values.seeds), ticks: integer(values.ticks, 'Ticks', 1, 100000),
    weather: values.weather,
  };
  const result = runExperiment(loadEngine(values.html).World, options);
  const csv = toCsv(result.rows);
  if (values.out) fs.writeFileSync(values.out, csv); else process.stdout.write(csv);
  console.error(summarize(result));
}

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { parseSeeds, runExperiment, summarize, toCsv };
