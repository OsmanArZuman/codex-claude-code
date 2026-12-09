export type Account = {
  id: number
  username: string
  displayName: string
  bio: string
  interests: string[]
  avatar: string
  github: string
  learningLevel: number | null
  lessonCount: number | null
  shareLearning: boolean
  dmPolicy: 'none' | 'mutual'
  role: 'member' | 'moderator' | 'admin'
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const response = await fetch('/api' + path, {
    method, credentials: 'same-origin', cache: 'no-store', signal: options.signal,
    ...(method !== 'GET' ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options.body ?? {}) } : {}),
  })
  if (!(response.headers.get('Content-Type') ?? '').startsWith('application/json')) throw new ApiError('Topluluk sunucusu erişilemiyor.', 0)
  const result = await response.json()
  if (!response.ok) throw new ApiError(result.error || 'Sunucu isteği tamamlayamadı.', response.status)
  return result as T
}

export const apiMessage = (error: unknown) => error instanceof ApiError ? error.message : 'Topluluğa bağlanılamıyor.'
