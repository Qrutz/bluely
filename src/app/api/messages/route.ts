import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'
import { agentFromSession, sendMessage } from '@/lib/atproto'
import { upsertMessage, listMessages } from '@/lib/db'
import { encryptText, decryptText } from '@/lib/crypto'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const channelUri = searchParams.get('channelUri')
  if (!channelUri) return NextResponse.json({ error: 'channelUri required' }, { status: 400 })

  const limit = Math.min(Number(searchParams.get('limit') ?? 50), 100)
  const messages = listMessages(channelUri, limit).map(m => ({ ...m, text: decryptText(m.text) }))
  return NextResponse.json(messages)
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { channelUri, text, replyTo } = await req.json()
  if (!channelUri || !text?.trim()) {
    return NextResponse.json({ error: 'channelUri and text required' }, { status: 400 })
  }

  const agent = agentFromSession(session)
  const encrypted = encryptText(text.trim())
  const record = await sendMessage(agent, { channelUri, text: encrypted, replyTo })

  upsertMessage({
    uri: record.uri,
    channelUri,
    authorDid: session.did,
    text: encrypted,
    replyTo,
    createdAt: new Date().toISOString(),
  })

  return NextResponse.json({ uri: record.uri, cid: record.cid })
}
