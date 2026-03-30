import { AtpAgent, AtpSessionData } from '@atproto/api'

const LEXICON = {
  SERVER: 'chat.bluely.server',
  CHANNEL: 'chat.bluely.channel',
  MESSAGE: 'chat.bluely.message',
  MEMBERSHIP: 'chat.bluely.membership',
  DM: 'chat.bluely.directmessage',
} as const

// Build an authenticated agent from a stored session
export function agentFromSession(session: AtpSessionData, pds = 'https://bsky.social'): AtpAgent {
  const agent = new AtpAgent({ service: pds })
  agent.resumeSession(session)
  return agent
}

// Login and return agent + session data to persist
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function login(identifier: string, password: string, pds = 'https://bsky.social'): Promise<{ agent: AtpAgent; session: any }> {
  const agent = new AtpAgent({ service: pds })
  const res = await agent.login({ identifier, password })
  return { agent, session: res.data }
}

// ---- Server records ----

export async function createServer(agent: AtpAgent, opts: {
  name: string; description?: string; avatarEmoji?: string
}) {
  const res = await agent.com.atproto.repo.createRecord({
    repo: agent.session!.did,
    collection: LEXICON.SERVER,
    record: {
      $type: LEXICON.SERVER,
      name: opts.name,
      description: opts.description,
      avatarEmoji: opts.avatarEmoji,
      createdAt: new Date().toISOString(),
    },
  })
  return res.data
}

// ---- Channel records ----

export async function createChannel(agent: AtpAgent, opts: {
  serverUri: string; name: string; description?: string
}) {
  const res = await agent.com.atproto.repo.createRecord({
    repo: agent.session!.did,
    collection: LEXICON.CHANNEL,
    record: {
      $type: LEXICON.CHANNEL,
      serverUri: opts.serverUri,
      name: opts.name.toLowerCase().replace(/\s+/g, '-'),
      description: opts.description,
      createdAt: new Date().toISOString(),
    },
  })
  return res.data
}

// ---- Message records ----

export async function sendMessage(agent: AtpAgent, opts: {
  channelUri: string; text: string; replyTo?: string
}) {
  const res = await agent.com.atproto.repo.createRecord({
    repo: agent.session!.did,
    collection: LEXICON.MESSAGE,
    record: {
      $type: LEXICON.MESSAGE,
      channelUri: opts.channelUri,
      text: opts.text,
      replyTo: opts.replyTo,
      createdAt: new Date().toISOString(),
    },
  })
  return res.data
}

// ---- Membership records ----

export async function joinServer(agent: AtpAgent, serverUri: string) {
  const res = await agent.com.atproto.repo.createRecord({
    repo: agent.session!.did,
    collection: LEXICON.MEMBERSHIP,
    record: {
      $type: LEXICON.MEMBERSHIP,
      serverUri,
      createdAt: new Date().toISOString(),
    },
  })
  return res.data
}

export async function sendDirectMessage(agent: AtpAgent, opts: { recipientDid: string; text: string }) {
  const res = await agent.com.atproto.repo.createRecord({
    repo: agent.session!.did,
    collection: LEXICON.DM,
    record: {
      $type: LEXICON.DM,
      recipientDid: opts.recipientDid,
      text: opts.text,
      createdAt: new Date().toISOString(),
    },
  })
  return res.data
}

export async function leaveServer(agent: AtpAgent, membershipUri: string) {
  const url = new URL(membershipUri.replace('at://', 'https://'))
  const parts = url.pathname.split('/')
  await agent.com.atproto.repo.deleteRecord({
    repo: agent.session!.did,
    collection: LEXICON.MEMBERSHIP,
    rkey: parts[parts.length - 1],
  })
}

// ---- Indexing helpers (crawl a user's repo for our records) ----

export async function crawlUserRepo(did: string, pds = 'https://bsky.social') {
  const agent = new AtpAgent({ service: pds })
  type RepoRecord = { uri: string; cid: string; value: unknown; did: string }
  const results: { servers: RepoRecord[]; channels: RepoRecord[]; messages: RepoRecord[]; memberships: RepoRecord[]; dms: RepoRecord[] } = {
    servers: [], channels: [], messages: [], memberships: [], dms: []
  }

  for (const collection of Object.values(LEXICON)) {
    let cursor: string | undefined
    do {
      const res = await agent.com.atproto.repo.listRecords({
        repo: did,
        collection,
        limit: 100,
        cursor,
      })
      const records = res.data.records.map(r => ({ uri: r.uri, cid: r.cid, value: r.value, did }))
      if (collection === LEXICON.SERVER) results.servers.push(...records)
      else if (collection === LEXICON.CHANNEL) results.channels.push(...records)
      else if (collection === LEXICON.MESSAGE) results.messages.push(...records)
      else if (collection === LEXICON.MEMBERSHIP) results.memberships.push(...records)
      else if (collection === LEXICON.DM) results.dms.push(...records)
      cursor = res.data.cursor
    } while (cursor)
  }

  return results
}

// Resolve a handle to a DID via the public API
export async function resolveHandle(handle: string): Promise<string> {
  const agent = new AtpAgent({ service: 'https://bsky.social' })
  const res = await agent.resolveHandle({ handle })
  return res.data.did
}

// Get profile info for display
export async function getProfile(did: string) {
  const agent = new AtpAgent({ service: 'https://bsky.social' })
  try {
    const res = await agent.getProfile({ actor: did })
    return res.data
  } catch {
    return { did, handle: did, displayName: did }
  }
}
