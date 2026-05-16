import type { AuthSaaSConfig, ApiResponse, TokenPair, StorageAdapter } from './types'
import { AuthSaaSError } from './types'

const KEYS = {
  at: '__authsaas_at',
  rt: '__authsaas_rt',
  sid: '__authsaas_sid',
}

export class HttpClient {
  private baseUrl: string
  private appId: string
  private storage: StorageAdapter
  private config: AuthSaaSConfig
  private refreshPromise: Promise<TokenPair> | null = null

  constructor(config: AuthSaaSConfig, storage: StorageAdapter) {
    this.baseUrl = (config.baseUrl ?? 'http://localhost:3000').replace(/\/$/, '')
    this.appId = config.appId
    this.storage = storage
    this.config = config
  }

  async getAccessToken(): Promise<string | null> { return this.storage.get(KEYS.at) }
  async getRefreshToken(): Promise<string | null> { return this.storage.get(KEYS.rt) }
  async getSessionId(): Promise<string | null> { return this.storage.get(KEYS.sid) }

  async saveTokens(tokens: TokenPair, sessionId?: string): Promise<void> {
    await this.storage.set(KEYS.at, tokens.accessToken)
    await this.storage.set(KEYS.rt, tokens.refreshToken)
    if (sessionId) await this.storage.set(KEYS.sid, sessionId)
  }

  async clearTokens(): Promise<void> {
    await this.storage.remove(KEYS.at)
    await this.storage.remove(KEYS.rt)
    await this.storage.remove(KEYS.sid)
  }

  private async doRefresh(): Promise<TokenPair> {
    const rt = await this.getRefreshToken()
    if (!rt) throw new AuthSaaSError('Tidak ada refresh token', 401)
    const res = await fetch(`${this.baseUrl}/v1/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    })
    const data = (await res.json()) as ApiResponse<{ tokens: TokenPair }>
    if (!data.success || !data.data?.tokens) {
      await this.clearTokens()
      this.config.onSessionExpired?.()
      throw new AuthSaaSError(data.message ?? 'Refresh gagal', res.status)
    }
    await this.saveTokens(data.data.tokens)
    this.config.onTokenRefresh?.(data.data.tokens)
    return data.data.tokens
  }

  private async refreshTokens(): Promise<TokenPair> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.doRefresh().finally(() => { this.refreshPromise = null })
    }
    return this.refreshPromise
  }

  async request<T>(method: string, path: string, opts: { body?: unknown; auth?: boolean; retry?: boolean } = {}): Promise<ApiResponse<T>> {
    const { body, auth = false, retry = true } = opts
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'x-app-id': this.appId }
    if (auth) {
      const token = await this.getAccessToken()
      if (token) headers['Authorization'] = `Bearer ${token}`
    }
    const res = await fetch(`${this.baseUrl}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
    if (res.status === 401 && auth && retry && this.config.autoRefresh !== false) {
      try {
        const newTokens = await this.refreshTokens()
        headers['Authorization'] = `Bearer ${newTokens.accessToken}`
        const r2 = await fetch(`${this.baseUrl}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
        return r2.json() as Promise<ApiResponse<T>>
      } catch {
        throw new AuthSaaSError('Sesi habis. Silakan login ulang.', 401, 'SESSION_EXPIRED')
      }
    }
    const data = (await res.json()) as ApiResponse<T>
    if (!data.success) throw new AuthSaaSError(data.message ?? 'Request gagal', res.status)
    return data
  }

  get<T>(path: string, opts?: { auth?: boolean }) { return this.request<T>('GET', path, opts) }
  post<T>(path: string, body?: unknown, opts?: { auth?: boolean }) { return this.request<T>('POST', path, { body, ...opts }) }
  put<T>(path: string, body?: unknown, opts?: { auth?: boolean }) { return this.request<T>('PUT', path, { body, ...opts }) }
  delete<T>(path: string, opts?: { auth?: boolean }) { return this.request<T>('DELETE', path, opts) }
}
