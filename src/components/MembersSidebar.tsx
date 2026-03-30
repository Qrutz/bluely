'use client'

import { useState, useEffect } from 'react'

interface Member { uri: string; memberDid: string; createdAt: string }

const handleCache: Record<string, string> = {}

function MemberRow({ did }: { did: string }) {
  const [display, setDisplay] = useState(handleCache[did] ?? did.replace('did:plc:', '').slice(0, 8))

  useEffect(() => {
    if (handleCache[did]) { setDisplay(handleCache[did]); return }
    fetch(`https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(did)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return
        const label = data.displayName ?? `@${data.handle}`
        handleCache[did] = label
        setDisplay(label)
      })
      .catch(() => {})
  }, [did])

  return (
    <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-white/5 cursor-default">
      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
        style={{ background: '#404249', color: '#fff' }}>
        {display[0]?.toUpperCase() ?? '?'}
      </div>
      <span className="text-sm truncate" style={{ color: '#b5bac1' }}>{display}</span>
    </div>
  )
}

export function MembersSidebar({ serverUri }: { serverUri: string }) {
  const [members, setMembers] = useState<Member[]>([])

  useEffect(() => {
    fetch(`/api/members?serverUri=${encodeURIComponent(serverUri)}`)
      .then(r => r.json())
      .then(setMembers)
  }, [serverUri])

  return (
    <div className="flex flex-col h-full py-4" style={{ width: 200, background: '#2b2d31', borderLeft: '1px solid #1e1f22' }}>
      <div className="px-3 mb-2">
        <span className="text-xs font-semibold uppercase" style={{ color: '#87898c' }}>
          Members — {members.length}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto px-1">
        {members.map(m => <MemberRow key={m.uri} did={m.memberDid} />)}
      </div>
    </div>
  )
}
