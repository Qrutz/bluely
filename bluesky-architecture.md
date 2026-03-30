# Bluesky / AT Protocol Architecture

## Core Philosophy

AT Protocol ("atproto") is built around three goals ActivityPub doesn't prioritize:
1. **Cryptographic authenticity** — all public data is signed by the user's own keys
2. **Account portability** — users can move between hosting providers without the old host's cooperation
3. **Separation of concerns** — storage, aggregation, and application logic are distinct layers

---

## The Three-Tier Federation Model

```
Client
  ↕ XRPC / OAuth
PDS (Personal Data Server)   ← user's data home
  ↕ firehose / crawl
Relay (Big Graph Service)    ← network aggregator
  ↕ firehose
AppView                      ← application logic / API
  ↕ XRPC
Client
```

- **PDS** — hosts a user's signed repository, manages keys, handles writes, proxies reads to AppViews
- **Relay** — crawls all PDSes, emits a unified network-wide firehose; resource-intensive by design
- **AppView** — consumes firehose, indexes content, serves timelines/search/profiles
- **Feed Generators** — independent HTTP services returning ordered post lists (40k+ exist); implement `app.bsky.feed.getFeedSkeleton`
- **Labelers** — moderation services attaching metadata labels to records/accounts

---

## Data Model

Every account has a **repository** — a Merkle Search Tree (MST) of records stored as DAG-CBOR, transported as CAR v1 files.

- **Records** — JSON docs with a `$type` Lexicon NSID (e.g., `app.bsky.feed.post`)
- **CIDs** — SHA-256 content addresses; self-verifying without trusting the server
- **Commits** — signed MST snapshots with ECDSA (secp256k1 or P-256); chained by `prev` CID
- **AT URIs** — `at://did:plc:.../app.bsky.feed.post/<record-key>`

MST key format: `<collection>/<record-key>` (e.g., `app.bsky.feed.post/3jzfcijpj2z2a`)

CAR v1 files bundle DAG-CBOR blocks + root CID; repo diffs are partial CARs with only changed blocks.

---

## Identity System

Every account has **two identifiers**:

| | DID | Handle |
|---|---|---|
| Nature | Permanent, cryptographic | Mutable DNS hostname |
| Example | `did:plc:ewvi7nxzyoun6zhxrhs64oiz` | `alice.bsky.social` |
| Survives PDS migration? | Yes | Yes (still maps to same DID) |

### DID Methods

- **`did:plc`** — operation-log based, hosted at `plc.directory`; DID = base32(SHA-256(genesis op)); 1–5 rotation keys; 72hr recovery window; full history public
- **`did:web`** — DNS hostname-based, `/.well-known/did.json`; simpler but domain-dependent

### DID Document Structure

- `alsoKnownAs` — claimed handles (first valid `at://` URI is canonical)
- `verificationMethod` — signing keys; `#atproto` key = account signing key; type `Multikey`
- `service` — endpoints; `#atproto_pds` type `AtprotoPersonalDataServer` = PDS URL

### Handle Resolution (bidirectional verification required)

1. DNS TXT at `_atproto.<handle>` → `did=did:plc:...`
2. OR HTTPS `https://<handle>/.well-known/atproto-did`

After resolving handle → DID, the DID document must also link back to the handle in `alsoKnownAs`.

---

## Lexicon (Schema System)

Schemas identified by **NSIDs** in reverse-DNS format (e.g., `app.bsky.feed.post`, `com.atproto.repo.createRecord`). Authority derives from DNS domain control — anyone can publish schemas for their domain via `_lexicon.<nsid-path>` DNS TXT.

### Five Definition Types

1. `record` — repository record type; includes `key` format and `record` schema
2. `query` — HTTP GET endpoint
3. `procedure` — HTTP POST endpoint
4. `subscription` — WebSocket endpoint
5. `permission-set` — OAuth scope bundle

### String Formats

`at-identifier`, `at-uri`, `cid`, `datetime` (RFC 3339), `did`, `handle`, `nsid`, `tid`, `record-key`, `uri`, `language` (BCP 47)

Length constraints: bytes (`minLength`/`maxLength`) and Unicode grapheme clusters (`minGraphemes`/`maxGraphemes`)

---

## Firehose / Event Streaming

WebSocket binary stream (DAG-CBOR frames) with cursor-based backfill.

Each frame = header (`op`, `t`) + payload:
- `op: 1` = message, `op: -1` = error
- `t` = Lexicon sub-type string (e.g., `#commit`)

### Message Types (`com.atproto.sync.subscribeRepos`)

- `#commit` — repo change with CAR diff, new commit CID, operation metadata
- `#identity` — handle/DID doc update
- `#account` — activation status change
- `#info` — informational server messages

### Cursor / Backfill

- Each message has a monotonically increasing sequence number (1–2^53)
- Reconnect with `cursor` param to get missed messages
- `cursor=0` → from oldest available

---

## XRPC API

All endpoints at `/xrpc/<NSID>`:
- **Queries** → HTTP GET (cacheable); params map to Lexicon `params`
- **Procedures** → HTTP POST (not cacheable)
- Error envelope: `{ "error": "<ErrorType>", "message": "..." }`

### Typical Request Flows

**Write** (e.g., create post):
Client → PDS `com.atproto.repo.createRecord` → PDS commits, emits firehose event → Relay picks up → AppView indexes

**Read** (e.g., home feed):
Client → PDS → (proxied to) AppView `app.bsky.feed.getTimeline` → AppView hydrates from index

**Media/blob**:
Client → PDS `com.atproto.repo.uploadBlob` → stored on PDS; records reference blob by CID

---

## Authentication

- **OAuth 2.0** (primary, PKCE) — PDS acts as auth server
- **Legacy JWT bearer** — access (`at+jwt`) + refresh (`refresh+jwt`) tokens via `com.atproto.server.createSession`
- **App Passwords** — scoped credentials; no password changes or account deletion
- **Inter-service JWTs** — service-to-service (e.g., PDS → AppView); signed by account keys, validated via DID document; uses `atproto-proxy` header

---

## AT Protocol vs ActivityPub

| Dimension | atproto | ActivityPub |
|---|---|---|
| Model | Web (crawl + index) | Email (push inbox/outbox) |
| Account portability | First-class | Near-impossible |
| Global discoverability | Any Relay indexes full network | Limited to what your server federates |
| Algorithmic feeds | User-chosen; 40k+ generators | Server-controlled timelines |
| Moderation | Labels as independent services | Per-server; defederation |
| Schema | Lexicon (typed, NSID) | JSON-LD (loose) |
| Serialization | DAG-CBOR (canonical binary) | JSON-LD (text) |
| Server complexity | PDS lightweight; Relay/AppView heavy | Each server runs full stack |
| Practical decentralization | Currently weak (heavy Relay infra required) | Stronger (thousands of independent servers) |

**Core divergence:** ActivityPub = many equal full-stack servers. atproto = separation of roles (PDS / Relay / AppView) operated by different parties. Decentralization value comes from competing AppViews/Relays/PDSes in different roles, not from many copies of the same thing.

---

## Key Specs Summary

| Concern | Spec |
|---|---|
| Repo format | DAG-CBOR blocks, MST, CAR v1 transport |
| Signing | ECDSA secp256k1 or NIST P-256; low-S form; SHA-256 prehash |
| DID methods | `did:plc` (preferred), `did:web` |
| Handle resolution | DNS TXT `_atproto.<handle>` or HTTPS `/.well-known/atproto-did` |
| API | XRPC over HTTPS; `/xrpc/<NSID>` |
| Streaming | WebSocket binary CBOR; cursor backfill; seq up to 2^53 |
| Auth | OAuth 2.0, JWT bearer, app passwords, inter-service JWTs |
| Schemas | Lexicon; reverse-DNS NSIDs; backward-compatible evolution |

---

*Researched 2026-03-30. Sources: atproto.com/specs/*, docs.bsky.app, bsky.social blog*
