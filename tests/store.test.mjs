import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultState, createStore, normalizeState, STORAGE_KEY } from '../src/core/store.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
    removeItem(key) { map.delete(key); },
    map
  };
}

test('default state seeds independent notebooks and scene objects', () => {
  const state = createDefaultState(new Date('2026-12-25T12:00:00Z'));
  assert.equal(state.schemaVersion, 2);
  assert.equal(state.notebooks.length, 4);
  assert.ok(state.notebooks.every(book => Array.isArray(book.pages)));
  assert.ok(state.scene.objects.window);
  assert.ok(state.scene.objects.shelf);
});

test('store creates a notebook and persists its independent scene object', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const book = store.addNotebook({ title: 'Projetos', category: 'Pessoal', cover: '#abcabc' });
  const state = store.getState();
  assert.ok(state.notebooks.some(item => item.id === book.id));
  const sceneObject = { id: `object-${book.id}`, type: 'notebook', notebookId: book.id, x: 84, y: 72, scale: 1, rotation: 0, visible: true };
  store.updateScene({ objects: { ...state.scene.objects, [sceneObject.id]: sceneObject } });
  assert.equal(store.getState().scene.objects[sceneObject.id].notebookId, book.id);
  const reloaded = createStore(storage).getState();
  assert.ok(reloaded.notebooks.some(item => item.id === book.id));
  assert.equal(reloaded.scene.objects[sceneObject.id].notebookId, book.id);
  assert.ok(storage.getItem(STORAGE_KEY));
});

test('store adds pages to only the selected notebook', () => {
  const store = createStore(memoryStorage());
  const [first, second] = store.getState().notebooks;
  const page = store.addPage(first.id, { title: 'Meu tracker', type: 'tracker' });
  const state = store.getState();
  assert.ok(state.notebooks.find(book => book.id === first.id).pages.some(item => item.id === page.id));
  assert.equal(state.notebooks.find(book => book.id === second.id).pages.length, second.pages.length);
});

test('scene objects are clamped to safe positions and scales', () => {
  const raw = createDefaultState();
  raw.scene.objects.window = { ...raw.scene.objects.window, x: 900, y: -10, scale: 10, rotation: 999 };
  const state = normalizeState(raw);
  assert.equal(state.scene.objects.window.x, 100);
  assert.equal(state.scene.objects.window.y, 0);
  assert.equal(state.scene.objects.window.scale, 1.5);
  assert.equal(state.scene.objects.window.rotation, 360);
});

test('backup export and import preserve notebooks and scene preferences', () => {
  const first = createStore(memoryStorage());
  first.addNotebook({ title: 'Backup teste', cover: '#ccbbaa' });
  first.updateScene({ tone: 'evening', wood: 'walnut' });
  const backup = first.exportJSON();
  const second = createStore(memoryStorage());
  second.importJSON(backup);
  const state = second.getState();
  assert.ok(state.notebooks.some(book => book.title === 'Backup teste'));
  assert.equal(state.scene.tone, 'evening');
  assert.equal(state.scene.wood, 'walnut');
});

test('invalid backup is rejected without replacing existing data', () => {
  const store = createStore(memoryStorage());
  const count = store.getState().notebooks.length;
  assert.throws(() => store.importJSON('{"hello":true}'), /inválido/i);
  assert.equal(store.getState().notebooks.length, count);
});

test('custom scene objects are normalized to safe ranges', () => {
  const state = normalizeState({
    notebooks: [],
    scene: { customObjects: [{ id: 'vase-1', label: 'Vaso', emoji: '🪴', x: 500, y: -20, scale: 9, rotation: 900 }] }
  });
  const object = state.scene.customObjects[0];
  assert.equal(object.x, 100);
  assert.equal(object.y, 0);
  assert.equal(object.scale, 1.5);
  assert.equal(object.rotation, 360);
  assert.equal(object.visible, true);
});

