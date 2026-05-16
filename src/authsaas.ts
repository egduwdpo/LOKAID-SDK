import type { AuthSaaSConfig, RegisterInput, LoginInput, AuthResult, User, SendOTPInput, VerifyOTPInput, MagicLinkInput, Session, TokenPair } from './types'
import { AuthSaaSError } from './types'
import { HttpClient } from './http'
import { createStorage } from './storage'

export class AuthSaaS {
  private http: HttpClient

  constructor(config: AuthSaaSConfig) {
    if (!config.appId) throw new AuthSaaSError('appId wajib diisi')
    const storage = createStorage(config.storage ?? 'localStorage')
    this.http = new HttpClient(config, storage)
  }

  // ── Auth ──────────────────────────────────────────────────────────────────

  async register(input: RegisterInput): Promise<{ user: User }> {
    const data = await this.http.post<{ user: User }>('/v1/auth/register', input)
    return data.data!
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const data = await this.http.post<AuthResult>('/v1/auth/login', input)
    const result = data.data!
    await this.http.saveTokens(result.tokens, result.sessionId)
    return result
  }

  async logout(): Promise<void> {
    try { await this.http.post('/v1/auth/logout', undefined, { auth: true }) }
    finally { await this.http.clearTokens() }
  }

  async refreshToken(): Promise<TokenPair> {
    const rt = await this.http.getRefreshToken()
    if (!rt) throw new AuthSaaSError('Tidak ada refresh token')
    const data = await this.http.post<{ tokens: TokenPair }>('/v1/auth/refresh-token', { refreshToken: rt })
    const tokens = data.data!.tokens
    await this.http.saveTokens(tokens)
    return tokens
  }

  async isLoggedIn(): Promise<boolean> {
    return !!(await this.http.getAccessToken())
  }

  async getAccessToken(): Promise<string | null> {
    return this.http.getAccessToken()
  }

  // ── OTP ───────────────────────────────────────────────────────────────────

  async sendOTP(input: SendOTPInput): Promise<{ message: string }> {
    const data = await this.http.post<never>('/v1/auth/send-otp', input)
    return { message: data.message }
  }

  async verifyOTP(input: VerifyOTPInput): Promise<boolean> {
    try { await this.http.post('/v1/auth/verify-otp', input); return true }
    catch { return false }
  }

  // ── Magic Link ────────────────────────────────────────────────────────────

  async sendMagicLink(input: MagicLinkInput): Promise<{ message: string }> {
    const data = await this.http.post<never>('/v1/auth/magic-link/send', input)
    return { message: data.message }
  }

  async verifyMagicLink(token: string): Promise<AuthResult> {
    const data = await this.http.get<AuthResult>(`/v1/auth/magic/${token}`)
    const result = data.data!
    await this.http.saveTokens(result.tokens, result.sessionId)
    return result
  }

  // ── User ──────────────────────────────────────────────────────────────────

  async getUser(): Promise<User> {
    const data = await this.http.get<{ user: User }>('/v1/users/me', { auth: true })
    return data.data!.user
  }

  async updateProfile(input: Partial<Pick<User, 'name' | 'phone' | 'avatar'>>): Promise<User> {
    const data = await this.http.put<{ user: User }>('/v1/users/profile', input, { auth: true })
    return data.data!.user
  }

  async changePassword(input: { currentPassword: string; newPassword: string }): Promise<{ message: string }> {
    const data = await this.http.post('/v1/users/change-password', input, { auth: true })
    return { message: data.message }
  }

  async getSessions(): Promise<Session[]> {
    const data = await this.http.get<{ sessions: Session[] }>('/v1/users/sessions', { auth: true })
    return data.data!.sessions
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.http.delete(`/v1/users/sessions/${sessionId}`, { auth: true })
  }

  async revokeOtherSessions(): Promise<void> {
    const sessions = await this.getSessions()
    await Promise.all(sessions.filter(s => !s.isCurrent).map(s => this.revokeSession(s.id)))
  }

  // ── Token Verify ──────────────────────────────────────────────────────────

  async verifyToken(bearerOrToken: string): Promise<{ valid: boolean; user?: User }> {
    const token = bearerOrToken.startsWith('Bearer ') ? bearerOrToken.slice(7) : bearerOrToken
    try {
      const originalAt = await this.http.getAccessToken()
      const originalRt = await this.http.getRefreshToken()
      await this.http.saveTokens({ accessToken: token, refreshToken: originalRt ?? '' })
      const user = await this.getUser()
      if (originalAt) await this.http.saveTokens({ accessToken: originalAt, refreshToken: originalRt ?? '' })
      return { valid: true, user }
    } catch {
      return { valid: false }
    }
  }
}
