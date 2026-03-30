import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'
import { agentFromSession, joinServer } from '@/lib/atproto'
import { upsertMembership, getMembership, getServer } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ serverUri: string }> }
) {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { serverUri } = await params
  const decoded = decodeURIComponent(serverUri)

  const server = getServer(decoded)
  if (!server) return NextResponse.json({ error: 'Server not found' }, { status: 404 })

  const existing = getMembership(decoded, session.did)
  if (existing) return NextResponse.json({ ok: true, alreadyMember: true })

  const agent = agentFromSession(session)
  const record = await joinServer(agent, decoded)

  upsertMembership({
    uri: record.uri,
    serverUri: decoded,
    memberDid: session.did,
    createdAt: new Date().toISOString(),
  })

  return NextResponse.json({ ok: true })
}
