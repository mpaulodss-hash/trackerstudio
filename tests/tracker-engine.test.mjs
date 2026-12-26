import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDateKey,
  countTrackerDays,
  createTrackerDefinition,
  daysInMonth,
  isValidDateKey,
  normalizeTrackerDefinition,
  normalizeTrackerEntries,
  normalizeTrackerEntry
} from '../src/features/tracker-engine.js';

test('date keys validate real calendar dates including leap years', () => {
  assert.equal(isValidDateKey('2024-02-29'), true);
  assert.equal(isValidDateKey('2025-02-29'), false);
  assert.equal(isValidDateKey('2026-13-01'), false);
  assert.equal(isValidDateKey('2026-04-31'), false);
  assert.equal(isValidDateKey('2026-4-01'), false);
});

test('date helpers build month cells and respect leap years', () => {
  assert.equal(buildDateKey(2024, 1, 29), '2024-02-29');
  assert.equal(buildDateKey(2025, 1, 29), null);
  assert.equal(daysInMonth(2024, 1), 29);
  assert.equal(daysInMonth(2025, 1), 28);
});

test('default tracker definition contains editable multiple-choice legends', () => {
  const definition = createTrackerDefinition({}, new Date('2026-05-10T12:00:00Z'));
  assert.equal(definition.year, 2026);
  assert.equal(definition.allowMultiple, true);
  assert.equal(definition.legends.length, 3);
  assert.equal(definition.numericField.enabled, false);
});

test('definition normalization protects colors, labels, ids and option count', () => {
  const definition = normalizeTrackerDefinition({
    year: 2200,
    allowMultiple: false,
    legends: Array.from({ length: 12 }, (_, index) => ({
      id: index < 2 ? 'same id!' : `id-${index}`,
      label: 'x'.repeat(100),
      emoji: '🌷'.repeat(10),
      color: 'not-a-color'
    }))
  }, new Date('2026-01-01T00:00:00Z'));
  assert.equal(definition.year, 2026);
  assert.equal(definition.allowMultiple, false);
  assert.equal(definition.legends.length, 8);
  assert.notEqual(definition.legends[0].id, definition.legends[1].id);
  assert.equal(definition.legends[0].label.length, 40);
  assert.match(definition.legends[0].color, /^#[0-9a-f]{6}$/);
});

test('entry normalization removes unknown and duplicate legends', () => {
  const definition = createTrackerDefinition();
  const entry = normalizeTrackerEntry({
    legendIds: ['done', 'done', 'unknown', 'rest'],
    value: '7.5',
    note: 'Bom dia'
  }, definition);
  assert.deepEqual(entry.legendIds, ['done', 'rest']);
  assert.equal(entry.value, 7.5);
  assert.equal(entry.note, 'Bom dia');
});

test('single-selection trackers keep only the first chosen legend', () => {
  const definition = normalizeTrackerDefinition({ allowMultiple: false });
  const entry = normalizeTrackerEntry({ legendIds: ['done', 'rest'] }, definition);
  assert.deepEqual(entry.legendIds, ['done']);
});

test('empty entries are removed and unsafe numeric values are ignored', () => {
  const definition = createTrackerDefinition();
  assert.equal(normalizeTrackerEntry({ legendIds: [], value: '', note: ' ' }, definition), null);
  const entry = normalizeTrackerEntry({ legendIds: [], value: 'Infinity', note: '' }, definition);
  assert.equal(entry, null);
});

test('entry normalization truncates long notes and preserves timestamps', () => {
  const definition = createTrackerDefinition();
  const entry = normalizeTrackerEntry({
    legendIds: ['note'],
    note: 'a'.repeat(6000),
    updatedAt: '2026-01-02T03:04:05.000Z'
  }, definition);
  assert.equal(entry.note.length, 5000);
  assert.equal(entry.updatedAt, '2026-01-02T03:04:05.000Z');
});

test('entry collection rejects invalid dates and counts a selected year', () => {
  const definition = createTrackerDefinition();
  const entries = normalizeTrackerEntries({
    '2026-01-01': { legendIds: ['done'] },
    '2026-02-29': { legendIds: ['rest'] },
    '2025-12-31': { note: 'anotação' },
    invalid: { legendIds: ['done'] }
  }, definition);
  assert.equal(Object.keys(entries).length, 2);
  assert.equal(countTrackerDays(entries, 2026), 1);
  assert.equal(countTrackerDays(entries), 2);
});
