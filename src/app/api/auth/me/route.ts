import { NextResponse } from 'next/server'
import { getSessionFromCookie } from '@/lib/session'

export async function GET() {
  const session = await getSessionFromCookie()
  if (!session) return NextResponse.json(null)
  return NextResponse.json({ did: session.did, handle: session.handle })
}
