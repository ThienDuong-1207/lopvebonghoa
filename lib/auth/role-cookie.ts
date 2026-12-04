// Cookie lưu vai trò để middleware không phải truy vấn DB ở mỗi request.
// Giá trị được ký HMAC và gắn với user id + thời hạn, nên không thể tự sửa
// thành "admin" và không bị dùng lại khi đổi tài khoản trên cùng máy.
// Chạy được trên Edge runtime (chỉ dùng Web Crypto).

export const ROLE_COOKIE = 'lvst_role'
export const ROLE_COOKIE_MAX_AGE = 300 // 5 phút: khóa tài khoản có hiệu lực tối đa sau 5 phút

export type AppRole = 'admin' | 'staff'

function secret() {
  const s = process.env.ROLE_COOKIE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!s) throw new Error('Missing ROLE_COOKIE_SECRET')
  return s
}

async function hmac(data: string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data))
  return btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(sig))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function signRole(userId: string, role: AppRole) {
  const exp = Math.floor(Date.now() / 1000) + ROLE_COOKIE_MAX_AGE
  const payload = `${userId}.${role}.${exp}`
  return `${payload}.${await hmac(payload)}`
}

export async function verifyRole(value: string | undefined, userId: string): Promise<AppRole | null> {
  if (!value) return null
  const parts = value.split('.')
  if (parts.length !== 4) return null
  const [uid, role, expStr, sig] = parts
  if (uid !== userId) return null
  if (role !== 'admin' && role !== 'staff') return null
  if (!(Number(expStr) > Math.floor(Date.now() / 1000))) return null
  const expected = await hmac(`${uid}.${role}.${expStr}`)
  return safeEqual(sig, expected) ? role : null
}
