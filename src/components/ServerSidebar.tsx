'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'

interface Server {
  uri: string; name: string; avatarEmoji: string | null
  description: string | null; memberCount: number; ownerDid: string
}

interface Props {
  selectedServerUri: string | null
  onSelectServer: (uri: string) => void
  dmMode: boolean
  onSelectDM: () => void
}

export function ServerSidebar({ selectedServerUri, onSelectServer, dmMode, onSelectDM }: Props) {
  const { user, logout } = useAuth()
  const [servers, setServers] = useState<Server[]>([])
  const [allServers, setAllServers] = useState<Server[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [showDiscover, setShowDiscover] = useState(false)
  const [newServerName, setNewServerName] = useState('')
  const [newServerEmoji, setNewServerEmoji] = useState('')
  const [newServerDesc, setNewServerDesc] = useState('')
  const [creating, setCreating] = useState(false)
  const [findHandle, setFindHandle] = useState('')
  const [finding, setFinding] = useState(false)
  const [findError, setFindError] = useState('')

  useEffect(() => {
    if (user) {
      fetchMyServers()
    }
  }, [user])

  const fetchMyServers = async () => {
    const res = await fetch(`/api/servers?member=${user!.did}`)
    setServers(await res.json())
  }

  const fetchAllServers = async () => {
    const res = await fetch('/api/servers')
    setAllServers(await res.json())
    setShowDiscover(true)
  }

  const createServer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newServerName.trim()) return
    setCreating(true)
    try {
      await fetch('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newServerName.trim(),
          avatarEmoji: newServerEmoji.trim() || null,
          description: newServerDesc.trim() || null,
        }),
      })
      setShowCreate(false)
      setNewServerName('')
      setNewServerEmoji('')
      setNewServerDesc('')
      fetchMyServers()
    } finally {
      setCreating(false)
    }
  }

  const joinServer = async (serverUri: string) => {
    await fetch(`/api/servers/${encodeURIComponent(serverUri)}/join`, { method: 'POST' })
    setShowDiscover(false)
    fetchMyServers()
  }

  const findByHandle = async (e: React.FormEvent) => {
    e.preventDefault()
    const handle = findHandle.trim().replace(/^@/, '')
    if (!handle) return
    setFinding(true)
    setFindError('')
    try {
      const res = await fetch(`https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(handle)}`)
      if (!res.ok) { setFindError('Handle not found'); return }
      const { did } = await res.json()
      await fetch('/api/index', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ did }) })
      const updated = await fetch('/api/servers')
      setAllServers(await updated.json())
      setFindHandle('')
    } catch {
      setFindError('Something went wrong')
    } finally {
      setFinding(false)
    }
  }

  return (
    <div className="flex flex-col items-center py-3 gap-2 overflow-y-auto" style={{ width: 72, background: '#1e1f22' }}>
      {/* DM / Home button */}
      <button
        onClick={onSelectDM}
        title="Direct Messages"
        className="flex items-center justify-center text-xl transition-all"
        style={{
          width: 48, height: 48,
          borderRadius: dmMode ? 16 : 24,
          background: dmMode ? '#5865f2' : '#313338',
          color: dmMode ? '#fff' : '#b5bac1',
          transition: 'border-radius 0.15s, background 0.15s',
        }}
      >
        💬
      </button>

      <div style={{ width: 32, height: 1, background: '#35373c', margin: '2px 0' }} />

      {/* My servers */}
      {servers.map(s => (
        <ServerIcon
          key={s.uri}
          label={s.name}
          emoji={s.avatarEmoji ?? s.name[0].toUpperCase()}
          active={selectedServerUri === s.uri}
          onClick={() => onSelectServer(s.uri)}
        />
      ))}

      <div style={{ width: 32, height: 1, background: '#35373c', margin: '4px 0' }} />

      {/* Add server */}
      <button
        onClick={() => setShowCreate(true)}
        title="Create a Server"
        className="flex items-center justify-center rounded-full text-xl font-bold transition-all hover:rounded-2xl"
        style={{ width: 48, height: 48, background: '#313338', color: '#23a55a' }}
      >
        +
      </button>

      {/* Discover */}
      <button
        onClick={fetchAllServers}
        title="Discover Servers"
        className="flex items-center justify-center rounded-full text-lg transition-all hover:rounded-2xl"
        style={{ width: 48, height: 48, background: '#313338', color: '#b5bac1' }}
      >
        🔭
      </button>

      {/* Spacer + user avatar */}
      <div className="mt-auto mb-1">
        <button
          onClick={logout}
          title={`Sign out (${user?.handle})`}
          className="flex items-center justify-center rounded-full text-sm font-bold"
          style={{ width: 48, height: 48, background: '#5865f2', color: '#fff' }}
        >
          {user?.handle?.[0]?.toUpperCase() ?? '?'}
        </button>
      </div>

      {/* Create server modal */}
      {showCreate && (
        <Modal onClose={() => setShowCreate(false)} title="Create a Server">
          <form onSubmit={createServer} className="space-y-3">
            <Field label="Server Name">
              <input
                autoFocus
                value={newServerName}
                onChange={e => setNewServerName(e.target.value)}
                placeholder="My Awesome Server"
                className="w-full px-3 py-2 rounded text-white text-sm"
                style={{ background: '#1e1f22' }}
                required
              />
            </Field>
            <Field label="Emoji Icon (optional)">
              <input
                value={newServerEmoji}
                onChange={e => setNewServerEmoji(e.target.value)}
                placeholder="🚀"
                className="w-full px-3 py-2 rounded text-white text-sm"
                style={{ background: '#1e1f22' }}
              />
            </Field>
            <Field label="Description (optional)">
              <input
                value={newServerDesc}
                onChange={e => setNewServerDesc(e.target.value)}
                placeholder="What's this server about?"
                className="w-full px-3 py-2 rounded text-white text-sm"
                style={{ background: '#1e1f22' }}
              />
            </Field>
            <button
              type="submit"
              disabled={creating}
              className="w-full py-2 rounded font-semibold text-white text-sm disabled:opacity-60"
              style={{ background: '#5865f2' }}
            >
              {creating ? 'Creating...' : 'Create Server'}
            </button>
          </form>
        </Modal>
      )}

      {/* Discover modal */}
      {showDiscover && (
        <Modal onClose={() => setShowDiscover(false)} title="Discover Servers">
          <form onSubmit={findByHandle} className="flex gap-2 mb-3">
            <input
              value={findHandle}
              onChange={e => setFindHandle(e.target.value)}
              placeholder="Find by Bluesky handle (e.g. alice.bsky.social)"
              className="flex-1 px-3 py-2 rounded text-white text-sm"
              style={{ background: '#1e1f22' }}
            />
            <button
              type="submit"
              disabled={finding || !findHandle.trim()}
              className="px-3 py-2 rounded text-xs font-semibold text-white disabled:opacity-50"
              style={{ background: '#5865f2' }}
            >
              {finding ? '...' : 'Find'}
            </button>
          </form>
          {findError && <p className="text-xs mb-2" style={{ color: '#ed4245' }}>{findError}</p>}
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {allServers.length === 0 && (
              <p className="text-sm text-center" style={{ color: '#87898c' }}>No servers yet — try finding a user above</p>
            )}
            {allServers.map(s => (
              <div key={s.uri} className="flex items-center gap-3 p-2 rounded" style={{ background: '#1e1f22' }}>
                <div className="text-2xl w-10 text-center">{s.avatarEmoji ?? s.name[0]}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-white text-sm truncate">{s.name}</div>
                  <div className="text-xs" style={{ color: '#87898c' }}>{s.memberCount} members</div>
                </div>
                <button
                  onClick={() => joinServer(s.uri)}
                  className="px-3 py-1 rounded text-xs font-semibold text-white"
                  style={{ background: '#23a55a' }}
                >
                  Join
                </button>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}

function ServerIcon({ label, emoji, active, onClick }: {
  label: string; emoji: string; active: boolean; onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className="flex items-center justify-center text-xl font-bold transition-all"
      style={{
        width: 48, height: 48,
        borderRadius: active ? 16 : 24,
        background: active ? '#5865f2' : '#313338',
        color: active ? '#fff' : '#b5bac1',
        transition: 'border-radius 0.15s, background 0.15s',
      }}
    >
      {emoji}
    </button>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50"
      style={{ background: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md p-6 rounded-lg"
        style={{ background: '#2b2d31' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button onClick={onClose} style={{ color: '#87898c' }} className="hover:text-white text-xl">&times;</button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase mb-1" style={{ color: '#b5bac1' }}>{label}</label>
      {children}
    </div>
  )
}
