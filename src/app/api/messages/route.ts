import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'
import { agentFromSession, sendMessage } from '@/lib/atproto'
import { upsertMessage, listMessages } from '@/lib/db'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const channelUri = searchParams.get('channelUri')
  if (!channelUri) return NextResponse.json({ error: 'channelUri required' }, { status: 400 })

  const limit = Math.min(Number(searchParams.get('limit') ?? 50), 100)
  return NextResponse.json(listMessages(channelUri, limit))
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { channelUri, text, replyTo } = await req.json()
  if (!channelUri || !text?.trim()) {
    return NextResponse.json({ error: 'channelUri and text required' }, { status: 400 })
  }

  const agent = agentFromSession(session)
  const record = await sendMessage(agent, { channelUri, text: text.trim(), replyTo })

  upsertMessage({
    uri: record.uri,
    channelUri,
    authorDid: session.did,
    text: text.trim(),
    replyTo,
    createdAt: new Date().toISOString(),
  })

  return NextResponse.json({ uri: record.uri, cid: record.cid })
}
