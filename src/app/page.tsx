'use client'

import { useState } from 'react'
import { AuthProvider } from '@/components/AuthProvider'
import { useAuth } from '@/hooks/useAuth'
import { LoginPage } from '@/components/LoginPage'
import { ServerSidebar } from '@/components/ServerSidebar'
import { ChannelList } from '@/components/ChannelList'
import { MessageView } from '@/components/MessageView'
import { MembersSidebar } from '@/components/MembersSidebar'
import { DMPanel } from '@/components/DMPanel'
import { DMView } from '@/components/DMView'
import { WelcomeScreen } from '@/components/WelcomeScreen'

function App() {
  const { user, loading } = useAuth()
  const [selectedServerUri, setSelectedServerUri] = useState<string | null>(null)
  const [selectedChannelUri, setSelectedChannelUri] = useState<string | null>(null)
  const [selectedChannelName, setSelectedChannelName] = useState<string>('')
  const [dmMode, setDmMode] = useState(false)
  const [selectedDMDid, setSelectedDMDid] = useState<string | null>(null)
  const [selectedDMHandle, setSelectedDMHandle] = useState<string>('')

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center" style={{ background: '#313338' }}>
        <div className="text-white opacity-60 text-sm">Loading...</div>
      </div>
    )
  }

  if (!user) return <LoginPage />

  const handleSelectServer = (uri: string) => {
    setDmMode(false)
    setSelectedServerUri(uri)
    setSelectedChannelUri(null)
    setSelectedChannelName('')
  }

  const handleSelectDMMode = () => {
    setDmMode(true)
    setSelectedServerUri(null)
    setSelectedChannelUri(null)
  }

  const handleSelectDM = (did: string, handle: string) => {
    setSelectedDMDid(did)
    setSelectedDMHandle(handle)
  }

  return (
    <div className="flex h-full">
      <ServerSidebar
        selectedServerUri={selectedServerUri}
        onSelectServer={handleSelectServer}
        dmMode={dmMode}
        onSelectDM={handleSelectDMMode}
      />

      {dmMode ? (
        <>
          <DMPanel selectedDid={selectedDMDid} onSelect={handleSelectDM} />
          <div className="flex-1 min-w-0">
            {selectedDMDid ? (
              <DMView recipientDid={selectedDMDid} recipientHandle={selectedDMHandle} />
            ) : (
              <WelcomeScreen />
            )}
          </div>
        </>
      ) : selectedServerUri ? (
        <>
          <ChannelList
            serverUri={selectedServerUri}
            selectedChannelUri={selectedChannelUri}
            onSelectChannel={(uri, name) => { setSelectedChannelUri(uri); setSelectedChannelName(name) }}
          />
          <div className="flex-1 min-w-0 flex">
            <div className="flex-1 min-w-0">
              {selectedChannelUri ? (
                <MessageView channelUri={selectedChannelUri} channelName={selectedChannelName} />
              ) : (
                <WelcomeScreen />
              )}
            </div>
            {selectedChannelUri && <MembersSidebar serverUri={selectedServerUri} />}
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
