// Reproducible demo: fixed clock, mock data, fresh state.
// Run 1 shows the guard flagging everything as new; run 2 shows it
// staying quiet about known items while still escalating urgent ones.

import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const state = resolve(ROOT, 'demo', '.demo-state.json');
rmSync(state, { force: true });

function run(label) {
  let out = '';
  let code = 0;
  try {
    out = execFileSync('node', ['src/cli.mjs', 'check', '--now', '2026-12-17T08:09:00+05:00', '--state', state], { cwd: ROOT, encoding: 'utf8' });
  } catch (err) {
    out = err.stdout || '';
    code = err.status ?? 1;
  }
  return `\n===== ${label} (exit ${code}) =====\n${out}`;
}

const transcript = [
  'Claw Deadline Guard demo — mock data, fixed clock Thu 17 Dec 2026 08:09 PKT',
  run('RUN 1: first check, everything is new'),
  run('RUN 2: next morning, known items stay quiet, urgent ones still escalate'),
].join('\n');

writeFileSync(resolve(ROOT, 'demo', 'demo-output.txt'), transcript);
console.log(transcript);
