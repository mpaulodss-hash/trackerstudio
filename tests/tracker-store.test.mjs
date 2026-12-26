import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createDefaultState, normalizeState } from '../src/core/store.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    values
  };
}

test('tracker pages receive a default definition and an empty date map', () => {
  const state = normalizeState(createDefaultState(new Date('2026-04-01T12:00:00Z')));
  const page = state.notebooks.find(book => book.id === 'book-habits').pages[0];
  assert.equal(page.tracker.year, 2026);
  assert.equal(page.tracker.legends.length, 3);
  assert.deepEqual(page.trackerEntries, {});
});

test('tracker entry and definition changes persist across reloads', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const bookId = 'book-habits';
  const pageId = 'page-habits-1';
  store.setTrackerEntry(bookId, pageId, '2026-12-25', {
    legendIds: ['done', 'rest'],
    value: '7.5',
    note: 'Dia tranquilo'
  });
  const page = store.getState().notebooks.find(book => book.id === bookId).pages.find(item => item.id === pageId);
  store.updateTrackerDefinition(bookId, pageId, {
    ...page.tracker,
    year: 2027,
    allowMultiple: false,
    numericField: { enabled: true, label: 'Horas', unit: 'h' }
  });
  const reloaded = createStore(storage).getState().notebooks.find(book => book.id === bookId).pages.find(item => item.id === pageId);
  assert.equal(reloaded.tracker.year, 2027);
  assert.equal(reloaded.tracker.allowMultiple, false);
  assert.equal(reloaded.tracker.numericField.label, 'Horas');
  assert.deepEqual(reloaded.trackerEntries['2026-12-25'].legendIds, ['done']);
  assert.equal(reloaded.trackerEntries['2026-12-25'].value, 7.5);
  assert.equal(reloaded.trackerEntries['2026-12-25'].note, 'Dia tranquilo');
});

test('clearing a tracker day removes the entry', () => {
  const store = createStore(memoryStorage());
  store.setTrackerEntry('book-habits', 'page-habits-1', '2026-01-01', { legendIds: ['done'] });
  store.setTrackerEntry('book-habits', 'page-habits-1', '2026-01-01', {});
  const page = store.getState().notebooks.find(book => book.id === 'book-habits').pages[0];
  assert.equal(page.trackerEntries['2026-01-01'], undefined);
});

test('tracker changes do not alter unrelated notebook pages', () => {
  const store = createStore(memoryStorage());
  const diaryBefore = store.getState().notebooks.find(book => book.id === 'book-diary').pages[0];
  store.setTrackerEntry('book-habits', 'page-habits-1', '2026-02-03', { legendIds: ['rest'] });
  const diaryAfter = store.getState().notebooks.find(book => book.id === 'book-diary').pages[0];
  assert.equal(diaryAfter.id, diaryBefore.id);
  assert.equal(diaryAfter.title, diaryBefore.title);
  assert.equal(diaryAfter.type, diaryBefore.type);
  assert.deepEqual(diaryAfter.entries, {});
});
