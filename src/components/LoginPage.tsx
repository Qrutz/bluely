'use client'

import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'

export function LoginPage() {
  const { login } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(identifier, password)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-full items-center justify-center" style={{ background: '#313338' }}>
      <div className="w-full max-w-sm p-8 rounded-lg" style={{ background: '#2b2d31' }}>
        <div className="text-center mb-6">
          <div className="text-4xl mb-2">🔵</div>
          <h1 className="text-2xl font-bold text-white">Welcome to Bluely</h1>
          <p className="text-sm mt-1" style={{ color: '#b5bac1' }}>
            Chat on the AT Protocol. Sign in with your Bluesky account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase mb-1" style={{ color: '#b5bac1' }}>
              Handle or Email
            </label>
            <input
              type="text"
              value={identifier}
              onChange={e => setIdentifier(e.target.value)}
              placeholder="you.bsky.social"
              className="w-full px-3 py-2 rounded text-white text-sm"
              style={{ background: '#1e1f22', border: 'none' }}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase mb-1" style={{ color: '#b5bac1' }}>
              App Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="xxxx-xxxx-xxxx-xxxx"
              className="w-full px-3 py-2 rounded text-white text-sm"
              style={{ background: '#1e1f22', border: 'none' }}
              required
            />
            <p className="text-xs mt-1" style={{ color: '#87898c' }}>
              Use an{' '}
              <a
                href="https://bsky.app/settings/app-passwords"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
                style={{ color: '#5865f2' }}
              >
                App Password
              </a>{' '}
              from Bluesky settings.
            </p>
          </div>

          {error && (
            <p className="text-sm text-red-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 rounded font-semibold text-white text-sm transition-opacity disabled:opacity-60"
            style={{ background: '#5865f2' }}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  )
}
