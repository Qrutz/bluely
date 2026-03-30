import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto'

const PREFIX = 'bluely:v1:'

let _key: Buffer | null = null
function getKey(): Buffer {
  if (_key) return _key
  const secret = process.env.SESSION_SECRET ?? 'bluely-dev-secret-change-in-production'
  _key = scryptSync(secret, 'bluely-msg-salt', 32)
  return _key
}

export function encryptText(text: string): string {
  const key = getKey()
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const ct = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return PREFIX + Buffer.concat([iv, tag, ct]).toString('base64')
}

export function decryptText(text: string): string {
  if (!text.startsWith(PREFIX)) return text // legacy plaintext passthrough
  try {
    const buf = Buffer.from(text.slice(PREFIX.length), 'base64')
    const key = getKey()
    const iv = buf.subarray(0, 12)
    const tag = buf.subarray(12, 28)
    const ct = buf.subarray(28)
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    return decipher.update(ct).toString('utf8') + decipher.final('utf8')
  } catch {
    return '[encrypted]'
  }
}
