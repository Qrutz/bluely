import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'
import { agentFromSession, sendDirectMessage } from '@/lib/atproto'
import { upsertDirectMessage, listDMConversations } from '@/lib/db'
import { encryptText } from '@/lib/crypto'

export async function GET() {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(listDMConversations(session.did))
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { recipientDid, text } = await req.json()
  if (!recipientDid || !text?.trim()) {
    return NextResponse.json({ error: 'recipientDid and text required' }, { status: 400 })
  }

  const agent = agentFromSession(session)
  const encrypted = encryptText(text.trim())
  const record = await sendDirectMessage(agent, { recipientDid, text: encrypted })

  upsertDirectMessage({
    uri: record.uri,
    senderDid: session.did,
    recipientDid,
    text: encrypted,
    createdAt: new Date().toISOString(),
  })

  return NextResponse.json({ uri: record.uri })
}
