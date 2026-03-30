import { NextRequest, NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'
import { listDirectMessages } from '@/lib/db'
import { decryptText } from '@/lib/crypto'

export async function GET(req: NextRequest) {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const withDid = new URL(req.url).searchParams.get('with')
  if (!withDid) return NextResponse.json({ error: 'with param required' }, { status: 400 })

  const messages = listDirectMessages(session.did, withDid).map(m => ({ ...m, text: decryptText(m.text) }))
  return NextResponse.json(messages)
}
