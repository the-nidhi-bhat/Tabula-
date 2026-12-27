import { describe, expect, it } from 'vitest'
import { errorMessage } from '@/lib/errors'

describe('errorMessage', () => {
  it('translates common Postgres error codes into calm copy', () => {
    expect(errorMessage({ code: '23505' })).toBe('That already exists — no need to add it twice.')
    expect(errorMessage({ code: '42501' })).toBe('You do not have permission to do that in this lab.')
    expect(errorMessage({ code: 'PGRST116' })).toBe('We could not find that record.')
    expect(errorMessage({ code: '23503' })).toBe('Something this refers to no longer exists.')
  })

  it('passes through messages raised by our own RPCs', () => {
    expect(errorMessage({ code: 'P0001', message: 'This lab is private. Use an invite code to join.' })).toBe(
      'This lab is private. Use an invite code to join.',
    )
    expect(errorMessage({ code: '28000', message: 'Authentication required' })).toBe('Authentication required')
  })

  it('hides internal schema details behind the fallback', () => {
    expect(errorMessage({ code: '', message: 'permission denied for table rooms' })).toBe(
      'Something went wrong. Please try again.',
    )
  })

  it('recognises network failures', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe(
      'Could not reach the server. Check your connection and try again.',
    )
  })

  it('falls back when there is nothing useful to say', () => {
    expect(errorMessage(null)).toBe('Something went wrong. Please try again.')
    expect(errorMessage(undefined, 'Try again.')).toBe('Try again.')
  })
})
