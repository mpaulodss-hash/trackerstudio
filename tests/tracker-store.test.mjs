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
  assert.deepEqual(reloaded.trackerEntries['2026-12-25'].legendIds, ['done', 'rest']);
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



test('switching selection mode never rewrites history, including after reload', () => {
  const storage = memoryStorage();
  const id = 'book-habits', pageId = 'page-habits-1', date = '2026-03-01';
  let store = createStore(storage);
  const getPage = () => store.getState().notebooks.find(b => b.id === id).pages[0];
  store.setTrackerEntry(id, pageId, date, { legendIds: ['done', 'rest'] });
  store.updateTrackerDefinition(id, pageId, { ...getPage().tracker, allowMultiple: false });
  store.setTrackerEntry(id, pageId, date, { note: 'nota editada' });
  store.setTrackerEntry(id, pageId, '2026-03-02', { legendIds: ['done', 'rest'] });
  store = createStore(storage);
  assert.deepEqual(getPage().trackerEntries[date].legendIds, ['done', 'rest']);
  assert.deepEqual(getPage().trackerEntries['2026-03-02'].legendIds, ['done']);
  store.updateTrackerDefinition(id, pageId, { ...getPage().tracker, allowMultiple: true });
  assert.deepEqual(getPage().trackerEntries[date].legendIds, ['done', 'rest']);
});

test('archiving and restoring a legend preserves records and metadata', () => {
  const storage = memoryStorage();
  let store = createStore(storage);
  const id = 'book-habits', pageId = 'page-habits-1', date = '2026-03-01';
  const getPage = () => store.getState().notebooks.find(b => b.id === id).pages[0];
  const original = getPage().tracker;
  store.setTrackerEntry(id, pageId, date, { legendIds: ['rest'] });
  store.updateTrackerDefinition(id, pageId, { ...original, legends: original.legends.filter(l => l.id !== 'rest') });
  store = createStore(storage);
  assert.deepEqual(getPage().trackerEntries[date].legendIds, ['rest']);
  assert.equal(getPage().tracker.archivedLegends.find(l => l.id === 'rest').label, 'Descanso');
  store.setTrackerEntry(id, pageId, date, { note: 'ainda salvo' });
  store.updateTrackerDefinition(id, pageId, original);
  assert.deepEqual(getPage().trackerEntries[date].legendIds, ['rest']);
  assert.equal(getPage().tracker.archivedLegends.some(l => l.id === 'rest'), false);
});

test('editing a note with numeric input hidden preserves the prior value', () => {
  const storage = memoryStorage();
  let store = createStore(storage);
  const id = 'book-habits', pageId = 'page-habits-1', date = '2026-03-01';
  const getPage = () => store.getState().notebooks.find(b => b.id === id).pages[0];
  store.updateTrackerDefinition(id, pageId, { ...getPage().tracker, numericField: { enabled: true, label: 'Horas' } });
  store.setTrackerEntry(id, pageId, date, { value: '7.5', note: 'antes' });
  store.updateTrackerDefinition(id, pageId, { ...getPage().tracker, numericField: { enabled: false, label: 'Horas' } });
  store.setTrackerEntry(id, pageId, date, { note: 'depois' });
  store = createStore(storage);
  store.updateTrackerDefinition(id, pageId, { ...getPage().tracker, numericField: { enabled: true, label: 'Horas' } });
  assert.equal(getPage().trackerEntries[date].value, 7.5);
  assert.equal(getPage().trackerEntries[date].note, 'depois');
  store.setTrackerEntry(id, pageId, date, { value: '' });
  assert.equal(getPage().trackerEntries[date].value, null);
});

test('fresh and invalid storage initialize trackers before first interaction', () => {
  const storage = memoryStorage();
  const getTracker = store => store.getState().notebooks.find(b => b.id === 'book-habits').pages[0].tracker;
  assert.equal(getTracker(createStore(storage)).legends.length, 3);
  storage.setItem('tracker-studio:prototype:v1', 'not-json');
  assert.equal(getTracker(createStore(storage)).legends.length, 3);
});

test('invalid day cannot be saved and note-only day stays available', () => {
  const store = createStore(memoryStorage());
  const id = 'book-habits', pageId = 'page-habits-1';
  store.setTrackerEntry(id, pageId, '2026-02-29', { note: 'invalid' });
  store.setTrackerEntry(id, pageId, '2026-02-28', { note: 'válido' });
  const entries = store.getState().notebooks.find(b => b.id === id).pages[0].trackerEntries;
  assert.deepEqual(Object.keys(entries), ['2026-02-28']);
  assert.equal(entries['2026-02-28'].note, 'válido');
});
