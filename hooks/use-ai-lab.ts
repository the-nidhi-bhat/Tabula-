'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { roomKeys } from '@/hooks/use-room-workspace'
import type { AiSummary, AiSummaryKind, ContributionType } from '@/lib/types'
import type { DraftTone } from '@/lib/ai/schemas'

const ENDPOINT: Record<AiSummaryKind, string> = {
  summary: '/api/ai/summarize',
  steelman: '/api/ai/steelman',
  tone_check: '/api/ai/tone-check',
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Could not reach the AI service. Check your connection and try again.')
  }

  const payload = (await response.json().catch(() => null)) as
    | { error?: string; summary?: AiSummary; tone?: DraftTone }
    | null

  if (!response.ok) {
    throw new Error(payload?.error ?? 'The AI service could not complete that request.')
  }
  return payload as T
}

export function useGenerateAiSummary(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (kind: AiSummaryKind): Promise<AiSummary> => {
      const payload = await postJson<{ summary: AiSummary }>(ENDPOINT[kind], { roomId })
      if (!payload.summary) throw new Error('The AI service returned an empty result.')
      return payload.summary
    },
    onSuccess: (summary) => {
      queryClient.setQueryData<AiSummary[]>(roomKeys.summaries(roomId), (current) => {
        const rest = (current ?? []).filter((item) => item.kind !== summary.kind)
        return [...rest, summary]
      })
      queryClient.invalidateQueries({ queryKey: roomKeys.summaries(roomId) })
    },
  })
}

export type DraftCheckInput = {
  headline: string
  body: string
  type: ContributionType
}

export function useCheckDraftTone(roomId: string) {
  return useMutation({
    mutationFn: async (draft: DraftCheckInput): Promise<DraftTone> => {
      const payload = await postJson<{ tone: DraftTone }>('/api/ai/tone-check', { roomId, draft })
      if (!payload.tone) throw new Error('The tone check returned an empty result.')
      return payload.tone
    },
  })
}
