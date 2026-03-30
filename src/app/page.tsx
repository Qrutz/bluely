'use client'

import { useState } from 'react'
import { AuthProvider } from '@/components/AuthProvider'
import { useAuth } from '@/hooks/useAuth'
import { LoginPage } from '@/components/LoginPage'
import { ServerSidebar } from '@/components/ServerSidebar'
import { ChannelList } from '@/components/ChannelList'
import { MessageView } from '@/components/MessageView'
import { WelcomeScreen } from '@/components/WelcomeScreen'

function App() {
  const { user, loading } = useAuth()
  const [selectedServerUri, setSelectedServerUri] = useState<string | null>(null)
  const [selectedChannelUri, setSelectedChannelUri] = useState<string | null>(null)
  const [selectedChannelName, setSelectedChannelName] = useState<string>('')

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center" style={{ background: '#313338' }}>
        <div className="text-white opacity-60 text-sm">Loading...</div>
      </div>
    )
  }

  if (!user) return <LoginPage />

  const handleSelectServer = (uri: string) => {
    setSelectedServerUri(uri)
    setSelectedChannelUri(null)
    setSelectedChannelName('')
  }

  const handleSelectChannel = (uri: string, name: string) => {
    setSelectedChannelUri(uri)
    setSelectedChannelName(name)
  }

  return (
    <div className="flex h-full">
      <ServerSidebar
        selectedServerUri={selectedServerUri}
        onSelectServer={handleSelectServer}
      />

      {selectedServerUri ? (
        <>
          <ChannelList
            serverUri={selectedServerUri}
            selectedChannelUri={selectedChannelUri}
            onSelectChannel={handleSelectChannel}
          />
          <div className="flex-1 min-w-0">
            {selectedChannelUri ? (
              <MessageView
                channelUri={selectedChannelUri}
                channelName={selectedChannelName}
              />
            ) : (
              <WelcomeScreen />
            )}
          </div>
        </>
      ) : (
        <div className="flex-1">
          <WelcomeScreen />
        </div>
      )}
    </div>
  )
}

export default function Home() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  )
}
