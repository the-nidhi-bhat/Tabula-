import { describe, expect, it } from 'vitest'
import {
  canDeleteContribution,
  canEditContribution,
  canFlagContribution,
  canModerate,
  canPostAs,
  canResolveContribution,
  contributionFormSchema,
  emptyTypeCounts,
  inviteCodeSchema,
  roomFormSchema,
  signUpSchema,
} from '@/lib/tabula'
import type { Contribution } from '@/lib/types'

function makeContribution(overrides: Partial<Contribution> = {}): Contribution {
  return {
    id: 'c1',
    room_id: 'r1',
    author_id: 'author-1',
    type: 'thesis',
    status: 'active',
    headline: 'A clear thesis',
    body: '',
    source_url: null,
    parent_id: null,
    target_contribution_id: null,
    relation: null,
    pinned: false,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('role permissions', () => {
  it('allows hosts and moderators to moderate', () => {
    expect(canModerate('host')).toBe(true)
    expect(canModerate('moderator')).toBe(true)
    expect(canModerate('participant')).toBe(false)
    expect(canModerate('observer')).toBe(false)
    expect(canModerate(null)).toBe(false)
  })

  it('only lets posting roles contribute in active labs', () => {
    expect(canPostAs('participant', 'active')).toBe(true)
    expect(canPostAs('host', 'active')).toBe(true)
    expect(canPostAs('observer', 'active')).toBe(false)
    expect(canPostAs('participant', 'locked')).toBe(false)
    expect(canPostAs('host', 'resolved')).toBe(false)
    expect(canPostAs(null, 'active')).toBe(false)
  })

  it('lets authors edit their own visible contributions only while the lab is active', () => {
    const contribution = makeContribution()
    expect(canEditContribution(contribution, 'author-1', 'active')).toBe(true)
    expect(canEditContribution(makeContribution({ status: 'flagged' }), 'author-1', 'active')).toBe(true)
    expect(canEditContribution(makeContribution({ status: 'hidden' }), 'author-1', 'active')).toBe(false)
    expect(canEditContribution(contribution, 'someone-else', 'active')).toBe(false)
    expect(canEditContribution(contribution, 'author-1', 'locked')).toBe(false)
    expect(canEditContribution(contribution, null, 'active')).toBe(false)
  })

  it('lets moderators delete any contribution while authors delete their own in active labs', () => {
    const contribution = makeContribution()
    expect(canDeleteContribution(contribution, null, 'moderator', 'locked')).toBe(true)
    expect(canDeleteContribution(contribution, 'author-1', 'participant', 'active')).toBe(true)
    expect(canDeleteContribution(contribution, 'author-1', 'participant', 'resolved')).toBe(false)
    expect(canDeleteContribution(contribution, 'someone-else', 'participant', 'active')).toBe(false)
  })

  it('lets authors and moderators resolve contributions', () => {
    const contribution = makeContribution()
    expect(canResolveContribution(contribution, 'author-1', 'participant')).toBe(true)
    expect(canResolveContribution(contribution, 'someone-else', 'host')).toBe(true)
    expect(canResolveContribution(contribution, 'someone-else', 'observer')).toBe(false)
  })

  it('only lets posting members flag other people’s active contributions', () => {
    expect(canFlagContribution(makeContribution(), 'reader-1', 'participant', 'active')).toBe(true)
    expect(canFlagContribution(makeContribution(), 'author-1', 'participant', 'active')).toBe(false)
    expect(canFlagContribution(makeContribution(), 'reader-1', 'observer', 'active')).toBe(false)
    expect(canFlagContribution(makeContribution(), 'reader-1', 'participant', 'locked')).toBe(false)
    expect(
      canFlagContribution(makeContribution({ status: 'resolved' }), 'reader-1', 'moderator', 'active'),
    ).toBe(false)
  })
})

describe('roomFormSchema', () => {
  const validRoom = {
    title: 'Should cities ban private cars in their centres?',
    framingQuestion: 'What would the evidence for and against a car-free centre actually look like?',
    contextBrief: '',
    groundRules: '',
    tags: ['cities'],
    visibility: 'public' as const,
    defaultJoinRole: 'participant' as const,
    openingThesisHeadline: '',
    openingThesisBody: '',
  }

  it('accepts a complete room', () => {
    expect(roomFormSchema.safeParse(validRoom).success).toBe(true)
  })

  it('rejects short titles and more than eight tags', () => {
    expect(roomFormSchema.safeParse({ ...validRoom, title: 'No' }).success).toBe(false)
    expect(
      roomFormSchema.safeParse({ ...validRoom, tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] }).success,
    ).toBe(false)
  })

  it('requires a headline when the opening thesis has a body', () => {
    const result = roomFormSchema.safeParse({
      ...validRoom,
      openingThesisHeadline: '',
      openingThesisBody: 'A long argument without a headline.',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path.join('.'))).toContain('openingThesisHeadline')
    }
  })
})

describe('contributionFormSchema', () => {
  const validContribution = {
    type: 'thesis' as const,
    headline: 'Congestion pricing works',
    body: '',
    sourceUrl: '',
    parentId: '',
    targetContributionId: '',
    relation: '',
  }

  it('accepts a plain contribution', () => {
    expect(contributionFormSchema.safeParse(validContribution).success).toBe(true)
  })

  it('requires an http(s) source URL', () => {
    expect(
      contributionFormSchema.safeParse({ ...validContribution, sourceUrl: 'https://example.org/study' }).success,
    ).toBe(true)
    expect(
      contributionFormSchema.safeParse({ ...validContribution, sourceUrl: 'javascript:alert(1)' }).success,
    ).toBe(false)
  })

  it('requires a relation and a distinct target when linking to another contribution', () => {
    expect(
      contributionFormSchema.safeParse({ ...validContribution, targetContributionId: 'c2', relation: '' }).success,
    ).toBe(false)
    expect(
      contributionFormSchema.safeParse({
        ...validContribution,
        parentId: 'c2',
        targetContributionId: 'c2',
        relation: 'challenges',
      }).success,
    ).toBe(false)
    expect(
      contributionFormSchema.safeParse({
        ...validContribution,
        targetContributionId: 'c2',
        relation: 'challenges',
      }).success,
    ).toBe(true)
  })
})

describe('smaller schemas and helpers', () => {
  it('accepts 8-character hex invite codes only', () => {
    expect(inviteCodeSchema.safeParse('4f9A1c2b').success).toBe(true)
    expect(inviteCodeSchema.safeParse(' 4f9a1c2b ').success).toBe(true)
    expect(inviteCodeSchema.safeParse('4f9a1c2').success).toBe(false)
    expect(inviteCodeSchema.safeParse('zzzzzzzz').success).toBe(false)
  })

  it('enforces an 8-character password on sign up', () => {
    const base = { displayName: 'Nidhi', email: 'nidhi@example.org' }
    expect(signUpSchema.safeParse({ ...base, password: 'short' }).success).toBe(false)
    expect(signUpSchema.safeParse({ ...base, password: 'longenough' }).success).toBe(true)
  })

  it('starts every contribution type counter at zero', () => {
    expect(emptyTypeCounts()).toEqual({
      thesis: 0,
      evidence: 0,
      counterargument: 0,
      question: 0,
      synthesis: 0,
    })
  })
})
