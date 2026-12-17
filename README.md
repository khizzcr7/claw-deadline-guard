# Claw Deadline Guard

An [OpenClaw](https://openclaw.ai) skill that watches deadlines from
calendars, task lists and challenge feeds, remembers what it has already
flagged, and drafts ready-to-send reminders before anything slips.

Built for the DEV **OpenClaw Challenge: Round 2** (Workshop Wonders track).

## The problem

Deadlines live in too many places: a calendar here, a task list there, a
challenge page somewhere else. Checking each one daily is exactly the
kind of recurring chore an agent should absorb — but a naive reminder
bot nags about the same item every day until you mute it.

## How it works

- **Ingest** — reads an ICS calendar export plus JSON task/challenge
  lists from `data/` (mock data included for the demo).
- **Remember** — fingerprints every item (source + title + due date) and
  stores state in `.guard-state.json`. Repeat runs stay quiet about
  items already flagged; a moved date surfaces as a fresh alert.
- **Prioritise** — buckets items into Overdue / Due within 48 hours /
  Due this week / Later, sorted by due time.
- **Draft** — prints a full brief and a one-line message sized for
  WhatsApp or chat delivery through OpenClaw.
- **Escalate** — exits non-zero when anything is overdue or due within
  48 hours, so a scheduled OpenClaw action can act on it.

OpenClaw does the meaningful work around the skill: scheduling the daily
check, holding the state between runs, delivering the short message on
the user's channel, and summarising the brief conversationally with
whatever model is configured (local or hosted, e.g. via Requesty).

## Run it

Requires Node.js 18+. No dependencies, no paid services.

```bash
npm test        # unit tests
npm run demo    # reproducible demo run (fixed clock, mock data)
node src/cli.mjs check --tz Asia/Karachi
```

Demo output is written to `demo/demo-output.txt`; `demo/demo.mp4` is a
short screen recording of the demo run.

## Install as an OpenClaw skill

Copy this folder into your OpenClaw skills directory (or install from
ClawHub once published). `SKILL.md` carries the skill metadata and the
run instructions OpenClaw follows. Schedule `node src/cli.mjs check`
as a daily action and route the short message to your channel.

## Project layout

```
SKILL.md               OpenClaw skill definition
src/guard.mjs          core logic (parse, bucket, dedupe, draft)
src/cli.mjs            command-line entry point
data/                  mock calendar, task and challenge data
test/guard.test.mjs    node:test unit tests
demo/run-demo.mjs      reproducible demo runner
```

## License

MIT
