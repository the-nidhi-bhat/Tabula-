'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/lib/auth-context'
import { errorMessage } from '@/lib/errors'
import { ROOM_COLUMNS, UUID_PATTERN } from '@/hooks/use-profiles'
import { roomDirectoryKey } from '@/hooks/use-rooms'
import { createClient } from '@/lib/supabase/client'
import type {
  AiSummary,
  Contribution,
  ContributionFlag,
  ContributionLink,
  ContributionStatus,
  LinkRelation,
  MemberRole,
  ModerationAction,
  Reaction,
  ReactionType,
  Room,
  RoomMember,
} from '@/lib/types'

export const roomKeys = {
  room: (roomId: string) => ['room', roomId] as const,
  members: (roomId: string) => ['members', roomId] as const,
  contributions: (roomId: string) => ['contributions', roomId] as const,
  links: (roomId: string) => ['links', roomId] as const,
  reactions: (roomId: string) => ['reactions', roomId] as const,
  summaries: (roomId: string) => ['summaries', roomId] as const,
  flags: (roomId: string) => ['flags', roomId] as const,
  invite: (roomId: string) => ['room-invite', roomId] as const,
}

function tempId(): string {
  return `temp-${crypto.randomUUID()}`
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function useRoom(roomId: string) {
  return useQuery({
    queryKey: roomKeys.room(roomId),
    enabled: UUID_PATTERN.test(roomId),
    queryFn: async (): Promise<Room | null> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('rooms')
        .select(ROOM_COLUMNS)
        .eq('id', roomId)
        .maybeSingle()
      if (error) throw error
      return (data as Room | null) ?? null
    },
  })
}

export function useRoomMembers(roomId: string) {
  return useQuery({
    queryKey: roomKeys.members(roomId),
    enabled: UUID_PATTERN.test(roomId),
    queryFn: async (): Promise<RoomMember[]> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('room_members')
        .select('room_id, user_id, role, joined_at')
        .eq('room_id', roomId)
        .order('joined_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as RoomMember[]
    },
  })
}

export function useContributions(roomId: string) {
  return useQuery({
    queryKey: roomKeys.contributions(roomId),
    enabled: UUID_PATTERN.test(roomId),
    queryFn: async (): Promise<Contribution[]> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('contributions')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as Contribution[]
    },
  })
}

export function useContributionLinks(roomId: string) {
  return useQuery({
    queryKey: roomKeys.links(roomId),
    enabled: UUID_PATTERN.test(roomId),
    queryFn: async (): Promise<ContributionLink[]> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('contribution_links')
        .select('id, room_id, source_id, target_id, relation, created_by, created_at')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as ContributionLink[]
    },
  })
}

export function useRoomReactions(roomId: string) {
  return useQuery({
    queryKey: roomKeys.reactions(roomId),
    enabled: UUID_PATTERN.test(roomId),
    queryFn: async (): Promise<Reaction[]> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('reactions')
        .select('contribution_id, user_id, room_id, reaction_type, created_at')
        .eq('room_id', roomId)
      if (error) throw error
      return (data ?? []) as Reaction[]
    },
  })
}

export function useAiSummaries(roomId: string) {
  return useQuery({
    queryKey: roomKeys.summaries(roomId),
    enabled: UUID_PATTERN.test(roomId),
    queryFn: async (): Promise<AiSummary[]> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('ai_summaries')
        .select('id, room_id, kind, content, model, contribution_count, generated_by, created_at, updated_at')
        .eq('room_id', roomId)
      if (error) throw error
      return (data ?? []) as AiSummary[]
    },
  })
}

export function useRoomFlags(roomId: string, enabled = true) {
  return useQuery({
    queryKey: roomKeys.flags(roomId),
    enabled: enabled && UUID_PATTERN.test(roomId),
    queryFn: async (): Promise<ContributionFlag[]> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('contribution_flags')
        .select('id, contribution_id, room_id, reporter_id, reason, created_at')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as ContributionFlag[]
    },
  })
}

/** Moderator-only invite code, fetched lazily via the security-definer RPC. */
export function useRoomInvite(roomId: string, enabled: boolean) {
  return useQuery({
    queryKey: roomKeys.invite(roomId),
    enabled: enabled && UUID_PATTERN.test(roomId),
    staleTime: 60_000,
    retry: false,
    queryFn: async (): Promise<string> => {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('get_room_invite', { p_room_id: roomId })
      if (error) throw error
      return data as string
    },
  })
}

// ---------------------------------------------------------------------------
// Contribution mutations
// ---------------------------------------------------------------------------

export type ContributionDraft = {
  type: Contribution['type']
  headline: string
  body: string
  sourceUrl: string | null
  parentId: string | null
  targetContributionId: string | null
  relation: LinkRelation | null
}

export function useCreateContribution(roomId: string) {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async (draft: ContributionDraft): Promise<Contribution> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('contributions')
        .insert({
          room_id: roomId,
          type: draft.type,
          headline: draft.headline,
          body: draft.body,
          source_url: draft.sourceUrl,
          parent_id: draft.parentId,
          target_contribution_id: draft.targetContributionId,
          relation: draft.targetContributionId ? draft.relation : null,
        })
        .select('*')
        .single()
      if (error) throw error
      const created = data as Contribution

      if (draft.targetContributionId && draft.relation) {
        const { error: linkError } = await supabase.from('contribution_links').insert({
          room_id: roomId,
          source_id: created.id,
          target_id: draft.targetContributionId,
          relation: draft.relation,
        })
        if (linkError && linkError.code !== '23505') {
          console.log('[v0] automatic argument link skipped:', linkError.message)
        }
      }

      return created
    },
    onMutate: async (draft) => {
      await queryClient.cancelQueries({ queryKey: roomKeys.contributions(roomId) })
      const previous = queryClient.getQueryData<Contribution[]>(roomKeys.contributions(roomId))
      const id = tempId()
      const now = new Date().toISOString()
      const optimistic: Contribution = {
        id,
        room_id: roomId,
        author_id: user?.id ?? '',
        type: draft.type,
        status: 'active',
        headline: draft.headline,
        body: draft.body,
        source_url: draft.sourceUrl,
        parent_id: draft.parentId,
        target_contribution_id: draft.targetContributionId,
        relation: draft.targetContributionId ? draft.relation : null,
        pinned: false,
        created_at: now,
        updated_at: now,
      }
      queryClient.setQueryData<Contribution[]>(roomKeys.contributions(roomId), (current) => [
        ...(current ?? []),
        optimistic,
      ])
      return { previous, id }
    },
    onSuccess: (created, _draft, context) => {
      queryClient.setQueryData<Contribution[]>(roomKeys.contributions(roomId), (current) => {
        const list = current ?? []
        if (!context?.id) return list
        return list.map((item) => (item.id === context.id ? created : item))
      })
    },
    onError: (error, _draft, context) => {
      if (context?.previous) {
        queryClient.setQueryData(roomKeys.contributions(roomId), context.previous)
      }
      toast.error(errorMessage(error, 'Your contribution could not be published.'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: roomKeys.contributions(roomId) })
      queryClient.invalidateQueries({ queryKey: roomKeys.links(roomId) })
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
    },
  })
}

export function useUpdateContribution(roomId: string) {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async (variables: {
      contribution: Contribution
      draft: ContributionDraft
    }): Promise<Contribution> => {
      const supabase = createClient()
      const { contribution, draft } = variables
      const { data, error } = await supabase
        .from('contributions')
        .update({
          type: draft.type,
          headline: draft.headline,
          body: draft.body,
          source_url: draft.sourceUrl,
          parent_id: draft.parentId,
          target_contribution_id: draft.targetContributionId,
          relation: draft.targetContributionId ? draft.relation : null,
        })
        .eq('id', contribution.id)
        .select('*')
        .single()
      if (error) throw error

      const targetChanged = contribution.target_contribution_id !== draft.targetContributionId
      const relationChanged = contribution.relation !== draft.relation
      if ((targetChanged || relationChanged) && user) {
        const { error: deleteError } = await supabase
          .from('contribution_links')
          .delete()
          .eq('source_id', contribution.id)
          .eq('created_by', user.id)
        if (deleteError && deleteError.code !== '42501') {
          console.log('[v0] could not clear previous argument link:', deleteError.message)
        }
        if (draft.targetContributionId && draft.relation) {
          const { error: linkError } = await supabase.from('contribution_links').insert({
            room_id: roomId,
            source_id: contribution.id,
            target_id: draft.targetContributionId,
            relation: draft.relation,
          })
          if (linkError && linkError.code !== '23505') {
            console.log('[v0] could not save updated argument link:', linkError.message)
          }
        }
      }

      return data as Contribution
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: roomKeys.contributions(roomId) })
      const previous = queryClient.getQueryData<Contribution[]>(roomKeys.contributions(roomId))
      const { contribution, draft } = variables
      queryClient.setQueryData<Contribution[]>(roomKeys.contributions(roomId), (current) =>
        (current ?? []).map((item) =>
          item.id === contribution.id
            ? {
                ...item,
                type: draft.type,
                headline: draft.headline,
                body: draft.body,
                source_url: draft.sourceUrl,
                parent_id: draft.parentId,
                target_contribution_id: draft.targetContributionId,
                relation: draft.targetContributionId ? draft.relation : null,
                updated_at: new Date().toISOString(),
              }
            : item,
        ),
      )
      return { previous }
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Contribution[]>(roomKeys.contributions(roomId), (current) =>
        (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
      )
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(roomKeys.contributions(roomId), context.previous)
      }
      toast.error(errorMessage(error, 'Your edit could not be saved.'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: roomKeys.contributions(roomId) })
      queryClient.invalidateQueries({ queryKey: roomKeys.links(roomId) })
    },
  })
}

export function useDeleteContribution(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (contributionId: string): Promise<void> => {
      const supabase = createClient()
      const { error } = await supabase.from('contributions').delete().eq('id', contributionId)
      if (error) throw error
    },
    onMutate: async (contributionId) => {
      await queryClient.cancelQueries({ queryKey: roomKeys.contributions(roomId) })
      const previous = queryClient.getQueryData<Contribution[]>(roomKeys.contributions(roomId))
      queryClient.setQueryData<Contribution[]>(roomKeys.contributions(roomId), (current) =>
        (current ?? []).filter((item) => item.id !== contributionId),
      )
      return { previous }
    },
    onError: (error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(roomKeys.contributions(roomId), context.previous)
      }
      toast.error(errorMessage(error, 'That contribution could not be deleted.'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: roomKeys.contributions(roomId) })
      queryClient.invalidateQueries({ queryKey: roomKeys.links(roomId) })
      queryClient.invalidateQueries({ queryKey: roomKeys.reactions(roomId) })
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
    },
  })
}

// ---------------------------------------------------------------------------
// Reactions
// ---------------------------------------------------------------------------

export type ReactionToggle = {
  contributionId: string
  reactionType: ReactionType
  nextActive: boolean
}

export function useToggleReaction(roomId: string) {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async ({ contributionId, reactionType, nextActive }: ReactionToggle): Promise<void> => {
      const supabase = createClient()
      if (nextActive) {
        const { error } = await supabase
          .from('reactions')
          .insert({ contribution_id: contributionId, reaction_type: reactionType })
        if (error) throw error
      } else if (user) {
        const { error } = await supabase
          .from('reactions')
          .delete()
          .eq('contribution_id', contributionId)
          .eq('user_id', user.id)
          .eq('reaction_type', reactionType)
        if (error) throw error
      }
    },
    onMutate: async ({ contributionId, reactionType, nextActive }) => {
      if (!user) return { previous: undefined }
      await queryClient.cancelQueries({ queryKey: roomKeys.reactions(roomId) })
      const previous = queryClient.getQueryData<Reaction[]>(roomKeys.reactions(roomId))

      queryClient.setQueryData<Reaction[]>(roomKeys.reactions(roomId), (current) => {
        const list = current ?? []
        const matches = (r: Reaction) =>
          r.contribution_id === contributionId &&
          r.user_id === user.id &&
          r.reaction_type === reactionType
        const without = list.filter((r) => !matches(r))
        if (!nextActive) return without
        return [
          ...without,
          {
            contribution_id: contributionId,
            user_id: user.id,
            room_id: roomId,
            reaction_type: reactionType,
            created_at: new Date().toISOString(),
          },
        ]
      })

      return { previous }
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(roomKeys.reactions(roomId), context.previous)
      }
      toast.error(errorMessage(error, 'That endorsement could not be saved.'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: roomKeys.reactions(roomId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Moderation
// ---------------------------------------------------------------------------

export type ModerateVariables = {
  contributionId: string
  action: ModerationAction
  reason?: string
}

function optimisticStatus(
  current: ContributionStatus,
  action: ModerationAction,
): ContributionStatus {
  switch (action) {
    case 'flag':
      return 'flagged'
    case 'dismiss_flag':
      return current === 'flagged' ? 'active' : current
    case 'hide':
      return 'hidden'
    case 'restore':
      return 'active'
    case 'resolve':
      return 'resolved'
    case 'unresolve':
      return 'active'
    default:
      return current
  }
}

export function useModerateContribution(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ contributionId, action, reason }: ModerateVariables): Promise<Contribution> => {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('moderate_contribution', {
        p_contribution_id: contributionId,
        p_action: action,
        p_reason: reason ?? '',
      })
      if (error) throw error
      return data as Contribution
    },
    onMutate: async ({ contributionId, action }) => {
      await queryClient.cancelQueries({ queryKey: roomKeys.contributions(roomId) })
      const previous = queryClient.getQueryData<Contribution[]>(roomKeys.contributions(roomId))

      queryClient.setQueryData<Contribution[]>(roomKeys.contributions(roomId), (current) =>
        (current ?? []).map((item) => {
          if (item.id !== contributionId) return item
          if (action === 'pin') return { ...item, pinned: true }
          if (action === 'unpin') return { ...item, pinned: false }
          return { ...item, status: optimisticStatus(item.status, action) }
        }),
      )

      return { previous }
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Contribution[]>(roomKeys.contributions(roomId), (current) =>
        (current ?? []).map((item) => (item.id === updated.id ? updated : item)),
      )
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(roomKeys.contributions(roomId), context.previous)
      }
      toast.error(errorMessage(error, 'That moderation action did not go through.'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: roomKeys.contributions(roomId) })
      queryClient.invalidateQueries({ queryKey: roomKeys.flags(roomId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Argument links
// ---------------------------------------------------------------------------

export type AddLinkVariables = {
  sourceId: string
  targetId: string
  relation: LinkRelation
}

export function useAddLink(roomId: string) {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async ({ sourceId, targetId, relation }: AddLinkVariables): Promise<ContributionLink> => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('contribution_links')
        .insert({ room_id: roomId, source_id: sourceId, target_id: targetId, relation })
        .select('id, room_id, source_id, target_id, relation, created_by, created_at')
        .single()
      if (error) throw error
      return data as ContributionLink
    },
    onMutate: async ({ sourceId, targetId, relation }) => {
      await queryClient.cancelQueries({ queryKey: roomKeys.links(roomId) })
      const previous = queryClient.getQueryData<ContributionLink[]>(roomKeys.links(roomId))
      const optimistic: ContributionLink = {
        id: tempId(),
        room_id: roomId,
        source_id: sourceId,
        target_id: targetId,
        relation,
        created_by: user?.id ?? '',
        created_at: new Date().toISOString(),
      }
      queryClient.setQueryData<ContributionLink[]>(roomKeys.links(roomId), (current) => [
        ...(current ?? []),
        optimistic,
      ])
      return { previous }
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(roomKeys.links(roomId), context.previous)
      }
      toast.error(errorMessage(error, 'That link could not be added.'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: roomKeys.links(roomId) })
    },
  })
}

export function useDeleteLink(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (linkId: string): Promise<void> => {
      const supabase = createClient()
      const { error } = await supabase.from('contribution_links').delete().eq('id', linkId)
      if (error) throw error
    },
    onMutate: async (linkId) => {
      await queryClient.cancelQueries({ queryKey: roomKeys.links(roomId) })
      const previous = queryClient.getQueryData<ContributionLink[]>(roomKeys.links(roomId))
      queryClient.setQueryData<ContributionLink[]>(roomKeys.links(roomId), (current) =>
        (current ?? []).filter((link) => link.id !== linkId),
      )
      return { previous }
    },
    onError: (error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(roomKeys.links(roomId), context.previous)
      }
      toast.error(errorMessage(error, 'That link could not be removed.'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: roomKeys.links(roomId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Membership & invites
// ---------------------------------------------------------------------------

export function useSetMemberRole(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: MemberRole }): Promise<void> => {
      const supabase = createClient()
      const { error } = await supabase.rpc('set_member_role', {
        p_room_id: roomId,
        p_user_id: userId,
        p_role: role,
      })
      if (error) throw error
    },
    onMutate: async ({ userId, role }) => {
      await queryClient.cancelQueries({ queryKey: roomKeys.members(roomId) })
      const previous = queryClient.getQueryData<RoomMember[]>(roomKeys.members(roomId))
      queryClient.setQueryData<RoomMember[]>(roomKeys.members(roomId), (current) =>
        (current ?? []).map((member) =>
          member.user_id === userId ? { ...member, role } : member,
        ),
      )
      return { previous }
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(roomKeys.members(roomId), context.previous)
      }
      toast.error(errorMessage(error, 'That role change could not be saved.'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: roomKeys.members(roomId) })
      queryClient.invalidateQueries({ queryKey: roomDirectoryKey })
    },
  })
}

export function useRotateInvite(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<string> => {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('rotate_invite_code', { p_room_id: roomId })
      if (error) throw error
      return data as string
    },
    onSuccess: (code) => {
      queryClient.setQueryData<string>(roomKeys.invite(roomId), code)
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'The invite code could not be rotated.'))
    },
  })
}
