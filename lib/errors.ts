type PostgrestLike = {
  code?: string
  message?: string
  details?: string
  hint?: string
  status?: number
}

/**
 * Turns Supabase/PostgREST failures into calm, user-facing copy.
 * Only messages our own RPCs raise (P0001 / 28000) are passed through verbatim.
 */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback

  if (typeof error === 'object' && error !== null) {
    const e = error as PostgrestLike
    const code = e.code ?? ''
    const message = e.message ?? ''

    if (code === '23505') return 'That already exists — no need to add it twice.'
    if (code === '23514') return 'Some of that text is outside the allowed length. Review it and try again.'
    if (code === '42501' || code === 'PGRST301' || code === 'PGRST302') {
      return 'You do not have permission to do that in this lab.'
    }
    if (code === 'P0001' || code === '28000') return message || fallback
    if (code === '23503') return 'Something this refers to no longer exists.'
    if (code === '22P02') return 'That identifier is not valid.'
    if (code === 'PGRST116') return 'We could not find that record.'

    if (/failed to fetch|networkerror|load failed/i.test(message) || error instanceof TypeError) {
      return 'Could not reach the server. Check your connection and try again.'
    }
    if (
      code === '' &&
      message &&
      !/row-level security|permission denied|relation .* does not exist|column .* does not exist|schema/i.test(message)
    ) {
      return message
    }
  }

  if (error instanceof Error && error.message && !/fetch/i.test(error.message)) {
    return error.message
  }

  return fallback
}
