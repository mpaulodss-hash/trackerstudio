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
    addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); },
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
  const source = fs.readFileSync(path.join(srcDir, 'main.js'), 'utf8').replace(/^import '\.\/(?:styles|journal-editor)\.css';\s*/gm, '');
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
    assert.match(stubs.app.innerHTML, /scene-theme-rose/);
    assert.match(stubs.app.innerHTML, /rose-notebook\.svg/);
    function click(action, dataset = {}) {
      const target = { dataset: { action, ...dataset }, classList: { contains: () => false }, closest(selector) { return selector === '[data-action]' ? this : null; } };
      for (const handler of stubs.app.listeners.click || []) handler({ target, preventDefault() {} });
    }
    click('open-notebook',{id:'book-habits'});
    assert.match(stubs.app.innerHTML,/rose-cover-stage/);
    click('edit-notebook',{id:'book-habits'});
    assert.match(stubs.app.innerHTML,/Design da capa Rosé/);
    assert.match(stubs.app.innerHTML,/Cor do título/);
    click('close-modal');
    click('open-page', { bookId: 'book-habits', pageId: 'page-habits-1' });
    assert.match(stubs.app.innerHTML, /journal-grid/);
    assert.match(stubs.app.innerHTML, /Folha 1 de 2/);
    assert.match(stubs.app.innerHTML, /data-page-turn="open"/);
    click('turn-page',{delta:'1'});
    assert.match(stubs.app.innerHTML, /Folha 2 de 2/);
    assert.match(stubs.app.innerHTML, /data-page-turn="next"/);
    click('turn-page',{delta:'1'});
    assert.match(stubs.app.innerHTML, /Folha 2 de 2/);
    click('turn-page',{delta:'-1'});
    assert.match(stubs.app.innerHTML, /Folha 1 de 2/);
    assert.match(stubs.app.innerHTML, /data-page-turn="previous"/);
    click('journal-focus');
    assert.match(stubs.app.innerHTML, /journal-grid-expanded/);
    assert.match(stubs.app.innerHTML, /data-action="edit-tracker-entry"/);
    click('journal-focus');
    click('journal-grid-settings');
    assert.match(stubs.app.innerHTML, /Largura das colunas/);
    assert.match(stubs.app.innerHTML, /Espaço vertical/);
    click('journal-toggle');
    assert.match(stubs.app.innerHTML, /data-action="edit-tracker-entry"/);
    click('journal-toggle');
    assert.match(stubs.app.innerHTML, /Concluir edição/);
    click('turn-page',{delta:'1'});
    assert.match(stubs.app.innerHTML, /Folha 1 de 2/);
    assert.doesNotMatch(stubs.app.innerHTML, /data-action="edit-tracker-entry"/);
  } finally {
    globalThis.document = previous.document;
    globalThis.window = previous.window;
    if (previous.localStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous.localStorage;
    fs.rmSync(mainPath, { force: true });
  }
});


