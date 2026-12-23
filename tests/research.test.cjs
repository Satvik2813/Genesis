'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadEngine } = require('../research/lib/load-engine.cjs');
const { parseSeeds, runExperiment } = require('../research/light-experiment.cjs');

const { World } = loadEngine();
const research = path.resolve(__dirname, '..', 'research');
const CLI = path.join(research, 'light-experiment.cjs');
const REFERENCE = path.join(research, 'pump_reference.py');
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
const parse = text => {
  const [head, ...rows] = text.trim().split('\n').map(line => line.split(','));
  return rows.map(row => Object.fromEntries(head.map((name, i) => [name, row[i]])));
};

test('checked-in example is reproduced byte for byte', () => {
  const result = cli('--seeds', '0-3', '--ticks', '288', '--weather', 'auto');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, fs.readFileSync(path.join(research, 'examples', 'light-modes-auto.csv'), 'utf8'));
});

test('light modes are paired on weather and conserve water', () => {
  const rows = parse(cli('--seeds', '0-9', '--ticks', '432', '--weather', 'auto').stdout);
  assert.equal(rows.length, 30);
  for (let i = 0; i < rows.length; i += 3) {
    const block = rows.slice(i, i + 3);
    assert.equal(block.map(r => r.light_mode).join(), 'sun,shade,cycle');
    for (const key of ['seed', 'weather_sequence', 'rain_in', 'outcome_group']) {
      assert.equal(new Set(block.map(r => r[key])).size, 1, key);
    }
    for (const r of block) {
      const balance = Number(r.delivered) + Number(r.water_left) + Number(r.evaporated) - Number(r.rain_in);
      assert.ok(Math.abs(balance - 8) < 1e-5);
    }
    assert.equal(Number(block[1].delivered), 0);
  }
});

test('identical seeds collapse to one outcome under forced weather', () => {
  const fixed = runExperiment(World, { seeds: parseSeeds('0-19'), ticks: 144, weather: 'Clear' });
  assert.equal(fixed.distinct, 1);
  assert.equal(fixed.differences.length, 1);
  assert.ok(fixed.rows.every(row => row.at(-1) === 20));
  const auto = runExperiment(World, { seeds: parseSeeds('0-19'), ticks: 432, weather: 'auto' });
  assert.ok(auto.distinct > 1 && auto.distinct <= 20);
  assert.equal(auto.differences.length, auto.distinct);
});

test('experiment CLI rejects invalid options', () => {
  for (const args of [['--seeds', '1,1'], ['--seeds', '5-2'], ['--seeds', '1000000'], ['--seeds', ''],
    ['--ticks', '0'], ['--ticks', '1.5'], ['--weather', 'Snow'], ['--unknown']]) {
    const result = cli(...args);
    assert.equal(result.status, 1, args.join(' '));
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^Error: /);
  }
});

const python = [process.env.PYTHON, 'python3', 'python'].filter(Boolean)
  .find(command => spawnSync(command, ['-c', 'import sys; sys.exit(sys.version_info < (3, 8))']).status === 0);

test('engine agrees with the Python clear-day reference on every tick',
  { skip: python ? false : 'Python 3.8 or later not found' }, () => {
    for (const mode of ['sun', 'shade', 'cycle']) {
      const result = spawnSync(python, [REFERENCE, '--mode', mode, '--ticks', '288'], { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
      const rows = parse(result.stdout);
      assert.equal(rows.length, 288);
      const w = new World();
      w.action('weather', 'Clear');
      w.action('shade', mode);
      const p = w.wells[w.hubs[0]];
      for (const row of rows) {
        w.step();
        assert.equal(Number(row.tick), w.t);
        for (const [name, actual] of [['light', w.light], ['temperature', p.temp],
          ['delivered', w.tank], ['water', w.water]]) {
          assert.ok(Math.abs(Number(row[name]) - actual) < 1e-9,
            `${mode} tick ${w.t} ${name}: reference ${row[name]}, engine ${actual}`);
        }
      }
    }
  });
