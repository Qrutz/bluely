import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'
import { agentFromSession, createServer, joinServer } from '@/lib/atproto'
import { upsertServer, upsertMembership, listServers, listServersByMember, getMemberCount } from '@/lib/db'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const forDid = searchParams.get('member')

  const servers = forDid ? listServersByMember(forDid) : listServers()
  const result = servers.map(s => ({
    ...s,
    memberCount: getMemberCount(s.uri),
  }))
  return NextResponse.json(result)
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { name, description, avatarEmoji } = await req.json()
  if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 })

  const agent = agentFromSession(session)
  const record = await createServer(agent, { name, description, avatarEmoji })

  upsertServer({
    uri: record.uri,
    ownerDid: session.did,
    name,
    description,
    avatarEmoji,
    createdAt: new Date().toISOString(),
  })

  // Owner auto-joins their own server
  const membership = await joinServer(agent, record.uri)
  upsertMembership({
    uri: membership.uri,
    serverUri: record.uri,
    memberDid: session.did,
    createdAt: new Date().toISOString(),
  })

  return NextResponse.json({ uri: record.uri, cid: record.cid })
}
