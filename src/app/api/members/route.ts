import { NextRequest, NextResponse } from 'next/server'
import { listMembers } from '@/lib/db'

export async function GET(req: NextRequest) {
  const serverUri = new URL(req.url).searchParams.get('serverUri')
  if (!serverUri) return NextResponse.json({ error: 'serverUri required' }, { status: 400 })
  return NextResponse.json(listMembers(serverUri))
}
