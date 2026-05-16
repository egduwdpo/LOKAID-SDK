export interface AuthSaaSConfig {
  baseUrl?: string
  appId: string
  storage?: 'localStorage' | 'memory' | StorageAdapter
  autoRefresh?: boolean
  onTokenRefresh?: (tokens: TokenPair) => void
  onSessionExpired?: () => void
}

export interface StorageAdapter {
  get(key: string): string | null | Promise<string | null>
  set(key: string, value: string): void | Promise<void>
  remove(key: string): void | Promise<void>
}

export interface RegisterInput {
  email: string
  password: string
  name?: string
  phone?: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

export interface User {
  id: string
  email: string
  name?: string | null
  phone?: string | null
  avatar?: string | null
  role: string
  isVerified: boolean
  emailVerified: boolean
  phoneVerified: boolean
  lastLoginAt?: string | null
  createdAt: string
}

export interface AuthResult {
  user: User
  tokens: TokenPair
  sessionId: string
}

export interface Session {
  id: string
  ipAddress?: string | null
  userAgent?: string | null
  createdAt: string
  expiresAt: string
  isCurrent: boolean
}

export type OTPChannel = 'EMAIL' | 'WHATSAPP'

export interface SendOTPInput {
  target: string
  type: OTPChannel
}

export interface VerifyOTPInput {
  target: string
  code: string
}

export interface MagicLinkInput {
  email: string
}

export interface ApiResponse<T = unknown> {
  success: boolean
  message: string
  data?: T
}

export class AuthSaaSError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly code?: string
  ) {
    super(message)
    this.name = 'AuthSaaSError'
  }
}
