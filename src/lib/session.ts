import { cookies } from 'next/headers'
import { SignJWT, jwtVerify } from 'jose'
import { AtpSessionData } from '@atproto/api'

const SECRET = new TextEncoder().encode(
  process.env.SESSION_SECRET ?? 'bluely-dev-secret-change-in-production'
)
const COOKIE = 'bluely_session'

export interface SessionPayload {
  session: AtpSessionData
}

export async function createSessionCookie(data: AtpSessionData) {
  const token = await new SignJWT({ session: data })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('30d')
    .sign(SECRET)

  const cookieStore = await cookies()
  cookieStore.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.SECURE_COOKIES === 'true',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30,
    path: '/',
  })
}

export async function getSessionFromCookie(): Promise<AtpSessionData | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(COOKIE)?.value
    if (!token) return null
    const { payload } = await jwtVerify(token, SECRET)
    return (payload as unknown as SessionPayload).session
  } catch {
    return null
  }
}

export async function clearSessionCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE)
}
