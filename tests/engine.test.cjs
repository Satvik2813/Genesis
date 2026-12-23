'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { extractEngine, loadEngine } = require('../research/lib/load-engine.cjs');

const { World, DAY, MAX_TICKS, MAX_ACTIONS, noise } = loadEngine();
const SEEDS = [0, 1, 2, 7, 42, 2813, 65535, 123456, 777777, 999999];
const WEATHERS = ['auto', 'Clear', 'Rain', 'Flood', 'Drought'];
const PRICES = { Pump: [3, 2], Lab: [5, 4], Solar: [2, 3], Cabin: [4, 1] };

const snap = value => JSON.stringify(value);
const sha = value => crypto.createHash('sha256').update(snap(value)).digest('hex');
const run = (w, ticks) => { while (ticks-- > 0) w.step(); return w; };
const near = (a, b, message, tolerance = 1e-9) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${message}: ${a} vs ${b}`);
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
const buildable = (w, floor = w.level) =>
  w.tiles.find(v => v.y > Math.max(0, floor) && v.y <= 4 && !v.build && !v.trees && !v.ore);

function random(seed) { // Test-only generator, separate from engine noise.
  let x = seed + 1;
  return n => { x = (Math.imul(x, 48271) >>> 0) % 2147483647 || 1; return x % n; };
}

// Drives a mix of valid and rejected actions through the public interface.
function play(seed, ticks) {
  const w = new World(seed), pick = random(seed), rejected = [];
  const rest = () => snap({ ...w, tiles: null });
  let tiles = snap(w.tiles); // Cached: only an accepted action may change tiles.
  const ops = ['gather', 'gather', 'gather', 'Pump', 'Lab', 'Solar', 'Cabin', 'weather', 'shade'];
  for (let i = 0; i < ticks; i++) {
    for (let j = pick(3); j > 0; j--) {
      const op = ops[pick(ops.length)];
      let arg = pick(w.tiles.length);
      if (op === 'weather') arg = WEATHERS[pick(5)];
      else if (op === 'shade') arg = ['sun', 'shade', 'cycle'][pick(3)];
      else if (pick(4)) {
        const options = w.tiles.filter(v => v.y > Math.max(0, w.level) && !v.build
          && (op === 'gather' ? v.trees || v.ore : v.y <= 4 && !v.trees && !v.ore));
        if (options.length) arg = options[pick(options.length)].id;
      }
      const before = rest();
      let error;
      try { w.action(op, arg); } catch (caught) { error = caught; }
      if (error) {
        rejected.push(error.message);
        assert.equal(rest(), before, `rejected ${op} changed state`);
        assert.equal(snap(w.tiles), tiles, `rejected ${op} changed tiles`);
      } else if (op !== 'weather' && op !== 'shade') tiles = snap(w.tiles);
    }
    w.step();
  }
  assert.equal(snap(w.tiles), tiles, 'a step changed tiles');
  return { w, rejected };
}

function checkMaterials(w) {
  assert.equal(sum(w.tiles, 'ore') + w.ore + w.spentOre, w.startOre, 'ore');
  assert.equal(sum(w.tiles, 'trees') + w.wood + w.spentWood, w.startTimber, 'wood');
  assert.ok(w.wood >= 0 && w.ore >= 0 && w.tiles.every(v => v.ore >= 0 && v.trees >= 0));
}

function checkWater(w) {
  near(w.water + w.tank + w.evaporated, 8 + w.rainIn, `water balance at tick ${w.t}`, 1e-8);
  assert.ok(w.water >= -1e-12, `negative water ${w.water}`);
  const wells = Object.values(w.wells);
  near(sum(wells, 'total'), w.tank, 'well totals');
  for (const p of wells) {
    assert.ok(p.flow >= 0 && p.delivered <= 4 + 1e-12);
    near(p.work, 15 * p.total, 'pump work', 1e-8);
    assert.ok(p.work <= p.heat + 1e-9, 'work exceeds incident heat');
  }
}

test('loader requires exactly one engine script', () => {
  assert.equal(extractEngine('<script>no</script><script id="engine">yes</script>'), 'yes');
  assert.equal(extractEngine("<script type='text/javascript' id='engine'>yes</script>"), 'yes');
  assert.throws(() => extractEngine('<script data-id="engine">no</script>'), /found 0/);
  assert.throws(() => extractEngine('<script id="engine"></script><script id="engine"></script>'), /found 2/);
  assert.throws(() => loadEngine('/nonexistent/index.html'), /not found/);
});

test('seed validation', () => {
  for (const seed of [-1, 1000000, 1.5, NaN, '1', null]) {
    assert.throws(() => new World(seed), /Seed must be/);
  }
});

test('noise is deterministic and within [0, 1)', () => {
  const other = loadEngine();
  for (const seed of SEEDS) for (let n = 0; n < 500; n++) {
    const value = noise(seed, n, 25);
    assert.ok(value >= 0 && value < 1);
    assert.equal(value, other.noise(seed, n, 25));
  }
});

test('terrain is valid and reproducible across seeds', () => {
  const other = loadEngine(), hashes = new Set();
  for (const seed of SEEDS) {
    const w = new World(seed);
    assert.equal(w.tiles.length, 56 * 56);
    assert.equal(snap(w), snap(new other.World(seed)), `seed ${seed} differs between contexts`);
    w.tiles.forEach((v, id) => {
      assert.ok(v.id === id && v.id === v.j * 56 + v.i);
      assert.ok(v.x === v.i - 27.5 && v.z === v.j - 27.5);
      assert.ok(v.y >= -2 && v.y <= 12 && Number.isInteger(v.y * 2));
      const kinds = v.y <= 0 ? ['River', 'Ocean'] : v.y <= 1 ? ['Beach']
        : v.y >= 8 ? ['Summit'] : v.y >= 4 ? ['Ridge'] : ['Forest', 'Meadow'];
      assert.ok(kinds.includes(v.kind), `${v.kind} at height ${v.y}`);
      assert.ok(v.kind === 'Forest' ? v.trees >= 1 && v.trees <= 3 : v.trees === 0);
      assert.ok(v.ore === 0 || (v.y >= 3 && v.ore >= 3 && v.ore <= 8));
    });
    for (const kind of ['River', 'Ocean', 'Beach', 'Forest', 'Meadow', 'Ridge']) {
      assert.ok(w.tiles.some(v => v.kind === kind), `seed ${seed} has no ${kind}`);
    }
    assert.ok(w.tiles.some(v => v.ore), `seed ${seed} has no ore`);
    assert.equal(w.hubs.map(id => w.tiles[id].build).join(), 'Pump,Lab,Solar,Cabin');
    assert.equal(new Set(w.hubs).size, 4);
    assert.ok(w.hubs.every(id => w.tiles[id].y >= 1.5 && w.tiles[id].y <= 2.5));
    hashes.add(sha(w.tiles));
  }
  assert.equal(hashes.size, SEEDS.length, 'seeds should give different terrain');
});

test('terrain matches the genesis.tidewell/1 fingerprint', () => {
  // A mismatch breaks replay of exported runs. Bump the engine version if intended.
  assert.equal(new World().record().version, 'genesis.tidewell/1');
  assert.equal(sha(SEEDS.map(seed => new World(seed).tiles)), 'c38a0f21391d4ad92989bfcca0b230234bba912d3267bc39d257fa16bda93b70');
});

test('each build charges its exact price and installs once', () => {
  for (const seed of SEEDS) for (const [op, [wood, ore]] of Object.entries(PRICES)) {
    const w = new World(seed), v = buildable(w), before = JSON.parse(snap(w));
    w.action(op, v.id);
    assert.equal(w.wood, before.wood - wood);
    assert.equal(w.ore, before.ore - ore);
    assert.equal(w.energy, before.energy - 4);
    assert.equal(w.spentWood, wood);
    assert.equal(w.spentOre, ore);
    assert.equal(w.tiles[v.id].build, op);
    assert.equal(w.hubs.at(-1), v.id);
    assert.equal(Object.keys(w.wells).length, op === 'Pump' ? 2 : 1);
    assert.equal(snap(w.actions), snap([[0, op, v.id]]));
    before.tiles[v.id].build = op;
    assert.equal(snap(w.tiles), snap(before.tiles), 'only the selected tile may change');
    checkMaterials(w);
  }
});

test('gathering moves one unit for one energy and takes ore first', () => {
  for (const seed of SEEDS) {
    const w = new World(seed);
    const forest = w.tiles.find(v => v.trees && !v.ore), mine = w.tiles.find(v => v.ore);
    let count = forest.trees;
    for (let i = 1; i <= count; i++) {
      w.action('gather', forest.id);
      assert.equal(snap([w.wood, w.ore, w.energy, forest.trees]), snap([13 + i, 12, 45 - i, count - i]));
    }
    assert.throws(() => w.action('gather', forest.id), /forest or mineral/);
    const { energy } = w, { ore, trees } = mine;
    w.action('gather', mine.id);
    assert.equal(snap([w.ore, w.energy, mine.ore, mine.trees]), snap([13, energy - 1, ore - 1, trees]));
    checkMaterials(w);
  }
  let found = 0;
  for (const seed of SEEDS) {
    const w = new World(seed), both = w.tiles.find(v => v.ore && v.trees);
    if (!both) continue;
    found++;
    const { ore, trees } = both;
    for (let i = 0; i < ore; i++) w.action('gather', both.id);
    assert.equal(snap([both.ore, both.trees, w.wood]), snap([0, trees, 13]));
    w.action('gather', both.id);
    assert.equal(snap([both.trees, w.wood]), snap([trees - 1, 14]));
  }
  assert.ok(found, 'no mixed deposit exercised');
});

test('rejected actions leave the whole world unchanged', () => {
  const w = run(new World(), 5);
  const reject = (op, arg, pattern) => {
    const before = snap(w);
    assert.throws(() => w.action(op, arg), pattern, `${op} ${String(arg)}`);
    assert.equal(snap(w), before, `${op} ${String(arg)} changed state`);
  };
  const id = test => w.tiles.find(test).id;
  const clear = buildable(w).id;

  for (const arg of ['Snow', '', 'clear', undefined, null, 0]) reject('weather', arg, /Invalid weather/);
  for (const arg of ['dark', '', 'Sun', undefined, null, 0]) reject('shade', arg, /Invalid cover/);
  for (const op of ['gather', 'Pump']) {
    for (const arg of [-1, 3136, 1.5, NaN, Infinity, String(clear), 'length', undefined, null]) {
      reject(op, arg, /dry land/);
    }
    reject(op, w.hubs[0], /dry land/);
    reject(op, id(v => v.kind === 'River'), /dry land/);
    reject(op, id(v => v.kind === 'Ocean'), /dry land/);
  }
  reject('gather', clear, /forest or mineral/);
  reject('Pump', id(v => v.trees), /clear, low/);
  reject('Pump', id(v => v.ore && !v.trees), /clear, low/);
  reject('Pump', id(v => v.y > 4 && !v.ore), /clear, low/);
  for (const op of ['Tower', 'pump', 'toString', 'constructor', '__proto__', '', undefined]) {
    reject(op, clear, /clear, low/);
  }
  for (const [op, [wood, ore]] of Object.entries(PRICES)) {
    for (const [key, value] of [['wood', wood - 1], ['ore', ore - 1], ['energy', 3.99]]) {
      const saved = w[key];
      w[key] = value;
      reject(op, clear, /^Error: Need/);
      w[key] = saved;
    }
  }
  const saved = w.energy;
  w.energy = 0.99;
  reject('gather', id(v => v.trees), /solar power/);
  w.energy = saved;
  w.action('weather', 'Flood');
  const submerged = id(v => v.y > 0 && v.y <= w.level && !v.build);
  reject('Pump', submerged, /dry land/);
  reject('gather', submerged, /dry land/);
});

test('materials, water and energy stay balanced under long mixed play', () => {
  let accepted = 0, rejected = 0;
  for (const seed of SEEDS) {
    const result = play(seed, 300);
    accepted += result.w.actions.length;
    rejected += result.rejected.length;
    checkMaterials(result.w);
    checkWater(result.w);
    assert.ok(result.w.energy >= 0 && result.w.energy <= 250);
  }
  assert.ok(accepted > 100 && rejected > 100, `weak coverage: ${accepted} accepted, ${rejected} rejected`);
});

test('water balances on every tick, including two pumps draining the reservoir', () => {
  let drained = 0;
  for (const seed of [0, 2813, 999999]) for (const weather of WEATHERS) for (const shade of ['sun', 'cycle']) {
    const w = new World(seed);
    w.action('weather', weather);
    w.action('shade', shade);
    w.action('Pump', buildable(w, 1.65).id);
    for (let i = 0, last = 0; i < 6 * DAY; i++, last = w.tank) {
      const { water, tank } = w;
      w.step();
      const rain = w.weather === 'Rain' || w.weather === 'Flood' ? 0.4 : 0;
      const loss = Math.min(water, (w.weather === 'Drought' ? 0.14 : 0.018) * w.sun);
      near(w.water, water + rain - loss - (w.tank - tank), 'tick balance');
      assert.ok(w.tank >= last, 'delivered water decreased');
      checkWater(w);
    }
    if (w.water <= 0.0001) drained++;
  }
  assert.ok(drained > 0, 'reservoir limit was not exercised');
});

test('pump temperature relaxes toward its light-driven target', () => {
  for (const shade of ['sun', 'shade', 'cycle']) {
    const w = new World();
    w.action('weather', 'Clear');
    w.action('shade', shade);
    const p = w.wells[w.hubs[0]];
    for (let i = 0; i < 2 * DAY; i++) {
      const before = p.temp;
      w.step();
      const target = 295 + (w.cover ? 0 : 115 * w.light);
      near(p.temp - target, 0.76 * (before - target), 'relaxation');
      assert.ok(p.temp >= 295 - 1e-9 && p.temp <= 410);
      if (w.cover) assert.equal(p.flow, 0, 'covered pump delivered water');
    }
    if (shade === 'shade') assert.equal(w.tank, 0); else assert.ok(w.tank > 0);
  }
});

test('first heating stroke starts at the pressure threshold', () => {
  const w = new World();
  w.action('weather', 'Clear');
  const p = w.wells[w.hubs[0]], threshold = 295 * 111 / 96;
  let opened = 0;
  while (!opened && w.t < 36) {
    w.step();
    assert.equal(p.flow > 0, p.temp > threshold, `tick ${w.t}`);
    if (p.flow > 0) opened = w.t;
  }
  assert.equal(opened, 4);
  near(p.flow, 4 * (p.temp / threshold - 1), 'first stroke');
});

test('rain, flood and submergence prevent pumping', () => {
  for (const weather of ['Rain', 'Flood']) for (const shade of ['sun', 'cycle']) {
    const w = new World();
    w.action('weather', weather);
    w.action('shade', shade);
    assert.equal(run(w, 2 * DAY).tank, 0);
  }
  const seed = [...Array(100).keys()].find(s => { const w = new World(s); return w.tiles[w.hubs[0]].y === 1.5; });
  const w = new World(seed);
  w.action('weather', 'Flood');
  run(w, 24);
  assert.ok(w.light > 0);
  assert.equal(w.wells[w.hubs[0]].temp, 295);
  assert.equal(w.wells[w.hubs[0]].heat, 0);
});

const weatherState = w => [w.t, w.weather, w.sun, w.light, w.temperature, w.level, w.hour, w.day];

test('automatic weather depends only on seed and tick', () => {
  const seen = new Set(), sequences = new Set();
  for (const seed of SEEDS) {
    const plain = new World(seed), busy = new World(seed);
    busy.action('shade', 'cycle');
    let previous = plain.weather, sequence = '';
    for (let i = 0; i < 6 * DAY; i++) {
      // A renderer may read or export state any number of times between ticks.
      for (let j = i % 4; j > 0; j--) busy.record();
      if (i % 36 === 0) snap(busy);
      if (i === 10) busy.action('Pump', buildable(busy).id);
      if (i === 20) busy.action('gather', busy.tiles.find(v => v.trees).id);
      if (i === 50) busy.action('weather', 'Flood');
      if (i === 90) busy.action('weather', 'auto');
      plain.step();
      busy.step();
      if (i < 50 || i >= 90) assert.equal(snap(weatherState(busy)), snap(weatherState(plain)));
      if (plain.weather !== previous) assert.equal(plain.t % 36, 0, 'change off a window boundary');
      if (plain.t < 36) assert.equal(plain.weather, 'Clear');
      if (plain.t % 36 === 0) sequence += plain.weather + ' ';
      previous = plain.weather;
      seen.add(plain.weather);
    }
    sequences.add(sequence);
  }
  assert.equal([...seen].sort().join(), 'Clear,Drought,Flood,Rain');
  assert.ok(sequences.size > 1);
});

test('reading state between ticks does not change the run', () => {
  const plain = new World(), observed = new World();
  for (let i = 0; i < 300; i++) {
    plain.step();
    observed.step();
    for (let j = 0; j < 3; j++) { observed.record(); snap(observed); }
  }
  assert.equal(snap(observed), snap(plain));
});

test('replay from exported JSON reproduces the exact state', () => {
  const other = loadEngine();
  for (const seed of SEEDS) {
    const { w } = play(seed, 200);
    w.action('shade', 'cycle'); // Two actions on the final tick, in order.
    w.action('shade', 'sun');
    const json = snap(w.record());
    const copy = other.World.replay(JSON.parse(json));
    assert.equal(snap(copy), snap(w), `seed ${seed}`);
    assert.equal(snap(copy.record()), json);
    assert.equal(snap(run(copy, 100)), snap(run(w, 100)), 'continuation differs');
  }
});

test('exported records are independent copies', () => {
  const w = new World();
  w.action('shade', 'cycle');
  const record = w.record();
  record.actions[0][2] = 'shade';
  record.actions.push([0, 'shade', 'sun']);
  assert.equal(snap(w.actions), snap([[0, 'shade', 'cycle']]));
});

test('replay rejects invalid runs', () => {
  const base = { version: 'genesis.tidewell/1', seed: 1, ticks: 10, actions: [] };
  const bad = (patch, pattern) =>
    assert.throws(() => World.replay({ ...base, ...patch }), pattern, snap(patch));
  bad({ version: 'genesis.tidewell/0' }, /Invalid run/);
  for (const run of [undefined, null, 5, 'run', [], {}]) {
    assert.throws(() => World.replay(run), /Invalid run/);
  }
  for (const ticks of [-1, 1.5, '10', 1000001, null, undefined]) bad({ ticks }, /Invalid run/);
  for (const actions of [{}, null, undefined, 'x']) bad({ actions }, /Invalid run/);
  bad({ actions: Array(20001).fill([0, 'shade', 'sun']) }, /Invalid run/);
  for (const seed of [undefined, null, '1', '', -1, 1000000, 1.5, NaN, true, [1]]) {
    bad({ seed }, /Invalid run: seed/);
  }
  const { seed, ...seedless } = base;
  assert.throws(() => World.replay(seedless), /Invalid run: seed/);
  for (const action of [[11, 'shade', 'sun'], [-1, 'shade', 'sun'], ['0', 'shade', 'sun'],
    [0, 5, 'sun'], [0, 'shade', null], [0, 'shade'], [0, 'shade', 'sun', 1], null, 'abc', {}]) bad({ actions: [action] }, /Invalid action/);
  bad({ actions: [[5, 'shade', 'sun'], [4, 'shade', 'sun']] }, /Invalid action/);
  bad({ actions: [[0, 'shade', 'dark']] }, /Invalid cover/);
  bad({ actions: [[0, 'weather', 'Snow']] }, /Invalid weather/);
  bad({ actions: [[0, 'Pump', 1e9]] }, /dry land/);
  bad({ actions: [[0, 'gather', '5']] }, /dry land/);
  const site = buildable(new World(1)).id;
  bad({ actions: [[0, 'Tower', site]] }, /clear, low/);
  bad({ actions: [[0, 'Pump', site], [1, 'Pump', site]] }, /dry land/);
});

test('action limit is enforced and a full run still replays', () => {
  const w = new World();
  for (let i = 0; i < MAX_ACTIONS; i++) w.action('shade', i % 2 ? 'sun' : 'cycle');
  w.step();
  const before = snap(w);
  assert.throws(() => w.action('shade', 'sun'), /Action limit/);
  assert.equal(snap(w), before);
  assert.equal(snap(World.replay(JSON.parse(snap(w.record())))), before);
});

test('tick limit is enforced and a full run still replays', () => {
  const record = { version: 'genesis.tidewell/1', seed: 2813, ticks: MAX_TICKS, actions: [[0, 'shade', 'cycle']] };
  const w = World.replay(record), before = snap(w);
  assert.equal(w.t, MAX_TICKS);
  assert.throws(() => w.step(), /Tick limit/);
  assert.equal(snap(w), before);
  assert.equal(snap(w.record()), snap(record));
});

test('export refuses a run beyond the replay limits', () => {
  const late = new World(), busy = new World();
  late.t = MAX_TICKS + 1;
  busy.actions = Array(MAX_ACTIONS + 1).fill([0, 'shade', 'sun']);
  for (const w of [late, busy]) assert.throws(() => w.record(), /replay limit/);
});

test('day-one clear deliveries keep their v1 values', () => {
  for (const [mode, expected] of [['sun', '0.7911'], ['cycle', '1.0939'], ['shade', '0.0000']]) {
    const w = new World();
    w.action('weather', 'Clear');
    w.action('shade', mode);
    assert.equal(run(w, DAY).tank.toFixed(4), expected, mode);
  }
});

test('v1 convention: low is the last refill temperature, not the minimum', () => {
  const w = new World();
  w.action('weather', 'Clear');
  const p = w.wells[w.hubs[0]];
  let last = p.temp, coldest = p.temp;
  for (let i = 0; i < 2 * DAY; i++) {
    w.step();
    if (p.temp < 309) last = p.temp;
    if (w.t > DAY / 2) coldest = Math.min(coldest, p.temp);
    assert.equal(p.low, last);
    if (w.t > DAY && p.flow > 0) { assert.ok(p.low > coldest + 10); return; }
  }
  assert.fail('pump did not reopen on day two');
});

test('v1 convention: the lowest tile ID draws scarce water first', () => {
  const w = new World(), hub = w.hubs[0];
  w.action('weather', 'Clear');
  const site = w.tiles.find(v => v.id < hub && v.y > w.level && v.y <= 4 && !v.build && !v.trees && !v.ore);
  w.action('Pump', site.id); // Built later, but with a lower ID.
  run(w, 4);
  w.water = 0.05;
  w.step();
  assert.ok(w.wells[site.id].flow > 0.03);
  assert.equal(w.wells[hub].flow, 0);
});
