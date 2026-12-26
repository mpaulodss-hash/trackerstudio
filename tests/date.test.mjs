import test from 'node:test';
import assert from 'node:assert/strict';
import { formatLongDate, formatShortDate } from '../src/core/date.js';

test('date formatting uses Brazilian Portuguese locale', () => {
  const date = new Date('2026-12-25T12:00:00');
  assert.match(formatLongDate(date), /dezembro/i);
  assert.match(formatLongDate(date), /25/);
  assert.match(formatShortDate(date), /dez/i);
});
