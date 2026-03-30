'use client'

export function WelcomeScreen() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8" style={{ background: '#313338' }}>
      <div className="text-6xl mb-4">🔵</div>
      <h2 className="text-2xl font-bold text-white mb-2">Welcome to Bluely</h2>
      <p className="text-sm max-w-sm" style={{ color: '#b5bac1' }}>
        Select a server from the left to start chatting.
        Your messages are stored as signed records on the AT Protocol — you own your data.
      </p>
      <div className="mt-6 p-4 rounded-lg text-left text-xs max-w-sm" style={{ background: '#2b2d31', color: '#87898c' }}>
        <p className="font-semibold text-white mb-2">How it works</p>
        <p>• Messages are <strong className="text-white">atproto records</strong> in your Bluesky repo</p>
        <p>• The app acts as an <strong className="text-white">AppView</strong> indexing those records</p>
        <p>• Anyone can build a different client over the same data</p>
      </div>
    </div>
  )
}
