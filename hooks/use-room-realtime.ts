'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useAuth } from '@/lib/auth-context'
import { createClient } from '@/lib/supabase/client'
import { roomKeys } from '@/hooks/use-room-workspace'
import { roomDirectoryKey } from '@/hooks/use-rooms'
import { UUID_PATTERN } from '@/hooks/use-profiles'

/**
 * Subscribes to Postgres changes for one lab and refreshes the matching
 * React Query caches. RLS still filters which rows each subscriber receives.
 */
export function useRoomRealtime(roomId: string) {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!UUID_PATTERN.test(roomId)) return

    const supabase = createClient()
    let cancelled = false
    let channel: ReturnType<typeof supabase.channel> | null = null

    const scheduleRefresh = () => {
      if (pending.current) return
      pending.current = setTimeout(() => {
        pending.current = null
        queryClient.invalidateQueries({ queryKey: roomKeys.room(roomId) })
        queryClient.invalidateQueries({ queryKey: roomKeys.members(roomId) })
        queryClient.invalidateQueries({ queryKey: roomKeys.contributions(roomId) })
        queryClient.invalidateQueries({ queryKey: roomKeys.links(roomId) })
        queryClient.invalidateQueries({ queryKey: roomKeys.reactions(roomId) })
        queryClient.invalidateQueries({ queryKey: roomKeys.summaries(roomId) })
        queryClient.invalidateQueries({ queryKey: roomKeys.flags(roomId) })
        queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
      }, 220)
    }

    async function connect() {
      const { data } = await supabase.auth.getSession()
      if (data.session?.access_token) {
        try {
          await supabase.realtime.setAuth(data.session.access_token)
        } catch (error) {
          console.log('[v0] realtime auth could not be set:', error)
        }
      }
      if (cancelled) return

      const filter = `room_id=eq.${roomId}`
      channel = supabase
        .channel(`tabula-room-${roomId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'contributions', filter }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'contribution_links', filter }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions', filter }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members', filter }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'contribution_flags', filter }, scheduleRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ai_summaries', filter }, scheduleRefresh)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
          scheduleRefresh,
        )
        .subscribe()
    }

    void connect()

    return () => {
      cancelled = true
      if (pending.current) {
        clearTimeout(pending.current)
        pending.current = null
      }
      if (channel) {
        void supabase.removeChannel(channel)
      }
    }
  }, [roomId, queryClient, user?.id])
}
