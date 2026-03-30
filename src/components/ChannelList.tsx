'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'

interface Channel {
  uri: string; name: string; description: string | null; ownerDid: string
}
interface Server {
  uri: string; name: string; avatarEmoji: string | null; ownerDid: string; memberCount: number
}

interface Props {
  serverUri: string
  selectedChannelUri: string | null
  onSelectChannel: (uri: string, name: string) => void
}

export function ChannelList({ serverUri, selectedChannelUri, onSelectChannel }: Props) {
  const { user, logout } = useAuth()
  const [server, setServer] = useState<Server | null>(null)
  const [channels, setChannels] = useState<Channel[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    fetchServer()
    fetchChannels()
  }, [serverUri])

  const fetchServer = async () => {
    const res = await fetch(`/api/servers?member=${user?.did ?? ''}`)
    const all: Server[] = await res.json()
    setServer(all.find(s => s.uri === serverUri) ?? null)
  }

  const fetchChannels = async () => {
    const res = await fetch(`/api/channels?serverUri=${encodeURIComponent(serverUri)}`)
    const ch: Channel[] = await res.json()
    setChannels(ch)
    if (ch.length > 0 && !selectedChannelUri) {
      onSelectChannel(ch[0].uri, ch[0].name)
    }
  }

  const createChannel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    try {
      await fetch('/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serverUri, name: newName.trim(), description: newDesc.trim() || null }),
      })
      setShowCreate(false)
      setNewName('')
      setNewDesc('')
      fetchChannels()
    } finally {
      setCreating(false)
    }
  }

  const isOwner = server?.ownerDid === user?.did

  return (
    <div className="flex flex-col h-full" style={{ width: 240, background: '#2b2d31' }}>
      {/* Server header */}
      <div
        className="px-4 py-3 font-semibold text-white flex items-center justify-between border-b"
        style={{ borderColor: '#1e1f22' }}
      >
        <span className="truncate">{server?.avatarEmoji} {server?.name ?? '...'}</span>
      </div>

      {/* Channels */}
      <div className="flex-1 overflow-y-auto py-2">
        <div className="px-2 mb-1 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase px-2" style={{ color: '#87898c' }}>
            Text Channels
          </span>
          {isOwner && (
            <button
              onClick={() => setShowCreate(true)}
              className="text-lg leading-none hover:text-white"
              style={{ color: '#87898c' }}
              title="Add Channel"
            >
              +
            </button>
          )}
        </div>
        {channels.map(ch => (
          <button
            key={ch.uri}
            onClick={() => onSelectChannel(ch.uri, ch.name)}
            className="w-full text-left px-2 py-1 rounded mx-2 flex items-center gap-1 text-sm"
            style={{
              width: 'calc(100% - 16px)',
              background: selectedChannelUri === ch.uri ? '#404249' : 'transparent',
              color: selectedChannelUri === ch.uri ? '#fff' : '#87898c',
            }}
          >
            <span className="text-base">#</span>
            <span className="truncate">{ch.name}</span>
          </button>
        ))}
        {channels.length === 0 && (
          <p className="text-xs px-4 mt-2" style={{ color: '#87898c' }}>
            {isOwner ? 'Add a channel to get started.' : 'No channels yet.'}
          </p>
        )}
      </div>

      {/* User info bar */}
      <div
        className="px-3 py-2 flex items-center gap-2 text-sm"
        style={{ background: '#232428', borderTop: '1px solid #1e1f22' }}
      >
        <div
          className="flex items-center justify-center rounded-full text-xs font-bold flex-shrink-0"
          style={{ width: 32, height: 32, background: '#5865f2', color: '#fff' }}
        >
          {user?.handle?.[0]?.toUpperCase() ?? '?'}
        </div>
        <span className="flex-1 truncate font-medium text-white text-xs">{user?.handle}</span>
        <button onClick={logout} title="Sign out" className="text-xs hover:text-white" style={{ color: '#87898c' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
          </svg>
        </button>
      </div>

      {/* Create channel modal */}
      {showCreate && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: 'rgba(0,0,0,0.6)' }}
          onClick={() => setShowCreate(false)}
        >
          <div
            className="w-full max-w-md p-6 rounded-lg"
            style={{ background: '#2b2d31' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-white">Create Channel</h2>
              <button onClick={() => setShowCreate(false)} style={{ color: '#87898c' }} className="text-xl">&times;</button>
            </div>
            <form onSubmit={createChannel} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: '#b5bac1' }}>Channel Name</label>
                <div className="flex items-center rounded px-3 py-2" style={{ background: '#1e1f22' }}>
                  <span className="mr-2" style={{ color: '#87898c' }}>#</span>
                  <input
                    autoFocus
                    value={newName}
                    onChange={e => setNewName(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                    placeholder="new-channel"
                    className="flex-1 bg-transparent text-white text-sm"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: '#b5bac1' }}>Description (optional)</label>
                <input
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  placeholder="What's this channel about?"
                  className="w-full px-3 py-2 rounded text-white text-sm"
                  style={{ background: '#1e1f22' }}
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="w-full py-2 rounded font-semibold text-white text-sm disabled:opacity-60"
                style={{ background: '#5865f2' }}
              >
                {creating ? 'Creating...' : 'Create Channel'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
