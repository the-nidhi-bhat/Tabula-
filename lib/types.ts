/**
 * Domain models mirroring the Tabula Postgres schema (supabase/migrations).
 */

export type RoomVisibility = 'public' | 'private'
export type RoomStatus = 'active' | 'resolved' | 'locked'
export type MemberRole = 'host' | 'moderator' | 'participant' | 'observer'
export type ContributionType =
  | 'thesis'
  | 'evidence'
  | 'counterargument'
  | 'question'
  | 'synthesis'
export type ContributionStatus = 'active' | 'flagged' | 'hidden' | 'resolved'
export type LinkRelation =
  | 'supports'
  | 'challenges'
  | 'responds_to'
  | 'synthesizes'
  | 'raises_question'
export type ReactionType = 'endorse' | 'well_sourced' | 'thoughtful' | 'crux'
export type AiSummaryKind = 'summary' | 'steelman' | 'tone_check'

export type Profile = {
  id: string
  display_name: string
  handle: string | null
  bio: string
  avatar_url: string | null
  default_view: 'thread' | 'map'
  created_at: string
  updated_at: string
}

/** The publicly readable subset of a profile. */
export type ProfileLite = Pick<Profile, 'id' | 'display_name' | 'handle' | 'avatar_url'>

export type Room = {
  id: string
  slug: string
  title: string
  framing_question: string
  context_brief: string
  ground_rules: string
  tags: string[]
  visibility: RoomVisibility
  status: RoomStatus
  default_join_role: 'participant' | 'observer'
  created_by: string | null
  created_at: string
  updated_at: string
}

export type RoomMember = {
  room_id: string
  user_id: string
  role: MemberRole
  joined_at: string
}

export type MemberProfile = {
  display_name: string
  handle: string | null
  avatar_url: string | null
}

export type MemberWithProfile = RoomMember & {
  profile: MemberProfile | null
}

export type Contribution = {
  id: string
  room_id: string
  author_id: string
  type: ContributionType
  status: ContributionStatus
  headline: string
  body: string
  source_url: string | null
  parent_id: string | null
  target_contribution_id: string | null
  relation: LinkRelation | null
  pinned: boolean
  created_at: string
  updated_at: string
}

export type ContributionFlag = {
  id: string
  contribution_id: string
  room_id: string
  reporter_id: string
  reason: string
  created_at: string
}

export type ContributionLink = {
  id: string
  room_id: string
  source_id: string
  target_id: string
  relation: LinkRelation
  created_by: string
  created_at: string
}

export type Reaction = {
  contribution_id: string
  user_id: string
  room_id: string
  reaction_type: ReactionType
  created_at: string
}

export type AiSummary = {
  id: string
  room_id: string
  kind: AiSummaryKind
  content: unknown
  model: string | null
  contribution_count: number
  generated_by: string | null
  created_at: string
  updated_at: string
}

/** A room enriched with directory counts and the viewer's membership. */
export type RoomSummary = Room & {
  participantCount: number
  contributionCount: number
  typeCounts: Record<ContributionType, number>
  myRole: MemberRole | null
}

export type ModerationAction =
  | 'flag'
  | 'dismiss_flag'
  | 'hide'
  | 'restore'
  | 'pin'
  | 'unpin'
  | 'resolve'
  | 'unresolve'
