const apiUrl = import.meta.env.VITE_API_URL as string | undefined

if (!apiUrl) {
  throw new Error(
    'Missing VITE_API_URL. Copy .env.example to .env and set the API base URL.',
  )
}

export const API_BASE_URL = apiUrl.trim().replace(/\/+$/, '')

const ACCESS_TOKEN_KEY = 'sequis.accessToken'
const REFRESH_TOKEN_KEY = 'sequis.refreshToken'
const USER_KEY = 'sequis.user'

export interface AuthUser {
  id?: string | number
  name?: string
  userName?: string
  email?: string
  [key: string]: unknown
}

export interface AuthSession {
  accessToken: string
  refreshToken: string | null
  user: AuthUser | null
}

export interface LoginInput {
  userName: string
  password: string
}

export interface RegisterInput {
  userName: string
  password: string
}

export class ApiError extends Error {
  status: number
  details: unknown

  constructor(message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string | null) {
  if (typeof window === 'undefined') {
    return
  }

  try {
    if (value === null) {
      window.localStorage.removeItem(key)
    } else {
      window.localStorage.setItem(key, value)
    }
  } catch {
    // Storage can be unavailable (private mode, blocked cookies). Ignore.
  }
}

export function getSession(): AuthSession | null {
  const accessToken = readStorage(ACCESS_TOKEN_KEY)
  if (!accessToken) {
    return null
  }

  const refreshToken = readStorage(REFRESH_TOKEN_KEY)
  const rawUser = readStorage(USER_KEY)
  let user: AuthUser | null = null

  if (rawUser) {
    try {
      user = JSON.parse(rawUser) as AuthUser
    } catch {
      user = null
    }
  }

  return { accessToken, refreshToken, user }
}

export function setSession(session: AuthSession) {
  writeStorage(ACCESS_TOKEN_KEY, session.accessToken)
  writeStorage(REFRESH_TOKEN_KEY, session.refreshToken)
  writeStorage(USER_KEY, session.user ? JSON.stringify(session.user) : null)
}

export function clearSession() {
  writeStorage(ACCESS_TOKEN_KEY, null)
  writeStorage(REFRESH_TOKEN_KEY, null)
  writeStorage(USER_KEY, null)
}

export function isAuthenticated(): boolean {
  return getSession() !== null
}

function unwrapPayload(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {}
  }

  const record = payload as Record<string, unknown>
  const data = record.data

  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return { ...record, ...(data as Record<string, unknown>) }
  }

  return record
}

function pickString(
  record: Record<string, unknown>,
  keys: Array<string>,
): string | null {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) {
      return value
    }
  }
  return null
}

function extractSession(
  payload: unknown,
  previousRefreshToken?: string | null,
): AuthSession | null {
  const data = unwrapPayload(payload)
  const accessToken = pickString(data, [
    'accessToken',
    'access_token',
    'access',
    'token',
  ])

  if (!accessToken) {
    return null
  }

  const refreshToken =
    pickString(data, ['refreshToken', 'refresh_token', 'refresh']) ??
    previousRefreshToken ??
    null

  const userCandidate = data.user ?? data.account ?? null
  let user: AuthUser | null =
    userCandidate &&
    typeof userCandidate === 'object' &&
    !Array.isArray(userCandidate)
      ? (userCandidate as AuthUser)
      : null

  if (!user) {
    const userId = pickString(data, ['userId', 'user_id', 'id'])
    const userName = pickString(data, ['userName', 'user_name', 'username'])
    if (userId || userName) {
      user = {
        ...(userId ? { id: userId } : {}),
        ...(userName ? { userName } : {}),
      }
    }
  }

  return { accessToken, refreshToken, user }
}

function errorMessage(payload: unknown, fallback: string): string {
  if (typeof payload === 'string' && payload.trim()) {
    return payload
  }

  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>

    for (const key of [
      'message',
      'error',
      'errorMessage',
      'detail',
      'title',
    ]) {
      const value = record[key]
      if (typeof value === 'string' && value.trim()) {
        return value
      }
      if (Array.isArray(value) && typeof value[0] === 'string') {
        return value.join(', ')
      }
    }

    const errors = record.errors
    if (Array.isArray(errors)) {
      const messages = errors
        .map((entry) => {
          if (typeof entry === 'string') return entry
          if (entry && typeof entry === 'object') {
            const entryRecord = entry as Record<string, unknown>
            return typeof entryRecord.message === 'string'
              ? entryRecord.message
              : null
          }
          return null
        })
        .filter((message): message is string => message !== null)

      if (messages.length) {
        return messages.join(', ')
      }
    }
  }

  return fallback
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) {
    return null
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function postJson(
  path: string,
  body: unknown,
  accessToken?: string | null,
): Promise<unknown> {
  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    })
  } catch (error) {
    throw new ApiError(
      'Unable to reach the server. Make sure the API is running.',
      0,
      error,
    )
  }

  const payload = await parseBody(response)

  if (!response.ok) {
    throw new ApiError(
      errorMessage(payload, `Request failed with status ${response.status}`),
      response.status,
      payload,
    )
  }

  return payload
}

export async function login(input: LoginInput): Promise<AuthSession> {
  const payload = await postJson('/api/auth/login', {
    userName: input.userName,
    password: input.password,
  })

  const session = extractSession(payload)
  if (!session) {
    throw new ApiError(
      'Login succeeded but no access token was returned.',
      500,
      payload,
    )
  }

  setSession(session)
  return session
}

export async function register(
  input: RegisterInput,
): Promise<AuthSession | null> {
  const payload = await postJson('/api/auth/register', {
    userName: input.userName,
    password: input.password,
  })

  const session = extractSession(payload)
  if (session) {
    setSession(session)
  }

  return session
}

export async function logout(): Promise<void> {
  const refreshToken = readStorage(REFRESH_TOKEN_KEY)
  const accessToken = readStorage(ACCESS_TOKEN_KEY)

  try {
    if (refreshToken) {
      await postJson('/api/auth/logout', { refreshToken }, accessToken)
    }
  } catch {
    // Best effort: revoking on the server may fail, but the local session is
    // always cleared so the user is signed out in this browser.
  } finally {
    clearSession()
  }
}

let refreshPromise: Promise<AuthSession | null> | null = null

export async function refreshSession(): Promise<AuthSession | null> {
  if (refreshPromise) {
    return refreshPromise
  }

  const refreshToken = readStorage(REFRESH_TOKEN_KEY)
  const accessToken = readStorage(ACCESS_TOKEN_KEY)
  if (!refreshToken) {
    return null
  }

  refreshPromise = (async () => {
    try {
      const payload = await postJson('/api/auth/refresh', { refreshToken }, accessToken)
      const session = extractSession(payload, refreshToken)

      if (!session) {
        throw new ApiError(
          'Token refresh did not return an access token.',
          500,
          payload,
        )
      }

      setSession(session)
      return session
    } catch (error) {
      // Invalid/expired refresh tokens are client errors; drop the stale session.
      if (error instanceof ApiError && error.status > 0 && error.status < 500) {
        clearSession()
      }
      throw error
    }
  })().finally(() => {
    refreshPromise = null
  })

  return refreshPromise
}

/**
 * Authenticated fetch helper. Attaches the access token and, on a 401,
 * attempts one token refresh via /api/auth/refresh before retrying.
 */
export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const session = getSession()
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')

  if (session?.accessToken) {
    headers.set('Authorization', `Bearer ${session.accessToken}`)
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers })
  } catch (error) {
    throw new ApiError(
      'Unable to reach the server. Make sure the API is running.',
      0,
      error,
    )
  }

  if (response.status === 401 && retry) {
    try {
      const refreshed = await refreshSession()
      if (refreshed) {
        return apiFetch<T>(path, init, false)
      }
    } catch {
      // Refresh failed; fall through and surface the original 401.
    }
  }

  const payload = await parseBody(response)

  if (!response.ok) {
    throw new ApiError(
      errorMessage(payload, `Request failed with status ${response.status}`),
      response.status,
      payload,
    )
  }

  return payload as T
}
