/**
 * Test script AuthSaaS SDK
 * Jalankan: node test/basic.mjs
 * Pastikan backend sudah running di localhost:3000
 */

import { AuthSaaS } from '../dist/index.js'

const APP_ID = 'df970f43-554b-4697-9a38-63db5935afda'
const BASE_URL = 'http://localhost:3000'

const auth = new AuthSaaS({
  appId: APP_ID,
  baseUrl: BASE_URL,
  storage: 'memory', // pakai memory untuk testing Node.js
  onSessionExpired: () => console.log('⚠️  Sesi expired'),
})

let passed = 0
let failed = 0

async function test(name, fn) {
  try {
    await fn()
    console.log(`  ✅ ${name}`)
    passed++
  } catch (err) {
    console.log(`  ❌ ${name}: ${err.message}`)
    failed++
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

// ─── Generate email unik per run ──────────────────────────────────────────────
const RUN_ID = Date.now()
const TEST_EMAIL = `test_${RUN_ID}@example.com`
const TEST_PASS  = 'Password123!'

let registeredUser = null
let loggedInUser   = null
let tokens         = null

console.log('\n🔐 AuthSaaS SDK — Test Suite')
console.log('━'.repeat(40))
console.log(`📧 Test email: ${TEST_EMAIL}`)
console.log(`🌐 Backend: ${BASE_URL}\n`)

// ─── 1. Register ──────────────────────────────────────────────────────────────
console.log('📋 1. Register')
await test('register user baru', async () => {
  const result = await auth.register({ email: TEST_EMAIL, password: TEST_PASS, name: 'Test User SDK' })
  assert(result.user, 'Tidak ada data user di response')
  assert(result.user.email === TEST_EMAIL, 'Email tidak cocok')
  assert(result.user.role === 'user', 'Role bukan user')
  registeredUser = result.user
})

await test('register email duplikat harus gagal', async () => {
  try {
    await auth.register({ email: TEST_EMAIL, password: TEST_PASS })
    throw new Error('Harusnya gagal tapi berhasil')
  } catch (err) {
    assert(err.message.includes('sudah terdaftar') || err.statusCode === 400, `Error tidak expected: ${err.message}`)
  }
})

await test('register password pendek harus gagal', async () => {
  try {
    await auth.register({ email: `short_${RUN_ID}@x.com`, password: '123' })
    throw new Error('Harusnya gagal')
  } catch (err) {
    assert(err.statusCode === 400, `Harusnya 400, dapat ${err.statusCode}`)
  }
})

// ─── 2. Login ─────────────────────────────────────────────────────────────────
console.log('\n🔑 2. Login')
await test('login berhasil', async () => {
  const result = await auth.login({ email: TEST_EMAIL, password: TEST_PASS })
  assert(result.user, 'Tidak ada user')
  assert(result.tokens?.accessToken, 'Tidak ada accessToken')
  assert(result.tokens?.refreshToken, 'Tidak ada refreshToken')
  assert(result.sessionId, 'Tidak ada sessionId')
  loggedInUser = result.user
  tokens = result.tokens
})

await test('isLoggedIn() = true setelah login', async () => {
  const yes = await auth.isLoggedIn()
  assert(yes === true, 'Harusnya true')
})

await test('getAccessToken() tidak null', async () => {
  const at = await auth.getAccessToken()
  assert(at !== null, 'Access token null')
})

await test('login password salah harus gagal', async () => {
  const auth2 = new AuthSaaS({ appId: APP_ID, baseUrl: BASE_URL, storage: 'memory' })
  try {
    await auth2.login({ email: TEST_EMAIL, password: 'salah_banget' })
    throw new Error('Harusnya gagal')
  } catch (err) {
    assert(err.statusCode === 401, `Harusnya 401, dapat ${err.statusCode}`)
  }
})

// ─── 3. User ──────────────────────────────────────────────────────────────────
console.log('\n👤 3. User')
await test('getUser() berhasil', async () => {
  const user = await auth.getUser()
  assert(user.email === TEST_EMAIL, 'Email tidak cocok')
  assert(user.id, 'Tidak ada ID')
})

await test('updateProfile() berhasil', async () => {
  const updated = await auth.updateProfile({ name: 'Nama Diupdate SDK' })
  assert(updated.name === 'Nama Diupdate SDK', `Nama tidak terupdate: ${updated.name}`)
})

await test('getSessions() ada minimal 1 sesi', async () => {
  const sessions = await auth.getSessions()
  assert(Array.isArray(sessions), 'Bukan array')
  assert(sessions.length >= 1, 'Tidak ada sesi')
  const current = sessions.find(s => s.isCurrent)
  assert(current, 'Tidak ada sesi current')
})

// ─── 4. Refresh Token ─────────────────────────────────────────────────────────
console.log('\n🔄 4. Refresh Token')
await test('refreshToken() menghasilkan token baru', async () => {
  const newTokens = await auth.refreshToken()
  assert(newTokens.accessToken, 'Tidak ada access token baru')
  assert(newTokens.accessToken !== tokens.accessToken, 'Token tidak berubah setelah refresh')
})

// ─── 5. OTP (hanya test rate-limit, tidak kirim beneran) ─────────────────────
console.log('\n📱 5. OTP')
await test('sendOTP email — response valid', async () => {
  try {
    const result = await auth.sendOTP({ target: TEST_EMAIL, type: 'EMAIL' })
    assert(result.message, 'Tidak ada pesan')
  } catch (err) {
    // Rate limit juga acceptable
    assert(err.statusCode === 429 || err.statusCode === 200, `Status tidak expected: ${err.statusCode}`)
  }
})

await test('verifyOTP kode salah = false', async () => {
  const valid = await auth.verifyOTP({ target: TEST_EMAIL, code: '000000' })
  assert(valid === false, 'Harusnya false untuk kode salah')
})

// ─── 6. Magic Link ────────────────────────────────────────────────────────────
console.log('\n🔗 6. Magic Link')
await test('sendMagicLink — response valid', async () => {
  try {
    const result = await auth.sendMagicLink({ email: TEST_EMAIL })
    assert(result.message, 'Tidak ada pesan')
  } catch (err) {
    assert(err.statusCode === 429 || err.statusCode === 200, `Status tidak expected: ${err.statusCode}`)
  }
})

await test('verifyMagicLink token tidak valid = error', async () => {
  try {
    await auth.verifyMagicLink('token-palsu-tidak-valid-123')
    throw new Error('Harusnya gagal')
  } catch (err) {
    assert(err.statusCode === 400 || err.message.includes('tidak valid'), `Error tidak expected: ${err.message}`)
  }
})

// ─── 7. Logout ────────────────────────────────────────────────────────────────
console.log('\n🚪 7. Logout')
await test('logout berhasil', async () => {
  await auth.logout()
})

await test('isLoggedIn() = false setelah logout', async () => {
  const yes = await auth.isLoggedIn()
  assert(yes === false, 'Harusnya false setelah logout')
})

await test('getUser() gagal setelah logout', async () => {
  try {
    await auth.getUser()
    throw new Error('Harusnya gagal')
  } catch (err) {
    assert(err.statusCode === 401 || err.code === 'SESSION_EXPIRED', `Error tidak expected: ${err.message}`)
  }
})

// ─── Summary ──────────────────────────────────────────────────────────────────
console.log('\n' + '━'.repeat(40))
console.log(`\n📊 Hasil: ${passed} lulus, ${failed} gagal dari ${passed + failed} test\n`)

if (failed === 0) {
  console.log('🎉 Semua test lulus! SDK siap dipakai.\n')
} else {
  console.log(`⚠️  ${failed} test gagal. Cek error di atas.\n`)
  process.exit(1)
}
