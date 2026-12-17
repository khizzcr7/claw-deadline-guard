import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIcs, parseJsonDeadlines, bucketize, diffAgainstState, recordState, draftShortMessage } from '../src/guard.mjs';

const NOW = new Date('2026-12-17T08:09:00+05:00');

test('parseIcs reads events', () => {
  const items = parseIcs('BEGIN:VEVENT\nDTSTART:20261219T043000Z\nSUMMARY:Team demo rehearsal\nEND:VEVENT');
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Team demo rehearsal');
});

test('bucketize sorts by urgency', () => {
  const items = parseJsonDeadlines([
    { title: 'Late thing', due: '2026-12-16T23:59:00+05:00' },
    { title: 'Soon thing', due: '2026-12-18T18:00:00+05:00' },
    { title: 'Far thing', due: '2027-01-20T09:00:00+05:00' },
  ], 'tasks');
  const b = bucketize(items, NOW);
  assert.equal(b.overdue[0].title, 'Late thing');
  assert.equal(b.within48h[0].title, 'Soon thing');
  assert.equal(b.later[0].title, 'Far thing');
});

test('state diff flags new then quiet, then changed', () => {
  const items = parseJsonDeadlines([{ title: 'A', due: '2026-12-20T09:00:00+05:00' }], 'tasks');
  const first = diffAgainstState(items, { seen: {} });
  assert.equal(first.fresh.length, 1);
  const state = recordState(items, { seen: {} }, NOW);
  const second = diffAgainstState(items, state);
  assert.equal(second.fresh.length, 0);
  const moved = parseJsonDeadlines([{ title: 'A', due: '2026-12-21T09:00:00+05:00' }], 'tasks');
  // A moved date is a new fingerprint, so it surfaces as fresh rather than silently passing.
  assert.equal(diffAgainstState(moved, state).fresh.length, 1);
});

test('short message names urgent items', () => {
  const b = bucketize(parseJsonDeadlines([{ title: 'Soon thing', due: '2026-12-18T18:00:00+05:00' }], 'tasks'), NOW);
  assert.match(draftShortMessage(b), /Soon thing/);
});
