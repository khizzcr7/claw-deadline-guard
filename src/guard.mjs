// Claw Deadline Guard core.
// Pure functions, no dependencies: ingest deadlines from several sources,
// dedupe against remembered state, bucket by urgency, draft reminders.

import { createHash } from 'node:crypto';

export function fingerprint(item) {
  const raw = `${item.source}|${item.title.trim().toLowerCase()}|${item.due}`;
  return createHash('sha256').update(raw).digest('hex').slice(0, 16);
}

export function parseIcs(text) {
  const items = [];
  const events = text.split('BEGIN:VEVENT').slice(1);
  for (const block of events) {
    const summary = block.match(/SUMMARY[^:\r\n]*:([^\r\n]+)/)?.[1]?.trim();
    const dt = block.match(/DTSTART[^:\r\n]*:([0-9TZ]+)/)?.[1];
    if (!summary || !dt) continue;
    const due = parseIcsDate(dt);
    if (!due) continue;
    const desc = block.match(/DESCRIPTION[^:\r\n]*:([^\r\n]+)/)?.[1]?.trim() || '';
    items.push({ source: 'calendar', title: summary, due: due.toISOString(), note: desc });
  }
  return items;
}

function parseIcsDate(value) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/);
  if (!m) return null;
  const [, y, mo, d, h = '09', mi = '00', s = '00'] = m;
  const date = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseJsonDeadlines(json, source) {
  const rows = Array.isArray(json) ? json : json.deadlines || [];
  return rows
    .filter((r) => r && r.title && r.due)
    .map((r) => ({
      source: r.source || source,
      title: String(r.title),
      due: new Date(r.due).toISOString(),
      note: r.note || r.url || '',
      url: r.url || '',
    }))
    .filter((r) => !Number.isNaN(Date.parse(r.due)));
}

export function bucketize(items, now = new Date()) {
  const HOUR = 3600_000;
  const buckets = { overdue: [], within48h: [], thisWeek: [], later: [] };
  for (const item of items) {
    const diff = Date.parse(item.due) - now.getTime();
    if (diff < 0) buckets.overdue.push(item);
    else if (diff <= 48 * HOUR) buckets.within48h.push(item);
    else if (diff <= 7 * 24 * HOUR) buckets.thisWeek.push(item);
    else buckets.later.push(item);
  }
  for (const key of Object.keys(buckets)) {
    buckets[key].sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
  }
  return buckets;
}

export function diffAgainstState(items, state) {
  const seen = new Set(Object.keys(state.seen || {}));
  const fresh = [];
  const changed = [];
  for (const item of items) {
    const fp = fingerprint(item);
    const prev = state.seen?.[fp];
    if (!prev) fresh.push({ ...item, fingerprint: fp });
    else if (prev.due !== item.due || prev.title !== item.title) {
      changed.push({ ...item, fingerprint: fp, previousDue: prev.due });
    }
  }
  return { fresh, changed, seenCount: seen.size };
}

export function recordState(items, state, now = new Date()) {
  const next = { seen: { ...(state.seen || {}) }, lastCheck: now.toISOString() };
  for (const item of items) {
    next.seen[fingerprint(item)] = {
      title: item.title,
      due: item.due,
      source: item.source,
      firstSeen: next.seen[fingerprint(item)]?.firstSeen || now.toISOString(),
      lastSeen: now.toISOString(),
    };
  }
  return next;
}

export function formatDue(iso, timeZone = 'Asia/Karachi') {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short',
    hour: 'numeric', minute: '2-digit', hour12: true, timeZone,
  }).format(new Date(iso)) + ` (${timeZone})`;
}

export function draftReminders(buckets, { fresh = [], changed = [], timeZone = 'Asia/Karachi' } = {}) {
  const lines = [];
  const freshSet = new Set(fresh.map((f) => f.fingerprint));
  const changedSet = new Set(changed.map((c) => c.fingerprint));
  const tag = (item) => {
    const fp = fingerprint(item);
    if (freshSet.has(fp)) return ' [NEW]';
    if (changedSet.has(fp)) return ' [DATE CHANGED]';
    return '';
  };
  const section = (label, items) => {
    if (!items.length) return;
    lines.push(`\n${label} (${items.length})`);
    for (const item of items) {
      lines.push(`- ${item.title}${tag(item)} — due ${formatDue(item.due, timeZone)} [${item.source}]`);
      if (item.note) lines.push(`  ${item.note}`);
    }
  };
  lines.push('Claw Deadline Guard — daily brief');
  section('OVERDUE', buckets.overdue);
  section('DUE WITHIN 48 HOURS', buckets.within48h);
  section('DUE THIS WEEK', buckets.thisWeek);
  section('LATER', buckets.later);
  const urgent = buckets.overdue.length + buckets.within48h.length;
  lines.push(urgent
    ? `\nAction needed: ${urgent} item(s) overdue or due within 48 hours.`
    : '\nNothing overdue or due within 48 hours. You are clear.');
  return lines.join('\n');
}

export function draftShortMessage(buckets, timeZone = 'Asia/Karachi') {
  const urgent = [...buckets.overdue, ...buckets.within48h];
  if (!urgent.length) return 'Deadline Guard: nothing overdue or due in the next 48 hours.';
  const parts = urgent.map((i) => `${i.title} (${formatDue(i.due, timeZone)})`);
  return `Deadline Guard: ${urgent.length} urgent — ${parts.join('; ')}.`;
}
