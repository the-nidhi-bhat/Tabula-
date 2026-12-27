'use client'

import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { ProfileLite } from '@/lib/types'

export type { ProfileLite }

export const ROOM_COLUMNS =
  'id, slug, title, framing_question, context_brief, ground_rules, tags, visibility, status, default_join_role, created_by, created_at, updated_at'

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function useProfiles(ids: string[]) {
  const key = useMemo(() => Array.from(new Set(ids.filter(Boolean))).sort().join(','), [ids])

  return useQuery({
    queryKey: ['profiles', key],
    enabled: key.length > 0,
    staleTime: 120_000,
    queryFn: async (): Promise<ProfileLite[]> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, handle, avatar_url')
        .in('id', key.split(','))
      if (error) throw error
      return (data ?? []) as ProfileLite[]
    },
  })
}

export function profileMapFrom(profiles: ProfileLite[] | undefined): Map<string, ProfileLite> {
  return new Map((profiles ?? []).map((profile) => [profile.id, profile]))
}
