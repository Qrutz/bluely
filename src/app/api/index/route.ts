import { NextRequest, NextResponse } from 'next/server'
import { crawlUserRepo } from '@/lib/atproto'
import { upsertServer, upsertChannel, upsertMessage, upsertMembership, upsertDirectMessage } from '@/lib/db'

// Public endpoint to index any user's repo into our AppView.
// Call with ?did=did:plc:xxx to crawl that user's Bluely records.
export async function POST(req: NextRequest) {
  const { did } = await req.json()
  if (!did) return NextResponse.json({ error: 'did required' }, { status: 400 })

  const data = await crawlUserRepo(did)
  let indexed = 0

  for (const r of data.servers) {
    const v = r.value as any
    upsertServer({ uri: r.uri, ownerDid: did, name: v.name, description: v.description, avatarEmoji: v.avatarEmoji, createdAt: v.createdAt })
    indexed++
  }
  for (const r of data.channels) {
    const v = r.value as any
    try { upsertChannel({ uri: r.uri, serverUri: v.serverUri, ownerDid: did, name: v.name, description: v.description, createdAt: v.createdAt }); indexed++ } catch {}
  }
  for (const r of data.messages) {
    const v = r.value as any
    try { upsertMessage({ uri: r.uri, channelUri: v.channelUri, authorDid: did, text: v.text, replyTo: v.replyTo, createdAt: v.createdAt }); indexed++ } catch {}
  }
  for (const r of data.memberships) {
    const v = r.value as any
    try { upsertMembership({ uri: r.uri, serverUri: v.serverUri, memberDid: did, createdAt: v.createdAt }); indexed++ } catch {}
  }

  for (const r of data.dms) {
    const v = r.value as any
    try { upsertDirectMessage({ uri: r.uri, senderDid: did, recipientDid: v.recipientDid, text: v.text, createdAt: v.createdAt }); indexed++ } catch {}
  }

  return NextResponse.json({ ok: true, indexed })
}
