import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultState } from '../src/core/store.js';
import { renderScene } from '../src/scene/scene-view.js';

test('scene renders four seed notebooks and the five main hotspots', () => {
  const state = createDefaultState();
  const view = { decorate: false, selectedObjectId: null };
  const html = renderScene(state, view, id => state.notebooks.find(book => book.id === id));
  assert.equal((html.match(/class="scene-object notebook-object/g) || []).length, 4);
  assert.equal((html.match(/class="scene-object scene-hotspot/g) || []).length, 5);
  assert.equal((html.match(/class="prop-art"/g) || []).length, 5);
  assert.match(html, /<svg viewBox="0 0 260 210"/);
  assert.match(html, /Decorar mesa/);
  assert.match(html, /Janela/);
  assert.match(html, /Estante/);
});

test('scene safely escapes user notebook text', () => {
  const state = createDefaultState();
  state.notebooks[0].title = '<img src=x onerror=alert(1)>';
  const html = renderScene(state, { decorate: false, selectedObjectId: null }, id => state.notebooks.find(book => book.id === id));
  assert.doesNotMatch(html, /<img src=x onerror/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});
