'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/lib/auth-context'
import { errorMessage } from '@/lib/errors'
import { ROOM_COLUMNS } from '@/hooks/use-profiles'
import { createClient } from '@/lib/supabase/client'
import { emptyTypeCounts, type RoomFormValues } from '@/lib/tabula'
import type { ContributionType, MemberRole, Room, RoomStatus, RoomSummary } from '@/lib/types'

export const roomDirectoryKey = ['rooms', 'directory'] as const

type DirectoryRow = Room & {
  contributions: Array<{ type: ContributionType; status: string }> | null
  room_members: Array<{ user_id: string; role: MemberRole }> | null
}

/**
 * Every room the viewer can see, enriched with counts and their own role.
 * RLS returns public rooms plus any private rooms the viewer belongs to.
 */
export function useRoomDirectory() {
  const { user } = useAuth()

  return useQuery({
    queryKey: roomDirectoryKey,
    queryFn: async (): Promise<RoomSummary[]> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('rooms')
        .select(`${ROOM_COLUMNS}, contributions(type, status), room_members(user_id, role)`)
        .order('updated_at', { ascending: false })
        .limit(150)
      if (error) throw error

      const rows = (data ?? []) as unknown as DirectoryRow[]
      return rows.map((row) => {
        const members = row.room_members ?? []
        const visibleContributions = (row.contributions ?? []).filter((c) => c.status !== 'hidden')
        const typeCounts = emptyTypeCounts()
        for (const contribution of visibleContributions) {
          if (contribution.type in typeCounts) typeCounts[contribution.type] += 1
        }
        const mine = user ? members.find((member) => member.user_id === user.id) : undefined
        const { contributions: _contributions, room_members: _members, ...room } = row
        return {
          ...(room as Room),
          participantCount: members.length,
          contributionCount: visibleContributions.length,
          typeCounts,
          myRole: mine?.role ?? null,
        }
      })
    },
  })
}

export function useCreateRoom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: RoomFormValues): Promise<Room> => {
      const supabase = createClient()
      const headline = values.openingThesisHeadline.trim()
      const body = values.openingThesisBody.trim()
      const { data, error } = await supabase.rpc('create_room', {
        p_title: values.title,
        p_framing_question: values.framingQuestion,
        p_context_brief: values.contextBrief,
        p_ground_rules: values.groundRules,
        p_tags: values.tags,
        p_visibility: values.visibility,
        p_default_join_role: values.defaultJoinRole,
        p_opening_thesis_headline: headline.length >= 3 ? headline : null,
        p_opening_thesis_body: headline.length >= 3 ? body : null,
      })
      if (error) throw error
      return data as Room
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
    },
  })
}

export function useJoinPublicRoom(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<MemberRole> => {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('join_public_room', { p_room_id: roomId })
      if (error) throw error
      return data as MemberRole
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', roomId] })
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'You could not join this lab.'))
    },
  })
}

export type InviteJoinResult = {
  out_room_id: string
  out_slug: string
  out_role: MemberRole
}

export function useJoinByInviteCode() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (code: string): Promise<InviteJoinResult> => {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('join_room_by_invite_code', { p_code: code })
      if (error) throw error
      const rows = (data ?? []) as InviteJoinResult[]
      if (!rows[0]) throw new Error('That invite code did not lead to a lab.')
      return rows[0]
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
      queryClient.invalidateQueries({ queryKey: ['room', result.out_room_id] })
      queryClient.invalidateQueries({ queryKey: ['members', result.out_room_id] })
    },
  })
}

export type RoomPatch = {
  title: string
  framingQuestion: string
  contextBrief: string
  groundRules: string
  tags: string[]
  visibility: 'public' | 'private'
  defaultJoinRole: 'participant' | 'observer'
  status: RoomStatus
}

export function useUpdateRoom(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (patch: RoomPatch): Promise<Room> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('rooms')
        .update({
          title: patch.title,
          framing_question: patch.framingQuestion,
          context_brief: patch.contextBrief,
          ground_rules: patch.groundRules,
          tags: patch.tags,
          visibility: patch.visibility,
          default_join_role: patch.defaultJoinRole,
          status: patch.status,
        })
        .eq('id', roomId)
        .select(ROOM_COLUMNS)
        .single()
      if (error) throw error
      return data as Room
    },
    onSuccess: (room) => {
      queryClient.setQueryData(['room', roomId], room)
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'The lab settings could not be saved.'))
    },
  })
}

export function useDeleteRoom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (roomId: string): Promise<void> => {
      const supabase = createClient()
      const { error } = await supabase.from('rooms').delete().eq('id', roomId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'The lab could not be deleted.'))
    },
  })
}

export function useLeaveRoom(roomId: string) {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async (): Promise<void> => {
      if (!user) throw new Error('Sign in to leave a lab.')
      const supabase = createClient()
      const { error } = await supabase
        .from('room_members')
        .delete()
        .eq('room_id', roomId)
        .eq('user_id', user.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', roomId] })
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'You could not leave this lab.'))
    },
  })
}
