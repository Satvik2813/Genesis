'use strict';
// Loads the engine embedded in index.html without a DOM.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DEFAULT_HTML = path.resolve(__dirname, '..', '..', 'index.html');

function htmlPath(override) {
  return path.resolve(override || process.env.GENESIS_HTML || DEFAULT_HTML);
}

function extractEngine(html) {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter(m => /(?:^|\s)id\s*=\s*(?:"engine"|'engine'|engine(?=\s|$))/i.test(m[1]));
  if (scripts.length !== 1) {
    throw new Error(`Expected exactly one <script id="engine">, found ${scripts.length}`);
  }
  return scripts[0][2];
}

function loadEngine(override) {
  const file = htmlPath(override);
  if (!fs.existsSync(file)) {
    throw new Error(`Engine page not found: ${file}. Add root index.html or set GENESIS_HTML.`);
  }
  const context = vm.createContext({ module: { exports: {} } });
  // The simulation must not depend on ambient randomness or the wall clock.
  vm.runInContext(`
    Math.random = () => { throw new Error('Engine used Math.random'); };
    globalThis.Date = new Proxy(Date, {
      get() { throw new Error('Engine used Date'); },
      apply() { throw new Error('Engine used Date'); },
      construct() { throw new Error('Engine used Date'); },
    });
  `, context);
  vm.runInContext(extractEngine(fs.readFileSync(file, 'utf8')), context,
    { filename: `${file}#engine`, timeout: 10000 });
  const engine = context.module.exports;
  if (typeof engine.World !== 'function') throw new Error('Engine did not export World');
  return engine;
}

module.exports = { extractEngine, htmlPath, loadEngine };
