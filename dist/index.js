"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  AuthSaaS: () => AuthSaaS,
  AuthSaaSError: () => AuthSaaSError,
  LocalStorageAdapter: () => LocalStorageAdapter,
  MemoryStorage: () => MemoryStorage
});
module.exports = __toCommonJS(index_exports);

// src/types.ts
var AuthSaaSError = class extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = "AuthSaaSError";
  }
};

// src/http.ts
var KEYS = {
  at: "__authsaas_at",
  rt: "__authsaas_rt",
  sid: "__authsaas_sid"
};
var HttpClient = class {
  constructor(config, storage) {
    this.refreshPromise = null;
    this.baseUrl = (config.baseUrl ?? "http://localhost:3000").replace(/\/$/, "");
    this.appId = config.appId;
    this.storage = storage;
    this.config = config;
  }
  async getAccessToken() {
    return this.storage.get(KEYS.at);
  }
  async getRefreshToken() {
    return this.storage.get(KEYS.rt);
  }
  async getSessionId() {
    return this.storage.get(KEYS.sid);
  }
  async saveTokens(tokens, sessionId) {
    await this.storage.set(KEYS.at, tokens.accessToken);
    await this.storage.set(KEYS.rt, tokens.refreshToken);
    if (sessionId) await this.storage.set(KEYS.sid, sessionId);
  }
  async clearTokens() {
    await this.storage.remove(KEYS.at);
    await this.storage.remove(KEYS.rt);
    await this.storage.remove(KEYS.sid);
  }
  async doRefresh() {
    const rt = await this.getRefreshToken();
    if (!rt) throw new AuthSaaSError("Tidak ada refresh token", 401);
    const res = await fetch(`${this.baseUrl}/v1/auth/refresh-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: rt })
    });
    const data = await res.json();
    if (!data.success || !data.data?.tokens) {
      await this.clearTokens();
      this.config.onSessionExpired?.();
      throw new AuthSaaSError(data.message ?? "Refresh gagal", res.status);
    }
    await this.saveTokens(data.data.tokens);
    this.config.onTokenRefresh?.(data.data.tokens);
    return data.data.tokens;
  }
  async refreshTokens() {
    if (!this.refreshPromise) {
      this.refreshPromise = this.doRefresh().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }
  async request(method, path, opts = {}) {
    const { body, auth = false, retry = true } = opts;
    const headers = { "Content-Type": "application/json", "x-app-id": this.appId };
    if (auth) {
      const token = await this.getAccessToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;
    }
    const res = await fetch(`${this.baseUrl}${path}`, { method, headers, body: body ? JSON.stringify(body) : void 0 });
    if (res.status === 401 && auth && retry && this.config.autoRefresh !== false) {
      try {
        const newTokens = await this.refreshTokens();
        headers["Authorization"] = `Bearer ${newTokens.accessToken}`;
        const r2 = await fetch(`${this.baseUrl}${path}`, { method, headers, body: body ? JSON.stringify(body) : void 0 });
        return r2.json();
      } catch {
        throw new AuthSaaSError("Sesi habis. Silakan login ulang.", 401, "SESSION_EXPIRED");
      }
    }
    const data = await res.json();
    if (!data.success) throw new AuthSaaSError(data.message ?? "Request gagal", res.status);
    return data;
  }
  get(path, opts) {
    return this.request("GET", path, opts);
  }
  post(path, body, opts) {
    return this.request("POST", path, { body, ...opts });
  }
  put(path, body, opts) {
    return this.request("PUT", path, { body, ...opts });
  }
  delete(path, opts) {
    return this.request("DELETE", path, opts);
  }
};

// src/storage.ts
var MemoryStorage = class {
  constructor() {
    this.store = /* @__PURE__ */ new Map();
  }
  get(key) {
    return this.store.get(key) ?? null;
  }
  set(key, value) {
    this.store.set(key, value);
  }
  remove(key) {
    this.store.delete(key);
  }
};
var LocalStorageAdapter = class {
  get(key) {
    try {
      return typeof window !== "undefined" ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  set(key, value) {
    try {
      if (typeof window !== "undefined") localStorage.setItem(key, value);
    } catch {
    }
  }
  remove(key) {
    try {
      if (typeof window !== "undefined") localStorage.removeItem(key);
    } catch {
    }
  }
};
function createStorage(type) {
  if (type === "localStorage") return new LocalStorageAdapter();
  if (type === "memory") return new MemoryStorage();
  return type;
}

// src/authsaas.ts
var AuthSaaS = class {
  constructor(config) {
    if (!config.appId) throw new AuthSaaSError("appId wajib diisi");
    const storage = createStorage(config.storage ?? "localStorage");
    this.http = new HttpClient(config, storage);
  }
  // ── Auth ──────────────────────────────────────────────────────────────────
  async register(input) {
    const data = await this.http.post("/v1/auth/register", input);
    return data.data;
  }
  async login(input) {
    const data = await this.http.post("/v1/auth/login", input);
    const result = data.data;
    await this.http.saveTokens(result.tokens, result.sessionId);
    return result;
  }
  async logout() {
    try {
      await this.http.post("/v1/auth/logout", void 0, { auth: true });
    } finally {
      await this.http.clearTokens();
    }
  }
  async refreshToken() {
    const rt = await this.http.getRefreshToken();
    if (!rt) throw new AuthSaaSError("Tidak ada refresh token");
    const data = await this.http.post("/v1/auth/refresh-token", { refreshToken: rt });
    const tokens = data.data.tokens;
    await this.http.saveTokens(tokens);
    return tokens;
  }
  async isLoggedIn() {
    return !!await this.http.getAccessToken();
  }
  async getAccessToken() {
    return this.http.getAccessToken();
  }
  // ── OTP ───────────────────────────────────────────────────────────────────
  async sendOTP(input) {
    const data = await this.http.post("/v1/auth/send-otp", input);
    return { message: data.message };
  }
  async verifyOTP(input) {
    try {
      await this.http.post("/v1/auth/verify-otp", input);
      return true;
    } catch {
      return false;
    }
  }
  // ── Magic Link ────────────────────────────────────────────────────────────
  async sendMagicLink(input) {
    const data = await this.http.post("/v1/auth/magic-link/send", input);
    return { message: data.message };
  }
  async verifyMagicLink(token) {
    const data = await this.http.get(`/v1/auth/magic/${token}`);
    const result = data.data;
    await this.http.saveTokens(result.tokens, result.sessionId);
    return result;
  }
  // ── User ──────────────────────────────────────────────────────────────────
  async getUser() {
    const data = await this.http.get("/v1/users/me", { auth: true });
    return data.data.user;
  }
  async updateProfile(input) {
    const data = await this.http.put("/v1/users/profile", input, { auth: true });
    return data.data.user;
  }
  async changePassword(input) {
    const data = await this.http.post("/v1/users/change-password", input, { auth: true });
    return { message: data.message };
  }
  async getSessions() {
    const data = await this.http.get("/v1/users/sessions", { auth: true });
    return data.data.sessions;
  }
  async revokeSession(sessionId) {
    await this.http.delete(`/v1/users/sessions/${sessionId}`, { auth: true });
  }
  async revokeOtherSessions() {
    const sessions = await this.getSessions();
    await Promise.all(sessions.filter((s) => !s.isCurrent).map((s) => this.revokeSession(s.id)));
  }
  // ── Token Verify ──────────────────────────────────────────────────────────
  async verifyToken(bearerOrToken) {
    const token = bearerOrToken.startsWith("Bearer ") ? bearerOrToken.slice(7) : bearerOrToken;
    try {
      const originalAt = await this.http.getAccessToken();
      const originalRt = await this.http.getRefreshToken();
      await this.http.saveTokens({ accessToken: token, refreshToken: originalRt ?? "" });
      const user = await this.getUser();
      if (originalAt) await this.http.saveTokens({ accessToken: originalAt, refreshToken: originalRt ?? "" });
      return { valid: true, user };
    } catch {
      return { valid: false };
    }
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AuthSaaS,
  AuthSaaSError,
  LocalStorageAdapter,
  MemoryStorage
});
