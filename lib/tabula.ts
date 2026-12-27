import { z } from 'zod'
import type {
  AiSummaryKind,
  Contribution,
  ContributionStatus,
  ContributionType,
  LinkRelation,
  MemberRole,
  ReactionType,
  RoomStatus,
  RoomVisibility,
} from '@/lib/types'

export const CONTRIBUTION_TYPES_TUPLE = [
  'thesis',
  'evidence',
  'counterargument',
  'question',
  'synthesis',
] as const

export const LINK_RELATIONS_TUPLE = [
  'supports',
  'challenges',
  'responds_to',
  'synthesizes',
  'raises_question',
] as const

export const REACTION_TYPES_TUPLE = [
  'endorse',
  'well_sourced',
  'thoughtful',
  'crux',
] as const

export const MEMBER_ROLES_TUPLE = ['host', 'moderator', 'participant', 'observer'] as const
export const ROOM_STATUSES_TUPLE = ['active', 'resolved', 'locked'] as const
export const CONTRIBUTION_STATUSES_TUPLE = ['active', 'flagged', 'hidden', 'resolved'] as const

export const AI_SUMMARY_KINDS: AiSummaryKind[] = ['summary', 'steelman', 'tone_check']

type ContributionTypeMeta = {
  label: string
  plural: string
  shortDescription: string
  /** Editorial prompt shown while composing this type. */
  writingPrompt: string
  placeholder: string
  ink: string
  tint: string
  border: string
}

export const CONTRIBUTION_TYPES: Record<ContributionType, ContributionTypeMeta> = {
  thesis: {
    label: 'Thesis',
    plural: 'Theses',
    shortDescription: 'A central claim, proposition, or framing stance.',
    writingPrompt:
      'State the claim plainly in one sentence a sceptic could still understand. Give the reader something specific to agree or disagree with.',
    placeholder: 'The strongest version of the claim is… because…',
    ink: 'var(--type-thesis)',
    tint: 'var(--type-thesis-tint)',
    border: 'var(--type-thesis-border)',
  },
  evidence: {
    label: 'Evidence',
    plural: 'Evidence',
    shortDescription: 'Empirical data, citations, case studies, or concrete grounding.',
    writingPrompt:
      'Anchor the claim in something checkable. Say what the source shows, where it comes from, and how far it reaches — or cite the gap.',
    placeholder: 'A study / dataset / case that bears on this shows…',
    ink: 'var(--type-evidence)',
    tint: 'var(--type-evidence-tint)',
    border: 'var(--type-evidence-border)',
  },
  counterargument: {
    label: 'Counterargument',
    plural: 'Counterarguments',
    shortDescription: 'A substantive rebuttal, edge case, or alternative framing.',
    writingPrompt:
      'Take the strongest opposing reading, not the easiest one. Name the assumption you are contesting and the case where the claim breaks.',
    placeholder: 'This holds only if… but when… the conclusion fails because…',
    ink: 'var(--type-counterargument)',
    tint: 'var(--type-counterargument-tint)',
    border: 'var(--type-counterargument-border)',
  },
  question: {
    label: 'Question',
    plural: 'Questions',
    shortDescription: 'A clarifying inquiry, empirical gap, or unresolved crux.',
    writingPrompt:
      'Ask the question that would actually move the discussion. Make clear why the answer is not yet settled here.',
    placeholder: 'What would settle…? Do we have any evidence on…?',
    ink: 'var(--type-question)',
    tint: 'var(--type-question-tint)',
    border: 'var(--type-question-border)',
  },
  synthesis: {
    label: 'Synthesis',
    plural: 'Syntheses',
    shortDescription: 'Common ground, integrated nuance, or a proposed path forward.',
    writingPrompt:
      'Name where the strongest threads agree, where they genuinely diverge, and what a careful next step would look like.',
    placeholder: 'Reading the thread together, we can agree that… and the live gap is…',
    ink: 'var(--type-synthesis)',
    tint: 'var(--type-synthesis-tint)',
    border: 'var(--type-synthesis-border)',
  },
}

export const TYPE_ORDER: ContributionType[] = [
  'thesis',
  'evidence',
  'counterargument',
  'question',
  'synthesis',
]

/** Contextual reply suggestions, keyed by the parent contribution's type. */
export const QUICK_REPLY_SUGGESTIONS: Record<ContributionType, ContributionType[]> = {
  thesis: ['evidence', 'counterargument', 'question'],
  evidence: ['counterargument', 'question', 'synthesis'],
  counterargument: ['evidence', 'question', 'synthesis'],
  question: ['evidence', 'synthesis'],
  synthesis: ['question', 'evidence'],
}

type ReactionMeta = { label: string; description: string }

export const REACTION_TYPES: Record<ReactionType, ReactionMeta> = {
  endorse: {
    label: 'Insightful',
    description: 'This contribution moved the discussion forward.',
  },
  well_sourced: {
    label: 'Well-sourced',
    description: 'Claims are grounded in checkable evidence.',
  },
  thoughtful: {
    label: 'Nuanced',
    description: 'Fair to the other side and alive to trade-offs.',
  },
  crux: {
    label: 'Key crux',
    description: 'This is the point the whole discussion turns on.',
  },
}

export const REACTION_ORDER: ReactionType[] = ['endorse', 'well_sourced', 'thoughtful', 'crux']

type RelationMeta = { label: string; verb: string; description: string; color: string }

export const LINK_RELATIONS: Record<LinkRelation, RelationMeta> = {
  supports: {
    label: 'Supports',
    verb: 'supports',
    description: 'Offers grounds that strengthen the target claim.',
    color: 'var(--type-evidence)',
  },
  challenges: {
    label: 'Challenges',
    verb: 'challenges',
    description: 'Contests the target claim or its evidence.',
    color: 'var(--type-counterargument)',
  },
  responds_to: {
    label: 'Responds to',
    verb: 'responds to',
    description: 'Directly replies to the target in the thread.',
    color: 'var(--ring)',
  },
  synthesizes: {
    label: 'Synthesizes',
    verb: 'synthesizes',
    description: 'Draws the target together with other threads.',
    color: 'var(--type-synthesis)',
  },
  raises_question: {
    label: 'Raises question',
    verb: 'raises a question about',
    description: 'Surfaces an unresolved gap in the target.',
    color: 'var(--type-question)',
  },
}

export const LINK_RELATION_ORDER: LinkRelation[] = [
  'supports',
  'challenges',
  'responds_to',
  'synthesizes',
  'raises_question',
]

export const MEMBER_ROLES: Record<MemberRole, { label: string; description: string }> = {
  host: { label: 'Host', description: 'Stewards the lab: settings, roles, and lifecycle.' },
  moderator: { label: 'Moderator', description: 'Can pin, resolve, hide, and restore contributions.' },
  participant: { label: 'Participant', description: 'Can post, edit, react, and link contributions.' },
  observer: { label: 'Observer', description: 'Reads and endorses; cannot post.' },
}

export const ROOM_STATUS_META: Record<RoomStatus, { label: string; description: string }> = {
  active: { label: 'Active', description: 'Open for new contributions.' },
  resolved: {
    label: 'Resolved',
    description: 'The lab has landed on a synthesis; new contributions are paused.',
  },
  locked: {
    label: 'Locked',
    description: 'The archive is sealed. Everything stays readable, nothing changes.',
  },
}

export const VISIBILITY_META: Record<RoomVisibility, { label: string; description: string }> = {
  public: { label: 'Public', description: 'Listed in the directory; anyone can read.' },
  private: { label: 'Private', description: 'Reachable only by members and invite code.' },
}

export const CONTRIBUTION_STATUS_META: Record<ContributionStatus, { label: string }> = {
  active: { label: 'Active' },
  flagged: { label: 'Flagged' },
  hidden: { label: 'Hidden' },
  resolved: { label: 'Resolved' },
}

export const AI_KIND_META: Record<AiSummaryKind, { label: string; title: string; description: string }> = {
  summary: {
    label: 'Summary',
    title: 'Neutral summary & takeaways',
    description:
      'Where the room agrees, where it genuinely diverges, and what remains unresolved — without picking a side.',
  },
  steelman: {
    label: 'Steelman',
    title: 'Steelman & counterargument lab',
    description:
      'The most defensible version of each thesis, the strongest challenge to it, and the evidence that would settle the matter.',
  },
  tone_check: {
    label: 'Tone check',
    title: 'Constructive tone check',
    description:
      'A quiet read of the room’s temperature: where the discourse is constructive and where it is starting to sharpen.',
  },
}

// ---------------------------------------------------------------------------
// Permission helpers
// ---------------------------------------------------------------------------

export function canModerate(role: MemberRole | null | undefined): boolean {
  return role === 'host' || role === 'moderator'
}

export function canPostAs(role: MemberRole | null | undefined, status: RoomStatus): boolean {
  return (
    status === 'active' &&
    (role === 'host' || role === 'moderator' || role === 'participant')
  )
}

export function canEditContribution(
  contribution: Contribution,
  userId: string | null | undefined,
  roomStatus: RoomStatus,
): boolean {
  if (!userId || roomStatus !== 'active') return false
  if (contribution.author_id !== userId) return false
  return contribution.status === 'active' || contribution.status === 'flagged'
}

export function canDeleteContribution(
  contribution: Contribution,
  userId: string | null | undefined,
  role: MemberRole | null | undefined,
  roomStatus: RoomStatus,
): boolean {
  if (canModerate(role)) return true
  if (!userId || roomStatus !== 'active') return false
  return contribution.author_id === userId
}

export function canResolveContribution(
  contribution: Contribution,
  userId: string | null | undefined,
  role: MemberRole | null | undefined,
): boolean {
  return canModerate(role) || (!!userId && contribution.author_id === userId)
}

export function canFlagContribution(
  contribution: Contribution,
  userId: string | null | undefined,
  role: MemberRole | null | undefined,
  roomStatus: RoomStatus,
): boolean {
  if (!userId || !canPostAs(role, roomStatus)) return false
  if (contribution.author_id === userId) return false
  return contribution.status === 'active'
}

// ---------------------------------------------------------------------------
// Validation schemas (shared by React Hook Form and server route handlers)
// ---------------------------------------------------------------------------

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export const roomFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Give the lab a title of at least 3 characters.')
      .max(120, 'Keep the title under 120 characters.'),
    framingQuestion: z
      .string()
      .trim()
      .min(8, 'A framing question of at least 8 characters gives the room a spine.')
      .max(400, 'Keep the framing question under 400 characters.'),
    contextBrief: z.string().max(6000, 'Keep the context brief under 6,000 characters.'),
    groundRules: z.string().max(3000, 'Keep the ground rules under 3,000 characters.'),
    tags: z
      .array(z.string().trim().min(1).max(24, 'Tags are limited to 24 characters.'))
      .max(8, 'Use at most 8 tags.'),
    visibility: z.enum(['public', 'private']),
    defaultJoinRole: z.enum(['participant', 'observer']),
    openingThesisHeadline: z.string().trim().max(160, 'Keep the thesis headline under 160 characters.'),
    openingThesisBody: z.string().max(8000, 'Keep the opening thesis under 8,000 characters.'),
  })
  .superRefine((values, ctx) => {
    if (values.openingThesisHeadline.length > 0 && values.openingThesisHeadline.length < 3) {
      ctx.addIssue({
        code: 'custom',
        path: ['openingThesisHeadline'],
        message: 'An opening thesis needs at least 3 characters — or leave it blank.',
      })
    }
    if (values.openingThesisBody.trim().length > 0 && values.openingThesisHeadline.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['openingThesisHeadline'],
        message: 'Add a headline for the opening thesis, or clear its body.',
      })
    }
  })

export type RoomFormValues = z.infer<typeof roomFormSchema>

export const contributionFormSchema = z
  .object({
    type: z.enum(CONTRIBUTION_TYPES_TUPLE),
    headline: z
      .string()
      .trim()
      .min(3, 'A headline of at least 3 characters.')
      .max(160, 'Keep the headline under 160 characters.'),
    body: z.string().max(12000, 'Keep the body under 12,000 characters.'),
    sourceUrl: z.string().trim().max(2000, 'That source URL is too long.'),
    parentId: z.string(),
    targetContributionId: z.string(),
    relation: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.sourceUrl.length > 0 && !isHttpUrl(values.sourceUrl)) {
      ctx.addIssue({
        code: 'custom',
        path: ['sourceUrl'],
        message: 'Enter a full http(s) URL, e.g. https://example.org/source.',
      })
    }
    if (values.targetContributionId.length > 0 && values.relation.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['relation'],
        message: 'Choose how this contribution relates to the one you are linking.',
      })
    }
    if (values.targetContributionId.length > 0 && values.parentId === values.targetContributionId) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetContributionId'],
        message: 'Link to a different contribution than the one you are replying to.',
      })
    }
  })

export type ContributionFormValues = z.infer<typeof contributionFormSchema>

export const linkFormSchema = z
  .object({
    sourceId: z.string().min(1, 'Choose the contribution that makes the point.'),
    targetId: z.string().min(1, 'Choose the contribution being addressed.'),
    relation: z.enum(LINK_RELATIONS_TUPLE),
  })
  .superRefine((values, ctx) => {
    if (values.sourceId && values.sourceId === values.targetId) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetId'],
        message: 'A contribution cannot link to itself.',
      })
    }
  })

export type LinkFormValues = z.infer<typeof linkFormSchema>

export const profileFormSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, 'Display name is required.')
      .max(60, 'Keep the display name under 60 characters.'),
    handle: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_]{3,24}$/, 'Use 3–24 letters, numbers, or underscores.'),
    bio: z.string().max(280, 'Keep the bio under 280 characters.'),
    avatarUrl: z.string().trim().max(500, 'That avatar URL is too long.'),
    defaultView: z.enum(['thread', 'map']),
  })
  .superRefine((values, ctx) => {
    if (values.avatarUrl.length > 0 && !isHttpUrl(values.avatarUrl)) {
      ctx.addIssue({
        code: 'custom',
        path: ['avatarUrl'],
        message: 'Enter a full http(s) image URL — or leave it blank.',
      })
    }
  })

export type ProfileFormValues = z.infer<typeof profileFormSchema>

export const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export type SignInValues = z.infer<typeof signInSchema>

export const signUpSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'What should the room call you?')
    .max(60, 'Keep the display name under 60 characters.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters for your password.'),
})

export type SignUpValues = z.infer<typeof signUpSchema>

export const inviteCodeSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{8}$/, 'Invite codes are 8 characters, like 4f9a1c2b.')

export const flagFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Briefly say what a moderator should look at.')
    .max(500, 'Keep the note under 500 characters.'),
})

export type FlagFormValues = z.infer<typeof flagFormSchema>

export const emptyTypeCounts = (): Record<ContributionType, number> => ({
  thesis: 0,
  evidence: 0,
  counterargument: 0,
  question: 0,
  synthesis: 0,
})
