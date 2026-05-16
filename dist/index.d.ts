interface AuthSaaSConfig {
    baseUrl?: string;
    appId: string;
    storage?: 'localStorage' | 'memory' | StorageAdapter;
    autoRefresh?: boolean;
    onTokenRefresh?: (tokens: TokenPair) => void;
    onSessionExpired?: () => void;
}
interface StorageAdapter {
    get(key: string): string | null | Promise<string | null>;
    set(key: string, value: string): void | Promise<void>;
    remove(key: string): void | Promise<void>;
}
interface RegisterInput {
    email: string;
    password: string;
    name?: string;
    phone?: string;
}
interface LoginInput {
    email: string;
    password: string;
}
interface TokenPair {
    accessToken: string;
    refreshToken: string;
}
interface User {
    id: string;
    email: string;
    name?: string | null;
    phone?: string | null;
    avatar?: string | null;
    role: string;
    isVerified: boolean;
    emailVerified: boolean;
    phoneVerified: boolean;
    lastLoginAt?: string | null;
    createdAt: string;
}
interface AuthResult {
    user: User;
    tokens: TokenPair;
    sessionId: string;
}
interface Session {
    id: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    createdAt: string;
    expiresAt: string;
    isCurrent: boolean;
}
type OTPChannel = 'EMAIL' | 'WHATSAPP';
interface SendOTPInput {
    target: string;
    type: OTPChannel;
}
interface VerifyOTPInput {
    target: string;
    code: string;
}
interface MagicLinkInput {
    email: string;
}
interface ApiResponse<T = unknown> {
    success: boolean;
    message: string;
    data?: T;
}
declare class AuthSaaSError extends Error {
    readonly statusCode?: number | undefined;
    readonly code?: string | undefined;
    constructor(message: string, statusCode?: number | undefined, code?: string | undefined);
}

declare class AuthSaaS {
    private http;
    constructor(config: AuthSaaSConfig);
    register(input: RegisterInput): Promise<{
        user: User;
    }>;
    login(input: LoginInput): Promise<AuthResult>;
    logout(): Promise<void>;
    refreshToken(): Promise<TokenPair>;
    isLoggedIn(): Promise<boolean>;
    getAccessToken(): Promise<string | null>;
    sendOTP(input: SendOTPInput): Promise<{
        message: string;
    }>;
    verifyOTP(input: VerifyOTPInput): Promise<boolean>;
    sendMagicLink(input: MagicLinkInput): Promise<{
        message: string;
    }>;
    verifyMagicLink(token: string): Promise<AuthResult>;
    getUser(): Promise<User>;
    updateProfile(input: Partial<Pick<User, 'name' | 'phone' | 'avatar'>>): Promise<User>;
    changePassword(input: {
        currentPassword: string;
        newPassword: string;
    }): Promise<{
        message: string;
    }>;
    getSessions(): Promise<Session[]>;
    revokeSession(sessionId: string): Promise<void>;
    revokeOtherSessions(): Promise<void>;
    verifyToken(bearerOrToken: string): Promise<{
        valid: boolean;
        user?: User;
    }>;
}

declare class MemoryStorage implements StorageAdapter {
    private store;
    get(key: string): string | null;
    set(key: string, value: string): void;
    remove(key: string): void;
}
declare class LocalStorageAdapter implements StorageAdapter {
    get(key: string): string | null;
    set(key: string, value: string): void;
    remove(key: string): void;
}

export { type ApiResponse, type AuthResult, AuthSaaS, type AuthSaaSConfig, AuthSaaSError, LocalStorageAdapter, type LoginInput, type MagicLinkInput, MemoryStorage, type OTPChannel, type RegisterInput, type SendOTPInput, type Session, type StorageAdapter, type TokenPair, type User, type VerifyOTPInput };
