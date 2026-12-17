#!/usr/bin/env node
// Claw Deadline Guard CLI. Designed to be run by OpenClaw on a schedule
// (or by hand): reads deadline sources, compares them with remembered
// state, prints a brief plus a short channel-ready message, and exits
// non-zero when something is overdue or due within 48 hours so a
// scheduler can escalate.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseIcs, parseJsonDeadlines, bucketize, diffAgainstState, recordState, draftReminders, draftShortMessage } from './guard.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name, fallback) {
  const idx = process.argv.indexOf(`--${name}`);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

async function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(await readFile(path, 'utf8'));
}

async function main() {
  const command = process.argv[2] || 'check';
  if (command !== 'check') {
    console.error('Usage: claw-deadline-guard check [--now ISO] [--state PATH] [--tz TZ]');
    process.exit(2);
  }
  const now = new Date(arg('now', new Date().toISOString()));
  const timeZone = arg('tz', 'Asia/Karachi');
  const statePath = resolve(arg('state', resolve(ROOT, '.guard-state.json')));
  const dataDir = resolve(arg('data', resolve(ROOT, 'data')));

  const items = [];
  const icsPath = resolve(dataDir, 'sample-calendar.ics');
  if (existsSync(icsPath)) items.push(...parseIcs(await readFile(icsPath, 'utf8')));
  items.push(...parseJsonDeadlines(await loadJson(resolve(dataDir, 'sample-deadlines.json'), []), 'tasks'));
  items.push(...parseJsonDeadlines(await loadJson(resolve(dataDir, 'sample-challenges.json'), []), 'challenges'));

  const state = await loadJson(statePath, { seen: {} });
  const { fresh, changed } = diffAgainstState(items, state);
  const buckets = bucketize(items, now);

  console.log(draftReminders(buckets, { fresh, changed, timeZone }));
  console.log('\n--- short message (for WhatsApp / chat delivery) ---');
  console.log(draftShortMessage(buckets, timeZone));
  console.log(`\nState: ${fresh.length} new, ${changed.length} changed, ${items.length} total tracked.`);

  await mkdir(dirname(statePath), { recursive: true });
  await writeFile(statePath, JSON.stringify(recordState(items, state, now), null, 2) + '\n');

  const urgent = buckets.overdue.length + buckets.within48h.length;
  process.exit(urgent ? 1 : 0);
}

main().catch((err) => {
  console.error(`Deadline Guard failed: ${err.message}`);
  process.exit(2);
});
