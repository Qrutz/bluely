import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'
import { agentFromSession, createChannel } from '@/lib/atproto'
import { upsertChannel, listChannels, getServer } from '@/lib/db'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const serverUri = searchParams.get('serverUri')
  if (!serverUri) return NextResponse.json({ error: 'serverUri required' }, { status: 400 })

  return NextResponse.json(listChannels(serverUri))
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { serverUri, name, description } = await req.json()
  if (!serverUri || !name) return NextResponse.json({ error: 'serverUri and name required' }, { status: 400 })

  const server = getServer(serverUri)
  if (!server) return NextResponse.json({ error: 'Server not found' }, { status: 404 })
  if (server.ownerDid !== session.did) {
    return NextResponse.json({ error: 'Only the server owner can add channels' }, { status: 403 })
  }

  const agent = agentFromSession(session)
  const record = await createChannel(agent, { serverUri, name, description })

  upsertChannel({
    uri: record.uri,
    serverUri,
    ownerDid: session.did,
    name: name.toLowerCase().replace(/\s+/g, '-'),
    description,
    createdAt: new Date().toISOString(),
  })

  return NextResponse.json({ uri: record.uri, cid: record.cid })
}
