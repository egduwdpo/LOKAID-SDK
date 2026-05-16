# authsaas-sdk

SDK resmi untuk **AuthSaaS** — Authentication as a Service untuk developer Indonesia.

## Install

```bash
npm install authsaas-sdk
```

## Quick Start

```js
import { AuthSaaS } from 'authsaas-sdk'

const auth = new AuthSaaS({
  appId: 'YOUR_APP_ID',       // dari developer dashboard
  baseUrl: 'http://localhost:3000',
})

// Daftar
await auth.register({ email: 'user@email.com', password: 'password123', name: 'Budi' })

// Login (token otomatis tersimpan)
const { user, tokens } = await auth.login({ email: 'user@email.com', password: 'password123' })

// Ambil user yang login
const me = await auth.getUser()

// Logout
await auth.logout()
```

## Semua Method

### Auth
| Method | Keterangan |
|--------|-----------|
| `register(input)` | Daftar user baru |
| `login(input)` | Login, token otomatis tersimpan |
| `logout()` | Logout & revoke token |
| `refreshToken()` | Manual refresh (biasanya otomatis) |
| `isLoggedIn()` | Cek apakah ada sesi aktif |
| `getAccessToken()` | Ambil token untuk dikirim ke backend |
| `verifyToken(token)` | Verifikasi token dari request |

### OTP
| Method | Keterangan |
|--------|-----------|
| `sendOTP({ target, type })` | Kirim OTP via `EMAIL` atau `WHATSAPP` |
| `verifyOTP({ target, code })` | Verifikasi kode OTP → `true/false` |

### Magic Link
| Method | Keterangan |
|--------|-----------|
| `sendMagicLink({ email })` | Kirim link login ke email |
| `verifyMagicLink(token)` | Verifikasi token dari link |

### User
| Method | Keterangan |
|--------|-----------|
| `getUser()` | Data user yang login |
| `updateProfile(input)` | Update nama, HP, avatar |
| `changePassword(input)` | Ganti password |
| `getSessions()` | Daftar sesi aktif |
| `revokeSession(id)` | Hapus sesi tertentu |
| `revokeOtherSessions()` | Hapus semua sesi lain |

## Config

```ts
new AuthSaaS({
  appId: string,           // WAJIB — App ID dari dashboard
  baseUrl?: string,        // Default: http://localhost:3000
  storage?: 'localStorage' | 'memory' | CustomAdapter,
  autoRefresh?: boolean,   // Default: true — auto refresh token saat 401
  onTokenRefresh?: (tokens) => void,
  onSessionExpired?: () => void,
})
```

## Storage

- **`localStorage`** (default) — browser, persistent
- **`memory`** — Node.js / SSR, hilang saat restart
- **custom adapter** — implement `{ get, set, remove }`

```js
// Contoh custom adapter (React Native AsyncStorage)
const auth = new AuthSaaS({
  appId: 'xxx',
  storage: {
    get: (key) => AsyncStorage.getItem(key),
    set: (key, val) => AsyncStorage.setItem(key, val),
    remove: (key) => AsyncStorage.removeItem(key),
  }
})
```

## Auto Refresh Token

SDK otomatis refresh access token saat request dapat 401.
Tidak perlu handle manual. Kalau refresh juga gagal, `onSessionExpired` dipanggil.

## Test

```bash
# Isi APP_ID dulu di test/basic.mjs
node test/basic.mjs
```
