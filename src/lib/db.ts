import Database from 'better-sqlite3'
import path from 'path'

const DB_PATH = path.join(process.cwd(), 'bluely.db')

let _db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH)
    _db.pragma('journal_mode = WAL')
    _db.pragma('foreign_keys = ON')
    migrate(_db)
  }
  return _db
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS servers (
      uri         TEXT PRIMARY KEY,
      ownerDid    TEXT NOT NULL,
      name        TEXT NOT NULL,
      description TEXT,
      avatarEmoji TEXT,
      createdAt   TEXT NOT NULL,
      indexedAt   TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS channels (
      uri         TEXT PRIMARY KEY,
      serverUri   TEXT NOT NULL REFERENCES servers(uri) ON DELETE CASCADE,
      ownerDid    TEXT NOT NULL,
      name        TEXT NOT NULL,
      description TEXT,
      createdAt   TEXT NOT NULL,
      indexedAt   TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      uri         TEXT PRIMARY KEY,
      channelUri  TEXT NOT NULL REFERENCES channels(uri) ON DELETE CASCADE,
      authorDid   TEXT NOT NULL,
      text        TEXT NOT NULL,
      replyTo     TEXT,
      createdAt   TEXT NOT NULL,
      indexedAt   TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS memberships (
      uri         TEXT PRIMARY KEY,
      serverUri   TEXT NOT NULL REFERENCES servers(uri) ON DELETE CASCADE,
      memberDid   TEXT NOT NULL,
      createdAt   TEXT NOT NULL,
      indexedAt   TEXT NOT NULL,
      UNIQUE(serverUri, memberDid)
    );

    CREATE TABLE IF NOT EXISTS direct_messages (
      uri          TEXT PRIMARY KEY,
      senderDid    TEXT NOT NULL,
      recipientDid TEXT NOT NULL,
      text         TEXT NOT NULL,
      createdAt    TEXT NOT NULL,
      indexedAt    TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_channels_server ON channels(serverUri);
    CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages(channelUri, createdAt);
    CREATE INDEX IF NOT EXISTS idx_memberships_server ON memberships(serverUri);
    CREATE INDEX IF NOT EXISTS idx_memberships_member ON memberships(memberDid);
    CREATE INDEX IF NOT EXISTS idx_dm_parties ON direct_messages(senderDid, recipientDid, createdAt);
  `)
}

// ---- servers ----

export function upsertServer(s: {
  uri: string; ownerDid: string; name: string
  description?: string; avatarEmoji?: string; createdAt: string
}) {
  getDb().prepare(`
    INSERT INTO servers (uri, ownerDid, name, description, avatarEmoji, createdAt, indexedAt)
    VALUES (@uri, @ownerDid, @name, @description, @avatarEmoji, @createdAt, @indexedAt)
    ON CONFLICT(uri) DO UPDATE SET
      name=excluded.name, description=excluded.description,
      avatarEmoji=excluded.avatarEmoji, indexedAt=excluded.indexedAt
  `).run({ ...s, description: s.description ?? null, avatarEmoji: s.avatarEmoji ?? null, indexedAt: new Date().toISOString() })
}

export function getServer(uri: string) {
  return getDb().prepare('SELECT * FROM servers WHERE uri = ?').get(uri) as ServerRow | undefined
}

export function listServers() {
  return getDb().prepare('SELECT * FROM servers ORDER BY createdAt DESC').all() as ServerRow[]
}

export function listServersByMember(did: string) {
  return getDb().prepare(`
    SELECT s.* FROM servers s
    JOIN memberships m ON m.serverUri = s.uri
    WHERE m.memberDid = ?
    ORDER BY s.createdAt DESC
  `).all(did) as ServerRow[]
}

// ---- channels ----

export function upsertChannel(c: {
  uri: string; serverUri: string; ownerDid: string; name: string
  description?: string; createdAt: string
}) {
  getDb().prepare(`
    INSERT INTO channels (uri, serverUri, ownerDid, name, description, createdAt, indexedAt)
    VALUES (@uri, @serverUri, @ownerDid, @name, @description, @createdAt, @indexedAt)
    ON CONFLICT(uri) DO UPDATE SET
      name=excluded.name, description=excluded.description, indexedAt=excluded.indexedAt
  `).run({ ...c, description: c.description ?? null, indexedAt: new Date().toISOString() })
}

export function listChannels(serverUri: string) {
  return getDb().prepare('SELECT * FROM channels WHERE serverUri = ? ORDER BY createdAt ASC').all(serverUri) as ChannelRow[]
}

export function getChannel(uri: string) {
  return getDb().prepare('SELECT * FROM channels WHERE uri = ?').get(uri) as ChannelRow | undefined
}

// ---- messages ----

export function upsertMessage(m: {
  uri: string; channelUri: string; authorDid: string; text: string
  replyTo?: string; createdAt: string
}) {
  getDb().prepare(`
    INSERT INTO messages (uri, channelUri, authorDid, text, replyTo, createdAt, indexedAt)
    VALUES (@uri, @channelUri, @authorDid, @text, @replyTo, @createdAt, @indexedAt)
    ON CONFLICT(uri) DO NOTHING
  `).run({ ...m, replyTo: m.replyTo ?? null, indexedAt: new Date().toISOString() })
}

export function listMessages(channelUri: string, limit = 50) {
  return getDb().prepare(`
    SELECT * FROM messages WHERE channelUri = ?
    ORDER BY createdAt DESC LIMIT ?
  `).all(channelUri, limit).reverse() as MessageRow[]
}

// ---- memberships ----

export function upsertMembership(m: {
  uri: string; serverUri: string; memberDid: string; createdAt: string
}) {
  getDb().prepare(`
    INSERT INTO memberships (uri, serverUri, memberDid, createdAt, indexedAt)
    VALUES (@uri, @serverUri, @memberDid, @createdAt, @indexedAt)
    ON CONFLICT(serverUri, memberDid) DO NOTHING
  `).run({ ...m, indexedAt: new Date().toISOString() })
}

export function getMembership(serverUri: string, memberDid: string) {
  return getDb().prepare('SELECT * FROM memberships WHERE serverUri = ? AND memberDid = ?').get(serverUri, memberDid) as MembershipRow | undefined
}

export function deleteMembership(serverUri: string, memberDid: string) {
  getDb().prepare('DELETE FROM memberships WHERE serverUri = ? AND memberDid = ?').run(serverUri, memberDid)
}

export function getMemberCount(serverUri: string): number {
  const row = getDb().prepare('SELECT COUNT(*) as count FROM memberships WHERE serverUri = ?').get(serverUri) as { count: number }
  return row.count
}

// ---- direct messages ----

export function upsertDirectMessage(m: {
  uri: string; senderDid: string; recipientDid: string; text: string; createdAt: string
}) {
  getDb().prepare(`
    INSERT INTO direct_messages (uri, senderDid, recipientDid, text, createdAt, indexedAt)
    VALUES (@uri, @senderDid, @recipientDid, @text, @createdAt, @indexedAt)
    ON CONFLICT(uri) DO NOTHING
  `).run({ ...m, indexedAt: new Date().toISOString() })
}

export function listDirectMessages(userA: string, userB: string, limit = 50) {
  return (getDb().prepare(`
    SELECT * FROM direct_messages
    WHERE (senderDid = ? AND recipientDid = ?) OR (senderDid = ? AND recipientDid = ?)
    ORDER BY createdAt DESC LIMIT ?
  `).all(userA, userB, userB, userA, limit) as DirectMessageRow[]).reverse()
}

export function listDMConversations(myDid: string) {
  return getDb().prepare(`
    SELECT
      CASE WHEN senderDid = ? THEN recipientDid ELSE senderDid END as otherDid,
      text as lastMessage,
      MAX(createdAt) as lastAt
    FROM direct_messages
    WHERE senderDid = ? OR recipientDid = ?
    GROUP BY otherDid
    ORDER BY lastAt DESC
  `).all(myDid, myDid, myDid) as { otherDid: string; lastMessage: string; lastAt: string }[]
}

// ---- members ----

export function listMembers(serverUri: string) {
  return getDb().prepare(
    'SELECT * FROM memberships WHERE serverUri = ? ORDER BY createdAt ASC'
  ).all(serverUri) as MembershipRow[]
}

// ---- types ----

export interface ServerRow {
  uri: string; ownerDid: string; name: string
  description: string | null; avatarEmoji: string | null
  createdAt: string; indexedAt: string
}

export interface ChannelRow {
  uri: string; serverUri: string; ownerDid: string
  name: string; description: string | null
  createdAt: string; indexedAt: string
}

export interface MessageRow {
  uri: string; channelUri: string; authorDid: string
  text: string; replyTo: string | null
  createdAt: string; indexedAt: string
}

export interface MembershipRow {
  uri: string; serverUri: string; memberDid: string
  createdAt: string; indexedAt: string
}

export interface DirectMessageRow {
  uri: string; senderDid: string; recipientDid: string
  text: string; createdAt: string; indexedAt: string
}
