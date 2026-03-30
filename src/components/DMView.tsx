'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'

interface DM {
  uri: string; senderDid: string; recipientDid: string
  text: string; createdAt: string
}

interface Props {
  recipientDid: string
  recipientHandle: string
}

const profileCache: Record<string, string> = {}

function useDisplayName(did: string) {
  const [name, setName] = useState(profileCache[did] ?? did.replace('did:plc:', '').slice(0, 8))
  useEffect(() => {
    if (profileCache[did]) { setName(profileCache[did]); return }
    fetch(`https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(did)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return
        const label = data.displayName ? `${data.displayName} (@${data.handle})` : `@${data.handle}`
        profileCache[did] = label
        setName(label)
      })
      .catch(() => {})
  }, [did])
  return name
}

function DMRow({ msg, isOwn, grouped }: { msg: DM; isOwn: boolean; grouped: boolean }) {
  const displayName = useDisplayName(msg.senderDid)
  const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  if (grouped) {
    return (
      <div className="flex items-start gap-3 px-4 py-0.5 hover:bg-white/5 group">
        <div style={{ width: 40, flexShrink: 0 }}>
          <span className="text-xs opacity-0 group-hover:opacity-40 select-none" style={{ color: '#87898c', fontSize: 10 }}>{time}</span>
        </div>
        <p className="text-sm break-words" style={{ color: '#dbdee1' }}>{msg.text}</p>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 px-4 pt-3 pb-0.5 hover:bg-white/5 group">
      <div
        className="flex-shrink-0 flex items-center justify-center rounded-full text-sm font-bold mt-0.5"
        style={{ width: 40, height: 40, background: isOwn ? '#5865f2' : '#404249', color: '#fff' }}
      >
        {displayName[0]?.toUpperCase() ?? '?'}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-sm text-white">{displayName}</span>
          <span className="text-xs" style={{ color: '#87898c' }}>{time}</span>
        </div>
        <p className="text-sm break-words" style={{ color: '#dbdee1' }}>{msg.text}</p>
      </div>
    </div>
  )
}

export function DMView({ recipientDid, recipientHandle }: Props) {
  const { user } = useAuth()
  const [messages, setMessages] = useState<DM[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const lastCountRef = useRef(0)

  const fetchMessages = useCallback(async () => {
    const res = await fetch(`/api/dm/messages?with=${encodeURIComponent(recipientDid)}`)
    if (!res.ok) return
    const data: DM[] = await res.json()
    setMessages(data)
    if (data.length !== lastCountRef.current) {
      lastCountRef.current = data.length
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [recipientDid])

  useEffect(() => {
    lastCountRef.current = 0
    setMessages([])
    fetchMessages()
  }, [recipientDid])

  useEffect(() => {
    const interval = setInterval(fetchMessages, 3000)
    return () => clearInterval(interval)
  }, [fetchMessages])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)
    const optimistic: DM = {
      uri: `local-${Date.now()}`,
      senderDid: user!.did,
      recipientDid,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    }
    setMessages(prev => [...prev, optimistic])
    setText('')
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    try {
      await fetch('/api/dm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientDid, text: optimistic.text }),
      })
      fetchMessages()
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(e as unknown as React.FormEvent) }
  }

  return (
    <div className="flex flex-col h-full" style={{ background: '#313338' }}>
      <div className="flex items-center gap-3 px-4 py-3 border-b flex-shrink-0" style={{ borderColor: '#1e1f22' }}>
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold" style={{ background: '#404249', color: '#fff' }}>
          {recipientHandle[0]?.toUpperCase() ?? '?'}
        </div>
        <span className="font-semibold text-white">@{recipientHandle}</span>
        <span className="text-xs ml-1" style={{ color: '#87898c' }}>Direct Message</span>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center px-8">
            <div className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold mb-4" style={{ background: '#404249', color: '#fff' }}>
              {recipientHandle[0]?.toUpperCase() ?? '?'}
            </div>
            <h3 className="text-xl font-bold text-white mb-1">@{recipientHandle}</h3>
            <p className="text-sm" style={{ color: '#87898c' }}>This is the beginning of your DM history.</p>
          </div>
        )}
        {messages.map((msg, i) => {
          const prev = messages[i - 1]
          const grouped = !!prev && prev.senderDid === msg.senderDid &&
            new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60 * 1000
          return <DMRow key={msg.uri} msg={msg} isOwn={msg.senderDid === user?.did} grouped={grouped} />
        })}
        <div ref={bottomRef} />
      </div>

      <div className="px-4 pb-6 pt-2 flex-shrink-0">
        <form onSubmit={send}>
          <div className="flex items-center gap-2 px-4 py-3 rounded-lg" style={{ background: '#383a40' }}>
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message @${recipientHandle}`}
              rows={1}
              className="flex-1 bg-transparent text-sm resize-none text-white placeholder-gray-500"
              style={{ maxHeight: 200, overflowY: 'auto', lineHeight: '1.375' }}
            />
            <button
              type="submit"
              disabled={!text.trim() || sending}
              className="flex-shrink-0 w-8 h-8 rounded flex items-center justify-center disabled:opacity-40"
              style={{ background: text.trim() ? '#5865f2' : 'transparent' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ color: text.trim() ? '#fff' : '#87898c' }}>
                <path d="M2 21l21-9L2 3v7l15 2-15 2z"/>
              </svg>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
