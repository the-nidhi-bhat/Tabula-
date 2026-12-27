'use client'

import { createContext, useContext } from 'react'
import type {
  Contribution,
  ContributionFlag,
  ContributionLink,
  ContributionType,
  MemberRole,
  ModerationAction,
  ProfileLite,
  Reaction,
  ReactionType,
  Room,
  RoomMember,
} from '@/lib/types'

export type ThreadSort = 'oldest' | 'newest' | 'endorsed'

export type WorkspaceContextValue = {
  room: Room
  roomId: string
  contributions: Contribution[]
  contributionById: Map<string, Contribution>
  links: ContributionLink[]
  reactions: Reaction[]
  flags: ContributionFlag[]
  members: RoomMember[]
  profileById: Map<string, ProfileLite>
  currentUserId: string | null
  myRole: MemberRole | null
  canPost: boolean
  canModerate: boolean
  highlightedId: string | null
  onReply: (parent: Contribution | null, suggestedType?: ContributionType) => void
  onEdit: (contribution: Contribution) => void
  onDelete: (contribution: Contribution) => void
  onModerate: (contribution: Contribution, action: ModerationAction, reason?: string) => void
  onFlag: (contribution: Contribution) => void
  onConnect: (source?: Contribution | null, target?: Contribution | null) => void
  onJumpTo: (contributionId: string) => void
  onToggleReaction: (
    contributionId: string,
    reactionType: ReactionType,
    nextActive: boolean,
  ) => void
  onDeleteLink: (link: ContributionLink) => void
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export const WorkspaceProvider = WorkspaceContext.Provider

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext)
  if (!context) {
    throw new Error('useWorkspace must be used inside a lab workspace')
  }
  return context
}
