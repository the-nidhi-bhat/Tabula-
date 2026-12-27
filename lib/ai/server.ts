import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import type { ContributionType } from '@/lib/types'
import type { PromptContribution, PromptRoom } from '@/lib/ai/service'

type ContextSuccess = {
  room: PromptRoom
  contributions: PromptContribution[]
  user: User | null
}

type ContextFailure = { error: string; status: number }

const RECENT_LIMIT = 150

/**
 * Loads everything the AI prompts need, using the caller's own session so that
 * RLS decides which private labs and hidden contributions are visible.
 */
export async function loadPromptContext(roomId: string): Promise<ContextSuccess | ContextFailure> {
  const supabase = await createClient()
  const { data: authData } = await supabase.auth.getUser()

  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('id, title, framing_question, context_brief, status')
    .eq('id', roomId)
    .maybeSingle()

  if (roomError || !room) {
    return { error: 'This lab is either private or no longer available.', status: 404 }
  }

  const { data: rows, error: contributionsError } = await supabase
    .from('contributions')
    .select('id, author_id, type, status, headline, body, source_url, parent_id, target_contribution_id, relation, pinned, created_at')
    .eq('room_id', roomId)
    .neq('status', 'hidden')
    .order('created_at', { ascending: false })
    .limit(RECENT_LIMIT)

  if (contributionsError) {
    return { error: 'The lab transcript could not be read right now.', status: 500 }
  }

  const recent = ((rows ?? []) as Array<Record<string, unknown>>).reverse()
  const authorIds = Array.from(
    new Set(recent.map((row) => String(row.author_id)).filter(Boolean)),
  )

  let authorNames = new Map<string, string>()
  if (authorIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, display_name')
      .in('id', authorIds)
    authorNames = new Map(
      ((profiles ?? []) as Array<{ id: string; display_name: string }>).map((profile) => [
        profile.id,
        profile.display_name,
      ]),
    )
  }

  const contributions: PromptContribution[] = recent.map((row) => ({
    id: String(row.id),
    type: row.type as ContributionType,
    status: String(row.status),
    headline: String(row.headline ?? ''),
    body: String(row.body ?? ''),
    source_url: (row.source_url as string | null) ?? null,
    parent_id: (row.parent_id as string | null) ?? null,
    target_contribution_id: (row.target_contribution_id as string | null) ?? null,
    relation: (row.relation as string | null) ?? null,
    pinned: Boolean(row.pinned),
    author: authorNames.get(String(row.author_id)) ?? 'A participant',
  }))

  return {
    room: room as PromptRoom,
    contributions,
    user: authData.user ?? null,
  }
}
