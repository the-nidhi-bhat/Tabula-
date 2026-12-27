'use client'

import { useMemo } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useWorkspace } from '@/components/rooms/workspace-context'
import { useSetMemberRole } from '@/hooks/use-room-workspace'
import { initialsOf } from '@/lib/format'
import { MEMBER_ROLES } from '@/lib/tabula'
import type { MemberRole } from '@/lib/types'

const ROLE_ORDER: MemberRole[] = ['host', 'moderator', 'participant', 'observer']
const ASSIGNABLE_ROLES: MemberRole[] = ['moderator', 'participant', 'observer']

export function ParticipantRoster() {
  const { room, members, profileById, myRole, currentUserId } = useWorkspace()
  const setMemberRole = useSetMemberRole(room.id)
  const isHost = myRole === 'host'

  const sorted = useMemo(() => {
    return [...members].sort((a, b) => {
      const roleDiff = ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)
      if (roleDiff !== 0) return roleDiff
      return new Date(a.joined_at).getTime() - new Date(b.joined_at).getTime()
    })
  }, [members])

  const roleItems = ASSIGNABLE_ROLES.map((role) => ({
    value: role,
    label: MEMBER_ROLES[role].label,
  }))

  return (
    <section aria-labelledby="participants-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="participants-heading" className="meta-label">
          Participants
        </h2>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{members.length}</span>
      </div>

      {sorted.length === 0 ? (
        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
          No members yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {sorted.map((member) => {
            const profile = profileById.get(member.user_id)
            const name = profile?.display_name ?? 'Participant'
            const isSelf = member.user_id === currentUserId
            const canChange = isHost && member.role !== 'host' && !isSelf
            return (
              <li key={member.user_id} className="flex items-start gap-2.5">
                <Avatar size="sm" className="mt-0.5">
                  {profile?.avatar_url ? <AvatarImage src={profile.avatar_url} alt="" /> : null}
                  <AvatarFallback className="font-mono text-[9.5px]">
                    {initialsOf(name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-[13.5px] leading-tight">
                    <span className="truncate font-medium text-foreground">{name}</span>
                    {isSelf ? (
                      <span className="shrink-0 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">
                        you
                      </span>
                    ) : null}
                  </p>
                  {profile?.handle ? (
                    <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                      @{profile.handle}
                    </p>
                  ) : null}
                </div>

                {canChange ? (
                  <Select
                    items={roleItems}
                    value={member.role}
                    onValueChange={(value) => {
                      if (typeof value !== 'string' || value === member.role) return
                      setMemberRole.mutate({
                        userId: member.user_id,
                        role: value as MemberRole,
                      })
                    }}
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label={`Role for ${name}`}
                      className="h-7 w-[104px] shrink-0 border-border bg-background px-2 font-mono text-[10.5px] uppercase tracking-[0.06em]"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {roleItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <span
                    title={MEMBER_ROLES[member.role].description}
                    className="shrink-0 rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-secondary-foreground"
                  >
                    {MEMBER_ROLES[member.role].label}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {isHost ? (
        <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
          As host you can change any member’s role. The host seat itself stays with you.
        </p>
      ) : null}
    </section>
  )
}
