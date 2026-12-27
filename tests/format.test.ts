import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  formatRelativeTime,
  hostOf,
  initialsOf,
  isEdited,
  pluralize,
  stripMarkdown,
} from '@/lib/format'

describe('formatRelativeTime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('describes recent timestamps in the largest sensible unit', () => {
    expect(formatRelativeTime('2026-06-15T11:59:40.000Z')).toBe('just now')
    expect(formatRelativeTime('2026-06-15T11:48:00.000Z')).toBe('12 min ago')
    expect(formatRelativeTime('2026-06-15T09:00:00.000Z')).toBe('3 h ago')
    expect(formatRelativeTime('2026-06-13T12:00:00.000Z')).toBe('2 d ago')
  })

  it('returns an empty string for unparseable input', () => {
    expect(formatRelativeTime('not-a-date')).toBe('')
  })
})

describe('pluralize', () => {
  it('uses the singular for one and a plural otherwise', () => {
    expect(pluralize(1, 'lab')).toBe('1 lab')
    expect(pluralize(2, 'lab')).toBe('2 labs')
    expect(pluralize(2, 'thesis', 'theses')).toBe('2 theses')
    expect(pluralize(0, 'counterargument')).toBe('0 counterarguments')
  })
})

describe('initialsOf', () => {
  it('builds up to two initials and falls back for empty names', () => {
    expect(initialsOf('Ada Lovelace')).toBe('AL')
    expect(initialsOf('nidhi')).toBe('NI')
    expect(initialsOf('  ')).toBe('R')
  })
})

describe('hostOf', () => {
  it('strips www and returns the raw input for invalid URLs', () => {
    expect(hostOf('https://www.example.org/study')).toBe('example.org')
    expect(hostOf('https://sub.example.org/paper?id=4')).toBe('sub.example.org')
    expect(hostOf('not a url')).toBe('not a url')
  })
})

describe('stripMarkdown', () => {
  it('flattens markdown into a single plain-text line', () => {
    const source = '# Heading\n\nSome **bold** claim with a [link](https://example.org).\n\n```js\nconst x = 1\n```'
    expect(stripMarkdown(source)).toBe('Heading Some bold claim with a link.')
  })

  it('truncates long text with an ellipsis', () => {
    const text = 'word '.repeat(50)
    const result = stripMarkdown(text, 20)
    expect(result.length).toBeLessThanOrEqual(21)
    expect(result.endsWith('…')).toBe(true)
  })
})

describe('isEdited', () => {
  it('ignores sub-second insert drift and flags real edits', () => {
    expect(isEdited('2026-01-01T00:00:00.000Z', '2026-01-01T00:00:01.000Z')).toBe(false)
    expect(isEdited('2026-01-01T00:00:00.000Z', '2026-01-01T00:05:00.000Z')).toBe(true)
  })
})
