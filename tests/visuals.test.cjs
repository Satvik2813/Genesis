'use strict';
// Static checks only. Rendering needs a browser and is not covered here.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { htmlPath } = require('../research/lib/load-engine.cjs');

const html = fs.readFileSync(htmlPath(), 'utf8');
const vendor = path.resolve(__dirname, '..', 'vendor');
const listed = [...fs.readFileSync(path.join(vendor, 'README.md'), 'utf8')
  .matchAll(/^([0-9a-f]{64}) {2}(\S+)$/gm)].map(m => [m[2], m[1]]);

test('vendored libraries match their recorded checksums', () => {
  assert.equal(listed.length, 4);
  for (const [file, hash] of listed) {
    const bytes = fs.readFileSync(path.join(vendor, file));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), hash, file);
  }
});

test('the page loads only listed local libraries, never a remote one', () => {
  const used = [...html.matchAll(/script\('([^']+\.js)'\)/g)].map(m => m[1]);
  assert.equal(used.sort().join(), listed.map(([file]) => file).sort().join());
  assert.doesNotMatch(html, /https?:\/\//);
  const tags = [...html.matchAll(/<script\b[^>]*\ssrc\s*=\s*["']?([^"'\s>]+)[^>]*>/gi)].map(m => m[1]);
  assert.deepEqual(tags, ['society.js'], 'only this local script tag is allowed');
  assert.match(html, /<script src="society\.js"><\/script>\s*<\/body>\s*<\/html>\s*$/, 'society.js must load last');
});

test('citizen overlay hook runs once per draw, after the camera is set', () => {
  assert.equal(html.split('window.drawCitizens?.(point,world)').length, 2);
  const draw = html.slice(html.indexOf('function draw(ms){'), html.indexOf('// WebGL view'));
  assert.ok(draw.indexOf('paint()') < draw.indexOf('window.drawCitizens?.(point,world)'));
});

test('page scripts parse', () => {
  const scripts = [...html.matchAll(/<script\b(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 2);
  for (const [, source] of scripts) new vm.Script(source);
});
