import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(here, '../src');
const mainPath = path.join(srcDir, '__main_smoke_test__.mjs');

function createDocumentStub() {
  const app = {
    html: '',
    listeners: {},
    addEventListener(type, handler) { this.listeners[type] = handler; },
    set innerHTML(value) { this.html = value; },
    get innerHTML() { return this.html; }
  };
  return {
    app,
    document: {
      activeElement: null,
      querySelector(selector) { return selector === '#app' ? app : null; }
    },
    window: { addEventListener() {} }
  };
}

test('main app performs an initial render with the expected workspace', async () => {
  const source = fs.readFileSync(path.join(srcDir, 'main.js'), 'utf8').replace(/^import '\.\/styles\.css';\s*/m, '');
  fs.writeFileSync(mainPath, source);
  const stubs = createDocumentStub();
  const previous = { document: globalThis.document, window: globalThis.window, localStorage: globalThis.localStorage };
  globalThis.document = stubs.document;
  globalThis.window = stubs.window;
  globalThis.localStorage = undefined;
  try {
    await import(`${pathToFileURL(mainPath).href}?smoke=${Date.now()}`);
    assert.match(stubs.app.innerHTML, /Mesa virtual/);
    assert.match(stubs.app.innerHTML, /Seu cantinho/);
    assert.equal((stubs.app.innerHTML.match(/class="scene-object notebook-object/g) || []).length, 4);
    assert.equal((stubs.app.innerHTML.match(/class="scene-object scene-hotspot/g) || []).length, 5);
    assert.match(stubs.app.innerHTML, /Próximos momentos/);
  } finally {
    globalThis.document = previous.document;
    globalThis.window = previous.window;
    if (previous.localStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous.localStorage;
    fs.rmSync(mainPath, { force: true });
  }
});
