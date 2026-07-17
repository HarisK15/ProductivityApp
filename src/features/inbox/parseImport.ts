import { addDays } from '../../domain/dates';

/**
 * The Apple Shortcuts bridge. A Shortcut reads items from Reminders/Notes,
 * joins them into text, and opens Lumen at a URL like:
 *
 *   https://<lumen>/?import=Buy%20milk%0ACall%20mum&day=tomorrow
 *
 * Titles are separated by newlines or `|`. `day` accepts `today` (default),
 * `tomorrow`, or an explicit `YYYY-MM-DD`. Everything here is a pure function so
 * it can be unit-tested without a browser.
 */
export interface ParsedImport {
  titles: string[];
  day: string;
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseTaskImport(search: string, activeDay: string): ParsedImport | null {
  const params = new URLSearchParams(search);
  const raw = params.get('import') ?? params.get('tasks');
  if (!raw) return null;

  const titles = raw
    .split(/[\n|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (titles.length === 0) return null;

  const dayParam = (params.get('day') ?? '').trim().toLowerCase();
  let day = activeDay;
  if (dayParam === 'tomorrow') day = addDays(activeDay, 1);
  else if (ISO_RE.test(dayParam)) day = dayParam;

  return { titles, day };
}

/** Split free-text (a pasted list) into task titles. */
export function splitPastedTasks(text: string): string[] {
  return text
    .split(/[\n|]+/)
    .map((s) => s.replace(/^\s*[-*•\d.)\]]+\s*/, '').trim())
    .filter(Boolean);
}
