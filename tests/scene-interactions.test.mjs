import test from 'node:test';
import assert from 'node:assert/strict';
import { positionFromPointer } from '../src/scene/scene-interactions.js';

test('pointer movement converts pixel deltas to scene percentages', () => {
  const position = positionFromPointer({ x: 10, y: 20, startXPx: 100, startYPx: 200 }, { x: 150, y: 250 }, { width: 500, height: 500 });
  assert.deepEqual(position, { x: 20, y: 30 });
});

test('pointer movement clamps scene objects inside the stage', () => {
  const topLeft = positionFromPointer({ x: 5, y: 5, startXPx: 100, startYPx: 100 }, { x: -500, y: -500 }, { width: 400, height: 400 });
  const bottomRight = positionFromPointer({ x: 95, y: 95, startXPx: 100, startYPx: 100 }, { x: 900, y: 900 }, { width: 400, height: 400 });
  assert.deepEqual(topLeft, { x: 3, y: 4 });
  assert.deepEqual(bottomRight, { x: 97, y: 96 });
});

test('zero-size scene bounds safely preserve the current position', () => {
  const position = positionFromPointer({ x: 32, y: 44, startXPx: 10, startYPx: 20 }, { x: 100, y: 200 }, { width: 0, height: 0 });
  assert.deepEqual(position, { x: 32, y: 44 });
});
