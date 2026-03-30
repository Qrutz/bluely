import { NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'
import { agentFromSession } from '@/lib/atproto'

const COLLECTIONS = [
  'chat.bluely.message',
  'chat.bluely.channel',
  'chat.bluely.server',
  'chat.bluely.membership',
  'chat.bluely.directmessage',
]

export async function POST() {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const agent = agentFromSession(session)
  let deleted = 0

  for (const collection of COLLECTIONS) {
    let cursor: string | undefined
    do {
      const res = await agent.com.atproto.repo.listRecords({ repo: session.did, collection, limit: 100, cursor })
      for (const record of res.data.records) {
        const rkey = record.uri.split('/').pop()!
        await agent.com.atproto.repo.deleteRecord({ repo: session.did, collection, rkey })
        deleted++
      }
      cursor = res.data.cursor
    } while (cursor)
  }

  return NextResponse.json({ deleted })
}
