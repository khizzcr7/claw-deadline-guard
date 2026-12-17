---
name: claw-deadline-guard
description: Watch deadlines from calendars, task lists and challenge feeds. Remember what was already flagged, surface only new or changed items, and draft short reminders for chat delivery before anything slips.
version: 1.0.0
author: khizzcr7
tags: [deadlines, reminders, scheduling, productivity, automation]
requires:
  bins: [node]
---

# Claw Deadline Guard

Use this skill when the user asks what is due soon, wants a daily deadline
brief, or asks to be reminded before a submission, renewal, payment or
event slips.

## What it does

1. Reads deadline sources from `data/`:
   - `sample-calendar.ics` — any exported calendar (ICS) file
   - `sample-deadlines.json` — task list: `[{ "title", "due", "note" }]`
   - `sample-challenges.json` — challenge/feed deadlines with URLs
2. Compares every item against `.guard-state.json`, the skill's memory of
   what it has already seen. New items are tagged `[NEW]`; items whose
   date moved surface again instead of passing silently.
3. Buckets items into Overdue / Due within 48 hours / Due this week /
   Later, sorted by due time.
4. Prints a full brief plus a one-line message sized for WhatsApp or chat
   delivery through OpenClaw's messaging channels.
5. Exits non-zero when anything is overdue or due within 48 hours, so a
   scheduled OpenClaw action can escalate instead of staying quiet.

## How to run

```bash
node src/cli.mjs check                 # use real clock + Asia/Karachi
node src/cli.mjs check --tz Europe/Berlin
node src/cli.mjs check --now 2026-12-17T08:09:00+05:00   # reproducible demo
```

Schedule it as a daily OpenClaw action (for example 08:09 local time) and
deliver the short message to the user's preferred channel. Keep the full
brief in the conversation for detail.

## Model routing (optional)

The guard itself is deterministic and needs no model. When OpenClaw turns
the brief into a conversational summary, any model works, including a
local model or a hosted route such as Requesty (OpenAI-compatible). No
paid service is required; all deadline data stays in local files.

## Safety

- Sample data in `data/` is mock data. Replace it with the user's own
  exports; never commit real deadlines, credentials or personal data.
- The skill only reads local files and writes `.guard-state.json`. It
  sends nothing by itself; delivery stays under OpenClaw's channel rules
  and the user's approval.
