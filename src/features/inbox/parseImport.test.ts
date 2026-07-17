import { describe, it, expect } from 'vitest';
import { parseTaskImport, splitPastedTasks } from './parseImport';

const ACTIVE = '2026-07-14';

describe('parseTaskImport', () => {
  it('returns null when there is no import param', () => {
    expect(parseTaskImport('?foo=bar', ACTIVE)).toBeNull();
  });

  it('parses newline-separated titles into today by default', () => {
    const r = parseTaskImport('?import=Buy%20milk%0ACall%20mum', ACTIVE);
    expect(r).toEqual({ titles: ['Buy milk', 'Call mum'], day: ACTIVE });
  });

  it('accepts pipe-separated titles and trims blanks', () => {
    const r = parseTaskImport('?import=a%20|%20|%20b', ACTIVE);
    expect(r?.titles).toEqual(['a', 'b']);
  });

  it('resolves day=tomorrow relative to the active day', () => {
    expect(parseTaskImport('?import=x&day=tomorrow', ACTIVE)?.day).toBe('2026-07-15');
  });

  it('accepts an explicit ISO date', () => {
    expect(parseTaskImport('?import=x&day=2026-07-20', ACTIVE)?.day).toBe('2026-07-20');
  });

  it('falls back to today for a malformed day', () => {
    expect(parseTaskImport('?import=x&day=someday', ACTIVE)?.day).toBe(ACTIVE);
  });

  it('returns null when the import param is empty', () => {
    expect(parseTaskImport('?import=', ACTIVE)).toBeNull();
  });
});

describe('splitPastedTasks', () => {
  it('strips list bullets and numbering', () => {
    expect(splitPastedTasks('- write\n2. read\n• walk')).toEqual(['write', 'read', 'walk']);
  });
});
