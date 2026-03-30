import { NextRequest, NextResponse } from 'next/server'
import { login } from '@/lib/atproto'
import { createSessionCookie } from '@/lib/session'
import { crawlUserRepo } from '@/lib/atproto'
import { upsertServer, upsertChannel, upsertMessage, upsertMembership } from '@/lib/db'

export async function POST(req: NextRequest) {
  const { identifier, password } = await req.json()
  if (!identifier || !password) {
    return NextResponse.json({ error: 'Missing credentials' }, { status: 400 })
  }

  try {
    const { session } = await login(identifier, password)
    await createSessionCookie(session)

    // Crawl the user's repo and index their records into our AppView
    indexUserRepo(session.did).catch(() => {})

    return NextResponse.json({ did: session.did, handle: session.handle })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Login failed' }, { status: 401 })
  }
}

async function indexUserRepo(did: string) {
  const data = await crawlUserRepo(did)
  for (const r of data.servers) {
    const v = r.value as any
    upsertServer({ uri: r.uri, ownerDid: did, name: v.name, description: v.description, avatarEmoji: v.avatarEmoji, createdAt: v.createdAt })
  }
  for (const r of data.channels) {
    const v = r.value as any
    try { upsertChannel({ uri: r.uri, serverUri: v.serverUri, ownerDid: did, name: v.name, description: v.description, createdAt: v.createdAt }) } catch {}
  }
  for (const r of data.messages) {
    const v = r.value as any
    try { upsertMessage({ uri: r.uri, channelUri: v.channelUri, authorDid: did, text: v.text, replyTo: v.replyTo, createdAt: v.createdAt }) } catch {}
  }
  for (const r of data.memberships) {
    const v = r.value as any
    try { upsertMembership({ uri: r.uri, serverUri: v.serverUri, memberDid: did, createdAt: v.createdAt }) } catch {}
  }
}
