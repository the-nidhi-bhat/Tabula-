import type { Metadata } from 'next'
import { RoomWorkspace } from '@/components/rooms/room-workspace'

export const metadata: Metadata = {
  title: 'Discussion Lab',
  description:
    'A structured Tabula lab: typed contributions, a threaded reading view, an interactive argument map, and neutral AI synthesis.',
}

export default async function RoomWorkspacePage({
  params,
}: {
  params: Promise<{ roomId: string }>
}) {
  const { roomId } = await params
  return <RoomWorkspace key={roomId} roomId={roomId} />
}
