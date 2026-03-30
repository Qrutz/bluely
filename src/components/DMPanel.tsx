'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'

interface Conversation { otherDid: string; lastMessage: string; lastAt: string }

const handleCache: Record<string, { handle: string; displayName?: string }> = {}

function useProfile(did: string) {
  const [profile, setProfile] = useState(handleCache[did])

  useEffect(() => {
    if (handleCache[did]) { setProfile(handleCache[did]); return }
    fetch(`https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(did)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return
        const p = { handle: data.handle, displayName: data.displayName }
        handleCache[did] = p
        setProfile(p)
      })
      .catch(() => {})
  }, [did])

  return profile
}

function ConversationRow({ conv, active, onClick }: { conv: Conversation; active: boolean; onClick: () => void }) {
  const profile = useProfile(conv.otherDid)
  const label = profile?.displayName ?? profile?.handle ?? conv.otherDid.slice(-8)

  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-2 px-2 py-2 rounded text-left"
      style={{
        background: active ? '#404249' : 'transparent',
        color: active ? '#fff' : '#87898c',
      }}
    >
      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
        style={{ background: '#404249', color: '#fff' }}>
        {label[0]?.toUpperCase() ?? '?'}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate" style={{ color: active ? '#fff' : '#b5bac1' }}>
          {profile?.handle ? `@${profile.handle}` : label}
        </div>
        <div className="text-xs truncate" style={{ color: '#87898c' }}>{conv.lastMessage}</div>
      </div>
    </button>
  )
}

interface Props {
  selectedDid: string | null
  onSelect: (did: string, handle: string) => void
}

export function DMPanel({ selectedDid, onSelect }: Props) {
  const { user, logout } = useAuth()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [newHandle, setNewHandle] = useState('')
  const [finding, setFinding] = useState(false)
  const [findError, setFindError] = useState('')

  useEffect(() => {
    fetch('/api/dm').then(r => r.json()).then(setConversations)
  }, [])

  const startDM = async (e: React.FormEvent) => {
    e.preventDefault()
    const handle = newHandle.trim().replace(/^@/, '')
    if (!handle) return
    setFinding(true)
    setFindError('')
    try {
      const res = await fetch(`https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(handle)}`)
      if (!res.ok) { setFindError('Handle not found'); return }
      const { did } = await res.json()
      setNewHandle('')
      onSelect(did, handle)
    } catch {
      setFindError('Something went wrong')
    } finally {
      setFinding(false)
    }
  }

  return (
    <div className="flex flex-col h-full" style={{ width: 240, background: '#2b2d31' }}>
      <div className="px-4 py-3 font-semibold text-white border-b" style={{ borderColor: '#1e1f22' }}>
        Direct Messages
      </div>

      <div className="px-3 pt-3 pb-1">
        <form onSubmit={startDM} className="flex gap-1">
          <input
            value={newHandle}
            onChange={e => setNewHandle(e.target.value)}
            placeholder="Find or start a DM…"
            className="flex-1 px-2 py-1.5 rounded text-white text-xs"
            style={{ background: '#1e1f22' }}
          />
          <button
            type="submit"
            disabled={finding || !newHandle.trim()}
            className="px-2 py-1.5 rounded text-xs font-semibold text-white disabled:opacity-50"
            style={{ background: '#5865f2' }}
          >
            {finding ? '…' : 'Go'}
          </button>
        </form>
        {findError && <p className="text-xs mt-1" style={{ color: '#ed4245' }}>{findError}</p>}
      </div>

      <div className="px-2 mb-1 mt-2">
        <span className="text-xs font-semibold uppercase px-1" style={{ color: '#87898c' }}>Recent</span>
      </div>

      <div className="flex-1 overflow-y-auto px-2">
        {conversations.length === 0 && (
          <p className="text-xs px-2 mt-1" style={{ color: '#87898c' }}>No DMs yet. Search a handle above.</p>
        )}
        {conversations.map(c => (
          <ConversationRow
            key={c.otherDid}
            conv={c}
            active={selectedDid === c.otherDid}
            onClick={() => {
              const cached = handleCache[c.otherDid]
              onSelect(c.otherDid, cached?.handle ?? c.otherDid.slice(-8))
            }}
          />
        ))}
      </div>

      <div className="px-3 py-2 flex items-center gap-2 text-sm" style={{ background: '#232428', borderTop: '1px solid #1e1f22' }}>
        <div className="flex items-center justify-center rounded-full text-xs font-bold flex-shrink-0"
          style={{ width: 32, height: 32, background: '#5865f2', color: '#fff' }}>
          {user?.handle?.[0]?.toUpperCase() ?? '?'}
        </div>
        <span className="flex-1 truncate font-medium text-white text-xs">{user?.handle}</span>
        <button onClick={logout} title="Sign out" className="text-xs hover:text-white" style={{ color: '#87898c' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
          </svg>
        </button>
      </div>
    </div>
  )
}
