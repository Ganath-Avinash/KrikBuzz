import test from 'node:test';
import assert from 'node:assert/strict';
import { bucketOf, pointsFor } from '../../src/predictions/scoring.js';

test('bucket boundaries: 0-5, 6-10, 11+', () => {
  assert.deepEqual([0, 5, 6, 10, 11, 36].map(bucketOf), ['0-5', '0-5', '6-10', '6-10', '11+', '11+']);
});

test('10 for the right bucket, 3 for a neighbouring one, 0 otherwise', () => {
  assert.equal(pointsFor('6-10', '6-10'), 10);
  assert.equal(pointsFor('0-5', '6-10'), 3);
  assert.equal(pointsFor('11+', '6-10'), 3);
  assert.equal(pointsFor('6-10', '0-5'), 3);
  assert.equal(pointsFor('0-5', '11+'), 0);
  assert.equal(pointsFor('11+', '0-5'), 0);
});
